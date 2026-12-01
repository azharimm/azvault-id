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
import { ThemeToggle } from "@/components/theme-toggle";
import { REPO_URL, SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

const features = [
  {
    icon: HardDrive,
    title: "Local-First",
    body: "Data utama selalu tinggal di perangkat kamu. Tidak ada server yang menyimpan sandi, tidak ada langganan.",
  },
  {
    icon: ShieldCheck,
    title: "Zero-Knowledge",
    body: "Master password dan kunci dekripsi tidak pernah keluar dari browser. Kalau lupa, tidak ada reset akun.",
  },
  {
    icon: KeyRound,
    title: "Login, API Key & Note",
    body: "Tiga tipe item inti: kredensial login, pasangan API key/env (salin sebagai .env), dan catatan aman.",
  },
  {
    icon: Timer,
    title: "Built-in TOTP (2FA)",
    body: "Authenticator 2FA bawaan dengan kode 6-digit live dan countdown 30 detik. Tanpa aplikasi tambahan.",
  },
  {
    icon: RefreshCw,
    title: "Generator & BYOS Sync",
    body: "Generator password/passphrase, plus sinkronisasi lewat cloud pribadi kamu (iCloud, Drive, Dropbox, Syncthing).",
  },
  {
    icon: Upload,
    title: "Import & Export",
    body: "Migrasi mulus dari 1Password, Bitwarden, dan Chrome/Firefox, lalu export terenkripsi atau terbuka berkonfirmasi.",
  },
] as const;

const securityPoints = [
  "Argon2id (memori \u2265 64 MB, iterasi \u2265 3)",
  "AEAD XChaCha20-Poly1305",
  "Atomic write: .tmp \u2192 fsync \u2192 rename",
  "Auto-lock idle + clipboard auto-clear 30 detik",
] as const;

function LandingPage() {
  return (
    <div className="min-h-screen bg-paper-bg text-paper-ink dark:bg-vault-bg dark:text-vault-ink">
      <header className="sticky top-0 z-40 border-b border-paper-border/80 bg-paper-bg/80 backdrop-blur dark:border-vault-border/80 dark:bg-vault-bg/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-6">
          <Link to="/" aria-label="Beranda AzVault">
            <BrandWordmark />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-paper-muted md:flex dark:text-vault-muted">
            <a className="transition-colors hover:text-paper-ink dark:hover:text-vault-ink" href="#fitur">
              Fitur
            </a>
            <a className="transition-colors hover:text-paper-ink dark:hover:text-vault-ink" href="#keamanan">
              Keamanan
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
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild>
              <Link to="/vault">
                Buka Vault
                <ArrowRight />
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
          <div className="mx-auto flex max-w-4xl flex-col items-center px-6 pt-20 pb-24 text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-700/20 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:border-brand-500/25 dark:bg-brand-900/30 dark:text-brand-500">
              <Sparkles className="size-3.5" />
              MIT &middot; Local-First &middot; Zero-Knowledge
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-balance sm:text-5xl md:text-6xl">
              Brankas sandi kamu, sepenuhnya di perangkat kamu.
            </h1>
            <p className="mt-6 max-w-2xl text-base text-paper-muted text-pretty sm:text-lg dark:text-vault-muted">
              AzVault adalah password manager open-source yang ringan: enkripsi
              penuh di sisi klien, data tersimpan sebagai file{" "}
              <span className="mono-tabular">.vault</span> di cloud pribadi kamu,
              tanpa akun, tanpa langganan.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to="/vault">
                  Buka Vault
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href={REPO_URL} target="_blank" rel="noreferrer">
                  <GithubMark />
                  Lihat di GitHub
                </a>
              </Button>
            </div>
            <p className="mt-5 text-xs text-paper-muted dark:text-vault-muted">
              Berjalan offline sebagai PWA &middot; Tanpa biaya &middot; Tanpa
              pelacakan
            </p>
          </div>
        </section>

        {/* Features */}
        <section id="fitur" className="mx-auto max-w-6xl px-6 pb-24">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Semua yang kamu butuhkan, tanpa kompromi.
            </h2>
            <p className="mt-3 text-paper-muted dark:text-vault-muted">
              Fitur inti MVP v1.0 dirancang untuk alur cepat: buka, cari, dan
              salin dalam hitungan detik.
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="rounded-2xl border border-paper-border bg-paper-card p-6 shadow-sm transition-colors dark:border-vault-border dark:bg-vault-card"
              >
                <span className="inline-flex size-10 items-center justify-center rounded-xl border border-brand-700/20 bg-brand-50 text-brand-700 dark:border-brand-500/20 dark:bg-brand-900/30 dark:text-brand-500">
                  <feature.icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold">{feature.title}</h3>
                <p className="mt-1.5 text-sm text-paper-muted dark:text-vault-muted">
                  {feature.body}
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
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 md:grid-cols-2 md:items-center">
            <div>
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-brass-700 dark:text-brass-400">
                <Fingerprint className="size-4" />
                Bagaimana keamanannya?
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                Kriptografi kelas industri, transparan &amp; dapat diaudit.
              </h2>
              <p className="mt-4 text-paper-muted dark:text-vault-muted">
                Seluruh proses enkripsi berjalan di browser kamu. Format file{" "}
                <span className="mono-tabular">.vault</span> terbuka dan
                terdokumentasi, jadi siapa pun bisa memverifikasinya.
              </p>
              <ul className="mt-6 space-y-2.5">
                {securityPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm">
                    <Check className="mt-0.5 size-4 shrink-0 text-brand-700 dark:text-brand-500" />
                    <span className="mono-tabular text-[13px]">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-paper-border bg-paper-card p-6 shadow-sm dark:border-vault-border dark:bg-vault-card">
              <pre className="mono-tabular overflow-x-auto text-[12.5px] leading-relaxed text-paper-muted dark:text-vault-muted">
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
        <section className="mx-auto max-w-4xl px-6 py-24 text-center">
          <Logo className="mx-auto size-12 rounded-2xl shadow-sm" />
          <h2 className="mt-6 text-3xl font-bold tracking-tight text-balance">
            Siap mengunci sandi kamu di perangkat sendiri?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-paper-muted dark:text-vault-muted">
            Buat vault baru atau buka file{" "}
            <span className="mono-tabular">.vault</span> yang sudah ada. Tanpa
            daftar akun, tanpa email.
          </p>
          <div className="mt-8 flex justify-center">
            <Button asChild size="lg">
              <Link to="/vault">
                Mulai Sekarang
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
