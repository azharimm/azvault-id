import { Check, Copy, Dices, Eye, EyeOff, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { SecretText } from "@/components/workspace/secret-text";
import { useI18n } from "@/lib/i18n";
import {
  AMBIGUOUS_CHARS,
  MAX_PASSPHRASE_WORDS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSPHRASE_WORDS,
  MIN_PASSWORD_LENGTH,
  buildAlphabet,
  generatePassphrase,
  generatePassword,
  type GeneratedSecret,
  type PasswordCharset,
} from "@/lib/security/generator";
import { useClipboard } from "@/lib/vault/clipboard";
import { cn } from "@/lib/utils";

type Mode = "password" | "passphrase";

const CHARSET_LABELS: Array<{ key: keyof PasswordCharset; label: string }> = [
  { key: "lowercase", label: "a-z" },
  { key: "uppercase", label: "A-Z" },
  { key: "digits", label: "0-9" },
  { key: "symbols", label: "!@#" },
];

const METER_COLORS = [
  "var(--av-muted)",
  "var(--av-danger)",
  "var(--av-copper)",
  "var(--color-brand-600)",
  "var(--av-primary)",
] as const;

export function GeneratorDialog({
  open,
  onClose,
  onUse,
}: {
  open: boolean;
  onClose: () => void;
  onUse?: (value: string) => void;
}) {
  const { t } = useI18n();
  const { copy } = useClipboard();
  const [mode, setMode] = useState<Mode>("password");
  const [result, setResult] = useState<GeneratedSecret | null>(null);
  const [revealed, setRevealed] = useState(true);
  const [scrambleGen, setScrambleGen] = useState(0);
  const [spinGen, setSpinGen] = useState(0);
  const [copiedDone, setCopiedDone] = useState(false);
  const [shakeKey, setShakeKey] = useState<string | null>(null);

  const [length, setLength] = useState(20);
  const [charset, setCharset] = useState<PasswordCharset>({
    lowercase: true,
    uppercase: true,
    digits: true,
    symbols: true,
  });
  const [avoidAmbiguous, setAvoidAmbiguous] = useState(true);

  const [wordCount, setWordCount] = useState(5);
  const [separator, setSeparator] = useState("-");
  const [capitalize, setCapitalize] = useState(true);
  const [includeNumber, setIncludeNumber] = useState(true);

  const generate = useCallback(
    (animate = false) => {
      try {
        if (mode === "password") {
          setResult(generatePassword({ length, charset, avoidAmbiguous }));
        } else {
          setResult(
            generatePassphrase({
              wordCount,
              separator,
              capitalize,
              includeNumber,
            }),
          );
        }
        if (animate) setScrambleGen((g) => g + 1);
      } catch {
        setResult(null);
      }
    },
    [
      mode,
      length,
      charset,
      avoidAmbiguous,
      wordCount,
      separator,
      capitalize,
      includeNumber,
    ],
  );

  useEffect(() => {
    if (open) {
      setRevealed(true);
      setCopiedDone(false);
      generate(false);
    }
  }, [open, generate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const alphabetSize = useMemo(
    () => buildAlphabet({ length, charset, avoidAmbiguous }).length,
    [length, charset, avoidAmbiguous],
  );

  if (!open) return null;

  const value = result?.value ?? "";
  const bits = result?.bits ?? 0;
  const strengthSegment =
    bits >= 100 ? 4 : bits >= 72 ? 3 : bits >= 48 ? 2 : bits > 0 ? 1 : 0;
  const strengthLabel =
    strengthSegment === 4
      ? t("strength.veryStrong")
      : strengthSegment === 3
        ? t("strength.strong")
        : strengthSegment === 2
          ? t("strength.fair")
          : strengthSegment === 1
            ? t("strength.weak")
            : t("strength.empty");

  const copyLabel = t("itemDetail.password");
  const disabled =
    mode === "password" &&
    !charset.lowercase &&
    !charset.uppercase &&
    !charset.digits &&
    !charset.symbols;

  const lengthPct = `${((length - MIN_PASSWORD_LENGTH) / (MAX_PASSWORD_LENGTH - MIN_PASSWORD_LENGTH)) * 100}%`;
  const wordsPct = `${((wordCount - MIN_PASSPHRASE_WORDS) / (MAX_PASSPHRASE_WORDS - MIN_PASSPHRASE_WORDS)) * 100}%`;

  const toggleCharset = (key: keyof PasswordCharset) => {
    const activeCount = Object.values(charset).filter(Boolean).length;
    if (charset[key] && activeCount === 1) {
      setShakeKey(null);
      requestAnimationFrame(() => setShakeKey(key));
      return;
    }
    setCharset((current) => ({ ...current, [key]: !current[key] }));
    setScrambleGen((g) => g + 1);
  };

  const handleRegenerate = () => {
    setSpinGen((g) => g + 1);
    generate(true);
  };

  const handleCopy = async () => {
    if (!value || disabled) return;
    const ok = await copy(copyLabel, value);
    if (!ok) return;
    setCopiedDone(true);
    window.setTimeout(() => setCopiedDone(false), 1500);
  };

  return (
    <div
      className="av-modal-wrap"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("generator.ariaLabel")}
        className="av-modal gen"
      >
        <div className="av-modal-head">
          <span className="av-tt login" aria-hidden="true">
            <Dices className="size-[17px]" />
          </span>
          <h2>{t("generator.title")}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="av-icon-btn"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="av-modal-body">
          <SegmentedControl
            fullWidth
            value={mode}
            onChange={(next) => {
              setMode(next);
              setScrambleGen((g) => g + 1);
            }}
            options={[
              { value: "password", label: t("generator.passwordTab") },
              { value: "passphrase", label: t("generator.passphraseTab") },
            ]}
          />

          <div className="av-gen-out">
            <div className="av-gen-val">
              <SecretText
                value={value}
                revealed={revealed}
                mask={"•".repeat(Math.min(value.length || 12, 64))}
                scrambleTrigger={scrambleGen}
                scrambleDurationMs={420}
              />
            </div>
            <div className="av-gen-acts">
              <button
                type="button"
                onClick={() => {
                  setRevealed((r) => !r);
                  setScrambleGen((g) => g + 1);
                }}
                aria-label={revealed ? t("common.hide") : t("common.show")}
                className="av-icon-btn"
              >
                {revealed ? (
                  <EyeOff className="size-[15px]" aria-hidden="true" />
                ) : (
                  <Eye className="size-[15px]" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={handleRegenerate}
                aria-label={t("generator.regenerateAria")}
                className={cn(
                  "av-icon-btn av-regen-btn",
                  spinGen > 0 && "spin1",
                )}
                onTransitionEnd={() => setSpinGen(0)}
              >
                <RefreshCw className="size-[15px]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                disabled={!value || disabled}
                className="av-btn av-btn-primary av-btn-sm"
              >
                {copiedDone ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  <Copy className="size-4" aria-hidden="true" />
                )}
                <span>
                  {copiedDone ? t("common.copied") : t("common.copy")}
                </span>
              </button>
            </div>
          </div>

          <div>
            <div className="av-meter" data-s={strengthSegment}>
              <i />
              <i />
              <i />
              <i />
            </div>
            <div
              className="av-meter-row"
              style={
                {
                  "--c": METER_COLORS[strengthSegment],
                } as React.CSSProperties
              }
            >
              <b>{t("generator.bitsLine", { bits, label: strengthLabel })}</b>
              <span />
            </div>
          </div>

          {mode === "password" ? (
            <div key="pw" className="av-gen-opts av-fsec enter">
              <div className="av-field">
                <label className="av-label" htmlFor="av-gen-len">
                  <span>{t("generator.lengthLabel")}</span>
                  <b className="mono-tabular av-num">{length}</b>
                </label>
                <input
                  id="av-gen-len"
                  type="range"
                  className="av-range"
                  min={MIN_PASSWORD_LENGTH}
                  max={MAX_PASSWORD_LENGTH}
                  value={length}
                  onChange={(event) => setLength(Number(event.target.value))}
                  style={{ "--p": lengthPct } as React.CSSProperties}
                />
              </div>

              <div className="av-cs">
                {CHARSET_LABELS.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={charset[key]}
                    onClick={() => toggleCharset(key)}
                    className={cn(shakeKey === key && "av-shake")}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label className="av-check">
                <input
                  type="checkbox"
                  checked={avoidAmbiguous}
                  onChange={(event) => {
                    setAvoidAmbiguous(event.target.checked);
                    setScrambleGen((g) => g + 1);
                  }}
                />
                <span>
                  {t("generator.avoidAmbiguous", {
                    chars: AMBIGUOUS_CHARS.split("").join(" "),
                  })}
                </span>
              </label>

              <p className="av-hint m-0">
                {t("generator.activeAlphabet", { count: alphabetSize })}
              </p>
            </div>
          ) : (
            <div key="pp" className="av-gen-opts av-fsec enter">
              <div className="av-field">
                <label className="av-label" htmlFor="av-gen-words">
                  <span>{t("generator.wordCountLabel")}</span>
                  <b className="mono-tabular av-num">{wordCount}</b>
                </label>
                <input
                  id="av-gen-words"
                  type="range"
                  className="av-range"
                  min={MIN_PASSPHRASE_WORDS}
                  max={MAX_PASSPHRASE_WORDS}
                  value={wordCount}
                  onChange={(event) => setWordCount(Number(event.target.value))}
                  style={{ "--p": wordsPct } as React.CSSProperties}
                />
              </div>

              <div className="av-field">
                <label className="av-label" htmlFor="av-gen-sep">
                  <span>{t("generator.separatorLabel")}</span>
                </label>
                <div className="av-input">
                  <select
                    id="av-gen-sep"
                    value={separator}
                    onChange={(event) => {
                      setSeparator(event.target.value);
                      setScrambleGen((g) => g + 1);
                    }}
                  >
                    <option value="-">{t("generator.sepHyphen")}</option>
                    <option value=" ">{t("generator.sepSpace")}</option>
                    <option value="_">{t("generator.sepUnderscore")}</option>
                    <option value=".">{t("generator.sepDot")}</option>
                  </select>
                </div>
              </div>

              <div className="av-row2">
                <label className="av-check">
                  <input
                    type="checkbox"
                    checked={capitalize}
                    onChange={(event) => {
                      setCapitalize(event.target.checked);
                      setScrambleGen((g) => g + 1);
                    }}
                  />
                  <span>{t("generator.capitalize")}</span>
                </label>
                <label className="av-check">
                  <input
                    type="checkbox"
                    checked={includeNumber}
                    onChange={(event) => {
                      setIncludeNumber(event.target.checked);
                      setScrambleGen((g) => g + 1);
                    }}
                  />
                  <span>{t("generator.includeNumber")}</span>
                </label>
              </div>

              <p className="av-hint m-0">{t("generator.wordlistNote")}</p>
            </div>
          )}
        </div>

        <div className="av-modal-foot">
          <button
            type="button"
            onClick={onClose}
            className="av-btn av-btn-ghost av-btn-sm"
          >
            {t("common.close")}
          </button>
          {onUse ? (
            <button
              type="button"
              onClick={() => {
                onUse(value);
                onClose();
              }}
              disabled={!value || disabled}
              className="av-btn av-btn-primary av-btn-sm"
            >
              <Check className="size-4" aria-hidden="true" />
              <span>{t("generator.useBtn")}</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
