import type { ChangeEvent } from "react";

interface StarRatingProps {
  value: number | null;
  onChange: (rating: number | null) => void;
}

const MAX_RATING = 10;
const RATING_STEP = 0.5;

export function StarRating({ value, onChange }: StarRatingProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    onChange(raw === "" ? null : Number(raw));
  };

  return (
    <label className="star-rating">
      <span>Моя оценка</span>
      <input
        type="number"
        min={0}
        max={MAX_RATING}
        step={RATING_STEP}
        value={value ?? ""}
        placeholder="—"
        onChange={handleChange}
      />
    </label>
  );
}
