import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { BrandWordmark, Logo } from "@/components/brand";
import { GithubMark } from "@/components/icons/github-mark";
import { FeatureGrid } from "@/components/landing/feature-grid";
import { HeroDemo } from "@/components/landing/hero-demo";
import { SecurityShowcase } from "@/components/landing/security-showcase";
import { useReveal } from "@/components/landing/use-reveal";
import { LanguageToggle } from "@/components/language-toggle";
import { REPO_URL, SiteFooter } from "@/components/site-footer";
import { ThemeToggle } from "@/components/theme-toggle";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

function StaggeredHeroTitle({ text }: { text: string }) {
  const commaIdx = text.indexOf(",");
  const words = useMemo(() => {
    const out: Array<{
      word: string;
      punct: string;
      accent: boolean;
      index: number;
    }> = [];
    let cursor = 0;
    const parts = text.split(" ");
    parts.forEach((raw, idx) => {
      const pos = text.indexOf(raw, cursor);
      cursor = pos + raw.length;
      const punctMatch = raw.match(/([,.])$/);
      const word = punctMatch ? raw.slice(0, -1) : raw;
      const punct = punctMatch ? punctMatch[1] : "";
      out.push({
        word,
        punct,
        accent: commaIdx > -1 && pos > commaIdx,
        index: idx,
      });
    });
    return out;
  }, [text, commaIdx]);

  return (
    <h1 className="av-h1">
      {words.map(({ word, punct, accent, index }) => (
        <span key={`${index}-${word}`}>
          {index > 0 ? " " : ""}
          <span
            className={cn("w", accent && "accent")}
            style={{ "--i": index } as React.CSSProperties}
          >
            {word}
            {punct ? <span className="pn">{punct}</span> : null}
          </span>
        </span>
      ))}
    </h1>
  );
}

function LandingPage() {
  const { t } = useI18n();
  const [stuck, setStuck] = useState(false);
  const [navInk, setNavInk] = useState({ left: 0, width: 0, visible: false });
  const navLinksRef = useRef<HTMLElement>(null);

  const badgeReveal = useReveal<HTMLSpanElement>();
  const leadReveal = useReveal<HTMLParagraphElement>();
  const ctasReveal = useReveal<HTMLDivElement>();
  const footReveal = useReveal<HTMLUListElement>();
  const ctaCardReveal = useReveal<HTMLDivElement>();

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const moveNavInk = (target: HTMLAnchorElement) => {
    setNavInk({
      left: target.offsetLeft,
      width: target.offsetWidth,
      visible: true,
    });
  };

  const footnoteItems = t("landing.heroFootnote").split(" · ");

  return (
    <div className="min-h-screen bg-[var(--av-bg)] text-[var(--av-ink)]">
      <a className="av-skip" href="#main">
        {t("common.skipToContent")}
      </a>

      <header className={cn("av-nav", stuck && "stuck")}>
        <div className="av-wrap av-nav-in">
          <Link to="/" aria-label={t("brand.homeAria")} className="shrink-0">
            <BrandWordmark />
          </Link>

          <nav
            ref={navLinksRef}
            className="av-links"
            aria-label="Primary"
            onMouseLeave={() =>
              setNavInk((curr) => ({ ...curr, visible: false }))
            }
          >
            <a href="#fitur" onMouseEnter={(e) => moveNavInk(e.currentTarget)}>
              {t("landing.navFeatures")}
            </a>
            <a
              href="#keamanan"
              onMouseEnter={(e) => moveNavInk(e.currentTarget)}
            >
              {t("landing.navSecurity")}
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              onMouseEnter={(e) => moveNavInk(e.currentTarget)}
            >
              GitHub
            </a>
            <span
              className="av-nav-ink"
              aria-hidden="true"
              style={{
                width: `${navInk.width}px`,
                transform: `translateX(${navInk.left}px)`,
                opacity: navInk.visible ? 1 : 0,
              }}
            />
          </nav>

          <div className="av-nav-r">
            <LanguageToggle />
            <ThemeToggle />
            <Link to="/vault" className="av-btn av-btn-primary av-btn-sm">
              <span>{t("landing.openVault")}</span>
              <ArrowRight className="av-i-arrow av-hide-xs size-4" />
            </Link>
          </div>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="av-hero">
          <div className="av-hero-bg" aria-hidden="true">
            <div className="grid" />
            <div className="av-blob av-b1" />
            <div className="av-blob av-b2" />
          </div>

          <div className="av-wrap av-hero-in">
            <div className="av-hero-copy">
              <span
                ref={badgeReveal.ref}
                className={cn("av-badge av-rv", badgeReveal.visible && "in")}
              >
                <Sparkles className="size-3" />
                <span>{t("landing.heroBadge")}</span>
              </span>

              <StaggeredHeroTitle text={t("landing.heroTitle")} />

              <p
                ref={leadReveal.ref}
                className={cn("av-lead av-rv", leadReveal.visible && "in")}
                style={{ "--d": "0.15s" } as React.CSSProperties}
              >
                {t("landing.heroSubtitleBefore")}
                <code className="av-vf mono-tabular">.vault</code>
                {t("landing.heroSubtitleAfter")}
              </p>

              <div
                ref={ctasReveal.ref}
                className={cn("av-ctas av-rv", ctasReveal.visible && "in")}
                style={{ "--d": "0.25s" } as React.CSSProperties}
              >
                <Link to="/vault" className="av-btn av-btn-primary av-btn-lg">
                  <span>{t("landing.openVault")}</span>
                  <ArrowRight className="av-i-arrow size-4" />
                </Link>
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="av-btn av-btn-outline av-btn-lg"
                >
                  <GithubMark className="size-4" />
                  <span>{t("landing.viewGithub")}</span>
                </a>
              </div>

              <ul
                ref={footReveal.ref}
                className={cn("av-foot-pills av-rv", footReveal.visible && "in")}
                style={{ "--d": "0.35s" } as React.CSSProperties}
                aria-label={t("landing.heroFootnote")}
              >
                {footnoteItems.map((item) => (
                  <li key={item}>
                    <Check className="av-fp-ico size-3" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <HeroDemo />
          </div>
        </section>

        {/* Features */}
        <FeatureGrid />

        {/* Security */}
        <SecurityShowcase />

        {/* CTA */}
        <section className="av-cta av-wrap">
          <div
            ref={ctaCardReveal.ref}
            className={cn("av-cta-card av-rv", ctaCardReveal.visible && "in")}
          >
            <div className="av-cta-logo">
              <i className="av-halo" aria-hidden="true" />
              <Logo className="relative size-16 rounded-[18px] shadow-[var(--av-glow)]" />
            </div>
            <h2 className="av-h2">{t("landing.ctaTitle")}</h2>
            <p className="av-sub">
              {t("landing.ctaBodyBefore")}
              <code className="av-vf mono-tabular">.vault</code>
              {t("landing.ctaBodyAfter")}
            </p>
            <Link to="/vault" className="av-btn av-btn-primary av-btn-lg">
              <span>{t("landing.ctaButton")}</span>
              <ArrowRight className="av-i-arrow size-4" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
