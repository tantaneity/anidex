import type { Anime, SearchLang, WatchStatus } from "./types";

const CYRILLIC = /[Ѐ-ӿ]/;

export const SEARCH_LANGS: { value: SearchLang; label: string }[] = [
  { value: "auto", label: "Auto-detect" },
  { value: "en", label: "English / romaji" },
  { value: "ru", label: "Russian" },
  { value: "ja", label: "Japanese" },
];

export function sourceLangFor(setting: SearchLang, query: string): string | undefined {
  switch (setting) {
    case "en":
      return undefined;
    case "ru":
      return "ru";
    case "ja":
      return "ja";
    case "auto":
    default:
      return CYRILLIC.test(query) ? "ru" : undefined;
  }
}

export interface WatchMeta {
  key: WatchStatus;
  label: string;
  color: string;
}

export const WATCH_STATUSES: WatchMeta[] = [
  { key: "watching", label: "Watching", color: "#e8402a" },
  { key: "completed", label: "Completed", color: "#59b07a" },
  { key: "plan", label: "Plan", color: "#4a90d9" },
  { key: "dropped", label: "Dropped", color: "#8a8f99" },
];

export function watchMeta(status: WatchStatus): WatchMeta {
  return WATCH_STATUSES.find((meta) => meta.key === status) ?? WATCH_STATUSES[1];
}

export type PipelineKey = "ongoing" | "announced" | "awaiting" | "none";

export interface PipelineMeta {
  key: PipelineKey;
  label: string;
  color: string;
}

export const PIPELINE_STAGES: PipelineMeta[] = [
  { key: "ongoing", label: "Ongoing", color: "#e8402a" },
  { key: "announced", label: "Sequel announced", color: "#d8a040" },
  { key: "awaiting", label: "Awaiting sequel", color: "#58a8e0" },
  { key: "none", label: "No sequel", color: "#8a8f99" },
];

export function pipelineOf(anime: Anime): PipelineKey {
  const status = (anime.status ?? "").toLowerCase();
  if (status.includes("не выйдет")) return "none";
  if (status.includes("анонс") || status.includes("выйдет")) return "announced";
  if (status.includes("продолжа")) return "ongoing";
  if (status.includes("жду") || status.includes("закончил")) return "awaiting";
  return "none";
}

export function parseGenres(genres: string | null): string[] {
  if (!genres) return [];
  return genres
    .split(",")
    .map((genre) => genre.trim())
    .filter(Boolean);
}

export function topGenres(collection: Anime[], limit: number): string[] {
  const counts = new Map<string, number>();
  for (const anime of collection) {
    for (const genre of parseGenres(anime.genres)) {
      counts.set(genre, (counts.get(genre) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([genre]) => genre);
}

export function mediaLine(anime: Anime): string {
  const parts: string[] = [];
  if (anime.mediaType) parts.push(anime.mediaType);
  if (anime.episodes) parts.push(`${anime.episodes} ep`);
  if (anime.year) parts.push(String(anime.year));
  return parts.join(" · ");
}

export function formatRating(rating: number | null): string {
  return rating === null ? "—" : rating.toFixed(1);
}
