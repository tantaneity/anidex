import type { Anime } from "../types";

interface AnimeCardProps {
  anime: Anime;
  onClick: (anime: Anime) => void;
}

export function AnimeCard({ anime, onClick }: AnimeCardProps) {
  return (
    <button className="anime-card" onClick={() => onClick(anime)}>
      <div className="anime-card__poster">
        {anime.posterUrl ? (
          <img src={anime.posterUrl} alt={anime.titleRu} loading="lazy" />
        ) : (
          <div className="anime-card__placeholder">{anime.titleRu.charAt(0)}</div>
        )}
        <div className="anime-card__ratings">
          <span className="rating rating--global" title="Глобальный рейтинг">
            ★ {formatRating(anime.globalRating)}
          </span>
          <span className="rating rating--mine" title="Моя оценка">
            ♥ {formatRating(anime.myRating)}
          </span>
        </div>
      </div>
      <div className="anime-card__body">
        <span className="anime-card__title">{anime.titleRu}</span>
        {anime.status && <span className="anime-card__status">{anime.status}</span>}
      </div>
    </button>
  );
}

function formatRating(rating: number | null): string {
  return rating === null ? "—" : rating.toString();
}
