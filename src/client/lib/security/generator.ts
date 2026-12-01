/**
 * Local password & passphrase generator.
 *
 * Uses `crypto.getRandomValues` with rejection sampling so every character is
 * uniformly distributed (no modulo bias). No network, no storage: secrets are
 * returned to the caller and never persisted here.
 */

import { EFF_SHORT_WORDS, WORDLIST_SIZE } from "./wordlist";

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 64;
export const MIN_PASSPHRASE_WORDS = 3;
export const MAX_PASSPHRASE_WORDS = 8;

/** Ambiguous glyphs from the spec: 0/O and 1/l/I. */
export const AMBIGUOUS_CHARS = "0O1lI";

export type PasswordCharset = {
  lowercase: boolean;
  uppercase: boolean;
  digits: boolean;
  symbols: boolean;
};

export type PasswordOptions = {
  length: number;
  charset: PasswordCharset;
  avoidAmbiguous: boolean;
};

export type PassphraseOptions = {
  wordCount: number;
  separator: string;
  capitalize: boolean;
  includeNumber: boolean;
};

export type GeneratedSecret = {
  value: string;
  bits: number;
};

const SETS = {
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?/",
} as const;

const SET_ORDER: Array<keyof PasswordCharset> = [
  "lowercase",
  "uppercase",
  "digits",
  "symbols",
];

/** Uniform integer in [0, maxExclusive) via rejection sampling. */
export function randomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error("randomInt butuh batas bilangan bulat positif.");
  }
  const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);
  let value: number;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);
  return value % maxExclusive;
}

function pick<T>(items: readonly T[]): T {
  return items[randomInt(items.length)];
}

function filterAmbiguous(chars: string, avoidAmbiguous: boolean): string {
  if (!avoidAmbiguous) return chars;
  let out = "";
  for (const char of chars) {
    if (!AMBIGUOUS_CHARS.includes(char)) out += char;
  }
  return out;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Builds the effective alphabet for the selected character sets. */
export function buildAlphabet(options: PasswordOptions): string {
  let alphabet = "";
  for (const key of SET_ORDER) {
    if (options.charset[key]) {
      alphabet += filterAmbiguous(SETS[key], options.avoidAmbiguous);
    }
  }
  return alphabet;
}

function shuffle(values: string[]): string[] {
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swap = randomInt(index + 1);
    [values[index], values[swap]] = [values[swap], values[index]];
  }
  return values;
}

export function generatePassword(options: PasswordOptions): GeneratedSecret {
  const length = clamp(
    options.length,
    MIN_PASSWORD_LENGTH,
    MAX_PASSWORD_LENGTH,
  );
  const selected = SET_ORDER.filter((key) => options.charset[key]);
  const alphabet = buildAlphabet(options);

  if (selected.length === 0 || alphabet.length === 0) {
    throw new Error("Pilih minimal satu jenis karakter.");
  }
  if (length < selected.length) {
    throw new Error("Panjang password lebih kecil dari jumlah jenis karakter.");
  }

  // Guarantee at least one character from every enabled set.
  const chars: string[] = [];
  for (const key of selected) {
    const set = filterAmbiguous(SETS[key], options.avoidAmbiguous);
    chars.push(pick(Array.from(set)));
  }
  while (chars.length < length) {
    chars.push(pick(Array.from(alphabet)));
  }
  shuffle(chars);

  return {
    value: chars.join(""),
    bits: Math.round(length * Math.log2(alphabet.length)),
  };
}

export function generatePassphrase(
  options: PassphraseOptions,
): GeneratedSecret {
  const wordCount = clamp(
    options.wordCount,
    MIN_PASSPHRASE_WORDS,
    MAX_PASSPHRASE_WORDS,
  );
  const separator = options.separator;

  const words: string[] = [];
  for (let index = 0; index < wordCount; index += 1) {
    let word = pick(EFF_SHORT_WORDS);
    if (options.capitalize) {
      word = word.charAt(0).toUpperCase() + word.slice(1);
    }
    words.push(word);
  }

  let bits = wordCount * Math.log2(WORDLIST_SIZE);
  if (options.includeNumber) {
    const target = randomInt(wordCount);
    words[target] = `${words[target]}${randomInt(10)}`;
    bits += Math.log2(10);
  }

  return {
    value: words.join(separator),
    bits: Math.round(bits),
  };
}

/** Entropy of a generated passphrase given the wordlist size. */
export function passphraseEntropyBits(
  wordCount: number,
  includeNumber = false,
): number {
  return Math.round(
    wordCount * Math.log2(WORDLIST_SIZE) + (includeNumber ? Math.log2(10) : 0),
  );
}