import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import type { Achievement } from "../types";
import { AchievementForm } from "./AchievementForm";

const UNGROUPED = "Other";

export function AchievementsView() {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [filter, setFilter] = useState("");

  const reload = () => void api.listAchievements().then(setAchievements);

  useEffect(() => {
    reload();
  }, []);

  const remove = async (id: number) => {
    await api.deleteAchievement(id);
    reload();
  };

  const grouped = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const matched = achievements.filter(
      (achievement) =>
        needle === "" ||
        achievement.animeTitle.toLowerCase().includes(needle) ||
        achievement.name.toLowerCase().includes(needle),
    );
    const groups = new Map<string, Achievement[]>();
    for (const achievement of matched) {
      const title = achievement.animeTitle.trim() || UNGROUPED;
      const list = groups.get(title) ?? [];
      list.push(achievement);
      groups.set(title, list);
    }
    return [...groups.entries()];
  }, [achievements, filter]);

  return (
    <div className="page">
      <h1 className="page__title">Achievements</h1>

      <AchievementForm onAdded={reload} />

      <input
        className="filter-input"
        type="search"
        placeholder="Filter by anime or achievement…"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />

      <div className="op-groups">
        {grouped.map(([title, items]) => (
          <div className="op-group" key={title}>
            <h3>{title}</h3>
            <ul className="achievement-list">
              {items.map((item) => (
                <li key={item.id}>
                  <div className="achievement-list__head">
                    <strong>{item.name}</strong>
                    {item.location && <span className="achievement-list__where">{item.location}</span>}
                    <button
                      className="achievement-list__delete"
                      onClick={() => void remove(item.id)}
                      title="Delete"
                    >
                      ×
                    </button>
                  </div>
                  {item.description && <p>{item.description}</p>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
