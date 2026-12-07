import {
  Check,
  ChevronRight,
  CircleCheck,
  Clock,
  Copy,
  FileLock2,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  LockKeyhole,
  LockOpen,
  Search,
  Server,
  Star,
  Timer,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Logo } from "@/components/brand";
import {
  demoTotpCode,
  prefersReducedMotion,
  useReveal,
} from "@/components/landing/use-reveal";
import { CountdownRing, DigitCode } from "@/components/ui/countdown-ring";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const LOOP_DURATION_MS = 15000;
const STATIC_REDUCED_MS = 8200;
const SEARCH_QUERY = "mail";

type DemoRow = {
  id: string;
  type: "login" | "api_secret" | "secure_note";
  title: string;
  subtitle: string;
};

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function posInStage(
  el: HTMLElement | null,
  stage: HTMLElement | null,
  ox?: number,
  oy?: number,
): [number, number] {
  if (!el || !stage) return [0, 0];
  let x = 0;
  let y = 0;
  let curr: HTMLElement | null = el;
  while (curr && curr !== stage) {
    x += curr.offsetLeft;
    y += curr.offsetTop;
    curr = curr.offsetParent as HTMLElement | null;
  }
  return [x + (ox ?? el.offsetWidth / 2), y + (oy ?? el.offsetHeight / 2)];
}

function HighlightedTitle({ title, query }: { title: string; query: string }) {
  if (!query) return <>{title}</>;
  const idx = title.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) return <>{title}</>;
  return (
    <>
      {title.slice(0, idx)}
      <mark>{title.slice(idx, idx + query.length)}</mark>
      {title.slice(idx + query.length)}
    </>
  );
}

export function HeroDemo() {
  const { t } = useI18n();
  const { ref: revealRef, visible } = useReveal<HTMLDivElement>();
  const shellRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const mailRowRef = useRef<HTMLDivElement>(null);
  const copyPwRef = useRef<HTMLSpanElement>(null);
  const totpRingWrapRef = useRef<HTMLDivElement>(null);
  const copyTotpRef = useRef<HTMLSpanElement>(null);
  const clickRippleRef = useRef<HTMLElement>(null);

  const reduced = useMemo(() => prefersReducedMotion(), []);
  const [timeMs, setTimeMs] = useState<number>(() =>
    reduced ? STATIC_REDUCED_MS : 0,
  );
  const [fitState, setFitState] = useState({
    narrow: false,
    scale: 1,
    marginRight: 0,
    marginBottom: 0,
  });

  const rows: ReadonlyArray<DemoRow> = useMemo(
    () => [
      {
        id: "mail",
        type: "login",
        title: "Example Mail",
        subtitle: "demo@example.com",
      },
      {
        id: "cloud",
        type: "login",
        title: "Demo Cloud Console",
        subtitle: "admin@example.com",
      },
      {
        id: "api",
        type: "api_secret",
        title: "Sample API",
        subtitle: `Sample API · ${t("itemList.keyCount", { count: 2 })}`,
      },
      {
        id: "wifi",
        type: "secure_note",
        title: "Wi-Fi Rumah (contoh)",
        subtitle: "SSID: Example-WiFi",
      },
      {
        id: "bank",
        type: "login",
        title: "Sample Bank",
        subtitle: "user.demo",
      },
      {
        id: "forum",
        type: "login",
        title: "Example Forum",
        subtitle: "demo_user",
      },
    ],
    [t],
  );

  // Scale the 560x392 (or 400x430 narrow) demo window cleanly to its container.
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const measure = () => {
      const w = shell.clientWidth;
      if (w <= 0) return;
      const narrow = w < 520;
      const W = narrow ? 400 : 560;
      const H = narrow ? 430 : 392;
      const scale = Math.min(1.12, w / W);
      setFitState({
        narrow,
        scale,
        marginRight: W * scale - W,
        marginBottom: H * scale - H,
      });
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(shell);
    return () => ro.disconnect();
  }, []);

  // Deterministic 15s animation loop paused when offscreen or tab hidden.
  useEffect(() => {
    if (reduced) {
      setTimeMs(STATIC_REDUCED_MS);
      return;
    }
    const shell = shellRef.current;
    let rafId = 0;
    let start = performance.now();
    let pausedAt: number | null = null;
    let inView = true;
    let prevTime = 0;
    const clickTimestamps = [6000, 7400, 13200];

    let io: IntersectionObserver | null = null;
    if (shell && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver((entries) => {
        inView = entries[0]?.isIntersecting ?? true;
      });
      io.observe(shell);
    }

    const triggerRipple = () => {
      const ripple = clickRippleRef.current;
      if (!ripple) return;
      ripple.classList.remove("go");
      void ripple.offsetWidth;
      ripple.classList.add("go");
    };

    const tick = (now: number) => {
      if (inView && !document.hidden) {
        if (pausedAt !== null) {
          start += now - pausedAt;
          pausedAt = null;
        }
        const tt = (now - start) % LOOP_DURATION_MS;
        for (const c of clickTimestamps) {
          if (prevTime < c && tt >= c) triggerRipple();
        }
        prevTime = tt;
        setTimeMs(tt);
      } else if (pausedAt === null) {
        pausedAt = now;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      io?.disconnect();
    };
  }, [reduced]);

  // Derived timeline state
  const scene = timeMs < 3300 ? 1 : timeMs < 6600 ? 2 : timeMs < 9800 ? 3 : 4;
  const dotCount = Math.max(0, Math.min(12, Math.floor((timeMs - 300) / 105)));
  const pressed = timeMs > 1650 && timeMs < 1850;
  const deriving = timeMs >= 1750 && timeMs < 2800;
  const k1 = timeMs >= 1750;
  const k2 = timeMs >= 2250;
  const unlocked = timeMs >= 2800;

  const typedQuery =
    timeMs < 4200
      ? ""
      : SEARCH_QUERY.slice(
          0,
          Math.min(SEARCH_QUERY.length, Math.floor((timeMs - 4200) / 230) + 1),
        );
  const typing = timeMs >= 4100 && timeMs < 5600;
  const openDetail = timeMs >= 6050;

  const elapsedSec = scene === 1 ? 0 : Math.floor((timeMs - 3300) / 1000);
  const leftSec = 300 - elapsedSec;
  const clockStr = `${String(Math.floor(leftSec / 60)).padStart(2, "0")}:${String(leftSec % 60).padStart(2, "0")}`;

  const copyPwHot = timeMs > 7330 && timeMs < 7480;
  const copyPwDone = timeMs >= 7400 && timeMs < 8900;
  const copyTotpHot = timeMs > 13130 && timeMs < 13280;
  const copyTotpDone = timeMs >= 13200 && timeMs < 14800;

  const focusTotp = timeMs >= 9800 && timeMs < 14700;
  const totpRem = (((10 - (timeMs - 6050) / 1000) % 30) + 30) % 30;
  const totpStep = timeMs >= 12050 ? 1 : 0;
  const totpCode = demoTotpCode("demo-mail", totpStep);

  let toastStart: number | null = null;
  let toastLabel = "";
  if (timeMs >= 13200 && timeMs < 14800) {
    toastStart = 13200;
    toastLabel = t("totp.codeLabel");
  } else if (timeMs >= 7400 && timeMs < 14800) {
    toastStart = 7400;
    toastLabel = t("itemDetail.password");
  }
  const toastLeftMs = toastStart !== null ? 30000 - (timeMs - toastStart) : 0;
  const toastSec = Math.ceil(toastLeftMs / 1000);

  const visibleCount = rows.filter(
    (r) => !typedQuery || r.title.toLowerCase().includes(typedQuery),
  ).length;

  // Waypoint cursor interpolation
  let cursorX = 0;
  let cursorY = 0;
  const showCursor = timeMs >= 5400 && timeMs < 14650 && !reduced;
  if (timeMs >= 5300 && stageRef.current) {
    const stage = stageRef.current;
    const wp: Array<[number, number, number]> = [
      [5400, ...posInStage(searchRef.current, stage, 150, 20)],
      [5950, ...posInStage(mailRowRef.current, stage, 90)],
      [6300, ...posInStage(mailRowRef.current, stage, 90)],
      [7250, ...posInStage(copyPwRef.current, stage, 14, 14)],
      [9300, ...posInStage(copyPwRef.current, stage, 14, 14)],
      [9900, ...posInStage(totpRingWrapRef.current, stage, 26, 26)],
      [12700, ...posInStage(totpRingWrapRef.current, stage, 26, 26)],
      [13150, ...posInStage(copyTotpRef.current, stage, 14, 14)],
      [14600, ...posInStage(copyTotpRef.current, stage, 14, 14)],
    ];
    let a = wp[0];
    let b = wp[0];
    for (let i = 0; i < wp.length - 1; i++) {
      if (timeMs >= wp[i][0]) {
        a = wp[i];
        b = wp[i + 1];
      }
    }
    const k =
      b[0] === a[0]
        ? 1
        : easeInOutCubic(Math.max(0, Math.min(1, (timeMs - a[0]) / (b[0] - a[0]))));
    cursorX = a[1] + (b[1] - a[1]) * k;
    cursorY = a[2] + (b[2] - a[2]) * k;
  }

  return (
    <div
      ref={(node) => {
        revealRef.current = node;
        shellRef.current = node;
      }}
      className={cn("av-demo-shell av-rv", visible && "in")}
      style={{ "--d": "0.2s" } as React.CSSProperties}
    >
      <div
        className={cn(
          "av-demo",
          fitState.narrow && "narrow",
          pressed && "pressed",
          deriving && "deriving",
          k1 && "k1",
          k2 && "k2",
          unlocked && "unlocked",
          typing && "typing",
          typedQuery.length > 0 && "hasq",
          openDetail && "open",
          focusTotp && "focus-totp",
          showCursor && "cur",
        )}
        data-scene={scene}
        aria-hidden="true"
        style={{
          transform: `scale(${fitState.scale})`,
          marginRight: `${fitState.marginRight}px`,
          marginBottom: `${fitState.marginBottom}px`,
        }}
      >
        <div className="av-d-bar">
          <Logo className="size-[22px] rounded-[7px]" />
          <span className="av-d-file">
            <FileLock2 className="size-3" />
            <span>pribadi.vault</span>
            <b>{t("topBar.modeFs")}</b>
          </span>
          <span className="flex-1" />
          <span className="av-d-clock">
            <Clock className="size-3" />
            <span className="mono-tabular">{clockStr}</span>
          </span>
          <span className="av-d-btn">
            <Lock className="size-3" />
          </span>
        </div>

        <div className="av-d-stage" ref={stageRef}>
          {/* Scene 1: Unlock */}
          <div className="av-sc av-sc-unlock">
            <div className="av-u-tile">
              <LockKeyhole className="av-u-ico av-u-lock size-[22px]" />
              <LockOpen className="av-u-ico av-u-open size-[22px]" />
              <i className="av-u-burst" />
            </div>
            <div className="av-u-card">
              <div className="av-u-file">
                <FileLock2 className="size-[15px] text-[var(--av-brand-text)]" />
                <span className="mono-tabular">pribadi.vault</span>
                <span className="av-chip ml-auto text-[9px]">
                  {t("vault.unlock.modeFs")}
                </span>
              </div>
              <div className="text-[10.5px] font-semibold">
                {t("vault.unlock.passwordLabel")}
              </div>
              <div className="av-u-pw">
                <span className="av-u-dots">{"•".repeat(dotCount)}</span>
                <span className="av-caret" />
                <span className="ml-auto text-[var(--av-faint)] text-[10px]">
                  •••
                </span>
              </div>
              <div className="av-u-go">
                <span className="av-u-go-a">
                  <KeyRound className="size-3" />
                  <span>{t("vault.unlock.submit")}</span>
                </span>
                <span className="av-u-go-b">
                  <Loader2 className="size-3 animate-spin" />
                  <span>{t("vault.unlock.submitting")}</span>
                </span>
              </div>
              <div className="av-u-kdf">
                <div className="av-u-bar">
                  <i />
                </div>
                <div className="av-u-steps">
                  <span className="s1 mono-tabular">Argon2id</span>
                  <ChevronRight className="size-3" />
                  <span className="s2 mono-tabular">XChaCha20-Poly1305</span>
                  <CircleCheck className="s3 ml-auto size-3" />
                </div>
              </div>
            </div>
          </div>

          {/* Scene 2-4: Workspace */}
          <div className="av-sc av-sc-app">
            <div className="av-a-list">
              <div className="av-a-search" ref={searchRef}>
                <Search className="size-3 shrink-0" />
                <span className="font-medium text-[var(--av-ink)]">
                  {typedQuery}
                </span>
                <span className="av-a-ph">{t("itemList.searchPlaceholder")}</span>
                <span className="av-caret" />
              </div>
              <div className="mono-tabular px-0.5 text-[9.5px] text-[var(--av-faint)]">
                {t("itemList.countItems", { count: visibleCount })}
              </div>
              <div className="av-a-rows">
                {rows.map((row, index) => {
                  const hit =
                    !typedQuery ||
                    row.title.toLowerCase().includes(typedQuery);
                  const hasMatch =
                    typedQuery.length > 0 &&
                    row.title.toLowerCase().includes(typedQuery);
                  const selected = row.id === "mail" && timeMs >= 6000;
                  const RowIcon =
                    row.type === "login"
                      ? KeyRound
                      : row.type === "api_secret"
                        ? Server
                        : FileText;
                  return (
                    <div
                      key={row.id}
                      ref={row.id === "mail" ? mailRowRef : undefined}
                      style={{ "--i": index } as React.CSSProperties}
                      className={cn(
                        "av-d-row",
                        scene > 1 && "in",
                        !hit && "gone",
                        hasMatch && "hit",
                        selected && "sel",
                      )}
                    >
                      <span className={cn("av-tt", row.type)}>
                        <RowIcon className="size-[13px]" />
                      </span>
                      <div>
                        <b>
                          <HighlightedTitle
                            title={row.title}
                            query={typedQuery}
                          />
                        </b>
                        <small>{row.subtitle}</small>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="av-a-detail">
              <div className="av-a-empty">
                <span className="av-tt login size-10">
                  <FileLock2 className="size-[18px]" />
                </span>
                <b>{t("workspace.emptyTitle")}</b>
              </div>

              <div className="av-a-item">
                <div className="mb-0.5 flex items-center gap-2.5">
                  <span className="av-tt login">
                    <KeyRound className="size-[17px]" />
                  </span>
                  <div>
                    <b className="block text-[14px]">Example Mail</b>
                    <small className="text-[10px] text-[var(--av-muted)]">
                      {t("itemType.login")}
                    </small>
                  </div>
                  <Star className="ml-auto size-[15px] fill-[var(--av-copper)] text-[var(--av-copper)]" />
                </div>

                <div className="av-a-f">
                  <small>{t("itemDetail.usernameEmail")}</small>
                  <span className="text-[11.5px]">demo@example.com</span>
                </div>

                <div className="av-a-f">
                  <small>{t("itemDetail.password")}</small>
                  <span className="mono-tabular text-[11.5px]">
                    ••••••••••••••
                  </span>
                  <span
                    ref={copyPwRef}
                    className={cn(
                      "av-a-copy",
                      copyPwHot && "hot",
                      copyPwDone && "done",
                    )}
                  >
                    <Copy className="av-c-ico c1 size-3" />
                    <Check className="av-c-ico c2 size-3" />
                  </span>
                </div>

                <div className="av-a-totp">
                  <small>{t("itemDetail.totp")}</small>
                  <div className="flex items-center gap-2.5">
                    <div ref={totpRingWrapRef}>
                      <CountdownRing
                        fraction={totpRem / 30}
                        label={Math.ceil(totpRem) || 30}
                        urgent={totpRem <= 5}
                      />
                    </div>
                    <div>
                      <DigitCode code={totpCode} />
                      <small className="mono-tabular block text-[9.5px] text-[var(--av-muted)]">
                        {t("totp.meta", { alg: "SHA1", digits: 6, period: 30 })}
                      </small>
                    </div>
                    <span
                      ref={copyTotpRef}
                      className={cn(
                        "av-a-copy",
                        copyTotpHot && "hot",
                        copyTotpDone && "done",
                      )}
                    >
                      <Copy className="av-c-ico c1 size-3" />
                      <Check className="av-c-ico c2 size-3" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Toast */}
          <div className={cn("av-d-toast", toastStart !== null && "show")}>
            <CountdownRing
              fraction={toastStart !== null ? toastLeftMs / 30000 : 1}
              label={toastSec > 0 ? toastSec : 30}
            />
            <div className="min-w-0">
              <b className="block text-[11px]">
                {t("clipboard.copiedToast", { label: toastLabel || t("itemDetail.password") })}
              </b>
              <small className="block text-[9.5px] text-[var(--av-muted)]">
                {t("clipboard.clearingIn", { seconds: toastSec > 0 ? toastSec : 30 })}
              </small>
            </div>
            <span className="ml-auto text-[10px] font-bold text-[var(--av-brand-text)]">
              {t("clipboard.clearNow")}
            </span>
          </div>

          {/* Animated cursor & click ripple */}
          <svg
            className="av-d-cursor"
            viewBox="0 0 24 24"
            style={{
              transform: `translate(${cursorX - 3}px, ${cursorY - 2}px)`,
            }}
          >
            <path
              d="M4.5 3.2 19 10.4l-6.3 1.9-2.9 6.1z"
              fill="#0f172a"
              stroke="#fff"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
          <i
            ref={clickRippleRef}
            className="av-d-click"
            style={{ left: `${cursorX}px`, top: `${cursorY}px` }}
          />
        </div>
      </div>

      {/* 4-step indicator */}
      <div className="av-demo-steps" aria-hidden="true">
        {[
          { step: 1, Icon: LockKeyhole },
          { step: 2, Icon: Search },
          { step: 3, Icon: Copy },
          { step: 4, Icon: Timer },
        ].map(({ step, Icon }) => (
          <i
            key={step}
            className={cn(scene === step && "on", step < scene && "done")}
          >
            <Icon className="size-3" />
          </i>
        ))}
      </div>
    </div>
  );
}
