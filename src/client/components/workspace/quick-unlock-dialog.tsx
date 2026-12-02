import { LockKeyhole, ShieldCheck, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import {
  MAX_QUICK_PIN_DIGITS,
  MIN_QUICK_PIN_DIGITS,
  useVault,
} from "@/lib/vault/provider";

const INPUT_CLASS =
  "w-full rounded-lg border border-paper-border bg-paper-card px-2.5 py-2 text-center font-mono text-lg tracking-[0.4em] focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600/25 dark:border-vault-border dark:bg-vault-bg dark:focus:border-brand-500";

export function QuickUnlockDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t, localize } = useI18n();
  const { quickUnlockActive, enableQuickUnlock, disableQuickUnlock } =
    useVault();
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setPin("");
      setConfirmPin("");
      setError(null);
    }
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

  const handleEnable = async () => {
    setError(null);
    if (pin !== confirmPin) {
      setError(t("quickUnlock.mismatch"));
      return;
    }
    setBusy(true);
    try {
      await enableQuickUnlock(pin);
      setPin("");
      setConfirmPin("");
      onClose();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? localize(caught.message)
          : t("quickUnlock.enableFailed"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[64] flex items-center justify-center p-3 sm:p-6">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("quickUnlock.ariaLabel")}
        className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-paper-border bg-paper-card shadow-2xl dark:border-vault-border dark:bg-vault-card"
      >
        <div className="flex items-center justify-between gap-2 border-b border-paper-border px-4 py-3 dark:border-vault-border">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <LockKeyhole className="size-4 text-brand-700 dark:text-brand-500" />
            {t("quickUnlock.title")}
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

        <div className="space-y-3 px-4 py-4">
          {quickUnlockActive ? (
            <>
              <div className="flex items-start gap-2 rounded-lg border border-brand-500/30 bg-brand-50 px-2.5 py-2 text-xs text-brand-800 dark:bg-brand-900/25 dark:text-brand-400">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                <span>{t("quickUnlock.activeInfo")}</span>
              </div>
              <Button
                variant="destructive"
                size="sm"
                className="w-full"
                onClick={() => {
                  disableQuickUnlock();
                  onClose();
                }}
              >
                {t("quickUnlock.disableBtn")}
              </Button>
            </>
          ) : (
            <>
              <p className="text-[11px] text-paper-muted dark:text-vault-muted">
                {t("quickUnlock.setupInfo", {
                  min: MIN_QUICK_PIN_DIGITS,
                  max: MAX_QUICK_PIN_DIGITS,
                })}
              </p>
              <input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(event) =>
                  setPin(
                    event.target.value
                      .replace(/\D/g, "")
                      .slice(0, MAX_QUICK_PIN_DIGITS),
                  )
                }
                placeholder={t("quickUnlock.pinPlaceholder")}
                aria-label={t("quickUnlock.newPinAria")}
                autoFocus
                className={INPUT_CLASS}
              />
              <input
                type="password"
                inputMode="numeric"
                value={confirmPin}
                onChange={(event) =>
                  setConfirmPin(
                    event.target.value
                      .replace(/\D/g, "")
                      .slice(0, MAX_QUICK_PIN_DIGITS),
                  )
                }
                placeholder={t("quickUnlock.repeatPinPlaceholder")}
                aria-label={t("quickUnlock.confirmPinAria")}
                className={INPUT_CLASS}
              />
              {error ? (
                <p className="rounded-lg border border-red-500/30 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700 dark:bg-red-950/30 dark:text-red-300">
                  {error}
                </p>
              ) : null}
              <Button
                size="sm"
                className="w-full"
                onClick={() => void handleEnable()}
                disabled={
                  busy ||
                  pin.length < MIN_QUICK_PIN_DIGITS ||
                  confirmPin.length < MIN_QUICK_PIN_DIGITS
                }
              >
                <LockKeyhole />
                {t("quickUnlock.enableBtn")}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
