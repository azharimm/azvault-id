import { AlertTriangle, Copy, RefreshCw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { formatSnapshotTime, shortHash } from "@/lib/storage/conflict";
import { useVault } from "@/lib/vault/provider";

/**
 * Blocking resolution dialog shown when the `.vault` file changed under us.
 * It never decides on its own: the user must either adopt the disk version or
 * write the in-memory version to a separate `*.conflict.vault` file.
 */
export function SyncConflictModal() {
  const { t, locale, localize } = useI18n();
  const {
    syncConflict,
    syncConflictError,
    resolveSyncConflict,
    clearSyncConflict,
    fileName,
    busy,
  } = useVault();

  if (!syncConflict) return null;

  const { baseline, current, reason } = syncConflict;
  const deleted = reason === "deleted";
  const unknown = t("common.unknown");

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6">
      <div
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("syncConflict.ariaLabel")}
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-brass-500/50 bg-paper-card shadow-2xl dark:bg-vault-card"
      >
        <div className="flex items-center gap-3 border-b border-brass-500/30 bg-brass-50 px-5 py-4 dark:bg-brass-700/20">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brass-500/20 text-brass-700 dark:text-brass-400">
            <AlertTriangle className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-brass-700 dark:text-brass-400">
              {t("syncConflict.title")}
            </h2>
            <p className="text-[11px] text-paper-muted dark:text-vault-muted">
              {deleted
                ? t("syncConflict.deletedSubtitle")
                : t("syncConflict.changedSubtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={clearSyncConflict}
            aria-label={t("common.close")}
            className="rounded-lg p-1.5 text-paper-muted hover:bg-paper-rail hover:text-paper-ink dark:text-vault-muted dark:hover:bg-vault-rail dark:hover:text-vault-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <p className="leading-relaxed text-paper-ink dark:text-vault-ink">
            {t("syncConflict.bodyBefore")}
            <code className="mono-tabular font-semibold">
              {fileName ?? "vault.vault"}
            </code>
            {t("syncConflict.bodyMiddle")}
            <strong>{t("syncConflict.bodyStrong")}</strong>
            {t("syncConflict.bodyAfter")}
          </p>

          <div className="space-y-1.5 rounded-xl border border-paper-border bg-paper-bg p-3 mono-tabular text-[11px] dark:border-vault-border dark:bg-vault-bg">
            <div className="flex justify-between gap-3">
              <span className="text-paper-muted dark:text-vault-muted">
                {t("syncConflict.memoryVersion")}
              </span>
              <span>
                {formatSnapshotTime(baseline.lastModified, locale, unknown)} •{" "}
                {shortHash(baseline.hash)}
              </span>
            </div>
            <div className="flex justify-between gap-3 font-semibold text-brass-700 dark:text-brass-400">
              <span>{t("syncConflict.diskVersion")}</span>
              <span>
                {current
                  ? `${formatSnapshotTime(current.lastModified, locale, unknown)} • ${shortHash(current.hash)}`
                  : t("syncConflict.fileNotFound")}
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <Button
              className="w-full justify-between"
              disabled={busy || deleted}
              onClick={() => void resolveSyncConflict("reload")}
            >
              <span className="inline-flex items-center gap-2">
                <RefreshCw className="size-4" />
                {t("syncConflict.reloadBtn")}
              </span>
              <span className="text-[10px] font-normal opacity-80">
                {t("syncConflict.reloadHint")}
              </span>
            </Button>
            <Button
              variant="outline"
              className="w-full justify-between"
              disabled={busy}
              onClick={() => void resolveSyncConflict("copy")}
            >
              <span className="inline-flex items-center gap-2">
                <Copy className="size-4" />
                {t("syncConflict.saveCopyBtn")}
              </span>
              <span className="mono-tabular text-[10px] text-paper-muted dark:text-vault-muted">
                *.conflict.vault
              </span>
            </Button>
          </div>

          {syncConflictError ? (
            <p className="rounded-lg border border-red-500/30 bg-red-50 px-3 py-2 text-[11px] text-red-700 dark:bg-red-950/30 dark:text-red-300">
              {localize(syncConflictError)}
            </p>
          ) : null}

          <button
            type="button"
            onClick={clearSyncConflict}
            className="w-full text-center text-[11px] font-medium text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
          >
            {t("syncConflict.decideLater")}
          </button>
        </div>
      </div>
    </div>
  );
}
