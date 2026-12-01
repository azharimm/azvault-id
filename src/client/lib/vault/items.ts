import type {
  ItemType,
  VaultApiSecretItem,
  VaultItem,
  VaultLoginItem,
  VaultSecureNoteItem,
} from "../crypto/types";

/**
 * Pure, platform-agnostic item helpers: factories, summaries, secret access,
 * `.env` serialisation, tag aggregation, and the local search/filter engine.
 * Kept free of DOM APIs so it can be unit-tested in Bun.
 */

export function newItemId(): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      return crypto.randomUUID();
    }
  } catch {
    /* fall through */
  }
  return `itm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function createEmptyItem(type: ItemType): VaultItem {
  const base = {
    id: newItemId(),
    title: "",
    tags: [] as string[],
    favorite: false,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };

  if (type === "login") {
    return {
      ...base,
      type: "login",
      url: "",
      username: "",
      password: "",
      totpSecret: "",
      notes: "",
    } satisfies VaultLoginItem;
  }
  if (type === "api_secret") {
    return {
      ...base,
      type: "api_secret",
      service: "",
      environment: "prod",
      pairs: [{ key: "", value: "" }],
      notes: "",
    } satisfies VaultApiSecretItem;
  }
  return {
    ...base,
    type: "secure_note",
    content: "",
  } satisfies VaultSecureNoteItem;
}

/** Trim text fields and drop empty optional strings before persisting. */
export function normalizeItem(item: VaultItem): VaultItem {
  const title = item.title.trim() || "Tanpa judul";
  const tags = Array.from(
    new Set(item.tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean)),
  );
  const base = {
    ...item,
    title,
    tags,
    updatedAt: nowIso(),
  };

  if (base.type === "login") {
    return {
      ...base,
      url: base.url?.trim() || undefined,
      username: base.username?.trim() || undefined,
      password: base.password ?? "",
      totpSecret: base.totpSecret?.trim() || undefined,
      notes: base.notes?.trim() || undefined,
    };
  }
  if (base.type === "api_secret") {
    return {
      ...base,
      service: base.service?.trim() || undefined,
      pairs: base.pairs
        .map((pair) => ({ key: pair.key.trim(), value: pair.value }))
        .filter((pair) => pair.key.length > 0 || pair.value.length > 0),
      notes: base.notes?.trim() || undefined,
    };
  }
  return { ...base, content: base.content };
}

export const ITEM_TYPE_LABEL: Record<ItemType, string> = {
  login: "Login",
  api_secret: "API Key / Env",
  secure_note: "Secure Note",
};

export const ENVIRONMENT_LABEL: Record<
  NonNullable<VaultApiSecretItem["environment"]>,
  string
> = {
  prod: "PROD",
  staging: "STAGING",
  dev: "DEV",
};

/** One-line subtitle shown under the item title in the list. */
export function itemSubtitle(item: VaultItem): string {
  if (item.type === "login") {
    return item.username || item.url || "Login";
  }
  if (item.type === "api_secret") {
    const count = item.pairs.filter((pair) => pair.key).length;
    return [item.service, `${count} key`].filter(Boolean).join(" · ");
  }
  const firstLine = item.content.split("\n", 1)[0] ?? "";
  return firstLine || "Secure note";
}

export type SecretField = {
  label: string;
  value: string;
};

/** The representative secret used by quick-copy actions. */
export function primarySecret(item: VaultItem): SecretField | null {
  if (item.type === "login") {
    if (!item.password) return null;
    return { label: "Password", value: item.password };
  }
  if (item.type === "api_secret") {
    const first = item.pairs.find((pair) => pair.value);
    if (!first) return null;
    return { label: first.key || "Value", value: first.value };
  }
  if (!item.content) return null;
  return { label: "Catatan", value: item.content };
}

/** All copyable secret fields for the detail pane, in display order. */
export function secretFields(item: VaultItem): SecretField[] {
  if (item.type === "login") {
    const fields: SecretField[] = [];
    if (item.username) fields.push({ label: "Username", value: item.username });
    if (item.password) fields.push({ label: "Password", value: item.password });
    if (item.totpSecret) fields.push({ label: "2FA Secret", value: item.totpSecret });
    return fields;
  }
  if (item.type === "api_secret") {
    return item.pairs
      .filter((pair) => pair.key || pair.value)
      .map((pair) => ({ label: pair.key || "Value", value: pair.value }));
  }
  return item.content ? [{ label: "Catatan", value: item.content }] : [];
}

function quoteEnvValue(value: string): string {
  if (value === "") return '""';
  if (/[\s"'#=]/.test(value)) {
    return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
  }
  return value;
}

/** Renders API secret pairs as a `.env` document. */
export function toEnvFile(item: VaultApiSecretItem): string {
  const lines = item.pairs
    .filter((pair) => pair.key.trim())
    .map((pair) => `${pair.key.trim()}=${quoteEnvValue(pair.value)}`);
  return `${lines.join("\n")}\n`;
}

export type ItemFilter = {
  query?: string;
  type?: ItemType | "all" | "favorite";
  tag?: string | null;
};

function scoreTerm(item: VaultItem, term: string): number {
  let score = 0;
  const title = item.title.toLowerCase();
  if (title === term) score += 100;
  else if (title.startsWith(term)) score += 60;
  else if (title.includes(term)) score += 40;

  for (const tag of item.tags) {
    if (tag.includes(term)) score += 25;
  }

  if (item.type === "login") {
    if (item.username?.toLowerCase().includes(term)) score += 20;
    if (item.url?.toLowerCase().includes(term)) score += 15;
    if (item.notes?.toLowerCase().includes(term)) score += 3;
  } else if (item.type === "api_secret") {
    if (item.service?.toLowerCase().includes(term)) score += 20;
    if (item.environment?.toLowerCase().includes(term)) score += 10;
    if (item.pairs.some((pair) => pair.key.toLowerCase().includes(term))) {
      score += 8;
    }
  } else if (item.content.toLowerCase().includes(term)) {
    score += 5;
  }

  return score;
}

/** Weighted multi-term match; all terms must match somewhere (AND). */
export function scoreItem(item: VaultItem, query: string): number {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return 1;
  let total = 0;
  for (const term of terms) {
    const termScore = scoreTerm(item, term);
    if (termScore === 0) return 0;
    total += termScore;
  }
  return total;
}

/**
 * Local filter + search. Linear scan with a small constant, comfortably under
 * the 100ms budget for realistic vault sizes (thousands of items).
 */
export function filterItems(
  items: VaultItem[],
  filter: ItemFilter = {},
): VaultItem[] {
  const { query = "", type = "all", tag = null } = filter;

  const matched: Array<{ item: VaultItem; score: number }> = [];
  for (const item of items) {
    if (type === "favorite" && !item.favorite) continue;
    if (type !== "all" && type !== "favorite" && item.type !== type) continue;
    if (tag && !item.tags.includes(tag)) continue;
    const score = scoreItem(item, query);
    if (score === 0) continue;
    matched.push({ item, score });
  }

  matched.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.item.favorite !== b.item.favorite) return a.item.favorite ? -1 : 1;
    return b.item.updatedAt.localeCompare(a.item.updatedAt);
  });

  return matched.map((entry) => entry.item);
}

export function collectTags(items: VaultItem[]): string[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const tag of item.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
    .map(([tag]) => tag);
}
