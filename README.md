# Zangansh

Custom JavaScript streaming provider repository for the **Zangetsu** app. Sources are added and maintained one by one over time.

## Install in Zangetsu
1. Open Zangetsu → **Settings** → **Sources** → **Add repo**
2. Paste the manifest URL:
   ```text
   https://raw.githubusercontent.com/akshansh1998/zangansh/main/index.json
   ```
3. Tap **Install** next to the sources you want.

## Available Sources
| Source | ID | Type | Lang | Version | Direct Servers | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| [AnimeX](https://github.com/akshansh1998/zangansh/blob/main/providers/animex.js) | `animex` | Anime | en | 1.1.7 | `yuki`, `sora` | Sub & Dub HLS + VTT subtitle fallback |
| [AniStream](https://github.com/akshansh1998/zangansh/blob/main/providers/anistream.js) | `anistream` | Anime | en | 1.1.7 | `yuki`, `zuna` | Sub & Dub (`zuna` sub fallback) + VTT subtitle fallback (`ciro` removed) |
| [AniKoto](https://github.com/akshansh1998/zangansh/blob/main/providers/anikoto.js) | `anikoto` | Anime | en | 1.0.9 | HTML/AJAX + embeds | Kept untouched as a reference source in `providers/` |

## Features
- **Direct HLS (`.m3u8`) playback** with per-server `User-Agent`, `Origin`, and `Referer` headers.
- **Automatic multi-server queries** for better reliability across TV and mobile players.
- **Dub subtitle fallback:** If a `dub` stream returns without subtitle tracks, the provider automatically borrows `.vtt` tracks from the matching `sub` response (filtering out `thumbnails.vtt` previews).
- **Schema-safe metadata & tracker sync:** Normalizes `year` to `String` (or `null`) for `MediaDetail.fromJson` compatibility while keeping `malId` and episode lists intact.

## Repository Structure
```text
zangansh/
├── index.json
├── README.md
├── CHANGELOG.md
└── providers/
    ├── animex.js
    ├── anistream.js
    └── anikoto.js
```

## Links
- **Repository:** [akshansh1998/zangansh](https://github.com/akshansh1998/zangansh)
- **Manifest:** [`index.json`](https://raw.githubusercontent.com/akshansh1998/zangansh/main/index.json)
- **Changelog:** [CHANGELOG.md](https://github.com/akshansh1998/zangansh/blob/main/CHANGELOG.md)

## Updating
Whenever a provider changes, bump its `version` in both the `.js` file under `providers/` and its corresponding entry in `index.json` so Zangetsu picks up the update.
