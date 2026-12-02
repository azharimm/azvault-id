import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import { useI18n } from "@/lib/i18n";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const { t } = useI18n();
  const isDark = theme === "dark";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label={isDark ? t("theme.lightLabel") : t("theme.darkLabel")}
      title={isDark ? t("theme.lightTitle") : t("theme.darkTitle")}
    >
      {isDark ? <Sun /> : <Moon />}
    </Button>
  );
}
