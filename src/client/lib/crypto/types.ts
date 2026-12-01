/**
 * AzVault trusted data model + `.vault` v1 constants.
 * This file is platform-agnostic (no DOM / no node APIs).
 */

export const VAULT_MAGIC = "AZVAULT1" as const;
export const VAULT_VERSION = 1 as const;
export const VAULT_SCHEMA_VERSION = 1 as const;
export const CIPHER_ALG = "xchacha20-poly1305" as const;
export const KDF_ALG = "argon2id" as const;

/** Locked defaults from the dev plan (memory >= 64 MiB, iterations >= 3). */
export const DEFAULT_KDF = {
  memoryKiB: 65536,
  iterations: 3,
  parallelism: 1,
} as const;

/** Hard bounds used to reject hostile/tampered KDF parameters. */
export const KDF_LIMITS = {
  minMemoryKiB: 65536,
  maxMemoryKiB: 1048576,
  minIterations: 3,
  maxIterations: 20,
  minParallelism: 1,
  maxParallelism: 4,
  minSaltBytes: 16,
  keyLength: 32,
  nonceLength: 24,
} as const;

export type KdfCore = {
  memoryKiB: number;
  iterations: number;
  parallelism: number;
};

export type KdfParams = KdfCore & {
  alg: typeof KDF_ALG;
  saltBase64: string;
};

export type ItemType = "login" | "api_secret" | "secure_note";

type ItemBase = {
  id: string;
  title: string;
  tags: string[];
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
};

export type VaultLoginItem = ItemBase & {
  type: "login";
  url?: string;
  username?: string;
  password: string;
  totpSecret?: string;
  notes?: string;
};

export type VaultApiSecretItem = ItemBase & {
  type: "api_secret";
  service?: string;
  environment?: "prod" | "staging" | "dev";
  pairs: Array<{ key: string; value: string }>;
  notes?: string;
};

export type VaultSecureNoteItem = ItemBase & {
  type: "secure_note";
  content: string;
};

export type VaultItem =
  | VaultLoginItem
  | VaultApiSecretItem
  | VaultSecureNoteItem;

export type VaultMeta = {
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type VaultPayload = {
  schemaVersion: typeof VAULT_SCHEMA_VERSION;
  vaultMeta: VaultMeta;
  items: VaultItem[];
};

/**
 * On-disk `.vault` v1 document. The `aad` field is base64 of the canonical
 * header JSON (magic, version, kdf, cipher) and is authenticated by the AEAD.
 */
export type VaultFile = {
  magic: typeof VAULT_MAGIC;
  version: typeof VAULT_VERSION;
  kdf: KdfParams;
  cipher: typeof CIPHER_ALG;
  nonceBase64: string;
  aad: string;
  ciphertextBase64: string;
};

export function createEmptyPayload(name: string, now = new Date()): VaultPayload {
  const timestamp = now.toISOString();
  return {
    schemaVersion: VAULT_SCHEMA_VERSION,
    vaultMeta: { name, createdAt: timestamp, updatedAt: timestamp },
    items: [],
  };
}