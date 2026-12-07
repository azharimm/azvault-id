import { LockKeyhole, ShieldCheck, X } from "lucide-react";
import { useEffect, useState } from "react";

import { useI18n } from "@/lib/i18n";
import {
  MAX_QUICK_PIN_DIGITS,
  MIN_QUICK_PIN_DIGITS,
  useVault,
} from "@/lib/vault/provider";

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
    <div
      className="av-modal-wrap"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("quickUnlock.ariaLabel")}
        className="av-modal sm"
      >
        <div className="av-modal-head">
          <span className="av-tt login" aria-hidden="true">
            <LockKeyhole className="size-[17px]" />
          </span>
          <h2>{t("quickUnlock.title")}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="av-icon-btn"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="av-modal-body">
          {quickUnlockActive ? (
            <>
              <div className="flex items-start gap-2.5 rounded-xl border border-[var(--av-primary-line)] bg-[var(--av-primary-soft)] px-3 py-2.5 text-[13px] text-[var(--av-brand-text)]">
                <ShieldCheck
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{t("quickUnlock.activeInfo")}</span>
              </div>
              <button
                type="button"
                className="av-btn av-btn-outline av-btn-block"
                onClick={() => {
                  disableQuickUnlock();
                  onClose();
                }}
              >
                {t("quickUnlock.disableBtn")}
              </button>
            </>
          ) : (
            <>
              <p className="av-hint m-0 text-[13px]">
                {t("quickUnlock.setupInfo", {
                  min: MIN_QUICK_PIN_DIGITS,
                  max: MAX_QUICK_PIN_DIGITS,
                })}
              </p>

              <div className="av-pin-in">
                <div className="av-input mono flex-1">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={MAX_QUICK_PIN_DIGITS}
                    value={pin}
                    onChange={(event) => {
                      setPin(
                        event.target.value
                          .replace(/\D/g, "")
                          .slice(0, MAX_QUICK_PIN_DIGITS),
                      );
                      if (error) setError(null);
                    }}
                    placeholder={t("quickUnlock.pinPlaceholder")}
                    aria-label={t("quickUnlock.newPinAria")}
                    autoFocus
                  />
                </div>
                <div className="av-input mono flex-1">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={MAX_QUICK_PIN_DIGITS}
                    value={confirmPin}
                    onChange={(event) => {
                      setConfirmPin(
                        event.target.value
                          .replace(/\D/g, "")
                          .slice(0, MAX_QUICK_PIN_DIGITS),
                      );
                      if (error) setError(null);
                    }}
                    placeholder={t("quickUnlock.repeatPinPlaceholder")}
                    aria-label={t("quickUnlock.confirmPinAria")}
                  />
                </div>
              </div>

              {error ? (
                <p className="av-err" role="alert">
                  {error}
                </p>
              ) : null}

              <button
                type="button"
                className="av-btn av-btn-primary av-btn-block"
                onClick={() => void handleEnable()}
                disabled={
                  busy ||
                  pin.length < MIN_QUICK_PIN_DIGITS ||
                  confirmPin.length < MIN_QUICK_PIN_DIGITS
                }
              >
                <LockKeyhole className="size-4" aria-hidden="true" />
                <span>{t("quickUnlock.enableBtn")}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
