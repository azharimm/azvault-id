import {
  Dices,
  FileLock2,
  FileText,
  HardDrive,
  KeyRound,
  RefreshCw,
  Server,
  ShieldCheck,
  Timer,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Logo } from "@/components/brand";
import {
  demoTotpCode,
  handleSpotlightMove,
  prefersReducedMotion,
  useReveal,
} from "@/components/landing/use-reveal";
import { CountdownRing, DigitCode } from "@/components/ui/countdown-ring";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const SAMPLE_GEN_PASSWORDS = [
  "k7#Qe-9Lp!vR2xTm",
  "m9@Bz!4Wn#qK6yPd",
  "r3$Tx^8Hc*vM5nQw",
  "z6&Pj+2Lf%bY4sRk",
];

function RevealArticle({
  delay,
  className,
  children,
}: {
  delay: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { ref, visible } = useReveal<HTMLElement>();
  return (
    <article
      ref={ref}
      onPointerMove={handleSpotlightMove}
      className={cn("av-fcard av-spot av-rv", visible && "in", className)}
      style={{ "--d": delay } as React.CSSProperties}
    >
      {children}
    </article>
  );
}

export function FeatureGrid() {
  const { t } = useI18n();
  const headReveal = useReveal<HTMLHeadingElement>();
  const subReveal = useReveal<HTMLParagraphElement>();
  const ioVizRef = useRef<HTMLDivElement>(null);
  const reduced = useMemo(() => prefersReducedMotion(), []);

  // Cycling item-type stack
  const [rot, setRot] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => setRot((r) => (r + 1) % 3), 2200);
    return () => window.clearInterval(id);
  }, [reduced]);

  // Live demo TOTP clock
  const [totpTick, setTotpTick] = useState(() => Date.now());
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => setTotpTick(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [reduced]);
  const nowSec = totpTick / 1000;
  const rem = 30 - (nowSec % 30);
  const fTotpCode = demoTotpCode("landing-demo", Math.floor(nowSec / 30));

  // Generator box scramble
  const [genIndex, setGenIndex] = useState(0);
  const [rolling, setRolling] = useState(false);
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      setRolling(true);
      setGenIndex((i) => (i + 1) % SAMPLE_GEN_PASSWORDS.length);
      window.setTimeout(() => setRolling(false), 600);
    }, 2800);
    return () => window.clearInterval(id);
  }, [reduced]);

  // Set --vw on import/export visualizer for fly animation distance
  useEffect(() => {
    const el = ioVizRef.current;
    if (!el) return;
    const sync = () => el.style.setProperty("--vw", `${el.clientWidth}px`);
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  return (
    <section id="fitur" className="av-features av-wrap">
      <div className="av-sec-head">
        <h2
          ref={headReveal.ref}
          className={cn("av-h2 av-rv", headReveal.visible && "in")}
        >
          {t("landing.featuresTitle")}
        </h2>
        <p
          ref={subReveal.ref}
          className={cn("av-sub av-rv", subReveal.visible && "in")}
          style={{ "--d": "0.08s" } as React.CSSProperties}
        >
          {t("landing.featuresSubtitle")}
        </p>
      </div>

      <div className="av-fgrid">
        {/* 1. Local-First */}
        <RevealArticle delay="0s">
          <div className="av-viz" aria-hidden="true">
            <div className="av-dev">
              <span className="file mono-tabular">
                <FileLock2 className="size-3" />
                .vault
              </span>
              <i className="av-led" />
            </div>
          </div>
          <span className="av-ficon">
            <HardDrive className="size-[18px]" />
          </span>
          <h3>{t("landing.feature.localFirst.title")}</h3>
          <p>{t("landing.feature.localFirst.body")}</p>
        </RevealArticle>

        {/* 2. Zero-Knowledge */}
        <RevealArticle delay="0.06s">
          <div className="av-viz" aria-hidden="true">
            <div className="av-frame">
              <span className="mono-tabular dots">••••••••••</span>
              <svg className="av-shield" viewBox="0 0 24 24">
                <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
                <path className="tick" d="m9 12 2 2 4-4" />
              </svg>
            </div>
          </div>
          <span className="av-ficon">
            <ShieldCheck className="size-[18px]" />
          </span>
          <h3>{t("landing.feature.zeroKnowledge.title")}</h3>
          <p>{t("landing.feature.zeroKnowledge.body")}</p>
        </RevealArticle>

        {/* 3. Login, API Key & Note */}
        <RevealArticle delay="0.12s">
          <div className="av-viz" aria-hidden="true">
            <div className="av-stack">
              <span className="av-pill" data-pos={(0 - rot + 30) % 3}>
                <span className="av-tt login">
                  <KeyRound className="size-[13px]" />
                </span>
                <b>{t("itemType.loginShort")}</b>
              </span>
              <span className="av-pill" data-pos={(1 - rot + 30) % 3}>
                <span className="av-tt api_secret">
                  <Server className="size-[13px]" />
                </span>
                <b>{t("itemType.apiSecretShort")}</b>
                <code className="mono-tabular">.env</code>
              </span>
              <span className="av-pill" data-pos={(2 - rot + 30) % 3}>
                <span className="av-tt secure_note">
                  <FileText className="size-[13px]" />
                </span>
                <b>{t("itemType.noteShort")}</b>
              </span>
            </div>
          </div>
          <span className="av-ficon">
            <KeyRound className="size-[18px]" />
          </span>
          <h3>{t("landing.feature.items.title")}</h3>
          <p>{t("landing.feature.items.body")}</p>
        </RevealArticle>

        {/* 4. Built-in TOTP */}
        <RevealArticle delay="0s">
          <div className="av-viz av-viz-totp" aria-hidden="true">
            <CountdownRing
              fraction={rem / 30}
              label={Math.ceil(rem)}
              urgent={rem <= 5}
            />
            <DigitCode code={fTotpCode} />
          </div>
          <span className="av-ficon">
            <Timer className="size-[18px]" />
          </span>
          <h3>{t("landing.feature.totp.title")}</h3>
          <p>{t("landing.feature.totp.body")}</p>
        </RevealArticle>

        {/* 5. Generator & BYOS Sync */}
        <RevealArticle delay="0.06s">
          <div className="av-viz av-viz-gen" aria-hidden="true">
            <div className={cn("av-genbox", rolling && "roll")}>
              <span className="mono-tabular">
                {SAMPLE_GEN_PASSWORDS[genIndex]}
              </span>
              <Dices className="dice size-[15px]" />
            </div>
            <div className="av-sync-badge">
              <RefreshCw className="size-[15px]" />
            </div>
          </div>
          <span className="av-ficon">
            <RefreshCw className="size-[18px]" />
          </span>
          <h3>{t("landing.feature.byos.title")}</h3>
          <p>{t("landing.feature.byos.body")}</p>
        </RevealArticle>

        {/* 6. Import & Export */}
        <RevealArticle delay="0.12s">
          <div ref={ioVizRef} className="av-viz av-viz-io" aria-hidden="true">
            <span className="f f1 mono-tabular">.csv</span>
            <span className="f f2 mono-tabular">.json</span>
            <span className="f f3 mono-tabular">.1pux</span>
            <span className="relative z-10">
              <Logo className="size-[46px] rounded-[14px] shadow-[var(--av-glow)]" />
            </span>
          </div>
          <span className="av-ficon">
            <Upload className="size-[18px]" />
          </span>
          <h3>{t("landing.feature.importExport.title")}</h3>
          <p>{t("landing.feature.importExport.body")}</p>
        </RevealArticle>
      </div>
    </section>
  );
}
