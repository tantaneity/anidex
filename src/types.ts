export type WatchStatus = string;

export interface WatchStatusDef {
  key: string;
  label: string;
  color: string;
  sortOrder: number;
  tracksEpisodes: boolean;
}

export type SearchLang = "auto" | "en" | "ru" | "ja";

export interface Anime {
  id: number;
  titleRu: string;
  status: string | null;
  episodes: number | null;
  seasonsText: string | null;
  extraContent: string | null;
  myRating: number | null;
  malId: number | null;
  malTitle: string | null;
  posterUrl: string | null;
  globalRating: number | null;
  genres: string | null;
  year: number | null;
  mediaType: string | null;
  synopsis: string | null;
  watchStatus: WatchStatus;
  watchedEpisodes: number | null;
}

export interface JikanSearchResult {
  malId: number;
  title: string;
  titleEnglish: string | null;
  score: number | null;
  episodes: number | null;
  imageUrl: string | null;
  year: number | null;
  mediaType: string | null;
  genres: string | null;
  synopsis: string | null;
}

export interface Opening {
  id: number;
  animeTitle: string;
  number: string | null;
  name: string;
}

export interface Ending {
  id: number;
  animeTitle: string;
  number: string | null;
  name: string;
}

export interface Achievement {
  id: number;
  animeTitle: string;
  location: string | null;
  name: string;
  description: string | null;
}

export interface AnimeExtras {
  openings: Opening[];
  endings: Ending[];
  achievements: Achievement[];
}

export interface ImportSummary {
  anime: number;
  watchlist: number;
  openings: number;
  endings: number;
  achievements: number;
  linked: number;
}

export interface LinkProgress {
  done: number;
  total: number;
  linked: number;
  title: string;
  anime: Anime | null;
}
