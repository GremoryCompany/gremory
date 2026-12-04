const origin = 'https://redeflixapi.my';
export const VIDSRC_ORIGIN = 'https://vidsrc.sh';
const idPattern = '[1-9]\\d{0,11}';
const vidSrcId = '(?:tt[0-9]{7,12}|' + idPattern + ')';
const episodePattern = '[1-9]\\d{0,3}';
const seasonPattern = '(?:0|' + episodePattern + ')';
const vidSrcMoviePath = new RegExp('^/embed/movie/(' + vidSrcId + ')$');
const vidSrcSeriesPath = new RegExp('^/embed/tv/(' + vidSrcId + ')(?:/(' + seasonPattern + ')(?:/|-)(' + episodePattern + '))?$');
const playerPath = new RegExp(
  '^/(?:filme/' + idPattern +
  '|serie/' + idPattern + '/(?:0|' + episodePattern + ')/' + episodePattern +
  '|reel/' + idPattern + '/' + episodePattern + ')$'
);

export function redeflixPlayerUrl(value) {
  try {
    const url = new URL(value);
    if (url.origin !== origin || url.username || url.password || url.search || url.hash) return '';
    return playerPath.test(url.pathname) ? url.href : '';
  } catch {
    return '';
  }
}

export function parseVidSrcPlayer(value) {
  try {
    const url = new URL(value);
    if (url.origin !== VIDSRC_ORIGIN || url.username || url.password || url.hash || url.search) return null;
    const movie = url.pathname.match(vidSrcMoviePath);
    if (movie) return {href: url.href, id: movie[1], type: 'movie', fixedItem: true};
    const series = url.pathname.match(vidSrcSeriesPath);
    if (!series) return null;
    const [, id, season, episode] = series;
    const href = VIDSRC_ORIGIN + '/embed/tv/' + id + (season === undefined ? '' : '/' + season + '/' + episode);
    return {
      href, id, type: 'tv', fixedItem: season !== undefined,
      season: season === undefined ? undefined : Number(season),
      episode: episode === undefined ? undefined : Number(episode)
    };
  } catch {
    return null;
  }
}

export function readVidSrcEvent(event, frame, player) {
  if (!frame || event.origin !== VIDSRC_ORIGIN || event.source !== frame.contentWindow) return null;
  const payload = event.data?.type === 'PLAYER_EVENT' ? event.data.data : null;
  const info = payload?.player_info;
  const status = payload?.player_status;
  const position = payload?.player_progress;
  if (!info || info.mediaType !== player.type || ![String(info.tmdb), String(info.imdb)].includes(player.id)) return null;
  if (player.type === 'tv' && (Number(info.season) !== player.season || Number(info.episode) !== player.episode)) return null;
  if (!['playing', 'paused', 'completed', 'seeked'].includes(status)) return null;
  if (!Number.isFinite(position) || position < 0 || position > 86400) return null;
  return {status, position};
}

function createChoice(text, values) {
  const label = document.createElement('label');
  label.textContent = text;
  const select = document.createElement('select');
  for (const value of values) select.add(new Option(value, value));
  label.append(select);
  return {label, select};
}

function renderResult(item, category, provider, onSelect, onLookup) {
  const row = document.createElement('article');
  row.className = 'watch-redeflix-result';
  const title = document.createElement('strong');
  title.textContent = item.year ? item.title + ' (' + item.year + ')' : item.title;
  row.append(title);

  const selectButton = document.createElement('button');
  selectButton.className = 'btn';
  selectButton.type = 'button';
  selectButton.textContent = 'Selecionar na sala';

  const vidSrc = provider === 'vidsrc';
  let path = () => (vidSrc ? '/embed/movie/' : '/filme/') + item.id;
  if (category !== 'movie') {
    const seasons = item.seasons || {};
    const numbers = Object.keys(seasons).sort((a, b) => Number(a) - Number(b));
    if (!numbers.length) {
      if (vidSrc && onLookup) {
        selectButton.textContent = 'Ver episódios';
        selectButton.addEventListener('click', () => onLookup(item.id));
        row.append(selectButton);
        return row;
      }
      const message = document.createElement('small');
      message.className = 'muted';
      message.textContent = 'Episódios indisponíveis no catálogo.';
      row.append(message);
      return row;
    }

    const season = createChoice('Temporada', numbers);
    const episode = createChoice('Episódio', seasons[numbers[0]]);
    season.select.addEventListener('change', () => {
      const options = seasons[season.select.value].map(value => new Option(value, value));
      episode.select.replaceChildren(...options);
    });
    row.append(season.label, episode.label);
    path = () => [vidSrc ? '/embed/tv' : '/serie', item.id, season.select.value, episode.select.value].join('/');
  }

  selectButton.addEventListener('click', () => {
    const url = vidSrc
      ? parseVidSrcPlayer(VIDSRC_ORIGIN + path())?.href
      : redeflixPlayerUrl(origin + path());
    if (url) onSelect(url);
  });
  row.append(selectButton);
  return row;
}

export function bindRedeflixSearch(onSelect) {
  const form = document.getElementById('watchRedeflixSearch');
  if (!form) return;
  const query = document.getElementById('watchRedeflixQuery');
  const provider = document.getElementById('watchCatalogProvider');
  const category = document.getElementById('watchRedeflixCategory');
  const status = document.getElementById('watchRedeflixStatus');
  const results = document.getElementById('watchRedeflixResults');
  let request;

  function clearResults() {
    request?.abort();
    results.replaceChildren();
    status.textContent = '';
  }
  function updateProviderOptions() {
    const vidSrc = provider.value === 'vidsrc';
    if (vidSrc && !['movie', 'tv'].includes(category.value)) category.value = 'tv';
    for (const option of category.options) {
      option.disabled = vidSrc && !['movie', 'tv'].includes(option.value);
      option.hidden = option.disabled;
    }
    query.placeholder = vidSrc ? 'Deixe em branco para ver os recentes do VidSrc' : 'Digite um título ou ID TMDB';
  }
  category.addEventListener('change', clearResults);
  provider.addEventListener('change', () => {
    clearResults();
    updateProviderOptions();
  });
  updateProviderOptions();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const title = query.value.trim();
    const source = provider.value;
    if (!title && source !== 'vidsrc') {
      status.textContent = 'Digite um título ou ID TMDB.';
      return;
    }

    request?.abort();
    const current = new AbortController();
    request = current;
    const mode = category.value;
    const params = new URLSearchParams({provider: source, mode, q: title});
    results.replaceChildren();
    status.textContent = 'Pesquisando no catálogo...';

    try {
      const response = await fetch('/api/redeflix-catalog?' + params, {signal: current.signal});
      const data = await response.json();
      if (current.signal.aborted) return;
      if (!response.ok) {
        status.textContent = data.error || 'A busca está indisponível. Tente novamente.';
        return;
      }
      const lookup = /^(?:tt\d{7,12}|[1-9]\d{0,11})$/i.test(title) ? null : id => {
        query.value = id;
        form.requestSubmit();
      };
      const rows = data.items.map(item => renderResult(item, mode, source, onSelect, lookup));
      results.replaceChildren(...rows);
      if (data.scope === 'recent') {
        status.textContent = rows.length === 0
          ? 'Nenhum resultado entre os títulos recentes. Tente um ID TMDB ou IMDb.'
          : 'Títulos recentes do VidSrc. O host escolhe o que aparece na sala.';
      } else {
        status.textContent = rows.length === 0
          ? 'Nenhum título disponível foi encontrado.'
          : 'O host pode selecionar um resultado para exibir na sala.';
      }
    } catch {
      if (!current.signal.aborted) status.textContent = 'A busca está indisponível. Tente novamente.';
    }
  });
}
