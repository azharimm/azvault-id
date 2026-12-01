import { describe, expect, test } from "bun:test";

import { deriveKeyRaw } from "../src/client/lib/crypto/argon2-core";
import {
  createEmptyPayload,
  type VaultItem,
} from "../src/client/lib/crypto/types";
import {
  createVault,
  decryptPayloadWithKey,
  encryptPayload,
  serializeVaultBytes,
  VaultAuthError,
} from "../src/client/lib/crypto/vault-codec";
import {
  conflictCopyName,
  createDiskSnapshot,
  decideSave,
  detectSyncConflict,
  sha256Hex,
  shortHash,
  type DiskSnapshot,
} from "../src/client/lib/storage/conflict";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytes(text: string): Uint8Array {
  return encoder.encode(text);
}

/** Minimal in-memory stand-in for a `.vault` file on disk. */
type FakeDisk = {
  bytes: Uint8Array;
  lastModified: number;
  writes: Array<{ name: string; bytes: Uint8Array }>;
};

/**
 * Mirrors the provider's save gate: read the current file, compare against the
 * baseline snapshot, and only write when there is no conflict.
 */
async function attemptSave(
  disk: FakeDisk,
  baseline: DiskSnapshot | null,
  memoryBytes: Uint8Array,
  name: string,
): Promise<
  | { written: true }
  | { written: false; conflict: ReturnType<typeof decideSave> }
> {
  const current = await createDiskSnapshot(disk.bytes, disk.lastModified);
  const decision = decideSave(baseline, current);
  if (decision.kind === "conflict") {
    return { written: false, conflict: decision };
  }
  disk.bytes = memoryBytes;
  disk.lastModified += 1;
  disk.writes.push({ name, bytes: memoryBytes });
  return { written: true };
}

describe("SHA-256 snapshots", () => {
  test("matches the known SHA-256 vector for 'abc'", async () => {
    expect(await sha256Hex(bytes("abc"))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  test("snapshot is deterministic and records size/mtime", async () => {
    const first = await createDiskSnapshot(bytes("same"), 123);
    const second = await createDiskSnapshot(bytes("same"), 999);
    expect(first.hash).toBe(second.hash);
    expect(first.size).toBe(4);
    expect(first.lastModified).toBe(123);
    expect(first.hash).toHaveLength(64);
    expect(shortHash(first.hash)).toContain("…");
  });

  test("different bytes produce different hashes", async () => {
    const a = await createDiskSnapshot(bytes("v1"), 1);
    const b = await createDiskSnapshot(bytes("v2"), 1);
    expect(a.hash).not.toBe(b.hash);
  });
});

describe("detectSyncConflict", () => {
  const baseline: DiskSnapshot = {
    hash: "a".repeat(64),
    lastModified: 100,
    size: 10,
  };

  test("no baseline means nothing to compare", () => {
    expect(detectSyncConflict(null, baseline).status).toBe("none");
  });

  test("identical hash is not a conflict even if mtime moved", () => {
    const current = { ...baseline, lastModified: 500 };
    expect(detectSyncConflict(baseline, current).status).toBe("none");
  });

  test("a changed hash is a conflict", () => {
    const current = { ...baseline, hash: "b".repeat(64) };
    const state = detectSyncConflict(baseline, current);
    expect(state.status).toBe("conflict");
    if (state.status === "conflict") {
      expect(state.conflict.reason).toBe("hash");
      expect(state.conflict.current?.hash).toBe("b".repeat(64));
    }
  });

  test("a missing file is treated as a conflict", () => {
    const state = detectSyncConflict(baseline, null);
    expect(state.status).toBe("conflict");
    if (state.status === "conflict") {
      expect(state.conflict.reason).toBe("deleted");
    }
  });

  test("decideSave writes only without a conflict", () => {
    expect(decideSave(null, null).kind).toBe("write");
    expect(decideSave(baseline, { ...baseline }).kind).toBe("write");
    expect(
      decideSave(baseline, { ...baseline, hash: "c".repeat(64) }).kind,
    ).toBe("conflict");
  });
});

describe("conflict copy naming", () => {
  test("adds a single .conflict suffix before .vault", () => {
    expect(conflictCopyName("pribadi.vault")).toBe("pribadi.conflict.vault");
    expect(conflictCopyName("pribadi")).toBe("pribadi.conflict.vault");
    expect(conflictCopyName("pribadi.conflict.vault")).toBe(
      "pribadi.conflict.vault",
    );
    expect(conflictCopyName("")).toBe("azvault.conflict.vault");
  });
});

describe("sync conflict simulation never overwrites data", () => {
  test("an external change blocks the write and keeps the disk bytes", async () => {
    const original = bytes("vault-v1");
    const external = bytes("vault-changed-by-drive");
    const memory = bytes("vault-v1-plus-my-edits");

    const disk: FakeDisk = { bytes: original, lastModified: 1, writes: [] };
    const baseline = await createDiskSnapshot(disk.bytes, disk.lastModified);

    // Another device (Syncthing/Drive) writes while we are open.
    disk.bytes = external;
    disk.lastModified = 2;

    const result = await attemptSave(disk, baseline, memory, "pribadi.vault");
    expect(result.written).toBe(false);
    expect(disk.writes).toHaveLength(0);
    expect(decoder.decode(disk.bytes)).toBe("vault-changed-by-drive");

    if (!result.written) {
      expect(result.conflict.kind).toBe("conflict");
    }
  });

  test("resolving with 'copy' writes *.conflict.vault, not the original", async () => {
    const original = bytes("vault-v1");
    const external = bytes("vault-changed-by-drive");
    const memory = bytes("vault-v1-plus-my-edits");

    const disk: FakeDisk = { bytes: original, lastModified: 1, writes: [] };
    const baseline = await createDiskSnapshot(disk.bytes, disk.lastModified);
    disk.bytes = external;
    disk.lastModified = 2;

    const result = await attemptSave(disk, baseline, memory, "pribadi.vault");
    expect(result.written).toBe(false);

    // The user chooses "Simpan Salinan Konflik".
    const targetName = conflictCopyName("pribadi.vault");
    disk.writes.push({ name: targetName, bytes: memory });

    expect(disk.writes).toHaveLength(1);
    expect(disk.writes[0].name).toBe("pribadi.conflict.vault");
    expect(decoder.decode(disk.writes[0].bytes)).toBe(
      "vault-v1-plus-my-edits",
    );
    // The original file still holds the version written by the other device.
    expect(decoder.decode(disk.bytes)).toBe("vault-changed-by-drive");
  });

  test("a user-initiated write after adopting the disk snapshot succeeds", async () => {
    const external = bytes("vault-changed-by-drive");
    const memory = bytes("vault-v2");

    const disk: FakeDisk = { bytes: external, lastModified: 2, writes: [] };
    // After "Muat Ulang dari Disk" the baseline equals the current disk bytes.
    const baseline = await createDiskSnapshot(disk.bytes, disk.lastModified);

    const result = await attemptSave(disk, baseline, memory, "pribadi.vault");
    expect(result.written).toBe(true);
    expect(disk.writes).toHaveLength(1);
    expect(decoder.decode(disk.bytes)).toBe("vault-v2");
  });
});

describe("reload path decrypts with the retained session key", () => {
  test("adopts a newer disk file with the same key and rejects a wrong key", async () => {
    const payload = createEmptyPayload("pribadi");
    const firstItem: VaultItem = {
      id: "itm_1",
      type: "login",
      title: "GitHub",
      tags: ["dev"],
      favorite: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      username: "octocat",
      password: "s3cret",
    };
    payload.items = [firstItem];

    const { file, key } = await createVault(
      payload,
      "correct horse battery staple",
      { deriveKey: deriveKeyRaw },
    );
    const originalBytes = serializeVaultBytes(file);

    // Simulate another device adding an item and re-encrypting with a new nonce.
    const changedPayload = {
      ...payload,
      items: [
        ...payload.items,
        {
          id: "itm_2",
          type: "secure_note" as const,
          title: "Catatan baru",
          tags: [],
          favorite: false,
          createdAt: "2026-01-02T00:00:00.000Z",
          updatedAt: "2026-01-02T00:00:00.000Z",
          content: "dari perangkat lain",
        },
      ],
    };
    const changedBytes = serializeVaultBytes(
      encryptPayload(changedPayload, key, file.kdf),
    );

    const baseline = await createDiskSnapshot(originalBytes, 1);
    const current = await createDiskSnapshot(changedBytes, 2);
    expect(detectSyncConflict(baseline, current).status).toBe("conflict");

    const { payload: reloaded } = decryptPayloadWithKey(changedBytes, key);
    expect(reloaded.items).toHaveLength(2);
    expect(reloaded.items[1].title).toBe("Catatan baru");

    expect(() =>
      decryptPayloadWithKey(changedBytes, new Uint8Array(32)),
    ).toThrow(VaultAuthError);
  });
});