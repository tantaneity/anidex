import { formatRating, mediaLine } from "../domain";
import { useStatuses } from "../statuses";
import type { Anime } from "../types";

interface HeroProps {
  anime: Anime;
  onOpen: (anime: Anime) => void;
}

export function Hero({ anime, onOpen }: HeroProps) {
  const { metaOf } = useStatuses();
  const meta = metaOf(anime.watchStatus);
  const watched = anime.watchedEpisodes ?? 0;
  const total = anime.episodes ?? 0;
  const progress = total > 0 ? Math.min(100, (watched / total) * 100) : 0;

  return (
    <button className="hero" onClick={() => onOpen(anime)}>
      <span className="hero__accent" style={{ background: meta.color }} />
      <div className="hero__poster">
        {anime.posterUrl ? (
          <img src={anime.posterUrl} alt={anime.titleRu} />
        ) : (
          <div className="card__placeholder">{anime.titleRu.charAt(0)}</div>
        )}
      </div>
      <div className="hero__info">
        <span className="hero__label" style={{ color: meta.color }}>
          ● {meta.label.toUpperCase()}
        </span>
        <h2 className="hero__title">{anime.titleRu}</h2>
        <span className="hero__meta">{mediaLine(anime)}</span>
        <div className="hero__row">
          <span className="hero__score">{formatRating(anime.globalRating)}</span>
          <div className="hero__detail">
            {anime.synopsis && <p className="hero__synopsis">{firstSentence(anime.synopsis)}</p>}
            {total > 0 && (
              <div className="hero__progress">
                <div className="hero__progress-fill" style={{ width: `${progress}%` }} />
                <span className="hero__progress-label">
                  {watched}/{total}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}

function firstSentence(text: string): string {
  const trimmed = text.trim();
  const stop = trimmed.indexOf(". ");
  const sentence = stop > 0 ? trimmed.slice(0, stop + 1) : trimmed;
  return sentence.length > 140 ? `${sentence.slice(0, 137)}…` : sentence;
}
