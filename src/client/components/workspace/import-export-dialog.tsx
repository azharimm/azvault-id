import {
  AlertTriangle,
  ArrowLeftRight,
  Braces,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";

import { useI18n } from "@/lib/i18n";
import {
  IMPORT_SOURCE_LABEL,
  parseImportFile,
  type ImportPreview,
  type ImportSource,
} from "@/lib/import-export/importers";
import type { PlaintextFormat } from "@/lib/import-export/exporters";
import { formatSnapshotTime, shortHash } from "@/lib/storage/conflict";
import { useVault } from "@/lib/vault/provider";
import { cn } from "@/lib/utils";

const SOURCES: Array<{ id: ImportSource; label: string; hint: string }> = [
  { id: "bitwarden", label: "Bitwarden", hint: ".json / .csv" },
  { id: "onepassword", label: "1Password", hint: ".csv / .1pux" },
  { id: "chrome", label: "Chrome / Edge", hint: ".csv" },
  { id: "firefox", label: "Firefox", hint: ".csv" },
];

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const PREVIEW_ROWS = 25;

function maskSecret(value: string | undefined): string {
  if (!value) return "—";
  return "•".repeat(Math.min(16, Math.max(8, value.length)));
}

export function ImportExportDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t, locale, localize } = useI18n();
  const {
    importItems,
    exportPlaintext,
    downloadCurrentVault,
    checkForSyncConflict,
    diskSnapshot,
    fileName,
    storageMode,
    busy,
  } = useVault();

  const inputId = useId();
  const [sourceHint, setSourceHint] = useState<ImportSource | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [pickedFileName, setPickedFileName] = useState<string | null>(null);
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [pendingFormat, setPendingFormat] = useState<PlaintextFormat | null>(
    null,
  );
  const [checking, setChecking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    if (open) return;
    setPreview(null);
    setPickedFileName(null);
    setImportedCount(null);
    setError(null);
    setNotice(null);
    setConsent(false);
    setPendingFormat(null);
    setDragging(false);
    dragDepthRef.current = 0;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const resetForNewFile = () => {
    setPreview(null);
    setImportedCount(null);
    setError(null);
    setNotice(null);
  };

  const selectSource = (source: ImportSource | null) => {
    setSourceHint(source);
    resetForNewFile();
  };

  const handleFile = async (file: File) => {
    resetForNewFile();
    if (file.size > MAX_IMPORT_BYTES) {
      setError(t("importExport.fileTooLarge"));
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const result = await parseImportFile(bytes, {
        source: sourceHint ?? undefined,
        fileName: file.name,
      });
      setPreview(result);
      setPickedFileName(file.name);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? localize(caught.message)
          : t("importExport.readFailed"),
      );
    }
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void handleFile(file);
  };

  const handleDragEnter = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    dragDepthRef.current += 1;
    setDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    dragDepthRef.current = 0;
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const handleImport = () => {
    if (!preview) return;
    const count = importItems(preview.items);
    setImportedCount(count);
    setPreview(null);
    setConsent(false);
  };

  const handleEncryptedBackup = async () => {
    setError(null);
    setNotice(null);
    try {
      await downloadCurrentVault();
      setNotice(t("importExport.backupNotice"));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? localize(caught.message)
          : t("importExport.backupFailed"),
      );
    }
  };

  const handlePlaintextExport = async () => {
    if (!pendingFormat || !consent) return;
    setError(null);
    try {
      await exportPlaintext(pendingFormat);
      setNotice(t("importExport.plaintextNotice", { format: pendingFormat }));
      setPendingFormat(null);
      setConsent(false);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? localize(caught.message)
          : t("importExport.plaintextFailed"),
      );
    }
  };

  const handleCheckConflict = async () => {
    setChecking(true);
    setError(null);
    setNotice(null);
    try {
      const found = await checkForSyncConflict();
      setNotice(
        found ? t("importExport.syncDetected") : t("importExport.syncClean"),
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? localize(caught.message)
          : t("importExport.syncCheckFailed"),
      );
    } finally {
      setChecking(false);
    }
  };

  const showPostImport = importedCount !== null;
  const unknown = t("common.unknown");

  return (
    <div
      className="av-modal-wrap"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("importExport.ariaLabel")}
        className="av-modal wide"
      >
        <div className="av-modal-head">
          <span className="av-tt login" aria-hidden="true">
            <ArrowLeftRight className="size-[17px]" />
          </span>
          <h2>{t("importExport.title")}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="av-icon-btn"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="av-modal-body av-io">
          {/* Import wizard */}
          <section>
            <div className="av-io-h">
              <b>{t("importExport.importTitle")}</b>
              <span className="av-badge sm">
                {t("importExport.inMemoryBadge")}
              </span>
            </div>

            <div className="av-srcs">
              {SOURCES.map((source) => {
                const active = sourceHint === source.id;
                return (
                  <button
                    key={source.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectSource(active ? null : source.id)}
                    className="av-src"
                  >
                    <b>{source.label}</b>
                    <small>{source.hint}</small>
                  </button>
                );
              })}
            </div>

            <p className="av-hint m-0">
              {sourceHint
                ? t("importExport.sourceSelected", {
                    source: IMPORT_SOURCE_LABEL[sourceHint],
                  })
                : t("importExport.sourceAuto")}
            </p>

            <label
              htmlFor={inputId}
              onDragEnter={handleDragEnter}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={cn("av-drop", dragging && "drag")}
            >
              <input
                id={inputId}
                type="file"
                accept=".csv,.json,.1pux,text/csv,application/json,application/zip,application/octet-stream"
                onChange={handleInputChange}
                className="sr-only"
              />
              <span className="av-drop-ic" aria-hidden="true">
                <Upload className="size-[22px]" />
              </span>
              <span className="av-drop-t">
                <b>{t("importExport.dropzoneTitle")}</b>
                <small>{t("importExport.dropzoneHint")}</small>
              </span>
            </label>

            {error ? (
              <p className="rounded-xl border border-[var(--av-danger)]/30 bg-[var(--av-danger-soft)] px-3 py-2 text-xs text-[var(--av-danger)]">
                {error}
              </p>
            ) : null}

            {showPostImport ? (
              <div className="av-warn">
                <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                <div>
                  <b>
                    {t("importExport.postImportTitle", {
                      file: pickedFileName ?? t("importExport.postImportRawFile"),
                    })}
                  </b>
                  <p>
                    {t("importExport.postImportBody", {
                      count: importedCount ?? 0,
                    })}
                  </p>
                </div>
              </div>
            ) : null}

            {preview ? (
              <div className="space-y-3 rounded-2xl border border-[var(--av-border)] bg-[var(--av-card-2)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold">
                    {t("importExport.previewTitle", {
                      count: preview.items.length,
                    })}
                  </p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    {preview.label} {preview.format.toUpperCase()}
                  </span>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[var(--av-border)] bg-[var(--av-card)]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[var(--av-rail)]">
                      <tr>
                        <th className="px-2.5 py-1.5 font-semibold">
                          {t("importExport.sourceCol")}
                        </th>
                        <th className="px-2.5 py-1.5 font-semibold">
                          {t("importExport.targetField")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--av-border)]">
                      {preview.mapping.map((row) => (
                        <tr key={`${row.sourceColumn}-${row.targetField}`}>
                          <td className="mono-tabular px-2.5 py-1.5">
                            {row.sourceColumn}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {row.targetField}
                            {row.description ? (
                              <span className="ml-1 text-[10px] text-[var(--av-muted)]">
                                · {localize(row.description)}
                              </span>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[var(--av-border)] bg-[var(--av-card)]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[var(--av-rail)]">
                      <tr>
                        <th className="px-2.5 py-1.5 font-semibold">
                          {t("importExport.colTitle")}
                        </th>
                        <th className="px-2.5 py-1.5 font-semibold">
                          {t("importExport.colUsername")}
                        </th>
                        <th className="px-2.5 py-1.5 font-semibold">
                          {t("importExport.colPassword")}
                        </th>
                        <th className="px-2.5 py-1.5 font-semibold">
                          {t("importExport.colUrl")}
                        </th>
                        <th className="px-2.5 py-1.5 font-semibold">
                          {t("importExport.colType")}
                        </th>
                        <th className="px-2.5 py-1.5 font-semibold">
                          {t("importExport.col2fa")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--av-border)]">
                      {preview.items.slice(0, PREVIEW_ROWS).map((item) => (
                        <tr key={item.id}>
                          <td className="px-2.5 py-1.5 font-medium">
                            {item.title}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {item.type === "login"
                              ? item.username || "—"
                              : "—"}
                          </td>
                          <td className="mono-tabular px-2.5 py-1.5">
                            {item.type === "login"
                              ? maskSecret(item.password)
                              : "—"}
                          </td>
                          <td className="mono-tabular px-2.5 py-1.5">
                            {item.type === "login" ? item.url || "—" : "—"}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {item.type === "login"
                              ? t("itemType.login")
                              : item.type === "api_secret"
                                ? t("itemType.api_secret")
                                : t("itemType.secure_note")}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {item.type === "login" && item.totpSecret ? (
                              <span className="av-chip">TOTP</span>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {preview.items.length > PREVIEW_ROWS ? (
                  <p className="av-hint m-0">
                    {t("importExport.showingRows", {
                      shown: PREVIEW_ROWS,
                      total: preview.items.length,
                    })}
                  </p>
                ) : null}

                {preview.warnings.length > 0 ? (
                  <ul className="m-0 list-none space-y-1 p-0 text-[11px] text-[var(--av-copper-text)]">
                    {preview.warnings.slice(0, 6).map((warning) => (
                      <li key={warning}>• {localize(warning)}</li>
                    ))}
                  </ul>
                ) : null}

                {preview.skipped > 0 ? (
                  <p className="av-hint m-0">
                    {t("importExport.skippedRows", { count: preview.skipped })}
                  </p>
                ) : null}

                <button
                  type="button"
                  onClick={handleImport}
                  disabled={busy}
                  className="av-btn av-btn-primary av-btn-block"
                >
                  <ShieldAlert className="size-4" aria-hidden="true" />
                  <span>
                    {t("importExport.importBtn", {
                      count: preview.items.length,
                    })}
                  </span>
                </button>
              </div>
            ) : null}

            {notice ? (
              <p className="rounded-xl border border-[var(--av-primary-line)] bg-[var(--av-primary-soft)] px-3 py-2 text-xs text-[var(--av-brand-text)]">
                {notice}
              </p>
            ) : null}
          </section>

          <hr className="border-[var(--av-border)]" />

          {/* Export */}
          <section>
            <div className="av-io-h">
              <b>{t("importExport.exportTitle")}</b>
            </div>
            <div className="av-exp">
              <button
                type="button"
                onClick={() => void handleEncryptedBackup()}
                className="av-exp-o safe"
              >
                <span className="av-tt login" aria-hidden="true">
                  <ShieldCheck className="size-[17px]" />
                </span>
                <span>
                  <b>{t("importExport.encryptedBackupTitle")}</b>
                  <small>{t("importExport.encryptedBackupDesc")}</small>
                </span>
                <Download className="exp-dl size-[15px]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setPendingFormat("json");
                  setConsent(false);
                }}
                className="av-exp-o"
              >
                <span className="av-tt api_secret" aria-hidden="true">
                  <Braces className="size-[17px]" />
                </span>
                <span>
                  <b>{t("importExport.plaintextJsonTitle")}</b>
                  <small>{t("importExport.plaintextJsonDesc")}</small>
                </span>
                <Download className="exp-dl size-[15px]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setPendingFormat("csv");
                  setConsent(false);
                }}
                className="av-exp-o"
              >
                <span className="av-tt api_secret" aria-hidden="true">
                  <FileText className="size-[17px]" />
                </span>
                <span>
                  <b>{t("importExport.plaintextCsvTitle")}</b>
                  <small>{t("importExport.plaintextCsvBadge")}</small>
                </span>
                <Download className="exp-dl size-[15px]" aria-hidden="true" />
              </button>
            </div>

            {pendingFormat ? (
              <div className="av-warn flex-col gap-2.5">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <b>{t("importExport.securityWarningTitle")}</b>
                    <p>{t("importExport.securityWarningBody")}</p>
                  </div>
                </div>
                <label className="av-check">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => setConsent(event.target.checked)}
                  />
                  <span>
                    {t("importExport.consentLabel", { format: pendingFormat })}
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!consent}
                    onClick={() => void handlePlaintextExport()}
                    className="av-btn av-btn-danger av-btn-sm"
                  >
                    <Download className="size-4" aria-hidden="true" />
                    <span>
                      {t("importExport.downloadFormat", {
                        format: pendingFormat,
                      })}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingFormat(null);
                      setConsent(false);
                    }}
                    className="av-btn av-btn-ghost av-btn-sm"
                  >
                    {t("common.cancel")}
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          <hr className="border-[var(--av-border)]" />

          {/* Sync status */}
          <section className="av-sync">
            <div className="av-io-h">
              <b>{t("importExport.syncStatusTitle")}</b>
            </div>
            <dl>
              <dt>{t("importExport.fileLabel")}</dt>
              <dd className="mono-tabular av-trunc">{fileName ?? "—"}</dd>
              <dt>{t("importExport.modeLabel")}</dt>
              <dd>
                <span className="av-chip">
                  {storageMode === "fs"
                    ? t("importExport.modeFs")
                    : t("importExport.modeFallback")}
                </span>
              </dd>
              <dt>{t("importExport.checksumLabel")}</dt>
              <dd className="mono-tabular av-trunc">
                {diskSnapshot ? shortHash(diskSnapshot.hash) : "—"}
              </dd>
              <dt>{t("importExport.lastWriteLabel")}</dt>
              <dd className="mono-tabular">
                {diskSnapshot
                  ? formatSnapshotTime(
                      diskSnapshot.lastModified,
                      locale,
                      unknown,
                    )
                  : "—"}
              </dd>
            </dl>
            <p className="av-hint m-0">{t("importExport.syncStatusDesc")}</p>
            <button
              type="button"
              disabled={checking}
              onClick={() => void handleCheckConflict()}
              className="av-btn av-btn-outline av-btn-sm"
            >
              {checking ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="size-4" aria-hidden="true" />
              )}
              <span>{t("importExport.checkSyncBtn")}</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
