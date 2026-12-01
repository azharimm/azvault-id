import { describe, expect, test } from "bun:test";

import {
  base32Decode,
  base32Normalize,
  formatTotpCode,
  generateHotp,
  generateTotp,
  parseOtpauthUri,
  totpConfigFromInput,
  totpCounter,
  totpSecondsRemaining,
  truncateHmac,
} from "../src/client/lib/security/totp";

const utf8 = (value: string) => new TextEncoder().encode(value);

// RFC 6238 Appendix B reference seeds.
const SHA1_SEED = utf8("12345678901234567890");
const SHA256_SEED = utf8("12345678901234567890123456789012");

function hotpAt(seed: Uint8Array, algorithm: "SHA-1" | "SHA-256", time: number) {
  return generateHotp(
    { secret: seed, algorithm, digits: 8 },
    Math.floor(time / 30),
  );
}

describe("Base32", () => {
  test("decodes the canonical RFC 4648 vector", () => {
    const decoded = base32Decode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(new TextDecoder().decode(decoded)).toBe("12345678901234567890");
  });

  test("tolerates spaces, dashes, lowercase and padding", () => {
    const decoded = base32Decode("gezd gnbv gy3t qojq gezd-gnbv-gy3t-qojq==");
    expect(new TextDecoder().decode(decoded)).toBe("12345678901234567890");
  });

  test("rejects invalid characters", () => {
    expect(() => base32Decode("NOT*VALID")).toThrow();
    expect(() => base32Decode("")).toThrow();
  });

  test("normalize strips padding and whitespace", () => {
    expect(base32Normalize(" abcd efgh == ")).toBe("ABCDEFGH");
  });
});

describe("RFC 6238 test vectors (8 digits)", () => {
  const sha1Vectors: Array<[number, string]> = [
    [59, "94287082"],
    [1111111109, "07081804"],
    [1111111111, "14050471"],
    [1234567890, "89005924"],
    [2000000000, "69279037"],
    [20000000000, "65353130"],
  ];

  for (const [time, expected] of sha1Vectors) {
    test(`SHA-1 at t=${time}`, async () => {
      expect(await hotpAt(SHA1_SEED, "SHA-1", time)).toBe(expected);
    });
  }

  const sha256Vectors: Array<[number, string]> = [
    [59, "46119246"],
    [1111111109, "68084774"],
    [1111111111, "67062674"],
    [1234567890, "91819424"],
    [2000000000, "90698825"],
    [20000000000, "77737706"],
  ];

  for (const [time, expected] of sha256Vectors) {
    test(`SHA-256 at t=${time}`, async () => {
      expect(await hotpAt(SHA256_SEED, "SHA-256", time)).toBe(expected);
    });
  }

  test("6-digit codes are the last 6 digits of the 8-digit code", async () => {
    const six = await generateHotp(
      { secret: SHA1_SEED, algorithm: "SHA-1", digits: 6 },
      1,
    );
    expect(six).toBe("287082");
  });
});

describe("dynamic truncation", () => {
  test("extracts the low 31 bits at the offset from the last nibble", () => {
    const digest = new Uint8Array(20);
    digest[19] = 0x02; // offset = 2
    digest[2] = 0x7f;
    digest[3] = 0xff;
    digest[4] = 0xff;
    digest[5] = 0xff;
    expect(truncateHmac(digest, 8)).toBe("47483647");
    expect(truncateHmac(digest, 6)).toBe("483647");
  });
});

describe("otpauth:// parsing", () => {
  test("parses issuer, account, algorithm, digits and period", () => {
    const uri =
      "otpauth://totp/GitHub:octocat?secret=JBSWY3DPEHPK3PXP&issuer=GitHub&algorithm=SHA256&digits=8&period=60";
    const config = parseOtpauthUri(uri);
    expect(config).not.toBeNull();
    expect(config?.issuer).toBe("GitHub");
    expect(config?.account).toBe("octocat");
    expect(config?.algorithm).toBe("SHA-256");
    expect(config?.digits).toBe(8);
    expect(config?.period).toBe(60);
    expect(config?.secretBase32).toBe("JBSWY3DPEHPK3PXP");
  });

  test("defaults to SHA-1 / 6 digits / 30s", () => {
    const config = parseOtpauthUri(
      "otpauth://totp/Acme:user@acme.test?secret=JBSWY3DPEHPK3PXP",
    );
    expect(config?.algorithm).toBe("SHA-1");
    expect(config?.digits).toBe(6);
    expect(config?.period).toBe(30);
    expect(config?.account).toBe("user@acme.test");
  });

  test("rejects non-totp, missing secret and unsupported algorithms", () => {
    expect(parseOtpauthUri("otpauth://hotp/X?secret=JBSWY3DPEHPK3PXP")).toBeNull();
    expect(parseOtpauthUri("otpauth://totp/X")).toBeNull();
    expect(
      parseOtpauthUri("otpauth://totp/X?secret=JBSWY3DPEHPK3PXP&algorithm=SHA512"),
    ).toBeNull();
    expect(
      parseOtpauthUri("otpauth://totp/X?secret=JBSWY3DPEHPK3PXP&digits=7"),
    ).toBeNull();
  });

  test("totpConfigFromInput accepts a raw Base32 secret", () => {
    const config = totpConfigFromInput("jbswy3dp ehpk3pxp");
    expect(config.secretBase32).toBe("JBSWY3DPEHPK3PXP");
    expect(config.secret.length).toBeGreaterThan(0);
    expect(config.digits).toBe(6);
  });

  test("totpConfigFromInput applies overrides and rejects empty input", () => {
    const config = totpConfigFromInput("JBSWY3DPEHPK3PXP", {
      digits: 8,
      period: 60,
    });
    expect(config.digits).toBe(8);
    expect(config.period).toBe(60);
    expect(() => totpConfigFromInput("   ")).toThrow();
  });
});

describe("countdown", () => {
  test("counter advances every period", () => {
    expect(totpCounter(0, 30)).toBe(0);
    expect(totpCounter(29_999, 30)).toBe(0);
    expect(totpCounter(30_000, 30)).toBe(1);
  });

  test("seconds remaining is clamped to [1, period]", () => {
    expect(totpSecondsRemaining(0, 30)).toBe(30);
    expect(totpSecondsRemaining(29_500, 30)).toBe(1);
    expect(totpSecondsRemaining(30_000, 30)).toBe(30);
  });

  test("generateTotp returns code plus progress metadata", async () => {
    const config = totpConfigFromInput("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", {
      digits: 8,
    });
    const result = await generateTotp(config, 59_000);
    expect(result.code).toBe("94287082");
    expect(result.remaining).toBe(1);
    expect(result.elapsedFraction).toBeCloseTo(29 / 30, 4);
  });

  test("formatTotpCode groups digits in two halves", () => {
    expect(formatTotpCode("123456")).toBe("123 456");
    expect(formatTotpCode("12345678")).toBe("1234 5678");
  });
});