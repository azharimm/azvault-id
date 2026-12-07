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
 * Six-digit monospace code display with subtle per-digit flip animation when
 * digits change (disabled automatically under `prefers-reduced-motion`).
 */
export function DigitCode({
  code,
  className,
}: {
  code: string;
  className?: string;
}) {
  const padded = code.padEnd(6, "0").slice(0, 6);
  const prevRef = useRef<string>(padded);
  const [flipGen, setFlipGen] = useState<number[]>([0, 0, 0, 0, 0, 0]);

  useEffect(() => {
    const prev = prevRef.current;
    if (prev === padded) return;
    prevRef.current = padded;
    setFlipGen((current) =>
      current.map((gen, idx) => (prev[idx] !== padded[idx] ? gen + 1 : gen)),
    );
  }, [padded]);

  return (
    <span className={cn("av-code", className)} aria-live="off">
      {padded.split("").map((digit, index) => (
        <span key={index} className="inline-flex items-center">
          {index === 3 ? <span className="gap" aria-hidden="true" /> : null}
          <span
            key={`${index}-${flipGen[index]}`}
            className={cn("d", flipGen[index] > 0 && "flip")}
            style={
              flipGen[index] > 0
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
