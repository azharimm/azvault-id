import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Clock,
  Command,
  FileLock2,
  Lock,
  LockKeyhole,
  Search,
} from "lucide-react";
import { useState } from "react";

import { BrandWordmark, Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/vault")({
  component: VaultShell,
});

function VaultShell() {
  const [tab, setTab] = useState<"unlock" | "create">("unlock");

  return (
    <div className="flex min-h-screen flex-col bg-paper-bg text-paper-ink dark:bg-vault-bg dark:text-vault-ink">
      {/* Top bar */}
      <header className="border-b border-paper-border bg-paper-bg/80 backdrop-blur dark:border-vault-border dark:bg-vault-bg/80">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label="Beranda AzVault">
              <BrandWordmark />
            </Link>
            <span className="hidden items-center gap-2 rounded-full border border-paper-border bg-paper-card px-2.5 py-1 text-[11px] text-paper-muted sm:inline-flex dark:border-vault-border dark:bg-vault-card dark:text-vault-muted">
              <FileLock2 className="size-3.5" />
              <span className="mono-tabular">belum ada file .vault</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className="hidden items-center gap-1.5 rounded-lg border border-paper-border bg-paper-card px-2.5 py-1.5 text-xs text-paper-muted md:inline-flex dark:border-vault-border dark:bg-vault-card dark:text-vault-muted"
              title="Command Palette (segera hadir)"
            >
              <Search className="size-3.5" />
              <span className="mono-tabular">Cari</span>
              <kbd className="mono-tabular rounded border border-paper-border px-1 text-[10px] dark:border-vault-border">
                <Command className="inline size-2.5" />K
              </kbd>
            </span>
            <span
              className="hidden items-center gap-1.5 rounded-lg border border-paper-border bg-paper-card px-2.5 py-1.5 text-xs text-paper-muted sm:inline-flex dark:border-vault-border dark:bg-vault-card dark:text-vault-muted"
              title="Auto-lock idle (segera hadir)"
            >
              <Clock className="size-3.5" />
              <span className="mono-tabular">--:--</span>
            </span>
            <ThemeToggle />
            <Button variant="outline" size="sm" disabled title="Terkunci (Phase 2)">
              <Lock />
              Kunci
            </Button>
          </div>
        </div>
      </header>

      {/* Auth shell (Phase 2 will wire the real create/unlock flow) */}
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center text-center">
            <Logo className="size-12 rounded-2xl shadow-sm" />
            <h1 className="mt-4 text-xl font-bold tracking-tight">
              Selamat datang di AzVault
            </h1>
            <p className="mt-1 text-xs text-paper-muted dark:text-vault-muted">
              Brankas sandi lokal &middot; Zero-Knowledge &middot; Tanpa
              langganan
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-paper-border bg-paper-card shadow-sm dark:border-vault-border dark:bg-vault-card">
            <div className="grid grid-cols-2 gap-1 border-b border-paper-border bg-paper-rail/60 p-1 dark:border-vault-border dark:bg-vault-rail">
              {(
                [
                  ["unlock", "Buka File .vault"],
                  ["create", "Buat Vault Baru"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTab(value)}
                  className={cn(
                    "rounded-xl border px-3 py-2 text-xs font-semibold transition-all",
                    tab === value
                      ? "border-paper-border/80 bg-paper-card text-paper-ink shadow-xs dark:border-vault-border dark:bg-vault-card dark:text-vault-ink"
                      : "border-transparent text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-xl border border-brass-500/30 bg-brass-50 px-3.5 py-3 text-xs text-brass-700 dark:bg-brass-700/15 dark:text-brass-400">
                <p className="flex items-center gap-2 font-semibold">
                  <LockKeyhole className="size-3.5" />
                  Phase 2 — Segera Hadir
                </p>
                <p className="mt-1.5 leading-relaxed">
                  Shell PWA aktif. Alur {tab === "unlock" ? "buka vault" : "buat vault"}
                  , derivasi kunci Argon2id, dan enkripsi XChaCha20-Poly1305
                  akan dipasang di Phase 2.
                </p>
              </div>

              <div className="space-y-2 opacity-60">
                <div className="h-10 rounded-xl border border-paper-border bg-paper-bg dark:border-vault-border dark:bg-vault-bg" />
                <div className="h-10 rounded-xl border border-paper-border bg-paper-bg dark:border-vault-border dark:bg-vault-bg" />
                <div className="h-10 rounded-xl bg-brand-700 dark:bg-brand-500" />
              </div>

              <p className="text-center text-[11px] text-paper-muted dark:text-vault-muted">
                Timpa data mockup &middot; semua kontrol dinonaktifkan sampai
                implementasi Phase 2
              </p>
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] text-paper-muted dark:text-vault-muted">
            <Link className="font-medium text-brand-700 hover:underline dark:text-brand-500" to="/">
              &larr; Kembali ke landing page
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
