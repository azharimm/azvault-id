import { Moon, Sun } from "lucide-react";

import { useTheme } from "@/hooks/use-theme";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const { t } = useI18n();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? t("theme.lightLabel") : t("theme.darkLabel")}
      title={isDark ? t("theme.lightTitle") : t("theme.darkTitle")}
      className={cn("av-icon-btn av-theme-btn", className)}
    >
      <Sun className="av-t-ico av-t-sun size-[18px]" aria-hidden="true" />
      <Moon className="av-t-ico av-t-moon size-[18px]" aria-hidden="true" />
    </button>
  );
}
