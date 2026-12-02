import { Logo } from "@/components/brand";
import { GithubMark } from "@/components/icons/github-mark";
import { useI18n } from "@/lib/i18n";

export const REPO_URL = "https://github.com/azharimm/azvault-id";

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="border-t border-paper-border dark:border-vault-border">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-paper-muted sm:flex-row dark:text-vault-muted">
        <div className="flex items-center gap-2.5">
          <Logo className="size-7 rounded-lg" />
          <span>
            <span className="font-semibold text-paper-ink dark:text-vault-ink">
              AzVault
            </span>{" "}
            &middot; {t("footer.license")}
          </span>
        </div>
        <div className="flex items-center gap-5">
          <a
            className="transition-colors hover:text-paper-ink dark:hover:text-vault-ink"
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
          >
            <span className="inline-flex items-center gap-1.5">
              <GithubMark className="size-4" />
              {t("footer.openSource")}
            </span>
          </a>
          <span className="mono-tabular text-xs">{t("footer.tagline")}</span>
        </div>
      </div>
    </footer>
  );
}
