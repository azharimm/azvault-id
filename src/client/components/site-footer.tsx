import { Logo } from "@/components/brand";
import { GithubMark } from "@/components/icons/github-mark";
import { useI18n } from "@/lib/i18n";

export const REPO_URL = "https://github.com/azharimm/azvault-id";

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="av-foot">
      <div className="av-wrap av-foot-in">
        <div className="av-foot-l">
          <Logo className="size-7 rounded-[8px]" />
          <span>
            <b>AzVault</b> &middot; {t("footer.license")}
          </span>
        </div>
        <div className="av-foot-r">
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            <GithubMark className="size-[15px]" />
            <span>{t("footer.openSource")}</span>
          </a>
          <span className="mono-tabular text-xs">{t("footer.tagline")}</span>
        </div>
      </div>
    </footer>
  );
}
