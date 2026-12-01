import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { deriveKeyRaw } from "../src/client/lib/crypto/argon2-core";
import {
  base64ToBytes,
  bytesToBase64,
  utf8Encode,
  zeroize,
} from "../src/client/lib/crypto/bytes";
import {
  CIPHER_ALG,
  createEmptyPayload,
  KDF_ALG,
  VAULT_MAGIC,
  type VaultFile,
} from "../src/client/lib/crypto/types";
import {
  createVault,
  encryptPayload,
  openVault,
  parseVault,
  serializeVault,
  VaultAuthError,
  VaultFormatError,
} from "../src/client/lib/crypto/vault-codec";

// Use the production defaults (64 MiB, 3 iterations) but drive the KDF
// directly instead of a Web Worker so the suite runs in Bun/Node.
const deriveKey = deriveKeyRaw;
const MASTER_PASSWORD = "correct horse battery staple";
const WRONG_PASSWORD = "correct horse battery stapler";

type VaultDocument = Pick<
  VaultFile,
  "magic" | "version" | "kdf" | "cipher"
>;

/** Reimplements the documented canonical AAD (see VAULT_FORMAT.md §2). */
function canonicalAad(document: VaultDocument): string {
  return bytesToBase64(
    utf8Encode(
      JSON.stringify({
        magic: document.magic,
        version: document.version,
        kdf: {
          alg: document.kdf.alg,
          memoryKiB: document.kdf.memoryKiB,
          iterations: document.kdf.iterations,
          parallelism: document.kdf.parallelism,
          saltBase64: document.kdf.saltBase64,
        },
        cipher: document.cipher,
      }),
    ),
  );
}

async function expectRejects(
  action: () => Promise<unknown>,
  expected: new (...args: never[]) => Error,
): Promise<void> {
  let caught: unknown = null;
  try {
    await action();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(expected);
}

let created: Awaited<ReturnType<typeof createVault>>;
let scratchDir: string;

beforeAll(async () => {
  created = await createVault(createEmptyPayload("pribadi"), MASTER_PASSWORD, {
    deriveKey,
  });
  scratchDir = mkdtempSync(join(tmpdir(), "azvault-test-"));
});

afterAll(() => {
  rmSync(scratchDir, { recursive: true, force: true });
});

describe(".vault v1 header", () => {
  test("uses the locked magic, version, cipher and KDF defaults", () => {
    const file = parseVault(created.text);
    expect(file.magic).toBe(VAULT_MAGIC);
    expect(file.version).toBe(1);
    expect(file.cipher).toBe(CIPHER_ALG);
    expect(file.kdf.alg).toBe(KDF_ALG);
    expect(file.kdf.memoryKiB).toBe(65536);
    expect(file.kdf.iterations).toBe(3);
    expect(file.kdf.parallelism).toBe(1);
    expect(base64ToBytes(file.kdf.saltBase64).length).toBeGreaterThanOrEqual(16);
    expect(base64ToBytes(file.nonceBase64).length).toBe(24);
  });

  test("AAD authenticates the canonical header metadata", () => {
    const file = parseVault(created.text);
    expect(file.aad).toBe(canonicalAad(file));
  });

  test("rejects a tampered header when the AAD is not updated", () => {
    const file = parseVault(created.text);
    const tampered = structuredClone(file);
    tampered.kdf.iterations = 4; // still within bounds, but AAD is now stale
    expect(() => parseVault(JSON.stringify(tampered))).toThrow(
      VaultFormatError,
    );
  });

  test("rejects invalid magic and unsupported version", () => {
    const file = parseVault(created.text);
    expect(() =>
      parseVault(JSON.stringify({ ...file, magic: "NOPE" })),
    ).toThrow(VaultFormatError);
    expect(() =>
      parseVault(JSON.stringify({ ...file, version: 99 })),
    ).toThrow(VaultFormatError);
  });

  test("rejects KDF parameters below the security floor", async () => {
    await expectRejects(
      () =>
        createVault(createEmptyPayload("weak"), MASTER_PASSWORD, {
          deriveKey,
          kdf: { memoryKiB: 1024 },
        }),
      Error,
    );
  });
});

describe(".vault v1 round-trip", () => {
  test("creates, writes to disk, reads back and decrypts", async () => {
    const path = join(scratchDir, "pribadi.vault");
    writeFileSync(path, created.text, "utf8");

    const onDisk = readFileSync(path, "utf8");
    const opened = await openVault(onDisk, MASTER_PASSWORD, { deriveKey });

    try {
      expect(opened.payload.vaultMeta.name).toBe("pribadi");
      expect(opened.payload.schemaVersion).toBe(1);
      expect(opened.payload.items).toEqual([]);
      expect(opened.key.length).toBe(32);
      expect(opened.file.kdf.memoryKiB).toBe(65536);
    } finally {
      zeroize(opened.key);
    }
  });

  test("re-encrypts with a fresh nonce using the in-memory key", async () => {
    const opened = await openVault(created.text, MASTER_PASSWORD, { deriveKey });
    try {
      const resaved = encryptPayload(
        opened.payload,
        opened.key,
        opened.file.kdf,
      );
      expect(resaved.nonceBase64).not.toBe(opened.file.nonceBase64);
      expect(resaved.ciphertextBase64).not.toBe(
        opened.file.ciphertextBase64,
      );

      const reopened = await openVault(
        serializeVault(resaved),
        MASTER_PASSWORD,
        { deriveKey },
      );
      zeroize(reopened.key);
      expect(reopened.payload.vaultMeta.name).toBe("pribadi");
    } finally {
      zeroize(opened.key);
    }
  });

  test("rejects the wrong Master Password", async () => {
    await expectRejects(
      () => openVault(created.text, WRONG_PASSWORD, { deriveKey }),
      VaultAuthError,
    );
  });

  test("rejects modified ciphertext (AEAD tamper detection)", async () => {
    const file = parseVault(created.text);
    const ciphertext = base64ToBytes(file.ciphertextBase64);
    ciphertext[0] ^= 0xff;
    const tampered = { ...file, ciphertextBase64: bytesToBase64(ciphertext) };

    await expectRejects(
      () => openVault(JSON.stringify(tampered), MASTER_PASSWORD, { deriveKey }),
      VaultAuthError,
    );
  });

  test("rejects a forged header even when the attacker recomputes the AAD", async () => {
    const file = parseVault(created.text);
    // Alter a KDF field that is still within bounds, then forge the public AAD.
    const forged = structuredClone(file);
    forged.kdf.iterations = 4;
    forged.aad = canonicalAad(forged);

    // The structure now passes, but the AEAD tag was bound to the old AAD/key.
    await expectRejects(
      () => openVault(JSON.stringify(forged), MASTER_PASSWORD, { deriveKey }),
      VaultAuthError,
    );
  });
});

describe("zeroize", () => {
  test("overwrites key material in place", () => {
    const secret = new Uint8Array([1, 2, 3, 4, 5]);
    zeroize(secret);
    expect(Array.from(secret)).toEqual([0, 0, 0, 0, 0]);
  });

  test("tolerates null/undefined buffers", () => {
    expect(() => zeroize(null, undefined, new Uint8Array())).not.toThrow();
  });
});