'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

// Cada teste isola as configurações de rede e o cache da instância da função.
function setup(t, mockFetch, token) {
  const originalFetch = global.fetch;
  const originalToken = process.env.TMDB_READ_TOKEN;
  const moduleId = require.resolve('../api/redeflix-catalog');
  delete require.cache[moduleId];
  global.fetch = mockFetch;
  if (token) process.env.TMDB_READ_TOKEN = token;
  else delete process.env.TMDB_READ_TOKEN;
  t.after(() => {
    global.fetch = originalFetch;
    if (originalToken === undefined) delete process.env.TMDB_READ_TOKEN;
    else process.env.TMDB_READ_TOKEN = originalToken;
    delete require.cache[moduleId];
  });

  const handler = require(moduleId);
  return async (query, method = 'GET') => {
    const result = {};
    const response = {
      setHeader() {},
      status(code) {
        result.status = code;
        return this;
      },
      json(data) {
        result.data = data;
        return this;
      }
    };
    await handler({url: `/api/redeflix-catalog${query}`, method}, response);
    return result;
  };
}

test('exige o ID numérico quando o catálogo só fornece IDs e o TMDB está desativado', async t => {
  let downloads = 0;
  const request = setup(t, async url => {
    assert.equal(url.href, 'https://redeflixapi.my/list-movie-ids.txt');
    downloads++;
    return new Response('91\r\n24\n24\n');
  });
  assert.equal((await request('?q=Um%20filme')).status, 503);
  assert.equal(downloads, 0);
  assert.deepEqual(await request('?q=24'), {
    status: 200,
    data: {items: [{id: '24', title: 'Filme #24', year: null}]}
  });
  assert.deepEqual((await request('?q=42')).data, {items: []});
  assert.equal(downloads, 1);
});

test('busca por título filtra o resultado do TMDB pelo catálogo e isola as credenciais', async t => {
  const request = setup(t, async (url, options) => {
    if (url.origin === 'https://redeflixapi.my') {
      assert.equal(options.headers, undefined);
      return new Response('4\n6\n');
    }
    assert.equal(url.origin, 'https://api.themoviedb.org');
    assert.equal(url.pathname, '/3/search/movie');
    assert.equal(url.searchParams.get('query'), 'Ação & aventura');
    assert.equal(options.headers.Authorization, 'Bearer teste-tmdb');
    return Response.json({results: [
      {id: 4, title: 'Um filme', release_date: '2024-12-03', mp4_url: 'https://externo.invalid/video.mp4'},
      {id: 6, title: 'Filme adulto', adult: true},
      {id: 7, title: 'Outro filme', release_date: '2020-01-02'}
    ]});
  }, 'teste-tmdb');
  assert.deepEqual(await request('?q=A%C3%A7%C3%A3o+%26+aventura'), {
    status: 200,
    data: {items: [{id: '4', title: 'Um filme', year: 2024}]}
  });
});

test('normaliza nomes e temporadas de séries e descarta campos externos desnecessários', async t => {
  const request = setup(t, async url => {
    assert.equal(url.pathname, '/list-tv-ids.txt');
    return Response.json({items: [
      {id_tmdb: 11, nome: 'Ação em série', ano: '2010', temporadas: {'1': [1, 3], '2': 2, '0': [1]}, playerUrl: 'https://externo.invalid/player'},
      {id_tmdb: 14, nome: 'Comédia', ano: 2011},
      {id_tmdb: null, nome: 'Sem ID'}
    ]});
  });
  assert.deepEqual((await request('?mode=tv&q=acao')).data, {
    items: [{id: '11', title: 'Ação em série', year: 2010, seasons: {'0': [1], '1': [1, 3], '2': [1, 2]}}]
  });
});

test('erros de origem, categoria ou método retornam mensagens controladas', async t => {
  let calls = 0;
  const request = setup(t, async () => {
    calls++;
    return new Response('Erro no provedor', {status: 520});
  });
  assert.equal((await request('?mode=bad')).status, 400);
  assert.equal((await request('?mode=reel')).status, 501);
  assert.equal((await request('?mode=tv', 'POST')).status, 405);
  assert.equal(calls, 0);
  assert.equal((await request('?mode=anime')).status, 502);
  assert.equal(calls, 1);
});

test('VidSrc pesquisa os recentes sem chave e mantém até três páginas em cache', async t => {
  const calls = [];
  const request = setup(t, async url => {
    assert.equal(url.origin, 'https://vidsrc.sh');
    calls.push(url.pathname);
    if (url.pathname.endsWith('page-1.json')) return Response.json({result: [
      {tmdb_id: '23', title: 'Uma aventura antiga 2020', quality: 'CAM'},
      {imdb_id: 'tt0001234', title: 'Aventura (2024)', embed_url: 'https://externo.invalid/embed'}
    ], pages: 3});
    if (url.pathname.endsWith('page-2.json')) return Response.json({result: [
      {tmdb_id: '23', title: 'Uma aventura antiga 2020'},
      {tmdb_id: '31', title: 'Animação 2022'}
    ], pages: 3});
    return new Response(null, {status: 503});
  });
  assert.deepEqual(await request('?provider=vidsrc&q=aventura'), {
    status: 200,
    data: {scope: 'recent', items: [
      {id: 'tt0001234', title: 'Aventura', year: 2024},
      {id: '23', title: 'Uma aventura antiga', year: 2020}
    ]}
  });
  assert.deepEqual((await request('?provider=vidsrc')).data.items.map(item => item.id), ['23', 'tt0001234', '31']);
  assert.deepEqual(calls.sort(), [1, 2, 3].map(page => '/movies/latest/page-' + page + '.json'));
});

test('VidSrc consulta IDs documentados e normaliza temporadas sem inventar episódios ausentes', async t => {
  const request = setup(t, async (url, options) => {
    assert.equal(url.origin, 'https://vidsrc.sh');
    assert.equal(options.headers, undefined);
    if (url.pathname === '/info/tv/1399.json') return Response.json({
      type: 'tv', tmdb_id: 1399, title: 'Série', year: 2011,
      seasons: [
        {season: 0, episodes: 1, first_episode: 1, last_episode: 1},
        {season: 2, episodes: 3, first_episode: 3, last_episode: 5},
        {season: 3, episodes: 2, first_episode: 1, last_episode: 9}
      ]
    });
    assert.equal(url.pathname, '/info/movie/tt1234567.json');
    return new Response(null, {status: 404});
  });
  assert.deepEqual(await request('?provider=vidsrc&mode=tv&q=1399'), {
    status: 200,
    data: {items: [{id: '1399', title: 'Série', year: 2011, seasons: {'0': [1], '2': [3, 4, 5]}}]}
  });
  assert.deepEqual(await request('?provider=vidsrc&q=TT1234567'), {status: 200, data: {items: []}});
});

test('VidSrc pode pesquisar séries no TMDB e filtrar pela lista de títulos disponíveis', async t => {
  const request = setup(t, async (url, options) => {
    if (url.origin === 'https://vidsrc.sh') {
      assert.equal(url.pathname, '/ids/tv_tmdb.txt');
      assert.equal(options.headers, undefined);
      return new Response('14\n');
    }
    assert.equal(url.href, 'https://api.themoviedb.org/3/search/tv?language=pt-BR&query=Casa&include_adult=false');
    assert.equal(options.headers.Authorization, 'Bearer teste-tmdb');
    return Response.json({results: [
      {id: 14, name: 'Casa antiga', first_air_date: '1990-02-15'},
      {id: 45, name: 'Casa nova', first_air_date: '2025-03-22'}
    ]});
  }, 'teste-tmdb');
  assert.deepEqual(await request('?provider=vidsrc&mode=tv&q=Casa'), {
    status: 200,
    data: {items: [{id: '14', title: 'Casa antiga', year: 1990}]}
  });
});

test('VidSrc devolve recentes com busca limitada quando o TMDB falha', async t => {
  const request = setup(t, async url => {
    if (url.origin === 'https://api.themoviedb.org') return new Response(null, {status: 503});
    if (url.pathname === '/ids/movie_tmdb.txt') return new Response('32\n');
    assert.match(url.pathname, /^\/movies\/latest\/page-[1-3]\.json$/);
    return Response.json({result: [{tmdb_id: '32', title: 'Canção 2020'}]});
  }, 'teste-tmdb');
  assert.deepEqual(await request('?provider=vidsrc&q=cancao'), {
    status: 200,
    data: {scope: 'recent', items: [{id: '32', title: 'Canção', year: 2020}]}
  });
  assert.equal((await request('?provider=vidsrc&mode=anime')).status, 400);
  assert.equal((await request('?provider=desconhecido&q=32')).status, 400);
});
