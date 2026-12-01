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
import {
  IMPORT_SOURCE_LABEL,
  parseImport,
  type ImportPreview,
  type ImportSource,
} from "@/lib/import-export/importers";
import {
  PLAINTEXT_EXPORT_WARNING,
  type PlaintextFormat,
} from "@/lib/import-export/exporters";
import { formatSnapshotTime, shortHash } from "@/lib/storage/conflict";
import { ITEM_TYPE_LABEL } from "@/lib/vault/items";
import { useVault } from "@/lib/vault/provider";
import { cn } from "@/lib/utils";

const SOURCES: Array<{ id: ImportSource; label: string; hint: string }> = [
  { id: "bitwarden", label: "Bitwarden", hint: ".json / .csv" },
  { id: "onepassword", label: "1Password", hint: ".csv" },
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
      setError("File terlalu besar (maksimal 5 MB).");
      return;
    }
    try {
      const text = await file.text();
      const result = parseImport(text, {
        source: sourceHint ?? undefined,
        fileName: file.name,
      });
      setPreview(result);
      setPickedFileName(file.name);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Gagal membaca file import.",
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
      setNotice("Salinan .vault terenkripsi diunduh.");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Gagal mengunduh backup.",
      );
    }
  };

  const handlePlaintextExport = async () => {
    if (!pendingFormat || !consent) return;
    setError(null);
    try {
      await exportPlaintext(pendingFormat);
      setNotice(`Export plaintext .${pendingFormat} diunduh. Segera hapus!`);
      setPendingFormat(null);
      setConsent(false);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Gagal export plaintext.",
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
        found
          ? "Perubahan dari perangkat lain terdeteksi. Selesaikan konflik di dialog."
          : "Tidak ada perubahan dari perangkat lain. Vault sinkron.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Gagal memeriksa file.",
      );
    } finally {
      setChecking(false);
    }
  };

  const showPostImport = importedCount !== null;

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
        aria-label="Import Export"
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-paper-border bg-paper-card shadow-2xl dark:border-vault-border dark:bg-vault-card"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-paper-border bg-paper-card/95 px-4 py-3 backdrop-blur dark:border-vault-border dark:bg-vault-card/95">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <HardDrive className="size-4 text-brand-700 dark:text-brand-500" />
            Import / Export
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-paper-muted hover:bg-paper-rail hover:text-paper-ink dark:text-vault-muted dark:hover:bg-vault-rail dark:hover:text-vault-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-5 p-4">
          {/* Import wizard */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold">
                Import dari Pengelola Sandi Lain
              </p>
              <span className="text-[10px] text-paper-muted dark:text-vault-muted">
                100% diproses di memori browser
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
                ? `Sumber: ${IMPORT_SOURCE_LABEL[sourceHint]}`
                : "Tanpa pilihan sumber, format file dideteksi otomatis."}
            </p>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(event) => event.preventDefault()}
              onDrop={handleDrop}
              className="cursor-pointer rounded-xl border-2 border-dashed border-paper-border p-5 text-center transition-colors hover:border-brand-600 dark:border-vault-border"
            >
              <Upload className="mx-auto size-5 text-paper-muted dark:text-vault-muted" />
              <p className="mt-2 text-xs font-semibold">
                Klik untuk pilih atau seret file ekspor ke sini
              </p>
              <p className="mt-1 text-[11px] text-paper-muted dark:text-vault-muted">
                .csv / .json · tidak pernah diunggah ke server
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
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
                  Segera Hapus File {pickedFileName ?? "mentah"} Anda!
                </p>
                <p className="leading-relaxed">
                  {importedCount} item berhasil dienkripsi ke vault. Demi
                  keamanan, hapus permanen file CSV/JSON yang tidak terenkripsi
                  dari folder Downloads dan Trash komputer Anda.
                </p>
              </div>
            ) : null}

            {preview ? (
              <div className="space-y-3 rounded-xl border border-paper-border p-3 dark:border-vault-border">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold">
                    Preview Pemetaan Kolom · {preview.items.length} item siap
                    diimpor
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
                          Kolom Sumber
                        </th>
                        <th className="px-2.5 py-1.5 font-semibold">
                          Field AzVault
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
                                · {row.description}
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
                        <th className="px-2.5 py-1.5 font-semibold">Judul</th>
                        <th className="px-2.5 py-1.5 font-semibold">
                          Username
                        </th>
                        <th className="px-2.5 py-1.5 font-semibold">
                          Password
                        </th>
                        <th className="px-2.5 py-1.5 font-semibold">URL</th>
                        <th className="px-2.5 py-1.5 font-semibold">Tipe</th>
                        <th className="px-2.5 py-1.5 font-semibold">2FA</th>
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
                            {ITEM_TYPE_LABEL[item.type]}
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
                    Menampilkan {PREVIEW_ROWS} dari {preview.items.length} item.
                  </p>
                ) : null}

                {preview.warnings.length > 0 ? (
                  <ul className="space-y-1 text-[10px] text-brass-700 dark:text-brass-400">
                    {preview.warnings.slice(0, 6).map((warning) => (
                      <li key={warning}>• {warning}</li>
                    ))}
                  </ul>
                ) : null}
                {preview.skipped > 0 ? (
                  <p className="text-[10px] text-paper-muted dark:text-vault-muted">
                    {preview.skipped} baris dilewati (kosong/tidak dikenal).
                  </p>
                ) : null}

                <Button className="w-full" onClick={handleImport} disabled={busy}>
                  <ShieldAlert />
                  Enkripsi &amp; Impor {preview.items.length} Item ke Vault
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
            <p className="text-xs font-bold">Export Data Vault</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void handleEncryptedBackup()}
                className="rounded-xl border border-paper-border p-3 text-left transition-colors hover:border-brand-600 dark:border-vault-border"
              >
                <p className="flex items-center gap-1.5 text-xs font-bold text-brand-700 dark:text-brand-500">
                  <Download className="size-3.5" />
                  Backup Terenkripsi (.vault)
                </p>
                <p className="mt-0.5 text-[11px] text-paper-muted dark:text-vault-muted">
                  Aman disimpan di cloud atau USB drive.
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
                  Export JSON Plaintext
                </p>
                <p className="mt-0.5 text-[11px] text-paper-muted dark:text-vault-muted">
                  Tidak terenkripsi! Butuh konfirmasi.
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
              Export CSV Plaintext
              <span className="ml-auto text-[10px] font-normal text-paper-muted dark:text-vault-muted">
                Tidak terenkripsi
              </span>
            </button>

            {pendingFormat ? (
              <div className="space-y-2 rounded-xl border border-red-500/40 bg-red-50 p-3 text-[11px] text-red-700 dark:bg-red-950/25 dark:text-red-300">
                <p className="flex items-center gap-1.5 text-xs font-bold">
                  <AlertTriangle className="size-4" />
                  Peringatan Keamanan
                </p>
                <p className="leading-relaxed">{PLAINTEXT_EXPORT_WARNING}</p>
                <label className="flex items-start gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => setConsent(event.target.checked)}
                    className="mt-0.5 size-3.5 accent-red-600"
                  />
                  <span>
                    Saya paham file .{pendingFormat} ini tidak terenkripsi dan
                    akan segera menghapusnya.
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
                    Unduh .{pendingFormat}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setPendingFormat(null);
                      setConsent(false);
                    }}
                  >
                    Batal
                  </Button>
                </div>
              </div>
            ) : null}
          </section>

          <hr className="border-paper-border dark:border-vault-border" />

          {/* Sync status */}
          <section className="space-y-2">
            <p className="text-xs font-bold">Status File &amp; Deteksi Konflik</p>
            <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
              <div>
                <span className="block text-paper-muted dark:text-vault-muted">
                  File
                </span>
                <span className="mono-tabular block truncate font-semibold">
                  {fileName ?? "—"}
                </span>
              </div>
              <div>
                <span className="block text-paper-muted dark:text-vault-muted">
                  Mode
                </span>
                <span className="font-semibold">
                  {storageMode === "fs" ? "FS Access" : "Fallback"}
                </span>
              </div>
              <div>
                <span className="block text-paper-muted dark:text-vault-muted">
                  Checksum (SHA-256)
                </span>
                <span className="mono-tabular font-semibold">
                  {diskSnapshot ? shortHash(diskSnapshot.hash) : "—"}
                </span>
              </div>
              <div>
                <span className="block text-paper-muted dark:text-vault-muted">
                  Tulis Terakhir
                </span>
                <span className="font-semibold">
                  {diskSnapshot
                    ? formatSnapshotTime(diskSnapshot.lastModified)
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
              Periksa Konflik Sync
            </Button>
            <p className="text-[10px] text-paper-muted dark:text-vault-muted">
              Sebelum setiap penyimpanan, AzVault membandingkan hash file di
              disk. Jika berubah, penyimpanan dibatalkan dan dialog konflik
              muncul.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}