import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, Copy, Timer, X } from "lucide-react";

import { useI18n } from "@/lib/i18n";

/**
 * Clipboard with an auto-clear countdown. Every copy raises a toast with a
 * progress bar so the user can clear the clipboard immediately.
 */

const CLIPBOARD_SECONDS_KEY = "azvault-clipboard-seconds";
export const DEFAULT_CLIPBOARD_SECONDS = 30;
export const MIN_CLIPBOARD_SECONDS = 15;
export const MAX_CLIPBOARD_SECONDS = 60;

type ToastState = {
  label: string;
  expiresAt: number;
  totalMs: number;
};

type ClipboardContextValue = {
  copy: (label: string, value: string) => Promise<boolean>;
  clearNow: () => void;
  seconds: number;
  setSeconds: (seconds: number) => void;
  remainingSeconds: number;
  activeLabel: string | null;
  justCopied: string | null;
};

const ClipboardContext = createContext<ClipboardContextValue | null>(null);

function clampSeconds(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CLIPBOARD_SECONDS;
  return Math.min(MAX_CLIPBOARD_SECONDS, Math.max(MIN_CLIPBOARD_SECONDS, Math.round(value)));
}

function loadSeconds(): number {
  try {
    const raw = localStorage.getItem(CLIPBOARD_SECONDS_KEY);
    if (!raw) return DEFAULT_CLIPBOARD_SECONDS;
    return clampSeconds(Number(raw));
  } catch {
    return DEFAULT_CLIPBOARD_SECONDS;
  }
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to execCommand */
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function ClipboardProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [seconds, setSecondsState] = useState<number>(() => loadSeconds());
  const [toast, setToast] = useState<ToastState | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [justCopied, setJustCopied] = useState<string | null>(null);

  const toastRef = useRef<ToastState | null>(null);
  const copiedTimer = useRef<number | null>(null);
  const secondsRef = useRef(seconds);

  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  useEffect(() => {
    secondsRef.current = seconds;
    try {
      localStorage.setItem(CLIPBOARD_SECONDS_KEY, String(seconds));
    } catch {
      /* best-effort */
    }
  }, [seconds]);

  const dismiss = useCallback(() => {
    setToast(null);
    setRemainingMs(0);
  }, []);

  const clearNow = useCallback(() => {
    void writeClipboard("");
    dismiss();
  }, [dismiss]);

  const copy = useCallback(async (label: string, value: string) => {
    const ok = await writeClipboard(value);
    if (!ok) return false;

    const totalMs = secondsRef.current * 1000;
    const next: ToastState = {
      label,
      expiresAt: Date.now() + totalMs,
      totalMs,
    };
    toastRef.current = next;
    setToast(next);
    setRemainingMs(totalMs);
    setJustCopied(label);
    if (copiedTimer.current) window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setJustCopied(null), 1400);
    return true;
  }, []);

  // Countdown + auto-clear.
  useEffect(() => {
    if (!toast) {
      setRemainingMs(0);
      return;
    }
    const tick = () => {
      const remaining = Math.max(0, toast.expiresAt - Date.now());
      setRemainingMs(remaining);
      if (remaining <= 0) {
        void writeClipboard("");
        setToast(null);
      }
    };
    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [toast]);

  const setSeconds = useCallback((value: number) => {
    setSecondsState(clampSeconds(value));
  }, []);

  const remainingSeconds = Math.ceil(remainingMs / 1000);

  const value = useMemo<ClipboardContextValue>(
    () => ({
      copy,
      clearNow,
      seconds,
      setSeconds,
      remainingSeconds,
      activeLabel: toast?.label ?? null,
      justCopied,
    }),
    [copy, clearNow, seconds, setSeconds, remainingSeconds, toast?.label, justCopied],
  );

  return (
    <ClipboardContext.Provider value={value}>
      {children}
      {toast ? (
        <div className="fixed bottom-20 right-4 z-[70] w-[calc(100%-2rem)] max-w-sm lg:bottom-4">
          <div
            role="status"
            className="overflow-hidden rounded-xl border border-paper-border bg-paper-card shadow-lg dark:border-vault-border dark:bg-vault-card"
          >
            <div className="flex items-start gap-2.5 px-3.5 py-3">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-500">
                <Check className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">
                  {t("clipboard.copiedToast", { label: toast.label })}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-paper-muted dark:text-vault-muted">
                  <Timer className="size-3" />
                  {t("clipboard.clearingIn", { seconds: remainingSeconds })}
                </p>
              </div>
              <button
                type="button"
                onClick={clearNow}
                className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-50 dark:text-brand-500 dark:hover:bg-brand-900/30"
              >
                {t("clipboard.clearNow")}
              </button>
              <button
                type="button"
                onClick={dismiss}
                aria-label={t("clipboard.dismissAria")}
                className="shrink-0 rounded-md p-1 text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <div className="h-1 w-full bg-paper-rail dark:bg-vault-rail">
              <div
                className="h-full bg-brand-600 transition-[width] duration-200 ease-linear dark:bg-brand-500"
                style={{
                  width: `${toast.totalMs > 0 ? (remainingMs / toast.totalMs) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </ClipboardContext.Provider>
  );
}

export function useClipboard(): ClipboardContextValue {
  const context = useContext(ClipboardContext);
  if (!context) {
    throw new Error("useClipboard harus dipakai di dalam <ClipboardProvider>.");
  }
  return context;
}

/** Small inline copy affordance that reflects the last copied field. */
export function CopyButton({
  label,
  value,
  className,
  compact = false,
}: {
  label: string;
  value: string;
  className?: string;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const { copy, justCopied } = useClipboard();
  const copied = justCopied === label;
  const Icon = copied ? Check : Copy;
  const copyAria = t("clipboard.copyLabelAria", { label: label.toLowerCase() });
  return (
    <button
      type="button"
      onClick={() => void copy(label, value)}
      title={copyAria}
      aria-label={copyAria}
      className={
        className ??
        `inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-paper-muted transition-colors hover:bg-paper-rail hover:text-paper-ink dark:text-vault-muted dark:hover:bg-vault-rail dark:hover:text-vault-ink ${
          compact ? "" : "border border-paper-border dark:border-vault-border"
        }`
      }
    >
      <Icon className="size-3.5" />
      {compact ? null : copied ? t("common.copied") : t("common.copy")}
    </button>
  );
}