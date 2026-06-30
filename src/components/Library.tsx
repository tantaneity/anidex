import { useMemo, useState } from "react";
import { parseGenres, topGenres } from "../domain";
import { useStatuses } from "../statuses";
import type { Anime } from "../types";
import { AnimeCard } from "./AnimeCard";
import { Hero } from "./Hero";
import { UnifiedSearch } from "./UnifiedSearch";
import { Dropdown } from "./Dropdown";

interface LibraryProps {
  anime: Anime[];
  libraryByMal: Map<number, Anime>;
  onOpen: (anime: Anime) => void;
  onAdded: () => void;
  onManual: () => void;
  onContextMenu: (event: React.MouseEvent, anime: Anime) => void;
}

type SortKey = "rating" | "mine" | "title" | "year";

const ALL_GENRES = "All genres";
const MAX_GENRE_CHIPS = 8;

const SORTS: { key: SortKey; label: string }[] = [
  { key: "rating", label: "Rating ↓" },
  { key: "mine", label: "My rating ↓" },
  { key: "year", label: "Year ↓" },
  { key: "title", label: "Title ↑" },
];

export function Library({
  anime,
  libraryByMal,
  onOpen,
  onAdded,
  onManual,
  onContextMenu,
}: LibraryProps) {
  const { statuses } = useStatuses();
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState(ALL_GENRES);
  const [sort, setSort] = useState<SortKey>("rating");

  const genres = useMemo(() => [ALL_GENRES, ...topGenres(anime, MAX_GENRE_CHIPS)], [anime]);

  const trackingKeys = useMemo(
    () => new Set(statuses.filter((status) => status.tracksEpisodes).map((status) => status.key)),
    [statuses],
  );
  const featured = useMemo(() => pickFeatured(anime, trackingKeys), [anime, trackingKeys]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = anime.filter((item) => {
      const matchesGenre = genre === ALL_GENRES || parseGenres(item.genres).includes(genre);
      const matchesQuery =
        needle === "" ||
        item.titleRu.toLowerCase().includes(needle) ||
        (item.malTitle?.toLowerCase().includes(needle) ?? false);
      return matchesGenre && matchesQuery;
    });
    return filtered.sort(comparator(sort));
  }, [anime, query, genre, sort]);

  return (
    <div className="library">
      <header className="library__head">
        <h1 className="library__title">Library</h1>
        <span className="library__count">{anime.length} titles</span>
        <button className="manual-btn" onClick={onManual}>
          + Manual
        </button>
      </header>

      {featured && <Hero anime={featured} onOpen={onOpen} />}

      <UnifiedSearch
        query={query}
        onQuery={setQuery}
        libraryByMal={libraryByMal}
        onAdded={(anime) => {
          onAdded();
          onOpen(anime);
        }}
      />

      <div className="library__controls">
        <div className="chips">
          {genres.map((option) => (
            <button
              key={option}
              className={genre === option ? "chip chip--active" : "chip"}
              onClick={() => setGenre(option)}
            >
              {option}
            </button>
          ))}
        </div>
        <div className="sort">
          <span>Sort</span>
          <Dropdown
            value={sort}
            options={SORTS.map((option) => ({ value: option.key, label: option.label }))}
            onChange={setSort}
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="hint">Nothing here yet. Import from Excel or add from the search bar.</p>
      ) : (
        <div className="grid">
          {visible.map((item) => (
            <AnimeCard key={item.id} anime={item} onClick={onOpen} onContextMenu={onContextMenu} />
          ))}
        </div>
      )}
    </div>
  );
}

function pickFeatured(collection: Anime[], trackingKeys: Set<string>): Anime | null {
  if (collection.length === 0) return null;
  const watching = collection.filter((item) => trackingKeys.has(item.watchStatus));
  const pool = watching.length > 0 ? watching : collection;
  return pool.reduce((best, item) =>
    (item.globalRating ?? 0) > (best.globalRating ?? 0) ? item : best,
  );
}

function comparator(sort: SortKey): (a: Anime, b: Anime) => number {
  switch (sort) {
    case "mine":
      return (a, b) => (b.myRating ?? 0) - (a.myRating ?? 0);
    case "year":
      return (a, b) => (b.year ?? 0) - (a.year ?? 0);
    case "title":
      return (a, b) => a.titleRu.localeCompare(b.titleRu);
    case "rating":
    default:
      return (a, b) => (b.globalRating ?? 0) - (a.globalRating ?? 0);
  }
}
