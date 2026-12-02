import { FileLock2, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { CommandPalette } from "@/components/workspace/command-palette";
import { GeneratorDialog } from "@/components/workspace/generator-dialog";
import { ImportExportDialog } from "@/components/workspace/import-export-dialog";
import { ItemDetail } from "@/components/workspace/item-detail";
import { ItemForm } from "@/components/workspace/item-form";
import { ItemList } from "@/components/workspace/item-list";
import {
  SidebarNav,
  type NavFilter,
} from "@/components/workspace/sidebar-nav";
import { SyncConflictModal } from "@/components/workspace/sync-conflict-modal";
import { TopBar } from "@/components/workspace/top-bar";
import { WritePermissionBanner } from "@/components/workspace/write-permission-banner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { ItemType, VaultItem } from "@/lib/crypto/types";
import { useI18n } from "@/lib/i18n";
import { collectTags, filterItems } from "@/lib/vault/items";
import { useVault } from "@/lib/vault/provider";
import { cn } from "@/lib/utils";

type FormState =
  | { mode: "create"; defaultType?: ItemType }
  | { mode: "edit"; item: VaultItem };

export function Workspace() {
  const { t } = useI18n();
  const { payload, addItem, updateItem, deleteItem, toggleFavorite, dirty, lockVault } =
    useVault();

  const [navFilter, setNavFilter] = useState<NavFilter>("all");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [genOpen, setGenOpen] = useState(false);
  const [ioOpen, setIoOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lockConfirmOpen, setLockConfirmOpen] = useState(false);

  const items = payload?.items ?? [];

  const filtered = useMemo(
    () => filterItems(items, { query, type: navFilter, tag: tagFilter }),
    [items, query, navFilter, tagFilter],
  );

  const tags = useMemo(() => collectTags(items), [items]);

  const counts = useMemo<Record<NavFilter, number>>(
    () => ({
      all: items.length,
      favorite: items.filter((item) => item.favorite).length,
      login: items.filter((item) => item.type === "login").length,
      api_secret: items.filter((item) => item.type === "api_secret").length,
      secure_note: items.filter((item) => item.type === "secure_note").length,
    }),
    [items],
  );

  const selected = items.find((item) => item.id === selectedId) ?? null;

  // Clear a stale selection (e.g. after delete or external change).
  useEffect(() => {
    if (selectedId && !items.some((item) => item.id === selectedId)) {
      setSelectedId(null);
    }
  }, [items, selectedId]);

  // Cmd/Ctrl + K opens the command palette.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Warn before a full page unload when edits are unsaved.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const hasFilters =
    query.trim() !== "" || navFilter !== "all" || tagFilter !== null;

  const clearFilters = () => {
    setQuery("");
    setNavFilter("all");
    setTagFilter(null);
  };

  const openCreate = (defaultType?: ItemType) =>
    setForm({ mode: "create", defaultType });

  const handleSave = (item: VaultItem) => {
    if (form?.mode === "edit") {
      updateItem(item);
    } else {
      addItem(item);
    }
    setSelectedId(item.id);
    setForm(null);
  };

  const handleDelete = (id: string) => {
    deleteItem(id);
    setSelectedId(null);
  };

  const requestLock = () => {
    if (dirty) {
      setLockConfirmOpen(true);
      return;
    }
    lockVault();
  };

  const openItem = (item: VaultItem) => {
    setSelectedId(item.id);
    setDrawerOpen(false);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-paper-bg text-paper-ink dark:bg-vault-bg dark:text-vault-ink">
      <TopBar
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenNew={() => openCreate()}
        onOpenDrawer={() => setDrawerOpen(true)}
        onLock={requestLock}
        onOpenGenerator={() => setGenOpen(true)}
      />

      <WritePermissionBanner />

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-60 shrink-0 border-r border-paper-border bg-paper-rail/40 lg:block dark:border-vault-border dark:bg-vault-rail/40">
          <SidebarNav
            type={navFilter}
            onTypeChange={(value) => {
              setNavFilter(value);
              setTagFilter(null);
            }}
            tag={tagFilter}
            onTagChange={setTagFilter}
            tags={tags}
            counts={counts}
            onOpenNew={() => openCreate()}
            onOpenImportExport={() => setIoOpen(true)}
          />
        </aside>

        <div
          className={cn(
            "min-h-0 w-full flex-col border-r border-paper-border lg:w-80 lg:shrink-0 dark:border-vault-border",
            selected ? "hidden lg:flex" : "flex",
          )}
        >
          <ItemList
            items={filtered}
            totalCount={items.length}
            selectedId={selectedId}
            onSelect={openItem}
            query={query}
            onQueryChange={setQuery}
            onOpenNew={() => openCreate()}
            hasFilters={hasFilters}
            onClearFilters={clearFilters}
          />
        </div>

        <div
          className={cn(
            "min-h-0 flex-1",
            selected ? "flex" : "hidden lg:flex",
          )}
        >
          {selected ? (
            <ItemDetail
              item={selected}
              onEdit={() => setForm({ mode: "edit", item: selected })}
              onDelete={() => handleDelete(selected.id)}
              onToggleFavorite={() => toggleFavorite(selected.id)}
              onClose={() => setSelectedId(null)}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl border border-brand-500/20 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-500">
                <FileLock2 className="size-7" />
              </span>
              <p className="mt-4 text-sm font-semibold">
                {t("workspace.emptyTitle")}
              </p>
              <p className="mt-1 max-w-xs text-xs text-paper-muted dark:text-vault-muted">
                {t("workspace.emptySubtitleBefore")}
                <kbd className="mono-tabular rounded border border-paper-border px-1 dark:border-vault-border">
                  ⌘K
                </kbd>
                {t("workspace.emptySubtitleAfter")}
              </p>
              <Button size="sm" className="mt-4" onClick={() => openCreate()}>
                <Plus />
                {t("workspace.newItemBtn")}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile bottom bar */}
      <div className="flex items-center gap-1 border-t border-paper-border bg-paper-bg/95 px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:hidden dark:border-vault-border dark:bg-vault-bg/95">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
        >
          <SlidersHorizontal className="size-4" />
          {t("workspace.mobileFilter")}
        </button>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-medium text-paper-muted hover:text-paper-ink dark:text-vault-muted dark:hover:text-vault-ink"
        >
          <Search className="size-4" />
          {t("workspace.mobileSearch")}
        </button>
        <button
          type="button"
          onClick={() => openCreate()}
          className="flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-semibold text-brand-700 dark:text-brand-500"
        >
          <Plus className="size-4" />
          {t("workspace.mobileNew")}
        </button>
      </div>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-[55] lg:hidden">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative flex h-full w-72 max-w-[82%] flex-col bg-paper-bg shadow-xl dark:bg-vault-bg">
            <SidebarNav
              type={navFilter}
              onTypeChange={(value) => {
                setNavFilter(value);
                setTagFilter(null);
              }}
              tag={tagFilter}
              onTagChange={setTagFilter}
              tags={tags}
              counts={counts}
              onOpenNew={() => {
                setDrawerOpen(false);
                openCreate();
              }}
              onOpenImportExport={() => {
                setDrawerOpen(false);
                setIoOpen(true);
              }}
              onNavigate={() => setDrawerOpen(false)}
            />
          </div>
        </div>
      ) : null}

      {paletteOpen ? (
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          items={items}
          onSelect={openItem}
        />
      ) : null}

      <GeneratorDialog open={genOpen} onClose={() => setGenOpen(false)} />

      <ImportExportDialog open={ioOpen} onClose={() => setIoOpen(false)} />

      <SyncConflictModal />

      <ConfirmDialog
        open={lockConfirmOpen}
        title={t("workspace.lockConfirmTitle")}
        description={t("workspace.lockConfirmDesc")}
        confirmLabel={t("workspace.lockConfirmBtn")}
        cancelLabel={t("common.cancel")}
        destructive
        onConfirm={() => {
          setLockConfirmOpen(false);
          lockVault();
        }}
        onClose={() => setLockConfirmOpen(false)}
      />

      {form ? (
        <ItemForm
          mode={form.mode}
          initial={form.mode === "edit" ? form.item : undefined}
          defaultType={form.mode === "create" ? form.defaultType : undefined}
          onClose={() => setForm(null)}
          onSave={handleSave}
        />
      ) : null}
    </div>
  );
}