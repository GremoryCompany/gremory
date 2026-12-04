const origin = 'https://redeflixapi.my';
const idPattern = '[1-9]\\d{0,11}';
const episodePattern = '[1-9]\\d{0,3}';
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

function createChoice(text, values) {
  const label = document.createElement('label');
  label.textContent = text;
  const select = document.createElement('select');
  for (const value of values) select.add(new Option(value, value));
  label.append(select);
  return {label, select};
}

function renderResult(item, category, onSelect) {
  const row = document.createElement('article');
  row.className = 'watch-redeflix-result';
  const title = document.createElement('strong');
  title.textContent = item.year ? item.title + ' (' + item.year + ')' : item.title;
  row.append(title);

  const selectButton = document.createElement('button');
  selectButton.className = 'btn';
  selectButton.type = 'button';
  selectButton.textContent = 'Selecionar na sala';

  let path = () => '/filme/' + item.id;
  if (category !== 'movie') {
    const seasons = item.seasons || {};
    const numbers = Object.keys(seasons).sort((a, b) => Number(a) - Number(b));
    if (!numbers.length) {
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
    path = () => ['/serie', item.id, season.select.value, episode.select.value].join('/');
  }

  selectButton.addEventListener('click', () => {
    const url = redeflixPlayerUrl(origin + path());
    if (url) onSelect(url);
  });
  row.append(selectButton);
  return row;
}

export function bindRedeflixSearch(onSelect) {
  const form = document.getElementById('watchRedeflixSearch');
  if (!form) return;
  const query = document.getElementById('watchRedeflixQuery');
  const category = document.getElementById('watchRedeflixCategory');
  const status = document.getElementById('watchRedeflixStatus');
  const results = document.getElementById('watchRedeflixResults');
  let request;

  category.addEventListener('change', () => {
    request?.abort();
    results.replaceChildren();
    status.textContent = '';
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const title = query.value.trim();
    if (!title) {
      status.textContent = 'Digite um título ou ID TMDB.';
      return;
    }

    request?.abort();
    const current = new AbortController();
    request = current;
    const mode = category.value;
    const params = new URLSearchParams({mode, q: title});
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
      const rows = data.items.map(item => renderResult(item, mode, onSelect));
      results.replaceChildren(...rows);
      status.textContent = rows.length === 0
        ? 'Nenhum título disponível foi encontrado.'
        : 'O host pode selecionar um resultado para exibir na sala.';
    } catch {
      if (!current.signal.aborted) status.textContent = 'A busca está indisponível. Tente novamente.';
    }
  });
}
