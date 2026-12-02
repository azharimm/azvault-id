import { describe, expect, test } from "bun:test";
import { deflateRawSync } from "node:zlib";

import type {
  VaultApiSecretItem,
  VaultItem,
  VaultLoginItem,
  VaultSecureNoteItem,
} from "../src/client/lib/crypto/types";
import { createEmptyPayload } from "../src/client/lib/crypto/types";
import { parseCsv, toCsv } from "../src/client/lib/import-export/csv";
import {
  exportBaseName,
  plaintextExportCsv,
  plaintextExportFileName,
  plaintextExportJson,
} from "../src/client/lib/import-export/exporters";
import {
  ImportError,
  detectImportSource,
  parseImport,
  parseImportFile,
} from "../src/client/lib/import-export/importers";

const BITWARDEN_JSON = JSON.stringify({
  encrypted: false,
  items: [
    {
      id: "b1",
      type: 1,
      name: "GitHub",
      notes: "work account",
      favorite: true,
      login: {
        username: "octocat",
        password: "s3cret",
        totp: "JBSWY3DPEHPK3PXP",
        uris: [{ uri: "https://github.com" }],
      },
      fields: [{ name: "Recovery", value: "code-123", type: 0 }],
    },
    {
      id: "b2",
      type: 2,
      name: "Wi-Fi Rumah",
      notes: "SSID: rumah\nPass: rahasia",
      favorite: false,
    },
    {
      id: "b3",
      type: 3,
      name: "Visa BCA",
      notes: "kartu utama",
      card: {
        cardholderName: "Budi",
        brand: "Visa",
        number: "4111111111111111",
        expMonth: "08",
        expYear: "2030",
        code: "123",
      },
    },
  ],
});

const BITWARDEN_CSV = [
  "folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp",
  "Dev,1,login,GitLab,catatan gitlab,,0,https://gitlab.com,dev@acme.test,pw-gitlab,JBSWY3DPEHPK3PXP",
  "Personal,0,note,Catatan Aman,isi catatan aman,,0,,,,",
].join("\n");

const ONEPASSWORD_CSV = [
  "Title,Url,Username,Password,OTPAuth,Favorite,Archived,Tags,Notes,Type",
  '"Acme, Inc",https://acme.test,user@acme.test,"p,a,s,s",otpauth://totp/Acme:user@acme.test?secret=JBSWY3DPEHPK3PXP,true,false,"kerja, penting","Baris satu',
  'Baris dua",Login',
  "Catatan Rahasia,,,,,,,pribadi,isi catatan rahasia,Secure Note",
].join("\n");

const CHROME_CSV = [
  "name,url,username,password,note",
  "GitHub,https://github.com,octocat,s3cret,catatan chrome",
].join("\n");

const FIREFOX_CSV = [
  "url,username,password,httpRealm,formActionOrigin,guid,timeCreated,timeLastUsed,timePasswordChanged",
  "https://mail.example.com,me@example.com,pw-mail,,https://mail.example.com,guid-1,1700000000000,1700000000000,1700000000000",
].join("\n");

function login(item: VaultItem): VaultLoginItem {
  if (item.type !== "login") throw new Error(`expected login, got ${item.type}`);
  return item;
}

function note(item: VaultItem): VaultSecureNoteItem {
  if (item.type !== "secure_note") {
    throw new Error(`expected secure note, got ${item.type}`);
  }
  return item;
}

describe("CSV parser", () => {
  test("handles quotes, escaped quotes, embedded commas and newlines", () => {
    const rows = parseCsv(
      '\uFEFFname,note\r\n"a, b","line 1\nline 2"\r\n"say ""hi""",plain\r\n',
    );
    expect(rows).toEqual([
      ["name", "note"],
      ["a, b", "line 1\nline 2"],
      ['say "hi"', "plain"],
    ]);
  });

  test("round-trips through the writer", () => {
    const rows = [
      ["a", 'b"c'],
      ["d,e", "f\ng"],
    ];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });

  test("rejects an unterminated quote", () => {
    expect(() => parseCsv('a,"b')).toThrow();
  });
});

describe("Bitwarden import", () => {
  test("JSON export keeps every core field", () => {
    const preview = parseImport(BITWARDEN_JSON);
    expect(preview.source).toBe("bitwarden");
    expect(preview.format).toBe("json");
    expect(preview.items).toHaveLength(3);
    expect(preview.mapping.length).toBeGreaterThan(0);

    const github = login(preview.items[0]);
    expect(github.title).toBe("GitHub");
    expect(github.username).toBe("octocat");
    expect(github.password).toBe("s3cret");
    expect(github.url).toBe("https://github.com");
    expect(github.totpSecret).toBe("JBSWY3DPEHPK3PXP");
    expect(github.favorite).toBe(true);
    expect(github.notes).toContain("work account");
    expect(github.notes).toContain("Recovery: code-123");

    const wifi = note(preview.items[1]);
    expect(wifi.title).toBe("Wi-Fi Rumah");
    expect(wifi.content).toContain("SSID: rumah");
    expect(wifi.content).toContain("Pass: rahasia");

    const card = note(preview.items[2]);
    expect(card.title).toBe("Visa BCA");
    expect(card.content).toContain("Visa");
    expect(card.content).toContain("4111111111111111");
    expect(preview.warnings.length).toBeGreaterThan(0);
  });

  test("CSV export maps folder, favorite, TOTP and note type", () => {
    const preview = parseImport(BITWARDEN_CSV);
    expect(preview.source).toBe("bitwarden");
    expect(preview.items).toHaveLength(2);

    const gitlab = login(preview.items[0]);
    expect(gitlab.title).toBe("GitLab");
    expect(gitlab.username).toBe("dev@acme.test");
    expect(gitlab.password).toBe("pw-gitlab");
    expect(gitlab.url).toBe("https://gitlab.com");
    expect(gitlab.totpSecret).toBe("JBSWY3DPEHPK3PXP");
    expect(gitlab.favorite).toBe(true);
    expect(gitlab.tags).toEqual(["dev"]);

    const secure = note(preview.items[1]);
    expect(secure.title).toBe("Catatan Aman");
    expect(secure.content).toBe("isi catatan aman");
  });
});

describe("1Password import", () => {
  test("CSV export keeps quoted title, password, OTP, tags and notes", () => {
    const preview = parseImport(ONEPASSWORD_CSV);
    expect(preview.source).toBe("onepassword");
    expect(preview.items).toHaveLength(2);

    const acme = login(preview.items[0]);
    expect(acme.title).toBe("Acme, Inc");
    expect(acme.url).toBe("https://acme.test");
    expect(acme.username).toBe("user@acme.test");
    expect(acme.password).toBe("p,a,s,s");
    expect(acme.totpSecret).toContain("otpauth://totp/");
    expect(acme.tags).toEqual(["kerja", "penting"]);
    expect(acme.favorite).toBe(true);
    expect(acme.notes).toContain("Baris satu");
    expect(acme.notes).toContain("Baris dua");

    const secure = note(preview.items[1]);
    expect(secure.title).toBe("Catatan Rahasia");
    expect(secure.content).toBe("isi catatan rahasia");
    expect(secure.tags).toEqual(["pribadi"]);
  });
});

describe("Chrome / Firefox import", () => {
  test("Chrome CSV keeps name, url, username, password and note", () => {
    const preview = parseImport(CHROME_CSV);
    expect(preview.source).toBe("chrome");
    const github = login(preview.items[0]);
    expect(github.title).toBe("GitHub");
    expect(github.url).toBe("https://github.com");
    expect(github.username).toBe("octocat");
    expect(github.password).toBe("s3cret");
    expect(github.notes).toBe("catatan chrome");
  });

  test("Firefox CSV derives the title from the hostname", () => {
    const preview = parseImport(FIREFOX_CSV);
    expect(preview.source).toBe("firefox");
    const mail = login(preview.items[0]);
    expect(mail.title).toBe("mail.example.com");
    expect(mail.username).toBe("me@example.com");
    expect(mail.password).toBe("pw-mail");
    expect(mail.url).toBe("https://mail.example.com");
  });
});

describe("source detection", () => {
  test("detects each supported format", () => {
    expect(detectImportSource(BITWARDEN_JSON).source).toBe("bitwarden");
    expect(detectImportSource(BITWARDEN_CSV).source).toBe("bitwarden");
    expect(detectImportSource(ONEPASSWORD_CSV).source).toBe("onepassword");
    expect(detectImportSource(CHROME_CSV).source).toBe("chrome");
    expect(detectImportSource(FIREFOX_CSV).source).toBe("firefox");
  });

  test("throws for an unrecognized header set", () => {
    expect(() => parseImport("foo,bar\n1,2")).toThrow(ImportError);
  });

  test("throws for an empty file", () => {
    expect(() => parseImport("   ")).toThrow(ImportError);
  });
});

function samplePayload() {
  const payload = createEmptyPayload("pribadi", new Date("2026-01-01T00:00:00Z"));
  payload.items = [
    {
      id: "itm_login",
      type: "login",
      title: "GitHub",
      tags: ["dev", "kerja"],
      favorite: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      url: "https://github.com",
      username: "octocat",
      password: "s3cret!",
      totpSecret: "JBSWY3DPEHPK3PXP",
      notes: "akun kerja",
    } satisfies VaultLoginItem,
    {
      id: "itm_api",
      type: "api_secret",
      title: "AWS Produksi",
      tags: ["cloud"],
      favorite: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      service: "aws",
      environment: "prod",
      pairs: [
        { key: "AWS_ACCESS_KEY_ID", value: "AKIA123" },
        { key: "AWS_SECRET_ACCESS_KEY", value: "shhh" },
      ],
      notes: "rotasi tiap 90 hari",
    } satisfies VaultApiSecretItem,
    {
      id: "itm_note",
      type: "secure_note",
      title: "Wi-Fi Rumah",
      tags: [],
      favorite: false,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      content: "SSID: rumah\nPass: rahasia",
    } satisfies VaultSecureNoteItem,
  ];
  return payload;
}

function withoutId(item: VaultItem) {
  const { id: _id, ...rest } = item;
  return rest;
}

describe("plaintext export", () => {
  test("JSON export round-trips every field", () => {
    const payload = samplePayload();
    const text = plaintextExportJson(payload, new Date("2026-02-01T00:00:00Z"));
    const parsed = JSON.parse(text) as {
      generator: string;
      exportedAt: string;
      items: VaultItem[];
    };
    expect(parsed.generator).toBe("AzVault");
    expect(parsed.exportedAt).toBe("2026-02-01T00:00:00.000Z");
    expect(parsed.items).toEqual(payload.items);

    const reimported = parseImport(text);
    expect(reimported.source).toBe("azvault");
    expect(reimported.items).toHaveLength(3);
    expect(login(reimported.items[0]).password).toBe("s3cret!");
  });

  test("CSV export round-trips all three item types", () => {
    const payload = samplePayload();
    const csv = plaintextExportCsv(payload.items);
    const reimported = parseImport(csv, { source: "azvault" });

    expect(reimported.items.map((item) => item.type)).toEqual([
      "login",
      "api_secret",
      "secure_note",
    ]);

    const [loginItem, apiItem, noteItem] = reimported.items;
    expect(withoutId(loginItem)).toEqual(withoutId(payload.items[0]));
    expect(withoutId(apiItem)).toEqual(withoutId(payload.items[1]));
    expect(withoutId(noteItem)).toEqual(withoutId(payload.items[2]));
  });

  test("file name helpers strip the vault extension", () => {
    expect(exportBaseName("pribadi.vault")).toBe("pribadi");
    expect(exportBaseName(null)).toBe("azvault");
    expect(plaintextExportFileName("pribadi.vault", "csv")).toBe("pribadi.csv");
  });
});

function buildTestZip(
  files: Array<{ name: string; content: string; method?: 0 | 8; flags?: number }>,
): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const rawBytes = encoder.encode(file.content);
    const method = file.method ?? 8;
    const flags = (file.flags ?? 0) | 0x0800;
    const payload =
      method === 8 ? new Uint8Array(deflateRawSync(rawBytes)) : rawBytes;

    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, flags, true);
    lv.setUint16(8, method, true);
    lv.setUint32(18, payload.length, true);
    lv.setUint32(22, rawBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lfh.set(nameBytes, 30);

    const cdfh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdfh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, flags, true);
    cv.setUint16(10, method, true);
    cv.setUint32(20, payload.length, true);
    cv.setUint32(24, rawBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cdfh.set(nameBytes, 46);

    localParts.push(lfh, payload);
    cdParts.push(cdfh);
    offset += lfh.length + payload.length;
  }

  const cdSize = cdParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const total = offset + cdSize + eocd.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const part of [...localParts, ...cdParts, eocd]) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

const SAMPLE_1PUX_DATA = JSON.stringify({
  accounts: [
    {
      vaults: [
        {
          attrs: { name: "Personal" },
          items: [
            {
              uuid: "1p-login",
              favIndex: 1,
              state: "active",
              categoryUuid: "001",
              overview: {
                title: "GitHub",
                url: "https://github.com",
                urls: [
                  { label: "web", url: "https://github.com" },
                  { label: "gist", url: "https://gist.github.com" },
                ],
                tags: ["dev", "code"],
              },
              details: {
                loginFields: [
                  { designation: "username", value: "octocat" },
                  { designation: "password", value: "s3cret-gh" },
                ],
                notesPlain: "primary account",
                sections: [
                  {
                    title: "2FA",
                    fields: [
                      {
                        title: "one-time password",
                        value: {
                          totp: "otpauth://totp/GitHub:octocat?secret=JBSWY3DPEHPK3PXP",
                        },
                      },
                    ],
                  },
                ],
              },
            },
            {
              uuid: "1p-note",
              favIndex: 0,
              state: "archived",
              categoryUuid: "003",
              overview: { title: "Catatan Pribadi", tags: ["personal"] },
              details: { notesPlain: "isi catatan rahasia" },
            },
            {
              uuid: "1p-api",
              favIndex: 0,
              state: "active",
              categoryUuid: "112",
              overview: { title: "OpenAI API" },
              details: {
                sections: [
                  {
                    title: "",
                    fields: [
                      {
                        title: "API_KEY",
                        value: { concealed: "sk-test-123" },
                      },
                    ],
                  },
                ],
              },
            },
            {
              uuid: "1p-card",
              favIndex: 0,
              state: "active",
              categoryUuid: "002",
              overview: { title: "BCA Card" },
              details: {
                sections: [
                  {
                    title: "Card",
                    fields: [
                      {
                        title: "number",
                        value: { creditCardNumber: "4111111111111111" },
                      },
                    ],
                  },
                ],
              },
            },
            {
              uuid: "1p-trashed",
              state: "trashed",
              categoryUuid: "001",
              overview: { title: "Trashed Item" },
              details: {},
            },
          ],
        },
      ],
    },
  ],
});

describe("1Password .1pux importer", () => {
  test("parses deflate-compressed .1pux archives across item types", async () => {
    const zipBytes = buildTestZip([
      { name: "export.attributes", content: '{"version":1}', method: 0 },
      { name: "export.data", content: SAMPLE_1PUX_DATA, method: 8 },
    ]);

    const preview = await parseImportFile(zipBytes, { fileName: "backup.1pux" });
    expect(preview.source).toBe("onepassword");
    expect(preview.format).toBe("1pux");
    expect(preview.skipped).toBe(1);
    expect(preview.items).toHaveLength(4);
    expect(preview.warnings).toEqual([
      '"BCA Card" (Credit Card) diimpor sebagai Secure Note.',
    ]);

    const gh = login(preview.items[0]);
    expect(gh.title).toBe("GitHub");
    expect(gh.username).toBe("octocat");
    expect(gh.password).toBe("s3cret-gh");
    expect(gh.url).toBe("https://github.com");
    expect(gh.totpSecret).toBe(
      "otpauth://totp/GitHub:octocat?secret=JBSWY3DPEHPK3PXP",
    );
    expect(gh.favorite).toBe(true);
    expect(gh.tags).toEqual(["dev", "code"]);
    expect(gh.notes).toContain("https://gist.github.com");

    const secNote = note(preview.items[1]);
    expect(secNote.title).toBe("Catatan Pribadi");
    expect(secNote.content).toBe("isi catatan rahasia");
    expect(secNote.tags).toEqual(["personal", "archived"]);

    const apiItem = preview.items[2] as VaultApiSecretItem;
    expect(apiItem.type).toBe("api_secret");
    expect(apiItem.pairs[0]?.key).toBe("API_KEY");
    expect(apiItem.pairs[0]?.value).toBe("sk-test-123");

    const card = note(preview.items[3]);
    expect(card.content).toContain("4111111111111111");
  });

  test("parses stored (uncompressed) .1pux archives", async () => {
    const zipBytes = buildTestZip([
      { name: "export.data", content: SAMPLE_1PUX_DATA, method: 0 },
    ]);
    const preview = await parseImportFile(zipBytes, {
      source: "onepassword",
      fileName: "stored.1pux",
    });
    expect(preview.items).toHaveLength(4);
  });

  test("rejects missing export.data, corrupted ZIP, or encrypted entries", async () => {
    const noDataZip = buildTestZip([{ name: "readme.txt", content: "hi" }]);
    await expect(
      parseImportFile(noDataZip, { fileName: "empty.1pux" }),
    ).rejects.toThrow(ImportError);

    const encryptedZip = buildTestZip([
      { name: "export.data", content: SAMPLE_1PUX_DATA, flags: 0x0001 },
    ]);
    await expect(
      parseImportFile(encryptedZip, { fileName: "enc.1pux" }),
    ).rejects.toThrow(ImportError);

    await expect(
      parseImportFile(new Uint8Array([1, 2, 3, 4]), { fileName: "bad.1pux" }),
    ).rejects.toThrow(ImportError);
  });
});