import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Check,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileLock2,
  FolderOpen,
  HardDrive,
  KeyRound,
  Loader2,
  Lock,
  Save,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";

import { BrandWordmark, Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { VaultAuthError } from "@/lib/crypto/vault-codec";
import { AttemptCooldown } from "@/lib/security/cooldown";
import {
  MIN_MASTER_PASSWORD_LENGTH,
  scorePassword,
  validateMasterPassword,
} from "@/lib/security/strength";
import {
  chooseExistingVault,
  chooseSaveTarget,
  readUploadedFile,
  supportsFileSystemAccess,
  type SelectedVault,
} from "@/lib/storage/vault-storage";
import {
  MAX_AUTO_LOCK_MINUTES,
  MIN_AUTO_LOCK_MINUTES,
  VaultProvider,
  useVault,
} from "@/lib/vault/provider";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/vault")({
  component: VaultPage,
});

const INPUT_CLASS =
  "w-full rounded-xl border border-paper-border bg-paper-card px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600/30 dark:border-vault-border dark:bg-vault-bg dark:focus:border-brand-500";

function VaultPage() {
  return (
    <VaultProvider>
      <VaultApp />
    </VaultProvider>
  );
}

function VaultApp() {
  const { status } = useVault();
  return status === "unlocked" ? <UnlockedView /> : <AuthView />;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-50 px-3 py-2.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300"
    >
      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
      <span className="leading-relaxed">{children}</span>
    </div>
  );
}

function StrengthMeter({ password }: { password: string }) {
  const { bits, segments, label } = scorePassword(password);
  const filledColors = [
    "",
    "bg-red-500",
    "bg-brass-500",
    "bg-brand-500",
    "bg-brand-600",
  ];
  return (
    <div className="mt-2">
      <div className="flex gap-1.5">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              index < segments
                ? filledColors[segments]
                : "bg-paper-border dark:bg-vault-border",
            )}
          />
        ))}
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[11px] text-paper-muted dark:text-vault-muted">
        <span>{label}</span>
        <span className="mono-tabular">{bits} bit entropi</span>
      </div>
    </div>
  );
}

function PasswordField({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
  disabled?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        disabled={disabled}
        className={cn(INPUT_CLASS, "mono-tabular pr-11")}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-paper-muted transition-colors hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function AuthView() {
  const [tab, setTab] = useState<"unlock" | "create">("unlock");

  return (
    <div className="flex min-h-screen flex-col bg-paper-bg text-paper-ink dark:bg-vault-bg dark:text-vault-ink">
      <header className="border-b border-paper-border bg-paper-bg/80 backdrop-blur dark:border-vault-border dark:bg-vault-bg/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="Beranda AzVault">
            <BrandWordmark />
          </Link>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center text-center">
            <Logo className="size-12 rounded-2xl shadow-sm" />
            <h1 className="mt-4 text-xl font-bold tracking-tight">
              Selamat datang di AzVault
            </h1>
            <p className="mt-1 text-xs text-paper-muted dark:text-vault-muted">
              Brankas sandi lokal &middot; Zero-Knowledge &middot; Tanpa
              langganan
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-paper-border bg-paper-card shadow-sm dark:border-vault-border dark:bg-vault-card">
            <div className="grid grid-cols-2 gap-1 border-b border-paper-border bg-paper-rail/60 p-1 dark:border-vault-border dark:bg-vault-rail">
              {(
                [
                  ["unlock", "Buka File .vault"],
                  ["create", "Buat Vault Baru"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTab(value)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs font-semibold transition-all",
                    tab === value
                      ? "border-paper-border/80 bg-paper-card text-paper-ink shadow-xs dark:border-vault-border dark:bg-vault-card dark:text-vault-ink"
                      : "border-transparent text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="p-5">
              {tab === "unlock" ? <UnlockForm /> : <CreateForm />}
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] text-paper-muted dark:text-vault-muted">
            <Link
              className="font-medium text-brand-700 hover:underline dark:text-brand-500"
              to="/"
            >
              &larr; Kembali ke landing page
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function CreateForm() {
  const { createNewVault, busy } = useVault();
  const [fileName, setFileName] = useState("pribadi");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const validation = validateMasterPassword(password);
    if (!validation.ok) {
      setError(validation.reason ?? "Master Password tidak valid.");
      return;
    }
    if (password !== confirm) {
      setError("Konfirmasi Master Password tidak sama.");
      return;
    }
    if (!acknowledged) {
      setError("Konfirmasi dulu bahwa Master Password tidak dapat di-reset.");
      return;
    }

    const baseName = fileName.trim() || "pribadi";
    const suggestedName = baseName.endsWith(".vault")
      ? baseName
      : `${baseName}.vault`;

    setCreating(true);
    try {
      const target = await chooseSaveTarget(suggestedName);
      if (!target) {
        // User cancelled the save dialog.
        return;
      }
      await createNewVault({
        fileName: suggestedName,
        masterPassword: password,
        target,
      });
      setPassword("");
      setConfirm("");
      setAcknowledged(false);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Gagal membuat vault. Coba lagi.",
      );
    } finally {
      setCreating(false);
    }
  };

  const isWorking = busy || creating;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="create-name"
          className="mb-1.5 block text-xs font-semibold"
        >
          Nama File Vault
        </label>
        <div className="relative">
          <input
            id="create-name"
            type="text"
            value={fileName}
            onChange={(event) => setFileName(event.target.value)}
            placeholder="pribadi"
            className={cn(INPUT_CLASS, "mono-tabular pr-14")}
          />
          <span className="mono-tabular pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-paper-muted dark:text-vault-muted">
            .vault
          </span>
        </div>
        <p className="mt-1 text-[11px] text-paper-muted dark:text-vault-muted">
          Pilih folder iCloud / Google Drive / Syncthing saat menyimpan.
        </p>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="create-password" className="text-xs font-semibold">
            Master Password
          </label>
          <span className="text-[10px] text-paper-muted dark:text-vault-muted">
            minimal {MIN_MASTER_PASSWORD_LENGTH} karakter
          </span>
        </div>
        <PasswordField
          id="create-password"
          value={password}
          onChange={setPassword}
          placeholder="Minimal 10 karakter atau 4 kata acak"
          autoComplete="new-password"
          disabled={isWorking}
        />
        <StrengthMeter password={password} />
      </div>

      <div>
        <label htmlFor="create-confirm" className="mb-1.5 block text-xs font-semibold">
          Ulangi Master Password
        </label>
        <PasswordField
          id="create-confirm"
          value={confirm}
          onChange={setConfirm}
          placeholder="Ketik ulang Master Password"
          autoComplete="new-password"
          disabled={isWorking}
        />
      </div>

      <div className="rounded-xl border border-brass-500/30 bg-brass-50 px-3.5 py-3 text-xs text-brass-700 dark:bg-brass-700/15 dark:text-brass-400">
        <p className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="size-3.5" />
          Peringatan Zero-Knowledge
        </p>
        <p className="mt-1 leading-relaxed">
          Master Password tidak disimpan di mana pun dan <strong>tidak dapat
          di-reset</strong>. Kalau hilang, isi vault tidak bisa dipulihkan.
        </p>
        <label className="mt-2.5 flex items-start gap-2 font-medium">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
            className="mt-0.5 size-3.5 accent-brand-700"
          />
          <span>Saya paham dan menyimpan Master Password dengan aman.</span>
        </label>
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <Button
        type="submit"
        disabled={isWorking || password.length === 0}
        className="w-full"
      >
        {isWorking ? (
          <Loader2 className="animate-spin" />
        ) : (
          <ShieldCheck />
        )}
        {isWorking ? "Membuat vault…" : "Buat Vault Terenkripsi"}
      </Button>

      <p className="text-center text-[11px] text-paper-muted dark:text-vault-muted">
        Argon2id &middot; XChaCha20-Poly1305 &middot; 100% di perangkat kamu
      </p>
    </form>
  );
}

function UnlockForm() {
  const { unlockVault, busy } = useVault();
  const [source, setSource] = useState<SelectedVault | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [opening, setOpening] = useState(false);
  const cooldownRef = useRef(new AttemptCooldown());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fsSupported] = useState(() => supportsFileSystemAccess());

  useEffect(() => {
    if (cooldownUntil <= 0) {
      setCooldownSeconds(0);
      return;
    }
    const tick = () => {
      const remaining = Math.ceil((cooldownUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        setCooldownSeconds(0);
        setCooldownUntil(0);
      } else {
        setCooldownSeconds(remaining);
      }
    };
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [cooldownUntil]);

  const pickFile = async () => {
    setError(null);
    if (!fsSupported) {
      fileInputRef.current?.click();
      return;
    }
    setOpening(true);
    try {
      const picked = await chooseExistingVault();
      if (picked) {
        setSource(picked);
        setPassword("");
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Gagal membuka file.",
      );
    } finally {
      setOpening(false);
    }
  };

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const picked = await readUploadedFile(file);
      setSource(picked);
      setPassword("");
      setError(null);
    } catch {
      setError("Gagal membaca file yang dipilih.");
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!source) {
      setError("Pilih file .vault terlebih dahulu.");
      return;
    }
    if (cooldownRef.current.remainingMs() > 0) return;

    try {
      await unlockVault({ masterPassword: password, source });
      cooldownRef.current.registerSuccess();
      setPassword("");
    } catch (caught) {
      const delay = cooldownRef.current.registerFailure();
      setCooldownUntil(Date.now() + delay);
      setError(
        caught instanceof VaultAuthError
          ? "Master Password salah atau file vault rusak."
          : caught instanceof Error
            ? caught.message
            : "Gagal membuka vault.",
      );
    }
  };

  const locked = cooldownSeconds > 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".vault,application/json"
        onChange={handleUpload}
        className="hidden"
      />

      {source ? (
        <div className="rounded-xl border border-paper-border bg-paper-bg/70 p-3.5 dark:border-vault-border dark:bg-vault-bg/60">
          <div className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-brand-500/20 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-500">
              <FileLock2 className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="mono-tabular truncate text-sm font-semibold">
                {source.name}
              </p>
              <p className="text-[11px] text-paper-muted dark:text-vault-muted">
                {(source.bytes.length / 1024).toFixed(1)} KB &middot;{" "}
                {source.mode === "fs" ? "File System Access" : "Unggahan"}
              </p>
            </div>
            <button
              type="button"
              onClick={pickFile}
              className="shrink-0 py-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-500"
            >
              Ganti
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={pickFile}
          disabled={opening}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-paper-border bg-paper-bg/50 px-4 py-6 text-sm font-medium text-paper-muted transition-colors hover:border-brand-600/40 hover:text-paper-ink dark:border-vault-border dark:bg-vault-bg/40 dark:text-vault-muted dark:hover:text-vault-ink"
        >
          {opening ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <FolderOpen className="size-4" />
          )}
          {opening ? "Menunggu file…" : "Pilih file .vault"}
        </button>
      )}

      <div>
        <label htmlFor="unlock-password" className="mb-1.5 block text-xs font-semibold">
          Master Password
        </label>
        <PasswordField
          id="unlock-password"
          value={password}
          onChange={setPassword}
          placeholder="Masukkan Master Password…"
          autoComplete="current-password"
          disabled={locked}
        />
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      {locked ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-brass-500/30 bg-brass-50 px-3 py-2.5 text-xs font-medium text-brass-700 dark:bg-brass-700/15 dark:text-brass-400">
          <Clock className="size-3.5" />
          Tunggu {formatClock(cooldownSeconds)} sebelum mencoba lagi.
        </div>
      ) : null}

      <Button
        type="submit"
        disabled={busy || locked || !source || password.length === 0}
        className="w-full"
      >
        {busy ? <Loader2 className="animate-spin" /> : <KeyRound />}
        {busy ? "Membuka vault…" : "Buka Vault"}
      </Button>

      <div className="flex items-center justify-between border-t border-paper-border pt-3 text-[11px] text-paper-muted dark:border-vault-border dark:text-vault-muted">
        <span className="inline-flex items-center gap-1.5">
          {fsSupported ? (
            <>
              <HardDrive className="size-3.5" /> File System Access API
            </>
          ) : (
            <>
              <Upload className="size-3.5" /> Mode unggah/unduh
            </>
          )}
        </span>
        <span className="mono-tabular">Argon2id</span>
      </div>
    </form>
  );
}

function UnlockedView() {
  const {
    payload,
    fileName,
    storageMode,
    kdf,
    autoLockMinutes,
    secondsUntilLock,
    setAutoLockMinutes,
    lockVault,
    saveVault,
    downloadCurrentVault,
  } = useVault();
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const items = payload?.items ?? [];
  const itemCount = items.length;

  const handleSave = async () => {
    setSaving(true);
    setNote(null);
    try {
      await saveVault();
      setNote("Vault tersimpan.");
    } catch (caught) {
      setNote(caught instanceof Error ? caught.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async () => {
    await downloadCurrentVault();
    setNote("Salinan .vault diunduh.");
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper-bg text-paper-ink dark:bg-vault-bg dark:text-vault-ink">
      <header className="border-b border-paper-border bg-paper-bg/80 backdrop-blur dark:border-vault-border dark:bg-vault-bg/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" aria-label="Beranda AzVault">
              <BrandWordmark />
            </Link>
            <span className="mono-tabular hidden max-w-[16rem] items-center gap-2 truncate rounded-full border border-paper-border bg-paper-card px-2.5 py-1 text-[11px] text-paper-muted sm:inline-flex dark:border-vault-border dark:bg-vault-card dark:text-vault-muted">
              <FileLock2 className="size-3.5 shrink-0" />
              <span className="truncate">{fileName}</span>
              <span className="shrink-0 rounded bg-brand-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-brand-700 dark:bg-brand-900/40 dark:text-brand-500">
                {storageMode === "fs" ? "FS API" : "Fallback"}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1.5 rounded-lg border border-paper-border bg-paper-card px-2.5 py-1.5 text-xs text-paper-muted dark:border-vault-border dark:bg-vault-card dark:text-vault-muted"
              title="Auto-lock idle"
            >
              <Clock className="size-3.5" />
              <span className="mono-tabular">{formatClock(secondsUntilLock)}</span>
            </span>
            <ThemeToggle />
            <Button variant="outline" size="sm" onClick={lockVault} title="Kunci (Ctrl/Cmd + L)">
              <Lock />
              Kunci
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-paper-border bg-paper-card p-6 shadow-sm dark:border-vault-border dark:bg-vault-card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-500">
                Vault terbuka
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight">
                {payload?.vaultMeta.name ?? "AzVault"}
              </h1>
              <p className="mt-1 text-sm text-paper-muted dark:text-vault-muted">
                {itemCount} item terenkripsi &middot; kunci hanya ada di RAM
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />}
                Simpan
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download />
                Unduh salinan
              </Button>
            </div>
          </div>

          <dl className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-paper-border bg-paper-bg/60 px-3.5 py-3 dark:border-vault-border dark:bg-vault-bg/50">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-vault-muted">
                KDF
              </dt>
              <dd className="mono-tabular mt-1 text-xs">
                Argon2id
                {kdf ? ` · ${Math.round(kdf.memoryKiB / 1024)} MiB · ${kdf.iterations}×` : ""}
              </dd>
            </div>
            <div className="rounded-xl border border-paper-border bg-paper-bg/60 px-3.5 py-3 dark:border-vault-border dark:bg-vault-bg/50">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-vault-muted">
                Cipher
              </dt>
              <dd className="mono-tabular mt-1 text-xs">XChaCha20-Poly1305</dd>
            </div>
            <div className="rounded-xl border border-paper-border bg-paper-bg/60 px-3.5 py-3 dark:border-vault-border dark:bg-vault-bg/50">
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-vault-muted">
                Penyimpanan
              </dt>
              <dd className="mt-1 text-xs">
                {storageMode === "fs" ? "File lokal (FS API)" : "Unduhan + IndexedDB"}
              </dd>
            </div>
          </dl>

          {note ? (
            <p className="mt-4 flex items-center gap-1.5 text-xs text-brand-700 dark:text-brand-500">
              <Check className="size-3.5" />
              {note}
            </p>
          ) : null}

          <div className="mt-6 rounded-xl border border-paper-border dark:border-vault-border">
            {itemCount === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <span className="flex size-11 items-center justify-center rounded-xl border border-brand-500/20 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-500">
                  <FileLock2 className="size-5" />
                </span>
                <p className="mt-3 text-sm font-semibold">Vault kosong</p>
                <p className="mt-1 max-w-sm text-xs text-paper-muted dark:text-vault-muted">
                  Pembuatan dan pengelolaan item (Login, API Key, Secure Note)
                  menyusul di Phase 3.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-paper-border dark:divide-vault-border">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 px-4 py-3 text-sm"
                  >
                    <span className="flex size-8 items-center justify-center rounded-lg bg-paper-rail text-paper-muted dark:bg-vault-rail dark:text-vault-muted">
                      {item.type === "login" ? (
                        <KeyRound className="size-4" />
                      ) : item.type === "api_secret" ? (
                        <HardDrive className="size-4" />
                      ) : (
                        <FileLock2 className="size-4" />
                      )}
                    </span>
                    <span className="truncate font-medium">{item.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-paper-border pt-4 dark:border-vault-border">
            <label className="flex items-center gap-2 text-xs text-paper-muted dark:text-vault-muted">
              <Clock className="size-3.5" />
              Auto-lock setelah
              <input
                type="number"
                min={MIN_AUTO_LOCK_MINUTES}
                max={MAX_AUTO_LOCK_MINUTES}
                value={autoLockMinutes}
                onChange={(event) => setAutoLockMinutes(Number(event.target.value))}
                className="mono-tabular w-16 rounded-lg border border-paper-border bg-paper-card px-2 py-1 text-center text-xs focus:border-brand-700 focus:outline-none dark:border-vault-border dark:bg-vault-bg"
              />
              menit idle
            </label>
            <span className="text-[11px] text-paper-muted dark:text-vault-muted">
              Kunci manual: <kbd className="mono-tabular">Ctrl/Cmd</kbd> +{" "}
              <kbd className="mono-tabular">L</kbd>
            </span>
          </div>
        </div>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-paper-muted dark:text-vault-muted">
          <ShieldCheck className="size-3.5" />
          Saat terkunci, kunci dekripsi dan plaintext dibersihkan dari RAM.
        </p>
      </main>
    </div>
  );
}