import {
  FileText,
  KeyRound,
  Plus,
  Search,
  Server,
  Star,
  X,
} from "lucide-react";

import type { VaultItem } from "@/lib/crypto/types";
import { useI18n } from "@/lib/i18n";
import { ENVIRONMENT_LABEL } from "@/lib/vault/items";
import { cn } from "@/lib/utils";

const TYPE_ICON = {
  login: KeyRound,
  api_secret: Server,
  secure_note: FileText,
} as const;

function ItemRow({
  item,
  selected,
  onSelect,
}: {
  item: VaultItem;
  selected: boolean;
  onSelect: () => void;
}) {
  const { t } = useI18n();
  const Icon = TYPE_ICON[item.type];

  const subtitle = (() => {
    if (item.type === "login") {
      return item.username || item.url || t("itemType.login");
    }
    if (item.type === "api_secret") {
      const count = item.pairs.filter((pair) => pair.key).length;
      return [item.service, t("itemList.keyCount", { count })]
        .filter(Boolean)
        .join(" · ");
    }
    const firstLine = item.content.split("\n", 1)[0] ?? "";
    return firstLine || t("itemList.fallbackNote");
  })();

  const typeLabel =
    item.type === "login"
      ? t("itemType.login")
      : item.type === "api_secret"
        ? t("itemType.api_secret")
        : t("itemType.secure_note");

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full items-start gap-3 border-l-2 px-3 py-2.5 text-left transition-colors",
        selected
          ? "border-brand-600 bg-brand-50/70 dark:border-brand-500 dark:bg-brand-900/25"
          : "border-transparent hover:bg-paper-rail/70 dark:hover:bg-vault-rail/70",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border",
          selected
            ? "border-brand-500/30 bg-brand-100/60 text-brand-800 dark:bg-brand-900/40 dark:text-brand-400"
            : "border-paper-border bg-paper-card text-paper-muted dark:border-vault-border dark:bg-vault-card dark:text-vault-muted",
        )}
      >
        <Icon className="size-4" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{item.title}</span>
          {item.favorite ? (
            <Star className="size-3 shrink-0 fill-brass-500 text-brass-500" />
          ) : null}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5">
          <span className="truncate text-[11px] text-paper-muted dark:text-vault-muted">
            {subtitle}
          </span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-1">
          <span className="rounded bg-paper-rail px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-paper-muted dark:bg-vault-rail dark:text-vault-muted">
            {typeLabel}
          </span>
          {item.type === "api_secret" && item.environment ? (
            <span className="rounded bg-brass-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-brass-700 dark:bg-brass-700/20 dark:text-brass-400">
              {ENVIRONMENT_LABEL[item.environment]}
            </span>
          ) : null}
          {item.type === "login" && item.totpSecret ? (
            <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-brand-700 dark:bg-brand-900/40 dark:text-brand-500">
              2FA
            </span>
          ) : null}
          {item.tags.slice(0, 2).map((tag) => (
            <span
              key={tag}
              className="rounded px-1.5 py-0.5 text-[9px] text-paper-muted dark:text-vault-muted"
            >
              #{tag}
            </span>
          ))}
        </span>
      </span>
    </button>
  );
}

export function ItemList({
  items,
  totalCount,
  selectedId,
  onSelect,
  query,
  onQueryChange,
  onOpenNew,
  hasFilters,
  onClearFilters,
}: {
  items: VaultItem[];
  totalCount: number;
  selectedId: string | null;
  onSelect: (item: VaultItem) => void;
  query: string;
  onQueryChange: (value: string) => void;
  onOpenNew: () => void;
  hasFilters: boolean;
  onClearFilters: () => void;
}) {
  const { t } = useI18n();

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-paper-bg dark:bg-vault-bg">
      <div className="flex items-center gap-2 border-b border-paper-border px-3 py-2.5 dark:border-vault-border">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-paper-muted dark:text-vault-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={t("itemList.searchPlaceholder")}
            className="w-full rounded-lg border border-paper-border bg-paper-card py-1.5 pl-8 pr-8 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600/20 dark:border-vault-border dark:bg-vault-card dark:focus:border-brand-500"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label={t("itemList.clearSearchAria")}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onOpenNew}
          aria-label={t("itemList.newItemAria")}
          className="rounded-lg border border-paper-border bg-paper-card p-1.5 text-paper-muted hover:border-brand-600/40 hover:text-paper-ink sm:hidden dark:border-vault-border dark:bg-vault-card dark:text-vault-muted dark:hover:text-vault-ink"
        >
          <Plus className="size-4" />
        </button>
      </div>

      <div className="flex items-center justify-between px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-vault-muted">
        <span>{t("itemList.countItems", { count: items.length })}</span>
        {hasFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="font-medium text-brand-700 hover:underline dark:text-brand-500"
          >
            {t("itemList.resetFilter")}
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {items.length > 0 ? (
          <ul className="divide-y divide-paper-border dark:divide-vault-border">
            {items.map((item) => (
              <li key={item.id}>
                <ItemRow
                  item={item}
                  selected={item.id === selectedId}
                  onSelect={() => onSelect(item)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex size-11 items-center justify-center rounded-xl border border-paper-border bg-paper-card text-paper-muted dark:border-vault-border dark:bg-vault-card dark:text-vault-muted">
              <Search className="size-5" />
            </span>
            <p className="mt-3 text-sm font-semibold">
              {totalCount === 0
                ? t("itemList.emptyTitle")
                : t("itemList.noResultsTitle")}
            </p>
            <p className="mt-1 max-w-[16rem] text-xs text-paper-muted dark:text-vault-muted">
              {totalCount === 0
                ? t("itemList.emptyDesc")
                : t("itemList.noResultsDesc")}
            </p>
            {totalCount === 0 ? (
              <button
                type="button"
                onClick={onOpenNew}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-brand-50 hover:bg-brand-800 dark:bg-brand-600"
              >
                <Plus className="size-3.5" />
                {t("itemList.createFirstBtn")}
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
