import { useEffect, useState } from "react";
import { api } from "../api";
import type { WatchlistEntry } from "../types";

export function Watchlist() {
  const [entries, setEntries] = useState<WatchlistEntry[]>([]);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    void api.listWatchlist().then(setEntries);
  }, []);

  const visible = entries.filter((entry) =>
    entry.titleRu.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <section className="view">
      <h2>Посмотреть позже ({entries.length})</h2>
      <input
        className="filter-input"
        type="search"
        placeholder="Фильтр…"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      <ul className="watchlist">
        {visible.map((entry) => (
          <li key={entry.id}>{entry.titleRu}</li>
        ))}
      </ul>
    </section>
  );
}
