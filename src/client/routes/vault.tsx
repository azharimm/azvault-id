import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Clock,
  Eye,
  EyeOff,
  FileLock2,
  FolderOpen,
  HardDrive,
  KeyRound,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { BrandWordmark, Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Workspace } from "@/components/workspace/workspace";
import {
  parseVault,
  VaultAuthError,
  VaultFormatError,
} from "@/lib/crypto/vault-codec";
import { AttemptCooldown } from "@/lib/security/cooldown";
import {
  MIN_MASTER_PASSWORD_LENGTH,
  scorePassword,
  validateMasterPassword,
} from "@/lib/security/strength";
import {
  chooseSaveTarget,
  readUploadedFile,
  supportsFileSystemAccess,
  tryChooseExistingVault,
  type SelectedVault,
} from "@/lib/storage/vault-storage";
import {
  VaultProvider,
  useVault,
} from "@/lib/vault/provider";
import { ClipboardProvider } from "@/lib/vault/clipboard";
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
  const { status, pinLocked } = useVault();
  if (status === "unlocked") {
    return (
      <ClipboardProvider>
        <Workspace />
      </ClipboardProvider>
    );
  }
  if (pinLocked) return <PinUnlockView />;
  return <AuthView />;
}

function PinUnlockView() {
  const { fileName, unlockWithPin, lockVault } = useVault();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = async () => {
    if (pin.length < 4 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ok = await unlockWithPin(pin);
      if (!ok) {
        setError("PIN salah.");
        setPin("");
        inputRef.current?.focus();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper-bg px-4 py-10 dark:bg-vault-bg">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo className="size-14" />
          <h1 className="mt-3 text-xl font-bold tracking-tight">
            Vault terkunci
          </h1>
          <p className="mt-1 text-xs text-paper-muted dark:text-vault-muted">
            {fileName ?? "Vault"} · Quick Unlock aktif untuk sesi ini
          </p>
        </div>

        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void submit();
          }}
          className="rounded-2xl border border-paper-border bg-paper-card p-5 shadow-sm dark:border-vault-border dark:bg-vault-card"
        >
          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-paper-muted dark:text-vault-muted">
              <LockKeyhole className="size-3.5" />
              PIN
            </span>
            <input
              ref={inputRef}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={pin}
              onChange={(event) =>
                setPin(event.target.value.replace(/\D/g, "").slice(0, 8))
              }
              placeholder="••••"
              aria-label="PIN"
              className={cn(
                INPUT_CLASS,
                "mono-tabular text-center text-xl tracking-[0.5em]",
              )}
            />
          </label>

          {error ? <ErrorNote>{error}</ErrorNote> : null}

          <Button
            type="submit"
            className="mt-3 w-full"
            disabled={pin.length < 4 || busy}
          >
            {busy ? <Loader2 className="animate-spin" /> : <LockKeyhole />}
            Buka dengan PIN
          </Button>

          <button
            type="button"
            onClick={lockVault}
            className="mt-3 w-full text-center text-[11px] font-medium text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
          >
            Lupakan PIN &amp; gunakan Master Password
          </button>
        </form>

        <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-paper-muted dark:text-vault-muted">
          <ShieldCheck className="size-3.5" />
          PIN hanya di memori perangkat ini
        </div>
      </div>
    </main>
  );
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
  const fileInputId = useId();
  const [fsSupported, setFsSupported] = useState(() =>
    supportsFileSystemAccess(),
  );
  const [fsFallbackNote, setFsFallbackNote] = useState<string | null>(null);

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

  const switchToFallbackPicker = (note: string) => {
    setFsSupported(false);
    setFsFallbackNote(note);
    fileInputRef.current?.click();
  };

  const pickFile = async () => {
    setError(null);
    setFsFallbackNote(null);
    if (!fsSupported) {
      // Synchronous click inside user gesture for browsers without FS Access.
      fileInputRef.current?.click();
      return;
    }
    setOpening(true);
    try {
      const result = await tryChooseExistingVault();
      if (result.status === "picked") {
        setSource(result.vault);
        setPassword("");
      } else if (result.status === "fallback") {
        switchToFallbackPicker(
          "Pemilih file sistem tidak didukung di browser ini; dialihkan ke pemilih file standar.",
        );
      }
    } catch {
      switchToFallbackPicker(
        "Pemilih file sistem gagal dibuka; dialihkan ke pemilih file standar.",
      );
    } finally {
      setOpening(false);
    }
  };

  const handleFallbackLabelKey = (event: KeyboardEvent<HTMLLabelElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setError(null);
      setFsFallbackNote(null);
      fileInputRef.current?.click();
    }
  };

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const picked = await readUploadedFile(file);
      // Validate format upfront because the picker omits `accept` for Android/Drive compatibility.
      parseVault(picked.bytes);
      setSource(picked);
      setPassword("");
      setError(null);
      setFsFallbackNote(null);
    } catch (caught) {
      setSource(null);
      setPassword("");
      setError(
        caught instanceof VaultFormatError
          ? `File bukan .vault AzVault yang valid: ${caught.message}`
          : "Gagal membaca file yang dipilih.",
      );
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
    <form onSubmit={handleSubmit} className="relative space-y-4">
      <input
        ref={fileInputRef}
        id={fileInputId}
        type="file"
        onChange={handleUpload}
        tabIndex={-1}
        className="pointer-events-none absolute -z-10 size-px overflow-hidden opacity-0"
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
            {fsSupported ? (
              <button
                type="button"
                onClick={pickFile}
                className="shrink-0 py-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-500"
              >
                Ganti
              </button>
            ) : (
              <label
                htmlFor={fileInputId}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setError(null);
                  setFsFallbackNote(null);
                }}
                onKeyDown={handleFallbackLabelKey}
                className="shrink-0 cursor-pointer py-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-500"
              >
                Ganti
              </label>
            )}
          </div>
        </div>
      ) : fsSupported ? (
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
      ) : (
        <label
          htmlFor={fileInputId}
          role="button"
          tabIndex={0}
          onClick={() => {
            setError(null);
            setFsFallbackNote(null);
          }}
          onKeyDown={handleFallbackLabelKey}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-paper-border bg-paper-bg/50 px-4 py-6 text-sm font-medium text-paper-muted transition-colors hover:border-brand-600/40 hover:text-paper-ink dark:border-vault-border dark:bg-vault-bg/40 dark:text-vault-muted dark:hover:text-vault-ink"
        >
          <FolderOpen className="size-4" />
          Pilih file .vault
        </label>
      )}

      {fsFallbackNote ? (
        <p className="rounded-xl border border-brass-500/30 bg-brass-50 px-3 py-2 text-[11px] leading-relaxed text-brass-700 dark:bg-brass-700/15 dark:text-brass-400">
          {fsFallbackNote}
        </p>
      ) : null}

      {!fsSupported && !source ? (
        <div className="rounded-xl border border-paper-border bg-paper-bg/60 px-3 py-2.5 text-[11px] leading-relaxed text-paper-muted dark:border-vault-border dark:bg-vault-bg/50 dark:text-vault-muted">
          <p className="font-semibold text-paper-ink dark:text-vault-ink">
            Pakai Google Drive di Android?
          </p>
          <p className="mt-0.5">
            Jika file <span className="mono-tabular">.vault</span> tampil abu-abu
            atau masih online-only, buka aplikasi{" "}
            <strong>Google Drive</strong> &rarr; ketuk <strong>⋮</strong> pada
            file &rarr; <strong>Download</strong>, lalu pilih dari folder{" "}
            <strong>Downloads</strong> di perangkat. Gunakan browser seperti
            Chrome (bukan browser dalam aplikasi).
          </p>
        </div>
      ) : null}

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
