// AniStream — Anime source. Site: https://anistream.one
// Catalog/details via graphql.animex.one; episodes & direct sources via
// api.anistream.one (yuki + zuna for sub; yuki + ciro for dub, with
// sub-to-dub subtitle fallback and diagnostic logs).

var SOURCE_ID =
  typeof __SOURCE_ID !== "undefined" && __SOURCE_ID
    ? String(__SOURCE_ID)
    : "anistream";

var SITE = "https://anistream.one";
var GRAPHQL_URL = "https://graphql.animex.one/graphql";
var REST_BASE = "https://api.anistream.one/rest/api";
var UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function getInfo() {
  return {
    name: "AniStream",
    lang: "en",
    baseUrl: SITE,
    logo: SITE + "/favicon.svg",
    type: "anime",
    version: "1.1.6-debug",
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
  "query CatalogAnime($filter: AnimeCatalogFilterInput, $sort: [AnimeSortInput!], $limit: Int, $offset: Int) {" +
  " catalogAnime(filter: $filter, sort: $sort, limit: $limit, offset: $offset) {" +
  "  items { id anilistId titleRomaji titleEnglish coverImage bannerImage format status season seasonYear startDateYear averageScore isAdult episodeCount genres }" +
  " }" +
  "}";

var DETAIL_QUERY =
  "query AnimeDetailBase($id: String, $anilistId: Int) {" +
  " anime(id: $id, anilistId: $anilistId) {" +
  "  id anilistId malId titleRomaji titleEnglish coverImage bannerImage backdropUrl" +
  "  description episodeCount status isAdult duration genres format seasonYear season averageScore studios" +
  " }" +
  "}";

function _card(it) {
  var yr = it.startDateYear != null ? it.startDateYear : it.seasonYear;
  return {
    id: String(it.id),
    title: String(it.titleEnglish || it.titleRomaji || it.id),
    cover: _pickCover(it.coverImage) ? String(_pickCover(it.coverImage)) : null,
    url: String(it.id),
    type: "anime",
    sourceId: String(SOURCE_ID),
    year: yr != null ? String(yr) : null,
    rating: it.averageScore ? Math.round(it.averageScore) / 10 : 0,
  };
}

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

function getDetail(url, opts) {
  var slug = String(url || "").trim();
  if (!slug) return Promise.reject(new Error("AniStream: empty id"));
  return Promise.all([
    _gql(DETAIL_QUERY, { id: slug }),
    _json(REST_BASE + "/episodes?id=" + encodeURIComponent(slug)),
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

      var epNum = parseInt(ep.number, 10) || i + 1;
      var epTitle =
        (ep.titles && (ep.titles.en || ep.titles["x-jat"] || ep.titles.ja)) ||
        ep.title ||
        "Episode " + epNum;

      episodes.push({
        id: "sub:" + epNum,
        number: epNum,
        title: String(epTitle),
        url: "anistream://" + slug + "|" + epNum,
      });
    }

    return {
      id: String(slug),
      title: String(anime.titleEnglish || anime.titleRomaji || slug),
      cover: _pickCover(anime.coverImage)
        ? String(_pickCover(anime.coverImage))
        : null,
      url: String(slug),
      description: String(_stripHtml(anime.description)),
      status: String(anime.status || "unknown"),
      genres: Array.isArray(anime.genres) ? anime.genres.map(String) : [],
      studios: [],
      type: "anime",
      sourceId: String(SOURCE_ID),
      year: anime.seasonYear != null ? String(anime.seasonYear) : null,
      malId: anime.malId ? parseInt(anime.malId, 10) : null,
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

function _subFormat(u) {
  if (/\.ass(\?|$)/i.test(u)) return "ass";
  if (/\.srt(\?|$)/i.test(u)) return "srt";
  return "vtt";
}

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
      format: _subFormat(u),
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
      format: t.format || _subFormat(t.url),
      default: Boolean(t["default"]),
    };
  });
}

function _logFallback(msg, payload) {
  try {
    console.log(
      "[zangetsu-sub-fallback] " + msg + " " + JSON.stringify(payload),
    );
  } catch (e) {}
}

function _fetchProvider(slug, epNum, kind, providerId) {
  var u =
    REST_BASE +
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
      if (!data || !Array.isArray(data.sources) || !data.sources.length) {
        _logFallback("empty-sources", {
          slug: slug,
          epNum: epNum,
          kind: kind,
          providerId: providerId,
        });
        return [];
      }
      var isCiro = providerId === "ciro";
      var hdr = {
        "User-Agent": UA,
        Origin: isCiro ? "https://vidcloud.se" : "https://megaplay.buzz",
        Referer: isCiro ? "https://vidcloud.se/" : "https://megaplay.buzz/",
      };
      if (data.headers) {
        for (var k in data.headers) {
          if (data.headers[k]) hdr[k] = data.headers[k];
        }
      }
      var subs = _parseSubs(data.tracks);
      _logFallback("fetched", {
        slug: slug,
        epNum: epNum,
        kind: kind,
        providerId: providerId,
        sources: data.sources.length,
        tracks: subs.length,
        sampleSub: subs[0]
          ? { format: subs[0].format, lang: subs[0].lang, url: subs[0].url }
          : null,
      });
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
    .catch(function (err) {
      _logFallback("fetch-error", {
        slug: slug,
        epNum: epNum,
        kind: kind,
        providerId: providerId,
        err: String(err),
      });
      return [];
    });
}

function getVideoSources(episodeUrl) {
  var raw = String(episodeUrl || "").replace("anistream://", "");
  var cut = raw.indexOf("|");
  if (cut < 0) return Promise.reject(new Error("AniStream: bad episode url"));
  var slug = raw.slice(0, cut);
  var epNum = raw.slice(cut + 1);
  if (!slug || !epNum)
    return Promise.reject(new Error("AniStream: bad episode params"));

  return Promise.all([
    _fetchProvider(slug, epNum, "sub", "yuki"),
    _fetchProvider(slug, epNum, "sub", "zuna"),
    _fetchProvider(slug, epNum, "dub", "yuki"),
    _fetchProvider(slug, epNum, "dub", "ciro"),
  ]).then(function (arrs) {
    var subs = (arrs[0] || []).concat(arrs[1] || []);
    var dubs = (arrs[2] || []).concat(arrs[3] || []);
    var borrowedTracks = [];

    for (var i = 0; i < subs.length; i++) {
      if (subs[i].subtitles && subs[i].subtitles.length) {
        borrowedTracks = subs[i].subtitles;
        break;
      }
    }

    var applyBorrowed = function (tracks, source) {
      if (!tracks || !tracks.length) return;
      var applied = 0;
      for (var d = 0; d < dubs.length; d++) {
        if (!dubs[d].subtitles || !dubs[d].subtitles.length) {
          dubs[d].subtitles = _copySubs(tracks);
          applied++;
        }
      }
      _logFallback("borrowed", {
        source: source,
        tracks: tracks.length,
        dubStreamsUpdated: applied,
        totalDubStreams: dubs.length,
      });
    };

    var finalize = function (all) {
      _logFallback("summary", {
        slug: slug,
        epNum: epNum,
        subCounts: subs.map(function (s) {
          return s.subtitles ? s.subtitles.length : 0;
        }),
        dubCounts: dubs.map(function (d) {
          return d.subtitles ? d.subtitles.length : 0;
        }),
      });
      if (!all.length) throw new Error("AniStream: no playable sources");
      return all;
    };

    if (borrowedTracks.length) {
      applyBorrowed(borrowedTracks, "initial-sub");
      return finalize(subs.concat(dubs));
    }

    if (dubs.length) {
      _logFallback("retry-sub-start", {
        slug: slug,
        epNum: epNum,
        dubStreams: dubs.length,
      });
      return _fetchProvider(slug, epNum, "sub", "yuki").then(
        function (retrySubs) {
          var found = null;
          for (var r = 0; r < retrySubs.length; r++) {
            if (retrySubs[r].subtitles && retrySubs[r].subtitles.length) {
              found = retrySubs[r].subtitles;
              break;
            }
          }
          if (found) {
            applyBorrowed(found, "retry-yuki-sub");
          } else {
            _logFallback("borrow-skipped", {
              reason: "no-sub-tracks-after-retry",
              dubStreams: dubs.length,
            });
          }
          return finalize(subs.concat(dubs));
        },
      );
    }

    _logFallback("borrow-skipped", {
      reason: "no-dub-streams",
      subStreams: subs.length,
    });
    return finalize(subs.concat(dubs));
  });
}
