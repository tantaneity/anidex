import { useEffect, useState } from "react";
import { api } from "../api";
import { formatRating, mediaLine, parseGenres } from "../domain";
import { useStatuses } from "../statuses";
import type { Anime, AnimeExtras, JikanSearchResult, WatchStatus } from "../types";
import { StarRating } from "./StarRating";
import { JikanSearch } from "./JikanSearch";
import { AchievementForm } from "./AchievementForm";
import { TrackForm } from "./TrackForm";

interface AnimeDetailProps {
  anime: Anime;
  onClose: () => void;
  onChanged: () => void;
}

type Tab = "info" | "openings" | "endings" | "achievements";

export function AnimeDetail({ anime, onClose, onChanged }: AnimeDetailProps) {
  const { statuses, metaOf } = useStatuses();
  const [current, setCurrent] = useState<Anime>(anime);
  const [extras, setExtras] = useState<AnimeExtras | null>(null);
  const [tab, setTab] = useState<Tab>("info");
  const [relinking, setRelinking] = useState(false);
  const [busyMalId, setBusyMalId] = useState<number | null>(null);

  const refreshExtras = () => void api.getExtras(anime.titleRu).then(setExtras);

  useEffect(() => {
    refreshExtras();
  }, [anime.titleRu]);

  const patch = (next: Partial<Anime>) => setCurrent((value) => ({ ...value, ...next }));

  const handleRating = async (rating: number | null) => {
    await api.setMyRating(current.id, rating);
    patch({ myRating: rating });
    onChanged();
  };

  const handleWatchStatus = async (status: WatchStatus) => {
    await api.setWatchStatus(current.id, status);
    patch({ watchStatus: status });
    onChanged();
  };

  const handleWatched = async (value: string) => {
    const watched = value === "" ? null : Number(value);
    await api.setWatchedEpisodes(current.id, watched);
    patch({ watchedEpisodes: watched });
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

  const genres = parseGenres(current.genres);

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
              <div className="card__placeholder">{current.titleRu.charAt(0)}</div>
            )}
          </div>
          <div className="detail__summary">
            <h2 className="detail__title">{current.titleRu}</h2>
            {current.malTitle && current.malTitle !== current.titleRu && (
              <p className="detail__alt">{current.malTitle}</p>
            )}
            <p className="detail__meta">{mediaLine(current)}</p>

            {genres.length > 0 && (
              <div className="detail__genres">
                {genres.map((genre) => (
                  <span key={genre} className="genre-tag">
                    {genre}
                  </span>
                ))}
              </div>
            )}

            <div className="detail__scores">
              <div className="bigscore">
                <span className="bigscore__value">{formatRating(current.globalRating)}</span>
                <span className="bigscore__label">global</span>
              </div>
              <StarRating value={current.myRating} onChange={handleRating} />
            </div>

            <div className="segment">
              {statuses.map((meta) => (
                <button
                  key={meta.key}
                  className={current.watchStatus === meta.key ? "segment__btn segment__btn--active" : "segment__btn"}
                  style={current.watchStatus === meta.key ? { borderColor: meta.color, color: meta.color } : undefined}
                  onClick={() => handleWatchStatus(meta.key)}
                >
                  {meta.label}
                </button>
              ))}
            </div>

            {metaOf(current.watchStatus).tracksEpisodes && (
              <label className="watched">
                <span>Watched episodes</span>
                <input
                  type="number"
                  min={0}
                  max={current.episodes ?? undefined}
                  value={current.watchedEpisodes ?? ""}
                  placeholder="0"
                  onChange={(event) => handleWatched(event.target.value)}
                />
                {current.episodes ? <span className="watched__total">/ {current.episodes}</span> : null}
              </label>
            )}

            <div className="detail__actions">
              <button onClick={() => setRelinking((value) => !value)}>
                {current.malId ? "Change MAL link" : "Link to MAL"}
              </button>
              <button className="danger" onClick={handleDelete}>
                Delete
              </button>
            </div>
            {relinking && <JikanSearch onPick={handleRelink} busyMalId={busyMalId} />}
          </div>
        </header>

        <nav className="detail__tabs">
          <TabButton tab="info" current={tab} onSelect={setTab} label="Info" />
          <TabButton tab="openings" current={tab} onSelect={setTab} label={`Openings (${extras?.openings.length ?? 0})`} />
          <TabButton tab="endings" current={tab} onSelect={setTab} label={`Endings (${extras?.endings.length ?? 0})`} />
          <TabButton tab="achievements" current={tab} onSelect={setTab} label={`Achievements (${extras?.achievements.length ?? 0})`} />
        </nav>

        <div className="detail__content">
          {tab === "info" && <InfoTab anime={current} />}
          {tab === "openings" && (
            <TrackList
              rows={extras?.openings ?? []}
              empty="No openings"
              kind="opening"
              animeTitle={current.titleRu}
              onChanged={refreshExtras}
            />
          )}
          {tab === "endings" && (
            <TrackList
              rows={extras?.endings ?? []}
              empty="No endings"
              kind="ending"
              animeTitle={current.titleRu}
              onChanged={refreshExtras}
            />
          )}
          {tab === "achievements" && (
            <AchievementList
              rows={extras?.achievements ?? []}
              animeTitle={current.titleRu}
              onChanged={refreshExtras}
            />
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
    <button className={tab === current ? "tab tab--active" : "tab"} onClick={() => onSelect(tab)}>
      {label}
    </button>
  );
}

function InfoTab({ anime }: { anime: Anime }) {
  return (
    <div className="info">
      {anime.synopsis && <p className="info__synopsis">{anime.synopsis}</p>}
      <dl className="info-grid">
        <Field label="Sheet status" value={anime.status} />
        <Field label="Episodes" value={anime.episodes?.toString() ?? null} />
        <Field label="Seasons" value={anime.seasonsText} />
        <Field label="Extra content" value={anime.extraContent} />
      </dl>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <>
      <dt>{label}</dt>
      <dd>
        {value.split("\n").map((line, index) => (
          <div key={index}>{line}</div>
        ))}
      </dd>
    </>
  );
}

interface TrackRow {
  id: number;
  number: string | null;
  name: string;
}

interface TrackListProps {
  rows: TrackRow[];
  empty: string;
  kind: "opening" | "ending";
  animeTitle: string;
  onChanged: () => void;
}

function TrackList({ rows, empty, kind, animeTitle, onChanged }: TrackListProps) {
  const handleDelete = async (id: number) => {
    await api.deleteTrack(kind, id);
    onChanged();
  };

  return (
    <div className="tracks-tab">
      {rows.length === 0 ? (
        <p className="hint">{empty}</p>
      ) : (
        <ul className="track-list">
          {rows.map((row) => (
            <li key={row.id}>
              {row.number && <span className="track-list__number">{row.number}</span>}
              <span>{row.name}</span>
              <button
                className="track-list__delete"
                onClick={() => void handleDelete(row.id)}
                title="Delete"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <TrackForm kind={kind} animeTitle={animeTitle} lockTitle onAdded={onChanged} />
    </div>
  );
}

interface AchievementItem {
  id: number;
  location: string | null;
  name: string;
  description: string | null;
}

interface AchievementListProps {
  rows: AchievementItem[];
  animeTitle: string;
  onChanged: () => void;
}

function AchievementList({ rows, animeTitle, onChanged }: AchievementListProps) {
  const handleDelete = async (id: number) => {
    await api.deleteAchievement(id);
    onChanged();
  };

  return (
    <div className="achievements-tab">
      {rows.length === 0 ? (
        <p className="hint">No achievements</p>
      ) : (
        <ul className="achievement-list">
          {rows.map((row) => (
            <li key={row.id}>
              <div className="achievement-list__head">
                <strong>{row.name}</strong>
                {row.location && <span className="achievement-list__where">{row.location}</span>}
                <button
                  className="achievement-list__delete"
                  onClick={() => void handleDelete(row.id)}
                  title="Delete"
                >
                  ×
                </button>
              </div>
              {row.description && <p>{row.description}</p>}
            </li>
          ))}
        </ul>
      )}
      <AchievementForm animeTitle={animeTitle} lockTitle onAdded={onChanged} />
    </div>
  );
}
