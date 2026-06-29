# anidex

Desktop anime tracker. Search a title, get the poster and global score pulled in automatically, keep your own rating next to it. Built on Tauri, so it ships as a small native app, not a browser tab.

Two ratings live side by side: the global one (MyAnimeList score via Jikan) and yours. The collection, plus openings, endings and the achievement log, all import straight from the Excel sheets you already keep.

## Stack

```
shell      Tauri 2 (Rust)
frontend   React + TypeScript (Vite)
storage    SQLite (rusqlite, bundled)
parsing    calamine (.xlsx, in Rust)
anime API  Jikan v4 (MyAnimeList), throttled to ~1 req/s
```

The whole data layer sits in Rust behind tauri commands. The frontend never touches SQL or HTTP, it just calls `invoke`. Posters and scores come from Jikan on the backend, which sidesteps CORS and keeps the rate limit in one place.

## Run it

```
npm install
npm run tauri dev      # dev with hot reload
npm run tauri build    # release bundle
```

Rust toolchain and the Tauri prerequisites have to be in place. See https://tauri.app/start/prerequisites.

## Importing from Excel

Open the Import tab, pick your `.xlsx`. It reads these sheets by name:

```
Аниме                          the collection (title, status, episodes, your rating)
Посмотреть после NarutoPlanet  the plan-to-watch list
Опенинги / Эндинги             openings and endings per title
Достижение Jutsu               the achievement log
```

Import is fast because it only writes rows. After that, hit "auto-link" to walk the collection and match each title against MyAnimeList for the poster and global score. That part is throttled (Jikan caps at 60 req/min), so a full collection takes a minute or two. Titles that don't match cleanly stay unlinked, and you can fix any of them by hand from the detail view.

Re-importing refreshes the sheet data and keeps any MAL links you set manually.

The database lives in the app data dir (`%APPDATA%/com.anidex.app/anidex.db` on Windows).

## A note on title matching

The source sheets are in Russian. MyAnimeList indexes Japanese, English and romaji, so auto-matching from a Russian name is best-effort, not guaranteed. Misses are expected on the odd title. Open it, search, pick the right entry, done.
