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
import { StatsView } from "./components/StatsView";
import { AddModal } from "./components/AddModal";
import { ImportModal } from "./components/ImportModal";
import { pipelineOf, PIPELINE_STAGES, WATCH_STATUSES } from "./domain";
import type { Anime, LinkProgress } from "./types";

export default function App() {
  const { anime, loading, error, refresh, patchAnime } = useAnimeList();
  const [view, setView] = useState<NavView>("library");
  const [filter, setFilter] = useState<Filter>({ kind: "all" });
  const [selected, setSelected] = useState<Anime | null>(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [linking, setLinking] = useState<LinkProgress | null>(null);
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

  const counts = useMemo<SidebarCounts>(() => buildCounts(anime), [anime]);
  const filtered = useMemo(() => applyFilter(anime, filter), [anime, filter]);

  const handleFilter = (next: Filter) => {
    setFilter(next);
    setView("library");
  };

  return (
    <div className="app">
      <Sidebar view={view} filter={filter} counts={counts} onView={setView} onFilter={handleFilter} />

      <main className="main">
        {loading && <p className="hint">Loading…</p>}
        {error && <p className="error">{error}</p>}

        {!loading && !error && view === "library" && (
          <Library anime={filtered} onOpen={setSelected} onAdded={refresh} onManual={() => setAdding(true)} />
        )}
        {!loading && view === "tier" && <TierList anime={anime} onOpen={setSelected} />}
        {!loading && view === "openings" && <OpeningsView />}
        {!loading && view === "stats" && (
          <StatsView anime={anime} onImport={() => setImporting(true)} onRelink={handleRelink} />
        )}
      </main>

      {selected && <AnimeDetail anime={selected} onClose={() => setSelected(null)} onChanged={refresh} />}
      {adding && <AddModal onClose={() => setAdding(false)} onAdded={refresh} />}
      {importing && <ImportModal onClose={() => setImporting(false)} onImported={handleImported} />}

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

function buildCounts(anime: Anime[]): SidebarCounts {
  const watch = Object.fromEntries(WATCH_STATUSES.map((meta) => [meta.key, 0])) as SidebarCounts["watch"];
  const pipeline = Object.fromEntries(
    PIPELINE_STAGES.map((meta) => [meta.key, 0]),
  ) as SidebarCounts["pipeline"];

  for (const item of anime) {
    watch[item.watchStatus] += 1;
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
