import { FileLock2, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { CommandPalette } from "@/components/workspace/command-palette";
import { GeneratorDialog } from "@/components/workspace/generator-dialog";
import { ImportExportDialog } from "@/components/workspace/import-export-dialog";
import { ItemDetail } from "@/components/workspace/item-detail";
import { ItemForm } from "@/components/workspace/item-form";
import { ItemList } from "@/components/workspace/item-list";
import { QuickUnlockDialog } from "@/components/workspace/quick-unlock-dialog";
import {
  SidebarNav,
  type NavFilter,
} from "@/components/workspace/sidebar-nav";
import { SyncConflictModal } from "@/components/workspace/sync-conflict-modal";
import { TopBar } from "@/components/workspace/top-bar";
import { WritePermissionBanner } from "@/components/workspace/write-permission-banner";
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
  const [flashItemId, setFlashItemId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [genOpen, setGenOpen] = useState(false);
  const [ioOpen, setIoOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lockConfirmOpen, setLockConfirmOpen] = useState(false);
  const [entering, setEntering] = useState(true);
  const detailPaneRef = useRef<HTMLElement>(null);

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

  useEffect(() => {
    const timer = window.setTimeout(() => setEntering(false), 900);
    return () => window.clearTimeout(timer);
  }, []);

  // Clear a stale selection (e.g. after delete or external change).
  useEffect(() => {
    if (selectedId && !items.some((item) => item.id === selectedId)) {
      setSelectedId(null);
    }
  }, [items, selectedId]);

  useEffect(() => {
    if (detailPaneRef.current) {
      detailPaneRef.current.scrollTop = 0;
    }
  }, [selectedId]);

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

  // Close drawer on Escape.
  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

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
    const isCreate = form?.mode === "create";
    if (form?.mode === "edit") {
      updateItem(item);
    } else {
      addItem(item);
    }
    if (isCreate) {
      setNavFilter("all");
      setTagFilter(null);
      setQuery("");
    }
    setSelectedId(item.id);
    setForm(null);
    setFlashItemId(item.id);
    window.setTimeout(() => setFlashItemId(null), 1700);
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
    <div
      className={cn(
        "av-app",
        entering && "enter",
        dirty && "dirty",
        selected && "show-detail",
      )}
    >
      <TopBar
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenNew={() => openCreate()}
        onOpenDrawer={() => setDrawerOpen(true)}
        onLock={requestLock}
        onOpenGenerator={() => setGenOpen(true)}
      />

      <WritePermissionBanner />

      <div className="av-wbody">
        <aside className="av-side">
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
            onOpenQuickUnlock={() => setPinOpen(true)}
          />
        </aside>

        <ItemList
          items={filtered}
          totalCount={items.length}
          selectedId={selectedId}
          flashItemId={flashItemId}
          onSelect={openItem}
          query={query}
          onQueryChange={setQuery}
          onOpenNew={() => openCreate()}
          hasFilters={hasFilters}
          onClearFilters={clearFilters}
        />

        <section ref={detailPaneRef} className="av-detail">
          {selected ? (
            <ItemDetail
              item={selected}
              onEdit={() => setForm({ mode: "edit", item: selected })}
              onDelete={() => handleDelete(selected.id)}
              onToggleFavorite={() => toggleFavorite(selected.id)}
              onClose={() => setSelectedId(null)}
            />
          ) : (
            <div className="av-d-empty">
              <div className="art">
                <span className="av-tt login" aria-hidden="true">
                  <FileLock2 className="size-7" />
                </span>
              </div>
              <b>{t("workspace.emptyTitle")}</b>
              <p>
                {t("workspace.emptySubtitleBefore")}
                <kbd className="av-kbd">⌘K</kbd>
                {t("workspace.emptySubtitleAfter")}
              </p>
              <button
                type="button"
                onClick={() => openCreate()}
                className="av-btn av-btn-primary av-btn-sm"
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>{t("workspace.newItemBtn")}</span>
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Mobile bottom bar */}
      <nav className="av-bottombar" aria-label={t("sidebar.categories")}>
        <button type="button" onClick={() => setDrawerOpen(true)}>
          <SlidersHorizontal className="size-[18px]" aria-hidden="true" />
          <span>{t("workspace.mobileFilter")}</span>
        </button>
        <button type="button" onClick={() => setPaletteOpen(true)}>
          <Search className="size-[18px]" aria-hidden="true" />
          <span>{t("workspace.mobileSearch")}</span>
        </button>
        <button type="button" className="pri" onClick={() => openCreate()}>
          <span className="bb-ico inline-flex items-center justify-center">
            <Plus className="size-4" aria-hidden="true" />
          </span>
          <span>{t("workspace.mobileNew")}</span>
        </button>
      </nav>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="av-drawer lg:hidden">
          <div
            className="av-dr-bg"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="av-dr-panel">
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
              onOpenQuickUnlock={() => setPinOpen(true)}
              onNavigate={() => setDrawerOpen(false)}
              showMobilePrefs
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

      <QuickUnlockDialog open={pinOpen} onClose={() => setPinOpen(false)} />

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
