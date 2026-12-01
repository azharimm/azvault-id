import {
  Dices,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Plus,
  Save,
  Server,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { GeneratorDialog } from "@/components/workspace/generator-dialog";
import { Button } from "@/components/ui/button";
import type {
  ItemType,
  VaultApiSecretItem,
  VaultItem,
} from "@/lib/crypto/types";
import {
  ITEM_TYPE_LABEL,
  createEmptyItem,
  normalizeItem,
} from "@/lib/vault/items";
import { cn } from "@/lib/utils";

const INPUT_CLASS =
  "w-full rounded-lg border border-paper-border bg-paper-card px-2.5 py-2 text-sm focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600/25 dark:border-vault-border dark:bg-vault-bg dark:focus:border-brand-500";

const TYPE_OPTIONS: Array<{
  value: ItemType;
  label: string;
  icon: typeof KeyRound;
}> = [
  { value: "login", label: "Login", icon: KeyRound },
  { value: "api_secret", label: "API Key", icon: Server },
  { value: "secure_note", label: "Note", icon: FileText },
];

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-paper-muted dark:text-vault-muted">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-[10px] text-paper-muted dark:text-vault-muted">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

export function ItemForm({
  mode,
  initial,
  defaultType = "login",
  onClose,
  onSave,
}: {
  mode: "create" | "edit";
  initial?: VaultItem;
  defaultType?: ItemType;
  onClose: () => void;
  onSave: (item: VaultItem) => void;
}) {
  const [item, setItem] = useState<VaultItem>(() =>
    initial ? structuredClone(initial) : createEmptyItem(defaultType),
  );
  const [tagsInput, setTagsInput] = useState<string>(() =>
    (initial?.tags ?? []).join(", "),
  );
  const [error, setError] = useState<string | null>(null);
  const [genOpen, setGenOpen] = useState(false);
  const [revealedPairs, setRevealedPairs] = useState<Record<number, boolean>>(
    {},
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const switchType = (type: ItemType) => {
    if (item.type === type) return;
    const next = createEmptyItem(type);
    setItem({
      ...next,
      title: item.title,
      tags: item.tags,
      favorite: item.favorite,
      createdAt: item.createdAt,
    });
  };

  const updateCommon = (patch: Partial<VaultItem>) => {
    setItem((current) => ({ ...current, ...patch }) as VaultItem);
  };

  const handleSubmit = () => {
    const title = item.title.trim();
    if (!title) {
      setError("Judul wajib diisi.");
      return;
    }
    const tags = tagsInput
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    onSave(normalizeItem({ ...item, title, tags }));
  };

  const tagsPreview = useMemo(
    () =>
      tagsInput
        .split(",")
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean),
    [tagsInput],
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === "create" ? "Item baru" : "Edit item"}
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-paper-border bg-paper-card shadow-xl dark:border-vault-border dark:bg-vault-card"
      >
        <div className="flex items-center justify-between gap-2 border-b border-paper-border px-4 py-3 dark:border-vault-border">
          <h2 className="text-sm font-bold">
            {mode === "create" ? "Item Baru" : "Edit Item"}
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

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {mode === "create" ? (
            <div className="grid grid-cols-3 gap-1.5">
              {TYPE_OPTIONS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => switchType(value)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition-colors",
                    item.type === value
                      ? "border-brand-600/50 bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-400"
                      : "border-paper-border text-paper-muted hover:text-paper-ink dark:border-vault-border dark:text-vault-muted dark:hover:text-vault-ink",
                  )}
                >
                  <Icon className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-paper-muted dark:text-vault-muted">
              Tipe: {ITEM_TYPE_LABEL[item.type]}
            </p>
          )}

          <Field label="Judul">
            <input
              type="text"
              value={item.title}
              onChange={(event) => updateCommon({ title: event.target.value })}
              placeholder="Contoh: GitHub, AWS Production, Catatan Wi-Fi"
              className={INPUT_CLASS}
              autoFocus
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Tag" hint="Pisahkan dengan koma">
              <input
                type="text"
                value={tagsInput}
                onChange={(event) => setTagsInput(event.target.value)}
                placeholder="dev, cloud"
                className={INPUT_CLASS}
              />
            </Field>
            <div className="flex flex-col">
              {/* Invisible label keeps the control aligned with the Tag input,
                  whose visible hint below would otherwise push it out of line. */}
              <span
                aria-hidden="true"
                className="mb-1 block select-none text-[11px] font-semibold text-transparent"
              >
                Favorit
              </span>
              <label className="flex min-h-[38px] w-full cursor-pointer items-center gap-2 rounded-lg border border-paper-border px-2.5 py-2 text-sm dark:border-vault-border">
                <input
                  type="checkbox"
                  checked={item.favorite}
                  onChange={(event) =>
                    updateCommon({ favorite: event.target.checked })
                  }
                  className="size-3.5 accent-brand-700"
                />
                <Star className="size-3.5 text-brass-500" />
                Favorit
              </label>
            </div>
          </div>

          {item.type === "login" ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Username / Email">
                  <input
                    type="text"
                    value={item.username ?? ""}
                    onChange={(event) =>
                      setItem({ ...item, username: event.target.value })
                    }
                    placeholder="user@example.com"
                    className={cn(INPUT_CLASS, "mono-tabular")}
                    autoComplete="off"
                  />
                </Field>
                <Field label="URL / Domain">
                  <input
                    type="text"
                    value={item.url ?? ""}
                    onChange={(event) =>
                      setItem({ ...item, url: event.target.value })
                    }
                    placeholder="github.com"
                    className={cn(INPUT_CLASS, "mono-tabular")}
                    autoComplete="off"
                  />
                </Field>
              </div>
              <Field label="Password">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={item.password}
                    onChange={(event) =>
                      setItem({ ...item, password: event.target.value })
                    }
                    placeholder="Password akun"
                    className={cn(INPUT_CLASS, "mono-tabular flex-1")}
                    autoComplete="new-password"
                    spellCheck={false}
                  />
                  <button
                    type="button"
                    onClick={() => setGenOpen(true)}
                    aria-label="Generate password"
                    title="Generate password"
                    className="shrink-0 rounded-lg border border-paper-border p-2 text-paper-muted transition-colors hover:border-brand-600/40 hover:text-paper-ink dark:border-vault-border dark:text-vault-muted dark:hover:text-vault-ink"
                  >
                    <Dices className="size-4" />
                  </button>
                </div>
              </Field>
              <Field
                label="2FA Secret (opsional)"
                hint="Base32 atau tempel URI otpauth://totp/..."
              >
                <input
                  type="text"
                  value={item.totpSecret ?? ""}
                  onChange={(event) =>
                    setItem({ ...item, totpSecret: event.target.value })
                  }
                  placeholder="JBSWY3DPEHPK3PXP"
                  className={cn(INPUT_CLASS, "mono-tabular")}
                  autoComplete="off"
                  spellCheck={false}
                />
              </Field>
              <Field label="Catatan">
                <textarea
                  value={item.notes ?? ""}
                  onChange={(event) =>
                    setItem({ ...item, notes: event.target.value })
                  }
                  rows={2}
                  className={INPUT_CLASS}
                  placeholder="Catatan tambahan…"
                />
              </Field>
            </>
          ) : null}

          {item.type === "api_secret" ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Service">
                  <input
                    type="text"
                    value={item.service ?? ""}
                    onChange={(event) =>
                      setItem({ ...item, service: event.target.value })
                    }
                    placeholder="AWS, Stripe, Supabase"
                    className={INPUT_CLASS}
                  />
                </Field>
                <Field label="Environment">
                  <select
                    value={item.environment ?? "prod"}
                    onChange={(event) =>
                      setItem({
                        ...item,
                        environment: event.target
                          .value as VaultApiSecretItem["environment"],
                      })
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="prod">PROD</option>
                    <option value="staging">STAGING</option>
                    <option value="dev">DEV</option>
                  </select>
                </Field>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-paper-muted dark:text-vault-muted">
                    Key / Value
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setItem({
                        ...item,
                        pairs: [...item.pairs, { key: "", value: "" }],
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-500"
                  >
                    <Plus className="size-3" /> Tambah baris
                  </button>
                </div>
                <div className="space-y-1.5">
                  {item.pairs.map((pair, index) => (
                    <div key={index} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={pair.key}
                        onChange={(event) => {
                          const pairs = item.pairs.slice();
                          pairs[index] = { ...pair, key: event.target.value };
                          setItem({ ...item, pairs });
                        }}
                        placeholder="API_KEY"
                        className={cn(INPUT_CLASS, "mono-tabular w-2/5")}
                        spellCheck={false}
                      />
                      <div className="relative min-w-0 flex-1">
                        <input
                          type={revealedPairs[index] ? "text" : "password"}
                          value={pair.value}
                          onChange={(event) => {
                            const pairs = item.pairs.slice();
                            pairs[index] = {
                              ...pair,
                              value: event.target.value,
                            };
                            setItem({ ...item, pairs });
                          }}
                          placeholder="value"
                          className={cn(INPUT_CLASS, "mono-tabular w-full pr-9")}
                          spellCheck={false}
                          autoComplete="off"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedPairs((state) => ({
                              ...state,
                              [index]: !state[index],
                            }))
                          }
                          aria-label={
                            revealedPairs[index]
                              ? "Sembunyikan nilai"
                              : "Tampilkan nilai"
                          }
                          title={
                            revealedPairs[index]
                              ? "Sembunyikan nilai"
                              : "Tampilkan nilai"
                          }
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-paper-muted transition-colors hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
                        >
                          {revealedPairs[index] ? (
                            <EyeOff className="size-3.5" />
                          ) : (
                            <Eye className="size-3.5" />
                          )}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setRevealedPairs({});
                          setItem({
                            ...item,
                            pairs: item.pairs.filter((_, i) => i !== index),
                          });
                        }}
                        aria-label="Hapus baris"
                        className="rounded p-1.5 text-paper-muted hover:text-red-600 dark:text-vault-muted"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <Field label="Catatan">
                <textarea
                  value={item.notes ?? ""}
                  onChange={(event) =>
                    setItem({ ...item, notes: event.target.value })
                  }
                  rows={2}
                  className={INPUT_CLASS}
                />
              </Field>
            </>
          ) : null}

          {item.type === "secure_note" ? (
            <Field label="Isi Catatan">
              <textarea
                value={item.content}
                onChange={(event) =>
                  setItem({ ...item, content: event.target.value })
                }
                rows={8}
                className={cn(INPUT_CLASS, "mono-tabular")}
                placeholder="Teks bebas terenkripsi…"
              />
            </Field>
          ) : null}

          {tagsPreview.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {tagsPreview.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-paper-border px-2 py-0.5 text-[10px] text-paper-muted dark:border-vault-border dark:text-vault-muted"
                >
                  #{tag}
                </span>
              ))}
            </div>
          ) : null}

          {error ? (
            <p className="rounded-lg border border-red-500/30 bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-paper-border px-4 py-3 dark:border-vault-border">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Batal
          </Button>
          <Button size="sm" onClick={handleSubmit}>
            <Save />
            {mode === "create" ? "Simpan Item" : "Simpan Perubahan"}
          </Button>
        </div>
      </div>

      <GeneratorDialog
        open={genOpen}
        onClose={() => setGenOpen(false)}
        onUse={(value) =>
          setItem((current) =>
            current.type === "login" ? { ...current, password: value } : current,
          )
        }
      />
    </div>
  );
}