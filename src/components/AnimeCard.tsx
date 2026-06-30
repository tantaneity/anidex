import { memo } from "react";
import { formatRating, mediaLine } from "../domain";
import { useStatuses } from "../statuses";
import type { Anime } from "../types";

interface AnimeCardProps {
  anime: Anime;
  onClick: (anime: Anime) => void;
  onContextMenu: (event: React.MouseEvent, anime: Anime) => void;
}

export const AnimeCard = memo(function AnimeCard({ anime, onClick, onContextMenu }: AnimeCardProps) {
  const { metaOf } = useStatuses();
  const meta = metaOf(anime.watchStatus);
  const showProgress =
    meta.tracksEpisodes && anime.episodes && anime.watchedEpisodes != null;
  const progress = showProgress
    ? Math.min(100, ((anime.watchedEpisodes ?? 0) / (anime.episodes ?? 1)) * 100)
    : 0;

  return (
    <button
      className="card"
      onClick={() => onClick(anime)}
      onContextMenu={(event) => onContextMenu(event, anime)}
    >
      <div className="card__poster">
        {anime.posterUrl ? (
          <img src={anime.posterUrl} alt={anime.titleRu} loading="lazy" />
        ) : (
          <div className="card__placeholder">{anime.titleRu.charAt(0)}</div>
        )}
        <div className="card__shade" />
        <span className="card__status">
          <span className="card__status-dot" style={{ background: meta.color }} />
          {meta.label}
        </span>
        {anime.globalRating != null && (
          <span className="card__score">{formatRating(anime.globalRating)}</span>
        )}
      </div>
      <div className="card__body">
        <span className="card__title">{anime.titleRu}</span>
        <span className="card__meta">{mediaLine(anime) || anime.status || ""}</span>
        {showProgress ? (
          <div className="card__progress">
            <div className="card__progress-fill" style={{ width: `${progress}%` }} />
          </div>
        ) : (
          anime.myRating != null && <span className="card__mine">♥ {formatRating(anime.myRating)}</span>
        )}
      </div>
    </button>
  );
});
