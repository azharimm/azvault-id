/**
 * RFC 6238 TOTP / RFC 4226 HOTP using WebCrypto (SHA-1 / SHA-256).
 *
 * Platform-agnostic: runs in the browser and in Bun/Node (both expose
 * `globalThis.crypto.subtle`). Secrets are decoded in-memory only.
 */

export type TotpAlgorithm = "SHA-1" | "SHA-256";
export type TotpDigits = 6 | 8;

export const DEFAULT_TOTP_PERIOD = 30 as const;
export const TOTP_PERIOD_OPTIONS = [30, 60] as const;

export type TotpConfig = {
  /** Raw secret key bytes. */
  secret: Uint8Array;
  /** Canonical uppercase Base32 (no padding), for display only. */
  secretBase32: string;
  algorithm: TotpAlgorithm;
  digits: TotpDigits;
  period: number;
  issuer?: string;
  account?: string;
};

export type TotpCode = {
  code: string;
  /** Seconds until the current code expires (1..period). */
  remaining: number;
  /** Fraction of the period already elapsed (0..1). */
  elapsedFraction: number;
  period: number;
};

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** Decodes RFC 4648 Base32, ignoring spaces, dashes and `=` padding. */
export function base32Decode(input: string): Uint8Array {
  const cleaned = input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/=+$/g, "");

  if (cleaned.length === 0) {
    throw new Error("Secret Base32 kosong.");
  }

  let buffer = 0;
  let bits = 0;
  const out: number[] = [];

  for (const char of cleaned) {
    const value = BASE32_ALPHABET.indexOf(char);
    if (value === -1) {
      throw new Error(`Karakter Base32 tidak valid: "${char}".`);
    }
    buffer = (buffer << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >>> bits) & 0xff);
    }
  }

  return new Uint8Array(out);
}

/** Canonical Base32 for display (uppercase, no padding). */
export function base32Normalize(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/=+$/g, "");
}

function parseAlgorithm(value: string | null): TotpAlgorithm | null {
  const raw = (value ?? "SHA1").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (raw === "SHA1" || raw === "SHA") return "SHA-1";
  if (raw === "SHA256") return "SHA-256";
  return null;
}

function parseDigits(value: string | null): TotpDigits | null {
  const raw = (value ?? "6").trim();
  if (raw === "6") return 6;
  if (raw === "8") return 8;
  return null;
}

function parsePeriod(value: string | null): number | null {
  const raw = Number((value ?? String(DEFAULT_TOTP_PERIOD)).trim());
  if (!Number.isFinite(raw) || raw < 10 || raw > 300) return null;
  return Math.round(raw);
}

/**
 * Parses an `otpauth://totp/...` URI. Returns null when the URI is malformed
 * or uses an unsupported algorithm/format.
 */
export function parseOtpauthUri(uri: string): TotpConfig | null {
  const match = uri.trim().match(/^otpauth:\/\/totp\/([^?#]*)(?:\?([^#]*))?/i);
  if (!match) return null;

  const label = decodeURIComponent(match[1] ?? "");
  const params = new URLSearchParams(match[2] ?? "");
  const secretParam = params.get("secret");
  if (!secretParam) return null;

  let secret: Uint8Array;
  try {
    secret = base32Decode(secretParam);
  } catch {
    return null;
  }
  if (secret.length === 0) return null;

  const algorithm = parseAlgorithm(params.get("algorithm"));
  const digits = parseDigits(params.get("digits"));
  const period = parsePeriod(params.get("period"));
  if (!algorithm || !digits || !period) return null;

  let issuer = params.get("issuer") ?? undefined;
  let account: string | undefined;
  if (label.includes(":")) {
    const [labelIssuer, labelAccount] = label.split(":", 2);
    if (!issuer) issuer = labelIssuer.trim() || undefined;
    account = labelAccount.trim() || undefined;
  } else if (label) {
    account = label.trim();
  }

  return {
    secret,
    secretBase32: base32Normalize(secretParam),
    algorithm,
    digits,
    period,
    issuer,
    account,
  };
}

/**
 * Builds a TOTP config from either an `otpauth://` URI or a raw Base32 secret.
 * Throws a readable error when neither is valid.
 */
export function totpConfigFromInput(
  input: string,
  overrides: Partial<
    Pick<TotpConfig, "algorithm" | "digits" | "period" | "issuer" | "account">
  > = {},
): TotpConfig {
  const trimmed = input.trim();
  if (!trimmed) throw new Error("Secret 2FA kosong.");

  if (/^otpauth:\/\//i.test(trimmed)) {
    const parsed = parseOtpauthUri(trimmed);
    if (!parsed) {
      throw new Error("URI otpauth:// tidak valid atau algoritmanya tidak didukung.");
    }
    return { ...parsed, ...overrides };
  }

  const secret = base32Decode(trimmed);
  if (secret.length === 0) throw new Error("Secret 2FA kosong.");

  return {
    secret,
    secretBase32: base32Normalize(trimmed),
    algorithm: overrides.algorithm ?? "SHA-1",
    digits: overrides.digits ?? 6,
    period: overrides.period ?? DEFAULT_TOTP_PERIOD,
    issuer: overrides.issuer,
    account: overrides.account,
  };
}

function counterToBytes(counter: number): Uint8Array {
  const bytes = new Uint8Array(8);
  let value = BigInt(Math.floor(counter));
  for (let index = 7; index >= 0; index -= 1) {
    bytes[index] = Number(value & 0xffn);
    value >>= 8n;
  }
  return bytes;
}

export function totpCounter(timeMs: number, period: number): number {
  return Math.floor(timeMs / 1000 / period);
}

/** RFC 4226 dynamic truncation over an HMAC digest. */
export function truncateHmac(digest: Uint8Array, digits: TotpDigits): string {
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  const modulo = 10 ** digits;
  return String(binary % modulo).padStart(digits, "0");
}

async function hmac(
  algorithm: TotpAlgorithm,
  key: Uint8Array,
  message: Uint8Array,
): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key as BufferSource,
    { name: "HMAC", hash: algorithm },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", cryptoKey, message as BufferSource);
  return new Uint8Array(signature);
}

/** HOTP for an explicit counter (RFC 4226). */
export async function generateHotp(
  config: Pick<TotpConfig, "secret" | "algorithm" | "digits">,
  counter: number,
): Promise<string> {
  const digest = await hmac(
    config.algorithm,
    config.secret,
    counterToBytes(counter),
  );
  return truncateHmac(digest, config.digits);
}

/** TOTP code plus countdown metadata for the given instant. */
export async function generateTotp(
  config: TotpConfig,
  nowMs: number,
): Promise<TotpCode> {
  const period = config.period;
  const counter = totpCounter(nowMs, period);
  const code = await generateHotp(config, counter);
  const elapsedSeconds = (nowMs / 1000) % period;
  const remaining = Math.max(1, Math.ceil(period - elapsedSeconds));
  return {
    code,
    remaining,
    elapsedFraction: elapsedSeconds / period,
    period,
  };
}

/** Seconds remaining until the current TOTP step rolls over. */
export function totpSecondsRemaining(
  nowMs: number,
  period: number = DEFAULT_TOTP_PERIOD,
): number {
  return Math.max(1, Math.ceil(period - (nowMs / 1000) % period));
}

/** Groups a code for display: 6 -> "123 456", 8 -> "1234 5678". */
export function formatTotpCode(code: string): string {
  const half = Math.ceil(code.length / 2);
  return `${code.slice(0, half)} ${code.slice(half)}`;
}