import { useCallback, useEffect, useState } from "react";

import { applyTheme, persistTheme, resolveTheme, type Theme } from "@/lib/theme";

function triggerThemeTransition(): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const root = document.documentElement;
  root.classList.add("av-theme-anim");
  window.setTimeout(() => {
    root.classList.remove("av-theme-anim");
  }, 300);
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() => resolveTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    triggerThemeTransition();
    persistTheme(next);
    setThemeState(next);
  }, []);

  const toggle = useCallback(() => {
    triggerThemeTransition();
    setThemeState((current) => {
      const next: Theme = current === "dark" ? "light" : "dark";
      persistTheme(next);
      return next;
    });
  }, []);

  return { theme, setTheme, toggle };
}
