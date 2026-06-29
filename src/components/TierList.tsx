import { useMemo } from "react";
import type { Anime } from "../types";

interface TierListProps {
  anime: Anime[];
  onOpen: (anime: Anime) => void;
}

interface Tier {
  label: string;
  color: string;
  test: (rating: number | null) => boolean;
}

const TIERS: Tier[] = [
  { label: "S", color: "#e8402a", test: (r) => r != null && r >= 9 },
  { label: "A", color: "#d8a040", test: (r) => r != null && r >= 8 && r < 9 },
  { label: "B", color: "#59b07a", test: (r) => r != null && r >= 7 && r < 8 },
  { label: "C", color: "#58a8e0", test: (r) => r != null && r >= 6 && r < 7 },
  { label: "D", color: "#8a8f99", test: (r) => r != null && r < 6 },
  { label: "?", color: "#5a5f6a", test: (r) => r == null },
];

export function TierList({ anime, onOpen }: TierListProps) {
  const tiers = useMemo(
    () =>
      TIERS.map((tier) => ({
        ...tier,
        items: anime
          .filter((item) => tier.test(item.myRating))
          .sort((a, b) => (b.myRating ?? 0) - (a.myRating ?? 0)),
      })),
    [anime],
  );

  return (
    <div className="page">
      <h1 className="page__title">Tier list</h1>
      <p className="hint">Ranked by your rating.</p>
      <div className="tiers">
        {tiers.map((tier) => (
          <div className="tier" key={tier.label}>
            <div className="tier__label" style={{ background: tier.color }}>
              {tier.label}
            </div>
            <div className="tier__items">
              {tier.items.map((item) => (
                <button key={item.id} className="tier__poster" onClick={() => onOpen(item)} title={item.titleRu}>
                  {item.posterUrl ? (
                    <img src={item.posterUrl} alt={item.titleRu} loading="lazy" />
                  ) : (
                    <div className="card__placeholder">{item.titleRu.charAt(0)}</div>
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
