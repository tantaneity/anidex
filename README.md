# anidex

Desktop anime tracker. Search a title, get the poster and global score pulled in automatically, keep your own rating next to it. Built on Tauri, so it ships as a small native app, not a browser tab.

Two ratings live side by side: the global one (MyAnimeList score via Jikan) and yours. The collection, plus openings, endings and the achievement log, all import straight from the Excel sheets you already keep.

## Download

Grab the latest installer from [Releases](https://github.com/tantaneity/anidex/releases/latest). Windows only for now. Once installed it checks for new versions on launch and updates itself, no need to come back here.

The installer is not code-signed yet, so Windows SmartScreen may warn on first run. More info, run anyway.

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

Open Settings, pick your `.xlsx`. It reads these sheets by name:

```
Аниме                          the collection (title, status, episodes, your rating)
Посмотреть после NarutoPlanet  the plan-to-watch list
Опенинги / Эндинги             openings and endings per title
Достижение Jutsu               the achievement log
```

Import only writes rows, so it's instant. Linking to MyAnimeList (posters and global scores) then runs on its own in the background, with a progress chip in the corner. It's throttled (Jikan caps at 60 req/min), so a full collection takes a minute or two and posters pop in as they resolve. Each title is tried once. Misses stay unlinked and you fix them by hand from the card.

Re-importing refreshes the sheet data and keeps any MAL links you set manually. If matches went wrong, Settings has a "Re-link all" to wipe and redo them.

The database lives in the app data dir (`%APPDATA%/com.anidex.app/anidex.db` on Windows).

## A note on title matching

The source sheets are in Russian. MyAnimeList indexes Japanese, English and romaji, so titles are translated to English before searching (Russian to "First Squad" otherwise, since that one carries a Russian title and swallows every Cyrillic query). Hit rate lands around 90%. The long tail (a wrong sequel, a movie instead of the series) is a manual fix from the card. You can also set the search language in Settings if auto-detect guesses wrong.

## Updates

Released builds sign their update artifacts and the app checks `releases/latest` on startup. When a newer version is out you get a banner, one click installs and restarts. The signing keypair is the project's own (public key lives in `tauri.conf.json`); the private key is a repo secret, never in the tree.

## Releasing

CI ([release.yml](.github/workflows/release.yml)) builds the Windows installer, signs it, and publishes a GitHub Release with the `latest.json` the updater reads. To cut a release: bump `version` in `src-tauri/tauri.conf.json`, then push a matching tag.

```
git tag v0.1.0
git push origin v0.1.0
```

One-time setup: add the repo secret `TAURI_SIGNING_PRIVATE_KEY` (contents of the generated private key). The password is empty, so no second secret needed.

## License

MIT, see [LICENSE](LICENSE).
