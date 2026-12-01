import { describe, expect, test } from "bun:test";

import type {
  VaultApiSecretItem,
  VaultItem,
  VaultLoginItem,
  VaultSecureNoteItem,
} from "../src/client/lib/crypto/types";
import {
  collectTags,
  createEmptyItem,
  filterItems,
  itemSubtitle,
  normalizeItem,
  primarySecret,
  scoreItem,
  toEnvFile,
} from "../src/client/lib/vault/items";

function login(overrides: Partial<VaultLoginItem> = {}): VaultLoginItem {
  return {
    ...(createEmptyItem("login") as VaultLoginItem),
    title: "GitHub",
    username: "octocat",
    password: "s3cret",
    ...overrides,
  };
}

function apiSecret(
  overrides: Partial<VaultApiSecretItem> = {},
): VaultApiSecretItem {
  return {
    ...(createEmptyItem("api_secret") as VaultApiSecretItem),
    title: "AWS Production",
    service: "aws",
    environment: "prod",
    pairs: [
      { key: "AWS_ACCESS_KEY_ID", value: "AKIA123" },
      { key: "AWS_SECRET_ACCESS_KEY", value: "shhh" },
    ],
    ...overrides,
  };
}

function note(
  overrides: Partial<VaultSecureNoteItem> = {},
): VaultSecureNoteItem {
  return {
    ...(createEmptyItem("secure_note") as VaultSecureNoteItem),
    title: "Wi-Fi Rumah",
    content: "SSID: rumah\nPass: rahasia",
    ...overrides,
  };
}

describe("item factories", () => {
  test("createEmptyItem returns a valid item for each type", () => {
    expect(createEmptyItem("login").type).toBe("login");
    expect(createEmptyItem("api_secret").type).toBe("api_secret");
    expect(createEmptyItem("secure_note").type).toBe("secure_note");
    const ids = new Set([
      createEmptyItem("login").id,
      createEmptyItem("login").id,
      createEmptyItem("login").id,
    ]);
    expect(ids.size).toBe(3);
  });

  test("normalizeItem trims title, dedupes tags, drops empty optionals", () => {
    const normalized = normalizeItem(
      login({ title: "  GitHub  ", tags: [" Dev ", "dev", ""], url: "   " }),
    ) as VaultLoginItem;
    expect(normalized.title).toBe("GitHub");
    expect(normalized.tags).toEqual(["dev"]);
    expect(normalized.url).toBeUndefined();
    expect(normalized.password).toBe("s3cret");
  });

  test("normalizeItem falls back to a placeholder title", () => {
    expect(normalizeItem(login({ title: "   " })).title).toBe("Tanpa judul");
  });
});

describe("item summaries and secrets", () => {
  test("itemSubtitle varies by type", () => {
    expect(itemSubtitle(login())).toBe("octocat");
    expect(itemSubtitle(apiSecret())).toContain("aws");
    expect(itemSubtitle(note())).toBe("SSID: rumah");
  });

  test("primarySecret picks the representative secret", () => {
    expect(primarySecret(login())?.value).toBe("s3cret");
    expect(primarySecret(apiSecret())?.value).toBe("AKIA123");
    expect(primarySecret(note())?.value).toContain("rahasia");
    expect(primarySecret(login({ password: "" }))).toBeNull();
  });
});

describe("toEnvFile", () => {
  test("emits KEY=value lines and skips empty keys", () => {
    const env = toEnvFile(
      apiSecret({
        pairs: [
          { key: "A", value: "1" },
          { key: "", value: "ignored" },
          { key: "B", value: "two words" },
        ],
      }),
    );
    expect(env).toBe('A=1\nB="two words"\n');
  });

  test("escapes quotes and newlines", () => {
    const env = toEnvFile(
      apiSecret({ pairs: [{ key: "X", value: 'a"b\nc' }] }),
    );
    expect(env).toBe('X="a\\"b\\nc"\n');
  });
});

describe("search & filter", () => {
  const items: VaultItem[] = [
    login({ title: "GitHub", username: "octocat", tags: ["dev"] }),
    login({ title: "Gmail", username: "me@gmail.com", tags: ["pribadi"] }),
    apiSecret({ title: "Stripe Live", service: "stripe", tags: ["dev", "keuangan"] }),
    note({ title: "Wi-Fi Rumah", content: "SSID: rumah", tags: ["pribadi"] }),
  ];

  test("matches title, username, service, and tag", () => {
    expect(filterItems(items, { query: "github" }).map((i) => i.title)).toEqual([
      "GitHub",
    ]);
    expect(filterItems(items, { query: "octo" }).map((i) => i.title)).toEqual([
      "GitHub",
    ]);
    expect(filterItems(items, { query: "stripe" }).map((i) => i.title)).toEqual([
      "Stripe Live",
    ]);
    expect(filterItems(items, { query: "keuangan" }).map((i) => i.title)).toEqual([
      "Stripe Live",
    ]);
  });

  test("requires every term to match (AND)", () => {
    expect(filterItems(items, { query: "github octocat" })).toHaveLength(1);
    expect(filterItems(items, { query: "github gmail" })).toHaveLength(0);
  });

  test("filters by type, favorite, and tag", () => {
    expect(filterItems(items, { type: "login" })).toHaveLength(2);
    expect(filterItems(items, { type: "api_secret" })).toHaveLength(1);
    expect(filterItems(items, { type: "secure_note" })).toHaveLength(1);
    expect(filterItems(items, { type: "favorite" })).toHaveLength(0);
    expect(filterItems(items, { tag: "dev" })).toHaveLength(2);

    const favorite = login({ favorite: true });
    expect(filterItems([favorite], { type: "favorite" })).toHaveLength(1);
  });

  test("ranks exact and prefix title matches above body matches", () => {
    const list = [login({ title: "Git" }), login({ title: "GitHub" })];
    expect(scoreItem(list[0], "git")).toBeGreaterThan(
      scoreItem(list[1], "git"),
    );
    expect(filterItems(list, { query: "git" })[0].title).toBe("Git");
  });

  test("collectTags counts and orders tags", () => {
    expect(collectTags(items)).toEqual(["dev", "pribadi", "keuangan"]);
  });

  test("search across 5000 items stays under 100ms", () => {
    const big: VaultItem[] = Array.from({ length: 5000 }, (_, index) =>
      login({ title: `Item ${index}`, username: `user${index}` }),
    );
    const start = performance.now();
    const result = filterItems(big, { query: "item 4999" });
    const elapsed = performance.now() - start;
    expect(result).toHaveLength(1);
    expect(elapsed).toBeLessThan(100);
  });
});