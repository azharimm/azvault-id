import {
  AtSign,
  Dices,
  Eye,
  EyeOff,
  FileText,
  Globe,
  KeyRound,
  LockKeyhole,
  Pencil,
  Plus,
  Save,
  Server,
  Star,
  Tag,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { GeneratorDialog } from "@/components/workspace/generator-dialog";
import type {
  ItemType,
  VaultApiSecretItem,
  VaultItem,
} from "@/lib/crypto/types";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { scorePassword } from "@/lib/security/strength";
import { createEmptyItem, normalizeItem } from "@/lib/vault/items";
import { cn } from "@/lib/utils";

const TYPE_OPTIONS: Array<{
  value: ItemType;
  labelKey: MessageKey;
  icon: typeof KeyRound;
}> = [
  { value: "login", labelKey: "itemType.login", icon: KeyRound },
  { value: "api_secret", labelKey: "itemType.api_secret", icon: Server },
  { value: "secure_note", labelKey: "itemType.secure_note", icon: FileText },
];

const ENV_OPTIONS: ReadonlyArray<{
  value: NonNullable<VaultApiSecretItem["environment"]>;
  label: string;
}> = [
  { value: "prod", label: "PROD" },
  { value: "staging", label: "STAGING" },
  { value: "dev", label: "DEV" },
];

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
  const { t } = useI18n();
  const [item, setItem] = useState<VaultItem>(() =>
    initial ? structuredClone(initial) : createEmptyItem(defaultType),
  );
  const [tagsInput, setTagsInput] = useState<string>(() =>
    (initial?.tags ?? []).join(", "),
  );
  const [error, setError] = useState<string | null>(null);
  const [shakeGen, setShakeGen] = useState(0);
  const [genOpen, setGenOpen] = useState(false);
  const [pwVisible, setPwVisible] = useState(false);
  const [revealedPairs, setRevealedPairs] = useState<Record<number, boolean>>(
    {},
  );
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    window.setTimeout(() => titleInputRef.current?.focus(), 40);
  }, []);

  useEffect(() => {
    if (genOpen) return;
    const onKeyDown = (event: KeyboardEvent | globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, genOpen]);

  const switchType = (type: ItemType) => {
    if (mode === "edit" || item.type === type) return;
    const next = createEmptyItem(type);
    setItem({
      ...next,
      title: item.title,
      tags: item.tags,
      favorite: item.favorite,
      createdAt: item.createdAt,
    });
  };

  const handleTypeKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (mode === "edit") return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const types: ItemType[] = ["login", "api_secret", "secure_note"];
    const idx = types.indexOf(item.type);
    const nextIdx = (idx + (event.key === "ArrowRight" ? 1 : 2)) % 3;
    switchType(types[nextIdx]);
  };

  const updateCommon = (patch: Partial<VaultItem>) => {
    setItem((current) => ({ ...current, ...patch }) as VaultItem);
  };

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault();
    const title = item.title.trim();
    if (!title) {
      setError(t("itemForm.titleRequired"));
      setShakeGen((g) => g + 1);
      titleInputRef.current?.focus();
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

  const pwStrength =
    item.type === "login" ? scorePassword(item.password).segments : 0;

  const ActiveTypeIcon =
    TYPE_OPTIONS.find((opt) => opt.value === item.type)?.icon ?? KeyRound;

  return (
    <div
      className="av-modal-wrap"
      onClick={(event) => {
        if (event.target === event.currentTarget && !genOpen) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === "create" ? t("itemForm.newAria") : t("itemForm.editAria")}
        className="av-modal form"
      >
        <div className="av-modal-head">
          <span className={cn("av-tt", item.type)} aria-hidden="true">
            {mode === "edit" ? (
              <Pencil className="size-[17px]" />
            ) : (
              <ActiveTypeIcon className="size-[17px]" />
            )}
          </span>
          <h2>
            {mode === "create" ? t("itemForm.newTitle") : t("itemForm.editTitle")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="av-icon-btn"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>
        </div>

        <form
          id="av-item-form"
          className="av-modal-body"
          onSubmit={handleSubmit}
          noValidate
        >
          <div
            className="av-types"
            role="radiogroup"
            onKeyDown={handleTypeKeyDown}
          >
            {TYPE_OPTIONS.map(({ value, labelKey, icon: Icon }) => {
              const checked = item.type === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  disabled={mode === "edit" && !checked}
                  onClick={() => switchType(value)}
                >
                  <span className={cn("av-tt", value)} aria-hidden="true">
                    <Icon className="size-[15px]" />
                  </span>
                  <b>{t(labelKey)}</b>
                </button>
              );
            })}
          </div>

          <div className="av-field">
            <label className="av-label" htmlFor="av-item-title">
              <span>{t("itemForm.titleLabel")}</span>
            </label>
            <div
              key={shakeGen}
              className={cn(
                "av-input",
                error && "bad",
                shakeGen > 0 && "av-shake",
              )}
            >
              <input
                ref={titleInputRef}
                id="av-item-title"
                type="text"
                value={item.title}
                onChange={(event) => {
                  updateCommon({ title: event.target.value });
                  if (error) setError(null);
                }}
                placeholder={t("itemForm.titlePlaceholder")}
              />
            </div>
            {error ? (
              <span className="av-err" role="alert">
                {error}
              </span>
            ) : null}
          </div>

          {item.type === "login" ? (
            <div key="sec-login" className="av-fsec enter">
              <div className="av-g2">
                <div className="av-field">
                  <label className="av-label" htmlFor="av-f-user">
                    <span>{t("itemForm.usernameLabel")}</span>
                  </label>
                  <div className="av-input">
                    <AtSign
                      className="av-in-ico size-[15px]"
                      aria-hidden="true"
                    />
                    <input
                      id="av-f-user"
                      type="text"
                      value={item.username ?? ""}
                      onChange={(event) =>
                        setItem({ ...item, username: event.target.value })
                      }
                      placeholder="demo@example.com"
                      autoComplete="off"
                    />
                  </div>
                </div>

                <div className="av-field">
                  <label className="av-label" htmlFor="av-f-url">
                    <span>{t("itemForm.urlLabel")}</span>
                  </label>
                  <div className="av-input">
                    <Globe
                      className="av-in-ico size-[15px]"
                      aria-hidden="true"
                    />
                    <input
                      id="av-f-url"
                      type="text"
                      value={item.url ?? ""}
                      onChange={(event) =>
                        setItem({ ...item, url: event.target.value })
                      }
                      placeholder="example.com"
                      autoComplete="off"
                    />
                  </div>
                </div>
              </div>

              <div className="av-field">
                <label className="av-label" htmlFor="av-f-pw">
                  <span>{t("itemForm.passwordLabel")}</span>
                </label>
                <div className="av-input mono">
                  <LockKeyhole
                    className="av-in-ico size-[15px]"
                    aria-hidden="true"
                  />
                  <input
                    id="av-f-pw"
                    type={pwVisible ? "text" : "password"}
                    value={item.password}
                    onChange={(event) =>
                      setItem({ ...item, password: event.target.value })
                    }
                    placeholder={t("itemForm.passwordPlaceholder")}
                    autoComplete="new-password"
                    spellCheck={false}
                  />
                  <button
                    type="button"
                    onClick={() => setPwVisible((v) => !v)}
                    aria-label={pwVisible ? t("common.hide") : t("common.show")}
                    className="av-icon-btn shrink-0"
                  >
                    {pwVisible ? (
                      <EyeOff className="size-[15px]" aria-hidden="true" />
                    ) : (
                      <Eye className="size-[15px]" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setGenOpen(true)}
                    aria-label={t("itemForm.generatePassword")}
                    className="av-btn av-btn-outline av-btn-sm -mr-1.5 h-7 shrink-0 text-xs"
                  >
                    <Dices className="size-3.5" aria-hidden="true" />
                    <span className="av-hide-s">
                      {t("itemForm.generatePassword")}
                    </span>
                  </button>
                </div>
                <div className="av-meter sm" data-s={pwStrength}>
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              </div>

              <div className="av-field">
                <label className="av-label" htmlFor="av-f-totp">
                  <span>{t("itemForm.totpLabel")}</span>
                  <small>{t("itemForm.totpHint")}</small>
                </label>
                <div className="av-input mono">
                  <Timer
                    className="av-in-ico size-[15px]"
                    aria-hidden="true"
                  />
                  <input
                    id="av-f-totp"
                    type="text"
                    value={item.totpSecret ?? ""}
                    onChange={(event) =>
                      setItem({ ...item, totpSecret: event.target.value })
                    }
                    placeholder="otpauth://totp/..."
                    autoComplete="off"
                    spellCheck={false}
                  />
                </div>
              </div>

              <div className="av-field">
                <label className="av-label" htmlFor="av-f-notes">
                  <span>{t("itemForm.notesLabel")}</span>
                </label>
                <div className="av-input ta">
                  <textarea
                    id="av-f-notes"
                    rows={2}
                    value={item.notes ?? ""}
                    onChange={(event) =>
                      setItem({ ...item, notes: event.target.value })
                    }
                    placeholder={t("itemForm.notesPlaceholder")}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {item.type === "api_secret" ? (
            <div key="sec-api" className="av-fsec enter">
              <div className="av-g2">
                <div className="av-field">
                  <label className="av-label" htmlFor="av-f-svc">
                    <span>{t("itemForm.serviceLabel")}</span>
                  </label>
                  <div className="av-input">
                    <Server
                      className="av-in-ico size-[15px]"
                      aria-hidden="true"
                    />
                    <input
                      id="av-f-svc"
                      type="text"
                      value={item.service ?? ""}
                      onChange={(event) =>
                        setItem({ ...item, service: event.target.value })
                      }
                      placeholder={t("itemForm.servicePlaceholder")}
                    />
                  </div>
                </div>

                <div className="av-field">
                  <span className="av-label">{t("itemForm.envLabel")}</span>
                  <SegmentedControl
                    fullWidth
                    className="av-envseg"
                    ariaLabel={t("itemForm.envLabel")}
                    value={item.environment ?? "prod"}
                    onChange={(env) => setItem({ ...item, environment: env })}
                    options={ENV_OPTIONS}
                  />
                </div>
              </div>

              <div className="av-field">
                <span className="av-label">{t("itemForm.keyValueLabel")}</span>
                <div className="av-kv">
                  {item.pairs.map((pair, index) => (
                    <div key={index} className="av-kvr">
                      <div className="av-input mono">
                        <input
                          type="text"
                          value={pair.key}
                          onChange={(event) => {
                            const pairs = item.pairs.slice();
                            pairs[index] = {
                              ...pair,
                              key: event.target.value,
                            };
                            setItem({ ...item, pairs });
                          }}
                          placeholder={t("itemForm.keyPlaceholder")}
                          spellCheck={false}
                        />
                      </div>
                      <div className="av-input mono">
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
                          placeholder={t("itemForm.valuePlaceholder")}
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
                              ? t("itemForm.hideValueAria")
                              : t("itemForm.showValueAria")
                          }
                          className="av-icon-btn -mr-1.5 size-7 shrink-0"
                        >
                          {revealedPairs[index] ? (
                            <EyeOff className="size-[14px]" aria-hidden="true" />
                          ) : (
                            <Eye className="size-[14px]" aria-hidden="true" />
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
                        aria-label={t("itemForm.removeRowAria")}
                        className="av-icon-btn hover:!text-[var(--av-danger)]"
                      >
                        <Trash2 className="size-[15px]" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setItem({
                      ...item,
                      pairs: [...item.pairs, { key: "", value: "" }],
                    })
                  }
                  className="av-btn av-btn-ghost av-btn-sm av-addrow"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{t("itemForm.addRow")}</span>
                </button>
              </div>

              <div className="av-field">
                <label className="av-label" htmlFor="av-f-api-notes">
                  <span>{t("itemForm.notesLabel")}</span>
                </label>
                <div className="av-input ta">
                  <textarea
                    id="av-f-api-notes"
                    rows={2}
                    value={item.notes ?? ""}
                    onChange={(event) =>
                      setItem({ ...item, notes: event.target.value })
                    }
                    placeholder={t("itemForm.notesPlaceholder")}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {item.type === "secure_note" ? (
            <div key="sec-note" className="av-fsec enter">
              <div className="av-field">
                <label className="av-label" htmlFor="av-f-note">
                  <span>{t("itemForm.noteContentLabel")}</span>
                </label>
                <div className="av-input ta mono">
                  <textarea
                    id="av-f-note"
                    rows={6}
                    value={item.content}
                    onChange={(event) =>
                      setItem({ ...item, content: event.target.value })
                    }
                    placeholder={t("itemForm.noteContentPlaceholder")}
                  />
                </div>
              </div>
            </div>
          ) : null}

          <div className="av-g2 av-tagrow">
            <div className="av-field">
              <label className="av-label" htmlFor="av-f-tags">
                <span>{t("itemForm.tagsLabel")}</span>
                <small>{t("itemForm.tagsHint")}</small>
              </label>
              <div className="av-input">
                <Tag className="av-in-ico size-[15px]" aria-hidden="true" />
                <input
                  id="av-f-tags"
                  type="text"
                  value={tagsInput}
                  onChange={(event) => setTagsInput(event.target.value)}
                  placeholder={t("itemForm.tagsPlaceholder")}
                />
              </div>
            </div>

            <label className="av-favtoggle">
              <button
                type="button"
                role="switch"
                aria-checked={item.favorite}
                onClick={() => updateCommon({ favorite: !item.favorite })}
                className="av-switch"
              />
              <Star className="size-[15px]" aria-hidden="true" />
              <span>{t("itemForm.favorite")}</span>
            </label>
          </div>

          {tagsPreview.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {tagsPreview.map((tag) => (
                <span key={tag} className="av-tagchip">
                  #{tag}
                </span>
              ))}
            </div>
          ) : null}
        </form>

        <div className="av-modal-foot">
          <button
            type="button"
            onClick={onClose}
            className="av-btn av-btn-ghost av-btn-sm"
          >
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            form="av-item-form"
            className="av-btn av-btn-primary av-btn-sm"
          >
            <Save className="size-4" aria-hidden="true" />
            <span>
              {mode === "create"
                ? t("itemForm.saveItem")
                : t("itemForm.saveChanges")}
            </span>
          </button>
        </div>
      </div>

      <GeneratorDialog
        open={genOpen}
        onClose={() => setGenOpen(false)}
        onUse={(value) => {
          setItem((current) =>
            current.type === "login" ? { ...current, password: value } : current,
          );
          setPwVisible(true);
        }}
      />
    </div>
  );
}
