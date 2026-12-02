import { CornerDownLeft, FileText, KeyRound, Search, Server } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { VaultItem } from "@/lib/crypto/types";
import { useI18n } from "@/lib/i18n";
import { useClipboard } from "@/lib/vault/clipboard";
import { filterItems, primarySecret } from "@/lib/vault/items";
import { cn } from "@/lib/utils";

const TYPE_ICON = {
  login: KeyRound,
  api_secret: Server,
  secure_note: FileText,
} as const;

export function CommandPalette({
  open,
  onClose,
  items,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  items: VaultItem[];
  onSelect: (item: VaultItem) => void;
}) {
  const { t } = useI18n();
  const { copy } = useClipboard();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(
    () => filterItems(items, { query }).slice(0, 40),
    [items, query],
  );

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const choose = (item: VaultItem) => {
    onSelect(item);
    onClose();
  };

  const quickCopy = (item: VaultItem) => {
    const secret = primarySecret(item);
    if (secret) {
      const label =
        secret.label === "Catatan"
          ? t("itemDetail.noteLabel")
          : secret.label === "Value"
            ? t("itemDetail.valueFallback")
            : secret.label;
      void copy(label, secret.value);
    }
    onClose();
  };

  const itemTypeLabel = (type: VaultItem["type"]) =>
    type === "login"
      ? t("itemType.login")
      : type === "api_secret"
        ? t("itemType.api_secret")
        : t("itemType.secure_note");

  const subtitleFor = (item: VaultItem) => {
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
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-start justify-center px-3 pt-[12vh] sm:pt-[16vh]">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("commandPalette.ariaLabel")}
        className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-paper-border bg-paper-card shadow-2xl dark:border-vault-border dark:bg-vault-card"
      >
        <div className="flex items-center gap-2 border-b border-paper-border px-3.5 py-3 dark:border-vault-border">
          <Search className="size-4 shrink-0 text-paper-muted dark:text-vault-muted" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                onClose();
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((index) =>
                  results.length === 0 ? 0 : (index + 1) % results.length,
                );
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((index) =>
                  results.length === 0
                    ? 0
                    : (index - 1 + results.length) % results.length,
                );
              } else if (event.key === "Enter") {
                event.preventDefault();
                const active = results[activeIndex];
                if (!active) return;
                if (event.metaKey || event.ctrlKey) quickCopy(active);
                else choose(active);
              }
            }}
            placeholder={t("commandPalette.placeholder")}
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-paper-muted dark:placeholder:text-vault-muted"
          />
          <kbd className="mono-tabular rounded border border-paper-border px-1.5 py-0.5 text-[10px] text-paper-muted dark:border-vault-border dark:text-vault-muted">
            Esc
          </kbd>
        </div>

        <div className="max-h-[50vh] overflow-y-auto">
          {results.length > 0 ? (
            <ul className="py-1">
              {results.map((item, index) => {
                const Icon = TYPE_ICON[item.type];
                const active = index === activeIndex;
                const secret = primarySecret(item);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => choose(item)}
                      className={cn(
                        "flex w-full items-center gap-2.5 px-3.5 py-2 text-left transition-colors",
                        active
                          ? "bg-brand-50 dark:bg-brand-900/25"
                          : "hover:bg-paper-rail/70 dark:hover:bg-vault-rail/70",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-7 shrink-0 items-center justify-center rounded-md border",
                          active
                            ? "border-brand-500/30 bg-brand-100/60 text-brand-800 dark:bg-brand-900/40 dark:text-brand-400"
                            : "border-paper-border bg-paper-bg text-paper-muted dark:border-vault-border dark:bg-vault-bg dark:text-vault-muted",
                        )}
                      >
                        <Icon className="size-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {item.title}
                        </span>
                        <span className="block truncate text-[11px] text-paper-muted dark:text-vault-muted">
                          {itemTypeLabel(item.type)} · {subtitleFor(item)}
                        </span>
                      </span>
                      {secret ? (
                        <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] text-paper-muted dark:text-vault-muted">
                          {active ? t("commandPalette.quickCopyHint") : ""}
                        </span>
                      ) : null}
                      {active ? (
                        <CornerDownLeft className="size-3.5 shrink-0 text-paper-muted dark:text-vault-muted" />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium">
                {t("commandPalette.noResults")}
              </p>
              <p className="mt-1 text-xs text-paper-muted dark:text-vault-muted">
                {t("commandPalette.tryAnotherKeyword")}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-paper-border px-3.5 py-2 text-[10px] text-paper-muted dark:border-vault-border dark:text-vault-muted">
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="mono-tabular rounded border border-paper-border px-1 dark:border-vault-border">
                ↑
              </kbd>
              <kbd className="mono-tabular rounded border border-paper-border px-1 dark:border-vault-border">
                ↓
              </kbd>
              {t("commandPalette.navHint")}
            </span>
            <span className="flex items-center gap-1">
              <kbd className="mono-tabular rounded border border-paper-border px-1 dark:border-vault-border">
                ⏎
              </kbd>
              {t("commandPalette.openHint")}
            </span>
            <span className="hidden items-center gap-1 sm:flex">
              <kbd className="mono-tabular rounded border border-paper-border px-1 dark:border-vault-border">
                ⌘⏎
              </kbd>
              {t("commandPalette.copyHint")}
            </span>
          </span>
          <span>
            {t("commandPalette.resultsCount", { count: results.length })}
          </span>
        </div>
      </div>
    </div>
  );
}
