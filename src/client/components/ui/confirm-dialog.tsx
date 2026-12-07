import { AlertTriangle, Lock } from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * In-app replacement for `window.confirm`: a themed, accessible confirmation
 * dialog. Escape and clicking the backdrop behave like Cancel.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = false,
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const resolvedConfirm = confirmLabel ?? t("common.confirm");
  const resolvedCancel = cancelLabel ?? t("common.cancel");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="av-modal-wrap"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="av-modal sm"
      >
        <div className="av-modal-body av-confirm">
          <span
            className={cn("av-tt", destructive ? "api_secret" : "login")}
            aria-hidden="true"
          >
            {destructive ? (
              <Lock className="size-5" />
            ) : (
              <AlertTriangle className="size-5" />
            )}
          </span>
          <b>{title}</b>
          <p>{description}</p>
        </div>

        <div className="av-modal-foot">
          <button
            type="button"
            className="av-btn av-btn-ghost av-btn-sm"
            onClick={onClose}
            disabled={busy}
          >
            {resolvedCancel}
          </button>
          <button
            type="button"
            className={cn(
              "av-btn av-btn-sm",
              destructive ? "av-btn-danger" : "av-btn-primary",
            )}
            onClick={onConfirm}
            disabled={busy}
          >
            {resolvedConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}
