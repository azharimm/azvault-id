import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Clock,
  Eye,
  EyeOff,
  FileLock2,
  FolderOpen,
  HardDrive,
  History,
  KeyRound,
  Loader2,
  LockKeyhole,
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
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { BrandWordmark, Logo } from "@/components/brand";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Workspace } from "@/components/workspace/workspace";
import {
  parseVault,
  VaultAuthError,
  VaultFormatError,
} from "@/lib/crypto/vault-codec";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { AttemptCooldown } from "@/lib/security/cooldown";
import {
  MIN_MASTER_PASSWORD_LENGTH,
  scorePassword,
  validateMasterPassword,
} from "@/lib/security/strength";
import {
  chooseSaveTarget,
  forgetRememberedVault,
  getRememberedVaultName,
  readUploadedFile,
  supportsFileSystemAccess,
  tryChooseExistingVault,
  tryReopenRememberedVault,
  type SelectedVault,
} from "@/lib/storage/vault-storage";
import { VaultProvider, useVault } from "@/lib/vault/provider";
import { ClipboardProvider } from "@/lib/vault/clipboard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/vault")({
  component: VaultPage,
});

const INPUT_CLASS =
  "w-full rounded-xl border border-paper-border bg-paper-card px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600/30 dark:border-vault-border dark:bg-vault-bg dark:focus:border-brand-500";

const STRENGTH_LABEL_KEYS: ReadonlyArray<MessageKey> = [
  "strength.empty",
  "strength.weak",
  "strength.fair",
  "strength.strong",
  "strength.veryStrong",
];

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
  const { t } = useI18n();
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
        setError(t("vault.pin.wrong"));
        setPin("");
        inputRef.current?.focus();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-paper-bg dark:bg-vault-bg">
      <div className="flex items-center justify-end gap-2 px-4 pt-4 sm:px-6">
        <LanguageToggle />
        <ThemeToggle />
      </div>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex flex-col items-center text-center">
            <Logo className="size-14" />
            <h1 className="mt-3 text-xl font-bold tracking-tight">
              {t("vault.pin.title")}
            </h1>
            <p className="mt-1 text-xs text-paper-muted dark:text-vault-muted">
              {t("vault.pin.subtitle", {
                file: fileName ?? t("vault.pin.defaultFile"),
              })}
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
                {t("vault.pin.label")}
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
                aria-label={t("vault.pin.aria")}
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
              {t("vault.pin.unlockBtn")}
            </Button>

            <button
              type="button"
              onClick={lockVault}
              className="mt-3 w-full text-center text-[11px] font-medium text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
            >
              {t("vault.pin.forgetBtn")}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-paper-muted dark:text-vault-muted">
            <ShieldCheck className="size-3.5" />
            {t("vault.pin.sessionNote")}
          </div>
        </div>
      </main>
    </div>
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
  const { t } = useI18n();
  const { bits, segments } = scorePassword(password);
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
        <span>{t(STRENGTH_LABEL_KEYS[segments])}</span>
        <span className="mono-tabular">
          {t("strength.entropy", { bits })}
        </span>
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
  const { t } = useI18n();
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
        aria-label={
          visible
            ? t("vault.unlock.hidePasswordAria")
            : t("vault.unlock.showPasswordAria")
        }
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-paper-muted transition-colors hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function AuthView() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"unlock" | "create">("unlock");

  return (
    <div className="flex min-h-screen flex-col bg-paper-bg text-paper-ink dark:bg-vault-bg dark:text-vault-ink">
      <header className="border-b border-paper-border bg-paper-bg/80 backdrop-blur dark:border-vault-border dark:bg-vault-bg/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label={t("brand.homeAria")}>
            <BrandWordmark />
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center text-center">
            <Logo className="size-12 rounded-2xl shadow-sm" />
            <h1 className="mt-4 text-xl font-bold tracking-tight">
              {t("vault.welcomeTitle")}
            </h1>
            <p className="mt-1 text-xs text-paper-muted dark:text-vault-muted">
              {t("vault.welcomeSubtitle")}
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-paper-border bg-paper-card shadow-sm dark:border-vault-border dark:bg-vault-card">
            <div className="grid grid-cols-2 gap-1 border-b border-paper-border bg-paper-rail/60 p-1 dark:border-vault-border dark:bg-vault-rail">
              {(
                [
                  ["unlock", t("vault.tabUnlock")],
                  ["create", t("vault.tabCreate")],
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
              {t("vault.backToLanding")}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

function CreateForm() {
  const { t, localize } = useI18n();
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
      if (password.length < MIN_MASTER_PASSWORD_LENGTH) {
        setError(
          t("strength.minLengthError", { min: MIN_MASTER_PASSWORD_LENGTH }),
        );
      } else if (password.trim().length === 0) {
        setError(t("strength.onlyWhitespaceError"));
      } else {
        setError(
          validation.reason
            ? localize(validation.reason)
            : t("vault.create.invalidPassword"),
        );
      }
      return;
    }
    if (password !== confirm) {
      setError(t("vault.create.confirmMismatch"));
      return;
    }
    if (!acknowledged) {
      setError(t("vault.create.acknowledgeRequired"));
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
          ? localize(caught.message)
          : t("vault.create.failed"),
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
          {t("vault.create.fileNameLabel")}
        </label>
        <div className="relative">
          <input
            id="create-name"
            type="text"
            value={fileName}
            onChange={(event) => setFileName(event.target.value)}
            placeholder={t("vault.create.fileNamePlaceholder")}
            className={cn(INPUT_CLASS, "mono-tabular pr-14")}
          />
          <span className="mono-tabular pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-paper-muted dark:text-vault-muted">
            .vault
          </span>
        </div>
        <p className="mt-1 text-[11px] text-paper-muted dark:text-vault-muted">
          {t("vault.create.fileNameHint")}
        </p>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="create-password" className="text-xs font-semibold">
            {t("vault.create.passwordLabel")}
          </label>
          <span className="text-[10px] text-paper-muted dark:text-vault-muted">
            {t("vault.create.minChars", { min: MIN_MASTER_PASSWORD_LENGTH })}
          </span>
        </div>
        <PasswordField
          id="create-password"
          value={password}
          onChange={setPassword}
          placeholder={t("vault.create.passwordPlaceholder")}
          autoComplete="new-password"
          disabled={isWorking}
        />
        <StrengthMeter password={password} />
      </div>

      <div>
        <label htmlFor="create-confirm" className="mb-1.5 block text-xs font-semibold">
          {t("vault.create.confirmLabel")}
        </label>
        <PasswordField
          id="create-confirm"
          value={confirm}
          onChange={setConfirm}
          placeholder={t("vault.create.confirmPlaceholder")}
          autoComplete="new-password"
          disabled={isWorking}
        />
      </div>

      <div className="rounded-xl border border-brass-500/30 bg-brass-50 px-3.5 py-3 text-xs text-brass-700 dark:bg-brass-700/15 dark:text-brass-400">
        <p className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="size-3.5" />
          {t("vault.create.warningTitle")}
        </p>
        <p className="mt-1 leading-relaxed">
          {t("vault.create.warningBodyBefore")}
          <strong>{t("vault.create.warningBold")}</strong>
          {t("vault.create.warningBodyAfter")}
        </p>
        <label className="mt-2.5 flex items-start gap-2 font-medium">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
            className="mt-0.5 size-3.5 accent-brand-700"
          />
          <span>{t("vault.create.acknowledge")}</span>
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
        {isWorking ? t("vault.create.submitting") : t("vault.create.submit")}
      </Button>

      <p className="text-center text-[11px] text-paper-muted dark:text-vault-muted">
        {t("vault.create.cryptoFooter")}
      </p>
    </form>
  );
}

function UnlockForm() {
  const { t, localize } = useI18n();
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
  const [fsFallbackKind, setFsFallbackKind] = useState<
    "unsupported" | "failed" | null
  >(null);
  const [rememberedName, setRememberedName] = useState<string | null>(null);
  const [reopening, setReopening] = useState(false);

  useEffect(() => {
    if (!fsSupported) return;
    let active = true;
    void getRememberedVaultName().then((name) => {
      if (active) setRememberedName(name);
    });
    return () => {
      active = false;
    };
  }, [fsSupported]);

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

  const switchToFallbackPicker = (kind: "unsupported" | "failed") => {
    setFsSupported(false);
    setFsFallbackKind(kind);
    fileInputRef.current?.click();
  };

  const pickFile = async () => {
    setError(null);
    setFsFallbackKind(null);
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
        switchToFallbackPicker("unsupported");
      }
    } catch {
      switchToFallbackPicker("failed");
    } finally {
      setOpening(false);
    }
  };

  const clearRemembered = async () => {
    setRememberedName(null);
    await forgetRememberedVault();
  };

  const reopenLast = async () => {
    if (!rememberedName || reopening) return;
    const targetName = rememberedName;
    setError(null);
    setFsFallbackKind(null);
    setReopening(true);
    try {
      const result = await tryReopenRememberedVault();
      if (result.status === "missing") {
        setRememberedName(null);
        await forgetRememberedVault();
        setError(t("vault.unlock.reopenMissing"));
        return;
      }
      if (result.status === "denied") {
        setError(t("vault.unlock.reopenDenied", { name: targetName }));
        return;
      }
      parseVault(result.vault.bytes);
      setSource(result.vault);
      setPassword("");
      setRememberedName(result.vault.name);
    } catch (caught) {
      setRememberedName(null);
      await forgetRememberedVault();
      setError(
        caught instanceof VaultFormatError
          ? t("vault.unlock.invalidVault", { reason: localize(caught.message) })
          : t("vault.unlock.reopenMissing"),
      );
    } finally {
      setReopening(false);
    }
  };

  const handleFallbackLabelKey = (event: KeyboardEvent<HTMLLabelElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setError(null);
      setFsFallbackKind(null);
      fileInputRef.current?.click();
    }
  };

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const picked = await readUploadedFile(file);
      // Validate format upfront because the picker accepts generic binary/JSON types for Android/Drive compatibility.
      parseVault(picked.bytes);
      setSource(picked);
      setPassword("");
      setError(null);
      setFsFallbackKind(null);
    } catch (caught) {
      setSource(null);
      setPassword("");
      setError(
        caught instanceof VaultFormatError
          ? t("vault.unlock.invalidVault", { reason: localize(caught.message) })
          : t("vault.unlock.readFailed"),
      );
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!source) {
      setError(t("vault.unlock.selectFirst"));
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
          ? t("vault.unlock.wrongAuth")
          : caught instanceof Error
            ? localize(caught.message)
            : t("vault.unlock.failed"),
      );
    }
  };

  const locked = cooldownSeconds > 0;
  const fsFallbackNote =
    fsFallbackKind === "unsupported"
      ? t("vault.unlock.fsUnsupportedFallback")
      : fsFallbackKind === "failed"
        ? t("vault.unlock.fsFailedFallback")
        : null;

  return (
    <form onSubmit={handleSubmit} className="relative space-y-4">
      <input
        ref={fileInputRef}
        id={fileInputId}
        type="file"
        accept=".vault,application/octet-stream,application/json,text/plain"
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
                {source.mode === "fs"
                  ? t("vault.unlock.modeFs")
                  : t("vault.unlock.modeUpload")}
              </p>
            </div>
            {fsSupported ? (
              <button
                type="button"
                onClick={pickFile}
                className="shrink-0 py-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-500"
              >
                {t("vault.unlock.changeFile")}
              </button>
            ) : (
              <label
                htmlFor={fileInputId}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setError(null);
                  setFsFallbackKind(null);
                }}
                onKeyDown={handleFallbackLabelKey}
                className="shrink-0 cursor-pointer py-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-500"
              >
                {t("vault.unlock.changeFile")}
              </label>
            )}
          </div>
        </div>
      ) : fsSupported ? (
        <div className="space-y-2.5">
          {rememberedName ? (
            <div className="flex items-center gap-2 rounded-xl border border-brand-600/25 bg-brand-600/8 p-1.5 dark:border-brand-400/25 dark:bg-brand-500/10">
              <button
                type="button"
                onClick={reopenLast}
                disabled={opening || reopening}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-brand-600/10 dark:hover:bg-brand-500/15"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-700/15 text-brand-700 dark:bg-brand-500/20 dark:text-brand-400">
                  {reopening ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <History className="size-4" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-paper-ink dark:text-vault-ink">
                    {t("vault.unlock.reopenLast", { name: rememberedName })}
                  </span>
                  <span className="block truncate text-[11px] text-paper-muted dark:text-vault-muted">
                    {t("vault.unlock.reopenHint")}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={clearRemembered}
                aria-label={t("vault.unlock.forgetLastAria")}
                title={t("vault.unlock.forgetLastAria")}
                className="mr-1 rounded-lg p-1.5 text-paper-muted transition-colors hover:bg-paper-surface hover:text-paper-ink dark:text-vault-muted dark:hover:bg-vault-surface dark:hover:text-vault-ink"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={pickFile}
            disabled={opening || reopening}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-paper-border bg-paper-bg/50 px-4 py-6 text-sm font-medium text-paper-muted transition-colors hover:border-brand-600/40 hover:text-paper-ink dark:border-vault-border dark:bg-vault-bg/40 dark:text-vault-muted dark:hover:text-vault-ink"
          >
            {opening ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FolderOpen className="size-4" />
            )}
            {opening
              ? t("vault.unlock.waitingFile")
              : t("vault.unlock.pickFile")}
          </button>
        </div>
      ) : (
        <label
          htmlFor={fileInputId}
          role="button"
          tabIndex={0}
          onClick={() => {
            setError(null);
            setFsFallbackKind(null);
          }}
          onKeyDown={handleFallbackLabelKey}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-paper-border bg-paper-bg/50 px-4 py-6 text-sm font-medium text-paper-muted transition-colors hover:border-brand-600/40 hover:text-paper-ink dark:border-vault-border dark:bg-vault-bg/40 dark:text-vault-muted dark:hover:text-vault-ink"
        >
          <FolderOpen className="size-4" />
          {t("vault.unlock.pickFile")}
        </label>
      )}

      {fsFallbackNote ? (
        <p className="rounded-xl border border-brass-500/30 bg-brass-50 px-3 py-2 text-[11px] leading-relaxed text-brass-700 dark:bg-brass-700/15 dark:text-brass-400">
          {fsFallbackNote}
        </p>
      ) : null}

      <div>
        <label htmlFor="unlock-password" className="mb-1.5 block text-xs font-semibold">
          {t("vault.unlock.passwordLabel")}
        </label>
        <PasswordField
          id="unlock-password"
          value={password}
          onChange={setPassword}
          placeholder={t("vault.unlock.passwordPlaceholder")}
          autoComplete="current-password"
          disabled={locked}
        />
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      {locked ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-brass-500/30 bg-brass-50 px-3 py-2.5 text-xs font-medium text-brass-700 dark:bg-brass-700/15 dark:text-brass-400">
          <Clock className="size-3.5" />
          {t("vault.unlock.cooldown", { clock: formatClock(cooldownSeconds) })}
        </div>
      ) : null}

      <Button
        type="submit"
        disabled={busy || locked || !source || password.length === 0}
        className="w-full"
      >
        {busy ? <Loader2 className="animate-spin" /> : <KeyRound />}
        {busy ? t("vault.unlock.submitting") : t("vault.unlock.submit")}
      </Button>

      <div className="flex items-center justify-between border-t border-paper-border pt-3 text-[11px] text-paper-muted dark:border-vault-border dark:text-vault-muted">
        <span className="inline-flex items-center gap-1.5">
          {fsSupported ? (
            <>
              <HardDrive className="size-3.5" /> {t("vault.unlock.footerFs")}
            </>
          ) : (
            <>
              <Upload className="size-3.5" /> {t("vault.unlock.footerUpload")}
            </>
          )}
        </span>
        <span className="mono-tabular">Argon2id</span>
      </div>
    </form>
  );
}
