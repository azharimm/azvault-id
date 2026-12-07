import { Link } from "@tanstack/react-router";
import {
  Clock,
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
    autoLockMinutes,
    secondsUntilLock,
    dirty,
    busy,
    saveVault,
  } = useVault();
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ text: string; isError?: boolean } | null>(
    null,
  );

  const handleSave = async () => {
    setSaving(true);
    setNote(null);
    try {
      await saveVault();
      setNote({ text: t("topBar.savedNote") });
      window.setTimeout(() => setNote(null), 1800);
    } catch (error) {
      setNote({
        text:
          error instanceof Error
            ? localize(error.message)
            : t("topBar.saveFailed"),
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const totalLockSeconds = Math.max(1, autoLockMinutes * 60);
  const lockFraction = Math.max(
    0,
    Math.min(1, secondsUntilLock / totalLockSeconds),
  );
  const lockOffset = 100 - lockFraction * 100;
  const lockUrgent = secondsUntilLock <= 30;

  return (
    <header className="av-top">
      <button
        type="button"
        onClick={onOpenDrawer}
        aria-label={t("topBar.openNavAria")}
        className="av-icon-btn av-only-m"
      >
        <Menu className="size-[18px]" aria-hidden="true" />
      </button>

      <Link
        to="/"
        aria-label={t("brand.homeAria")}
        className="av-brand shrink-0"
      >
        <BrandWordmark className="av-hide-s" />
        <Logo className="av-logo sm:hidden" />
      </Link>

      <span className="av-filechip av-hide-md">
        <FileLock2 className="size-3 shrink-0" aria-hidden="true" />
        <span className="mono-tabular truncate">{fileName}</span>
        <b>
          {storageMode === "fs" ? t("topBar.modeFs") : t("topBar.modeFallback")}
        </b>
        <i
          className="av-dirty-dot"
          title={dirty ? t("topBar.unsavedTitle") : undefined}
          aria-hidden="true"
        />
      </span>

      <span className="grow" />

      <span
        aria-live="polite"
        className={cn(
          "av-savednote av-hide-s",
          note && "on",
          note?.isError && "err",
        )}
      >
        {note?.text ?? ""}
      </span>

      <button
        type="button"
        onClick={() => void handleSave()}
        disabled={saving || busy || !dirty}
        title={t("topBar.saveTitle")}
        className={cn(
          "av-btn av-btn-sm",
          dirty ? "av-btn-primary" : "av-btn-ghost",
        )}
      >
        {saving ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Save className="size-4" aria-hidden="true" />
        )}
        <span className="av-hide-s">{t("topBar.saveBtn")}</span>
        {dirty && !saving ? <span className="dot" aria-hidden="true" /> : null}
      </button>

      <button
        type="button"
        onClick={onOpenPalette}
        className="av-searchbtn av-hide-s"
      >
        <Search className="size-3 shrink-0" aria-hidden="true" />
        <span>{t("topBar.searchBtn")}</span>
        <kbd className="av-kbd">⌘K</kbd>
      </button>

      <span
        className={cn("av-lockclock", lockUrgent && "warn")}
        title={t("topBar.autoLockTitle")}
      >
        <span className="av-lc-ring" aria-hidden="true">
          <svg viewBox="0 0 20 20">
            <circle cx="10" cy="10" r="8" className="tr" />
            <circle
              cx="10"
              cy="10"
              r="8"
              className="pr"
              pathLength={100}
              style={{ strokeDashoffset: lockOffset }}
            />
          </svg>
          <Clock className="size-[10px]" />
        </span>
        <span className="mono-tabular">{formatClock(secondsUntilLock)}</span>
      </span>

      <LanguageToggle className="av-hide-s" />

      <ThemeToggle className="av-hide-s" />

      <button
        type="button"
        onClick={onOpenGenerator}
        title={t("topBar.generatorTitle")}
        aria-label={t("topBar.generatorTitle")}
        className="av-icon-btn"
      >
        <Dices className="size-[18px]" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onOpenNew}
        className="av-btn av-btn-outline av-btn-sm av-hide-s"
      >
        <Plus className="size-4" aria-hidden="true" />
        <span className="av-hide-md">{t("topBar.newBtn")}</span>
      </button>

      <button
        type="button"
        onClick={onLock}
        title={t("topBar.lockTitle")}
        className="av-btn av-btn-outline av-btn-sm"
      >
        <Lock className="size-4" aria-hidden="true" />
        <span className="av-hide-md">{t("topBar.lockBtn")}</span>
      </button>
    </header>
  );
}
