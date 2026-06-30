import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import type {
  Achievement,
  Anime,
  AnimeExtras,
  ImportSummary,
  JikanSearchResult,
  LinkProgress,
  Opening,
  WatchStatus,
  WatchStatusDef,
} from "./types";

const LINK_PROGRESS_EVENT = "link-progress";

export const api = {
  listAnime: () => invoke<Anime[]>("list_anime"),

  getAnime: (id: number) => invoke<Anime>("get_anime", { id }),

  getExtras: (title: string) => invoke<AnimeExtras>("get_extras", { title }),

  listOpenings: () => invoke<Opening[]>("list_openings"),

  setMyRating: (id: number, rating: number | null) =>
    invoke<void>("set_my_rating", { id, rating }),

  setWatchStatus: (id: number, status: WatchStatus) =>
    invoke<void>("set_watch_status", { id, status }),

  setWatchedEpisodes: (id: number, watched: number | null) =>
    invoke<void>("set_watched_episodes", { id, watched }),

  deleteAnime: (id: number) => invoke<void>("delete_anime", { id }),

  resetLinks: () => invoke<void>("reset_links"),

  listWatchStatuses: () => invoke<WatchStatusDef[]>("list_watch_statuses"),

  saveWatchStatus: (status: WatchStatusDef) =>
    invoke<void>("save_watch_status", { status }),

  deleteWatchStatus: (key: string) => invoke<void>("delete_watch_status", { key }),

  listAchievements: () => invoke<Achievement[]>("list_achievements"),

  addAchievement: (input: {
    animeTitle: string;
    location: string | null;
    name: string;
    description: string | null;
  }) => invoke<Achievement>("add_achievement", input),

  deleteAchievement: (id: number) => invoke<void>("delete_achievement", { id }),

  addTrack: (input: {
    kind: "opening" | "ending";
    animeTitle: string;
    number: string | null;
    name: string;
  }) => invoke<Opening>("add_track", input),

  deleteTrack: (kind: "opening" | "ending", id: number) =>
    invoke<void>("delete_track", { kind, id }),

  searchJikan: (query: string, sourceLang?: string) =>
    invoke<JikanSearchResult[]>("search_jikan", { query, sourceLang }),

  addFromJikan: (malId: number) => invoke<Anime>("add_from_jikan", { malId }),

  linkAnime: (id: number, malId: number) =>
    invoke<Anime>("link_anime", { id, malId }),

  importXlsx: (path: string) => invoke<ImportSummary>("import_xlsx", { path }),

  autoLinkAll: () => invoke<number>("auto_link_all"),

  onLinkProgress: (handler: (progress: LinkProgress) => void): Promise<UnlistenFn> =>
    listen<LinkProgress>(LINK_PROGRESS_EVENT, (event) => handler(event.payload)),
};

export async function pickSpreadsheet(): Promise<string | null> {
  const selection = await open({
    multiple: false,
    directory: false,
    filters: [{ name: "Excel", extensions: ["xlsx", "xls"] }],
  });
  return typeof selection === "string" ? selection : null;
}
