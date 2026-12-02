import { afterEach, describe, expect, test } from "bun:test";

import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  en,
  id,
  interpolate,
  loadLanguage,
  localizeMessage,
  saveLanguage,
  translate,
  type MessageKey,
} from "../src/client/lib/i18n";

const originalLocalStorage = Object.getOwnPropertyDescriptor(
  globalThis,
  "localStorage",
);
const originalDocument = Object.getOwnPropertyDescriptor(
  globalThis,
  "document",
);

function extractPlaceholders(text: string): string[] {
  const found = new Set<string>();
  const regex = /\{(\w+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    found.add(match[1]);
  }
  return Array.from(found).sort();
}

afterEach(() => {
  if (originalLocalStorage) {
    Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  } else {
    delete (globalThis as Record<string, unknown>).localStorage;
  }
  if (originalDocument) {
    Object.defineProperty(globalThis, "document", originalDocument);
  } else {
    delete (globalThis as Record<string, unknown>).document;
  }
});

describe("i18n dictionary parity", () => {
  test("id and en have identical key sets", () => {
    const idKeys = Object.keys(id).sort();
    const enKeys = Object.keys(en).sort();
    expect(enKeys).toEqual(idKeys);
    expect(idKeys.length).toBeGreaterThan(150);
  });

  test("no translation value is empty and placeholders match", () => {
    for (const key of Object.keys(id) as MessageKey[]) {
      expect(id[key].trim().length).toBeGreaterThan(0);
      expect(en[key].trim().length).toBeGreaterThan(0);
      expect(extractPlaceholders(en[key])).toEqual(
        extractPlaceholders(id[key]),
      );
    }
  });

  test("interpolate replaces variables cleanly", () => {
    expect(interpolate("Wait {clock}s", { clock: "00:30" })).toBe("Wait 00:30s");
    expect(
      translate("en", "importExport.showingRows", { shown: 25, total: 100 }),
    ).toBe("Showing 25 of 100 items.");
    expect(
      translate("id", "importExport.showingRows", { shown: 25, total: 100 }),
    ).toBe("Menampilkan 25 dari 100 item.");
  });
});

describe("i18n persistence", () => {
  test("defaults to id and persists id/en in localStorage", () => {
    const store = new Map<string, string>();
    const fakeDoc = {
      documentElement: { lang: "id" },
      title: "",
    };
    Object.defineProperty(globalThis, "localStorage", {
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
      configurable: true,
    });
    Object.defineProperty(globalThis, "document", {
      value: fakeDoc,
      configurable: true,
    });

    expect(loadLanguage()).toBe(DEFAULT_LANGUAGE);
    expect(loadLanguage()).toBe("id");

    saveLanguage("en");
    expect(store.get(LANGUAGE_STORAGE_KEY)).toBe("en");
    expect(fakeDoc.documentElement.lang).toBe("en");
    expect(loadLanguage()).toBe("en");

    saveLanguage("id");
    expect(store.get(LANGUAGE_STORAGE_KEY)).toBe("id");
    expect(fakeDoc.documentElement.lang).toBe("id");
    expect(loadLanguage()).toBe("id");

    store.set(LANGUAGE_STORAGE_KEY, "fr");
    expect(loadLanguage()).toBe("id");
  });
});

describe("localizeMessage()", () => {
  test("translates core vault, crypto, and importer messages in English", () => {
    expect(localizeMessage("Izin tulis file ditolak.", "id")).toBe(
      "Izin tulis file ditolak.",
    );
    expect(localizeMessage("Izin tulis file ditolak.", "en")).toBe(
      "File write permission denied.",
    );
    expect(localizeMessage("PIN harus 4–8 digit.", "en")).toBe(
      "PIN must be 4–8 digits.",
    );
    expect(localizeMessage('Field "aad" tidak valid.', "en")).toBe(
      'Field "aad" is invalid.',
    );
    expect(
      localizeMessage('Kartu "Visa" diimpor sebagai Secure Note.', "en"),
    ).toBe('Card "Visa" imported as a Secure Note.');
  });
});
