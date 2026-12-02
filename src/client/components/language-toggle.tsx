import { useI18n, type Language } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const OPTIONS: ReadonlyArray<{ code: Language; label: string }> = [
  { code: "id", label: "ID" },
  { code: "en", label: "EN" },
];

export function LanguageToggle({ className }: { className?: string }) {
  const { language, setLanguage, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t("language.label")}
      className={cn(
        "inline-flex items-center rounded-lg border border-paper-border bg-paper-card p-0.5 text-[11px] font-semibold dark:border-vault-border dark:bg-vault-card",
        className,
      )}
    >
      {OPTIONS.map(({ code, label }) => {
        const active = language === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLanguage(code)}
            aria-pressed={active}
            aria-label={
              code === "id" ? t("language.switchToId") : t("language.switchToEn")
            }
            className={cn(
              "rounded-md px-2 py-1 transition-colors",
              active
                ? "bg-brand-700 text-brand-50 dark:bg-brand-600"
                : "text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink",
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
