import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

export type SegmentedOption<T extends string> = {
  value: T;
  label: ReactNode;
  ariaLabel?: string;
};

/**
 * Sliding-pill segmented control (`role="tablist"`) with ArrowLeft/ArrowRight
 * keyboard navigation and font/resize-aware thumb alignment.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  fullWidth = false,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<SegmentedOption<T>>;
  ariaLabel?: string;
  fullWidth?: boolean;
  className?: string;
}) {
  const groupRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [thumb, setThumb] = useState<{ left: number; width: number }>({
    left: 3,
    width: 0,
  });

  const syncThumb = useCallback(() => {
    const activeBtn = btnRefs.current[value];
    if (!activeBtn || activeBtn.offsetWidth === 0) return;
    setThumb({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
    });
  }, [value]);

  useLayoutEffect(() => {
    syncThumb();
  }, [syncThumb, options]);

  useEffect(() => {
    const el = groupRef.current;
    if (!el) return;
    const onResize = () => syncThumb();
    window.addEventListener("resize", onResize);
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) syncThumb();
    });
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => syncThumb())
        : null;
    observer?.observe(el);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }, [syncThumb]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = options.findIndex((o) => o.value === value);
    if (index < 0) return;
    const nextIndex =
      (index + (event.key === "ArrowRight" ? 1 : options.length - 1)) %
      options.length;
    const nextValue = options[nextIndex].value;
    onChange(nextValue);
    btnRefs.current[nextValue]?.focus();
  };

  return (
    <div
      ref={groupRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={cn("av-seg", fullWidth && "av-full", className)}
    >
      <span
        aria-hidden="true"
        className="av-seg-thumb"
        style={{
          width: thumb.width > 0 ? `${thumb.width}px` : undefined,
          transform: `translateX(${thumb.left}px)`,
        }}
      />
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              btnRefs.current[option.value] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={option.ariaLabel}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
