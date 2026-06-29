import { useState } from "react";
import { api } from "../api";
import type { Anime, JikanSearchResult } from "../types";
import { JikanSearch } from "./JikanSearch";

interface SearchAddProps {
  onAdded: () => void;
}

export function SearchAdd({ onAdded }: SearchAddProps) {
  const [busyMalId, setBusyMalId] = useState<number | null>(null);
  const [added, setAdded] = useState<Anime | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePick = async (result: JikanSearchResult) => {
    setBusyMalId(result.malId);
    setError(null);
    try {
      const anime = await api.addFromJikan(result.malId);
      setAdded(anime);
      onAdded();
    } catch (cause) {
      setError(String(cause));
    } finally {
      setBusyMalId(null);
    }
  };

  return (
    <section className="view">
      <h2>Добавить аниме</h2>
      <p className="hint">Найди тайтл, выбери из результатов. Постер и рейтинг подтянутся сами.</p>
      <JikanSearch onPick={handlePick} busyMalId={busyMalId} />
      {error && <p className="error">{error}</p>}
      {added && <p className="success">Добавлено: {added.titleRu}</p>}
    </section>
  );
}
