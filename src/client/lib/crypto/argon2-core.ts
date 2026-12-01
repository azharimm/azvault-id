import { argon2id } from "hash-wasm";

import { KDF_LIMITS, type KdfCore } from "./types";

export function assertKdfParams(params: KdfCore): void {
  const { memoryKiB, iterations, parallelism } = params;
  if (!Number.isInteger(memoryKiB) || !Number.isInteger(iterations) || !Number.isInteger(parallelism)) {
    throw new Error("Parameter KDF tidak valid.");
  }
  if (memoryKiB < KDF_LIMITS.minMemoryKiB || memoryKiB > KDF_LIMITS.maxMemoryKiB) {
    throw new Error("Memori KDF di luar batas aman.");
  }
  if (iterations < KDF_LIMITS.minIterations || iterations > KDF_LIMITS.maxIterations) {
    throw new Error("Iterasi KDF di luar batas aman.");
  }
  if (parallelism < KDF_LIMITS.minParallelism || parallelism > KDF_LIMITS.maxParallelism) {
    throw new Error("Paralelisme KDF di luar batas aman.");
  }
}

/**
 * Argon2id key derivation (platform-agnostic core).
 * Used directly by tests and by the Web Worker wrapper.
 */
export async function deriveKeyRaw(
  password: string,
  salt: Uint8Array,
  params: KdfCore,
): Promise<Uint8Array> {
  assertKdfParams(params);
  if (salt.length < KDF_LIMITS.minSaltBytes) {
    throw new Error("Salt Argon2id terlalu pendek.");
  }

  return argon2id({
    password,
    salt,
    iterations: params.iterations,
    parallelism: params.parallelism,
    memorySize: params.memoryKiB,
    hashLength: KDF_LIMITS.keyLength,
    outputType: "binary",
  });
}