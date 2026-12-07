import { Check, Cpu, FileLock2, Fingerprint, KeyRound, Lock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { prefersReducedMotion, useReveal } from "@/components/landing/use-reveal";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const SECURITY_POINT_KEYS: ReadonlyArray<MessageKey> = [
  "landing.securityPoint1",
  "landing.securityPoint2",
  "landing.securityPoint3",
  "landing.securityPoint4",
];

const B64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function randomBase64Chunk(length: number): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = i * 17;
  }
  let out = "";
  for (let i = 0; i < length; i++) {
    out += B64_ALPHABET[bytes[i] % B64_ALPHABET.length];
  }
  return out;
}

export function SecurityShowcase() {
  const { t } = useI18n();
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const badgeReveal = useReveal<HTMLSpanElement>();
  const titleReveal = useReveal<HTMLHeadingElement>();
  const bodyReveal = useReveal<HTMLParagraphElement>();
  const cipherReveal = useReveal<HTMLDivElement>();
  const point0 = useReveal<HTMLLIElement>();
  const point1 = useReveal<HTMLLIElement>();
  const point2 = useReveal<HTMLLIElement>();
  const point3 = useReveal<HTMLLIElement>();
  const pointReveals = [point0, point1, point2, point3];

  const [highlightLine, setHighlightLine] = useState(1);
  const [nonceSample, setNonceSample] = useState("g6pQcsFJT15CFbYq69");
  const [cipherSample, setCipherSample] = useState(
    "4VR1ZD27cIjD0eShW/L7KbdV22",
  );

  useEffect(() => {
    if (reduced || !cipherReveal.visible) return;
    const scrTimer = window.setInterval(() => {
      setNonceSample(randomBase64Chunk(18));
      setCipherSample(randomBase64Chunk(26));
    }, 110);
    const hlTimer = window.setInterval(() => {
      setHighlightLine((line) => (line % 5) + 1);
    }, 900);
    return () => {
      window.clearInterval(scrTimer);
      window.clearInterval(hlTimer);
    };
  }, [reduced, cipherReveal.visible]);

  return (
    <section id="keamanan" className="av-sec">
      <div className="av-wrap av-sec-in">
        <div className="min-w-0">
          <span
            ref={badgeReveal.ref}
            className={cn("av-eyebrow av-rv", badgeReveal.visible && "in")}
          >
            <Fingerprint className="size-[15px]" />
            <span>{t("landing.securityBadge")}</span>
          </span>
          <h2
            ref={titleReveal.ref}
            className={cn("av-h2 av-rv mt-3.5", titleReveal.visible && "in")}
            style={{ "--d": "0.05s" } as React.CSSProperties}
          >
            {t("landing.securityTitle")}
          </h2>
          <p
            ref={bodyReveal.ref}
            className={cn("av-sub av-rv", bodyReveal.visible && "in")}
            style={{ "--d": "0.1s" } as React.CSSProperties}
          >
            {t("landing.securityBodyBefore")}
            <code className="av-vf">.vault</code>
            {t("landing.securityBodyAfter")}
          </p>

          <ul className="av-points">
            {SECURITY_POINT_KEYS.map((pointKey, index) => {
              const rev = pointReveals[index];
              const delay = `${0.15 + index * 0.1}s`;
              return (
                <li
                  key={pointKey}
                  ref={rev.ref}
                  className={cn("av-rv", rev.visible && "in")}
                  style={{ "--d": delay } as React.CSSProperties}
                >
                  <span className="ck">
                    <Check className="size-3" />
                  </span>
                  <span className="mono-tabular min-w-0 break-words">
                    {t(pointKey)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div
          ref={cipherReveal.ref}
          className={cn("av-cipher av-rv", cipherReveal.visible && "in")}
          style={{ "--d": "0.1s" } as React.CSSProperties}
          aria-hidden="true"
        >
          {/* Plaintext item */}
          <div className="av-cw av-plain">
            <div className="av-cw-bar">
              <span className="av-tt login sm">
                <KeyRound className="size-3" />
              </span>
              <span className="mono-tabular">Example Mail</span>
            </div>
            <pre className="av-json">
              <span className="ln">
                <span className="p">{"{"}</span>
              </span>
              <span className={cn("ln", highlightLine === 1 && "hl")}>
                {"  "}
                <span className="k">&quot;type&quot;</span>
                <span className="p">:</span>{" "}
                <span className="s">&quot;login&quot;</span>
                <span className="p">,</span>
              </span>
              <span className={cn("ln", highlightLine === 2 && "hl")}>
                {"  "}
                <span className="k">&quot;title&quot;</span>
                <span className="p">:</span>{" "}
                <span className="s">&quot;Example Mail&quot;</span>
                <span className="p">,</span>
              </span>
              <span className={cn("ln", highlightLine === 3 && "hl")}>
                {"  "}
                <span className="k">&quot;username&quot;</span>
                <span className="p">:</span>{" "}
                <span className="s">&quot;demo@example.com&quot;</span>
                <span className="p">,</span>
              </span>
              <span className={cn("ln", highlightLine === 4 && "hl")}>
                {"  "}
                <span className="k">&quot;password&quot;</span>
                <span className="p">:</span>{" "}
                <span className="s mask">&quot;••••••••••••&quot;</span>
                <span className="p">,</span>
              </span>
              <span className={cn("ln", highlightLine === 5 && "hl")}>
                {"  "}
                <span className="k">&quot;totpSecret&quot;</span>
                <span className="p">:</span>{" "}
                <span className="s mask">&quot;••••••••&quot;</span>
              </span>
              <span className="ln">
                <span className="p">{"}"}</span>
              </span>
            </pre>
          </div>

          {/* Pipeline */}
          <div className="av-pipe">
            <div className="av-lane">
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <span className="av-stage-pill mono-tabular">
              <Cpu className="size-3" />
              Argon2id
            </span>
            <span className="av-stage-pill st2 mono-tabular">
              <Lock className="size-3" />
              XChaCha20-Poly1305
            </span>
          </div>

          {/* Encrypted .vault */}
          <div className="av-cw av-vault-cw">
            <div className="av-cw-bar">
              <FileLock2 className="size-[15px]" />
              <span className="mono-tabular">pribadi.vault</span>
              <span className="flex-1" />
              <span className="av-chip mono-tabular">AZVAULT1</span>
            </div>
            <pre className="av-json">
              <span className="ln">
                <span className="p">{"{"}</span>
              </span>
              <span className="ln">
                {"  "}
                <span className="k">&quot;magic&quot;</span>
                <span className="p">:</span>{" "}
                <span className="s">&quot;AZVAULT1&quot;</span>
                <span className="p">,</span>
              </span>
              <span className="ln">
                {"  "}
                <span className="k">&quot;version&quot;</span>
                <span className="p">:</span> <span className="n">1</span>
                <span className="p">,</span>
              </span>
              <span className="ln">
                {"  "}
                <span className="k">&quot;kdf&quot;</span>
                <span className="p">:</span> <span className="p">{"{"}</span>{" "}
                <span className="k">&quot;alg&quot;</span>
                <span className="p">:</span>{" "}
                <span className="s">&quot;argon2id&quot;</span>
                <span className="p">,</span>{" "}
                <span className="k">&quot;memoryKiB&quot;</span>
                <span className="p">:</span> <span className="n">65536</span>
                <span className="p">,</span>{" "}
                <span className="k">&quot;iterations&quot;</span>
                <span className="p">:</span> <span className="n">3</span>{" "}
                <span className="p">{"}"}</span>
                <span className="p">,</span>
              </span>
              <span className="ln">
                {"  "}
                <span className="k">&quot;cipher&quot;</span>
                <span className="p">:</span>{" "}
                <span className="s">&quot;xchacha20-poly1305&quot;</span>
                <span className="p">,</span>
              </span>
              <span className="ln">
                {"  "}
                <span className="k">&quot;nonceBase64&quot;</span>
                <span className="p">:</span>{" "}
                <span className="s">&quot;{nonceSample}…&quot;</span>
                <span className="p">,</span>
              </span>
              <span className="ln">
                {"  "}
                <span className="k">&quot;ciphertextBase64&quot;</span>
                <span className="p">:</span>{" "}
                <span className="s">&quot;{cipherSample}…&quot;</span>
              </span>
              <span className="ln">
                <span className="p">{"}"}</span>
              </span>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
