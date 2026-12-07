import { AlertTriangle, Copy, RefreshCw, X } from "lucide-react";
import { useEffect } from "react";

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

  useEffect(() => {
    if (!syncConflict) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) clearSyncConflict();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [syncConflict, busy, clearSyncConflict]);

  if (!syncConflict) return null;

  const { baseline, current, reason } = syncConflict;
  const deleted = reason === "deleted";
  const unknown = t("common.unknown");

  return (
    <div className="av-modal-wrap">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("syncConflict.ariaLabel")}
        className="av-modal"
      >
        <div className="av-modal-head bg-[var(--av-copper-soft)]">
          <span className="av-tt api_secret" aria-hidden="true">
            <AlertTriangle className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-bold text-[var(--av-copper-text)]">
              {t("syncConflict.title")}
            </h2>
            <p className="m-0 truncate text-[11.5px] text-[var(--av-muted)]">
              {deleted
                ? t("syncConflict.deletedSubtitle")
                : t("syncConflict.changedSubtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={clearSyncConflict}
            disabled={busy}
            aria-label={t("common.close")}
            className="av-icon-btn"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="av-modal-body text-[13px]">
          <p className="m-0 leading-relaxed text-[var(--av-ink)]">
            {t("syncConflict.bodyBefore")}
            <code className="mono-tabular rounded bg-[var(--av-rail)] px-1.5 py-0.5 font-semibold">
              {fileName ?? "vault.vault"}
            </code>
            {t("syncConflict.bodyMiddle")}
            <strong>{t("syncConflict.bodyStrong")}</strong>
            {t("syncConflict.bodyAfter")}
          </p>

          <div className="mono-tabular space-y-2 rounded-2xl border border-[var(--av-border)] bg-[var(--av-card-2)] p-3.5 text-xs">
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-[var(--av-muted)]">
                {t("syncConflict.memoryVersion")}
              </span>
              <span>
                {formatSnapshotTime(baseline.lastModified, locale, unknown)} •{" "}
                {shortHash(baseline.hash)}
              </span>
            </div>
            <div className="flex flex-wrap justify-between gap-2 font-semibold text-[var(--av-copper-text)]">
              <span>{t("syncConflict.diskVersion")}</span>
              <span>
                {current
                  ? `${formatSnapshotTime(current.lastModified, locale, unknown)} • ${shortHash(current.hash)}`
                  : t("syncConflict.fileNotFound")}
              </span>
            </div>
          </div>

          <div className="grid gap-2">
            <button
              type="button"
              disabled={busy || deleted}
              onClick={() => void resolveSyncConflict("reload")}
              className="av-btn av-btn-primary av-btn-block justify-between"
            >
              <span className="inline-flex items-center gap-2">
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>{t("syncConflict.reloadBtn")}</span>
              </span>
              <span className="text-[11px] font-normal opacity-85">
                {t("syncConflict.reloadHint")}
              </span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void resolveSyncConflict("copy")}
              className="av-btn av-btn-outline av-btn-block justify-between"
            >
              <span className="inline-flex items-center gap-2">
                <Copy className="size-4" aria-hidden="true" />
                <span>{t("syncConflict.saveCopyBtn")}</span>
              </span>
              <span className="mono-tabular text-[11px] text-[var(--av-muted)]">
                *.conflict.vault
              </span>
            </button>
          </div>

          {syncConflictError ? (
            <p className="rounded-xl border border-[var(--av-danger)]/30 bg-[var(--av-danger-soft)] px-3 py-2 text-xs text-[var(--av-danger)]">
              {localize(syncConflictError)}
            </p>
          ) : null}

          <button
            type="button"
            onClick={clearSyncConflict}
            disabled={busy}
            className="av-linkbtn justify-self-center py-1"
          >
            {t("syncConflict.decideLater")}
          </button>
        </div>
      </div>
    </div>
  );
}
