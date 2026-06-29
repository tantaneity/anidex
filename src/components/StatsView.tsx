import { useMemo } from "react";
import { WATCH_STATUSES } from "../domain";
import type { Anime } from "../types";

interface StatsViewProps {
  anime: Anime[];
  onImport: () => void;
  onRelink: () => void;
}

export function StatsView({ anime, onImport, onRelink }: StatsViewProps) {
  const stats = useMemo(() => {
    const rated = anime.filter((item) => item.myRating != null);
    const linked = anime.filter((item) => item.malId != null);
    const myAvg = rated.length
      ? rated.reduce((sum, item) => sum + (item.myRating ?? 0), 0) / rated.length
      : 0;
    const globalAvg = linked.length
      ? linked.reduce((sum, item) => sum + (item.globalRating ?? 0), 0) / linked.length
      : 0;
    const episodes = anime.reduce((sum, item) => sum + (item.episodes ?? 0), 0);
    return { total: anime.length, rated: rated.length, linked: linked.length, myAvg, globalAvg, episodes };
  }, [anime]);

  return (
    <div className="page">
      <h1 className="page__title">Stats</h1>

      <div className="stat-grid">
        <Stat label="Titles" value={stats.total} />
        <Stat label="Linked to MAL" value={stats.linked} />
        <Stat label="Rated by me" value={stats.rated} />
        <Stat label="My avg" value={stats.myAvg.toFixed(2)} />
        <Stat label="Global avg" value={stats.globalAvg.toFixed(2)} />
        <Stat label="Total episodes" value={stats.episodes} />
      </div>

      <h3 className="stats__sub">By status</h3>
      <div className="stat-bars">
        {WATCH_STATUSES.map((meta) => {
          const count = anime.filter((item) => item.watchStatus === meta.key).length;
          const width = stats.total ? (count / stats.total) * 100 : 0;
          return (
            <div className="stat-bar" key={meta.key}>
              <span className="stat-bar__label">{meta.label}</span>
              <div className="stat-bar__track">
                <div className="stat-bar__fill" style={{ width: `${width}%`, background: meta.color }} />
              </div>
              <span className="stat-bar__count">{count}</span>
            </div>
          );
        })}
      </div>

      <h3 className="stats__sub">Data</h3>
      <div className="stats__actions">
        <button className="manual-btn" onClick={onImport}>
          Import from Excel
        </button>
        <button className="manual-btn" onClick={onRelink}>
          Re-link all posters
        </button>
      </div>
      <p className="hint">
        Re-link clears every MAL link and matches again (titles are translated first). Use it after
        wrong matches. Manual links are redone too.
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="stat">
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  );
}
