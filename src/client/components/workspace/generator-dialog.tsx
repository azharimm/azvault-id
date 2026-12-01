import { Check, Copy, Dices, Eye, EyeOff, RefreshCw, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  AMBIGUOUS_CHARS,
  MAX_PASSPHRASE_WORDS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSPHRASE_WORDS,
  MIN_PASSWORD_LENGTH,
  generatePassphrase,
  generatePassword,
  buildAlphabet,
  type GeneratedSecret,
  type PasswordCharset,
} from "@/lib/security/generator";
import { useClipboard } from "@/lib/vault/clipboard";
import { cn } from "@/lib/utils";

const INPUT_CLASS =
  "w-full rounded-lg border border-paper-border bg-paper-card px-2.5 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600/25 dark:border-vault-border dark:bg-vault-bg dark:focus:border-brand-500";

type Mode = "password" | "passphrase";

const CHARSET_LABELS: Array<{ key: keyof PasswordCharset; label: string }> = [
  { key: "lowercase", label: "a-z" },
  { key: "uppercase", label: "A-Z" },
  { key: "digits", label: "0-9" },
  { key: "symbols", label: "!@#" },
];

function bitsLabel(bits: number): { label: string; tone: string } {
  if (bits >= 100) {
    return {
      label: "Sangat kuat",
      tone: "text-brand-700 dark:text-brand-500",
    };
  }
  if (bits >= 72) {
    return { label: "Kuat", tone: "text-brand-700 dark:text-brand-500" };
  }
  if (bits >= 48) {
    return { label: "Cukup", tone: "text-brass-700 dark:text-brass-400" };
  }
  return { label: "Lemah", tone: "text-red-600 dark:text-red-400" };
}

export function GeneratorDialog({
  open,
  onClose,
  onUse,
}: {
  open: boolean;
  onClose: () => void;
  onUse?: (value: string) => void;
}) {
  const { copy, justCopied } = useClipboard();
  const [mode, setMode] = useState<Mode>("password");
  const [result, setResult] = useState<GeneratedSecret | null>(null);
  const [revealed, setRevealed] = useState(true);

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

  const regenerate = useCallback(() => {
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
    } catch {
      setResult(null);
    }
  }, [
    mode,
    length,
    charset,
    avoidAmbiguous,
    wordCount,
    separator,
    capitalize,
    includeNumber,
  ]);

  useEffect(() => {
    if (open) {
      setRevealed(true);
      regenerate();
    }
  }, [open, regenerate]);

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
  const tone = bitsLabel(bits);
  const copied = justCopied === "Generator";
  const disabled = !charset.lowercase && !charset.uppercase && !charset.digits && !charset.symbols;

  return (
    <div className="fixed inset-0 z-[66] flex items-center justify-center p-3 sm:p-6">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Generator password"
        className="relative flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-paper-border bg-paper-card shadow-2xl dark:border-vault-border dark:bg-vault-card"
      >
        <div className="flex items-center justify-between gap-2 border-b border-paper-border px-4 py-3 dark:border-vault-border">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Dices className="size-4 text-brand-700 dark:text-brand-500" />
            Generator
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-paper-muted hover:bg-paper-rail hover:text-paper-ink dark:text-vault-muted dark:hover:bg-vault-rail dark:hover:text-vault-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 border-b border-paper-border px-3 py-2 dark:border-vault-border">
          {(["password", "passphrase"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setMode(option)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                mode === option
                  ? "bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-400"
                  : "text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink",
              )}
            >
              {option === "password" ? "Password acak" : "Passphrase"}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
          <div className="rounded-xl border border-paper-border bg-paper-bg/60 px-3 py-2.5 dark:border-vault-border dark:bg-vault-bg/50">
            <p className="mono-tabular min-h-[1.5rem] break-all text-sm font-semibold">
              {revealed || !value ? value : "•".repeat(Math.min(value.length, 64))}
            </p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className={cn("text-[11px] font-semibold", tone.tone)}>
                {bits} bit · {tone.label}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setRevealed((current) => !current)}
                  aria-label={revealed ? "Sembunyikan" : "Tampilkan"}
                  className="rounded p-1.5 text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
                >
                  {revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={regenerate}
                  aria-label="Buat ulang"
                  className="rounded p-1.5 text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
                >
                  <RefreshCw className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void copy("Generator", value)}
                  aria-label="Salin"
                  className="rounded p-1.5 text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
                >
                  {copied ? <Check className="size-3.5 text-brand-700 dark:text-brand-500" /> : <Copy className="size-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {mode === "password" ? (
            <>
              <label className="block">
                <span className="flex items-center justify-between text-[11px] font-semibold text-paper-muted dark:text-vault-muted">
                  Panjang
                  <span className="mono-tabular">{length}</span>
                </span>
                <input
                  type="range"
                  min={MIN_PASSWORD_LENGTH}
                  max={MAX_PASSWORD_LENGTH}
                  value={length}
                  onChange={(event) => setLength(Number(event.target.value))}
                  className="mt-2 w-full accent-brand-700 dark:accent-brand-500"
                />
              </label>

              <div className="grid grid-cols-4 gap-1.5">
                {CHARSET_LABELS.map(({ key, label }) => {
                  const active = charset[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setCharset((current) => ({ ...current, [key]: !current[key] }))
                      }
                      className={cn(
                        "mono-tabular rounded-lg border px-1 py-1.5 text-[11px] font-semibold transition-colors",
                        active
                          ? "border-brand-600/50 bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-400"
                          : "border-paper-border text-paper-muted hover:text-paper-ink dark:border-vault-border dark:text-vault-muted dark:hover:text-vault-ink",
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-2 text-xs text-paper-muted dark:text-vault-muted">
                <input
                  type="checkbox"
                  checked={avoidAmbiguous}
                  onChange={(event) => setAvoidAmbiguous(event.target.checked)}
                  className="size-3.5 accent-brand-700"
                />
                Hindari karakter ambigu ({AMBIGUOUS_CHARS.split("").join(" ")})
              </label>

              <p className="text-[10px] text-paper-muted dark:text-vault-muted">
                Alfabet aktif: {alphabetSize} karakter.
              </p>
            </>
          ) : (
            <>
              <label className="block">
                <span className="flex items-center justify-between text-[11px] font-semibold text-paper-muted dark:text-vault-muted">
                  Jumlah kata
                  <span className="mono-tabular">{wordCount}</span>
                </span>
                <input
                  type="range"
                  min={MIN_PASSPHRASE_WORDS}
                  max={MAX_PASSPHRASE_WORDS}
                  value={wordCount}
                  onChange={(event) => setWordCount(Number(event.target.value))}
                  className="mt-2 w-full accent-brand-700 dark:accent-brand-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold text-paper-muted dark:text-vault-muted">
                    Pemisah
                  </span>
                  <select
                    value={separator}
                    onChange={(event) => setSeparator(event.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="-">- (tanda hubung)</option>
                    <option value=" ">spasi</option>
                    <option value="_">_ (garis bawah)</option>
                    <option value=".">. (titik)</option>
                  </select>
                </label>
                <div className="space-y-1.5 pt-5">
                  <label className="flex items-center gap-2 text-xs text-paper-muted dark:text-vault-muted">
                    <input
                      type="checkbox"
                      checked={capitalize}
                      onChange={(event) => setCapitalize(event.target.checked)}
                      className="size-3.5 accent-brand-700"
                    />
                    Kapitalisasi
                  </label>
                  <label className="flex items-center gap-2 text-xs text-paper-muted dark:text-vault-muted">
                    <input
                      type="checkbox"
                      checked={includeNumber}
                      onChange={(event) => setIncludeNumber(event.target.checked)}
                      className="size-3.5 accent-brand-700"
                    />
                    Sisipkan angka
                  </label>
                </div>
              </div>

              <p className="text-[10px] text-paper-muted dark:text-vault-muted">
                Wordlist lokal EFF (1296 kata) · ~10,3 bit per kata.
              </p>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-paper-border px-4 py-3 dark:border-vault-border">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Tutup
          </Button>
          {onUse ? (
            <Button
              size="sm"
              onClick={() => {
                onUse(value);
                onClose();
              }}
              disabled={!value || disabled}
            >
              <Sparkles />
              Gunakan
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => void copy("Generator", value)}
              disabled={!value || disabled}
            >
              <Copy />
              Salin
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}