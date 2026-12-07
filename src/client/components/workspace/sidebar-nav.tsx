import {
  ArrowLeftRight,
  Clock,
  Download,
  FileText,
  Hash,
  KeyRound,
  LayoutList,
  Loader2,
  LockKeyhole,
  Minus,
  Plus,
  Server,
  Star,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { QuickUnlockDialog } from "@/components/workspace/quick-unlock-dialog";
import type { ItemType } from "@/lib/crypto/types";
import { useI18n, type MessageKey } from "@/lib/i18n";
import {
  MAX_AUTO_LOCK_MINUTES,
  MIN_AUTO_LOCK_MINUTES,
  useVault,
} from "@/lib/vault/provider";
import { cn } from "@/lib/utils";

export type NavFilter = ItemType | "all" | "favorite";

const CATEGORIES: Array<{
  key: NavFilter;
  labelKey: MessageKey;
  icon: typeof LayoutList;
}> = [
  { key: "all", labelKey: "sidebar.allItems", icon: LayoutList },
  { key: "favorite", labelKey: "sidebar.favorites", icon: Star },
  { key: "login", labelKey: "sidebar.login2fa", icon: KeyRound },
  { key: "api_secret", labelKey: "sidebar.apiKeyEnv", icon: Server },
  { key: "secure_note", labelKey: "sidebar.secureNote", icon: FileText },
];

export function SidebarNav({
  type,
  onTypeChange,
  tag,
  onTagChange,
  tags,
  counts,
  onOpenNew,
  onNavigate,
  onOpenImportExport,
  onOpenQuickUnlock,
  showMobilePrefs = false,
}: {
  type: NavFilter;
  onTypeChange: (value: NavFilter) => void;
  tag: string | null;
  onTagChange: (value: string | null) => void;
  tags: string[];
  counts: Record<NavFilter, number>;
  onOpenNew: () => void;
  onNavigate?: () => void;
  onOpenImportExport: () => void;
  onOpenQuickUnlock?: () => void;
  showMobilePrefs?: boolean;
}) {
  const { t } = useI18n();
  const {
    autoLockMinutes,
    setAutoLockMinutes,
    downloadCurrentVault,
    quickUnlockActive,
  } = useVault();
  const [downloading, setDownloading] = useState(false);
  const [internalPinOpen, setInternalPinOpen] = useState(false);

  const navBtnRefs = useRef<Record<NavFilter, HTMLButtonElement | null>>({
    all: null,
    favorite: null,
    login: null,
    api_secret: null,
    secure_note: null,
  });
  const [indStyle, setIndStyle] = useState<{
    top: number;
    visible: boolean;
    instant: boolean;
  }>({ top: 0, visible: true, instant: true });

  const prevCountsRef = useRef<Record<NavFilter, number>>(counts);
  const [bumped, setBumped] = useState<Partial<Record<NavFilter, number>>>({});

  useLayoutEffect(() => {
    if (tag) {
      setIndStyle((prev) => ({ ...prev, visible: false }));
      return;
    }
    const activeBtn = navBtnRefs.current[type];
    if (!activeBtn) return;
    setIndStyle((prev) => ({
      top: activeBtn.offsetTop,
      visible: true,
      instant: prev.instant && prev.top === 0,
    }));
  }, [type, tag]);

  useEffect(() => {
    const prev = prevCountsRef.current;
    const changed: Partial<Record<NavFilter, number>> = {};
    let hasChange = false;
    for (const { key } of CATEGORIES) {
      if (prev[key] !== counts[key]) {
        changed[key] = (bumped[key] ?? 0) + 1;
        hasChange = true;
      }
    }
    prevCountsRef.current = counts;
    if (hasChange) {
      setBumped((cur) => ({ ...cur, ...changed }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counts]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadCurrentVault();
    } finally {
      setDownloading(false);
    }
  };

  const choose = (value: NavFilter) => {
    onTypeChange(value);
    onNavigate?.();
  };

  return (
    <nav className="flex h-full flex-col">
      <div className="av-sb">
        <button
          type="button"
          onClick={onOpenNew}
          className="av-btn av-btn-primary av-btn-block"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>{t("sidebar.newItem")}</span>
        </button>

        <div>
          <div className="av-sb-h">{t("sidebar.categories")}</div>
          <div className="av-nav">
            <span
              aria-hidden="true"
              className="av-nav-ind"
              style={{
                opacity: indStyle.visible ? 1 : 0,
                transform: `translateY(${indStyle.top}px)`,
              }}
            />
            {CATEGORIES.map(({ key, labelKey, icon: Icon }) => {
              const active = type === key && !tag;
              const count = counts[key] ?? 0;
              const bumpGen = bumped[key] ?? 0;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    navBtnRefs.current[key] = el;
                  }}
                  type="button"
                  onClick={() => choose(key)}
                  aria-current={active ? "true" : "false"}
                  className="av-nv"
                >
                  <Icon
                    className="av-nv-ico size-[15px] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{t(labelKey)}</span>
                  <span
                    key={`${key}-${bumpGen}`}
                    className={cn("n", bumpGen > 0 && "bump")}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {tags.length > 0 ? (
          <div>
            <div className="av-sb-h">{t("sidebar.tags")}</div>
            <div className="av-tags">
              {tags.map((value) => {
                const active = tag === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onTagChange(active ? null : value);
                      onNavigate?.();
                    }}
                    className="av-tg"
                  >
                    <Hash className="size-[11px]" aria-hidden="true" />
                    <span>{value}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      <div className="av-sb-foot">
        <div className="av-sf">
          <Clock className="size-[15px] shrink-0" aria-hidden="true" />
          <span>{t("sidebar.autoLock")}</span>
          <span className="r">
            <span className="av-stepper">
              <button
                type="button"
                aria-label="−"
                disabled={autoLockMinutes <= MIN_AUTO_LOCK_MINUTES}
                onClick={() =>
                  setAutoLockMinutes(
                    Math.max(MIN_AUTO_LOCK_MINUTES, autoLockMinutes - 1),
                  )
                }
              >
                <Minus className="size-3" aria-hidden="true" />
              </button>
              <span>{autoLockMinutes}</span>
              <button
                type="button"
                aria-label="+"
                disabled={autoLockMinutes >= MAX_AUTO_LOCK_MINUTES}
                onClick={() =>
                  setAutoLockMinutes(
                    Math.min(MAX_AUTO_LOCK_MINUTES, autoLockMinutes + 1),
                  )
                }
              >
                <Plus className="size-3" aria-hidden="true" />
              </button>
            </span>
            <small>{t("sidebar.minutesShort")}</small>
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            if (onOpenQuickUnlock) {
              onNavigate?.();
              onOpenQuickUnlock();
            } else {
              setInternalPinOpen(true);
            }
          }}
          className="av-sf"
        >
          <LockKeyhole className="size-[15px] shrink-0" aria-hidden="true" />
          <span>{t("sidebar.quickUnlockPin")}</span>
          <span className={cn("r av-pill-st", quickUnlockActive && "on")}>
            {quickUnlockActive ? t("sidebar.active") : t("sidebar.inactive")}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenImportExport}
          className="av-sf"
        >
          <ArrowLeftRight className="size-[15px] shrink-0" aria-hidden="true" />
          <span>{t("sidebar.importExport")}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloading}
          className="av-sf disabled:opacity-60"
        >
          {downloading ? (
            <Loader2
              className="size-[15px] shrink-0 animate-spin"
              aria-hidden="true"
            />
          ) : (
            <Download className="size-[15px] shrink-0" aria-hidden="true" />
          )}
          <span>{t("sidebar.downloadCopy")}</span>
        </button>

        {showMobilePrefs ? (
          <div className="mt-1 flex items-center justify-between border-t border-[var(--av-border)] pt-2.5 sm:hidden">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        ) : null}
      </div>

      {!onOpenQuickUnlock ? (
        <QuickUnlockDialog
          open={internalPinOpen}
          onClose={() => setInternalPinOpen(false)}
        />
      ) : null}
    </nav>
  );
}
