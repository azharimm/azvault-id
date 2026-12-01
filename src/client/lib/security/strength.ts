/** Master Password strength heuristics (no external service, no network). */

export const MIN_MASTER_PASSWORD_LENGTH = 10;

export type PasswordStrength = {
  bits: number;
  segments: 0 | 1 | 2 | 3 | 4;
  label: string;
};

export function estimateCharsetSize(password: string): number {
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^A-Za-z0-9]/.test(password)) pool += 33;
  return pool;
}

export function estimateEntropyBits(password: string): number {
  if (password.length === 0) return 0;
  const pool = estimateCharsetSize(password);
  if (pool === 0) return 0;

  let bits = password.length * Math.log2(pool);

  // Penalise heavy repetition (e.g. "aaaaaaaaaa").
  const unique = new Set(password).size;
  if (unique < password.length / 2) bits *= 0.6;

  return Math.round(bits);
}

export function scorePassword(password: string): PasswordStrength {
  if (password.length === 0) {
    return { bits: 0, segments: 0, label: "Kosong" };
  }

  const bits = estimateEntropyBits(password);
  let segments: PasswordStrength["segments"];
  if (bits >= 100) segments = 4;
  else if (bits >= 72) segments = 3;
  else if (bits >= 48) segments = 2;
  else segments = 1;

  const labels = ["Kosong", "Lemah", "Cukup", "Kuat", "Sangat kuat"] as const;
  return { bits, segments, label: labels[segments] };
}

export function validateMasterPassword(password: string): {
  ok: boolean;
  reason?: string;
} {
  if (password.length < MIN_MASTER_PASSWORD_LENGTH) {
    return {
      ok: false,
      reason: `Master Password minimal ${MIN_MASTER_PASSWORD_LENGTH} karakter.`,
    };
  }
  if (password.trim().length === 0) {
    return { ok: false, reason: "Master Password tidak boleh hanya spasi." };
  }
  return { ok: true };
}