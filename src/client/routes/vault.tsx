import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ChevronRight,
  CircleCheck,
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
  LockOpen,
  Plus,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { BrandWordmark, Logo } from "@/components/brand";
import { LanguageToggle } from "@/components/language-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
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
import { ClipboardProvider } from "@/lib/vault/clipboard";
import { VaultProvider, useVault } from "@/lib/vault/provider";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/vault")({
  component: VaultPage,
});

const STRENGTH_LABEL_KEYS: ReadonlyArray<MessageKey> = [
  "strength.empty",
  "strength.weak",
  "strength.fair",
  "strength.strong",
  "strength.veryStrong",
];

const STRENGTH_COLORS = [
  "var(--av-muted)",
  "var(--av-danger)",
  "var(--av-copper)",
  "var(--color-brand-600)",
  "var(--av-primary)",
] as const;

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

function AuthShellHeader() {
  const { t } = useI18n();
  return (
    <header className="av-uv-head">
      <Link to="/" aria-label={t("brand.homeAria")}>
        <BrandWordmark />
      </Link>
      <div className="flex items-center gap-2">
        <LanguageToggle />
        <ThemeToggle />
      </div>
    </header>
  );
}

function OrbitingLogoTile() {
  return (
    <div className="av-uv-tile">
      <svg className="av-orbit" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="46" />
      </svg>
      <Logo className="av-uv-logo size-14 rounded-[17px] shadow-[var(--av-glow)] transition-transform duration-500" />
      <span className="av-uv-ok" aria-hidden="true">
        <LockOpen className="size-3.5" />
      </span>
    </div>
  );
}

function KdfProgress({ active }: { active: boolean }) {
  const { t } = useI18n();
  const [stage, setStage] = useState<1 | 2>(1);

  useEffect(() => {
    if (!active) {
      setStage(1);
      return;
    }
    const timer = window.setTimeout(() => setStage(2), 320);
    return () => window.clearTimeout(timer);
  }, [active]);

  return (
    <div
      className={cn(
        "av-kdf",
        active && "on",
        active && (stage === 1 ? "s1" : "s2"),
      )}
      aria-live="polite"
      aria-hidden={!active}
    >
      <div className="av-kdf-bar">
        <i />
      </div>
      <div className="av-kdf-steps">
        <span className="k1 mono-tabular">Argon2id</span>
        <ChevronRight className="size-3" />
        <span className="k2 mono-tabular">XChaCha20-Poly1305</span>
        <CircleCheck className="k3 size-3" />
        <span className="ml-auto font-medium text-[var(--av-muted)]">
          {active
            ? stage === 1
              ? t("vault.kdf.deriving")
              : t("vault.kdf.decrypting")
            : ""}
        </span>
      </div>
    </div>
  );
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
  const color = STRENGTH_COLORS[segments];

  return (
    <div>
      <div className="av-meter" data-s={segments}>
        <i />
        <i />
        <i />
        <i />
      </div>
      <div
        className="av-meter-row"
        style={{ "--c": color } as React.CSSProperties}
      >
        <b>{t(STRENGTH_LABEL_KEYS[segments])}</b>
        <span className="mono-tabular">
          {t("strength.entropy", { bits })}
        </span>
      </div>
    </div>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
  shakeKey = 0,
  inputRef,
  bad = false,
  trailing,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
  disabled?: boolean;
  shakeKey?: number;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  bad?: boolean;
  trailing?: ReactNode;
}) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  return (
    <div
      key={shakeKey > 0 ? `shake-${shakeKey}` : "steady"}
      className={cn(
        "av-input",
        bad && "bad",
        shakeKey > 0 && "av-shake",
      )}
    >
      <LockKeyhole className="av-in-ico size-[15px]" aria-hidden="true" />
      <input
        ref={inputRef}
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        disabled={disabled}
      />
      {trailing}
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={
          visible
            ? t("vault.unlock.hidePasswordAria")
            : t("vault.unlock.showPasswordAria")
        }
        className="av-icon-btn -mr-1.5 size-7"
      >
        {visible ? (
          <EyeOff className="size-[15px]" />
        ) : (
          <Eye className="size-[15px]" />
        )}
      </button>
    </div>
  );
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function PinUnlockView() {
  const { t } = useI18n();
  const { fileName, unlockWithPin, lockVault } = useVault();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = async () => {
    if (pin.length < 4 || busy) {
      if (pin.length < 4) {
        setShakeKey((k) => k + 1);
        inputRef.current?.focus();
      }
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ok = await unlockWithPin(pin);
      if (!ok) {
        setError(t("vault.pin.wrong"));
        setPin("");
        setShakeKey((k) => k + 1);
        inputRef.current?.focus();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cn("av-uv", busy && "busy")}>
      <a className="av-skip" href="#main">
        {t("common.skipToContent")}
      </a>
      <div className="av-uv-bg" aria-hidden="true">
        <div className="grid" />
        <div className="glow" />
      </div>

      <AuthShellHeader />

      <main id="main" className="av-uv-main justify-center">
        <OrbitingLogoTile />
        <h1 className="av-uv-title">{t("vault.pin.title")}</h1>
        <p className="av-uv-sub">
          {t("vault.pin.subtitle", {
            file: fileName ?? t("vault.pin.defaultFile"),
          })}
        </p>

        <div className="av-uv-card max-w-[400px]">
          <form
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              void submit();
            }}
            className="av-uv-panel"
          >
            <div className="av-field">
              <label htmlFor="pin-unlock-input" className="av-label">
                {t("vault.pin.label")}
              </label>
              <div
                key={shakeKey > 0 ? `pin-shake-${shakeKey}` : "pin-steady"}
                className={cn(
                  "av-input mono",
                  shakeKey > 0 && "av-shake",
                )}
              >
                <LockKeyhole className="av-in-ico size-[15px]" />
                <input
                  id="pin-unlock-input"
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
                  className="text-center text-lg tracking-[0.5em]"
                />
              </div>
            </div>

            {error ? <ErrorNote>{error}</ErrorNote> : null}

            <button
              type="submit"
              disabled={pin.length < 4 || busy}
              className={cn(
                "av-btn av-btn-primary av-btn-lg av-btn-block av-go",
                busy && "busy",
              )}
            >
              <span className="go-a" aria-hidden={busy}>
                <LockKeyhole className="size-4" />
                <span>{t("vault.pin.unlockBtn")}</span>
              </span>
              <span className="go-b" aria-hidden={!busy}>
                <Loader2 className="size-4 animate-spin" />
                <span>{t("vault.unlock.submitting")}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={lockVault}
              className="av-btn av-btn-ghost av-btn-sm av-btn-block"
            >
              {t("vault.pin.forgetBtn")}
            </button>

            <div className="av-uv-foot center">
              <span>
                <ShieldCheck className="size-3.5" />
                <span>{t("vault.pin.sessionNote")}</span>
              </span>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

function AuthView() {
  const { t, language } = useI18n();
  const { busy } = useVault();
  const [tab, setTab] = useState<"unlock" | "create">("unlock");
  const [dragging, setDragging] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const dragDepthRef = useRef(0);

  const tabsRef = useRef<HTMLDivElement>(null);
  const tabBtnRefs = useRef<Record<"unlock" | "create", HTMLButtonElement | null>>({
    unlock: null,
    create: null,
  });
  const [thumb, setThumb] = useState({ left: 0, width: 0 });

  const syncTabThumb = useCallback(() => {
    const activeBtn = tabBtnRefs.current[tab];
    if (!activeBtn || activeBtn.offsetWidth === 0) return;
    setThumb({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
    });
  }, [tab, language]);

  useLayoutEffect(() => {
    syncTabThumb();
  }, [syncTabThumb]);

  useEffect(() => {
    window.addEventListener("resize", syncTabThumb);
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) syncTabThumb();
    });
    return () => {
      cancelled = true;
      window.removeEventListener("resize", syncTabThumb);
    };
  }, [syncTabThumb]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = tab === "unlock" ? "create" : "unlock";
    setTab(next);
    tabBtnRefs.current[next]?.focus();
  };

  const onDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (tab !== "unlock") return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setDragging(true);
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (tab !== "unlock") return;
    event.preventDefault();
  };

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (tab !== "unlock") return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragging(false);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (tab !== "unlock") return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) setDroppedFile(file);
  };

  return (
    <div
      className={cn("av-uv", busy && "busy")}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <a className="av-skip" href="#main">
        {t("common.skipToContent")}
      </a>
      <div className="av-uv-bg" aria-hidden="true">
        <div className="grid" />
        <div className="glow" />
      </div>

      <AuthShellHeader />

      <main id="main" className="av-uv-main">
        <OrbitingLogoTile />
        <h1 className="av-uv-title">{t("vault.welcomeTitle")}</h1>
        <p className="av-uv-sub">{t("vault.welcomeSubtitle")}</p>

        <div className="av-uv-card">
          <div className="av-uv-tabs">
            <div
              ref={tabsRef}
              role="tablist"
              onKeyDown={handleTabKeyDown}
              className="av-seg av-full"
            >
              <span
                aria-hidden="true"
                className="av-seg-thumb"
                style={{
                  width: thumb.width > 0 ? `${thumb.width}px` : undefined,
                  transform: `translateX(${thumb.left}px)`,
                }}
              />
              <button
                ref={(el) => {
                  tabBtnRefs.current.unlock = el;
                }}
                type="button"
                role="tab"
                aria-selected={tab === "unlock"}
                onClick={() => setTab("unlock")}
              >
                <FolderOpen className="size-[15px]" />
                <span>{t("vault.tabUnlock")}</span>
              </button>
              <button
                ref={(el) => {
                  tabBtnRefs.current.create = el;
                }}
                type="button"
                role="tab"
                aria-selected={tab === "create"}
                onClick={() => setTab("create")}
              >
                <Plus className="size-[15px]" />
                <span>{t("vault.tabCreate")}</span>
              </button>
            </div>
          </div>

          {tab === "unlock" ? (
            <div
              key="panel-unlock"
              className="av-uv-panel enter"
              style={{ "--dx": "-16px" } as React.CSSProperties}
            >
              <UnlockForm
                dragging={dragging}
                droppedFile={droppedFile}
                onDroppedConsumed={() => setDroppedFile(null)}
              />
            </div>
          ) : (
            <div
              key="panel-create"
              className="av-uv-panel enter"
              style={{ "--dx": "16px" } as React.CSSProperties}
            >
              <CreateForm />
            </div>
          )}
        </div>

        <Link className="av-back" to="/">
          {t("vault.backToLanding")}
        </Link>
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
  const confirmMatches = confirm.length > 0 && password === confirm;
  const confirmMismatch =
    confirm.length >= password.length && confirm.length > 0 && !confirmMatches;
  const canSubmit =
    !isWorking &&
    password.length >= MIN_MASTER_PASSWORD_LENGTH &&
    password.trim().length > 0 &&
    confirmMatches &&
    acknowledged;

  return (
    <form onSubmit={handleSubmit} className="grid gap-3.5" noValidate>
      <div className="av-field">
        <label htmlFor="create-name" className="av-label">
          <span>{t("vault.create.fileNameLabel")}</span>
        </label>
        <div className="av-input mono">
          <FileLock2 className="av-in-ico size-[15px]" aria-hidden="true" />
          <input
            id="create-name"
            type="text"
            value={fileName}
            onChange={(event) => setFileName(event.target.value)}
            placeholder={t("vault.create.fileNamePlaceholder")}
          />
          <span className="av-suffix">.vault</span>
        </div>
        <span className="av-hint">{t("vault.create.fileNameHint")}</span>
      </div>

      <div className="av-field">
        <label htmlFor="create-password" className="av-label">
          <span>{t("vault.create.passwordLabel")}</span>
          <small>
            {t("vault.create.minChars", { min: MIN_MASTER_PASSWORD_LENGTH })}
          </small>
        </label>
        <PasswordInput
          id="create-password"
          value={password}
          onChange={setPassword}
          placeholder={t("vault.create.passwordPlaceholder")}
          autoComplete="new-password"
          disabled={isWorking}
        />
        <StrengthMeter password={password} />
      </div>

      <div className="av-field">
        <label htmlFor="create-confirm" className="av-label">
          <span>{t("vault.create.confirmLabel")}</span>
        </label>
        <PasswordInput
          id="create-confirm"
          value={confirm}
          onChange={setConfirm}
          placeholder={t("vault.create.confirmPlaceholder")}
          autoComplete="new-password"
          disabled={isWorking}
          bad={confirmMismatch}
          trailing={
            <span className={cn("av-match", confirmMatches && "ok")}>
              <CircleCheck className="size-[15px]" />
            </span>
          }
        />
      </div>

      <div className="av-warn">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <div>
          <b>{t("vault.create.warningTitle")}</b>
          <p>
            {t("vault.create.warningBodyBefore")}
            <strong>{t("vault.create.warningBold")}</strong>
            {t("vault.create.warningBodyAfter")}
          </p>
        </div>
      </div>

      <label className="av-check">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(event) => setAcknowledged(event.target.checked)}
        />
        <span>{t("vault.create.acknowledge")}</span>
      </label>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <button
        type="submit"
        disabled={!canSubmit}
        className={cn(
          "av-btn av-btn-primary av-btn-lg av-btn-block av-go",
          isWorking && "busy",
        )}
      >
        <span className="go-a" aria-hidden={isWorking}>
          <ShieldCheck className="size-4" />
          <span>{t("vault.create.submit")}</span>
        </span>
        <span className="go-b" aria-hidden={!isWorking}>
          <Loader2 className="size-4 animate-spin" />
          <span>{t("vault.create.submitting")}</span>
        </span>
      </button>

      <KdfProgress active={isWorking} />

      <div className="av-uv-foot center">
        <span className="mono-tabular">{t("vault.create.cryptoFooter")}</span>
      </div>
    </form>
  );
}

function UnlockForm({
  dragging,
  droppedFile,
  onDroppedConsumed,
}: {
  dragging: boolean;
  droppedFile: File | null;
  onDroppedConsumed: () => void;
}) {
  const { t, localize } = useI18n();
  const { unlockVault, busy } = useVault();
  const [source, setSource] = useState<SelectedVault | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [opening, setOpening] = useState(false);
  const cooldownRef = useRef(new AttemptCooldown());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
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

  const loadUploadedFile = useCallback(
    async (file: File) => {
      try {
        const picked = await readUploadedFile(file);
        // Validate format upfront because the picker accepts generic binary/JSON types for Android/Drive compatibility.
        parseVault(picked.bytes);
        setSource(picked);
        setPassword("");
        setError(null);
        setFsFallbackKind(null);
        window.setTimeout(() => passwordInputRef.current?.focus(), 50);
      } catch (caught) {
        setSource(null);
        setPassword("");
        setError(
          caught instanceof VaultFormatError
            ? t("vault.unlock.invalidVault", {
                reason: localize(caught.message),
              })
            : t("vault.unlock.readFailed"),
        );
      }
    },
    [localize, t],
  );

  useEffect(() => {
    if (!droppedFile) return;
    void loadUploadedFile(droppedFile);
    onDroppedConsumed();
  }, [droppedFile, loadUploadedFile, onDroppedConsumed]);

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
        window.setTimeout(() => passwordInputRef.current?.focus(), 50);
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
      window.setTimeout(() => passwordInputRef.current?.focus(), 50);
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
    await loadUploadedFile(file);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!source) {
      setError(t("vault.unlock.selectFirst"));
      return;
    }
    if (password.length === 0) {
      setShakeKey((k) => k + 1);
      passwordInputRef.current?.focus();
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
      setShakeKey((k) => k + 1);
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
    <form onSubmit={handleSubmit} className="relative grid gap-3.5" noValidate>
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
        <div className="av-picked">
          <span className="av-tt login">
            <FileLock2 className="size-[17px]" />
          </span>
          <span className="min-w-0 flex-1 grid justify-items-start gap-1">
            <b className="mono-tabular max-w-full truncate text-[13.5px]">
              {source.name}
            </b>
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="av-chip">
                {source.mode === "fs"
                  ? t("vault.unlock.modeFs")
                  : t("vault.unlock.modeUpload")}
              </span>
              <span className="mono-tabular text-[11px] text-[var(--av-muted)]">
                {(source.bytes.length / 1024).toFixed(1)} KB
              </span>
            </span>
          </span>
          {fsSupported ? (
            <button
              type="button"
              onClick={pickFile}
              className="av-btn av-btn-ghost av-btn-sm shrink-0"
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
              className="av-btn av-btn-ghost av-btn-sm shrink-0 cursor-pointer"
            >
              {t("vault.unlock.changeFile")}
            </label>
          )}
        </div>
      ) : fsSupported ? (
        <div className="grid gap-2.5">
          {rememberedName ? (
            <div className="av-reopen">
              <button
                type="button"
                onClick={reopenLast}
                disabled={opening || reopening}
                className="av-ro-main"
              >
                <span className="av-ro-ic">
                  {reopening ? (
                    <Loader2 className="size-[15px] animate-spin" />
                  ) : (
                    <History className="size-[15px]" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[13px] text-[var(--av-brand-text)]">
                    {t("vault.unlock.reopenLast", { name: rememberedName })}
                  </b>
                  <small className="block truncate text-[11.5px] text-[var(--av-muted)]">
                    {t("vault.unlock.reopenHint")}
                  </small>
                </span>
              </button>
              <button
                type="button"
                onClick={clearRemembered}
                aria-label={t("vault.unlock.forgetLastAria")}
                title={t("vault.unlock.forgetLastAria")}
                className="av-icon-btn shrink-0"
              >
                <X className="size-[15px]" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={pickFile}
            disabled={opening || reopening}
            className={cn("av-drop w-full", dragging && "drag")}
          >
            <span className="av-drop-ic" aria-hidden="true">
              {opening ? (
                <Loader2 className="size-[22px] animate-spin" />
              ) : (
                <>
                  <FolderOpen className="d1 size-[22px]" />
                  <Upload className="d2 size-[22px]" />
                </>
              )}
            </span>
            <span className="av-drop-t">
              <b className="d1" aria-hidden={dragging}>
                {opening
                  ? t("vault.unlock.waitingFile")
                  : t("vault.unlock.pickFile")}
              </b>
              <b className="d2" aria-hidden={!dragging}>
                {t("vault.unlock.dropHere")}
              </b>
              <small>{t("vault.unlock.dropOr")}</small>
            </span>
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
          className={cn("av-drop w-full", dragging && "drag")}
        >
          <span className="av-drop-ic" aria-hidden="true">
            <FolderOpen className="d1 size-[22px]" />
            <Upload className="d2 size-[22px]" />
          </span>
          <span className="av-drop-t">
            <b className="d1" aria-hidden={dragging}>
              {t("vault.unlock.pickFile")}
            </b>
            <b className="d2" aria-hidden={!dragging}>
              {t("vault.unlock.dropHere")}
            </b>
            <small>{t("vault.unlock.dropOr")}</small>
          </span>
        </label>
      )}

      {fsFallbackNote ? (
        <p className="rounded-xl border border-brass-500/30 bg-brass-50 px-3 py-2 text-[11px] leading-relaxed text-brass-700 dark:bg-brass-700/15 dark:text-brass-400">
          {fsFallbackNote}
        </p>
      ) : null}

      <div className="av-field">
        <label htmlFor="unlock-password" className="av-label">
          <span>{t("vault.unlock.passwordLabel")}</span>
        </label>
        <PasswordInput
          id="unlock-password"
          inputRef={passwordInputRef}
          value={password}
          onChange={setPassword}
          placeholder={t("vault.unlock.passwordPlaceholder")}
          autoComplete="current-password"
          disabled={locked}
          shakeKey={shakeKey}
        />
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      {locked ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-brass-500/30 bg-brass-50 px-3 py-2.5 text-xs font-medium text-brass-700 dark:bg-brass-700/15 dark:text-brass-400">
          <Clock className="size-3.5" />
          <span>
            {t("vault.unlock.cooldown", { clock: formatClock(cooldownSeconds) })}
          </span>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={busy || locked}
        className={cn(
          "av-btn av-btn-primary av-btn-lg av-btn-block av-go",
          busy && "busy",
        )}
      >
        <span className="go-a" aria-hidden={busy}>
          <KeyRound className="size-4" />
          <span>{t("vault.unlock.submit")}</span>
        </span>
        <span className="go-b" aria-hidden={!busy}>
          <Loader2 className="size-4 animate-spin" />
          <span>{t("vault.unlock.submitting")}</span>
        </span>
      </button>

      <KdfProgress active={busy} />

      <div className="av-uv-foot">
        <span>
          {fsSupported ? (
            <>
              <HardDrive className="size-3" />
              <span>{t("vault.unlock.footerFs")}</span>
            </>
          ) : (
            <>
              <Upload className="size-3" />
              <span>{t("vault.unlock.footerUpload")}</span>
            </>
          )}
        </span>
        <span className="mono-tabular">Argon2id</span>
      </div>
    </form>
  );
}
