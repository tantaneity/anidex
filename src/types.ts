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
}

export interface JikanSearchResult {
  malId: number;
  title: string;
  titleEnglish: string | null;
  score: number | null;
  episodes: number | null;
  imageUrl: string | null;
}

export interface WatchlistEntry {
  id: number;
  titleRu: string;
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
}
