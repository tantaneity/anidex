import { useMemo, useState } from "react";
import "./App.css";
import { useAnimeList } from "./hooks/useAnimeList";
import { AnimeCard } from "./components/AnimeCard";
import { AnimeDetail } from "./components/AnimeDetail";
import { SearchAdd } from "./components/SearchAdd";
import { ImportPanel } from "./components/ImportPanel";
import { Watchlist } from "./components/Watchlist";
import type { Anime } from "./types";

type View = "collection" | "add" | "import" | "watchlist";

const ALL_STATUSES = "Все статусы";

const NAV: { view: View; label: string }[] = [
  { view: "collection", label: "Коллекция" },
  { view: "watchlist", label: "Посмотреть позже" },
  { view: "add", label: "Добавить" },
  { view: "import", label: "Импорт" },
];

export default function App() {
  const { anime, loading, error, refresh } = useAnimeList();
  const [view, setView] = useState<View>("collection");
  const [selected, setSelected] = useState<Anime | null>(null);

  return (
    <div className="app">
      <aside className="sidebar">
        <h1 className="brand">anidex</h1>
        <nav>
          {NAV.map((item) => (
            <button
              key={item.view}
              className={view === item.view ? "nav nav--active" : "nav"}
              onClick={() => setView(item.view)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="main">
        {view === "collection" && (
          <Collection
            anime={anime}
            loading={loading}
            error={error}
            onOpen={setSelected}
          />
        )}
        {view === "watchlist" && <Watchlist />}
        {view === "add" && <SearchAdd onAdded={refresh} />}
        {view === "import" && <ImportPanel onImported={refresh} />}
      </main>

      {selected && (
        <AnimeDetail
          anime={selected}
          onClose={() => setSelected(null)}
          onChanged={refresh}
        />
      )}
    </div>
  );
}

interface CollectionProps {
  anime: Anime[];
  loading: boolean;
  error: string | null;
  onOpen: (anime: Anime) => void;
}

function Collection({ anime, loading, error, onOpen }: CollectionProps) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(ALL_STATUSES);

  const statuses = useMemo(() => {
    const unique = new Set<string>();
    anime.forEach((item) => item.status && unique.add(item.status));
    return [ALL_STATUSES, ...[...unique].sort()];
  }, [anime]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return anime.filter((item) => {
      const matchesStatus = status === ALL_STATUSES || item.status === status;
      const matchesSearch =
        needle === "" ||
        item.titleRu.toLowerCase().includes(needle) ||
        (item.malTitle?.toLowerCase().includes(needle) ?? false);
      return matchesStatus && matchesSearch;
    });
  }, [anime, search, status]);

  if (loading) {
    return <p className="hint">Загрузка…</p>;
  }
  if (error) {
    return <p className="error">{error}</p>;
  }
  if (anime.length === 0) {
    return (
      <p className="hint">
        Коллекция пуста. Импортируй из Excel или добавь через поиск.
      </p>
    );
  }

  return (
    <section className="view">
      <div className="collection__toolbar">
        <input
          className="filter-input"
          type="search"
          placeholder="Поиск по коллекции…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          {statuses.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <span className="collection__count">{visible.length}</span>
      </div>

      <div className="anime-grid">
        {visible.map((item) => (
          <AnimeCard key={item.id} anime={item} onClick={onOpen} />
        ))}
      </div>
    </section>
  );
}
