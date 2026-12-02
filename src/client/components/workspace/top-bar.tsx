import { Link } from "@tanstack/react-router";
import {
  Clock,
  Command,
  Dices,
  FileLock2,
  Loader2,
  Lock,
  Menu,
  Plus,
  Save,
  Search,
} from "lucide-react";
import { useState } from "react";

import { BrandWordmark, Logo } from "@/components/brand";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { useVault } from "@/lib/vault/provider";
import { cn } from "@/lib/utils";

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function TopBar({
  onOpenPalette,
  onOpenNew,
  onOpenDrawer,
  onLock,
  onOpenGenerator,
}: {
  onOpenPalette: () => void;
  onOpenNew: () => void;
  onOpenDrawer: () => void;
  onLock: () => void;
  onOpenGenerator: () => void;
}) {
  const { t, localize } = useI18n();
  const {
    fileName,
    storageMode,
    secondsUntilLock,
    dirty,
    busy,
    saveVault,
  } = useVault();
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setNote(null);
    try {
      await saveVault();
      setNote(t("topBar.savedNote"));
      window.setTimeout(() => setNote(null), 1800);
    } catch (error) {
      setNote(
        error instanceof Error
          ? localize(error.message)
          : t("topBar.saveFailed"),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <header className="border-b border-paper-border bg-paper-bg/85 backdrop-blur dark:border-vault-border dark:bg-vault-bg/85">
      <div className="flex h-14 w-full items-center gap-1.5 px-3 sm:gap-2 sm:px-4">
        <button
          type="button"
          onClick={onOpenDrawer}
          aria-label={t("topBar.openNavAria")}
          className="rounded-lg p-2 text-paper-muted hover:bg-paper-rail hover:text-paper-ink lg:hidden dark:text-vault-muted dark:hover:bg-vault-rail dark:hover:text-vault-ink"
        >
          <Menu className="size-4.5" />
        </button>

        <Link to="/" aria-label={t("brand.homeAria")} className="shrink-0">
          <BrandWordmark className="hidden sm:inline-flex" />
          <Logo className="size-8 rounded-lg sm:hidden" />
        </Link>

        <span className="mono-tabular ml-1 hidden max-w-[15rem] items-center gap-2 truncate rounded-full border border-paper-border bg-paper-card px-2.5 py-1 text-[11px] text-paper-muted md:inline-flex dark:border-vault-border dark:bg-vault-card dark:text-vault-muted">
          <FileLock2 className="size-3.5 shrink-0" />
          <span className="truncate">{fileName}</span>
          <span className="shrink-0 rounded bg-brand-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-brand-700 dark:bg-brand-900/40 dark:text-brand-500">
            {storageMode === "fs" ? t("topBar.modeFs") : t("topBar.modeFallback")}
          </span>
          {dirty ? (
            <span
              className="size-1.5 shrink-0 rounded-full bg-brass-500"
              title={t("topBar.unsavedTitle")}
            />
          ) : null}
        </span>

        <div className="flex-1" />

        {note ? (
          <span className="hidden text-[11px] text-brand-700 sm:inline dark:text-brand-500">
            {note}
          </span>
        ) : null}

        <Button
          variant={dirty ? "default" : "ghost"}
          size="sm"
          onClick={handleSave}
          disabled={saving || busy || !dirty}
          title={t("topBar.saveTitle")}
        >
          {saving ? <Loader2 className="animate-spin" /> : <Save />}
          <span className="hidden sm:inline">{t("topBar.saveBtn")}</span>
          {dirty ? (
            <span className="ml-0.5 size-1.5 rounded-full bg-current" />
          ) : null}
        </Button>

        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden items-center gap-2 rounded-lg border border-paper-border bg-paper-card px-2.5 py-1.5 text-xs text-paper-muted transition-colors hover:border-brand-600/40 hover:text-paper-ink sm:inline-flex dark:border-vault-border dark:bg-vault-card dark:text-vault-muted dark:hover:text-vault-ink"
        >
          <Search className="size-3.5" />
          <span>{t("topBar.searchBtn")}</span>
          <kbd className="mono-tabular rounded border border-paper-border px-1 text-[10px] dark:border-vault-border">
            <Command className="mb-0.5 inline size-2.5" />K
          </kbd>
        </button>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs",
            secondsUntilLock <= 30
              ? "border-brass-500/40 bg-brass-50 text-brass-700 dark:bg-brass-700/15 dark:text-brass-400"
              : "border-paper-border bg-paper-card text-paper-muted dark:border-vault-border dark:bg-vault-card dark:text-vault-muted",
          )}
          title={t("topBar.autoLockTitle")}
        >
          <Clock className="size-3.5" />
          <span className="mono-tabular">{formatClock(secondsUntilLock)}</span>
        </span>

        <LanguageToggle />

        <span className="hidden sm:inline-flex">
          <ThemeToggle />
        </span>

        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenGenerator}
          title={t("topBar.generatorTitle")}
          aria-label={t("topBar.generatorTitle")}
        >
          <Dices />
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onOpenNew}
          className="hidden sm:inline-flex"
        >
          <Plus />
          <span className="hidden md:inline">{t("topBar.newBtn")}</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onLock}
          title={t("topBar.lockTitle")}
        >
          <Lock />
          <span className="hidden md:inline">{t("topBar.lockBtn")}</span>
        </Button>
      </div>
    </header>
  );
}
