import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import type { Opening } from "../types";
import { TrackForm } from "./TrackForm";

export function OpeningsView() {
  const [openings, setOpenings] = useState<Opening[]>([]);
  const [filter, setFilter] = useState("");

  const reload = () => void api.listOpenings().then(setOpenings);

  useEffect(() => {
    reload();
  }, []);

  const remove = async (id: number) => {
    await api.deleteTrack("opening", id);
    reload();
  };

  const grouped = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const matched = openings.filter(
      (opening) =>
        needle === "" ||
        opening.animeTitle.toLowerCase().includes(needle) ||
        opening.name.toLowerCase().includes(needle),
    );
    const groups = new Map<string, Opening[]>();
    for (const opening of matched) {
      const list = groups.get(opening.animeTitle) ?? [];
      list.push(opening);
      groups.set(opening.animeTitle, list);
    }
    return [...groups.entries()];
  }, [openings, filter]);

  return (
    <div className="page">
      <h1 className="page__title">Openings</h1>

      <TrackForm kind="opening" onAdded={reload} />

      <input
        className="filter-input"
        type="search"
        placeholder="Filter by anime or song…"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      <div className="op-groups">
        {grouped.map(([title, items]) => (
          <div className="op-group" key={title}>
            <h3>{title}</h3>
            <ul className="track-list">
              {items.map((item) => (
                <li key={item.id}>
                  {item.number && <span className="track-list__number">{item.number}</span>}
                  <span>{item.name}</span>
                  <button
                    className="track-list__delete"
                    onClick={() => void remove(item.id)}
                    title="Delete"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
