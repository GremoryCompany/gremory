const crypto = require('crypto');

function proxySignature(url, filename){
  const secret = process.env.GREMORY_PROXY_SECRET || '';
  if (!secret) return '';
  return crypto.createHmac('sha256', secret).update(String(url) + '\n' + String(filename)).digest('hex').slice(0, 32);
}
function signedProxyPath(url, filename){
  const sig = proxySignature(url, filename);
  const base = `/api/main?action=proxy&url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`;
  return sig ? `${base}&sig=${encodeURIComponent(sig)}` : base;
}
function timingSafeEqualString(a, b){
  try{
    const aa = Buffer.from(String(a || ''));
    const bb = Buffer.from(String(b || ''));
    return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
  }catch{ return false; }
}


function sendJson(res, status, obj){
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}
async function readJsonBody(req){
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf-8') || "{}";
  try{ return JSON.parse(raw); }catch{ return {}; }
}
function qp(req, key){
  try{
    const u = new URL(req.url, 'http://localhost');
    return u.searchParams.get(key);
  }catch{ return null; }
}
function safeFilename(name){
  return String(name || 'download').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'download';
}

function mimeFromExt(ext=''){
  const e = String(ext || '').toLowerCase().replace(/^\./, '');
  if (e === 'mp4') return 'video/mp4';
  if (e === 'webm') return 'video/webm';
  if (e === 'm4a' || e === 'mp4a') return 'audio/mp4';
  if (e === 'mp3') return 'audio/mpeg';
  if (e === 'ogg' || e === 'opus') return 'audio/ogg';
  if (e === 'jpg' || e === 'jpeg') return 'image/jpeg';
  if (e === 'png') return 'image/png';
  if (e === 'webp') return 'image/webp';
  if (e === 'apk') return 'application/vnd.android.package-archive';
  return 'application/octet-stream';
}
function qualityScore(value=''){
  const s = String(value || '').toLowerCase();
  const m = s.match(/(\d{3,4})p/);
  if (m) return Number(m[1]);
  if (s.includes('hd')) return 720;
  if (s.includes('high')) return 600;
  if (s.includes('medium')) return 360;
  if (s.includes('low')) return 144;
  return 0;
}
function normalizeSocialMediaPayload(data={}){
  const root = data?.data && typeof data.data === 'object' ? data.data : data;
  const mediasRaw =
    root?.medias ||
    root?.media ||
    root?.links ||
    root?.downloads ||
    root?.result?.medias ||
    root?.result?.media ||
    [];
  const medias = (Array.isArray(mediasRaw) ? mediasRaw : [mediasRaw])
    .flatMap(item => {
      if (!item) return [];
      if (typeof item === 'string') return [{ url:item }];
      if (Array.isArray(item)) return item;
      return [item];
    })
    .map(item => ({
      url: cleanUrl(item?.url || item?.link || item?.download || item?.downloadUrl || item?.src || ''),
      quality: item?.quality || item?.label || item?.resolution || '',
      extension: String(item?.extension || item?.ext || '').replace(/^\./, '').toLowerCase(),
      type: String(item?.type || item?.mediaType || '').toLowerCase()
    }))
    .filter(x => /^https?:\/\//i.test(x.url));
  return {
    source: root?.source || root?.platform || '',
    author: root?.author || root?.username || root?.owner || '',
    title: root?.title || root?.caption || root?.name || '',
    thumbnail: cleanUrl(root?.thumbnail || root?.thumb || root?.cover || ''),
    duration: root?.duration || '',
    medias
  };
}
async function socialDownloadAllInOne(url){
  const key = String(process.env.SOCIAL_DOWN_KEY || process.env.RAPIDAPI_KEY || '').trim();
  if (!key) throw new Error('RAPIDAPI_KEY não configurada no servidor.');
  const apiUrl = String(process.env.SOCIAL_DOWN_API_URL || 'https://social-download-all-in-one.p.rapidapi.com/v1/social/autolink').trim();
  const host = String(process.env.SOCIAL_DOWN_HOST || 'social-download-all-in-one.p.rapidapi.com').trim();
  const attempts = [
    { 'content-type':'application/json', body:JSON.stringify({ url }) },
    { 'content-type':'application/x-www-form-urlencoded', body:new URLSearchParams({ url }).toString() }
  ];
  let last = null;
  for (const attempt of attempts){
    try{
      const r = await fetch(apiUrl, {
        method:'POST',
        headers:{
          'content-type': attempt['content-type'],
          'x-rapidapi-key': key,
          'x-rapidapi-host': host
        },
        body: attempt.body,
        redirect:'follow'
      });
      const data = await r.json().catch(()=>null);
      if (r.ok && data){
        const normalized = normalizeSocialMediaPayload(data);
        if (normalized.medias.length) return normalized;
      }
      last = new Error(data?.message || data?.error || data?.erro || `HTTP ${r.status}`);
    }catch(e){ last = e; }
  }
  throw last || new Error('A API social não retornou mídia.');
}
function pickSocialMedia(mediaInfo, prefer='video'){
  const rows = Array.isArray(mediaInfo?.medias) ? mediaInfo.medias : [];
  if (!rows.length) return null;
  const preferred = rows.filter(x => x.type === prefer);
  const candidates = preferred.length ? preferred : rows;
  return [...candidates].sort((a,b) => qualityScore(b.quality) - qualityScore(a.quality))[0] || null;
}
function blockPrivateHost(host){
  const h = (host || '').toLowerCase();
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.localhost')) return true;
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (m) {
    const a = Number(m[1]), b = Number(m[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}
async function streamAsAttachment(res, fileResp, filename){
  const contentType = fileResp.headers.get('content-type') || 'application/octet-stream';
  const len = fileResp.headers.get('content-length');
  res.statusCode = 200;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename(filename)}"`);
  res.setHeader('Cache-Control', 'no-store');
  if (len) res.setHeader('Content-Length', len);
  const { Readable } = require('stream');
  Readable.fromWeb(fileResp.body).pipe(res);
}
async function streamAsMedia(res, fileResp){
  const contentType = fileResp.headers.get('content-type') || 'video/mp4';
  const len = fileResp.headers.get('content-length');
  const contentRange = fileResp.headers.get('content-range');
  const acceptRanges = fileResp.headers.get('accept-ranges');
  res.statusCode = fileResp.status || 200;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, Content-Type');
  res.setHeader('Accept-Ranges', acceptRanges || 'bytes');
  if (len) res.setHeader('Content-Length', len);
  if (contentRange) res.setHeader('Content-Range', contentRange);
  const { Readable } = require('stream');
  Readable.fromWeb(fileResp.body).pipe(res);
}
function cleanUrl(value){
  let v = String(value || '').trim();
  if (v.startsWith('//')) v = 'https:' + v;
  return v;
}
async function fetchText(url, headers = {}){
  const r = await fetch(url, { headers, redirect: 'follow' });
  if (!r.ok) throw new Error('Falha ao buscar página');
  return await r.text();
}
function matchMeta(html, keys){
  for (const key of keys){
    const patterns = [
      new RegExp(`<meta[^>]+property=["']${key}["'][^>]+content=["']([^"']+)["']`, 'i'),
      new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${key}["']`, 'i'),
      new RegExp(`<meta[^>]+name=["']${key}["'][^>]+content=["']([^"']+)["']`, 'i'),
      new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${key}["']`, 'i')
    ];
    for (const rgx of patterns){
      const m = html.match(rgx);
      if (m && m[1]) return m[1].replace(/&amp;/g, '&');
    }
  }
  return null;
}
function matchJsonUrl(html){
  const regexes = [
    /"image_url":"(https:[^"]+)"/i,
    /"orig":\{"url":"(https:[^"]+)"/i,
    /"url":"(https:\\\/\\\/i\.pinimg\.com[^"]+)"/i,
    /"contentUrl":"(https:[^"]+)"/i
  ];
  for (const rgx of regexes){
    const m = html.match(rgx);
    if (m && m[1]) return m[1].replace(/\\u002F/g, '/').replace(/\\\//g, '/');
  }
  return null;
}
function pickDarkKey(body = {}){
  return process.env.DARKSTARS_API_KEY || process.env.DARK_API_KEY || process.env.GREMORY_APIKEY || process.env.APIKEY || 'gremory';
}
function darkAnimeUrl(path, params = {}, key = ''){
  const u = new URL(`https://darkstarsapi.online${path}`);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') u.searchParams.set(k, String(v));
  });
  if (key) u.searchParams.set('apikey', key);
  return u;
}
function asArray(v){
  if (Array.isArray(v)) return v;
  if (!v || typeof v !== 'object') return [];
  const keys = ['result','resultado','results','data','animes','items','list','sources','downloads','links'];
  for (const key of keys){
    if (Array.isArray(v[key])) return v[key];
  }
  for (const key of keys){
    const nested = asArray(v[key]);
    if (nested.length) return nested;
  }
  return [];
}
function fetchJsonTimeout(url, opts = {}, timeoutMs = 15000){
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...opts, signal: controller.signal, redirect: 'follow' })
    .then(async (r) => {
      const data = await r.json().catch(() => null);
      if (!r.ok) {
        const msg = data?.erro || data?.message || `HTTP ${r.status}`;
        const err = new Error(msg);
        err.status = r.status;
        err.data = data;
        throw err;
      }
      return data;
    })
    .finally(() => clearTimeout(timer));
}
function extractSlug(value){
  let v = String(value || '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) {
    try{
      const u = new URL(v);
      const parts = u.pathname.split('/').filter(Boolean);
      v = parts.pop() || parts.pop() || v;
    }catch{}
  }
  return String(v || '').replace(/^\/+|\/+$/g, '').trim();
}
function normalizeAnimeItem(item = {}, provider = 'animefire'){
  const link = cleanUrl(item.link || item.url || item.href || item.path || '');
  const slug = item.slug || item.code || item.id || item.ep || item.linkCode || extractSlug(item.slug || item.code || item.id || item.ep || link || item.url || item.href);
  return {
    provider,
    source: provider,
    name: item.name || item.title || item.nome || item.titulo || 'Anime',
    title: item.title || item.name || item.nome || item.titulo || 'Anime',
    alt: item.alt || item.alternativeTitle || item.subtitle || item.subtitulo || '',
    link,
    slug: String(slug || '').trim(),
    cover: cleanUrl(item.cover || item.image || item.img || item.thumbnail || item.poster || item.capa || ''),
    rating: item.rating || item.score || item.nota || '',
    year: item.year || item.ano || '',
    status: item.status || '',
    audio: item.audio || item.tipo || item.type || ''
  };
}
function normalizeEpisodeItem(ep = {}, i = 0, provider = 'animefire'){
  const url = cleanUrl(ep.url || ep.link || ep.href || ep.path || '');
  const slug = ep.slug || ep.code || ep.id || ep.ep || ep.linkCode || extractSlug(ep.slug || ep.code || ep.id || ep.ep || url || ep.link || ep.href);
  return {
    provider,
    source: provider,
    title: ep.title || ep.name || ep.nome || ep.titulo || `Episódio ${i + 1}`,
    url,
    slug: String(slug || '').trim()
  };
}
function normalizeVideoSource(src = {}, i = 0, provider = ''){
  return {
    provider: src.provider || provider || '',
    label: src.label || src.quality || src.resolution || src.tipo || src.name || `${i + 1}ª opção`,
    src: cleanUrl(src.src || src.url || src.link || src.download || src.file || src.path || '')
  };
}
function uniqueBy(list, keyFn){
  const seen = new Set();
  return list.filter((item) => {
    const key = String(keyFn(item) || '').toLowerCase().trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function providerLabel(provider){
  if (provider === 'animefire') return 'AnimeFire';
  if (provider === 'nexus') return 'Nexus';
  return provider || 'Anime';
}
function refererForProvider(provider, fileUrl = ''){
  const p = String(provider || '').toLowerCase();
  const u = String(fileUrl || '').toLowerCase();
  if (p.includes('animefire') || u.includes('animefire')) return 'https://animefire.io/';
  // Na segunda fonte, muitos links já vêm de CDNs externos. Referer errado pode bloquear.
  return '';
}
function buildVideoHeaders(req, targetUrl, provider){
  const headers = {
    'User-Agent': req.headers['user-agent'] || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
    'Accept': 'video/mp4,video/*;q=0.9,*/*;q=0.8',
    'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8'
  };
  const ref = refererForProvider(provider, targetUrl);
  if (ref) headers.Referer = ref;
  if (req.headers.range) headers.Range = req.headers.range;
  return headers;
}
function normalizeRangeHeader(rangeHeader){
  const raw = String(rangeHeader || '').trim();
  if (!/^bytes=\d*-\d*$/i.test(raw)) return '';
  return raw;
}
function firstChunkRange(){
  // Força o player a pedir só um pedaço inicial. Isso evita a Vercel tentar
  // transmitir o episódio inteiro em uma única requisição e cortar o download.
  const chunk = Number(process.env.ANIME_PROXY_CHUNK || 2 * 1024 * 1024);
  return `bytes=0-${Math.max(512 * 1024, chunk) - 1}`;
}
async function getAnimeFireSearch(name, key){
  const url = darkAnimeUrl('/api/anime/p2h/animefire', { name }, key);
  const data = await fetchJsonTimeout(url.toString(), { headers: { accept: 'application/json' } });
  return asArray(data).map(x => normalizeAnimeItem(x, 'animefire')).filter(x => x.link || x.title);
}
async function getNexusSearch(name, key){
  const url = darkAnimeUrl('/api/anime/p2h/animes', { name }, key);
  const data = await fetchJsonTimeout(url.toString(), { headers: { accept: 'application/json' } });
  return asArray(data).map(x => normalizeAnimeItem(x, 'nexus')).filter(x => x.slug || x.link || x.title);
}
async function getAnimeFireEpisodes(animeUrl, key){
  const url = darkAnimeUrl('/api/anime/p2h/animefireEp', { url: animeUrl }, key);
  const data = await fetchJsonTimeout(url.toString(), { headers: { accept: 'application/json' } });
  const obj = data?.result && !Array.isArray(data.result) ? data.result : (data?.data && !Array.isArray(data.data) ? data.data : data);
  const episodesRaw = Array.isArray(obj?.episodes) ? obj.episodes : asArray(obj?.episodes || data?.episodes || data?.result?.episodes);
  const episodes = episodesRaw.map((ep, i) => normalizeEpisodeItem(ep, i, 'animefire')).filter(ep => ep.url);
  return {
    provider: 'animefire',
    title: obj?.title || obj?.name || obj?.nome || 'Anime',
    subtitle: obj?.subtitle || obj?.alternativeTitle || '',
    cover: cleanUrl(obj?.cover || obj?.image || obj?.poster || ''),
    score: obj?.score || obj?.rating || '',
    audio: obj?.audio || '',
    status: obj?.status || '',
    year: obj?.year || '',
    synopsis: obj?.synopsis || obj?.sinopse || '',
    url: obj?.url || animeUrl,
    episodes,
    raw: data
  };
}
async function getNexusEpisodes(slugOrUrl, key){
  const slug = extractSlug(slugOrUrl);
  const url = darkAnimeUrl('/api/anime/p2h/animesep', { ep: slug }, key);
  const data = await fetchJsonTimeout(url.toString(), { headers: { accept: 'application/json' } });
  const dados = data?.result ?? data?.data ?? data;
  let epsRaw = [];
  if (Array.isArray(dados)) epsRaw = dados;
  else if (Array.isArray(dados?.episodes)) epsRaw = dados.episodes;
  else if (Array.isArray(dados?.episodios)) epsRaw = dados.episodios;
  else if (Array.isArray(dados?.result)) epsRaw = dados.result;
  else epsRaw = asArray(dados);
  const episodes = epsRaw.map((ep, i) => normalizeEpisodeItem(ep, i, 'nexus')).filter(ep => ep.slug || ep.url);
  return {
    provider: 'nexus',
    title: dados?.title || dados?.name || dados?.nome || 'Anime',
    subtitle: dados?.subtitle || dados?.alternativeTitle || '',
    cover: cleanUrl(dados?.cover || dados?.image || dados?.img || dados?.poster || ''),
    score: dados?.score || dados?.rating || '',
    audio: dados?.audio || '',
    status: dados?.status || '',
    year: dados?.year || '',
    synopsis: dados?.synopsis || dados?.sinopse || '',
    slug,
    episodes,
    raw: data
  };
}
async function getAnimeFireSources(epUrl, key){
  const url = darkAnimeUrl('/api/anime/p2h/animefireDow', { url: epUrl }, key);
  const data = await fetchJsonTimeout(url.toString(), { headers: { accept: 'application/json' } });
  const sources = asArray(data).map((src, i) => normalizeVideoSource({ ...src, provider: 'animefire' }, i, 'animefire')).filter(x => x.src);
  return { provider: 'animefire', sources, raw: data };
}
async function getNexusSources(slugOrUrl, key){
  const link = extractSlug(slugOrUrl);
  const url = darkAnimeUrl('/api/anime/p2h/animesver', { link }, key);
  const data = await fetchJsonTimeout(url.toString(), { headers: { accept: 'application/json' } });
  const sources = asArray(data).map((src, i) => normalizeVideoSource({ ...src, provider: 'nexus' }, i, 'nexus')).filter(x => x.src);
  return { provider: 'nexus', sources, raw: data };
}

async function darkHomeRows(key){
  const rows = [
    { id:'popular', title:'Mais pesquisados globalmente', names:['Solo Leveling','One Piece','Naruto Shippuden','Boruto Naruto Next Generations Dublado','Jujutsu Kaisen','Dandadan','Kimetsu no Yaiba','Dragon Ball Daima'] },
    { id:'recommended', title:'Recomendados para assistir', names:['Attack on Titan','Black Clover','Tokyo Revengers','Chainsaw Man','Hunter x Hunter','Bleach','Boku no Hero Academia','Spy x Family'] },
    { id:'dubbed', title:'Dublados em português', names:['Naruto Dublado','Boruto Dublado','Dragon Ball Super Dublado','One Punch Man Dublado','Death Note Dublado','Nanatsu no Taizai Dublado','Blue Lock Dublado'] }
  ];
  async function resolveName(name){
    try{
      const a = await getAnimeFireSearch(name, key);
      if (a && a[0]) return { ...a[0], query:name };
    }catch{}
    try{
      const n = await getNexusSearch(name, key);
      if (n && n[0]) return { ...n[0], query:name };
    }catch{}
    return { provider:'animefire', source:'animefire', title:name, name, query:name, cover:'', link:'', slug:'' };
  }
  const out = [];
  for (const row of rows){
    const items = await Promise.all(row.names.map(resolveName));
    out.push({ id:row.id, title:row.title, items });
  }
  return out;
}

function rankDarkSources(sources){
  return sources.slice().sort((a,b) => {
    const qa = String(a.label || '').match(/(1080|720|480|360)/)?.[1] || '0';
    const qb = String(b.label || '').match(/(1080|720|480|360)/)?.[1] || '0';
    return Number(qb) - Number(qa);
  });
}

function decodeHtml(value){
  return String(value || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n) || 32));
}
function stripTags(value){
  return decodeHtml(String(value || '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}
function absoluteUrl(href, base = 'https://animefire.io'){
  let v = cleanUrl(decodeHtml(href));
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  try{ return new URL(v, base).toString(); }catch{ return v; }
}

function formatUrl(url){
  return decodeHtml(String(url || '')).replace(/\\\//g, '/').replace(/\\/g, '/').trim();
}
const ANFIRE_BASES = String(process.env.ANFIRE_BASES || process.env.ANIMEFIRE_BASE || 'https://animefire.plus,https://animefire.io')
  .split(',')
  .map(x => x.trim().replace(/\/+$/, ''))
  .filter(Boolean);
function anfireBaseFrom(value){
  const raw = String(value || '').trim();
  try{
    const u = new URL(raw);
    if (/animefire\.(io|plus)$/i.test(u.hostname)) return `${u.protocol}//${u.hostname}`;
  }catch{}
  return ANFIRE_BASES[0] || 'https://animefire.io';
}
function anfireMakeUrl(base, path){
  return new URL(path, base.replace(/\/+$/, '') + '/').toString();
}
function anfirePrettyTitleFromSlug(slug){
  return String(slug || '')
    .replace(/-todos-os-episodios$/i, '')
    .replace(/-dublado$/i, ' dublado')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .trim() || 'Anime';
}
function slugifyAnime(value){
  return String(value || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[:'’`´.!,()\[\]{}]/g, ' ')
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
function anfireCandidateSlugs(name){
  const raw = String(name || '').toLowerCase().trim();
  const key = slugifyAnime(raw.replace(/\b(dublado|legendado|todos os episodios|todos os episódios)\b/g, ''));
  const aliases = {
    'one-piece': ['one-piece-todos-os-episodios', 'one-piece'],
    'naruto': ['naruto-dublado-todos-os-episodios', 'naruto-todos-os-episodios', 'naruto-dublado', 'naruto'],
    'naruto-shippuden': ['naruto-shippuuden-todos-os-episodios', 'naruto-shippuuden-dublado-todos-os-episodios', 'naruto-shippuuden'],
    'boruto-naruto-next-generations': ['boruto-naruto-next-generations-dublado-todos-os-episodios', 'boruto-naruto-next-generations-todos-os-episodios', 'boruto-naruto-next-generations-dublado', 'boruto-naruto-next-generations'],
    'solo-leveling': ['ore-dake-level-up-na-ken-todos-os-episodios', 'ore-dake-level-up-na-ken', 'solo-leveling'],
    'jujutsu-kaisen': ['jujutsu-kaisen-tv-todos-os-episodios', 'jujutsu-kaisen-todos-os-episodios', 'jujutsu-kaisen-tv', 'jujutsu-kaisen'],
    'dandadan': ['dandadan-todos-os-episodios', 'dandadan'],
    'kimetsu-no-yaiba': ['kimetsu-no-yaiba-todos-os-episodios', 'kimetsu-no-yaiba'],
    'demon-slayer': ['kimetsu-no-yaiba-todos-os-episodios', 'kimetsu-no-yaiba'],
    'dragon-ball-daima': ['dragon-ball-daima-todos-os-episodios', 'dragon-ball-daima'],
    'black-clover': ['black-clover-dublado-todos-os-episodios', 'black-clover-todos-os-episodios', 'black-clover-dublado', 'black-clover'],
    'death-note': ['death-note-dublado-todos-os-episodios', 'death-note-todos-os-episodios', 'death-note'],
    'one-punch-man': ['one-punch-man-dublado-todos-os-episodios', 'one-punch-man-todos-os-episodios', 'one-punch-man'],
    'tokidoki-bosotto-russia-go-de-dereru-tonari-no-alya-san': ['tokidoki-bosotto-russia-go-de-dereru-tonari-no-alya-san-todos-os-episodios', 'tokidoki-bosotto-russia-go-de-dereru-tonari-no-alya-san']
  };
  const list = [ ...(aliases[key] || []), key, `${key}-todos-os-episodios`, `${key}-dublado-todos-os-episodios`, `${key}-dublado` ];
  return [...new Set(list.filter(Boolean))];
}

function anfireHeaders(base = 'https://animefire.io', extra = {}){
  const origin = String(base || 'https://animefire.io').replace(/\/+$/, '');
  return {
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36',
    'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7',
    'accept-language': 'pt-BR,pt;q=0.9,en;q=0.8',
    'referer': `${origin}/`,
    ...extra
  };
}
async function fetchAnfireText(url){
  const base = anfireBaseFrom(url);
  return await fetchText(url, anfireHeaders(base));
}
async function fetchAnfireJson(url){
  const base = anfireBaseFrom(url);
  return await fetchJsonTimeout(url, { headers: anfireHeaders(base, { accept: 'application/json,text/plain,*/*' }) }, 15000);
}
function extractFirst(html, regexes){
  for (const rgx of regexes){
    const m = html.match(rgx);
    if (m && m[1]) return decodeHtml(m[1]).trim();
  }
  return '';
}
function anfireSlugFromLink(link){
  const clean = cleanUrl(link);
  const m = clean.match(/\/animes\/([^/?#]+)(?:\/(\d+))?/i);
  return { slug: m?.[1] || extractSlug(clean), episode: m?.[2] ? Number(m[2]) : null };
}
function extractAnfireCards(html, limit = 40, base = 'https://animefire.io'){
  const results = [];
  const push = (item) => {
    const link = absoluteUrl(item.link || item.href || '', base);
    if (!link || !/\/animes\//i.test(link)) return;
    const { slug, episode } = anfireSlugFromLink(link);
    const title = stripTags(item.title || item.alt || item.name || anfirePrettyTitleFromSlug(slug));
    const cover = absoluteUrl(item.cover || item.img || item.image || '', base);
    results.push({ provider:'anfire', source:'anfire', title, name:title, link, slug, episode, cover, rating:item.rating || '', audio:item.audio || '', year:item.year || '', status:item.status || '' });
  };

  const blocks = [];
  const blockRegexes = [
    /<div[^>]+class=["'][^"']*(?:divCardUltimosEps|card|item|anime)[^"']*["'][\s\S]*?(?=<div[^>]+class=["'][^"']*(?:divCardUltimosEps|card|item|anime)|<footer|<\/body|$)/gi,
    /<article[\s\S]*?<\/article>/gi,
    /<li[\s\S]*?<\/li>/gi
  ];
  for (const rgx of blockRegexes){
    let m;
    while ((m = rgx.exec(html)) && blocks.length < limit * 4) {
      if (/\/animes\//i.test(m[0])) blocks.push(m[0]);
    }
    if (blocks.length) break;
  }

  for (const block of blocks){
    const href = extractFirst(block, [/<a[^>]+href=["']([^"']*\/animes\/[^"']+)["']/i]);
    if (!href) continue;
    const img = extractFirst(block, [/<img[^>]+data-src=["']([^"']+)["']/i, /<img[^>]+src=["']([^"']+)["']/i, /data-original=["']([^"']+)["']/i]);
    const title = stripTags(extractFirst(block, [
      /<h[1-6][^>]*class=["'][^"']*(?:animeTitle|title|nome)[^"']*["'][^>]*>([\s\S]*?)<\/h[1-6]>/i,
      /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i,
      /<a[^>]+title=["']([^"']+)["']/i,
      /<img[^>]+alt=["']([^"']+)["']/i,
      /title=["']([^"']+)["']/i
    ]));
    const rating = stripTags(extractFirst(block, [/(\d+(?:\.\d+)?)\s*(?:A\d{2}|L)?/i]));
    push({ link:href, cover:img, title, rating });
  }

  // Fallback por âncora: pega uma janela ao redor do link e tenta achar imagem/título perto dele.
  if (results.length < 3) {
    const anchor = /<a\b[^>]+href=["']([^"']*\/animes\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = anchor.exec(html)) && results.length < limit * 2){
      const link = absoluteUrl(m[1], base);
      const { slug } = anfireSlugFromLink(link);
      const idx = Math.max(0, m.index - 900);
      const win = html.slice(idx, Math.min(html.length, anchor.lastIndex + 1400));
      const img = extractFirst(win, [/<img[^>]+data-src=["']([^"']+)["']/i, /<img[^>]+src=["']([^"']+)["']/i]);
      const title = stripTags(extractFirst(m[0] + win, [
        /title=["']([^"']+)["']/i,
        /alt=["']([^"']+)["']/i,
        /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i,
        /<span[^>]*class=["'][^"']*(?:title|nome)[^"']*["'][^>]*>([\s\S]*?)<\/span>/i
      ])) || anfirePrettyTitleFromSlug(slug);
      push({ link, cover:img, title });
    }
  }

  return uniqueBy(results, x => x.link || `${x.slug}-${x.episode || ''}` || x.title).slice(0, limit);
}
async function getAnfireSearch(name){
  const results = [];
  const errors = [];
  for (const base of ANFIRE_BASES){
    try{
      const html = await fetchAnfireText(anfireMakeUrl(base, `/pesquisar/${encodeURIComponent(name)}`));
      results.push(...extractAnfireCards(html, 40, base).map(x => ({ ...x, query:name })));
    }catch(e){ errors.push(`${base}: ${e.message}`); }
  }

  // Fallback: tenta páginas previsíveis do AnimeFire. Isso ajuda nos cards do início,
  // principalmente quando o nome vem do AniList em inglês.
  if (results.length < 2) {
    const candidates = anfireCandidateSlugs(name);
    for (const base of ANFIRE_BASES){
      for (const slug of candidates.slice(0, 8)){
        const link = anfireMakeUrl(base, `/animes/${slug}`);
        try{
          const details = await getAnfireDetails(link, { light:true });
          if (details?.slug) {
            results.push({
              provider:'anfire', source:'anfire', title:details.title || anfirePrettyTitleFromSlug(slug), name:details.title || anfirePrettyTitleFromSlug(slug),
              link:details.link || link, slug:details.slug, cover:details.cover || '', rating:details.rating || details.score || '', synopsis:details.synopsis || '', query:name
            });
            break;
          }
        }catch{}
      }
      if (results.length) break;
    }
  }
  return uniqueBy(results, x => x.link || x.slug || x.title).slice(0, 40);
}

async function getAnfireUpdated(limit = 24){
  const errors = [];
  for (const base of ANFIRE_BASES){
    try{
      const html = await fetchAnfireText(anfireMakeUrl(base, '/animes-atualizados'));
      const list = extractAnfireCards(html, limit, base);
      if (list.length) return list;
    }catch(e){ errors.push(`${base}: ${e.message}`); }
  }
  throw new Error(errors.join(' | ') || 'AnimeFire sem resposta');
}

function extractAnfireEpisodesFromHtml(html, animeSlug){
  const episodes = [];
  const seen = new Set();
  const re = /<a[^>]+href=["']([^"']*\/animes\/([^\/'"?#]+)\/(\d+)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))){
    const link = absoluteUrl(m[1]);
    const slug = m[2] || animeSlug;
    const episode = Number(m[3]);
    if (!episode || seen.has(`${slug}-${episode}`)) continue;
    seen.add(`${slug}-${episode}`);
    const text = stripTags(m[4]);
    episodes.push({ provider:'anfire_plus', source:'anfire_plus', title: text && text.length > 3 ? text : `Episódio ${episode}`, url: link, slug, episode });
  }
  episodes.sort((a,b) => Number(a.episode || 0) - Number(b.episode || 0));
  return episodes;
}
async function probeAnfireEpisodes(animeSlug, maxEpisodes = 80, base = 'https://animefire.io'){
  const found = [];
  for (let episode = 1; episode <= maxEpisodes; episode++){
    try{
      const data = await fetchAnfireJson(anfireMakeUrl(base, `/video/${encodeURIComponent(animeSlug)}/${episode}`));
      if (data?.response && String(data.response.status) === '500') break;
      const arr = Array.isArray(data?.data) ? data.data : [];
      if (!arr.length) {
        if (episode === 1) break;
        if (found.length && episode - Number(found[found.length - 1].episode) > 6) break;
        continue;
      }
      found.push({ provider:'anfire', source:'anfire', title:`Episódio ${episode}`, url:anfireMakeUrl(base, `/animes/${animeSlug}/${episode}`), slug:animeSlug, episode });
    }catch(e){
      if (episode === 1 || found.length) break;
    }
  }
  return found;
}

async function getAnfireDetails(linkOrSlug, opts = {}){
  let link = cleanUrl(linkOrSlug || '');
  const base = anfireBaseFrom(link);
  if (!/^https?:\/\//i.test(link)) link = anfireMakeUrl(base, `/animes/${extractSlug(link)}`);
  const pageBase = anfireBaseFrom(link);
  const html = await fetchAnfireText(link);
  let { slug, episode } = anfireSlugFromLink(link);
  const firstEp = extractFirst(html, [
    /<div[^>]+class=["'][^"']*div_video_list[^"']*["'][\s\S]*?<a[^>]+href=["']([^"']+)["']/i,
    /<a[^>]+href=["']([^"']*\/animes\/[^"']+\/\d+[^"']*)["']/i
  ]);
  if (firstEp) slug = anfireSlugFromLink(absoluteUrl(firstEp, pageBase)).slug || slug;
  const title = stripTags(extractFirst(html, [/<h1[^>]+class=["'][^"']*quicksand400[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i, /<h1[^>]*>([\s\S]*?)<\/h1>/i, /<title[^>]*>([\s\S]*?)<\/title>/i])).replace(/\s*-\s*AnimeFire.*$/i, '').trim();
  const alt = stripTags(extractFirst(html, [/<h6[^>]+class=["'][^"']*text-gray[^"']*["'][^>]*>([\s\S]*?)<\/h6>/i]));
  const cover = absoluteUrl(extractFirst(html, [/<div[^>]+class=["'][^"']*sub_animepage_img[^"']*["'][\s\S]*?<img[^>]+data-src=["']([^"']+)["']/i, /<div[^>]+class=["'][^"']*sub_animepage_img[^"']*["'][\s\S]*?<img[^>]+src=["']([^"']+)["']/i, /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i, /<img[^>]+(?:data-src|src)=["']([^"']+)["'][^>]+alt=["'][^"']*(?:Anime|${title})/i]), pageBase);
  const synopsis = stripTags(extractFirst(html, [/<div[^>]+class=["'][^"']*divSinopse[^"']*["'][\s\S]*?<span[^>]+class=["'][^"']*spanAnimeInfo[^"']*["'][^>]*>([\s\S]*?)<\/span>/i, /Sinopse:\s*([\s\S]{40,1000}?)(?:<h|<div|Episódios|$)/i, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i]));
  const score = stripTags(extractFirst(html, [/<h4[^>]+id=["']anime_score["'][^>]*>([\s\S]*?)<\/h4>/i, /score\s*<\/[^>]+>\s*<[^>]+>\s*([\d.]+)/i]));
  const info = stripTags((html.match(/<div[^>]+class=["'][^"']*animeInfo[^"']*["'][\s\S]*?<\/div>/i) || [''])[0]);
  let episodes = [];
  if (!opts.light) {
    episodes = extractAnfireEpisodesFromHtml(html, slug || anfireSlugFromLink(link).slug);
    if (!episodes.length && slug) episodes = await probeAnfireEpisodes(slug, 80, pageBase);
    if (!episodes.length && episode && slug) episodes = [{ provider:'anfire', source:'anfire', title:`Episódio ${episode}`, url:link, slug, episode }];
  }
  return { provider:'anfire', source:'anfire', title:title || alt || anfirePrettyTitleFromSlug(slug), name:title || alt || anfirePrettyTitleFromSlug(slug), subtitle:alt, link, url:link, slug, cover, score, rating:score, synopsis, info, episodes };
}

async function getAnfireSources(ep){
  const base = anfireBaseFrom(ep.url || ep.link || '');
  const parsed = anfireSlugFromLink(ep.url || ep.link || '');
  const slug = ep.slug || parsed.slug;
  const episode = Number(ep.episode || parsed.episode || extractSlug(ep.url || ep.link));
  if (!slug || !episode) throw new Error('episódio sem slug/número');
  const videoApi = anfireMakeUrl(base, `/video/${encodeURIComponent(slug)}/${episode}`);
  const data = await fetchAnfireJson(videoApi);
  const rawSources = Array.isArray(data?.data) ? data.data : [];
  if (!rawSources.length) throw new Error('AnimeFire sem links');
  let iframeUrl = '';
  const hasGoogle = rawSources.some(item => String(item?.src || item?.url || '').includes('googlevideo.com'));
  if (hasGoogle) {
    try{
      const pageHtml = await fetchAnfireText(anfireMakeUrl(base, `/animes/${slug}/${episode}`));
      iframeUrl = absoluteUrl(extractFirst(pageHtml, [
        /<iframe[^>]+src=["']([^"']*blogger\.com[^"']+)["']/i,
        /<iframe[^>]+src=["']([^"']+)["']/i,
        /data-src=["']([^"']*blogger\.com[^"']+)["']/i
      ]), base);
    }catch{}
  }
  const sources = rawSources.map((item, i) => {
    const direct = formatUrl(cleanUrl(item.src || item.url || item.link || ''));
    const label = item.label || item.resolution || item.quality || `${i + 1}ª opção`;
    if (iframeUrl && direct.includes('googlevideo.com')) {
      return { provider:'anfire', label, type:'iframe', playType:'iframe', src:iframeUrl, url:iframeUrl, directUrl:direct, status:'ONLINE' };
    }
    const lower = direct.toLowerCase();
    const type = lower.includes('.m3u8') ? 'hls' : (/(\.mp4|\.webm|\.ogg)(\?|$)/i.test(lower) || lower.includes('googlevideo.com') ? 'video' : (direct ? 'iframe' : ''));
    return { provider:'anfire', label, type, playType:type, src:direct, url:direct, directUrl:direct, status:direct ? 'ONLINE' : 'OFFLINE' };
  }).filter(x => x.src);
  return { provider:'anfire', sources, raw:data };
}

async function anilistGraphql(query, variables){
  const r = await fetch('https://graphql.anilist.co', {
    method:'POST',
    headers:{ 'content-type':'application/json', 'accept':'application/json' },
    body: JSON.stringify({ query, variables })
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || data?.errors) throw new Error(data?.errors?.[0]?.message || 'AniList falhou');
  return data?.data;
}
function mapAnilistMedia(m){
  const title = m?.title?.english || m?.title?.romaji || m?.title?.native || 'Anime';
  return {
    provider:'anilist', source:'anilist', title, name:title, query:title,
    cover: m?.coverImage?.extraLarge || m?.coverImage?.large || '',
    rating: m?.averageScore ? `${(Number(m.averageScore) / 10).toFixed(1)}` : '',
    year: m?.seasonYear || '', status:m?.status || '', episodes:m?.episodes || '',
    synopsis: stripTags(m?.description || ''), anilistId:m?.id || ''
  };
}
async function anilistHomeRows(){
  const q = `query($sort:[MediaSort],$perPage:Int){Page(page:1,perPage:$perPage){media(type:ANIME,isAdult:false,sort:$sort){id title{romaji english native} coverImage{large extraLarge} averageScore seasonYear status episodes description}}}`;
  const configs = [
    ['popular','Mais pesquisados globalmente',['POPULARITY_DESC']],
    ['trending','Em alta agora',['TRENDING_DESC']],
    ['recommended','Recomendados para assistir',['SCORE_DESC','POPULARITY_DESC']]
  ];
  const rows = [];
  for (const [id,title,sort] of configs){
    const data = await anilistGraphql(q, { sort, perPage: 10 });
    rows.push({ id, title, items:(data?.Page?.media || []).map(mapAnilistMedia) });
  }
  return rows;
}
async function anilistSearch(name, limit = 10){
  const q = `query($search:String,$perPage:Int){Page(page:1,perPage:$perPage){media(type:ANIME,isAdult:false,search:$search,sort:POPULARITY_DESC){id title{romaji english native} coverImage{large extraLarge} averageScore seasonYear status episodes description}}}`;
  const data = await anilistGraphql(q, { search:name, perPage:limit });
  return (data?.Page?.media || []).map(mapAnilistMedia);
}


// ===== GREMORY PLAY ANIME — AnimeFire direto + AniList metadata =====
// Dark Stars/Nexus ficam fora do fluxo principal de anime. A home e a busca
// usam catálogo com slugs reais/previstos do AnimeFire e AniList só para capa,
// sinopse e nota. O player tenta iframe Blogger primeiro, depois vídeo/proxy.
const GREMORY_ANFIRE_CATALOG = [
  { title:'Solo Leveling', query:'Solo Leveling', slug:'ore-dake-level-up-na-ken-todos-os-episodios', altSlugs:['ore-dake-level-up-na-ken'], audio:'Legendado PT-BR' },
  { title:'One Piece', query:'One Piece', slug:'one-piece-todos-os-episodios', altSlugs:['one-piece'], audio:'Legendado PT-BR' },
  { title:'Naruto Shippuden', query:'Naruto Shippuden', slug:'naruto-shippuuden-todos-os-episodios', altSlugs:['naruto-shippuden-todos-os-episodios','naruto-shippuuden','naruto-shippuden'], audio:'Legendado PT-BR' },
  { title:'Boruto Naruto Next Generations Dublado', query:'Boruto Naruto Next Generations', slug:'boruto-naruto-next-generations-dublado-todos-os-episodios', altSlugs:['boruto-naruto-next-generations-todos-os-episodios','boruto-naruto-next-generations-dublado','boruto-naruto-next-generations'], audio:'Dublado' },
  { title:'Jujutsu Kaisen', query:'Jujutsu Kaisen', slug:'jujutsu-kaisen-tv-todos-os-episodios', altSlugs:['jujutsu-kaisen-todos-os-episodios','jujutsu-kaisen-tv','jujutsu-kaisen'], audio:'Legendado PT-BR' },
  { title:'Dandadan', query:'Dandadan', slug:'dandadan-todos-os-episodios', altSlugs:['dandadan'], audio:'Legendado PT-BR' },
  { title:'Kimetsu no Yaiba', query:'Demon Slayer Kimetsu no Yaiba', slug:'kimetsu-no-yaiba-todos-os-episodios', altSlugs:['kimetsu-no-yaiba'], audio:'Legendado PT-BR' },
  { title:'Dragon Ball Daima', query:'Dragon Ball Daima', slug:'dragon-ball-daima-todos-os-episodios', altSlugs:['dragon-ball-daima'], audio:'Legendado PT-BR' },
  { title:'Spy x Family', query:'Spy x Family', slug:'spy-x-family-todos-os-episodios', altSlugs:['spy-family-todos-os-episodios','spy-x-family','spy-family'], audio:'Legendado PT-BR' },
  { title:'Attack on Titan', query:'Attack on Titan', slug:'shingeki-no-kyojin-todos-os-episodios', altSlugs:['shingeki-no-kyojin','attack-on-titan'], audio:'Legendado PT-BR' },
  { title:'Chainsaw Man', query:'Chainsaw Man', slug:'chainsaw-man-todos-os-episodios', altSlugs:['chainsaw-man'], audio:'Legendado PT-BR' },
  { title:'Black Clover', query:'Black Clover', slug:'black-clover-todos-os-episodios', altSlugs:['black-clover'], audio:'Legendado PT-BR' },
  { title:'Hunter x Hunter', query:'Hunter x Hunter', slug:'hunter-x-hunter-2011-todos-os-episodios', altSlugs:['hunter-x-hunter-todos-os-episodios','hunter-x-hunter-2011','hunter-x-hunter'], audio:'Legendado PT-BR' },
  { title:'Bleach', query:'Bleach', slug:'bleach-todos-os-episodios', altSlugs:['bleach'], audio:'Legendado PT-BR' },
  { title:'Boku no Hero Academia', query:'My Hero Academia', slug:'boku-no-hero-academia-todos-os-episodios', altSlugs:['boku-no-hero-academia','my-hero-academia'], audio:'Legendado PT-BR' },
  { title:'Death Note Dublado', query:'Death Note', slug:'death-note-dublado-todos-os-episodios', altSlugs:['death-note-todos-os-episodios','death-note-dublado','death-note'], audio:'Dublado' },
  { title:'One Punch Man Dublado', query:'One Punch Man', slug:'one-punch-man-dublado-todos-os-episodios', altSlugs:['one-punch-man-todos-os-episodios','one-punch-man-dublado','one-punch-man'], audio:'Dublado' },
  { title:'Naruto Dublado', query:'Naruto', slug:'naruto-dublado-todos-os-episodios', altSlugs:['naruto-todos-os-episodios','naruto-dublado','naruto'], audio:'Dublado' },
  { title:'Dragon Ball Super Dublado', query:'Dragon Ball Super', slug:'dragon-ball-super-dublado-todos-os-episodios', altSlugs:['dragon-ball-super-todos-os-episodios','dragon-ball-super-dublado','dragon-ball-super'], audio:'Dublado' },
  { title:'One Piece Dublado', query:'One Piece', slug:'one-piece-dublado-todos-os-episodios', altSlugs:['one-piece-dublado','one-piece-todos-os-episodios'], audio:'Dublado' },
  { title:'Tokidoki Bosotto Russia-go de Dereru Tonari no Alya-san', query:'Tokidoki Bosotto Russia go de Dereru Tonari no Alya san', slug:'tokidoki-bosotto-russia-go-de-dereru-tonari-no-alya-san-todos-os-episodios', altSlugs:['tokidoki-bosotto-russia-go-de-dereru-tonari-no-alya-san'], audio:'Legendado PT-BR' }
];

function anfireCatalogItem(item, base){
  const slug = String(item.slug || '').trim();
  return {
    provider:'anfire', source:'anfire', title:item.title, name:item.title, query:item.query || item.title,
    slug, altSlugs:item.altSlugs || [], link: anfireMakeUrl(base || ANFIRE_BASES[0] || 'https://animefire.plus', `/animes/${slug}`),
    cover:item.cover || '', rating:item.rating || '', year:item.year || '', status:item.status || '', audio:item.audio || audioFromSlug(slug), synopsis:item.synopsis || ''
  };
}
function audioFromSlug(slug){
  return /dublado/i.test(String(slug || '')) ? 'Dublado' : 'Legendado PT-BR';
}
function textKey(value){
  return slugifyAnime(String(value || '').replace(/\b(tv|season|temporada|dublado|legendado|todos os episodios|todos os episódios)\b/gi, ''));
}
function catalogMatches(name){
  const q = textKey(name);
  if (!q) return [];
  const tokens = q.split('-').filter(Boolean);
  return GREMORY_ANFIRE_CATALOG
    .map(item => {
      const keys = [item.title, item.query, item.slug, ...(item.altSlugs || [])].map(textKey);
      let score = 0;
      for (const k of keys){
        if (!k) continue;
        if (k === q) score = Math.max(score, 100);
        if (k.includes(q) || q.includes(k)) score = Math.max(score, 80);
        const hit = tokens.filter(t => k.includes(t)).length;
        if (hit) score = Math.max(score, hit * 12);
      }
      return { item, score };
    })
    .filter(x => x.score >= 12)
    .sort((a,b) => b.score - a.score)
    .map(x => x.item);
}
function anfireCandidateSlugs(name){
  const raw = String(name || '').trim();
  const key = slugifyAnime(raw.replace(/\b(dublado|legendado|todos os episodios|todos os episódios)\b/gi, ''));
  const matched = catalogMatches(raw).flatMap(x => [x.slug, ...(x.altSlugs || [])]);
  const list = [
    ...matched,
    key,
    `${key}-todos-os-episodios`,
    `${key}-dublado-todos-os-episodios`,
    `${key}-dublado`
  ];
  return [...new Set(list.filter(Boolean))];
}
async function enrichAnimeWithAnilist(item){
  const base = { ...item };
  if (base.cover && base.synopsis && base.rating) return base;
  try{
    const found = await anilistSearch(base.query || base.title || base.name, 1);
    const ani = found?.[0] || {};
    return {
      ...base,
      cover: base.cover || ani.cover || '',
      rating: base.rating || ani.rating || '',
      year: base.year || ani.year || '',
      status: base.status || ani.status || '',
      synopsis: base.synopsis || ani.synopsis || '',
      anilistId: ani.anilistId || base.anilistId || ''
    };
  }catch{
    return base;
  }
}
async function enrichAnimeList(items, limit = 12){
  const slice = items.slice(0, limit);
  return await Promise.all(slice.map(enrichAnimeWithAnilist));
}
function curatedRow(id, title, titles){
  const base = ANFIRE_BASES[0] || 'https://animefire.plus';
  const selected = titles.map(t => GREMORY_ANFIRE_CATALOG.find(x => x.title === t) || GREMORY_ANFIRE_CATALOG.find(x => textKey(x.title) === textKey(t))).filter(Boolean);
  return { id, title, items:selected.map(x => anfireCatalogItem(x, base)) };
}
async function anilistHomeRows(){
  const rows = [
    curatedRow('legendado-ptbr', 'Legendados em português', ['Solo Leveling','One Piece','Jujutsu Kaisen','Dandadan','Kimetsu no Yaiba','Dragon Ball Daima','Spy x Family','Chainsaw Man']),
    curatedRow('dublados', 'Dublados em português', ['Naruto Dublado','Boruto Naruto Next Generations Dublado','Dragon Ball Super Dublado','One Piece Dublado','Death Note Dublado','One Punch Man Dublado']),
    curatedRow('populares', 'Mais pesquisados globalmente', ['Naruto Shippuden','Attack on Titan','Black Clover','Hunter x Hunter','Bleach','Boku no Hero Academia','Tokidoki Bosotto Russia-go de Dereru Tonari no Alya-san'])
  ];
  for (const row of rows){
    row.items = await enrichAnimeList(row.items, 10);
  }
  return rows;
}
async function getAnfireUpdated(limit = 24){
  // Em vez de depender só do HTML do /animes-atualizados, entrega uma fileira
  // com slugs reais para o clique sempre ir para a rota de episódios.
  const row = curatedRow('gremory-play', 'Escolhidos para você', ['Solo Leveling','One Piece','Naruto Shippuden','Dandadan','Jujutsu Kaisen','Kimetsu no Yaiba','Spy x Family','Dragon Ball Daima']);
  return await enrichAnimeList(row.items, limit || 12);
}
async function getAnfireSearch(name){
  const results = [];
  const base = ANFIRE_BASES[0] || 'https://animefire.plus';

  for (const item of catalogMatches(name)) results.push(anfireCatalogItem(item, base));

  for (const b of ANFIRE_BASES){
    try{
      const html = await fetchAnfireText(anfireMakeUrl(b, `/pesquisar/${encodeURIComponent(name)}`));
      results.push(...extractAnfireCards(html, 40, b).map(x => ({ ...x, provider:'anfire', source:'anfire', query:name, audio:x.audio || audioFromSlug(x.slug || x.link) })));
    }catch{}
  }

  if (results.length < 3) {
    for (const slug of anfireCandidateSlugs(name).slice(0, 12)){
      results.push({ provider:'anfire', source:'anfire', title:anfirePrettyTitleFromSlug(slug), name:anfirePrettyTitleFromSlug(slug), query:name, slug, link:anfireMakeUrl(base, `/animes/${slug}`), cover:'', audio:audioFromSlug(slug) });
    }
  }

  const clean = uniqueBy(results, x => x.slug || x.link || x.title).slice(0, 30);
  return await enrichAnimeList(clean, 20);
}
function episodeTitleFrom(slug, episode){
  return `${anfirePrettyTitleFromSlug(slug)} - Episódio ${episode}`;
}
function buildFallbackEpisodes(slug, count = 12, base = ANFIRE_BASES[0] || 'https://animefire.plus'){
  const max = Math.max(1, Math.min(Number(count || 12) || 12, 80));
  return Array.from({length:max}, (_, i) => {
    const episode = i + 1;
    return { provider:'anfire', source:'anfire', title:`Episódio ${episode}`, url:anfireMakeUrl(base, `/animes/${slug}/${episode}`), slug, episode };
  });
}
async function fetchAnfireEpisodeJsonAny(slug, episode){
  const errors = [];
  for (const base of ANFIRE_BASES){
    const url = anfireMakeUrl(base, `/video/${encodeURIComponent(slug)}/${episode}`);
    try{
      const data = await fetchAnfireJson(url);
      const arr = Array.isArray(data?.data) ? data.data : [];
      if (arr.length) return { base, data, url };
      if (data?.response && String(data.response.status) === '500') errors.push(`${base}: offline`);
    }catch(e){ errors.push(`${base}: ${e.message}`); }
  }
  const err = new Error(errors.join(' | ') || 'sem resposta');
  err.noSources = true;
  throw err;
}
async function probeAnfireEpisodes(animeSlug, maxEpisodes = 80, base = ANFIRE_BASES[0] || 'https://animefire.plus'){
  const found = [];
  let misses = 0;
  for (let episode = 1; episode <= maxEpisodes; episode++){
    try{
      const got = await fetchAnfireEpisodeJsonAny(animeSlug, episode);
      found.push({ provider:'anfire', source:'anfire', title:`Episódio ${episode}`, url:anfireMakeUrl(got.base || base, `/animes/${animeSlug}/${episode}`), slug:animeSlug, episode });
      misses = 0;
    }catch{
      misses += 1;
      if (episode === 1) break;
      if (misses >= 5) break;
    }
  }
  return found;
}
async function getAnfireDetails(linkOrSlug, opts = {}){
  let link = cleanUrl(linkOrSlug || '');
  let slug = anfireSlugFromLink(link).slug || extractSlug(link);
  const base = /^https?:\/\//i.test(link) ? anfireBaseFrom(link) : (ANFIRE_BASES[0] || 'https://animefire.plus');
  if (!slug) slug = anfireCandidateSlugs(linkOrSlug)[0] || '';
  if (!/^https?:\/\//i.test(link)) link = anfireMakeUrl(base, `/animes/${slug}`);

  let title = anfirePrettyTitleFromSlug(slug);
  let cover = '', synopsis = '', score = '', info = '', alt = '';
  let pageBase = base;

  for (const b of [base, ...ANFIRE_BASES].filter((v,i,a)=>v && a.indexOf(v)===i)){
    const testLink = anfireMakeUrl(b, `/animes/${slug}`);
    try{
      const html = await fetchAnfireText(testLink);
      pageBase = b;
      const firstEp = extractFirst(html, [
        /<div[^>]+class=["'][^"']*div_video_list[^"']*["'][\s\S]*?<a[^>]+href=["']([^"']+)["']/i,
        /<a[^>]+href=["']([^"']*\/animes\/[^"']+\/\d+[^"']*)["']/i
      ]);
      if (firstEp) slug = anfireSlugFromLink(absoluteUrl(firstEp, pageBase)).slug || slug;
      title = stripTags(extractFirst(html, [/<h1[^>]+class=["'][^"']*quicksand400[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i, /<h1[^>]*>([\s\S]*?)<\/h1>/i, /<title[^>]*>([\s\S]*?)<\/title>/i])).replace(/\s*-\s*AnimeFire.*$/i, '').trim() || title;
      alt = stripTags(extractFirst(html, [/<h6[^>]+class=["'][^"']*text-gray[^"']*["'][^>]*>([\s\S]*?)<\/h6>/i]));
      cover = absoluteUrl(extractFirst(html, [/<div[^>]+class=["'][^"']*sub_animepage_img[^"']*["'][\s\S]*?<img[^>]+data-src=["']([^"']+)["']/i, /<div[^>]+class=["'][^"']*sub_animepage_img[^"']*["'][\s\S]*?<img[^>]+src=["']([^"']+)["']/i, /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i]), pageBase);
      synopsis = stripTags(extractFirst(html, [/<div[^>]+class=["'][^"']*divSinopse[^"']*["'][\s\S]*?<span[^>]+class=["'][^"']*spanAnimeInfo[^"']*["'][^>]*>([\s\S]*?)<\/span>/i, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i]));
      score = stripTags(extractFirst(html, [/<h4[^>]+id=["']anime_score["'][^>]*>([\s\S]*?)<\/h4>/i]));
      info = stripTags((html.match(/<div[^>]+class=["'][^"']*animeInfo[^"']*["'][\s\S]*?<\/div>/i) || [''])[0]);
      link = testLink;
      break;
    }catch{}
  }

  let episodes = [];
  if (!opts.light && slug) {
    // O caminho mais confiável para o player é o /video/slug/episodio; por isso
    // a lista vem primeiro dessa rota e só depois usa fallback gerado.
    episodes = await probeAnfireEpisodes(slug, Number(process.env.ANFIRE_MAX_EPISODES || 80) || 80, pageBase).catch(() => []);
    if (!episodes.length) {
      const catalog = GREMORY_ANFIRE_CATALOG.find(x => x.slug === slug || (x.altSlugs || []).includes(slug));
      let aniCount = 12;
      try{
        const ani = await anilistSearch(catalog?.query || title, 1);
        aniCount = Number(ani?.[0]?.episodes || 12) || 12;
        cover = cover || ani?.[0]?.cover || '';
        synopsis = synopsis || ani?.[0]?.synopsis || '';
        score = score || ani?.[0]?.rating || '';
      }catch{}
      episodes = buildFallbackEpisodes(slug, aniCount, pageBase);
    }
  }
  return { provider:'anfire', source:'anfire', title:title || alt || anfirePrettyTitleFromSlug(slug), name:title || alt || anfirePrettyTitleFromSlug(slug), subtitle:alt, link, url:link, slug, cover, score, rating:score, synopsis, info, audio:audioFromSlug(slug), episodes };
}
async function findBloggerIframe(base, slug, episode){
  for (const b of [base, ...ANFIRE_BASES].filter((v,i,a)=>v && a.indexOf(v)===i)){
    try{
      const pageHtml = await fetchAnfireText(anfireMakeUrl(b, `/animes/${slug}/${episode}`));
      const iframeUrl = absoluteUrl(extractFirst(pageHtml, [
        /<iframe[^>]+src=["']([^"']*blogger\.com[^"']+)["']/i,
        /data-src=["']([^"']*blogger\.com[^"']+)["']/i,
        /<iframe[^>]+src=["']([^"']+)["']/i
      ]), b);
      if (iframeUrl) return iframeUrl;
    }catch{}
  }
  return '';
}
async function getAnfireSources(ep){
  const parsed = anfireSlugFromLink(ep.url || ep.link || '');
  const slug = ep.slug || parsed.slug;
  const episode = Number(ep.episode || parsed.episode || extractSlug(ep.url || ep.link));
  if (!slug || !episode) throw new Error('episódio sem slug/número');

  const base = anfireBaseFrom(ep.url || ep.link || '');
  const sources = [];

  const iframeUrl = await findBloggerIframe(base, slug, episode);
  if (iframeUrl) {
    sources.push({ provider:'anfire', label:'Player', type:'iframe', playType:'iframe', src:iframeUrl, url:iframeUrl, directUrl:'', status:'ONLINE' });
  }

  let got = null;
  try{ got = await fetchAnfireEpisodeJsonAny(slug, episode); }catch(e){ got = null; }
  const rawSources = Array.isArray(got?.data?.data) ? got.data.data : [];
  rawSources.forEach((item, i) => {
    const direct = formatUrl(cleanUrl(item.src || item.url || item.link || ''));
    if (!direct) return;
    const label = item.label || item.resolution || item.quality || `${i + 1}ª opção`;
    const lower = direct.toLowerCase();
    const type = lower.includes('.m3u8') ? 'hls' : (/blogger\.com|\/embed\//i.test(lower) ? 'iframe' : 'video');
    // Se o AnimeFire entregou googlevideo e existe iframe Blogger, manter o iframe como principal.
    if (iframeUrl && lower.includes('googlevideo.com')) return;
    sources.push({ provider:'anfire', label, type, playType:type, src:direct, url:direct, directUrl:direct, status:'ONLINE' });
  });

  if (!sources.length) {
    const episodeUrl = anfireMakeUrl(base, `/animes/${slug}/${episode}`);
    sources.push({ provider:'anfire', label:'Abrir página do episódio', type:'external', playType:'external', src:episodeUrl, url:episodeUrl, directUrl:episodeUrl, status:'EXTERNAL' });
  }
  return { provider:'anfire', sources, raw:got?.data || null };
}

function animeProxyUrl(req, action, fileUrl, filename, provider){
  const base = new URL(req.url, 'http://localhost');
  const u = new URL('/api/main', base.origin);
  u.searchParams.set('action', action);
  u.searchParams.set('url', fileUrl);
  if (filename) u.searchParams.set('filename', filename);
  if (provider) u.searchParams.set('provider', provider);
  return u.pathname + u.search;
}

function animeSearchName(value){
  return stripTags(String(value || ''))
    .replace(/\s*-\s*(Todos os Episódios|Todos os episodios|Filme).*$/i, '')
    .replace(/\((Dublado|Legendado)\)/ig, ' $1')
    .replace(/\b(Todos os Episódios|Todos os episodios)\b/ig, '')
    .replace(/\s+/g, ' ')
    .trim();
}
function animeTitleScore(item, query){
  const q = slugifyAnime(animeSearchName(query));
  const t = slugifyAnime(`${item.title || ''} ${item.name || ''} ${item.alt || ''}`);
  if (!q || !t) return 0;
  let score = 0;
  if (t === q) score += 120;
  if (t.includes(q) || q.includes(t)) score += 80;
  const tokens = q.split('-').filter(Boolean);
  score += tokens.filter(tok => t.includes(tok)).length * 12;
  const wantsDub = /\bdublado\b/i.test(query);
  const isDub = /\bdublado\b/i.test(`${item.title || ''} ${item.name || ''} ${item.link || ''}`);
  if (wantsDub && isDub) score += 45;
  if (wantsDub && !isDub) score -= 25;
  if (!wantsDub && isDub) score -= 5;
  if (/filme|movie/i.test(query) && /filme|movie/i.test(`${item.title || ''} ${item.name || ''}`)) score += 20;
  return score;
}
function pickAnimeFireResult(list, query){
  const arr = (list || []).filter(x => x && x.link);
  if (!arr.length) return null;
  return arr.slice().sort((a,b) => animeTitleScore(b, query) - animeTitleScore(a, query))[0];
}
async function anilistInfoSafe(name){
  try{
    const list = await anilistSearch(animeSearchName(name), 1);
    return list && list[0] ? list[0] : null;
  }catch{ return null; }
}
async function enrichItemWithAniList(item, query){
  const ani = await anilistInfoSafe(query || item?.title || item?.name);
  if (!ani) return item;
  return {
    ...item,
    anilist:item.anilist || ani,
    cover:item.cover || ani.cover || '',
    rating:item.rating || item.score || ani.rating || '',
    year:item.year || ani.year || '',
    status:item.status || ani.status || '',
    synopsis:item.synopsis || ''
  };
}
function animePlayUrl(req, epUrl, quality, provider, key){
  const base = new URL(req.url, 'http://localhost');
  const u = new URL('/api/main', base.origin);
  u.searchParams.set('action', 'anime_play');
  u.searchParams.set('url', epUrl);
  if (quality) u.searchParams.set('quality', quality);
  if (provider) u.searchParams.set('provider', provider);
  if (key) u.searchParams.set('apikey', key);
  return u.pathname + u.search;
}
function chooseSourceByQuality(sources, quality){
  const q = String(quality || '').toLowerCase();
  const ranked = rankDarkSources(sources || []);
  if (!q) return ranked[0] || null;
  return ranked.find(x => String(x.label || '').toLowerCase() === q)
    || ranked.find(x => String(x.label || '').toLowerCase().includes(q))
    || ranked[0] || null;
}
async function resolveDarkAnimeDetails(input, key){
  const query = animeSearchName(input.query || input.title || input.name || '');
  const provider = String(input.provider || input.source || '').toLowerCase();
  const animeUrl = input.url || input.link || '';
  const errors = [];

  if (provider === 'animefire' && animeUrl) {
    try{ return await getAnimeFireEpisodes(animeUrl, key); }
    catch(e){ errors.push(`AnimeFire direto: ${e.message}`); }
  }

  if (animeUrl && /animefire\.io\/animes\//i.test(animeUrl)) {
    try{ return await getAnimeFireEpisodes(animeUrl, key); }
    catch(e){ errors.push(`AnimeFire URL: ${e.message}`); }
  }

  if (query) {
    try{
      const found = await getAnimeFireSearch(query, key);
      const picked = pickAnimeFireResult(found, query);
      if (picked?.link) {
        const details = await getAnimeFireEpisodes(picked.link, key);
        return { ...details, searchPicked:picked };
      }
    }catch(e){ errors.push(`Busca AnimeFire: ${e.message}`); }
  }

  if (provider === 'nexus' || input.slug || query) {
    try{
      let target = input.slug || input.code || input.id || '';
      if (!target && query) {
        const found = await getNexusSearch(query, key);
        target = found[0]?.slug || found[0]?.link || '';
      }
      if (target) return await getNexusEpisodes(target, key);
    }catch(e){ errors.push(`Nexus: ${e.message}`); }
  }

  const err = new Error(errors.join(' | ') || 'não encontrei episódios');
  err.details = errors;
  throw err;
}
async function buildAniListHomeWithDarkRow(key){
  let rows = [];
  try{
    rows = await anilistHomeRows();
    rows = rows.map(row => ({
      ...row,
      items:(row.items || []).map(item => ({ ...item, provider:'anilist', source:'anilist', query:item.query || item.title || item.name, synopsis:'' }))
    }));
  }catch{}

  const dubbedNames = ['Boruto Naruto Next Generations Dublado','Naruto Dublado','Dragon Ball Super Dublado','One Punch Man Dublado','Death Note Dublado','Black Clover Dublado','One Piece Dublado'];
  const dubbed = [];
  await Promise.all(dubbedNames.map(async (name) => {
    try{
      const found = await getAnimeFireSearch(name, key);
      const picked = pickAnimeFireResult(found, name);
      if (picked) dubbed.push({ ...picked, query:name, audio:picked.audio || 'Dublado' });
    }catch{}
  }));
  if (dubbed.length) rows.push({ id:'dubbed', title:'Dublados em português', items:uniqueBy(dubbed, x => x.link || x.title).slice(0, 10) });

  if (!rows.length) rows = await darkHomeRows(key);
  return rows;
}

function normalizeAptoideApp(app = {}){
  const file = app.file || {};
  const stats = app.stats || {};
  const rating = stats.rating || {};
  let download = file.path || file.path_alt || file.url || app.download || '';
  if (download && !/^https?:\/\//i.test(download)) download = 'https:' + download;
  download = cleanUrl(download);
  return {
    name: app.name || app.title || 'Aplicativo',
    package: app.package || app.package_name || '',
    icon: app.icon || app.icon_hd || '',
    graphic: app.graphic || '',
    version: file.vername || app.version || '',
    size: file.filesize || app.size || 0,
    downloads: stats.downloads || stats.pdownloads || app.downloads || 0,
    rating: rating.avg || app.rating || '',
    store: app.store?.name || app.store || '',
    downloadUrl: download
  };
}

module.exports = async (req, res) => {
  const rapidKey = process.env.RAPIDAPI_KEY || '';
  const action = (qp(req, 'action') || '').toLowerCase();
  if (action === 'streaming') return require('../database/streaming-api')(req,res);
  if (action === 'streaming_catalog') return require('../database/streaming-catalog')(req,res);

  if (action === 'account_backup_put' || action === 'account_backup_get') {
    const secret=String(process.env.GREMORY_BACKUP_SECRET||'').trim(),supplied=String(req.headers['x-gremory-backup-secret']||'').trim();
    if(!secret||!timingSafeEqualString(secret,supplied))return sendJson(res,403,{erro:'backup não autorizado'});
    let blobSdk;try{blobSdk=await import('@vercel/blob')}catch{return sendJson(res,503,{erro:'@vercel/blob não instalado'})}
    if(action==='account_backup_put'){
      if(req.method!=='POST')return sendJson(res,405,{erro:'Método inválido'});const body=await readJsonBody(req),uid=String(body.uid||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,160);if(!uid)return sendJson(res,400,{erro:'uid obrigatório'});
      const payload=JSON.stringify({...body,uid,storedAt:new Date().toISOString()});
      try{
        const latest=await blobSdk.put(`backups/accounts/${uid}/latest.json`,payload,{access:'private',allowOverwrite:true,contentType:'application/json',cacheControlMaxAge:60});
        const day=new Date().toISOString().slice(0,10);await blobSdk.put(`backups/accounts/${uid}/history/${day}.json`,payload,{access:'private',allowOverwrite:true,contentType:'application/json',cacheControlMaxAge:60}).catch(()=>{});
        return sendJson(res,200,{ok:true,pathname:latest.pathname,etag:latest.etag})
      }catch(e){return sendJson(res,503,{erro:'falha ao salvar backup',detalhe:e.message})}
    }
    if(req.method!=='GET')return sendJson(res,405,{erro:'Método inválido'});const uid=String(qp(req,'uid')||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,160);if(!uid)return sendJson(res,400,{erro:'uid obrigatório'});
    try{const got=await blobSdk.get(`backups/accounts/${uid}/latest.json`,{access:'private'});if(!got?.stream)return sendJson(res,404,{erro:'backup não encontrado'});const txt=await new Response(got.stream).text();return sendJson(res,200,{ok:true,snapshot:JSON.parse(txt)})}catch(e){return sendJson(res,404,{erro:'backup não encontrado',detalhe:e.message})}
  }

  // Atividades seguras via RTDB + worker Railway; credenciais Admin nunca exigidas na Vercel.
  if(action==='site_progress')return sendJson(res,410,{code:'SITE_PROGRESS_BRIDGE_REQUIRED',erro:'Atualize a página. A progressão agora é confirmada pelo servidor do site via Firebase e Railway.'});

  // Mutating game/music/slots flows were migrated to siteBridgeJobs (Firebase RTDB)
  // processed by the Railway/Highway Charlotte bridge. No Firebase Admin at Vercel.
  if (['site_game','watch_music_activate_site','slots_spin_site','slots_status_site','pokemon_explore_site'].includes(action)) {
    return sendJson(res,410,{code:'BRIDGE_REQUIRED',erro:'Esta ação usa o bridge da Charlotte no Firebase. Atualize o site (Ctrl+F5) para usar o fluxo novo.'});
  }

  if(action === 'youtube_search'){
    if(req.method!=='GET')return sendJson(res,405,{erro:'Método inválido'});
    const key=process.env.YOUTUBE_API_KEY,term=String(qp(req,'q')||'').trim().slice(0,120);
    if(!key)return sendJson(res,503,{erro:'Busca indisponível: configure YOUTUBE_API_KEY na Vercel. Você ainda pode colar o link do vídeo.'});
    if(!term)return sendJson(res,400,{erro:'Digite o título do vídeo.'});
    try{const url=new URL('https://www.googleapis.com/youtube/v3/search');url.search=new URLSearchParams({key,part:'snippet',type:'video',videoEmbeddable:'true',maxResults:'8',q:term}).toString();const response=await fetch(url,{signal:AbortSignal.timeout(8000)});if(!response.ok)return sendJson(res,502,{erro:'Busca do YouTube indisponível. Verifique a chave e a cota.'});const data=await response.json();res.setHeader('Cache-Control','public, max-age=120');return sendJson(res,200,{items:(data.items||[]).map(x=>({id:x.id.videoId,title:x.snippet.title,thumbnail:x.snippet.thumbnails?.medium?.url||''}))})}catch{return sendJson(res,502,{erro:'O YouTube não respondeu. Tente novamente.'})}
  }

  if (action === 'rtc_config') {
    if (req.method !== 'GET') return sendJson(res, 405, { erro: 'Método inválido' });
    // STUN é público. Credenciais permanentes de TURN não podem ser expostas
    // para visitantes anônimos: seriam utilizáveis fora da Gremory.
    res.setHeader('Cache-Control', 'private, no-store');
    const iceServers = [
      { urls:'stun:stun.l.google.com:19302' },
      { urls:'stun:stun1.l.google.com:19302' },
      { urls:'stun:stun2.l.google.com:19302' },
      { urls:'stun:stun3.l.google.com:19302' }
    ];
    const turnUrl = String(process.env.TURN_URL || '').trim();
    let authorizedTurn = false;
    if (turnUrl) {
      try {
        const token=String(req.headers?.authorization||'').replace(/^Bearer\s+/i,'').trim();
        if (token) {
          const {getAdmin}=require('./site-wallet');
          const {auth}=getAdmin();
          await auth.verifyIdToken(token);
          authorizedTurn=true;
        }
      } catch { authorizedTurn=false; }
    }
    if (turnUrl && authorizedTurn) {
      const urls = turnUrl.split(',').map(x => x.trim()).filter(x=>/^turns?:/i.test(x));
      if (!urls.length) return sendJson(res, 503, { erro:'TURN_URL inválida: use turn: ou turns:.' });
      const turn = { urls: urls.length === 1 ? urls[0] : urls };
      const username = String(process.env.TURN_USERNAME || '').trim();
      const credential = String(process.env.TURN_CREDENTIAL || '').trim();
      if (username) turn.username = username;
      if (credential) turn.credential = credential;
      iceServers.push(turn);
    }
    return sendJson(res, 200, { ok:true, iceServers, turnConfigured: !!turnUrl && authorizedTurn });
  }

  if (action === 'proxy') {
    if (req.method !== 'GET') return sendJson(res, 405, { erro: 'Método inválido' });
    const url = qp(req, 'url');
    const filename = qp(req, 'filename') || 'download';
    if (!url) return sendJson(res, 400, { erro: 'url obrigatória' });
    const proxySecret = process.env.GREMORY_PROXY_SECRET || '';
    if (proxySecret) {
      const supplied = qp(req, 'sig') || '';
      const expected = proxySignature(url, filename);
      if (!timingSafeEqualString(supplied, expected)) return sendJson(res, 403, { erro: 'link de download inválido ou expirado' });
    }
    let target;
    try { target = new URL(cleanUrl(url)); } catch { return sendJson(res, 400, { erro: 'url inválida' }); }
    if (!['https:', 'http:'].includes(target.protocol)) return sendJson(res, 400, { erro: 'protocolo inválido' });
    if (blockPrivateHost(target.hostname)) return sendJson(res, 400, { erro: 'host bloqueado' });
    try{
      const headers = {};
      if (/googlevideo\.com$/i.test(target.hostname) || /\.googlevideo\.com$/i.test(target.hostname)) {
        headers['user-agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36';
        headers['referer'] = 'https://www.youtube.com/';
      }
      const r = await fetch(target.toString(), { headers, redirect: 'follow' });
      if (!r.ok || !r.body) return sendJson(res, 502, { erro: 'falha ao obter arquivo' });
      return streamAsAttachment(res, r, filename);
    }catch{
      return sendJson(res, 500, { erro: 'erro no proxy' });
    }
  }

  if (action === 'media_proxy') {
    if (req.method !== 'GET') return sendJson(res, 405, { erro: 'Método inválido' });
    const url = qp(req, 'url');
    if (!url) return sendJson(res, 400, { erro: 'url obrigatória' });
    let target;
    try { target = new URL(cleanUrl(url)); } catch { return sendJson(res, 400, { erro: 'url inválida' }); }
    if (!['https:', 'http:'].includes(target.protocol)) return sendJson(res, 400, { erro: 'protocolo inválido' });
    if (blockPrivateHost(target.hostname)) return sendJson(res, 400, { erro: 'host bloqueado' });
    try{
      const headers = buildVideoHeaders(req, target.toString(), qp(req, 'provider'));
      headers.Range = normalizeRangeHeader(req.headers.range) || normalizeRangeHeader(qp(req, 'range')) || firstChunkRange();
      const r = await fetch(target.toString(), { headers, redirect: 'follow' });
      if (!r.ok || !r.body) return sendJson(res, 502, { erro: 'falha ao obter mídia' });
      return streamAsMedia(res, r);
    }catch(e){
      return sendJson(res, 500, { erro: 'erro no proxy de mídia', detalhe: e.message });
    }
  }

  if (action === 'instagram') {
    if (!rapidKey) return sendJson(res, 503, { erro: 'RAPIDAPI_KEY não configurada no servidor' });
    if (req.method !== 'POST') return sendJson(res, 405, { erro: 'Método inválido' });
    const body = await readJsonBody(req);
    const url = body.url;
    if (!url) return sendJson(res, 400, { erro: 'URL obrigatória' });
    try{
      const rapidUrl = new URL('https://instagram-downloader-download-instagram-stories-videos4.p.rapidapi.com/convert');
      rapidUrl.searchParams.set('url', url);
      const r = await fetch(rapidUrl.toString(), {
        method: 'GET',
        headers: {
          'x-rapidapi-key': rapidKey,
          'x-rapidapi-host': 'instagram-downloader-download-instagram-stories-videos4.p.rapidapi.com'
        }
      });
      const data = await r.json().catch(()=>null);
      const mediaUrl =
        data?.video_url ||
        data?.download_url ||
        data?.url ||
        data?.media ||
        data?.data?.url ||
        data?.data?.video_url ||
        (Array.isArray(data?.media) ? data.media[0]?.url : null) ||
        null;
      if (!r.ok || !mediaUrl) return sendJson(res, 502, { erro: 'Falha ao gerar download do Instagram' });
      const ext = /(\.jpg|\.jpeg|\.png|\.webp)(\?|$)/i.test(String(mediaUrl)) ? 'jpg' : 'mp4';
      const filename = `instagram-${Date.now()}.${ext}`;
      const prox = signedProxyPath(mediaUrl, filename);
      return sendJson(res, 200, { ok:true, downloadUrl: prox, filename, mimetype:mimeFromExt(ext) });
    }catch{
      return sendJson(res, 500, { erro: 'Falha ao gerar download do Instagram' });
    }
  }

  if (action === 'spotify') {
    if (!rapidKey) return sendJson(res, 503, { erro: 'RAPIDAPI_KEY não configurada no servidor' });
    if (req.method !== 'POST') return sendJson(res, 405, { erro: 'Método inválido' });
    const body = await readJsonBody(req);
    const songId = body.url || body.songId;
    if (!songId) return sendJson(res, 400, { erro: 'Link do Spotify obrigatório' });
    try{
      const rapidUrl = new URL('https://spotify-downloader9.p.rapidapi.com/downloadSong');
      rapidUrl.searchParams.set('songId', songId);
      const r = await fetch(rapidUrl.toString(), {
        method: 'GET',
        headers: {
          'x-rapidapi-key': rapidKey,
          'x-rapidapi-host': 'spotify-downloader9.p.rapidapi.com'
        }
      });
      const data = await r.json().catch(()=>null);
      if (!r.ok || !data || !data.success || !data.data?.downloadLink) return sendJson(res, 502, { erro: 'Falha ao baixar Spotify' });
      const title = safeFilename(data.data.title || 'musica');
      const prox = signedProxyPath(data.data.downloadLink, title + '.mp3');
      return sendJson(res, 200, {
        ok:true,
        downloadUrl: prox,
        filename: `${title}.mp3`,
        mimetype:'audio/mpeg',
        title: data.data.title || '',
        artist: data.data.artist || '',
        album: data.data.album || '',
        cover: data.data.cover || ''
      });
    }catch{
      return sendJson(res, 500, { erro: 'Falha ao baixar Spotify' });
    }
  }

  if (action === 'pinterest') {
    if (req.method !== 'POST') return sendJson(res, 405, { erro: 'Método inválido' });
    const body = await readJsonBody(req);
    const url = body.url;
    if (!url) return sendJson(res, 400, { erro: 'URL obrigatória' });

    // Primeiro tenta a API social. Se ela não estiver assinada/disponível,
    // cai no extrator leve que já existia.
    try{
      const info = await socialDownloadAllInOne(url);
      const media = pickSocialMedia(info, 'video') || pickSocialMedia(info, 'image');
      if (media?.url){
        const ext = media.extension || (media.type === 'video' ? 'mp4' : 'jpg');
        const filename = `${safeFilename(info.title || 'pinterest')}.${ext}`;
        return sendJson(res, 200, {
          ok:true,
          downloadUrl:signedProxyPath(media.url, filename),
          filename,
          mimetype:mimeFromExt(ext),
          title:info.title || 'Pinterest',
          artist:info.author || '',
          thumb:info.thumbnail || '',
          quality:media.quality || ''
        });
      }
    }catch{}

    try{
      const html = await fetchText(url, {
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'accept-language': 'pt-BR,pt;q=0.9,en;q=0.8'
      });
      let mediaUrl = matchMeta(html, ['og:video:secure_url', 'og:video', 'og:image:secure_url', 'og:image', 'twitter:image']);
      if (!mediaUrl) mediaUrl = matchJsonUrl(html);
      if (!mediaUrl) return sendJson(res, 404, { erro: 'Não foi possível extrair a mídia do Pinterest' });
      let ext = 'jpg';
      try{
        const pathname = new URL(mediaUrl).pathname;
        const match = pathname.match(/\.([a-zA-Z0-9]+)$/);
        if (match) ext = match[1];
      }catch{}
      const isVideo = /(\.mp4|\.m3u8)(\?|$)/i.test(mediaUrl) || /og:video/i.test(html);
      if (isVideo) ext = 'mp4';
      const filename = `pinterest-${Date.now()}.${ext}`;
      const prox = signedProxyPath(mediaUrl, filename);
      return sendJson(res, 200, { ok:true, downloadUrl: prox, filename, mimetype:mimeFromExt(ext) });
    }catch{
      return sendJson(res, 500, { erro: 'Falha ao baixar Pinterest' });
    }
  }

  if (action === 'tiktok') {
    if (req.method !== 'POST') return sendJson(res, 405, { erro: 'Método inválido' });
    const body = await readJsonBody(req);
    const url = String(body.url || '').trim();
    if (!url) return sendJson(res, 400, { erro: 'URL obrigatória' });
    try{
      const key = pickDarkKey(body);
      const endpoint = darkAnimeUrl('/api/download/tiktokV2', { url }, key);
      const data = await fetchJsonTimeout(endpoint.toString(), {
        headers: { 'user-agent':'Gremory/5.0' }
      }, 25000);
      const result = data?.resultado || data?.result || data?.data || {};
      const mediaUrl = result.no_watermark || result.nowm || result.play || result.video || result.url || '';
      if (!mediaUrl) return sendJson(res, 502, { erro: 'A DarkStars não retornou o vídeo desse TikTok.' });
      const title = safeFilename(result.title || result.desc || 'tiktok-video');
      const filename = `${title}.mp4`;
      return sendJson(res, 200, {
        ok:true,
        downloadUrl:signedProxyPath(mediaUrl, filename),
        filename,
        mimetype:'video/mp4',
        title:result.title || 'TikTok',
        thumb:result.cover || result.thumbnail || '',
        autor:result.author?.nickname || result.author || '',
        provider:'darkstars'
      });
    }catch(e){
      return sendJson(res, 502, { erro:`Falha na DarkStars: ${e.message}` });
    }
  }


  if (action === 'facebook') {
    if (req.method !== 'POST') return sendJson(res, 405, { erro: 'Método inválido' });
    const body = await readJsonBody(req);
    const url = String(body.url || '').trim();
    if (!url) return sendJson(res, 400, { erro: 'Link do Facebook obrigatório' });
    try{
      const info = await socialDownloadAllInOne(url);
      const media = pickSocialMedia(info, 'video');
      if (!media?.url) return sendJson(res, 404, { erro: 'A API não retornou vídeo para esse link.' });
      const ext = media.extension || 'mp4';
      const title = safeFilename(info.title || 'facebook-video');
      const filename = `${title}.${ext}`;
      return sendJson(res, 200, {
        ok:true,
        downloadUrl:signedProxyPath(media.url, filename),
        filename,
        mimetype:mimeFromExt(ext),
        title:info.title || 'Facebook',
        artist:info.author || '',
        thumb:info.thumbnail || '',
        quality:media.quality || ''
      });
    }catch(e){
      return sendJson(res, 502, { erro:`Falha ao preparar Facebook: ${e.message}` });
    }
  }

  if (action === 'youtube_info' || action === 'youtube') {
    return sendJson(res, 409, {
      erro: 'Para baixar do YouTube, vincule sua conta à Charlotte e use a opção YouTube no site.'
    });
  }


  if (action === 'anime_home') {
    if (req.method !== 'GET' && req.method !== 'POST') return sendJson(res, 405, { erro: 'Método inválido' });
    const key = pickDarkKey({ apikey: qp(req, 'apikey') });
    try{
      const rows = await buildAniListHomeWithDarkRow(key);
      return sendJson(res, 200, { ok:true, rows, provider:'anilist_darkstars' });
    }catch(e){
      return sendJson(res, 500, { erro:'Erro ao carregar início dos animes', detalhe:e.message });
    }
  }

  if (action === 'anime_search' || action === 'animesearch') {
    if (req.method !== 'POST') return sendJson(res, 405, { erro: 'Método inválido' });
    const body = await readJsonBody(req);
    const key = pickDarkKey(body);
    const name = animeSearchName(body.name || body.query || body.q || '');
    if (!name) return sendJson(res, 400, { erro: 'Nome do anime obrigatório' });
    const errors = [];
    try{
      const [fire, nexus, ani] = await Promise.all([
        getAnimeFireSearch(name, key).catch(e => { errors.push(`AnimeFire: ${e.message}`); return []; }),
        getNexusSearch(name, key).catch(e => { errors.push(`Nexus: ${e.message}`); return []; }),
        anilistSearch(name, 8).catch(e => { errors.push(`AniList: ${e.message}`); return []; })
      ]);
      const rankedFire = fire.slice().sort((a,b) => animeTitleScore(b, name) - animeTitleScore(a, name));
      const result = uniqueBy([...rankedFire, ...nexus, ...ani], x => `${x.provider}:${x.link || x.slug || x.anilistId || x.title}`).slice(0, 60);
      if (!result.length) return sendJson(res, 502, { erro: errors.length ? `Nenhum anime encontrado. ${errors.join(' | ')}` : 'Nenhum anime encontrado' });
      return sendJson(res, 200, { ok:true, result, providers:{ animefire:fire.length, nexus:nexus.length, anilist:ani.length }, warning: errors.join(' | ') });
    }catch(e){
      return sendJson(res, 500, { erro: 'Erro ao pesquisar anime', detalhe:e.message });
    }
  }

  if (action === 'anime_eps' || action === 'animeeps') {
    if (req.method !== 'POST') return sendJson(res, 405, { erro: 'Método inválido' });
    const body = await readJsonBody(req);
    const key = pickDarkKey(body);
    const title = animeSearchName(body.title || body.name || body.query || '');
    if (!body.url && !body.link && !body.slug && !title) return sendJson(res, 400, { erro: 'URL/código/nome do anime obrigatório' });
    const errors = [];
    try{
      let details = null;
      try{ details = await resolveDarkAnimeDetails(body, key); }
      catch(e){ errors.push(e.message); }

      if (!details || !details.episodes?.length) {
        const ani = await anilistInfoSafe(title || body.query || body.name);
        if (ani) {
          return sendJson(res, 200, {
            ok:true,
            provider:'anilist',
            fallback:true,
            warning:errors.join(' | '),
            anime:{ ...ani, provider:'anilist', source:'anilist', episodes:[], synopsis:ani.synopsis || '', fallbackMessage:'Encontrei informações no AniList, mas a Dark Stars não retornou episódios para assistir.' }
          });
        }
      }
      if (!details || !details.episodes?.length) return sendJson(res, 502, { erro:'Não consegui listar episódios desse anime', detalhes:errors });

      const ani = await anilistInfoSafe(title || details.title || details.name);
      const anime = {
        ...details,
        title: details.title || ani?.title || title || 'Anime',
        name: details.name || details.title || ani?.title || title || 'Anime',
        cover: details.cover || ani?.cover || '',
        rating: details.score || details.rating || ani?.rating || '',
        year: details.year || ani?.year || '',
        status: details.status || ani?.status || '',
        // Prioridade para a sinopse em português que vem do animefireEp.
        synopsis: details.synopsis || ani?.synopsis || '',
        anilist: ani || null
      };
      return sendJson(res, 200, { ok:true, anime, provider:anime.provider || details.provider, warning:errors.join(' | ') });
    }catch(e){
      return sendJson(res, 502, { erro:'Não consegui listar episódios desse anime', detalhe:e.message, detalhes:errors });
    }
  }

  if (action === 'anime_stream' || action === 'anime_download' || action === 'animedownload') {
    if (req.method !== 'POST') return sendJson(res, 405, { erro: 'Método inválido' });
    const body = await readJsonBody(req);
    const key = pickDarkKey(body);
    const provider = String(body.provider || body.source || '').toLowerCase();
    const epUrl = body.url || body.link;
    const slug = body.slug || body.code || body.id || extractSlug(epUrl);
    if (!epUrl && !slug) return sendJson(res, 400, { erro:'URL/código do episódio obrigatório' });
    const errors = [];
    try{
      let data = null;
      if (provider === 'nexus' && slug) {
        try{ data = await getNexusSources(slug, key); }
        catch(e){ errors.push(`Nexus: ${e.message}`); }
      }
      if ((!data || !data.sources?.length) && epUrl) {
        try{ data = await getAnimeFireSources(epUrl, key); }
        catch(e){ errors.push(`AnimeFire: ${e.message}`); }
      }
      if ((!data || !data.sources?.length) && slug) {
        try{ data = await getNexusSources(slug, key); }
        catch(e){ errors.push(`Nexus fallback: ${e.message}`); }
      }
      if (!data || !data.sources?.length) return sendJson(res, 502, { erro:'Não encontrei player para esse episódio', detalhes:errors });

      const sources = rankDarkSources(data.sources).map((src, i) => {
        const srcProvider = src.provider || data.provider || provider || 'animefire';
        const direct = cleanUrl(src.src || src.url || src.link || src.download || src.directUrl || '');
        const label = src.label || src.quality || src.resolution || `${i + 1}ª opção`;
        const extType = /\.m3u8(\?|$)/i.test(direct) ? 'hls' : (/iframe|embed|blogger\.com/i.test(direct) ? 'iframe' : 'video');
        const shouldUsePlayRoute = srcProvider === 'animefire' && epUrl && extType === 'video';
        const play = shouldUsePlayRoute ? animePlayUrl(req, epUrl, label, srcProvider, key) : direct;
        return {
          provider:srcProvider,
          type:extType,
          playType:extType,
          label,
          src:play,
          url:play,
          directUrl:direct,
          playUrl:play,
          proxyUrl: '',
          originalUrl:direct
        };
      }).filter(x => x.src || x.playUrl);
      return sendJson(res, 200, { ok:true, result:sources, sources, provider:data.provider, player:sources[0] || null, warning:errors.join(' | ') });
    }catch(e){
      return sendJson(res, 502, { erro:'Não encontrei player para esse episódio', detalhe:e.message, detalhes:errors });
    }
  }

  if (action === 'anime_play') {
    if (req.method !== 'GET') return sendJson(res, 405, { erro: 'Método inválido' });
    const key = pickDarkKey({ apikey: qp(req, 'apikey') });
    const epUrl = qp(req, 'url');
    const quality = qp(req, 'quality') || '';
    const provider = String(qp(req, 'provider') || 'animefire').toLowerCase();
    if (!epUrl) return sendJson(res, 400, { erro:'url do episódio obrigatória' });
    try{
      let data = null;
      if (provider === 'nexus') data = await getNexusSources(epUrl, key);
      else data = await getAnimeFireSources(epUrl, key);
      const picked = chooseSourceByQuality(data.sources || [], quality);
      if (!picked?.src) return sendJson(res, 404, { erro:'fonte não encontrada' });
      let target;
      try{ target = new URL(cleanUrl(picked.src)); }catch{ return sendJson(res, 400, { erro:'link de vídeo inválido' }); }
      if (!['https:', 'http:'].includes(target.protocol)) return sendJson(res, 400, { erro:'protocolo inválido' });
      if (blockPrivateHost(target.hostname)) return sendJson(res, 400, { erro:'host bloqueado' });
      const headers = buildVideoHeaders(req, target.toString(), data.provider || provider || 'animefire');
      headers.Range = normalizeRangeHeader(req.headers.range) || normalizeRangeHeader(qp(req, 'range')) || firstChunkRange();
      const r = await fetch(target.toString(), { headers, redirect:'follow' });
      if (!r.ok || !r.body) return sendJson(res, 502, { erro:'falha ao obter mídia' });
      return streamAsMedia(res, r);
    }catch(e){
      return sendJson(res, 502, { erro:'erro ao preparar player', detalhe:e.message });
    }
  }

  if (action === 'apk_search' || action === 'apksearch') {
    if (req.method !== 'POST') return sendJson(res, 405, { erro: 'Método inválido' });
    const body = await readJsonBody(req);
    const query = String(body.query || body.q || body.name || '').trim();
    if (!query) return sendJson(res, 400, { erro: 'Nome do APK obrigatório' });
    try{
      const key = pickDarkKey(body);
      const endpoint = darkAnimeUrl('/api/download/aplicativos', { id: query }, key);
      const data = await fetchJsonTimeout(endpoint.toString(), { headers:{'user-agent':'Gremory/5.0'} }, 30000);
      const app = data?.resultado || data?.result || data?.data || {};
      const downloadUrl = String(app.download || app.url || app.link || '').trim();
      if (!downloadUrl) return sendJson(res, 404, { erro: 'Aplicativo não encontrado na DarkStars.' });
      return sendJson(res, 200, {
        ok:true,
        provider:'darkstars',
        result:[{
          name:app.appName || app.name || query,
          package:app.appPackage || app.package || app.appDeveloper || 'DarkStars',
          version:app.version || '',
          icon:app.image || app.icon || '',
          downloadUrl,
          developer:app.appDeveloper || app.developer || ''
        }]
      });
    }catch(e){
      return sendJson(res, 502, { erro:`Falha ao buscar APK na DarkStars: ${e.message}` });
    }
  }


  if (action === 'apk_download' || action === 'apkdownload') {
    if (req.method !== 'POST') return sendJson(res, 405, { erro: 'Método inválido' });
    const body = await readJsonBody(req);
    const fileUrl = body.url || body.downloadUrl;
    const name = safeFilename(body.name || body.package || 'app');
    if (!fileUrl) return sendJson(res, 400, { erro: 'Link do APK obrigatório' });
    let target;
    try { target = new URL(fileUrl); } catch { return sendJson(res, 400, { erro: 'Link do APK inválido' }); }
    if (!['https:', 'http:'].includes(target.protocol)) return sendJson(res, 400, { erro: 'protocolo inválido' });
    if (blockPrivateHost(target.hostname)) return sendJson(res, 400, { erro: 'host bloqueado' });
    const ext = /\.xapk(\?|$)/i.test(fileUrl) ? '.xapk' : '.apk';
    const filename = `${name}${ext}`;
    const prox = signedProxyPath(fileUrl, filename);
    return sendJson(res, 200, { ok:true, downloadUrl: prox, filename, mimetype:mimeFromExt(ext) });
  }

  return sendJson(res, 404, { erro: 'Ação inválida' });
};

