import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  Fingerprint,
  HardDrive,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Timer,
  Upload,
} from "lucide-react";

import { BrandWordmark, Logo } from "@/components/brand";
import { GithubMark } from "@/components/icons/github-mark";
import { LanguageToggle } from "@/components/language-toggle";
import { REPO_URL, SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { useI18n, type MessageKey } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

const FEATURES: ReadonlyArray<{
  icon: typeof HardDrive;
  titleKey: MessageKey;
  bodyKey: MessageKey;
}> = [
  {
    icon: HardDrive,
    titleKey: "landing.feature.localFirst.title",
    bodyKey: "landing.feature.localFirst.body",
  },
  {
    icon: ShieldCheck,
    titleKey: "landing.feature.zeroKnowledge.title",
    bodyKey: "landing.feature.zeroKnowledge.body",
  },
  {
    icon: KeyRound,
    titleKey: "landing.feature.items.title",
    bodyKey: "landing.feature.items.body",
  },
  {
    icon: Timer,
    titleKey: "landing.feature.totp.title",
    bodyKey: "landing.feature.totp.body",
  },
  {
    icon: RefreshCw,
    titleKey: "landing.feature.byos.title",
    bodyKey: "landing.feature.byos.body",
  },
  {
    icon: Upload,
    titleKey: "landing.feature.importExport.title",
    bodyKey: "landing.feature.importExport.body",
  },
];

const SECURITY_POINT_KEYS: ReadonlyArray<MessageKey> = [
  "landing.securityPoint1",
  "landing.securityPoint2",
  "landing.securityPoint3",
  "landing.securityPoint4",
];

function LandingPage() {
  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-paper-bg text-paper-ink dark:bg-vault-bg dark:text-vault-ink">
      <header className="sticky top-0 z-40 border-b border-paper-border/80 bg-paper-bg/80 backdrop-blur dark:border-vault-border/80 dark:bg-vault-bg/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
          <Link to="/" aria-label={t("brand.homeAria")} className="shrink-0">
            <BrandWordmark />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-paper-muted md:flex dark:text-vault-muted">
            <a
              className="transition-colors hover:text-paper-ink dark:hover:text-vault-ink"
              href="#fitur"
            >
              {t("landing.navFeatures")}
            </a>
            <a
              className="transition-colors hover:text-paper-ink dark:hover:text-vault-ink"
              href="#keamanan"
            >
              {t("landing.navSecurity")}
            </a>
            <a
              className="transition-colors hover:text-paper-ink dark:hover:text-vault-ink"
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LanguageToggle />
            <ThemeToggle />
            <Button asChild size="sm" className="px-2.5 sm:h-9 sm:px-4">
              <Link to="/vault">
                <span>{t("landing.openVault")}</span>
                <ArrowRight className="hidden sm:inline-block" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(15,118,110,0.16),transparent_70%)]"
          />
          <div className="mx-auto flex max-w-4xl flex-col items-center px-4 pt-16 pb-20 text-center sm:px-6 sm:pt-20 sm:pb-24">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-700/20 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:border-brand-500/25 dark:bg-brand-900/30 dark:text-brand-500">
              <Sparkles className="size-3.5" />
              {t("landing.heroBadge")}
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-balance sm:text-5xl md:text-6xl">
              {t("landing.heroTitle")}
            </h1>
            <p className="mt-6 max-w-2xl text-base text-paper-muted text-pretty sm:text-lg dark:text-vault-muted">
              {t("landing.heroSubtitleBefore")}
              <span className="mono-tabular">.vault</span>
              {t("landing.heroSubtitleAfter")}
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/vault">
                  {t("landing.openVault")}
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href={REPO_URL} target="_blank" rel="noreferrer">
                  <GithubMark />
                  {t("landing.viewGithub")}
                </a>
              </Button>
            </div>
            <p className="mt-5 text-xs text-paper-muted dark:text-vault-muted">
              {t("landing.heroFootnote")}
            </p>
          </div>
        </section>

        {/* Features */}
        <section id="fitur" className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {t("landing.featuresTitle")}
            </h2>
            <p className="mt-3 text-paper-muted dark:text-vault-muted">
              {t("landing.featuresSubtitle")}
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div
                key={feature.titleKey}
                className="rounded-2xl border border-paper-border bg-paper-card p-6 shadow-sm transition-colors dark:border-vault-border dark:bg-vault-card"
              >
                <span className="inline-flex size-10 items-center justify-center rounded-xl border border-brand-700/20 bg-brand-50 text-brand-700 dark:border-brand-500/20 dark:bg-brand-900/30 dark:text-brand-500">
                  <feature.icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold">
                  {t(feature.titleKey)}
                </h3>
                <p className="mt-1.5 text-sm text-paper-muted dark:text-vault-muted">
                  {t(feature.bodyKey)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Security */}
        <section
          id="keamanan"
          className="border-y border-paper-border bg-paper-rail/60 dark:border-vault-border dark:bg-vault-rail/60"
        >
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 md:grid-cols-2 md:items-center">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-brass-700 dark:text-brass-400">
                <Fingerprint className="size-4" />
                {t("landing.securityBadge")}
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                {t("landing.securityTitle")}
              </h2>
              <p className="mt-4 text-paper-muted dark:text-vault-muted">
                {t("landing.securityBodyBefore")}
                <span className="mono-tabular">.vault</span>
                {t("landing.securityBodyAfter")}
              </p>
              <ul className="mt-6 space-y-2.5">
                {SECURITY_POINT_KEYS.map((pointKey) => (
                  <li key={pointKey} className="flex items-start gap-2.5 text-sm">
                    <Check className="mt-0.5 size-4 shrink-0 text-brand-700 dark:text-brand-500" />
                    <span className="mono-tabular min-w-0 break-words text-[13px]">
                      {t(pointKey)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="min-w-0 overflow-hidden rounded-2xl border border-paper-border bg-paper-card p-4 shadow-sm sm:p-6 dark:border-vault-border dark:bg-vault-card">
              <pre className="mono-tabular overflow-x-auto text-[11px] leading-relaxed text-paper-muted sm:text-[12.5px] dark:text-vault-muted">
{`{
  "magic": "AZVAULT1",
  "kdf": { "alg": "argon2id", "memoryKiB": 65536 },
  "cipher": "xchacha20-poly1305",
  "nonce": "\u2026",
  "ciphertext": "\u2026"
}`}
              </pre>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-24">
          <Logo className="mx-auto size-12 rounded-2xl shadow-sm" />
          <h2 className="mt-6 text-3xl font-bold tracking-tight text-balance">
            {t("landing.ctaTitle")}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-paper-muted dark:text-vault-muted">
            {t("landing.ctaBodyBefore")}
            <span className="mono-tabular">.vault</span>
            {t("landing.ctaBodyAfter")}
          </p>
          <div className="mt-8 flex justify-center">
            <Button asChild size="lg">
              <Link to="/vault">
                {t("landing.ctaButton")}
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
