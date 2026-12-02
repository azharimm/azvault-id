import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  HardDrive,
  Loader2,
  ShieldAlert,
  Upload,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";

import { Button } from "@/components/ui/button";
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) return;
    setPreview(null);
    setPickedFileName(null);
    setImportedCount(null);
    setError(null);
    setNotice(null);
    setConsent(false);
    setPendingFormat(null);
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

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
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
    <div className="fixed inset-0 z-[64] flex items-center justify-center p-3 sm:p-6">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("importExport.ariaLabel")}
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-paper-border bg-paper-card shadow-2xl dark:border-vault-border dark:bg-vault-card"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-paper-border bg-paper-card/95 px-4 py-3 backdrop-blur dark:border-vault-border dark:bg-vault-card/95">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <HardDrive className="size-4 text-brand-700 dark:text-brand-500" />
            {t("importExport.title")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="rounded-lg p-1.5 text-paper-muted hover:bg-paper-rail hover:text-paper-ink dark:text-vault-muted dark:hover:bg-vault-rail dark:hover:text-vault-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-5 p-4">
          {/* Import wizard */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold">{t("importExport.importTitle")}</p>
              <span className="text-[10px] text-paper-muted dark:text-vault-muted">
                {t("importExport.inMemoryBadge")}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SOURCES.map((source) => {
                const active = sourceHint === source.id;
                return (
                  <button
                    key={source.id}
                    type="button"
                    onClick={() => selectSource(active ? null : source.id)}
                    className={cn(
                      "rounded-xl border-2 px-2 py-2 text-center text-[11px] font-semibold transition-colors",
                      active
                        ? "border-brand-700 bg-brand-50/60 text-brand-800 dark:bg-brand-900/25 dark:text-brand-400"
                        : "border-paper-border text-paper-ink hover:border-brand-600/40 dark:border-vault-border dark:text-vault-ink",
                    )}
                  >
                    <span className="block">{source.label}</span>
                    <span className="text-[9px] font-normal text-paper-muted dark:text-vault-muted">
                      {source.hint}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-paper-muted dark:text-vault-muted">
              {sourceHint
                ? t("importExport.sourceSelected", {
                    source: IMPORT_SOURCE_LABEL[sourceHint],
                  })
                : t("importExport.sourceAuto")}
            </p>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => event.preventDefault()}
              onDrop={handleDrop}
              className="cursor-pointer rounded-xl border-2 border-dashed border-paper-border p-5 text-center transition-colors hover:border-brand-600 dark:border-vault-border"
            >
              <Upload className="mx-auto size-5 text-paper-muted dark:text-vault-muted" />
              <p className="mt-2 text-xs font-semibold">
                {t("importExport.dropzoneTitle")}
              </p>
              <p className="mt-1 text-[11px] text-paper-muted dark:text-vault-muted">
                {t("importExport.dropzoneHint")}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json,.1pux,text/csv,application/json,application/zip,application/octet-stream"
                onChange={handleInputChange}
                className="hidden"
              />
            </div>

            {error ? (
              <p className="rounded-lg border border-red-500/30 bg-red-50 px-3 py-2 text-[11px] text-red-700 dark:bg-red-950/30 dark:text-red-300">
                {error}
              </p>
            ) : null}

            {showPostImport ? (
              <div className="space-y-1.5 rounded-xl border border-brass-500/40 bg-brass-50 p-3.5 text-[11px] text-brass-700 dark:bg-brass-700/15 dark:text-brass-400">
                <p className="flex items-center gap-1.5 text-xs font-bold">
                  <AlertTriangle className="size-4" />
                  {t("importExport.postImportTitle", {
                    file: pickedFileName ?? t("importExport.postImportRawFile"),
                  })}
                </p>
                <p className="leading-relaxed">
                  {t("importExport.postImportBody", {
                    count: importedCount ?? 0,
                  })}
                </p>
              </div>
            ) : null}

            {preview ? (
              <div className="space-y-3 rounded-xl border border-paper-border p-3 dark:border-vault-border">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold">
                    {t("importExport.previewTitle", {
                      count: preview.items.length,
                    })}
                  </p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="size-3.5" />
                    {preview.label} {preview.format.toUpperCase()}
                  </span>
                </div>

                <div className="overflow-x-auto rounded-lg border border-paper-border dark:border-vault-border">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-paper-rail dark:bg-vault-rail">
                      <tr>
                        <th className="px-2.5 py-1.5 font-semibold">
                          {t("importExport.sourceCol")}
                        </th>
                        <th className="px-2.5 py-1.5 font-semibold">
                          {t("importExport.targetField")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-paper-border dark:divide-vault-border">
                      {preview.mapping.map((row) => (
                        <tr key={`${row.sourceColumn}-${row.targetField}`}>
                          <td className="mono-tabular px-2.5 py-1.5">
                            {row.sourceColumn}
                          </td>
                          <td className="px-2.5 py-1.5">
                            {row.targetField}
                            {row.description ? (
                              <span className="ml-1 text-[10px] text-paper-muted dark:text-vault-muted">
                                · {localize(row.description)}
                              </span>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="overflow-x-auto rounded-lg border border-paper-border dark:border-vault-border">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-paper-rail dark:bg-vault-rail">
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
                    <tbody className="divide-y divide-paper-border dark:divide-vault-border">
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
                              <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[9px] font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-500">
                                TOTP
                              </span>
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
                  <p className="text-[10px] text-paper-muted dark:text-vault-muted">
                    {t("importExport.showingRows", {
                      shown: PREVIEW_ROWS,
                      total: preview.items.length,
                    })}
                  </p>
                ) : null}

                {preview.warnings.length > 0 ? (
                  <ul className="space-y-1 text-[10px] text-brass-700 dark:text-brass-400">
                    {preview.warnings.slice(0, 6).map((warning) => (
                      <li key={warning}>• {localize(warning)}</li>
                    ))}
                  </ul>
                ) : null}
                {preview.skipped > 0 ? (
                  <p className="text-[10px] text-paper-muted dark:text-vault-muted">
                    {t("importExport.skippedRows", { count: preview.skipped })}
                  </p>
                ) : null}

                <Button className="w-full" onClick={handleImport} disabled={busy}>
                  <ShieldAlert />
                  {t("importExport.importBtn", {
                    count: preview.items.length,
                  })}
                </Button>
              </div>
            ) : null}

            {notice ? (
              <p className="rounded-lg border border-brand-500/30 bg-brand-50 px-3 py-2 text-[11px] text-brand-800 dark:bg-brand-900/25 dark:text-brand-400">
                {notice}
              </p>
            ) : null}
          </section>

          <hr className="border-paper-border dark:border-vault-border" />

          {/* Export */}
          <section className="space-y-2.5">
            <p className="text-xs font-bold">{t("importExport.exportTitle")}</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void handleEncryptedBackup()}
                className="rounded-xl border border-paper-border p-3 text-left transition-colors hover:border-brand-600 dark:border-vault-border"
              >
                <p className="flex items-center gap-1.5 text-xs font-bold text-brand-700 dark:text-brand-500">
                  <Download className="size-3.5" />
                  {t("importExport.encryptedBackupTitle")}
                </p>
                <p className="mt-0.5 text-[11px] text-paper-muted dark:text-vault-muted">
                  {t("importExport.encryptedBackupDesc")}
                </p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingFormat("json");
                  setConsent(false);
                }}
                className="rounded-xl border border-red-500/30 bg-red-50/40 p-3 text-left transition-colors hover:border-red-500 dark:bg-red-950/20"
              >
                <p className="flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-400">
                  <FileJson className="size-3.5" />
                  {t("importExport.plaintextJsonTitle")}
                </p>
                <p className="mt-0.5 text-[11px] text-paper-muted dark:text-vault-muted">
                  {t("importExport.plaintextJsonDesc")}
                </p>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setPendingFormat("csv");
                setConsent(false);
              }}
              className="flex w-full items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-50/40 p-3 text-left text-xs font-bold text-red-700 transition-colors hover:border-red-500 dark:bg-red-950/20 dark:text-red-400"
            >
              <FileSpreadsheet className="size-3.5" />
              {t("importExport.plaintextCsvTitle")}
              <span className="ml-auto text-[10px] font-normal text-paper-muted dark:text-vault-muted">
                {t("importExport.plaintextCsvBadge")}
              </span>
            </button>

            {pendingFormat ? (
              <div className="space-y-2 rounded-xl border border-red-500/40 bg-red-50 p-3 text-[11px] text-red-700 dark:bg-red-950/25 dark:text-red-300">
                <p className="flex items-center gap-1.5 text-xs font-bold">
                  <AlertTriangle className="size-4" />
                  {t("importExport.securityWarningTitle")}
                </p>
                <p className="leading-relaxed">
                  {t("importExport.securityWarningBody")}
                </p>
                <label className="flex items-start gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => setConsent(event.target.checked)}
                    className="mt-0.5 size-3.5 accent-red-600"
                  />
                  <span>
                    {t("importExport.consentLabel", { format: pendingFormat })}
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={!consent}
                    onClick={() => void handlePlaintextExport()}
                  >
                    <Download />
                    {t("importExport.downloadFormat", {
                      format: pendingFormat,
                    })}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setPendingFormat(null);
                      setConsent(false);
                    }}
                  >
                    {t("common.cancel")}
                  </Button>
                </div>
              </div>
            ) : null}
          </section>

          <hr className="border-paper-border dark:border-vault-border" />

          {/* Sync status */}
          <section className="space-y-2">
            <p className="text-xs font-bold">
              {t("importExport.syncStatusTitle")}
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
              <div>
                <span className="block text-paper-muted dark:text-vault-muted">
                  {t("importExport.fileLabel")}
                </span>
                <span className="mono-tabular block truncate font-semibold">
                  {fileName ?? "—"}
                </span>
              </div>
              <div>
                <span className="block text-paper-muted dark:text-vault-muted">
                  {t("importExport.modeLabel")}
                </span>
                <span className="font-semibold">
                  {storageMode === "fs"
                    ? t("importExport.modeFs")
                    : t("importExport.modeFallback")}
                </span>
              </div>
              <div>
                <span className="block text-paper-muted dark:text-vault-muted">
                  {t("importExport.checksumLabel")}
                </span>
                <span className="mono-tabular font-semibold">
                  {diskSnapshot ? shortHash(diskSnapshot.hash) : "—"}
                </span>
              </div>
              <div>
                <span className="block text-paper-muted dark:text-vault-muted">
                  {t("importExport.lastWriteLabel")}
                </span>
                <span className="font-semibold">
                  {diskSnapshot
                    ? formatSnapshotTime(
                        diskSnapshot.lastModified,
                        locale,
                        unknown,
                      )
                    : "—"}
                </span>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={checking}
              onClick={() => void handleCheckConflict()}
            >
              {checking ? <Loader2 className="animate-spin" /> : <HardDrive />}
              {t("importExport.checkSyncBtn")}
            </Button>
            <p className="text-[10px] text-paper-muted dark:text-vault-muted">
              {t("importExport.syncStatusDesc")}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
