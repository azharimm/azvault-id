import {
  ChevronRight,
  FileLock2,
  FileText,
  KeyRound,
  Plus,
  Search,
  Server,
  Star,
  X,
} from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";

import { HighlightText } from "@/components/ui/highlight-text";
import type { VaultItem } from "@/lib/crypto/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const TYPE_ICON = {
  login: KeyRound,
  api_secret: Server,
  secure_note: FileText,
} as const;

export function ItemList({
  items,
  totalCount,
  selectedId,
  flashItemId = null,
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
  flashItemId?: string | null;
  onSelect: (item: VaultItem) => void;
  query: string;
  onQueryChange: (value: string) => void;
  onOpenNew: () => void;
  hasFilters: boolean;
  onClearFilters: () => void;
}) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  const prevIdsRef = useRef<Set<string>>(new Set());

  const seenBefore = prevIdsRef.current;

  useEffect(() => {
    prevIdsRef.current = new Set(items.map((item) => item.id));
  }, [items]);

  useEffect(() => {
    if (!flashItemId || !rowsRef.current) return;
    const row = rowsRef.current.querySelector<HTMLElement>(
      `[data-item-id="${CSS.escape(flashItemId)}"]`,
    );
    row?.scrollIntoView({ block: "nearest" });
  }, [flashItemId]);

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

  const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const container = rowsRef.current;
    if (!container) return;
    const buttons = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button.av-it"),
    );
    if (buttons.length === 0) return;
    const activeEl = document.activeElement as HTMLButtonElement | null;
    const idx = activeEl ? buttons.indexOf(activeEl) : -1;
    const nextIdx =
      idx < 0
        ? 0
        : Math.max(
            0,
            Math.min(buttons.length - 1, idx + (event.key === "ArrowDown" ? 1 : -1)),
          );
    const nextBtn = buttons[nextIdx];
    if (nextBtn) {
      event.preventDefault();
      nextBtn.focus();
      const targetItem = items[nextIdx];
      if (targetItem) onSelect(targetItem);
    }
  };

  let animIndex = 0;

  return (
    <section className="av-list">
      <div className="av-l-head">
        <div className={cn("av-input av-l-search", query && "has")}>
          <Search className="av-in-ico size-[15px]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={t("itemList.searchPlaceholder")}
            autoComplete="off"
          />
          <button
            type="button"
            onClick={() => {
              onQueryChange("");
              inputRef.current?.focus();
            }}
            aria-label={t("itemList.clearSearchAria")}
            className="av-icon-btn av-qx"
          >
            <X className="size-3" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenNew}
          aria-label={t("itemList.newItemAria")}
          className="av-btn av-btn-primary av-btn-sm av-btn-icon shrink-0"
        >
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className={cn("av-l-meta", hasFilters && "filtered")}>
        <span>{t("itemList.countItems", { count: items.length })}</span>
        <button
          type="button"
          onClick={onClearFilters}
          className="av-linkbtn"
        >
          {t("itemList.resetFilter")}
        </button>
      </div>

      <div
        ref={rowsRef}
        className="av-l-rows"
        role="listbox"
        onKeyDown={handleListKeyDown}
      >
        {items.length > 0 ? (
          items.map((item) => {
            const Icon = TYPE_ICON[item.type];
            const isNewToView = !seenBefore.has(item.id);
            const stagger = isNewToView ? Math.min(animIndex++, 12) : 0;
            const selected = item.id === selectedId;
            const flashed = item.id === flashItemId;
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                data-item-id={item.id}
                aria-selected={selected}
                onClick={() => onSelect(item)}
                style={
                  isNewToView
                    ? ({ "--i": stagger } as React.CSSProperties)
                    : undefined
                }
                className={cn(
                  "av-it",
                  isNewToView && "anim",
                  flashed && "flash",
                )}
              >
                <span className={cn("av-tt", item.type)} aria-hidden="true">
                  <Icon className="size-[17px]" />
                </span>
                <span className="m">
                  <b>
                    <span>
                      <HighlightText text={item.title} query={query} />
                    </span>
                    {item.favorite ? <Star aria-hidden="true" /> : null}
                  </b>
                  <small>
                    <HighlightText text={subtitleFor(item)} query={query} />
                  </small>
                  {item.tags.length > 0 ? (
                    <span className="tgs">
                      {item.tags.slice(0, 2).map((tag) => (
                        <span key={tag} className="av-tagchip">
                          {tag}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </span>
                <ChevronRight
                  className="chev size-[15px] shrink-0"
                  aria-hidden="true"
                />
              </button>
            );
          })
        ) : totalCount === 0 ? (
          <div className="av-empty">
            <span className="av-tt login" aria-hidden="true">
              <FileLock2 className="size-6" />
            </span>
            <b>{t("itemList.emptyTitle")}</b>
            <p>{t("itemList.emptyDesc")}</p>
            <button
              type="button"
              onClick={onOpenNew}
              className="av-btn av-btn-primary av-btn-sm"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>{t("itemList.createFirstBtn")}</span>
            </button>
          </div>
        ) : (
          <div className="av-empty">
            <span className="av-tt secure_note" aria-hidden="true">
              <Search className="size-6" />
            </span>
            <b>{t("itemList.noResultsTitle")}</b>
            <p>{t("itemList.noResultsDesc")}</p>
            <button
              type="button"
              onClick={onClearFilters}
              className="av-btn av-btn-outline av-btn-sm"
            >
              {t("itemList.resetFilter")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
