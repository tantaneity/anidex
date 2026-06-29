import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { sourceLangFor } from "../domain";
import { useSettings } from "../settings";
import type { JikanSearchResult } from "../types";

interface JikanSearchProps {
  onPick: (result: JikanSearchResult) => void;
  busyMalId: number | null;
  libraryMalIds?: Set<number>;
}

const DEBOUNCE_MS = 500;
const MIN_QUERY_LENGTH = 2;

export function JikanSearch({ onPick, busyMalId, libraryMalIds }: JikanSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<JikanSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const { searchLang } = useSettings();

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const current = ++requestId.current;
    const timer = setTimeout(async () => {
      try {
        const found = await api.searchJikan(trimmed, sourceLangFor(searchLang, trimmed));
        if (current === requestId.current) {
          setResults(found);
          setError(null);
        }
      } catch (cause) {
        if (current === requestId.current) {
          setError(String(cause));
        }
      } finally {
        if (current === requestId.current) {
          setLoading(false);
        }
      }
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query, searchLang]);

  return (
    <div className="jikan-search">
      <input
        className="jikan-search__input"
        type="search"
        autoFocus
        placeholder="Поиск аниме на MyAnimeList…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {loading && <p className="hint">Ищу…</p>}
      {error && <p className="error">{error}</p>}
      <ul className="jikan-search__results">
        {results.map((result) => (
          <li key={result.malId}>
            <button
              className="jikan-result"
              disabled={busyMalId !== null}
              onClick={() => onPick(result)}
            >
              {result.imageUrl ? (
                <img src={result.imageUrl} alt={result.title} loading="lazy" />
              ) : (
                <div className="jikan-result__placeholder" />
              )}
              <div className="jikan-result__info">
                <span className="jikan-result__title">{result.title}</span>
                {result.titleEnglish && result.titleEnglish !== result.title && (
                  <span className="jikan-result__alt">{result.titleEnglish}</span>
                )}
                <span className="jikan-result__meta">
                  ★ {result.score ?? "—"}
                  {result.episodes ? ` · ${result.episodes} эп.` : ""}
                </span>
              </div>
              {libraryMalIds?.has(result.malId) ? (
                <span className="usearch__inlib">✓ In library</span>
              ) : (
                busyMalId === result.malId && <span className="hint">…</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
