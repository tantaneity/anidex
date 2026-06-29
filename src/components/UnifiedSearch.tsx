import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { formatRating, sourceLangFor } from "../domain";
import { useSettings } from "../settings";
import type { Anime, JikanSearchResult } from "../types";

interface UnifiedSearchProps {
  query: string;
  onQuery: (query: string) => void;
  libraryByMal: Map<number, Anime>;
  onAdded: (anime: Anime) => void;
}

const DEBOUNCE_MS = 500;
const MIN_QUERY_LENGTH = 2;

export function UnifiedSearch({ query, onQuery, libraryByMal, onAdded }: UnifiedSearchProps) {
  const [results, setResults] = useState<JikanSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyMalId, setBusyMalId] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const requestId = useRef(0);
  const { searchLang } = useSettings();

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setResults([]);
      return;
    }
    setLoading(true);
    const current = ++requestId.current;
    const timer = setTimeout(async () => {
      try {
        const found = await api.searchJikan(trimmed, sourceLangFor(searchLang, trimmed));
        if (current === requestId.current) setResults(found);
      } finally {
        if (current === requestId.current) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, searchLang]);

  const handleAdd = async (result: JikanSearchResult) => {
    const existing = libraryByMal.get(result.malId);
    if (existing) {
      onQuery("");
      onAdded(existing);
      return;
    }
    setBusyMalId(result.malId);
    try {
      const anime = await api.addFromJikan(result.malId);
      onQuery("");
      onAdded(anime);
    } finally {
      setBusyMalId(null);
    }
  };

  const showDropdown = open && query.trim().length >= MIN_QUERY_LENGTH;

  return (
    <div className="usearch">
      <div className="usearch__bar">
        <span className="usearch__icon">○</span>
        <input
          type="search"
          placeholder="Search your list, or type to add from MyAnimeList…"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
      </div>

      {showDropdown && (
        <div className="usearch__drop">
          <span className="usearch__drop-head">
            {loading ? "Searching MyAnimeList…" : "Add from MyAnimeList"}
          </span>
          {results.map((result) => {
            const inLibrary = libraryByMal.has(result.malId);
            return (
              <button
                key={result.malId}
                className="usearch__result"
                disabled={busyMalId !== null}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handleAdd(result)}
              >
                {result.imageUrl ? (
                  <img src={result.imageUrl} alt={result.title} loading="lazy" />
                ) : (
                  <div className="usearch__result-ph" />
                )}
                <div className="usearch__result-info">
                  <span className="usearch__result-title">{result.title}</span>
                  <span className="usearch__result-meta">
                    ★ {formatRating(result.score)}
                    {result.year ? ` · ${result.year}` : ""}
                    {result.mediaType ? ` · ${result.mediaType}` : ""}
                  </span>
                </div>
                {inLibrary ? (
                  <span className="usearch__inlib">✓ In library</span>
                ) : (
                  <span className="usearch__add">{busyMalId === result.malId ? "…" : "+"}</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
