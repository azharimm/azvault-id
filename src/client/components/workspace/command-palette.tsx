import { CornerDownLeft, FileText, KeyRound, Search, Server } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { HighlightText } from "@/components/ui/highlight-text";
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
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo(
    () => filterItems(items, { query }).slice(0, 30),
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

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-pal-idx="${activeIndex}"]`,
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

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
    <div
      className="av-modal-wrap av-pal-wrap"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("commandPalette.ariaLabel")}
        className="av-modal pal"
      >
        <div className="av-pal-in">
          <Search className="pal-ico size-[18px]" aria-hidden="true" />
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
            autoComplete="off"
          />
          <kbd className="av-kbd">esc</kbd>
        </div>

        <div ref={listRef} className="av-pal-list" role="listbox">
          {results.length > 0 ? (
            results.map((item, index) => {
              const Icon = TYPE_ICON[item.type];
              const active = index === activeIndex;
              const secret = primarySecret(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  data-pal-idx={index}
                  aria-selected={active}
                  onMouseMove={() => {
                    if (activeIndex !== index) setActiveIndex(index);
                  }}
                  onClick={() => choose(item)}
                  className="av-pal-it"
                >
                  <span className={cn("av-tt", item.type)} aria-hidden="true">
                    <Icon className="size-[15px]" />
                  </span>
                  <span className="m">
                    <b>
                      <HighlightText text={item.title} query={query} />
                    </b>
                    <small>
                      <HighlightText text={subtitleFor(item)} query={query} />
                    </small>
                  </span>
                  {secret ? (
                    <span className="ret">
                      {t("commandPalette.quickCopyHint")}{" "}
                      <CornerDownLeft className="size-3" aria-hidden="true" />
                    </span>
                  ) : null}
                </button>
              );
            })
          ) : (
            <div className="av-empty">
              <span className="av-tt secure_note" aria-hidden="true">
                <Search className="size-6" />
              </span>
              <b>{t("commandPalette.noResults")}</b>
              <p>{t("commandPalette.tryAnotherKeyword")}</p>
            </div>
          )}
        </div>

        <div className="av-pal-foot">
          <span>
            <kbd className="av-kbd">↑</kbd>
            <kbd className="av-kbd">↓</kbd> {t("commandPalette.navHint")}
          </span>
          <span>
            <kbd className="av-kbd">⏎</kbd> {t("commandPalette.openHint")}
          </span>
          <span className="av-hide-s">
            <kbd className="av-kbd">⌘⏎</kbd> {t("commandPalette.copyHint")}
          </span>
          <span className="grow" />
          <span>
            {t("commandPalette.resultsCount", { count: results.length })}
          </span>
        </div>
      </div>
    </div>
  );
}
