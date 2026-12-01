import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";

import { assertKdfParams } from "./argon2-core";
import type { KdfCore } from "./types";
import {
  base64ToBytes,
  bytesToBase64,
  randomBytes,
  utf8Decode,
  utf8Encode,
  zeroize,
} from "./bytes";
import {
  CIPHER_ALG,
  DEFAULT_KDF,
  KDF_ALG,
  KDF_LIMITS,
  VAULT_MAGIC,
  VAULT_SCHEMA_VERSION,
  VAULT_VERSION,
  type KdfParams,
  type VaultFile,
  type VaultPayload,
} from "./types";

export class VaultError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VaultError";
  }
}

export class VaultFormatError extends VaultError {
  constructor(message: string) {
    super(message);
    this.name = "VaultFormatError";
  }
}

/** Deliberately generic: never reveal whether the password or the file failed. */
export class VaultAuthError extends VaultError {
  constructor() {
    super("Master Password salah atau file vault rusak.");
    this.name = "VaultAuthError";
  }
}

export type DeriveKeyFn = (
  password: string,
  salt: Uint8Array,
  params: KdfCore,
) => Promise<Uint8Array>;

async function defaultDeriveKey(
  password: string,
  salt: Uint8Array,
  params: KdfCore,
): Promise<Uint8Array> {
  // Lazy import keeps the Worker-only code out of test/Node paths.
  const { deriveKeyInWorker } = await import("./argon2");
  return deriveKeyInWorker(password, salt, params);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Canonical header metadata that is bound into the AEAD as additional data. */
function buildHeaderMeta(
  file: Pick<VaultFile, "magic" | "version" | "kdf" | "cipher">,
) {
  return {
    magic: file.magic,
    version: file.version,
    kdf: {
      alg: file.kdf.alg,
      memoryKiB: file.kdf.memoryKiB,
      iterations: file.kdf.iterations,
      parallelism: file.kdf.parallelism,
      saltBase64: file.kdf.saltBase64,
    },
    cipher: file.cipher,
  };
}

function aadFor(
  file: Pick<VaultFile, "magic" | "version" | "kdf" | "cipher">,
): { aadBase64: string; aadBytes: Uint8Array } {
  const aadBytes = utf8Encode(JSON.stringify(buildHeaderMeta(file)));
  return { aadBase64: bytesToBase64(aadBytes), aadBytes };
}

function decodeBase64Field(
  value: unknown,
  field: string,
  expectedLength?: number,
): Uint8Array {
  if (typeof value !== "string" || value.length === 0) {
    throw new VaultFormatError(`Field "${field}" tidak valid.`);
  }
  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(value);
  } catch {
    throw new VaultFormatError(`Field "${field}" bukan base64 yang valid.`);
  }
  if (expectedLength !== undefined && bytes.length !== expectedLength) {
    throw new VaultFormatError(`Field "${field}" panjangnya tidak sesuai.`);
  }
  return bytes;
}

/**
 * Encrypts a payload with an already-derived key, producing a fresh nonce.
 * Used both for first creation and for re-saving an unlocked vault.
 */
export function encryptPayload(
  payload: VaultPayload,
  key: Uint8Array,
  kdf: KdfParams,
): VaultFile {
  if (key.length !== KDF_LIMITS.keyLength) {
    throw new VaultError("Panjang kunci tidak valid.");
  }
  const nonce = randomBytes(KDF_LIMITS.nonceLength);
  const meta = {
    magic: VAULT_MAGIC,
    version: VAULT_VERSION,
    kdf,
    cipher: CIPHER_ALG,
  } as const;
  const { aadBase64, aadBytes } = aadFor(meta);
  const plaintext = utf8Encode(JSON.stringify(payload));

  try {
    const ciphertext = xchacha20poly1305(key, nonce, aadBytes).encrypt(
      plaintext,
    );
    return {
      ...meta,
      nonceBase64: bytesToBase64(nonce),
      aad: aadBase64,
      ciphertextBase64: bytesToBase64(ciphertext),
    };
  } finally {
    zeroize(plaintext);
  }
}

export function serializeVault(file: VaultFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}

export function serializeVaultBytes(file: VaultFile): Uint8Array {
  return utf8Encode(serializeVault(file));
}

/**
 * Parses and structurally validates a `.vault` document (no password needed).
 * Recomputes the canonical AAD and rejects mismatched headers early.
 */
export function parseVault(input: string | Uint8Array): VaultFile {
  const text = typeof input === "string" ? input : utf8Decode(input);

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new VaultFormatError("File bukan JSON .vault yang valid.");
  }

  if (!isRecord(raw)) {
    throw new VaultFormatError("Struktur file .vault tidak valid.");
  }
  if (raw.magic !== VAULT_MAGIC) {
    throw new VaultFormatError('Magic harus "AZVAULT1".');
  }
  if (raw.version !== VAULT_VERSION) {
    throw new VaultFormatError("Versi vault tidak didukung.");
  }
  if (raw.cipher !== CIPHER_ALG) {
    throw new VaultFormatError("Cipher vault tidak didukung.");
  }

  const kdfRaw = raw.kdf;
  if (!isRecord(kdfRaw) || kdfRaw.alg !== KDF_ALG) {
    throw new VaultFormatError("Parameter KDF tidak didukung.");
  }

  const memoryKiB = Number(kdfRaw.memoryKiB);
  const iterations = Number(kdfRaw.iterations);
  const parallelism = Number(kdfRaw.parallelism);
  try {
    assertKdfParams({ memoryKiB, iterations, parallelism });
  } catch (error) {
    throw new VaultFormatError(
      error instanceof Error ? error.message : "Parameter KDF tidak valid.",
    );
  }

  const saltBase64 = kdfRaw.saltBase64;
  const salt = decodeBase64Field(saltBase64, "kdf.saltBase64");
  if (salt.length < KDF_LIMITS.minSaltBytes) {
    throw new VaultFormatError("Salt Argon2id terlalu pendek.");
  }

  const nonceBase64 = raw.nonceBase64;
  decodeBase64Field(nonceBase64, "nonceBase64", KDF_LIMITS.nonceLength);
  const aad = decodeBase64Field(raw.aad, "aad");
  decodeBase64Field(raw.ciphertextBase64, "ciphertextBase64");

  const kdf: KdfParams = {
    alg: KDF_ALG,
    memoryKiB,
    iterations,
    parallelism,
    saltBase64: saltBase64 as string,
  };

  const file: VaultFile = {
    magic: VAULT_MAGIC,
    version: VAULT_VERSION,
    kdf,
    cipher: CIPHER_ALG,
    nonceBase64: nonceBase64 as string,
    aad: raw.aad as string,
    ciphertextBase64: raw.ciphertextBase64 as string,
  };

  const { aadBase64 } = aadFor(file);
  if (aadBase64 !== file.aad) {
    throw new VaultFormatError(
      "Header vault tidak konsisten (metadata KDF tidak cocok dengan AAD).",
    );
  }
  if (aad.length === 0) {
    throw new VaultFormatError("AAD vault kosong.");
  }

  return file;
}

/** Creates a brand-new encrypted `.vault` document from a payload. */
export async function createVault(
  payload: VaultPayload,
  password: string,
  options: { deriveKey?: DeriveKeyFn; kdf?: Partial<KdfCore> } = {},
): Promise<{ file: VaultFile; text: string; key: Uint8Array }> {
  const derive = options.deriveKey ?? defaultDeriveKey;
  const params: KdfCore = {
    memoryKiB: options.kdf?.memoryKiB ?? DEFAULT_KDF.memoryKiB,
    iterations: options.kdf?.iterations ?? DEFAULT_KDF.iterations,
    parallelism: options.kdf?.parallelism ?? DEFAULT_KDF.parallelism,
  };
  assertKdfParams(params);

  const salt = randomBytes(KDF_LIMITS.minSaltBytes);
  const kdf: KdfParams = {
    alg: KDF_ALG,
    ...params,
    saltBase64: bytesToBase64(salt),
  };

  const key = await derive(password, salt, params);
  try {
    const file = encryptPayload(payload, key, kdf);
    return { file, text: serializeVault(file), key };
  } catch (error) {
    zeroize(key);
    throw error;
  }
}

/**
 * Decrypts a `.vault` document and returns the payload plus the derived key
 * (the caller owns the key and must zeroize it on lock).
 */
export async function openVault(
  input: string | Uint8Array,
  password: string,
  options: { deriveKey?: DeriveKeyFn } = {},
): Promise<{ payload: VaultPayload; file: VaultFile; key: Uint8Array }> {
  const file = parseVault(input);
  const derive = options.deriveKey ?? defaultDeriveKey;

  const salt = decodeBase64Field(file.kdf.saltBase64, "kdf.saltBase64");
  const params: KdfCore = {
    memoryKiB: file.kdf.memoryKiB,
    iterations: file.kdf.iterations,
    parallelism: file.kdf.parallelism,
  };

  const key = await derive(password, salt, params);
  try {
    const nonce = decodeBase64Field(
      file.nonceBase64,
      "nonceBase64",
      KDF_LIMITS.nonceLength,
    );
    const aadBytes = decodeBase64Field(file.aad, "aad");
    const ciphertext = decodeBase64Field(
      file.ciphertextBase64,
      "ciphertextBase64",
    );

    let plaintext: Uint8Array;
    try {
      plaintext = xchacha20poly1305(key, nonce, aadBytes).decrypt(ciphertext);
    } catch {
      throw new VaultAuthError();
    }

    try {
      const parsed: unknown = JSON.parse(utf8Decode(plaintext));
      assertVaultPayload(parsed);
      return { payload: parsed, file, key };
    } catch (error) {
      if (error instanceof VaultError) throw error;
      throw new VaultFormatError("Isi vault tidak dapat dibaca.");
    } finally {
      zeroize(plaintext);
    }
  } catch (error) {
    zeroize(key);
    throw error;
  }
}

/**
 * Decrypts a `.vault` document using an already-derived session key.
 *
 * Used by the sync-conflict "Reload from disk" path: the user already unlocked
 * the vault, so we can adopt a newer file (e.g. written by another device with
 * the same Master Password) without asking for the password again. If the key
 * no longer matches, the AEAD fails and the in-memory data is left untouched.
 */
export function decryptPayloadWithKey(
  input: string | Uint8Array,
  key: Uint8Array,
): { payload: VaultPayload; file: VaultFile } {
  if (key.length !== KDF_LIMITS.keyLength) {
    throw new VaultError("Panjang kunci tidak valid.");
  }
  const file = parseVault(input);
  const nonce = decodeBase64Field(
    file.nonceBase64,
    "nonceBase64",
    KDF_LIMITS.nonceLength,
  );
  const aadBytes = decodeBase64Field(file.aad, "aad");
  const ciphertext = decodeBase64Field(file.ciphertextBase64, "ciphertextBase64");

  let plaintext: Uint8Array;
  try {
    plaintext = xchacha20poly1305(key, nonce, aadBytes).decrypt(ciphertext);
  } catch {
    throw new VaultAuthError();
  }

  try {
    const parsed: unknown = JSON.parse(utf8Decode(plaintext));
    assertVaultPayload(parsed);
    return { payload: parsed, file };
  } catch (error) {
    if (error instanceof VaultError) throw error;
    throw new VaultFormatError("Isi vault tidak dapat dibaca.");
  } finally {
    zeroize(plaintext);
  }
}

export function assertVaultPayload(value: unknown): asserts value is VaultPayload {
  if (!isRecord(value)) {
    throw new VaultFormatError("Payload vault tidak valid.");
  }
  if (value.schemaVersion !== VAULT_SCHEMA_VERSION) {
    throw new VaultFormatError("Versi skema payload tidak didukung.");
  }
  if (!isRecord(value.vaultMeta) || typeof value.vaultMeta.name !== "string") {
    throw new VaultFormatError("Metadata vault tidak valid.");
  }
  if (!Array.isArray(value.items)) {
    throw new VaultFormatError("Daftar item vault tidak valid.");
  }
}