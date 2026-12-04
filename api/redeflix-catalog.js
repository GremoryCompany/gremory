'use strict';

// Índice de títulos para busca. O navegador recebe apenas metadados e IDs.
const REDEFLIX_ORIGIN = 'https://redeflixapi.my';
const TMDB_ORIGIN = 'https://api.themoviedb.org';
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

class CatalogError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const catalogCache = new Map();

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

async function fetchText(url, byteLimit, headers) {
  const response = await fetch(url, {
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT)
  });
  if (!response.ok || !response.body) throw new Error('Resposta externa indisponível.');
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

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({error: 'Use GET para consultar o catálogo.'});
  }

  const params = new URL(req.url || '/', 'https://gremory.invalid').searchParams;
  const mode = params.get('mode') || 'movie';
  const query = (params.get('q') || '').trim();
  if (query.length > 120) return res.status(400).json({error: 'Digite até 120 caracteres.'});
  if (mode === 'reel') return res.status(501).json({error: 'A busca por séries curtas ainda não está disponível.'});
  if (!Object.hasOwn(LIST_PATHS, mode)) return res.status(400).json({error: 'Categoria de catálogo inválida.'});

  try {
    const items = mode === 'movie' ? await searchMovies(query) : await searchSeries(mode, query);
    return res.status(200).json({items});
  } catch (error) {
    if (error instanceof CatalogError) return res.status(error.status).json({error: error.message});
    return res.status(502).json({error: 'Não foi possível consultar o catálogo.'});
  }
};
