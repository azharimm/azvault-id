import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

const SCRAMBLE_CHARS =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Briefly scrambles a revealed string before settling on `value`, returning
 * `null` once the animation finishes (or immediately if reduced motion is on).
 */
export function useScrambleDisplay(
  value: string,
  active: boolean,
  triggerKey: number | string,
  durationMs = 440,
): string | null {
  const [frameText, setFrameText] = useState<string | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (!active || !value || prefersReducedMotion()) {
      setFrameText(null);
      return;
    }

    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const settledCount = Math.floor(progress * value.length);
      let next = value.slice(0, settledCount);
      for (let i = settledCount; i < value.length; i += 1) {
        next +=
          value[i] === " "
            ? " "
            : SCRAMBLE_CHARS[(Math.random() * SCRAMBLE_CHARS.length) | 0];
      }
      if (progress < 1) {
        setFrameText(next);
        rafRef.current = requestAnimationFrame(step);
      } else {
        setFrameText(null);
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [active, value, triggerKey, durationMs]);

  return frameText;
}

/**
 * Renders a secret with a mask when hidden, and a syntax-coloured reveal:
 * digits ink-blue, symbols copper, letters neutral. Optionally scrambles on reveal.
 */
export function SecretText({
  value,
  revealed,
  mask,
  scrambleTrigger = 0,
  scrambleDurationMs = 440,
  className,
  multiline = false,
}: {
  value: string;
  revealed: boolean;
  mask?: string;
  scrambleTrigger?: number | string;
  scrambleDurationMs?: number;
  className?: string;
  multiline?: boolean;
}) {
  const scrambled = useScrambleDisplay(
    value,
    revealed && scrambleTrigger !== 0,
    scrambleTrigger,
    scrambleDurationMs,
  );

  if (!revealed) {
    const resolvedMask =
      mask ?? "•".repeat(Math.min(14, Math.max(8, value.length)));
    return (
      <span className={cn("mono-tabular tracking-wider", className)}>
        {resolvedMask}
      </span>
    );
  }

  if (scrambled !== null) {
    return (
      <span
        className={cn(
          "mono-tabular break-all",
          multiline && "whitespace-pre-wrap",
          className,
        )}
      >
        {scrambled}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "mono-tabular break-all",
        multiline && "whitespace-pre-wrap",
        className,
      )}
    >
      {Array.from(value).map((ch, index) => {
        let tone = "";
        if (/[0-9]/.test(ch)) tone = "text-[var(--av-code-key)]";
        else if (/[^A-Za-z0-9]/.test(ch)) {
          tone = "text-[var(--av-copper-text)]";
        }
        return (
          <span key={index} className={tone}>
            {ch}
          </span>
        );
      })}
    </span>
  );
}
