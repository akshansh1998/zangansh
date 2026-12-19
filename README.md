# Zangansh

Custom JavaScript streaming provider repository for the **Zangetsu** app. Sources are added and maintained one by one over time.

## Install in Zangetsu
1. Open Zangetsu → **Settings** → **Sources** → **Add repo**
2. Paste the manifest URL:
   ```text
   [https://raw.githubusercontent.com/akshansh1998/zangansh/main/index.json](https://raw.githubusercontent.com/akshansh1998/zangansh/main/index.json)
   ```
3. Tap **Install** next to the sources you want.

## Available Sources
| Source | ID | Type | Lang | Version | Direct Servers | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| [AnimeX](https://github.com/akshansh1998/zangansh/blob/main/providers/animex.js) | `animex` | Anime | en | 1.1.0 | `yuki`, `sora` | Sub & Dub HLS + VTT subtitle fallback |
| [AniStream](https://github.com/akshansh1998/zangansh/blob/main/providers/anistream.js) | `anistream` | Anime | en | 1.1.0 | `yuki`, `zuna` | Sub & Dub (`zuna` sub fallback) + VTT subtitle fallback |

## Features
- **Direct HLS (`.m3u8`) playback** with per-server `User-Agent`, `Origin`, and `Referer` headers.
- **Automatic multi-server queries** for better reliability across TV and mobile players.
- **Dub subtitle fallback:** If a `dub` stream returns without subtitle tracks, the provider automatically borrows `.vtt` tracks from the matching `sub` response (filtering out `thumbnails.vtt` previews).
- **Rich metadata & tracker sync:** Returns integer `malId` and `anilistId` in `getDetail()` along with per-episode thumbnails, descriptions, ratings, durations, and filler flags.

## Repository Structure
```text
zangansh/
├── index.json
├── README.md
├── CHANGELOG.md
└── providers/
    ├── animex.js
    └── anistream.js
```

## Links
- **Repository:** [akshansh1998/zangansh](https://github.com/akshansh1998/zangansh)
- **Manifest:** [`index.json`](https://raw.githubusercontent.com/akshansh1998/zangansh/main/index.json)
- **Changelog:** [CHANGELOG.md](https://github.com/akshansh1998/zangansh/blob/main/CHANGELOG.md)

## Updating
Whenever a provider changes, bump its `version` in both the `.js` file under `providers/` and its corresponding entry in `index.json` so Zangetsu picks up the update.