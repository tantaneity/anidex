import { useEffect, useState } from "react";
import { api } from "../api";
import type { Anime, AnimeExtras, JikanSearchResult } from "../types";
import { StarRating } from "./StarRating";
import { JikanSearch } from "./JikanSearch";

interface AnimeDetailProps {
  anime: Anime;
  onClose: () => void;
  onChanged: () => void;
}

type Tab = "info" | "openings" | "endings" | "achievements";

export function AnimeDetail({ anime, onClose, onChanged }: AnimeDetailProps) {
  const [current, setCurrent] = useState<Anime>(anime);
  const [extras, setExtras] = useState<AnimeExtras | null>(null);
  const [tab, setTab] = useState<Tab>("info");
  const [relinking, setRelinking] = useState(false);
  const [busyMalId, setBusyMalId] = useState<number | null>(null);

  useEffect(() => {
    void api.getExtras(anime.titleRu).then(setExtras);
  }, [anime.titleRu]);

  const handleRating = async (rating: number | null) => {
    await api.setMyRating(current.id, rating);
    setCurrent({ ...current, myRating: rating });
    onChanged();
  };

  const handleRelink = async (result: JikanSearchResult) => {
    setBusyMalId(result.malId);
    try {
      const updated = await api.linkAnime(current.id, result.malId);
      setCurrent(updated);
      setRelinking(false);
      onChanged();
    } finally {
      setBusyMalId(null);
    }
  };

  const handleDelete = async () => {
    await api.deleteAnime(current.id);
    onChanged();
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <button className="modal__close" onClick={onClose}>
          ×
        </button>

        <header className="detail__header">
          <div className="detail__poster">
            {current.posterUrl ? (
              <img src={current.posterUrl} alt={current.titleRu} />
            ) : (
              <div className="anime-card__placeholder">{current.titleRu.charAt(0)}</div>
            )}
          </div>
          <div className="detail__summary">
            <h2>{current.titleRu}</h2>
            {current.malTitle && <p className="detail__alt">{current.malTitle}</p>}
            <div className="detail__ratings">
              <span className="rating rating--global">★ {current.globalRating ?? "—"} глобальный</span>
            </div>
            <StarRating value={current.myRating} onChange={handleRating} />
            <div className="detail__actions">
              <button onClick={() => setRelinking((value) => !value)}>
                {current.malId ? "Сменить привязку MAL" : "Привязать к MAL"}
              </button>
              <button className="danger" onClick={handleDelete}>
                Удалить
              </button>
            </div>
            {relinking && <JikanSearch onPick={handleRelink} busyMalId={busyMalId} />}
          </div>
        </header>

        <nav className="detail__tabs">
          <TabButton tab="info" current={tab} onSelect={setTab} label="Инфо" />
          <TabButton
            tab="openings"
            current={tab}
            onSelect={setTab}
            label={`Опенинги (${extras?.openings.length ?? 0})`}
          />
          <TabButton
            tab="endings"
            current={tab}
            onSelect={setTab}
            label={`Эндинги (${extras?.endings.length ?? 0})`}
          />
          <TabButton
            tab="achievements"
            current={tab}
            onSelect={setTab}
            label={`Ачивки (${extras?.achievements.length ?? 0})`}
          />
        </nav>

        <div className="detail__content">
          {tab === "info" && <InfoTab anime={current} />}
          {tab === "openings" && (
            <TrackList rows={extras?.openings ?? []} empty="Опенингов нет" />
          )}
          {tab === "endings" && (
            <TrackList rows={extras?.endings ?? []} empty="Эндингов нет" />
          )}
          {tab === "achievements" && (
            <AchievementList rows={extras?.achievements ?? []} />
          )}
        </div>
      </div>
    </div>
  );
}

interface TabButtonProps {
  tab: Tab;
  current: Tab;
  label: string;
  onSelect: (tab: Tab) => void;
}

function TabButton({ tab, current, label, onSelect }: TabButtonProps) {
  return (
    <button
      className={tab === current ? "tab tab--active" : "tab"}
      onClick={() => onSelect(tab)}
    >
      {label}
    </button>
  );
}

function InfoTab({ anime }: { anime: Anime }) {
  return (
    <dl className="info-grid">
      <Field label="Статус" value={anime.status} />
      <Field label="Серии" value={anime.episodes?.toString() ?? null} />
      <Field label="Серии по сезонам" value={anime.seasonsText} />
      <Field label="Остальной контент" value={anime.extraContent} />
    </dl>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) {
    return null;
  }
  return (
    <>
      <dt>{label}</dt>
      <dd>{value.split("\n").map((line, index) => <div key={index}>{line}</div>)}</dd>
    </>
  );
}

interface TrackRow {
  id: number;
  number: string | null;
  name: string;
}

function TrackList({ rows, empty }: { rows: TrackRow[]; empty: string }) {
  if (rows.length === 0) {
    return <p className="hint">{empty}</p>;
  }
  return (
    <ul className="track-list">
      {rows.map((row) => (
        <li key={row.id}>
          {row.number && <span className="track-list__number">{row.number}</span>}
          <span>{row.name}</span>
        </li>
      ))}
    </ul>
  );
}

interface AchievementItem {
  id: number;
  location: string | null;
  name: string;
  description: string | null;
}

function AchievementList({ rows }: { rows: AchievementItem[] }) {
  if (rows.length === 0) {
    return <p className="hint">Ачивок нет</p>;
  }
  return (
    <ul className="achievement-list">
      {rows.map((row) => (
        <li key={row.id}>
          <div className="achievement-list__head">
            <strong>{row.name}</strong>
            {row.location && <span className="achievement-list__where">{row.location}</span>}
          </div>
          {row.description && <p>{row.description}</p>}
        </li>
      ))}
    </ul>
  );
}
