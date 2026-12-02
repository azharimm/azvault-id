import { Download, Loader2, ShieldAlert, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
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
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-brass-500/30 bg-brass-50 px-3 py-2 text-xs text-brass-700 sm:px-4 dark:border-brass-500/30 dark:bg-brass-700/15 dark:text-brass-400"
    >
      <ShieldAlert className="size-4 shrink-0" />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">{t("writeBanner.title")}</span>{" "}
        {t("writeBanner.body")}
        <span className="mono-tabular font-medium">
          {fileName ?? t("writeBanner.defaultFile")}
        </span>
        .{deniedAgain ? <span> {t("writeBanner.stillDenied")}</span> : null}
      </p>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => void askAgain()}
          disabled={asking}
        >
          {asking ? <Loader2 className="animate-spin" /> : null}
          {t("writeBanner.askAgainBtn")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void downloadCurrentVault()}
        >
          <Download />
          {t("writeBanner.downloadBtn")}
        </Button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t("writeBanner.dismissAria")}
          className="rounded-lg p-1.5 transition-colors hover:bg-brass-500/10"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
