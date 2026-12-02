import { Check, Copy, ShieldQuestion } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useI18n } from "@/lib/i18n";
import {
  formatTotpCode,
  generateTotp,
  totpConfigFromInput,
  totpCounter,
  totpSecondsRemaining,
  type TotpConfig,
} from "@/lib/security/totp";
import { useClipboard } from "@/lib/vault/clipboard";
import { cn } from "@/lib/utils";

const RADIUS = 15;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Live TOTP code with an SVG countdown ring (amber at <= 5s). */
export function TotpCodeView({ secret }: { secret: string }) {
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
  const { copy, justCopied } = useClipboard();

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
      <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-50 px-2.5 py-2 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">
        <ShieldQuestion className="size-4 shrink-0" />
        {t("totp.invalidSecret")}
      </div>
    );
  }

  const remaining = totpSecondsRemaining(now, period);
  const elapsedFraction = ((now / 1000) % period) / period;
  const urgent = remaining <= 5;
  const codeLabel = t("totp.codeLabel");
  const copied = justCopied === codeLabel;

  return (
    <div className="flex items-center gap-3 rounded-xl border border-paper-border bg-paper-bg/60 px-3 py-2.5 dark:border-vault-border dark:bg-vault-bg/50">
      <div className="relative size-10 shrink-0">
        <svg viewBox="0 0 36 36" className="size-10 -rotate-90">
          <circle
            cx="18"
            cy="18"
            r={RADIUS}
            fill="none"
            strokeWidth="3"
            className="stroke-paper-border dark:stroke-vault-border"
          />
          <circle
            cx="18"
            cy="18"
            r={RADIUS}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={elapsedFraction * CIRCUMFERENCE}
            className={cn(
              "transition-[stroke-dashoffset] duration-200 ease-linear",
              urgent
                ? "stroke-brass-500"
                : "stroke-brand-600 dark:stroke-brand-500",
            )}
          />
        </svg>
        <span
          className={cn(
            "mono-tabular absolute inset-0 flex items-center justify-center text-[10px] font-bold",
            urgent
              ? "text-brass-700 dark:text-brass-400"
              : "text-paper-muted dark:text-vault-muted",
          )}
        >
          {remaining}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="mono-tabular text-lg font-bold tracking-[0.15em]">
          {code ? formatTotpCode(code) : "··· ···"}
        </p>
        <p className="text-[10px] text-paper-muted dark:text-vault-muted">
          {t("totp.meta", {
            alg: config.algorithm,
            digits: config.digits,
            period,
          })}
          {config.issuer ? ` · ${config.issuer}` : ""}
          {config.account ? ` (${config.account})` : ""}
        </p>
      </div>

      <button
        type="button"
        onClick={() => void copy(codeLabel, code)}
        disabled={!code}
        aria-label={t("totp.copyAria")}
        className="inline-flex items-center gap-1 rounded-md border border-paper-border px-2 py-1 text-[11px] font-medium text-paper-muted transition-colors hover:border-brand-600/40 hover:text-paper-ink disabled:opacity-50 dark:border-vault-border dark:text-vault-muted dark:hover:text-vault-ink"
      >
        {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
        {copied ? t("common.copied") : t("common.copy")}
      </button>
    </div>
  );
}
