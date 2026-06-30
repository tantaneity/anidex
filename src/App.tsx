import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import { api } from "./api";
import { useAnimeList } from "./hooks/useAnimeList";
import { Sidebar } from "./components/Sidebar";
import type { Filter, NavView, SidebarCounts } from "./components/Sidebar";
import { Library } from "./components/Library";
import { AnimeDetail } from "./components/AnimeDetail";
import { TierList } from "./components/TierList";
import { OpeningsView } from "./components/OpeningsView";
import { AchievementsView } from "./components/AchievementsView";
import { StatsView } from "./components/StatsView";
import { AddModal } from "./components/AddModal";
import { ImportModal } from "./components/ImportModal";
import { Settings } from "./components/Settings";
import { UpdateBanner } from "./components/UpdateBanner";
import { ContextMenu } from "./components/ContextMenu";
import type { MenuItem } from "./components/ContextMenu";
import { pipelineOf, PIPELINE_STAGES } from "./domain";
import { useStatuses } from "./statuses";
import type { Anime, LinkProgress, WatchStatusDef } from "./types";

export default function App() {
  const { anime, loading, error, refresh, patchAnime } = useAnimeList();
  const { statuses } = useStatuses();
  const [view, setView] = useState<NavView>("library");
  const [filter, setFilter] = useState<Filter>({ kind: "all" });
  const [selected, setSelected] = useState<Anime | null>(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [linking, setLinking] = useState<LinkProgress | null>(null);
  const [menu, setMenu] = useState<{ anime: Anime; x: number; y: number } | null>(null);
  const linkingRef = useRef(false);

  const runAutoLink = useCallback(async () => {
    if (linkingRef.current) return;
    linkingRef.current = true;
    let unlisten: (() => void) | undefined;
    try {
      unlisten = await api.onLinkProgress((progress) => {
        setLinking(progress);
        if (progress.anime) patchAnime(progress.anime);
      });
      await api.autoLinkAll();
    } finally {
      unlisten?.();
      linkingRef.current = false;
      setLinking(null);
    }
  }, [patchAnime]);

  useEffect(() => {
    void runAutoLink();
  }, [runAutoLink]);

  const handleImported = useCallback(() => {
    void refresh().then(() => runAutoLink());
  }, [refresh, runAutoLink]);

  const handleRelink = useCallback(async () => {
    await api.resetLinks();
    await refresh();
    void runAutoLink();
  }, [refresh, runAutoLink]);

  const handleAddOpen = useCallback(
    (created: Anime) => {
      void refresh();
      setSelected(created);
    },
    [refresh],
  );

  const openMenu = useCallback((event: React.MouseEvent, target: Anime) => {
    event.preventDefault();
    setMenu({ anime: target, x: event.clientX, y: event.clientY });
  }, []);

  const menuItems = useCallback(
    (target: Anime): MenuItem[] => [
      { label: "Open", onClick: () => setSelected(target) },
      { label: "", onClick: () => {}, divider: true },
      ...statuses.map((meta) => ({
        label: `${target.watchStatus === meta.key ? "● " : ""}${meta.label}`,
        onClick: () => {
          void api.setWatchStatus(target.id, meta.key);
          patchAnime({ ...target, watchStatus: meta.key });
        },
      })),
      { label: "", onClick: () => {}, divider: true },
      {
        label: "Delete",
        danger: true,
        onClick: () => {
          void api.deleteAnime(target.id).then(refresh);
        },
      },
    ],
    [patchAnime, refresh, statuses],
  );

  const counts = useMemo<SidebarCounts>(() => buildCounts(anime, statuses), [anime, statuses]);
  const filtered = useMemo(() => applyFilter(anime, filter), [anime, filter]);
  const libraryByMal = useMemo(() => {
    const map = new Map<number, Anime>();
    for (const item of anime) {
      if (item.malId != null) map.set(item.malId, item);
    }
    return map;
  }, [anime]);

  const handleFilter = (next: Filter) => {
    setFilter(next);
    setView("library");
  };

  return (
    <div className="app">
      <UpdateBanner />
      <Sidebar view={view} filter={filter} counts={counts} onView={setView} onFilter={handleFilter} />

      <main className="main">
        {loading && <p className="hint">Loading…</p>}
        {error && <p className="error">{error}</p>}

        {!loading && !error && view === "library" && (
          <Library
            anime={filtered}
            libraryByMal={libraryByMal}
            onOpen={setSelected}
            onAdded={refresh}
            onManual={() => setAdding(true)}
            onContextMenu={openMenu}
          />
        )}
        {!loading && view === "tier" && <TierList anime={anime} onOpen={setSelected} />}
        {!loading && view === "openings" && <OpeningsView />}
        {!loading && view === "achievements" && <AchievementsView />}
        {!loading && view === "stats" && <StatsView anime={anime} />}
        {view === "settings" && (
          <Settings onImport={() => setImporting(true)} onRelink={handleRelink} />
        )}
      </main>

      {selected && <AnimeDetail anime={selected} onClose={() => setSelected(null)} onChanged={refresh} />}
      {adding && (
        <AddModal
          onClose={() => setAdding(false)}
          onAdded={handleAddOpen}
          libraryMalIds={new Set(libraryByMal.keys())}
        />
      )}
      {importing && <ImportModal onClose={() => setImporting(false)} onImported={handleImported} />}

      {menu && (
        <ContextMenu x={menu.x} y={menu.y} items={menuItems(menu.anime)} onClose={() => setMenu(null)} />
      )}

      {linking && linking.total > 0 && (
        <div className="link-toast">
          <div className="link-toast__row">
            <span className="link-toast__spinner" />
            <span>
              Pulling posters… {linking.done}/{linking.total}
            </span>
          </div>
          <div className="link-toast__bar">
            <div
              className="link-toast__fill"
              style={{ width: `${(linking.done / linking.total) * 100}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function buildCounts(anime: Anime[], statuses: WatchStatusDef[]): SidebarCounts {
  const watch: Record<string, number> = Object.fromEntries(statuses.map((meta) => [meta.key, 0]));
  const pipeline = Object.fromEntries(
    PIPELINE_STAGES.map((meta) => [meta.key, 0]),
  ) as SidebarCounts["pipeline"];

  for (const item of anime) {
    watch[item.watchStatus] = (watch[item.watchStatus] ?? 0) + 1;
    pipeline[pipelineOf(item)] += 1;
  }
  return { total: anime.length, watch, pipeline };
}

function applyFilter(anime: Anime[], filter: Filter): Anime[] {
  switch (filter.kind) {
    case "watch":
      return anime.filter((item) => item.watchStatus === filter.value);
    case "pipeline":
      return anime.filter((item) => pipelineOf(item) === filter.value);
    case "all":
    default:
      return anime;
  }
}
