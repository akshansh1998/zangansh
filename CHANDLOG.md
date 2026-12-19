# Changelog

All notable changes to the **Zangansh** Zangetsu provider repository are documented in this file.

## [1.1.0] — 2026-12-19

### Fixed
- **Zangetsu JS runtime compatibility (`ReferenceError: 'module' is not defined`):** Removed CommonJS `module.exports` from `providers/animex.js` and `providers/anistream.js`. Zangetsu evaluates scripts directly in its sandbox and expects global functions (`getInfo`, `getHome`, `popular`, `search`, `getDetail`, `getEpisodes`, `getVideoSources`).
- **Response body parsing:** Replaced `res.json()` calls with `JSON.parse(r.body)` to match Zangetsu's `fetch` wrapper (which returns response text in `r.body`).
- **ES5 sandbox syntax:** Rewrote both providers using `var`, standard `function` declarations, and `.then()` Promise chains to mirror the reference `animecube.js` contract.
- **AnimeX episodes Origin/Referer mismatch:** Overrode `Origin` and `Referer` headers to `https://anistream.one` specifically when fetching episodes from `api.anistream.one/rest/api/episodes`, resolving empty episode lists on AnimeX.
- **Schema & subtitle alignment (`anikoto.js` contract):**
  - Updated card objects to use `cover` instead of `poster`, and episode URLs to use provider-prefixed URIs (`animex://slug|epNum`, `anistream://slug|epNum`).
  - Added `format: 'vtt'` (or `'srt'`), ensured English defaults to `default: true` when no default flag is present, and cloned subtitle arrays cleanly across dub streams.
  - Included `User-Agent` alongside `Origin` and `Referer` in stream request headers.
  - Added a single retry on `yuki` sub if `dub` streams return without subtitle tracks.

### Added
- **Source metadata & discovery:** Implemented `getInfo()`, `getHome()` (Trending & Popular rows), `popular()`, and `getEpisodes()` on both providers.
- **Per-episode metadata fallback:** Populated `thumbnail`, `image`, `cover`, `description`, `overview`, `isFiller`, `filler`, `duration`, `rating`, and `airDate` from `api.anistream.one/rest/api/episodes`.
- **Tracker sync support:** Returns integer `malId` and `anilistId` in `getDetail()` for AniList, MyAnimeList, and Simkl sync in Zangetsu.
- **AnimeX multi-server streaming (`pp.animex.one`):** Queries `yuki` and `sora` in parallel for both **Sub** and **Dub**.
- **AniStream fallback streaming (`api.anistream.one`):** Uses `yuki` for **Sub/Dub** with `zuna` as a secondary **Sub** fallback.

## [1.0.0] — 2026-12-19

### Added
- Initial **Zangansh** multi-provider repository structure (`index.json`, `README.md`, `providers/`).
- Initial `animex` and `anistream` provider implementations.