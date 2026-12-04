'use strict';

// Índice de títulos para busca. O navegador recebe apenas metadados e IDs.
const REDEFLIX_ORIGIN = 'https://redeflixapi.my';
const VIDSRC_ORIGIN = 'https://vidsrc.sh';
const TMDB_ORIGIN = 'https://api.themoviedb.org';
const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const WIKIDATA_AGENT = 'GremoryWatchParty/1.0 (https://gremory2.vercel.app/)';
const LIST_PATHS = Object.freeze({
  movie: '/list-movie-ids.txt',
  tv: '/list-tv-ids.txt',
  anime: '/list-anime-ids.txt',
  dorama: '/list-dorama-ids.txt'
});
const CATALOG_TTL = 15 * 60_000;
const MOVIE_LIST_LIMIT = 2 * 1024 * 1024;
const SERIES_LIST_LIMIT = 16 * 1024 * 1024;
const TMDB_LIMIT = 512 * 1024;
const RESULT_LIMIT = 20;
const MAX_EPISODES = 2_000;
const REQUEST_TIMEOUT = 5_000;
const VIDSRC_RECENT_TTL = 5 * 60_000;
const VIDSRC_RECENT_PAGES = [1, 2, 3];
const WIKIDATA_SEARCH_LIMIT = 12;
const WIKIDATA_BODY_LIMIT = 4 * 1024 * 1024;
const WIKIDATA_CACHE_LIMIT = 96;

class CatalogError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const catalogCache = new Map();
const vidsrcCache = new Map();
const wikidataCache = new Map();

function normalizeId(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const id = String(value).trim();
  return /^[1-9]\d{0,11}$/.test(id) ? id : null;
}

function cleanTitle(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
}

function parseYear(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const year = Number(String(value).match(/^\d{4}(?:-\d{2}-\d{2})?$/)?.[0].slice(0, 4));
  return year >= 1800 && year <= 2200 ? year : null;
}

function foldTitle(value) {
  return value.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().trim();
}

async function fetchText(url, byteLimit, headers, allowMissing = false) {
  const response = await fetch(url, {
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT)
  });
  if (allowMissing && response.status === 404) {
    await response.body?.cancel();
    return null;
  }
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error('Resposta externa indisponível.');
  }
  if (Number(response.headers.get('content-length')) > byteLimit) {
    await response.body.cancel();
    throw new Error('Resposta externa maior que o limite.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > byteLimit) {
        await reader.cancel();
        throw new Error('Resposta externa maior que o limite.');
      }
      chunks.push(decoder.decode(chunk.value, {stream: true}));
    }
    chunks.push(decoder.decode());
    return chunks.join('');
  } finally {
    reader.releaseLock();
  }
}

function validEpisode(value) {
  if (typeof value === 'number' || typeof value === 'string') {
    const n = Number(normalizeId(value));
    return n > 0 && n <= MAX_EPISODES ? n : null;
  }
  return null;
}

function episodeNumbers(value) {
  const count = validEpisode(value);
  if (count) return Array.from({length: count}, (_, index) => index + 1);
  if (Array.isArray(value)) {
    return value.map(item => validEpisode(item?.episodio ?? item?.episode ?? item?.episode_number ?? item))
      .filter(Boolean);
  }
  if (value && typeof value === 'object') {
    const episodes = value.episodios ?? value.episodes ?? value.episode_count;
    if (episodes !== undefined) return episodeNumbers(episodes);
    return Object.keys(value).map(validEpisode).filter(Boolean);
  }
  return [];
}

function normalizeSeasons(value) {
  if (!value || typeof value !== 'object') return undefined;
  const seasons = {};
  let remaining = MAX_EPISODES;
  const entries = Array.isArray(value)
    ? value.map(season => [season?.temporada ?? season?.season ?? season?.season_number, season])
    : Object.entries(value);
  for (const [key, data] of entries) {
    const season = key === 0 || key === '0' ? 0 : validEpisode(key);
    if (season === null || season > 200 || seasons[season]) continue;
    const episodes = [...new Set(episodeNumbers(data))].sort((a,b) => a-b).slice(0, remaining);
    if (!episodes.length) continue;
    seasons[season] = episodes;
    remaining -= episodes.length;
    if (!remaining) break;
  }
  return Object.keys(seasons).length ? seasons : undefined;
}

function parseMovieIds(text) {
  const ids = new Set(text.split(/\r?\n/).map(normalizeId).filter(Boolean));
  if (!ids.size && text.trim()) throw new Error('Lista de filmes inválida.');
  return ids;
}

function parseSeriesList(text) {
  const payload = JSON.parse(text);
  if (!Array.isArray(payload?.items)) throw new Error('Lista de séries inválida.');
  const items = new Map();
  for (const row of payload.items) {
    const id = normalizeId(row?.id_tmdb);
    const title = cleanTitle(row?.nome);
    if (!id || !title || items.has(id)) continue;
    items.set(id, {id, title, year: parseYear(row.ano), rawSeasons: row.temporadas});
  }
  if (!items.size && payload.items.length) throw new Error('Nenhum registro da lista é válido.');
  return items;
}

function getCatalog(mode) {
  const previous = catalogCache.get(mode);
  if (previous?.pending) return previous.pending;
  if (previous?.expires > Date.now()) return Promise.resolve(previous.items);
  const entry = {};
  const url = new URL(LIST_PATHS[mode], REDEFLIX_ORIGIN);
  const limit = mode === 'movie' ? MOVIE_LIST_LIMIT : SERIES_LIST_LIMIT;
  entry.pending = fetchText(url, limit).then(text => {
    entry.items = mode === 'movie' ? parseMovieIds(text) : parseSeriesList(text);
    entry.expires = Date.now() + CATALOG_TTL;
    return entry.items;
  }).catch(() => {
    catalogCache.delete(mode);
    throw new CatalogError(502, 'O catálogo do RedeFlix está indisponível. Tente novamente.');
  }).finally(() => {
    entry.pending = null;
  });
  catalogCache.set(mode, entry);
  return entry.pending;
}

async function fetchTmdb(path, token, params = {}) {
  const url = new URL(path, TMDB_ORIGIN);
  url.searchParams.set('language', 'pt-BR');
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const headers = {Accept: 'application/json', Authorization: `Bearer ${token}`};
  try {
    return JSON.parse(await fetchText(url, TMDB_LIMIT, headers));
  } catch {
    throw new CatalogError(502, 'A busca por título no TMDB está indisponível. Tente pelo ID do filme.');
  }
}

function tmdbMovie(row) {
  const id = normalizeId(row?.id);
  const title = cleanTitle(row?.title) || cleanTitle(row?.original_title);
  if (!id || !title || row.adult === true) return null;
  return {id, title, year: parseYear(row.release_date)};
}

async function searchMovies(query) {
  const token = process.env.TMDB_READ_TOKEN?.trim();
  const id = normalizeId(query);
  if (!query) throw new CatalogError(400, 'Digite o título ou o ID do filme no TMDB.');
  if (!id && !token) {
    throw new CatalogError(503, 'A busca de filmes por título precisa ser configurada. Por enquanto, use o ID numérico do TMDB.');
  }
  if (id) {
    const movieIds = await getCatalog('movie');
    if (movieIds.has(id)) {
      const fallback = {id, title: 'Filme #' + id, year: null};
      if (!token) return [fallback];
      const details = await fetchTmdb('/3/movie/' + id, token).catch(() => null);
      if (details?.adult === true) return [];
      return [tmdbMovie(details) || fallback];
    }
    // Títulos numéricos também podem ser pesquisados quando houver acesso ao TMDB.
    if (!token) return [];
  }

  const [movieIds, matches] = await Promise.all([
    getCatalog('movie'),
    fetchTmdb('/3/search/movie', token, {query, include_adult: 'false', region: 'BR'})
  ]);
  if (!Array.isArray(matches?.results)) throw new CatalogError(502, 'A busca por título retornou dados inválidos.');
  const items = new Map();
  for (const row of matches.results) {
    const item = tmdbMovie(row);
    if (item && movieIds.has(item.id)) items.set(item.id, item);
    if (items.size === RESULT_LIMIT) break;
  }
  return [...items.values()];
}

function titleRank(title, query) {
  if (!query || title === query) return 0;
  if (title.startsWith(query)) return 1;
  return title.includes(query) ? 2 : -1;
}

async function searchSeries(mode, query) {
  const list = await getCatalog(mode);
  const id = normalizeId(query);
  const matches = id && list.has(id) ? [list.get(id)] : [];
  if (!matches.length) {
    const needle = foldTitle(query);
    const ranked = [[], [], []];
    for (const item of list.values()) {
      const rank = titleRank(foldTitle(item.title), needle);
      if (rank < 0 || ranked[rank].length >= RESULT_LIMIT) continue;
      ranked[rank].push(item);
      if (ranked[0].length === RESULT_LIMIT) break;
    }
    matches.push(...ranked.flat().slice(0, RESULT_LIMIT));
  }
  return matches.map(({id, title, year, rawSeasons}) => {
    const seasons = normalizeSeasons(rawSeasons);
    return seasons ? {id, title, year, seasons} : {id, title, year};
  });
}

function imdbId(value) {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  return /^tt\d{7,12}$/i.test(id) ? id.toLowerCase() : null;
}

function vidsrcId(value) {
  return imdbId(value) || normalizeId(value);
}

function vidsrcSeasons(value) {
  if (!Array.isArray(value)) return undefined;
  const seasons = {};
  let remaining = MAX_EPISODES;
  for (const item of value) {
    const season = item?.season === 0 || item?.season === '0' ? 0 : validEpisode(item?.season);
    const first = validEpisode(item?.first_episode);
    const last = validEpisode(item?.last_episode);
    const count = validEpisode(item?.episodes);
    // Se a contagem indica lacunas, deixe o seletor do provedor mostrar os episódios exatos.
    if (season === null || season > 200 || seasons[season] || !first || !last || count !== last - first + 1) continue;
    const length = Math.min(count, remaining);
    seasons[season] = Array.from({length}, (_, index) => first + index);
    remaining -= length;
    if (!remaining) break;
  }
  return Object.keys(seasons).length ? seasons : undefined;
}

function vidsrcItem(row, fromFeed = false) {
  const id = normalizeId(row?.tmdb_id) || vidsrcId(row?.imdb_id);
  let title = cleanTitle(row?.title);
  if (!id || !title) return null;
  let year = parseYear(row?.year);
  if (fromFeed) {
    const suffix = title.match(/\s+(?:\((\d{4})\)|(\d{4}))$/);
    const suffixYear = parseYear(suffix?.[1] || suffix?.[2]);
    if (suffixYear && (!year || year === suffixYear)) {
      year = suffixYear;
      title = title.slice(0, suffix.index);
    }
  }
  const seasons = vidsrcSeasons(row?.seasons);
  return seasons ? {id, title, year, seasons} : {id, title, year};
}

function readVidSrc(path, byteLimit = TMDB_LIMIT, allowMissing = false) {
  const url = new URL(path, VIDSRC_ORIGIN);
  return fetchText(url, byteLimit, undefined, allowMissing);
}

function cachedLookup(cache, key, ttl, load, maxEntries = Infinity) {
  const previous = cache.get(key);
  if (previous?.pending) return previous.pending;
  if (previous?.expires > Date.now()) return Promise.resolve(previous.items);
  cache.delete(key);
  if (cache.size >= maxEntries) {
    for (const [oldKey, oldEntry] of cache) {
      if (!oldEntry.pending) {
        cache.delete(oldKey);
        break;
      }
    }
  }
  const entry = {};
  entry.pending = load().then(items => {
    entry.items = items;
    entry.expires = Date.now() + ttl;
    return items;
  }).catch(error => {
    if (cache.get(key) === entry) cache.delete(key);
    throw error;
  }).finally(() => {
    entry.pending = null;
  });
  if (cache.size < maxEntries) cache.set(key, entry);
  return entry.pending;
}

async function readVidSrcRecent(mode) {
  const category = mode === 'movie' ? 'movies' : 'tvshows';
  const pages = await Promise.allSettled(VIDSRC_RECENT_PAGES.map(async page => {
    const payload = JSON.parse(await readVidSrc('/' + category + '/latest/page-' + page + '.json'));
    if (!Array.isArray(payload?.result)) throw new Error('Página de catálogo inválida.');
    return payload.result.slice(0, 50);
  }));
  if (pages.every(page => page.status === 'rejected')) throw new Error('Lista de recentes indisponível.');
  const items = new Map();
  for (const page of pages) {
    if (page.status !== 'fulfilled') continue;
    for (const record of page.value) {
      const item = vidsrcItem(record, true);
      if (item && !items.has(item.id)) items.set(item.id, item);
    }
  }
  return [...items.values()];
}

async function searchVidSrcRecent(mode, query) {
  try {
    const feed = await cachedLookup(vidsrcCache, 'recent:' + mode, VIDSRC_RECENT_TTL, () => readVidSrcRecent(mode));
    const needle = foldTitle(query);
    const ranked = [[], [], []];
    for (const item of feed) {
      const rank = titleRank(foldTitle(item.title), needle);
      if (rank >= 0) ranked[rank].push(item);
    }
    return {items: ranked.flat().slice(0, RESULT_LIMIT), scope: 'recent'};
  } catch {
    throw new CatalogError(502, 'Os títulos recentes do VidSrc estão indisponíveis. Tente novamente.');
  }
}

function getVidSrcIds(mode, kind) {
  return cachedLookup(vidsrcCache, 'ids:' + mode + ':' + kind, CATALOG_TTL, async () => {
    const text = await readVidSrc('/ids/' + mode + '_' + kind + '.txt', MOVIE_LIST_LIMIT);
    if (kind === 'tmdb') return parseMovieIds(text);
    const ids = new Set(text.split(/\r?\n/).map(imdbId).filter(Boolean));
    if (!ids.size && text.trim()) throw new Error('Lista IMDb inválida.');
    return ids;
  });
}

async function searchVidSrcByTitle(mode, query, token) {
  const [ids, catalog] = await Promise.all([
    getVidSrcIds(mode, 'tmdb'),
    fetchTmdb('/3/search/' + mode, token, {query, include_adult: 'false'})
  ]);
  if (!Array.isArray(catalog?.results)) throw new Error('Busca por título inválida.');
  const items = new Map();
  for (const record of catalog.results) {
    const item = mode === 'movie' ? tmdbMovie(record) : tmdbMovie({
      id: record?.id,
      title: record?.name,
      original_title: record?.original_name,
      release_date: record?.first_air_date,
      adult: record?.adult
    });
    if (item && ids.has(item.id)) items.set(item.id, item);
    if (items.size === RESULT_LIMIT) break;
  }
  return {items: [...items.values()], scope: 'catalog'};
}

async function readWikidata(action, params) {
  const url = new URL(WIKIDATA_API);
  url.search = new URLSearchParams({action, format: 'json', ...params}).toString();
  const headers = {Accept: 'application/json', 'User-Agent': WIKIDATA_AGENT};
  const data = JSON.parse(await fetchText(url, WIKIDATA_BODY_LIMIT, headers));
  if (data?.error) throw new Error('Busca no Wikidata indisponível.');
  return data;
}

const WIKIDATA_LANGUAGES = ['pt-br', 'pt', 'en'];

async function getWikidataEntities(query) {
  const queryKey = query.normalize('NFC').toLowerCase();
  return cachedLookup(wikidataCache, queryKey, CATALOG_TTL, async () => {
    const searches = await Promise.allSettled(['pt', 'en'].map(language => readWikidata('wbsearchentities', {
      search: query,
      language,
      type: 'item',
      limit: WIKIDATA_SEARCH_LIMIT
    })));
    const candidateTitles = new Map();
    let complete = true;
    let hasSearch = false;
    for (const response of searches) {
      if (response.status !== 'fulfilled' || !Array.isArray(response.value?.search)) {
        complete = false;
        continue;
      }
      hasSearch = true;
      for (const item of response.value.search.slice(0, WIKIDATA_SEARCH_LIMIT)) {
        if (/^Q[1-9]\d{0,15}$/.test(item?.id) && !candidateTitles.has(item.id)) {
          candidateTitles.set(item.id, cleanTitle(item.label));
        }
      }
    }
    if (!hasSearch) throw new Error('Busca no Wikidata indisponível.');
    if (!candidateTitles.size) return {entities: [], complete};

    const payload = await readWikidata('wbgetentities', {
      ids: [...candidateTitles.keys()].join('|'),
      props: 'labels|aliases|claims',
      languages: WIKIDATA_LANGUAGES.join('|')
    });
    if (!payload?.entities || typeof payload.entities !== 'object') throw new Error('Metadados inválidos.');
    const entities = [];
    for (const [key, candidateTitle] of candidateTitles) {
      const item = payload.entities[key];
      if (!item || item.missing !== undefined) continue;
      entities.push({item, candidateTitle});
    }
    return {entities, complete};
  }, WIKIDATA_CACHE_LIMIT);
}

function claimValues(item, property) {
  const statements = item.claims?.[property];
  if (!Array.isArray(statements)) return [];
  return statements.filter(statement => statement?.rank !== 'deprecated')
    .map(statement => statement?.mainsnak?.datavalue?.value);
}

function wikidataYear(item) {
  const years = claimValues(item, 'P577')
    .map(value => parseYear(typeof value?.time === 'string' ? value.time.match(/^\+(\d{4})-/)?.[1] : null))
    .filter(Boolean);
  return years.length ? Math.min(...years) : null;
}

function matchWikidataItems(entities, mode, query, tmdbIds, imdbIds) {
  const ranked = [[], [], [], []];
  const seen = new Set();
  const needle = foldTitle(query);
  const tmdbProperty = mode === 'movie' ? 'P4947' : 'P4983';
  for (const {item, candidateTitle} of entities) {
    const id = claimValues(item, tmdbProperty).map(normalizeId).find(value => tmdbIds.has(value))
      || claimValues(item, 'P345').map(imdbId).find(value => imdbIds.has(value));
    if (!id || seen.has(id)) continue;
    const labels = WIKIDATA_LANGUAGES.map(language => cleanTitle(item.labels?.[language]?.value));
    const title = labels.find(Boolean) || candidateTitle;
    if (!title) continue;
    seen.add(id);
    const aliases = WIKIDATA_LANGUAGES.flatMap(language => {
      const values = item.aliases?.[language];
      return Array.isArray(values) ? values.map(alias => cleanTitle(alias?.value)) : [];
    });
    const ranks = [...labels, ...aliases, candidateTitle].map(label => titleRank(foldTitle(label), needle))
      .filter(rank => rank >= 0);
    const rank = ranks.length ? Math.min(...ranks) : 3;
    ranked[rank].push({id, title, year: wikidataYear(item)});
  }
  return ranked.flat().slice(0, RESULT_LIMIT);
}

async function searchVidSrcByWikidata(mode, query) {
  const [{entities, complete}, [tmdb, imdb]] = await Promise.all([
    getWikidataEntities(query),
    Promise.allSettled([getVidSrcIds(mode, 'tmdb'), getVidSrcIds(mode, 'imdb')])
  ]);
  const items = matchWikidataItems(entities, mode, query, tmdb.value || new Set(), imdb.value || new Set());
  if (!items.length && (!complete || tmdb.status !== 'fulfilled' || imdb.status !== 'fulfilled')) {
    throw new Error('Busca no catálogo incompleta.');
  }
  return {items, scope: 'catalog'};
}

async function searchVidSrc(mode, query) {
  if (mode !== 'movie' && mode !== 'tv') {
    throw new CatalogError(400, 'Escolha filmes ou séries para pesquisar no VidSrc.');
  }
  const id = vidsrcId(query);
  if (id) {
    try {
      const text = await readVidSrc('/info/' + mode + '/' + id + '.json', TMDB_LIMIT, true);
      if (text === null) return {items: []};
      const data = JSON.parse(text);
      const item = data?.type === mode ? vidsrcItem(data) : null;
      if (!item) throw new Error('Metadados inválidos.');
      return {items: [item]};
    } catch {
      throw new CatalogError(502, 'Não foi possível consultar esse ID no VidSrc. Tente novamente.');
    }
  }
  const token = process.env.TMDB_READ_TOKEN?.trim();
  let checkedCatalog = false;
  if (!query) return searchVidSrcRecent(mode, query);
  if (token) {
    try {
      const wide = await searchVidSrcByTitle(mode, query, token);
      if (wide.items.length) return wide;
      checkedCatalog = true;
    } catch {
      // O Wikidata também pode encontrar o título pelo ID IMDb.
    }
  }
  try {
    const wide = await searchVidSrcByWikidata(mode, query);
    if (wide.items.length) return wide;
    checkedCatalog = true;
  } catch {
    // A lista de recentes continua disponível se a busca ampla falhar.
  }
  if (!checkedCatalog) return searchVidSrcRecent(mode, query);
  const recent = await searchVidSrcRecent(mode, query).catch(() => null);
  return recent?.items.length ? recent : {items: [], scope: 'catalog'};
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({error: 'Use GET para consultar o catálogo.'});
  }

  const params = new URL(req.url || '/', 'https://gremory.invalid').searchParams;
  const provider = params.get('provider') || 'redeflix';
  const mode = params.get('mode') || 'movie';
  const query = (params.get('q') || '').trim();
  if (query.length > 120) return res.status(400).json({error: 'Digite até 120 caracteres.'});
  if (provider !== 'redeflix' && provider !== 'vidsrc') {
    return res.status(400).json({error: 'Provedor de catálogo inválido.'});
  }

  try {
    if (provider === 'vidsrc') return res.status(200).json(await searchVidSrc(mode, query));
    if (mode === 'reel') return res.status(501).json({error: 'A busca por séries curtas ainda não está disponível.'});
    if (!Object.hasOwn(LIST_PATHS, mode)) return res.status(400).json({error: 'Categoria de catálogo inválida.'});
    const items = mode === 'movie' ? await searchMovies(query) : await searchSeries(mode, query);
    return res.status(200).json({items});
  } catch (error) {
    if (error instanceof CatalogError) return res.status(error.status).json({error: error.message});
    return res.status(502).json({error: 'Não foi possível consultar o catálogo.'});
  }
};
