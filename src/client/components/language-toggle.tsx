import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import { useI18n, type Language } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const OPTIONS: ReadonlyArray<{ code: Language; label: string }> = [
  { code: "id", label: "ID" },
  { code: "en", label: "EN" },
];

export function LanguageToggle({ className }: { className?: string }) {
  const { language, setLanguage, t } = useI18n();
  const groupRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<Language, HTMLButtonElement | null>>({
    id: null,
    en: null,
  });
  const [thumb, setThumb] = useState<{ left: number; width: number }>({
    left: 2,
    width: 0,
  });

  const syncThumb = useCallback(() => {
    const activeBtn = btnRefs.current[language];
    if (!activeBtn || activeBtn.offsetWidth === 0) return;
    setThumb({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
    });
  }, [language]);

  useLayoutEffect(() => {
    syncThumb();
  }, [syncThumb]);

  useEffect(() => {
    const el = groupRef.current;
    if (!el) return;
    const onResize = () => syncThumb();
    window.addEventListener("resize", onResize);
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) syncThumb();
    });
    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
    };
  }, [syncThumb]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = OPTIONS.findIndex((o) => o.code === language);
    const nextIndex =
      (index + (event.key === "ArrowRight" ? 1 : OPTIONS.length - 1)) %
      OPTIONS.length;
    const nextCode = OPTIONS[nextIndex].code;
    setLanguage(nextCode);
    btnRefs.current[nextCode]?.focus();
  };

  return (
    <div
      ref={groupRef}
      role="tablist"
      aria-label={t("language.label")}
      onKeyDown={handleKeyDown}
      className={cn("av-seg av-lang", className)}
    >
      <span
        aria-hidden="true"
        className="av-seg-thumb"
        style={{
          width: thumb.width > 0 ? `${thumb.width}px` : undefined,
          transform: `translateX(${thumb.left}px)`,
        }}
      />
      {OPTIONS.map(({ code, label }) => {
        const active = language === code;
        return (
          <button
            key={code}
            ref={(el) => {
              btnRefs.current[code] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={
              code === "id" ? t("language.switchToId") : t("language.switchToEn")
            }
            onClick={() => setLanguage(code)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
