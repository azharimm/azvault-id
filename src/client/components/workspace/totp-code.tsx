import { ShieldQuestion } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { CopyMorphButton } from "@/components/ui/copy-morph-button";
import { CountdownRing, DigitCode } from "@/components/ui/countdown-ring";
import { useI18n } from "@/lib/i18n";
import {
  generateTotp,
  totpConfigFromInput,
  totpCounter,
  totpSecondsRemaining,
  type TotpConfig,
} from "@/lib/security/totp";
import { cn } from "@/lib/utils";

/**
 * Live TOTP code with an SVG countdown ring (copper at <= 5s), per-digit flip
 * animation, and copy-to-check morph button.
 */
export function TotpCodeView({
  secret,
  secretRevealed = false,
  onToggleSecret,
  staggerIndex,
}: {
  secret: string;
  secretRevealed?: boolean;
  onToggleSecret?: () => void;
  staggerIndex?: number;
}) {
  const { t } = useI18n();
  const config = useMemo<TotpConfig | null>(() => {
    try {
      return totpConfigFromInput(secret);
    } catch {
      return null;
    }
  }, [secret]);

  const [now, setNow] = useState<number>(() => Date.now());
  const [code, setCode] = useState<string>("");

  const period = config?.period ?? 30;
  const counter = config ? totpCounter(now, period) : 0;

  useEffect(() => {
    if (!config) return;
    let active = true;
    generateTotp(config, Date.now())
      .then((result) => {
        if (active) setCode(result.code);
      })
      .catch(() => {
        if (active) setCode("");
      });
    return () => {
      active = false;
    };
  }, [config, counter]);

  useEffect(() => {
    if (!config) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [config]);

  if (!config) {
    return (
      <div
        className="av-fld border-[var(--av-danger)]/35 bg-[var(--av-danger-soft)] text-xs text-[var(--av-danger)]"
        style={
          staggerIndex !== undefined
            ? ({ "--i": staggerIndex } as React.CSSProperties)
            : undefined
        }
      >
        <ShieldQuestion className="size-4 shrink-0" aria-hidden="true" />
        <span>{t("totp.invalidSecret")}</span>
      </div>
    );
  }

  const remaining = totpSecondsRemaining(now, period);
  const fraction = Math.max(0, Math.min(1, remaining / period));
  const urgent = remaining <= 5;
  const codeLabel = t("totp.codeLabel");

  return (
    <div
      className={cn("av-totp", urgent && "urgent")}
      style={
        staggerIndex !== undefined
          ? ({ "--i": staggerIndex } as React.CSSProperties)
          : undefined
      }
    >
      <div className="av-totp-h">
        <span>{t("itemDetail.totp")}</span>
        {onToggleSecret ? (
          <button
            type="button"
            onClick={onToggleSecret}
            className="av-linkbtn"
          >
            {secretRevealed
              ? t("itemDetail.hideSecret")
              : t("itemDetail.viewSecret")}
          </button>
        ) : null}
      </div>

      <div className="av-totp-r">
        <CountdownRing fraction={fraction} label={remaining} urgent={urgent} />
        <div className="min-w-0 flex-1">
          <DigitCode code={code} digits={config.digits} />
          <div className="av-totp-m">
            {t("totp.meta", {
              alg: config.algorithm,
              digits: config.digits,
              period,
            })}
            {config.issuer ? ` · ${config.issuer}` : ""}
            {config.account ? ` (${config.account})` : ""}
          </div>
        </div>
        <CopyMorphButton
          copyLabel={codeLabel}
          value={code}
          ariaLabel={t("totp.copyAria")}
          disabled={!code}
        />
      </div>

      {secretRevealed ? (
        <div className="av-totp-sec">
          {t("itemDetail.secretPrefix", { secret })}
        </div>
      ) : null}
    </div>
  );
}
