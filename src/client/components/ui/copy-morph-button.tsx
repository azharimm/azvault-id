import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useI18n } from "@/lib/i18n";
import { useClipboard } from "@/lib/vault/clipboard";
import { cn } from "@/lib/utils";

/**
 * Copy button that morphs from a Copy icon into a Check icon for 1.6s when
 * clicked, optionally showing an inline label (`wide`).
 */
export function CopyMorphButton({
  copyLabel,
  value,
  wideLabel,
  ariaLabel,
  disabled = false,
  className,
}: {
  copyLabel: string;
  value: string;
  wideLabel?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const { copy } = useClipboard();
  const [done, setDone] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = async () => {
    if (disabled) return;
    const ok = await copy(copyLabel, value);
    if (!ok) return;
    setDone(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setDone(false), 1600);
  };

  const resolvedAria =
    ariaLabel ?? t("clipboard.copyLabelAria", { label: copyLabel });

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={disabled}
      aria-label={resolvedAria}
      title={resolvedAria}
      className={cn("av-cp", wideLabel && "wide", done && "done", className)}
    >
      <Copy className="cp-ico c1 size-[15px]" aria-hidden="true" />
      <Check className="cp-ico c2 size-[15px]" aria-hidden="true" />
      {wideLabel ? (
        <>
          <span className="c1">{wideLabel}</span>
          <span className="c2">{t("common.copied")}</span>
        </>
      ) : null}
    </button>
  );
}
