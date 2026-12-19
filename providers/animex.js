// AnimeX — Direct anime source. Site: https://animex.one
// Catalog/details via graphql.animex.one; episodes via api.anistream.one;
// streams via pp.animex.one (yuki + sora for sub & dub, with sub-to-dub
// subtitle fallback and full per-episode metadata).

var SOURCE_ID =
  typeof __SOURCE_ID !== "undefined" && __SOURCE_ID
    ? String(__SOURCE_ID)
    : "animex";

var SITE = "https://animex.one";
var GRAPHQL_URL = "https://graphql.animex.one/graphql";
var EPISODES_BASE = "https://api.anistream.one/rest/api";
var SOURCES_BASE = "https://pp.animex.one/rest/api";
var UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function getInfo() {
  return {
    name: "AnimeX",
    lang: "en",
    baseUrl: SITE,
    logo: SITE + "/favicon.ico",
    type: "anime",
    version: "1.1.0",
  };
}

function _req(url, opts) {
  opts = opts || {};
  var h = {
    "User-Agent": UA,
    Origin: SITE,
    Referer: SITE + "/",
    Accept: "application/json",
  };
  if (opts.headers) {
    for (var k in opts.headers) {
      if (opts.headers[k]) h[k] = opts.headers[k];
    }
  }
  var fetchOpts = { headers: h };
  if (opts.method) fetchOpts.method = opts.method;
  if (opts.body) fetchOpts.body = opts.body;
  return fetch(url, fetchOpts)
    .then(function (r) {
      return r.body || "";
    })
    .catch(function () {
      return "";
    });
}

function _json(url, opts) {
  return _req(url, opts).then(function (b) {
    try {
      return JSON.parse(b);
    } catch (e) {
      return null;
    }
  });
}

function _gql(query, variables) {
  return _json(GRAPHQL_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: query, variables: variables || {} }),
  }).then(function (j) {
    return j && j.data ? j.data : null;
  });
}

function _pickCover(coverImage) {
  if (!coverImage) return null;
  if (typeof coverImage === "string") return coverImage;
  return coverImage.extraLarge || coverImage.large || coverImage.medium || null;
}

function _stripHtml(html) {
  if (!html) return "";
  return String(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

var CATALOG_QUERY =
  "query CatalogAnime($filter: AnimeCatalogFilterInput,$sort: [AnimeSortInput!], $limit: Int,$offset: Int) {" +
  " catalogAnime(filter: $filter, sort:$sort, limit: $limit, offset:$offset) {" +
  "  items { id anilistId titleRomaji titleEnglish coverImage bannerImage format status season seasonYear startDateYear averageScore isAdult episodeCount genres }" +
  " }" +
  "}";

var DETAIL_QUERY =
  "query AnimeDetailBase($id: String,$anilistId: Int) {" +
  " anime(id: $id, anilistId:$anilistId) {" +
  "  id anilistId malId titleRomaji titleEnglish coverImage bannerImage backdropUrl" +
  "  description episodeCount status isAdult duration genres format seasonYear season averageScore studios" +
  " }" +
  "}";

function _card(it) {
  return {
    id: it.id,
    title: it.titleEnglish || it.titleRomaji || it.id,
    cover: _pickCover(it.coverImage),
    url: it.id,
    type: "anime",
    sourceId: SOURCE_ID,
    year: it.startDateYear || it.seasonYear || null,
    rating: it.averageScore ? Math.round(it.averageScore) / 10 : 0,
  };
}

// ── Listings ─────────────────────────────────────────────────────────────────
function _catalogList(sortField, limit) {
  return _gql(CATALOG_QUERY, {
    filter: {},
    sort: [{ field: sortField, direction: "DESC" }],
    limit: limit || 24,
    offset: 0,
  })
    .then(function (data) {
      var items = (data && data.catalogAnime && data.catalogAnime.items) || [];
      return items.map(_card);
    })
    .catch(function () {
      return [];
    });
}

function getHome(opts) {
  return Promise.all([
    _catalogList("POPULARITY", 24),
    _catalogList("TRENDING", 24),
  ])
    .then(function (res) {
      var rows = [];
      if (res[1] && res[1].length)
        rows.push({ title: "Trending", items: res[1] });
      if (res[0] && res[0].length)
        rows.push({ title: "Popular", items: res[0] });
      return rows;
    })
    .catch(function () {
      return [];
    });
}

function popular(opts) {
  return _catalogList("POPULARITY", 24);
}

function search(query, page, opts) {
  var q = String(query || "").trim();
  if (!q) return Promise.resolve([]);
  var limit = 24;
  var p = page && page > 0 ? page : 1;
  return _gql(CATALOG_QUERY, {
    filter: { query: q },
    sort: [{ field: "POPULARITY", direction: "DESC" }],
    limit: limit,
    offset: (p - 1) * limit,
  })
    .then(function (data) {
      var items = (data && data.catalogAnime && data.catalogAnime.items) || [];
      return items.map(_card);
    })
    .catch(function () {
      return [];
    });
}

// ── Detail + episodes ────────────────────────────────────────────────────────
function getDetail(url, opts) {
  var slug = String(url || "").trim();
  if (!slug) return Promise.reject(new Error("AnimeX: empty id"));
  return Promise.all([
    _gql(DETAIL_QUERY, { id: slug }),
    // api.anistream.one expects anistream.one Origin/Referer
    _json(EPISODES_BASE + "/episodes?id=" + encodeURIComponent(slug), {
      headers: {
        Origin: "https://anistream.one",
        Referer: "https://anistream.one/",
      },
    }),
  ]).then(function (res) {
    var anime = (res[0] && res[0].anime) || {};
    var rawEps = Array.isArray(res[1]) ? res[1] : [];
    var episodes = [];
    var subCount = 0;
    var dubCount = 0;

    for (var i = 0; i < rawEps.length; i++) {
      var ep = rawEps[i];
      if (!ep) continue;
      if (ep.hasSub) subCount++;
      if (ep.hasDub) dubCount++;

      var epNum = Number(ep.number);
      var epTitle =
        (ep.titles && (ep.titles.en || ep.titles["x-jat"] || ep.titles.ja)) ||
        ep.title ||
        "Episode " + epNum;
      var epImg = ep.img || ep.thumbnail || ep.image || null;

      episodes.push({
        id: "sub:" + epNum,
        number: epNum,
        title: epTitle,
        url: "animex://" + slug + "|" + epNum,
        thumbnail: epImg,
        image: epImg,
        cover: epImg,
        description: ep.description || "",
        overview: ep.description || "",
        isFiller: Boolean(ep.isFiller),
        filler: Boolean(ep.isFiller),
        duration: ep.length ? Number(ep.length) : undefined,
        rating: ep.rating ? Number(ep.rating) : undefined,
        airDate: ep.airDateUtc || null,
      });
    }

    return {
    id: String(anime.id || slug),
    title: String(anime.titleEnglish || anime.titleRomaji || slug),
    englishTitle: anime.titleEnglish ? String(anime.titleEnglish) : null,
    cover: _pickCover(anime.coverImage),
    url: String(slug),
    description: _stripHtml(anime.description),
    status: String(anime.status || "unknown"),
    genres: anime.genres || [],
    studios: anime.studios || [],
    type: "anime",
    sourceId: SOURCE_ID,
    year: anime.seasonYear ? parseInt(anime.seasonYear, 10) : null,
    malId: anime.malId ? parseInt(anime.malId, 10) : null,
    anilistId: anime.anilistId ? parseInt(anime.anilistId, 10) : null,
    episodes: episodes,
    subCount: subCount || episodes.length,
    dubCount: dubCount,
    };
  });
}

function getEpisodes(url, opts) {
  return getDetail(url, opts).then(function (d) {
    return d.episodes;
  });
}

// ── Streams ──────────────────────────────────────────────────────────────────
function _parseSubs(tracks) {
  var out = [];
  if (!Array.isArray(tracks)) return out;
  var hasDefault = false;
  for (var i = 0; i < tracks.length; i++) {
    var t = tracks[i];
    if (!t || !t.url) continue;
    var u = String(t.url);
    if (u.indexOf("thumbnails.vtt") !== -1) continue;
    if (t.kind && t.kind !== "captions" && t.kind !== "subtitles") continue;
    var label = t.label || t.lang || "Sub";
    var isDef = Boolean(t["default"]);
    if (isDef) hasDefault = true;
    out.push({
      url: u,
      lang: label,
      label: label,
      format: /\.srt(\?|$)/i.test(u) ? "srt" : "vtt",
      default: isDef,
    });
  }
  if (!hasDefault && out.length) {
    for (var j = 0; j < out.length; j++) {
      if (String(out[j].label).toLowerCase().indexOf("eng") !== -1) {
        out[j]["default"] = true;
        hasDefault = true;
        break;
      }
    }
    if (!hasDefault) out[0]["default"] = true;
  }
  return out;
}

function _copySubs(tracks) {
  return tracks.map(function (t) {
    return {
      url: t.url,
      lang: t.lang,
      label: t.label,
      format: t.format || "vtt",
      default: Boolean(t["default"]),
    };
  });
}

function _fetchProvider(slug, epNum, kind, providerId) {
  var u =
    SOURCES_BASE +
    "/sources?id=" +
    encodeURIComponent(slug) +
    "&epNum=" +
    encodeURIComponent(epNum) +
    "&type=" +
    encodeURIComponent(kind) +
    "&providerId=" +
    encodeURIComponent(providerId);
  return _json(u)
    .then(function (data) {
      if (!data || !Array.isArray(data.sources) || !data.sources.length)
        return [];
      var hdr = { "User-Agent": UA };
      if (data.headers) {
        for (var k in data.headers) {
          if (data.headers[k]) hdr[k] = data.headers[k];
        }
      }
      var subs = _parseSubs(data.tracks);
      var out = [];
      for (var i = 0; i < data.sources.length; i++) {
        var s = data.sources[i];
        if (!s || !s.url) continue;
        out.push({
          url: s.url,
          quality: (s.quality || "auto") + " (" + providerId + ")",
          container: /\.m3u8(\?|$)/i.test(s.url) ? "hls" : "mp4",
          headers: hdr,
          kind: kind,
          audioLang: kind === "dub" ? "en" : "ja",
          subtitles: subs,
        });
      }
      return out;
    })
    .catch(function () {
      return [];
    });
}

function getVideoSources(episodeUrl) {
  var raw = String(episodeUrl || "").replace("animex://", "");
  var cut = raw.indexOf("|");
  if (cut < 0) return Promise.reject(new Error("AnimeX: bad episode url"));
  var slug = raw.slice(0, cut);
  var epNum = raw.slice(cut + 1);
  if (!slug || !epNum)
    return Promise.reject(new Error("AnimeX: bad episode params"));

  var providers = ["yuki", "sora"];
  var subJobs = providers.map(function (p) {
    return _fetchProvider(slug, epNum, "sub", p);
  });
  var dubJobs = providers.map(function (p) {
    return _fetchProvider(slug, epNum, "dub", p);
  });

  return Promise.all(subJobs.concat(dubJobs)).then(function (arrs) {
    var subs = [];
    var dubs = [];
    var borrowedTracks = [];

    for (var i = 0; i < arrs.length; i++) {
      var list = arrs[i] || [];
      for (var j = 0; j < list.length; j++) {
        var item = list[j];
        if (item.kind === "sub") {
          subs.push(item);
          if (
            !borrowedTracks.length &&
            item.subtitles &&
            item.subtitles.length
          ) {
            borrowedTracks = item.subtitles;
          }
        } else {
          dubs.push(item);
        }
      }
    }

    var applyBorrowed = function (tracks) {
      if (!tracks || !tracks.length) return;
      for (var d = 0; d < dubs.length; d++) {
        if (!dubs[d].subtitles || !dubs[d].subtitles.length) {
          dubs[d].subtitles = _copySubs(tracks);
        }
      }
    };

    if (borrowedTracks.length) {
      applyBorrowed(borrowedTracks);
      var all = subs.concat(dubs);
      if (!all.length) throw new Error("AnimeX: no playable sources");
      return all;
    }

    if (dubs.length) {
      return _fetchProvider(slug, epNum, "sub", "yuki").then(
        function (retrySubs) {
          for (var r = 0; r < retrySubs.length; r++) {
            if (retrySubs[r].subtitles && retrySubs[r].subtitles.length) {
              applyBorrowed(retrySubs[r].subtitles);
              break;
            }
          }
          var all = subs.concat(dubs);
          if (!all.length) throw new Error("AnimeX: no playable sources");
          return all;
        },
      );
    }

    var out = subs.concat(dubs);
    if (!out.length) throw new Error("AnimeX: no playable sources");
    return out;
  });
}
