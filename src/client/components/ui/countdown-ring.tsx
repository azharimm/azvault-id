import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Circular progress ring (`pathLength=100`) used for TOTP countdowns,
 * clipboard auto-clear toasts, and auto-lock indicators.
 */
export function CountdownRing({
  fraction,
  label,
  urgent = false,
  className,
}: {
  fraction: number;
  label: string | number;
  urgent?: boolean;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(1, fraction));
  const offset = 100 - clamped * 100;

  return (
    <div className={cn("av-ring", urgent && "urgent", className)}>
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle className="tr" cx="22" cy="22" r="19" />
        <circle
          className="pr"
          cx="22"
          cy="22"
          r="19"
          pathLength={100}
          style={{ strokeDashoffset: offset }}
        />
      </svg>
      <span>{label}</span>
    </div>
  );
}

/**
 * Monospace TOTP code display (6 or 8 digits) with subtle per-digit flip
 * animation when digits change (disabled automatically under `prefers-reduced-motion`).
 */
export function DigitCode({
  code,
  digits = 6,
  className,
}: {
  code: string;
  digits?: number;
  className?: string;
}) {
  const targetLen = digits === 8 ? 8 : 6;
  const clean = code.replace(/\s+/g, "");
  const padded = clean
    ? clean.padEnd(targetLen, "•").slice(0, targetLen)
    : "•".repeat(targetLen);
  const splitAt = Math.floor(targetLen / 2);

  const prevRef = useRef<string>(padded);
  const [flipGen, setFlipGen] = useState<number[]>(() =>
    Array.from({ length: targetLen }, () => 0),
  );

  useEffect(() => {
    const prev = prevRef.current;
    if (prev === padded && flipGen.length === targetLen) return;
    prevRef.current = padded;
    setFlipGen((current) =>
      Array.from({ length: targetLen }, (_, idx) =>
        prev[idx] !== padded[idx] ? (current[idx] ?? 0) + 1 : (current[idx] ?? 0),
      ),
    );
  }, [padded, targetLen, flipGen.length]);

  return (
    <span className={cn("av-code", className)} aria-live="off">
      {padded.split("").map((digit, index) => (
        <span key={index} className="inline-flex items-center">
          {index === splitAt ? <span className="gap" aria-hidden="true" /> : null}
          <span
            key={`${index}-${flipGen[index] ?? 0}`}
            className={cn("d", (flipGen[index] ?? 0) > 0 && "flip")}
            style={
              (flipGen[index] ?? 0) > 0
                ? { animationDelay: `${index * 35}ms` }
                : undefined
            }
          >
            {digit}
          </span>
        </span>
      ))}
    </span>
  );
}
