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
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { CopyMorphButton } from "@/components/ui/copy-morph-button";
import { SecretText } from "@/components/workspace/secret-text";
import { TotpCodeView } from "@/components/workspace/totp-code";
import type { VaultItem } from "@/lib/crypto/types";
import { useI18n } from "@/lib/i18n";
import { ENVIRONMENT_LABEL, toEnvFile } from "@/lib/vault/items";
import { cn } from "@/lib/utils";

const TYPE_ICON = {
  login: KeyRound,
  api_secret: Server,
  secure_note: FileText,
} as const;

function safeHref(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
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
  const { t, locale } = useI18n();
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [revealGen, setRevealGen] = useState<Record<string, number>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [starPop, setStarPop] = useState(false);
  const deletePopRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    setRevealed({});
    setRevealGen({});
    setConfirmDelete(false);
    setStarPop(false);
  }, [item.id]);

  useEffect(() => {
    if (!confirmDelete) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        deletePopRef.current &&
        !deletePopRef.current.contains(event.target as Node)
      ) {
        setConfirmDelete(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConfirmDelete(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [confirmDelete]);

  const toggleReveal = (key: string) => {
    setRevealed((current) => {
      const next = !current[key];
      if (next) {
        setRevealGen((gens) => ({ ...gens, [key]: (gens[key] ?? 0) + 1 }));
      }
      return { ...current, [key]: next };
    });
  };

  const handleFavorite = () => {
    setStarPop(false);
    requestAnimationFrame(() => setStarPop(true));
    onToggleFavorite();
  };

  const Icon = TYPE_ICON[item.type];
  const typeLabel =
    item.type === "login"
      ? t("itemType.login")
      : item.type === "api_secret"
        ? t("itemType.api_secret")
        : t("itemType.secure_note");

  let stagger = 0;
  const nextStyle = () => ({ "--i": stagger++ }) as React.CSSProperties;

  return (
    <div key={item.id} className="av-dv">
      <div className="av-dv-head">
        <button
          type="button"
          onClick={onClose}
          aria-label={t("itemDetail.backAria")}
          className="av-icon-btn av-back-m"
        >
          <ArrowLeft className="size-[18px]" aria-hidden="true" />
        </button>

        <span className={cn("av-tt", item.type)} aria-hidden="true">
          <Icon className="size-6" />
        </span>

        <div className="min-w-0 flex-1">
          <h2>{item.title}</h2>
          <div className="av-dv-meta">
            <span>{typeLabel}</span>
            {item.type === "api_secret" && item.environment ? (
              <span
                className={cn("av-env", item.environment)}
                title={t("itemDetail.envLabel")}
              >
                {ENVIRONMENT_LABEL[item.environment]}
              </span>
            ) : null}
            {item.tags.map((tag) => (
              <span key={tag} className="av-tagchip">
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div className="av-dv-acts">
          <button
            type="button"
            onClick={handleFavorite}
            aria-pressed={item.favorite}
            aria-label={
              item.favorite
                ? t("itemDetail.removeFavAria")
                : t("itemDetail.addFavAria")
            }
            className={cn("av-icon-btn av-star-btn", starPop && "pop")}
          >
            <Star className="size-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onEdit}
            aria-label={t("common.edit")}
            className="av-btn av-btn-outline av-btn-sm"
          >
            <Pencil className="size-4" aria-hidden="true" />
            <span className="av-hide-s">{t("common.edit")}</span>
          </button>

          <span ref={deletePopRef} className="relative">
            <button
              type="button"
              onClick={() => setConfirmDelete((open) => !open)}
              aria-label={t("itemDetail.deleteConfirmYes")}
              aria-expanded={confirmDelete}
              className="av-icon-btn hover:!text-[var(--av-danger)]"
            >
              <Trash2 className="size-[18px]" aria-hidden="true" />
            </button>

            {confirmDelete ? (
              <div className="av-confirm-pop" role="alertdialog">
                <p>{t("itemDetail.deleteConfirm")}</p>
                <div>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="av-btn av-btn-ghost av-btn-sm"
                  >
                    {t("common.cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDelete(false);
                      onDelete();
                    }}
                    className="av-btn av-btn-danger av-btn-sm"
                  >
                    {t("itemDetail.deleteConfirmYes")}
                  </button>
                </div>
              </div>
            ) : null}
          </span>
        </div>
      </div>

      <div className="av-flds">
        {item.type === "login" ? (
          <>
            {item.username ? (
              <div className="av-fld" style={nextStyle()}>
                <div className="av-fld-l">
                  <small>{t("itemDetail.usernameEmail")}</small>
                  <div className="av-fld-v">{item.username}</div>
                </div>
                <div className="av-fld-a">
                  <CopyMorphButton
                    copyLabel={t("itemDetail.username")}
                    value={item.username}
                    ariaLabel={t("itemDetail.copyUsernameAria")}
                  />
                </div>
              </div>
            ) : null}

            {item.password ? (
              <div className="av-fld" style={nextStyle()}>
                <div className="av-fld-l">
                  <small>{t("itemDetail.password")}</small>
                  <div className="av-fld-v mono">
                    <SecretText
                      value={item.password}
                      revealed={!!revealed.password}
                      scrambleTrigger={revealGen.password ?? 0}
                    />
                  </div>
                </div>
                <div className="av-fld-a">
                  <button
                    type="button"
                    onClick={() => toggleReveal("password")}
                    aria-label={
                      revealed.password
                        ? t("itemDetail.hideLabelAria", {
                            label: t("itemDetail.password"),
                          })
                        : t("itemDetail.showLabelAria", {
                            label: t("itemDetail.password"),
                          })
                    }
                    className="av-cp"
                  >
                    {revealed.password ? (
                      <EyeOff className="size-[15px]" aria-hidden="true" />
                    ) : (
                      <Eye className="size-[15px]" aria-hidden="true" />
                    )}
                  </button>
                  <CopyMorphButton
                    copyLabel={t("itemDetail.password")}
                    value={item.password}
                  />
                </div>
              </div>
            ) : null}

            {item.url ? (
              <div className="av-fld" style={nextStyle()}>
                <div className="av-fld-l">
                  <small>{t("itemDetail.url")}</small>
                  <div className="av-fld-v">
                    <a
                      href={safeHref(item.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span>{item.url.replace(/^https?:\/\//i, "")}</span>
                      <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                </div>
                <div className="av-fld-a">
                  <CopyMorphButton
                    copyLabel={t("itemDetail.url")}
                    value={item.url}
                  />
                </div>
              </div>
            ) : null}

            {item.totpSecret ? (
              <TotpCodeView
                secret={item.totpSecret}
                secretRevealed={!!revealed.totp}
                onToggleSecret={() => toggleReveal("totp")}
                staggerIndex={stagger++}
              />
            ) : null}

            {item.notes ? (
              <div className="av-fld" style={nextStyle()}>
                <div className="av-fld-l">
                  <small>{t("itemDetail.notes")}</small>
                  <div className="av-fld-v whitespace-pre-wrap">{item.notes}</div>
                </div>
              </div>
            ) : null}
          </>
        ) : null}

        {item.type === "api_secret" ? (
          <>
            {item.service ? (
              <div className="av-fld" style={nextStyle()}>
                <div className="av-fld-l">
                  <small>{t("itemDetail.service")}</small>
                  <div className="av-fld-v">{item.service}</div>
                </div>
                <div className="av-fld-a">
                  <CopyMorphButton
                    copyLabel={t("itemDetail.service")}
                    value={item.service}
                  />
                </div>
              </div>
            ) : null}

            <div className="av-kv-d" style={nextStyle()}>
              <div className="av-kv-h">
                <span>
                  {t("itemDetail.keyValueCount", {
                    count: item.pairs.filter((p) => p.key).length,
                  })}
                </span>
                <CopyMorphButton
                  copyLabel={t("itemDetail.envLabel")}
                  value={toEnvFile(item)}
                  wideLabel={t("itemDetail.copyAsEnv")}
                  disabled={item.pairs.length === 0}
                />
              </div>

              {item.pairs.length === 0 ? (
                <div className="av-kv-r text-[var(--av-muted)]">
                  {t("itemDetail.noKeys")}
                </div>
              ) : (
                item.pairs.map((pair, index) => {
                  const keyName = pair.key || t("itemDetail.valueFallback");
                  const isRevealed = !!revealed[`pair-${index}`];
                  return (
                    <div key={`${pair.key}-${index}`} className="av-kv-r">
                      <span className="k">{keyName}</span>
                      <span className="v">
                        <SecretText
                          value={pair.value}
                          revealed={isRevealed}
                          mask="••••••••••••"
                          scrambleTrigger={revealGen[`pair-${index}`] ?? 0}
                        />
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleReveal(`pair-${index}`)}
                        aria-label={
                          isRevealed
                            ? t("itemDetail.hideLabelAria", { label: keyName })
                            : t("itemDetail.showLabelAria", { label: keyName })
                        }
                        className="av-icon-btn shrink-0"
                      >
                        {isRevealed ? (
                          <EyeOff className="size-[15px]" aria-hidden="true" />
                        ) : (
                          <Eye className="size-[15px]" aria-hidden="true" />
                        )}
                      </button>
                      <CopyMorphButton copyLabel={keyName} value={pair.value} />
                    </div>
                  );
                })
              )}
            </div>

            {item.notes ? (
              <div className="av-fld" style={nextStyle()}>
                <div className="av-fld-l">
                  <small>{t("itemDetail.notes")}</small>
                  <div className="av-fld-v whitespace-pre-wrap">{item.notes}</div>
                </div>
              </div>
            ) : null}
          </>
        ) : null}

        {item.type === "secure_note" ? (
          <>
            <div className="av-note-h">
              <small className="av-label">{t("itemDetail.noteContent")}</small>
              <span className="av-fld-a">
                <button
                  type="button"
                  onClick={() => toggleReveal("content")}
                  className="av-btn av-btn-ghost av-btn-sm"
                >
                  {revealed.content ? (
                    <>
                      <EyeOff className="size-4" aria-hidden="true" />
                      <span>{t("common.hide")}</span>
                    </>
                  ) : (
                    <>
                      <Eye className="size-4" aria-hidden="true" />
                      <span>{t("common.show")}</span>
                    </>
                  )}
                </button>
                <CopyMorphButton
                  copyLabel={t("itemDetail.noteLabel")}
                  value={item.content}
                  wideLabel={t("itemDetail.copyAll")}
                />
              </span>
            </div>

            <div
              className={cn("av-note-b", !revealed.content && "masked")}
              style={nextStyle()}
            >
              {item.content || t("itemDetail.emptyNote")}
            </div>

            {!revealed.content ? (
              <p className="av-hint m-0">{t("itemDetail.maskedHint")}</p>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="av-dv-foot">
        <span>
          {t("itemDetail.createdAt", {
            date: new Date(item.createdAt).toLocaleDateString(locale, {
              day: "numeric",
              month: "short",
              year: "numeric",
            }),
          })}
        </span>
        <span>
          {t("itemDetail.updatedAt", {
            date: new Date(item.updatedAt).toLocaleDateString(locale, {
              day: "numeric",
              month: "short",
              year: "numeric",
            }),
          })}
        </span>
        <span className="mono-tabular">#{item.id.slice(0, 8)}</span>
      </div>
    </div>
  );
}
