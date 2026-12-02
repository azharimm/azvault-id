import {
  ArrowLeftRight,
  Clock,
  Download,
  FileText,
  KeyRound,
  LayoutList,
  Loader2,
  LockKeyhole,
  Plus,
  Server,
  Star,
  Tag,
} from "lucide-react";
import { useState } from "react";

import { QuickUnlockDialog } from "@/components/workspace/quick-unlock-dialog";
import { Button } from "@/components/ui/button";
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
}) {
  const { t } = useI18n();
  const {
    autoLockMinutes,
    setAutoLockMinutes,
    downloadCurrentVault,
    quickUnlockActive,
  } = useVault();
  const [downloading, setDownloading] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);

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
    <nav className="flex h-full flex-col gap-4 overflow-y-auto p-3">
      <Button onClick={onOpenNew} className="w-full justify-start">
        <Plus />
        {t("sidebar.newItem")}
      </Button>

      <div>
        <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-vault-muted">
          {t("sidebar.categories")}
        </p>
        <ul className="space-y-0.5">
          {CATEGORIES.map(({ key, labelKey, icon: Icon }) => {
            const active = type === key && !tag;
            const count = counts[key] ?? 0;
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => choose(key)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                    active
                      ? "bg-brand-50 font-semibold text-brand-800 dark:bg-brand-900/30 dark:text-brand-400"
                      : "text-paper-ink hover:bg-paper-rail dark:text-vault-ink dark:hover:bg-vault-rail",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      active
                        ? "text-brand-700 dark:text-brand-500"
                        : "text-paper-muted dark:text-vault-muted",
                    )}
                  />
                  <span className="flex-1 truncate">{t(labelKey)}</span>
                  <span className="mono-tabular text-[11px] text-paper-muted dark:text-vault-muted">
                    {count}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {tags.length > 0 ? (
        <div>
          <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-vault-muted">
            {t("sidebar.tags")}
          </p>
          <div className="flex flex-wrap gap-1.5 px-1">
            {tags.map((value) => {
              const active = tag === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    onTagChange(active ? null : value);
                    onNavigate?.();
                  }}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors",
                    active
                      ? "border-brand-600/40 bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-400"
                      : "border-paper-border text-paper-muted hover:border-brand-600/40 hover:text-paper-ink dark:border-vault-border dark:text-vault-muted dark:hover:text-vault-ink",
                  )}
                >
                  <Tag className="size-2.5" />
                  {value}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="mt-auto space-y-3 border-t border-paper-border pt-3 dark:border-vault-border">
        <label className="flex items-center gap-2 px-1 text-[11px] text-paper-muted dark:text-vault-muted">
          <Clock className="size-3.5" />
          {t("sidebar.autoLock")}
          <input
            type="number"
            min={MIN_AUTO_LOCK_MINUTES}
            max={MAX_AUTO_LOCK_MINUTES}
            value={autoLockMinutes}
            onChange={(event) => setAutoLockMinutes(Number(event.target.value))}
            className="mono-tabular ml-auto w-14 rounded-lg border border-paper-border bg-paper-card px-2 py-1 text-center text-xs focus:border-brand-700 focus:outline-none dark:border-vault-border dark:bg-vault-bg"
          />
          <span>{t("sidebar.minutesShort")}</span>
        </label>
        <button
          type="button"
          onClick={() => setPinOpen(true)}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-paper-muted transition-colors hover:bg-paper-rail hover:text-paper-ink dark:text-vault-muted dark:hover:bg-vault-rail dark:hover:text-vault-ink"
        >
          <LockKeyhole className="size-3.5" />
          {t("sidebar.quickUnlockPin")}
          <span
            className={cn(
              "ml-auto rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide",
              quickUnlockActive
                ? "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-500"
                : "bg-paper-rail text-paper-muted dark:bg-vault-rail dark:text-vault-muted",
            )}
          >
            {quickUnlockActive ? t("sidebar.active") : t("sidebar.inactive")}
          </span>
        </button>
        <button
          type="button"
          onClick={onOpenImportExport}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-paper-muted transition-colors hover:bg-paper-rail hover:text-paper-ink dark:text-vault-muted dark:hover:bg-vault-rail dark:hover:text-vault-ink"
        >
          <ArrowLeftRight className="size-3.5" />
          {t("sidebar.importExport")}
        </button>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-paper-muted transition-colors hover:bg-paper-rail hover:text-paper-ink disabled:opacity-60 dark:text-vault-muted dark:hover:bg-vault-rail dark:hover:text-vault-ink"
        >
          {downloading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Download className="size-3.5" />
          )}
          {t("sidebar.downloadCopy")}
        </button>
      </div>

      <QuickUnlockDialog open={pinOpen} onClose={() => setPinOpen(false)} />
    </nav>
  );
}
