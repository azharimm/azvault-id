import { describe, expect, test } from "bun:test";

import {
  AMBIGUOUS_CHARS,
  MAX_PASSPHRASE_WORDS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSPHRASE_WORDS,
  MIN_PASSWORD_LENGTH,
  buildAlphabet,
  generatePassphrase,
  generatePassword,
  passphraseEntropyBits,
  randomInt,
  type PasswordOptions,
} from "../src/client/lib/security/generator";
import { WORDLIST_SIZE, EFF_SHORT_WORDS } from "../src/client/lib/security/wordlist";

const allSets: PasswordOptions = {
  length: 20,
  charset: {
    lowercase: true,
    uppercase: true,
    digits: true,
    symbols: true,
  },
  avoidAmbiguous: false,
};

describe("randomInt", () => {
  test("stays within bounds and rejects invalid limits", () => {
    for (let index = 0; index < 500; index += 1) {
      const value = randomInt(7);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(7);
    }
    expect(() => randomInt(0)).toThrow();
    expect(() => randomInt(-3)).toThrow();
  });
});

describe("wordlist", () => {
  test("is the EFF short list with unique lowercase words", () => {
    expect(WORDLIST_SIZE).toBe(1296);
    expect(EFF_SHORT_WORDS.length).toBe(WORDLIST_SIZE);
    expect(new Set(EFF_SHORT_WORDS).size).toBe(WORDLIST_SIZE);
    expect(EFF_SHORT_WORDS.every((word) => /^[a-z-]+$/.test(word))).toBe(true);
  });
});

describe("generatePassword", () => {
  test("honours the requested length and all enabled sets", () => {
    for (let index = 0; index < 50; index += 1) {
      const { value } = generatePassword(allSets);
      expect(value.length).toBe(20);
      expect(/[a-z]/.test(value)).toBe(true);
      expect(/[A-Z]/.test(value)).toBe(true);
      expect(/[0-9]/.test(value)).toBe(true);
      expect(/[^A-Za-z0-9]/.test(value)).toBe(true);
    }
  });

  test("clamps length to the supported range", () => {
    expect(generatePassword({ ...allSets, length: 1 }).value.length).toBe(
      MIN_PASSWORD_LENGTH,
    );
    expect(generatePassword({ ...allSets, length: 999 }).value.length).toBe(
      MAX_PASSWORD_LENGTH,
    );
  });

  test("removes ambiguous characters only when asked", () => {
    const ambiguous = generatePassword({
      ...allSets,
      length: 64,
      avoidAmbiguous: false,
    });
    expect(typeof ambiguous.value).toBe("string");

    const alphabet = buildAlphabet({
      ...allSets,
      avoidAmbiguous: true,
    });
    for (const char of AMBIGUOUS_CHARS) {
      expect(alphabet.includes(char)).toBe(false);
    }

    for (let index = 0; index < 40; index += 1) {
      const { value } = generatePassword({
        ...allSets,
        avoidAmbiguous: true,
      });
      for (const char of AMBIGUOUS_CHARS) {
        expect(value.includes(char)).toBe(false);
      }
    }
  });

  test("reports entropy from the actual alphabet size", () => {
    const options: PasswordOptions = {
      length: 16,
      charset: {
        lowercase: true,
        uppercase: false,
        digits: false,
        symbols: false,
      },
      avoidAmbiguous: false,
    };
    const alphabet = buildAlphabet(options);
    const { bits } = generatePassword(options);
    expect(bits).toBe(Math.round(16 * Math.log2(alphabet.length)));
  });

  test("throws when no character set is selected", () => {
    expect(() =>
      generatePassword({
        length: 12,
        charset: {
          lowercase: false,
          uppercase: false,
          digits: false,
          symbols: false,
        },
        avoidAmbiguous: false,
      }),
    ).toThrow();
  });

  test("produces distinct values across calls", () => {
    const values = new Set(
      Array.from({ length: 30 }, () => generatePassword(allSets).value),
    );
    expect(values.size).toBe(30);
  });
});

describe("generatePassphrase", () => {
  test("honours word count and separator", () => {
    const { value } = generatePassphrase({
      wordCount: 5,
      separator: "-",
      capitalize: false,
      includeNumber: false,
    });
    expect(value.split("-").length).toBe(5);
  });

  test("clamps word count to 3..8", () => {
    expect(
      generatePassphrase({
        wordCount: 1,
        separator: " ",
        capitalize: false,
        includeNumber: false,
      }).value.split(" ").length,
    ).toBe(MIN_PASSPHRASE_WORDS);

    expect(
      generatePassphrase({
        wordCount: 99,
        separator: " ",
        capitalize: false,
        includeNumber: false,
      }).value.split(" ").length,
    ).toBe(MAX_PASSPHRASE_WORDS);
  });

  test("capitalises each word", () => {
    const { value } = generatePassphrase({
      wordCount: 4,
      separator: " ",
      capitalize: true,
      includeNumber: false,
    });
    for (const word of value.split(" ")) {
      expect(word[0]).toBe(word[0].toUpperCase());
    }
  });

  test("appends a digit when enabled and raises entropy", () => {
    const { value, bits } = generatePassphrase({
      wordCount: 4,
      separator: "-",
      capitalize: false,
      includeNumber: true,
    });
    expect(/[0-9]/.test(value)).toBe(true);
    expect(bits).toBeGreaterThan(passphraseEntropyBits(4, false));
    expect(bits).toBe(passphraseEntropyBits(4, true));
  });

  test("words come from the local EFF list", () => {
    const words = generatePassphrase({
      wordCount: 6,
      separator: " ",
      capitalize: false,
      includeNumber: false,
    }).value.split(" ");
    for (const word of words) {
      expect(EFF_SHORT_WORDS.includes(word)).toBe(true);
    }
  });
});

describe("passphraseEntropyBits", () => {
  test("scales with word count from the wordlist size", () => {
    const perWord = Math.log2(WORDLIST_SIZE);
    expect(passphraseEntropyBits(1, false)).toBe(Math.round(perWord));
    expect(passphraseEntropyBits(4, false)).toBe(Math.round(4 * perWord));
    expect(passphraseEntropyBits(4, true)).toBe(
      Math.round(4 * perWord + Math.log2(10)),
    );
  });
});