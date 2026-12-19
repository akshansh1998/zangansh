# Changelog

All notable changes to the **Zangansh** Zangetsu provider repository are documented in this file.

## [1.1.7] — 2026-12-20

### Removed
- **Unsupported `ciro` query:** Removed `providerId=ciro` and its embed-header branch from `providers/anistream.js` after `/rest/api/sources` returned `404`.
- **Temporary fallback debug logs:** Removed `[zangetsu-sub-fallback]` logging from `providers/anistream.js`.

### Changed
- Bumped `animex` and `anistream` to `1.1.7` in `index.json` and both provider `getInfo()` functions.

## [1.1.5] — 2026-12-19

### Fixed
- **MediaDetail JSON deserialization (`type 'int' is not a subtype of type 'String?'`):** Cast `year` to `String` (or `null`) in `getDetail()` and `_card()` across `providers/animex.js` and `providers/anistream.js`, matching `anikage.js` and `anikoto.js`.
- **String/number normalization:** Coerced `id`, `title`, `cover`, `url`, `description`, `status`, `genres`, and `sourceId` to strict types and stripped unused episode metadata keys so `_$MediaDetailFromJson` does not reject the payload.
- **AnimeX episode fetch headers:** Kept `Origin: https://anistream.one` and `Referer: https://anistream.one/` on `api.anistream.one/rest/api/episodes` calls.
- **Syntax & dub subtitle fallback:** Verified clean ES5 evaluation (`node -c`), `format: 'vtt'`/`'srt'` track metadata, English default fallback, and single retry on `yuki` sub when dub streams omit subtitles.

### Changed
- Bumped `version` to `1.1.5` in `index.json`, `providers/animex.js`, and `providers/anistream.js`.

## [1.1.2] — 2026-12-19

### Fixed
- **AnimeX episodes Origin/Referer mismatch:** changed the return body of both sources.

## [1.1.1] — 2026-12-19

### Fixed
- **AnimeX episodes Origin/Referer mismatch:** Overrode `Origin` and `Referer` headers to `https://anistream.one` specifically when fetching episodes from `api.anistream.one/rest/api/episodes`, resolving empty episode lists on AnimeX.
- **Subtitle & header alignment (`anikoto.js` contract):**
  - Added `format: 'vtt'` (or `'srt'`) to parsed subtitle tracks.
  - Ensured English defaults to `default: true` when no default flag is returned by the API.
  - Cloned subtitle arrays cleanly across dub streams so references aren't dropped.
  - Included `User-Agent` alongside `Origin` and `Referer` in stream request headers.
  - Added a single retry on `yuki` sub if `dub` streams return without subtitle tracks.

### Added
- **Per-episode metadata fallback:** Populated `thumbnail`, `image`, `cover`, `description`, `overview`, `isFiller`, `filler`, `duration`, `rating`, and `airDate` from `api.anistream.one/rest/api/episodes` on both providers.
- **Complete tracker sync IDs:** Added integer `anilistId` alongside `malId` in `getDetail()` for AniList, MyAnimeList, and Simkl sync in Zangetsu.

### Changed
- Bumped `version` to `1.1.1` in `index.json`, `providers/animex.js`, and `providers/anistream.js` so Zangetsu detects the update.

## [1.1.0] — 2026-12-19

### Fixed
- **Zangetsu JS runtime compatibility (`ReferenceError: 'module' is not defined`):** Removed CommonJS `module.exports` from `providers/animex.js` and `providers/anistream.js`. Zangetsu evaluates scripts directly in its sandbox and expects global functions (`getInfo`, `getHome`, `popular`, `search`, `getDetail`, `getEpisodes`, `getVideoSources`).
- **Response body parsing:** Replaced `res.json()` calls with `JSON.parse(r.body)` to match Zangetsu's `fetch` wrapper (which returns response text in `r.body`).
- **ES5 sandbox syntax:** Rewrote both providers using `var`, standard `function` declarations, and `.then()` Promise chains to mirror the reference `animecube.js` contract.
- **Schema alignment:** Updated card objects to use `cover` instead of `poster`, episode items to use provider-prefixed URIs (`animex://slug|epNum`, `anistream://slug|epNum`), and stream objects to use `container: "hls"`, `kind: "sub"|"dub"`, `audioLang`, `headers`, and `subtitles`.

### Added
- **Source metadata & discovery:** Implemented `getInfo()`, `getHome()` (Trending & Popular rows), `popular()`, and `getEpisodes()` on both providers.
- **AnimeX multi-server streaming (`pp.animex.one`):** Queries `yuki` and `sora` in parallel for both **Sub** and **Dub**.
- **AniStream fallback streaming (`api.anistream.one`):** Uses `yuki` for **Sub/Dub** with `zuna` as a secondary **Sub** fallback.
- **Dub subtitle fallback:** Automatically borrows `.vtt` tracks from the matching `sub` response when `dub` streams return without subtitles (filtering out `thumbnails.vtt` previews).

## [1.0.0] — 2026-12-19

### Added
- Initial **Zangansh** multi-provider repository structure (`index.json`, `README.md`, `providers/`).
- Initial `animex` and `anistream` provider implementations.