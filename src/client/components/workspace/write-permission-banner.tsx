import { Download, Loader2, ShieldAlert, X } from "lucide-react";
import { useState } from "react";

import { useI18n } from "@/lib/i18n";
import { useVault } from "@/lib/vault/provider";

/**
 * Shown when the browser denied write access to the open `.vault` handle.
 * The vault is still readable, so we never lose edits: the user can re-ask
 * (a user gesture is required) or download a fresh copy of the vault.
 */
export function WritePermissionBanner() {
  const { t } = useI18n();
  const { writePermission, fileName, requestWriteAccess, downloadCurrentVault } =
    useVault();
  const [dismissed, setDismissed] = useState(false);
  const [asking, setAsking] = useState(false);
  const [deniedAgain, setDeniedAgain] = useState(false);

  if (writePermission !== "denied" || dismissed) return null;

  const askAgain = async () => {
    setAsking(true);
    setDeniedAgain(false);
    try {
      const granted = await requestWriteAccess();
      if (!granted) {
        setDeniedAgain(true);
      }
    } finally {
      setAsking(false);
    }
  };

  return (
    <div role="alert" className="av-banner">
      <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
      <p className="m-0 min-w-0 flex-1 leading-snug">
        <span className="font-semibold">{t("writeBanner.title")}</span>{" "}
        {t("writeBanner.body")}
        <span className="mono-tabular font-semibold">
          {fileName ?? t("writeBanner.defaultFile")}
        </span>
        .{deniedAgain ? <span> {t("writeBanner.stillDenied")}</span> : null}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void askAgain()}
          disabled={asking}
          className="av-btn av-btn-outline av-btn-sm"
        >
          {asking ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : null}
          <span>{t("writeBanner.askAgainBtn")}</span>
        </button>
        <button
          type="button"
          onClick={() => void downloadCurrentVault()}
          className="av-btn av-btn-outline av-btn-sm"
        >
          <Download className="size-3.5" aria-hidden="true" />
          <span>{t("writeBanner.downloadBtn")}</span>
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t("writeBanner.dismissAria")}
          className="av-icon-btn"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
