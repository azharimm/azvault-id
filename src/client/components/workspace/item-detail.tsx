import {
  ArrowLeft,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Pencil,
  Server,
  Star,
  Terminal,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { SecretText } from "@/components/workspace/secret-text";
import { TotpCodeView } from "@/components/workspace/totp-code";
import { Button } from "@/components/ui/button";
import type { VaultItem } from "@/lib/crypto/types";
import { useClipboard } from "@/lib/vault/clipboard";
import {
  ENVIRONMENT_LABEL,
  ITEM_TYPE_LABEL,
  toEnvFile,
} from "@/lib/vault/items";
import { cn } from "@/lib/utils";

const TYPE_ICON = {
  login: KeyRound,
  api_secret: Server,
  secure_note: FileText,
} as const;

function safeHref(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

function DetailSection({
  label,
  children,
  action,
}: {
  label: string;
  children: React.ReactNode;
  action?: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-paper-muted dark:text-vault-muted">
          {label}
        </p>
        {action}
      </div>
      {children}
    </div>
  );
}

function RevealRow({
  label,
  value,
  revealed,
  onToggleReveal,
}: {
  label: string;
  value: string;
  revealed: boolean;
  onToggleReveal: () => void;
}) {
  const { copy } = useClipboard();
  return (
    <div className="flex items-center gap-2 rounded-lg border border-paper-border bg-paper-bg/60 px-2.5 py-2 dark:border-vault-border dark:bg-vault-bg/50">
      <div className="min-w-0 flex-1">
        {label ? (
          <p className="text-[10px] font-medium text-paper-muted dark:text-vault-muted">
            {label}
          </p>
        ) : null}
        <SecretText
          value={value}
          revealed={revealed}
          className="text-sm"
        />
      </div>
      <button
        type="button"
        onClick={onToggleReveal}
        aria-label={revealed ? `Sembunyikan ${label}` : `Tampilkan ${label}`}
        className="rounded p-1.5 text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
      >
        {revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
      </button>
      <button
        type="button"
        onClick={() => void copy(label || "Value", value)}
        className="rounded p-1.5 text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
        aria-label={`Salin ${label || "value"}`}
      >
        <KeyRound className="size-3.5" />
      </button>
    </div>
  );
}

export function ItemDetail({
  item,
  onEdit,
  onDelete,
  onToggleFavorite,
  onClose,
}: {
  item: VaultItem;
  onEdit: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
  onClose: () => void;
}) {
  const { copy } = useClipboard();
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setRevealed({});
    setConfirmDelete(false);
  }, [item.id]);

  const toggle = (key: string) =>
    setRevealed((current) => ({ ...current, [key]: !current[key] }));

  const Icon = TYPE_ICON[item.type];

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-paper-bg dark:bg-vault-bg">
      <div className="flex items-start gap-3 border-b border-paper-border px-4 py-4 dark:border-vault-border">
        <button
          type="button"
          onClick={onClose}
          aria-label="Kembali ke daftar"
          className="rounded-lg p-1.5 text-paper-muted hover:text-paper-ink lg:hidden dark:text-vault-muted dark:hover:text-vault-ink"
        >
          <ArrowLeft className="size-4" />
        </button>

        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-brand-500/20 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-500">
          <Icon className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-lg font-bold tracking-tight">
              {item.title}
            </h2>
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label={item.favorite ? "Hapus dari favorit" : "Tandai favorit"}
              className="rounded p-1 text-paper-muted hover:text-brass-600 dark:text-vault-muted dark:hover:text-brass-400"
            >
              <Star
                className={cn(
                  "size-4",
                  item.favorite && "fill-brass-500 text-brass-500",
                )}
              />
            </button>
          </div>
          <p className="mt-0.5 text-[11px] text-paper-muted dark:text-vault-muted">
            {ITEM_TYPE_LABEL[item.type]}
            {item.type === "api_secret" && item.environment
              ? ` · ${ENVIRONMENT_LABEL[item.environment]}`
              : ""}
          </p>
          {item.tags.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {item.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-paper-border px-2 py-0.5 text-[10px] text-paper-muted dark:border-vault-border dark:text-vault-muted"
                >
                  #{tag}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Pencil />
            <span className="hidden sm:inline">Edit</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmDelete(true)}
            className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30"
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      {confirmDelete ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-500/30 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">
          <span>Hapus item ini? Tindakan ini mengubah vault kamu.</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-md px-2 py-1 font-medium hover:bg-white/60 dark:hover:bg-black/20"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-md bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700"
            >
              Ya, hapus
            </button>
          </div>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {item.type === "login" ? (
          <>
            {item.username ? (
              <DetailSection label="Username / Email">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-paper-border bg-paper-bg/60 px-2.5 py-2 dark:border-vault-border dark:bg-vault-bg/50">
                  <span className="mono-tabular truncate text-sm">
                    {item.username}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copy("Username", item.username ?? "")}
                    className="rounded p-1.5 text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
                    aria-label="Salin username"
                  >
                    <KeyRound className="size-3.5" />
                  </button>
                </div>
              </DetailSection>
            ) : null}

            {item.password ? (
              <DetailSection
                label="Password"
                action={
                  <button
                    type="button"
                    onClick={() => toggle("password")}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-500"
                  >
                    {revealed.password ? (
                      <>
                        <EyeOff className="size-3" /> Sembunyikan
                      </>
                    ) : (
                      <>
                        <Eye className="size-3" /> Tampilkan
                      </>
                    )}
                  </button>
                }
              >
                <RevealRow
                  label=""
                  value={item.password}
                  revealed={!!revealed.password}
                  onToggleReveal={() => toggle("password")}
                />
              </DetailSection>
            ) : null}

            {item.url ? (
              <DetailSection label="URL">
                <div className="flex items-center gap-2 rounded-lg border border-paper-border bg-paper-bg/60 px-2.5 py-2 dark:border-vault-border dark:bg-vault-bg/50">
                  <a
                    href={safeHref(item.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mono-tabular min-w-0 flex-1 truncate text-sm text-brand-700 hover:underline dark:text-brand-500"
                  >
                    {item.url}
                  </a>
                  <ExternalLink className="size-3.5 shrink-0 text-paper-muted dark:text-vault-muted" />
                </div>
              </DetailSection>
            ) : null}

            {item.totpSecret ? (
              <DetailSection
                label="Authenticator (TOTP)"
                action={
                  <button
                    type="button"
                    onClick={() => toggle("totp")}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-500"
                  >
                    {revealed.totp ? (
                      <>
                        <EyeOff className="size-3" /> Sembunyikan secret
                      </>
                    ) : (
                      <>
                        <Eye className="size-3" /> Lihat secret
                      </>
                    )}
                  </button>
                }
              >
                <TotpCodeView secret={item.totpSecret} />
                {revealed.totp ? (
                  <p className="mono-tabular mt-1.5 break-all text-[10px] text-paper-muted dark:text-vault-muted">
                    Secret: {item.totpSecret}
                  </p>
                ) : null}
              </DetailSection>
            ) : null}

            {item.notes ? (
              <DetailSection label="Catatan">
                <p className="whitespace-pre-wrap rounded-lg border border-paper-border bg-paper-bg/60 px-2.5 py-2 text-sm dark:border-vault-border dark:bg-vault-bg/50">
                  {item.notes}
                </p>
              </DetailSection>
            ) : null}
          </>
        ) : null}

        {item.type === "api_secret" ? (
          <>
            {item.service ? (
              <DetailSection label="Service">
                <p className="text-sm font-medium">{item.service}</p>
              </DetailSection>
            ) : null}

            <DetailSection
              label={`Key / Value (${item.pairs.filter((p) => p.key).length})`}
              action={
                <button
                  type="button"
                  onClick={() => void copy("Env", toEnvFile(item))}
                  className="inline-flex items-center gap-1 rounded-md border border-paper-border px-2 py-1 text-[11px] font-medium text-paper-muted hover:border-brand-600/40 hover:text-paper-ink dark:border-vault-border dark:text-vault-muted dark:hover:text-vault-ink"
                >
                  <Terminal className="size-3" />
                  Salin sebagai .env
                </button>
              }
            >
              <div className="space-y-1.5">
                {item.pairs.length === 0 ? (
                  <p className="text-xs text-paper-muted dark:text-vault-muted">
                    Belum ada key.
                  </p>
                ) : (
                  item.pairs.map((pair, index) => (
                    <RevealRow
                      key={`${pair.key}-${index}`}
                      label={pair.key || "Value"}
                      value={pair.value}
                      revealed={!!revealed[`pair-${index}`]}
                      onToggleReveal={() => toggle(`pair-${index}`)}
                    />
                  ))
                )}
              </div>
            </DetailSection>

            {item.notes ? (
              <DetailSection label="Catatan">
                <p className="whitespace-pre-wrap rounded-lg border border-paper-border bg-paper-bg/60 px-2.5 py-2 text-sm dark:border-vault-border dark:bg-vault-bg/50">
                  {item.notes}
                </p>
              </DetailSection>
            ) : null}
          </>
        ) : null}

        {item.type === "secure_note" ? (
          <DetailSection
            label="Isi Catatan"
            action={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggle("content")}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-500"
                >
                  {revealed.content ? (
                    <>
                      <EyeOff className="size-3" /> Sembunyikan
                    </>
                  ) : (
                    <>
                      <Eye className="size-3" /> Tampilkan
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void copy("Catatan", item.content)}
                  className="inline-flex items-center gap-1 rounded-md border border-paper-border px-2 py-1 text-[11px] font-medium text-paper-muted hover:border-brand-600/40 hover:text-paper-ink dark:border-vault-border dark:text-vault-muted dark:hover:text-vault-ink"
                >
                  <KeyRound className="size-3" />
                  Salin semua
                </button>
              </div>
            }
          >
            <div
              className={cn(
                "rounded-lg border border-paper-border bg-paper-bg/60 px-3 py-2.5 text-sm transition-all dark:border-vault-border dark:bg-vault-bg/50",
                !revealed.content && "select-none blur-[5px]",
              )}
            >
              <p className="whitespace-pre-wrap">
                {item.content || "Catatan kosong."}
              </p>
            </div>
            {!revealed.content ? (
              <p className="mt-1.5 text-[10px] text-paper-muted dark:text-vault-muted">
                Teks disamarkan secara default. Klik tampilkan untuk membaca.
              </p>
            ) : null}
          </DetailSection>
        ) : null}

        <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-paper-border pt-3 text-[10px] text-paper-muted dark:border-vault-border dark:text-vault-muted">
          <span>Dibuat {new Date(item.createdAt).toLocaleDateString("id-ID")}</span>
          <span>
            Diubah {new Date(item.updatedAt).toLocaleDateString("id-ID")}
          </span>
          <span className="mono-tabular">#{item.id.slice(0, 8)}</span>
        </div>
      </div>
    </div>
  );
}