/**
 * AniStream provider for Zangetsu
 * Source: https://anistream.one
 * Version: 1.0.0
 */

const GRAPHQL_URL = "https://graphql.animex.one/graphql";
const REST_BASE = "https://api.anistream.one/rest/api";
const SITE_ORIGIN = "https://anistream.one";

const API_HEADERS = {
  "User-Agent": "Mozilla/5.0",
  Origin: SITE_ORIGIN,
  Referer: `${SITE_ORIGIN}/`,
  Accept: "application/json",
};

const CATALOG_QUERY = `
  query CatalogAnime(
    $filter: AnimeCatalogFilterInput
    $sort: [AnimeSortInput!]
    $limit: Int
    $offset: Int
  ) {
    catalogAnime(filter: $filter, sort: $sort, limit: $limit, offset: $offset) {
      items {
        id
        anilistId
        titleRomaji
        titleEnglish
        coverImage
        bannerImage
        format
        status
        season
        seasonYear
        startDateYear
        averageScore
        isAdult
        episodeCount
        genres
      }
      hasNextPage
    }
  }
`;

const DETAIL_QUERY = `
  query AnimeDetailBase($id: String, $anilistId: Int) {
    anime(id: $id, anilistId: $anilistId) {
      id
      anilistId
      malId
      titleRomaji
      titleEnglish
      coverImage
      bannerImage
      backdropUrl
      description
      episodeCount
      status
      isAdult
      duration
      genres
      format
      seasonYear
      season
      averageScore
      studios
    }
  }
`;

async function gql(query, variables = {}) {
  const res = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      ...API_HEADERS,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) {
    throw new Error(`AniStream GraphQL error: HTTP ${res.status}`);
  }
  const json = await res.json();
  if (json.errors && json.errors.length) {
    throw new Error(json.errors[0].message || "GraphQL query failed");
  }
  return json.data;
}

function pickPoster(coverImage) {
  if (!coverImage) return "";
  if (typeof coverImage === "string") return coverImage;
  return coverImage.extraLarge || coverImage.large || coverImage.medium || "";
}

function stripHtml(html) {
  if (!html) return "";
  return String(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

async function search(query) {
  const data = await gql(CATALOG_QUERY, {
    filter: { query },
    sort: [{ field: "POPULARITY", direction: "DESC" }],
    limit: 24,
    offset: 0,
  });

  const items = data?.catalogAnime?.items || [];
  return items.map((item) => ({
    id: item.id,
    title: item.titleEnglish || item.titleRomaji || item.id,
    poster: pickPoster(item.coverImage),
    anilistId: item.anilistId || undefined,
    year: item.startDateYear || item.seasonYear || undefined,
    type: item.format || "TV",
  }));
}

async function getDetail(id) {
  const [detailData, epRes] = await Promise.all([
    gql(DETAIL_QUERY, { id }),
    fetch(`${REST_BASE}/episodes?id=${encodeURIComponent(id)}`, {
      headers: API_HEADERS,
    }),
  ]);

  if (!epRes.ok) {
    throw new Error(`AniStream episodes error: HTTP ${epRes.status}`);
  }

  const anime = detailData?.anime || {};
  const rawEpisodes = await epRes.json();

  const episodes = (Array.isArray(rawEpisodes) ? rawEpisodes : []).map(
    (ep) => ({
      id: `${id}::${ep.number}::${ep.hasSub ? "sub" : "dub"}`,
      number: Number(ep.number),
      title: ep.titles?.en || ep.titles?.["x-jat"] || `Episode ${ep.number}`,
      image: ep.img || "",
      description: ep.description || "",
      isFiller: Boolean(ep.isFiller),
      hasSub: Boolean(ep.hasSub),
      hasDub: Boolean(ep.hasDub),
    }),
  );

  return {
    id: anime.id || id,
    title: anime.titleEnglish || anime.titleRomaji || id,
    poster: pickPoster(anime.coverImage),
    banner: anime.backdropUrl || anime.bannerImage || "",
    description: stripHtml(anime.description),
    genres: anime.genres || [],
    status: anime.status || "",
    year: anime.seasonYear || undefined,
    malId: anime.malId ? Number(anime.malId) : undefined,
    anilistId: anime.anilistId ? Number(anime.anilistId) : undefined,
    episodes,
  };
}

async function fetchSources(slug, epNum, audioType, providerId) {
  const url =
    `${REST_BASE}/sources?id=${encodeURIComponent(slug)}` +
    `&epNum=${encodeURIComponent(epNum)}` +
    `&type=${encodeURIComponent(audioType)}` +
    `&providerId=${encodeURIComponent(providerId)}`;

  const res = await fetch(url, { headers: API_HEADERS });
  if (!res.ok) return null;

  const data = await res.json();
  if (!data || !Array.isArray(data.sources) || data.sources.length === 0) {
    return null;
  }
  return data;
}

async function getStreams(episodeId, options = {}) {
  const [slug, epNum, defaultType] = String(episodeId).split("::");
  const audioType = options.type || defaultType || "sub";

  const providerOrder = options.providerId
    ? [options.providerId]
    : audioType === "dub"
      ? ["yuki"]
      : ["yuki", "zuna"];

  let data = null;
  let usedProvider = "";

  for (const providerId of providerOrder) {
    try {
      const candidate = await fetchSources(slug, epNum, audioType, providerId);
      if (candidate) {
        data = candidate;
        usedProvider = providerId;
        break;
      }
    } catch (_) {
      // Fall through to the next direct provider
    }
  }

  if (!data) {
    throw new Error(
      `No direct streams found for ${slug} ep ${epNum} (${audioType})`,
    );
  }

  const streamHeaders = data.headers || {
    Origin: "https://megaplay.buzz",
    Referer: "https://megaplay.buzz/",
  };

  let subtitles = (data.tracks || [])
    .filter((t) => t.url && t.label && !t.url.includes("thumbnails.vtt"))
    .map((t) => ({
      url: t.url,
      lang: t.lang || t.label.toLowerCase(),
      label: t.label,
      default: Boolean(t.default),
    }));

  // If dub came back without subtitles, borrow them from sub
  if (audioType === "dub" && subtitles.length === 0) {
    try {
      const subData = await fetchSources(slug, epNum, "sub", "yuki");
      if (subData && Array.isArray(subData.tracks)) {
        subtitles = subData.tracks
          .filter((t) => t.url && t.label && !t.url.includes("thumbnails.vtt"))
          .map((t) => ({
            url: t.url,
            lang: t.lang || t.label.toLowerCase(),
            label: t.label,
            default: Boolean(t.default),
          }));
      }
    } catch (_) {
      // Ignore fallback error
    }
  }

  return data.sources.map((src) => ({
    url: src.url,
    quality: src.quality || "auto",
    server: usedProvider,
    isM3U8:
      src.type === "video/mpegurl" ||
      (typeof src.url === "string" && src.url.includes(".m3u8")),
    headers: streamHeaders,
    subtitles,
    chapters: data.chapters || [],
  }));
}

module.exports = {
  search,
  getDetail,
  getStreams,
};
