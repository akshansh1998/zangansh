# Changelog

All notable changes to the **Zangansh** Zangetsu provider repository are documented in this file.

## [1.1.0] — 2026-12-19

### Fixed
- **Zangetsu JS runtime compatibility (`ReferenceError: 'module' is not defined`):** Removed CommonJS `module.exports` from `providers/animex.js` and `providers/anistream.js`. Zangetsu evaluates scripts directly in its sandbox and expects global functions (`getInfo`, `getHome`, `popular`, `search`, `getDetail`, `getEpisodes`, `getVideoSources`).
- **Response body parsing:** Replaced `res.json()` calls with `JSON.parse(r.body)` to match Zangetsu's `fetch` wrapper (which returns response text in `r.body`).
- **ES5 sandbox syntax:** Rewrote both providers using `var`, standard `function` declarations, and `.then()` Promise chains to mirror the reference `animecube.js` contract.
- **Schema alignment:** Updated card objects to use `cover` instead of `poster`, episode items to use provider-prefixed URIs (`animex://slug|epNum`, `anistream://slug|epNum`), and stream objects to use `container: "hls"`, `kind: "sub"|"dub"`, `audioLang`, `headers`, and `subtitles`.

### Added
- **Source metadata & discovery:** Implemented `getInfo()`, `getHome()` (Trending & Popular rows), `popular()`, and `getEpisodes()` on both providers.
- **AnimeX multi-server streaming (`pp.animex.one`):** Queries `yuki` and `sora` in parallel for both **Sub** and **Dub**, attaching each server's required `Origin`/`Referer` headers and VTT subtitle tracks.
- **AniStream fallback streaming (`api.anistream.one`):** Uses `yuki` for **Sub/Dub** with `zuna` as a secondary **Sub** fallback.
- **Dub subtitle fallback:** If `dub` streams return without subtitle tracks, both providers automatically borrow VTT tracks from the matching `sub` response (filtering out empty-label `thumbnails.vtt` preview files).
- **Tracker sync support:** Preserves integer `malId` in `getDetail()` for AniList, MyAnimeList, and Simkl sync in Zangetsu.

### Changed
- Bumped `version` to `1.1.0` in `index.json`, `providers/animex.js`, and `providers/anistream.js`.

## [1.0.0] — 2026-12-19

### Added
- Initial **Zangansh** multi-provider repository structure (`index.json`, `README.md`, `providers/`).
- Initial `animex` (`graphql.animex.one` + `pp.animex.one`) and `anistream` (`graphql.animex.one` + `api.anistream.one`) provider implementations.