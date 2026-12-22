// Gera assets/data/cine.json: catálogo da aba Assistir.
// Só entram canais OFICIAIS do YouTube (donos ou distribuidores do conteúdo), tocados pelo player do próprio YouTube.
// Uso: node tools/build-cine.mjs   (precisa do yt-dlp no PATH; só lê listas, não baixa vídeo)
import {execFile, spawn} from 'node:child_process';
import {writeFile, readFile} from 'node:fs/promises';

const OUT = new URL('../assets/data/cine.json', import.meta.url);
const PARALLEL = 6;
const DRAMA = [
  {ch: 'WeTVPortuguese', nome: 'WeTV'}, {ch: 'YOUKUPortuguese', nome: 'YOUKU'},
  {ch: 'iQIYIPortuguese', nome: 'iQIYI'}, {ch: 'MangoTVPortuguese', nome: 'MangoTV'}
];
const SKIP = /membro|member|clipes|clips|trailer|pr[ée]via|destaque|highlight|bastidor|app internacional|shorts|ost\b|entrevista|making|cenas|compila|minidrama|variedade|live\b|filmes rom|\bCLIPE\b/i;

function yt(url, extra = []) {
  return new Promise(resolve => execFile('yt-dlp', ['--no-update', '--flat-playlist', '--extractor-args', 'youtube:lang=pt', '-J', ...extra, url],
    {maxBuffer: 1 << 28, timeout: 90000}, (err, out) => { try { resolve(JSON.parse(out)); } catch { resolve(null); } }));
}
// Várias listas por processo: o custo do yt-dlp é quase todo de abertura.
async function ytMany(urls, extra = []) {
  const groups = Array.from({length: PARALLEL}, () => []); urls.forEach((u, i) => groups[i % PARALLEL].push(u));
  let done = 0; const found = new Map();
  await Promise.all(groups.filter(g => g.length).map(g => new Promise(resolve => {
    const p = spawn('yt-dlp', ['--no-update', '--no-warnings', '-i', '--flat-playlist', '--extractor-args', 'youtube:lang=pt', '--socket-timeout', '12', '-J', ...extra, ...g], {stdio: ['ignore', 'pipe', 'ignore']});
    let buf = ''; p.stdout.setEncoding('utf8');
    p.stdout.on('data', d => { buf += d; let k; while ((k = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, k); buf = buf.slice(k + 1); try { const j = JSON.parse(line); if (j?.id) { found.set(j.id, j); if (++done % 40 === 0) console.log(done, '/', urls.length); } } catch {} } });
    p.on('close', resolve); p.on('error', resolve);
  })));
  return found;
}
async function pool(list, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({length: PARALLEL}, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k]); } }));
  return out.filter(Boolean);
}
const clean = s => String(s || '').normalize('NFC').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
const TAG = /^(?:pt[ -]?(?:sub|dub|br)|em andamento|con(?:cl)?l?u[íi]do|completo|dublado(?: em portugu[êe]s)?|legendado|full|lan[çc]amento|novo|cl[ií]pes?)\b[^\]】]*$/i;
function dramaTitle(raw, src) {
  let t = String(raw || '').normalize('NFC');
  const quoted = [...t.matchAll(/【([^】]+)】/g)].map(m => m[1].trim()).filter(x => !TAG.test(x) && !/\bEP ?\d/i.test(x));
  if (quoted.length) t = quoted[0];
  else {
    t = t.replace(/[\[【(]([^\]】)]*)[\]】)]/g, (m, x) => TAG.test(x.trim()) ? ' ' : m).replace(/[\p{Extended_Pictographic}]+/gu, '|').replace(/[\uFE0F\u200D]/g, '')
      .replace(/^\W*EP ?\d+(?:-\d+)?\s*/i, '').replace(/^\W*\d{1,2}\s+(?=\p{Lu})/u, '').replace(/^\W*FULL\b\s*-?/i, '').replace(/dubla(?:gem|do) em portugu[êe]s\s*-?|pt sub\s*-|s[ée]rie (?:BL|GL)\s*-?|iQIYI Original|novo drama de vingan[çc]a \d{4}|epis[óo]dios?\s+completos?/gi, ' ').replace(/[“”"《》「」『』～~]/g, ' ');
    t = t.split(/[|丨｜]|\s-\s|\s*[(（]/).map(x => x.trim()).find(x => /\p{L}/u.test(x)) || '';
    const cut = t.split(/\s*\/\s*/); if (cut.length > 1) t = src === 'iQIYI' ? cut[1] : cut[0];
  }
  if (t.length > 34 && t.includes(':')) t = t.split(':')[0];
  return t.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/^[\s:·.,\-&]+|[\s:·.,\-&]+$/g, '').replace(/\s+/g, ' ').trim().slice(0, 70);
}
function movieTitle(raw) {
  const all = String(raw || '').normalize('NFKC').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').split(/\s*[•|│]\s*/).map(x => x.trim()).filter(Boolean);
  let t = all[0] || ''; if (all.length < 2 || /filme (?:de|bonito|gr[áa]tis|completo)|[!.]$|asi[áa]tico/i.test(t)) return '';
  t = t.replace(/^.{3,40}\s+em:\s*/i, '').replace(/^com [^:]+:\s*/i, '').replace(/\s*\((?:19|20)\d\d\)/, '').replace(/\s+com\s+(?:\p{Lu}[\p{L}.'-]+\s*(?:e\s+)?){2,}$/u, '').replace(/ass4ssino/i, 'Assassino').trim();
  if (t === t.toUpperCase()) t = t.toLowerCase().replace(/(^|[\s:(-])(\p{L}+)/gu, (m, x, w) => x + (/^(?:d[aeo]s?|e|em|n[ao]s?|que|o|a|os|as|com|para|por|ao|se|um|uma)$/.test(w) && x === ' ' ? w : w[0].toUpperCase() + w.slice(1)));
  return t.length > 60 ? '' : t;
}
const pub = e => e && e.id && e.duration && !/subscriber|premium|private|needs_auth/.test(e.availability || '') && !/membros?\b|members? only|\[private|\[deleted/i.test(e.title || '');

async function dramas() {
  const lists = (await pool(DRAMA, async c => {
    const j = await yt(`https://www.youtube.com/@${c.ch}/playlists`, ['--playlist-end', '90']);
    return (j?.entries || []).filter(p => !SKIP.test(p.title || '')).map(p => ({id: p.id, raw: p.title, canal: c.nome}));
  })).flat();
  console.log('playlists de dorama:', lists.length);
  const got = await ytMany(lists.map(p => `https://www.youtube.com/playlist?list=${p.id}`), ['--playlist-end', '80']);
  const all = lists.map(p => {
    const j = got.get(p.id);
    const eps = (j?.entries || []).filter(e => pub(e) && e.duration > 900 && !/trailer|pr[ée]via|destaque|highlight|melhores momentos|clipe|resumo|bastidor/i.test(e.title));
    if (eps.length < 3) return null;
    const t = dramaTitle(p.raw, p.canal); if (t.length < 3) return null;
    return {id: 'd-' + p.id, k: /\bBL\b|\bGL\b/.test(p.raw) ? 'bl' : 'dorama', t, dub: /dublad|dublagem/i.test(p.raw), src: p.canal,
      v: eps.reduce((a, e) => a + (e.view_count || 0), 0), eps: eps.map(e => [e.id, Math.round(e.duration)])};
  }).filter(Boolean);
  const seen = new Map();
  for (const s of all) { const key = s.t.toLowerCase() + s.dub; if (!seen.has(key) || seen.get(key).eps.length < s.eps.length) seen.set(key, s); }
  return [...seen.values()];
}
const GENRES = [['Ação', 'PLhqkN8Gazq5oJdHnEDLsUH3G9jpjgxAmV'], ['Comédia', 'PLhqkN8Gazq5qdF0v8LyxJTiB84ZICCtbe'], ['Romance', 'PLhqkN8Gazq5qMRu7Qg_X8imcES0njurZW'],
  ['Terror', 'PLhqkN8Gazq5pzzlWatwwr4D7YSbXLZSmj'], ['Suspense', 'PLhqkN8Gazq5pxobdl-hGyuEd4yo3cSYDg'], ['Aventura', 'PLhqkN8Gazq5peKai-5el4Ba5B70Thp9t8'],
  ['Drama', 'PLhqkN8Gazq5rXz5NxzJTZwhP8pwuQ8TDE'], ['Policial', 'PLhqkN8Gazq5rjK0Omg_q0-0kRYuFLx0-q']];
async function movies() {
  const map = new Map();
  await pool(GENRES, async ([g, id]) => {
    const j = await yt(`https://www.youtube.com/playlist?list=${id}`, ['--playlist-end', '200']);
    for (const e of j?.entries || []) if (pub(e) && e.duration > 3600) {
      const m = map.get(e.id); if (m) { m.g.push(g); continue; }
      if (!movieTitle(e.title)) continue;
      const raw = clean(e.title), ano = (raw.match(/\((19|20)\d\d\)/) || [''])[0].slice(1, 5);
      map.set(e.id, {id: 'f-' + e.id, k: 'filme', t: movieTitle(e.title), ano, g: [g], dub: /dublado|dubbed/i.test(raw), src: 'NetMovies', v: e.view_count || 0, eps: [[e.id, Math.round(e.duration)]]});
    }
    return true;
  });
  return [...map.values()];
}
async function animes() {
  const out = [];
  for (const [ch, nome, dub] of [['crunchyrollbr', 'Crunchyroll Brasil', true], ['retrocrush', 'RetroCrush', false]]) {
    const j = await yt(`https://www.youtube.com/@${ch}/videos`, ['--playlist-end', '600']);
    for (const e of j?.entries || []) if (pub(e) && e.duration > 1100 && !/podcast|resenha|live|awards|entrevista|maratona de trailers/i.test(e.title))
      out.push({id: 'a-' + e.id, k: 'anime', t: clean(e.title).slice(0, 90), dub: dub && /dublad/i.test(e.title), src: nome, v: e.view_count || 0, eps: [[e.id, Math.round(e.duration)]]});
  }
  // Episódios da mesma série viram um título só.
  const byName = new Map();
  for (const i of out.splice(0)) {
    const m = i.t.match(/^(.+?)\s*\|\s*epis[óo]dio\s*(\d+)/i); if (!m) { if (i.src !== 'RetroCrush') out.push(i); continue; }
    const s = byName.get(m[1]) || {...i, t: m[1], v: 0, nums: []}; s.v += i.v; s.nums.push([Number(m[2]), i.eps[0]]); byName.set(m[1], s);
  }
  for (const {nums, ...i} of byName.values()) out.push({...i, eps: nums.sort((a, b) => a[0] - b[0]).map(n => n[1])});
  const kids = await yt('https://www.youtube.com/playlist?list=PLWduEF1R_tVabTq3JrhbhN7QPH8Cx95ed', ['--playlist-end', '60']);
  const eps = (kids?.entries || []).filter(pub).map(e => [e.id, Math.round(e.duration)]);
  if (eps.length > 2) out.push({id: 'k-monica', k: 'infantil', t: 'Vamos Brincar com a Turma da Mônica', dub: true, src: 'Turma da Mônica', v: 0, eps});
  const mk = await yt('https://www.youtube.com/@TurmadaMonica/videos', ['--playlist-end', '400']);
  for (const e of mk?.entries || []) if (pub(e) && e.duration > 1500) out.push({id: 'k-' + e.id, k: 'infantil', t: clean(e.title).replace(/#\S+|\s*\|\s*Turma da Mônica\s*$|\p{Emoji_Modifier}/gu, '').trim().slice(0, 80), dub: true, src: 'Turma da Mônica', v: e.view_count || 0, eps: [[e.id, Math.round(e.duration)]]});
  return out;
}
const titled = t => t === t.toUpperCase() && /\p{L}{4}/u.test(t) ? t.toLowerCase().replace(/(^|[\s:(-])(\p{L}+)/gu, (m, x, w) => x + (/^(?:d[aeo]s?|e|em|n[ao]s?|que|o|a|os|as|com|para|por|ao|se|the|of|and|x|to)$/.test(w) && x === ' ' ? w : w[0].toUpperCase() + w.slice(1))) : t[0].toUpperCase() + t.slice(1);
/** Arruma nomes, tira coletâneas e junta repetidos (fica a versão com mais episódios). */
function tidy(items) {
  const seen = new Map();
  for (const i of items) {
    let t = i.t.replace(/^\[[^\]]*\]\s*/, '').replace(/\s*\([^)]*\)?$/, '').replace(/^Dogpl/, 'Doppl');
    if (i.k !== 'filme' && t.includes('/')) t = t.split('/')[1];
    if (i.k === 'infantil') t = t.replace(/\s*\|\s*Turma da Mônica\s*$/, '').replace(/^Turma da Mônica\s*\|\s*/, '').replace(/[\u{1F3FB}-\u{1F3FF}]/gu, '');
    if (i.k === 'filme') t = t.replace(/ com Madonna$/, '').replace(/^(?:Baseado em Fatos Reais|A História Real Que Tocou Milhões):\s*/, '');
    t = t.replace(/\s*\|\s*EPISÓDIO ESPECIAL/i, ' (especial)').trim(); if (t.length < 3 || /^(?:PT|PH) SUB$|cole[çc][ãa]o|romance de escrit[óo]rio 20|\*{3}|^Maratona Ani/i.test(t)) continue;
    const it = {...i, t: titled(t)}, key = [it.k === 'bl' ? 'dorama' : it.k, it.t.toLowerCase(), it.dub].join('|'), old = seen.get(key);
    if (!old || old.eps.length < it.eps.length) seen.set(key, it);
  }
  return [...seen.values()].sort((x, y) => y.v - x.v);
}
/** Confere no próprio player se o vídeo abre aqui (rode no Brasil: é assim que saem os bloqueados por país). */
async function plays(id) {
  try { const h = await (await fetch('https://www.youtube.com/embed/' + id, {headers: {'user-agent': 'Mozilla/5.0', referer: 'https://gremory2.vercel.app/'}, signal: AbortSignal.timeout(12000)})).text();
    const m = h.match(/layabilityStatus\\?":\{\\?"status\\?":\\?"([A-Z_]+)/); return m ? m[1] === 'OK' : null; } catch { return null; }
}
async function runAll(list, fn, n = 10) { const out = []; let i = 0; await Promise.all(Array.from({length: n}, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k]); } })); return out; }
async function onlyPlayable(items) {
  const probes = items.flatMap(it => [...new Set([0, it.eps.length >> 1, it.eps.length - 1])].map(e => [it, e]));
  const res = await runAll(probes, ([it, e]) => plays(it.eps[e][0])), by = new Map(); let unknown = 0;
  probes.forEach(([it], k) => { if (res[k] === null) unknown++; by.set(it, [...(by.get(it) || []), res[k] !== false]); });
  if (unknown > probes.length * .2) throw new Error(`YouTube não respondeu em ${unknown} de ${probes.length}; tente mais tarde.`);
  const mixed = items.filter(it => by.get(it).includes(false) && by.get(it).includes(true)), eps = mixed.flatMap(it => it.eps), ok = new Map();
  (await runAll(eps, e => plays(e[0]))).forEach((r, k) => ok.set(eps[k][0], r !== false));
  const out = items.filter(it => by.get(it).includes(true)).map(it => mixed.includes(it) ? {...it, eps: it.eps.filter(e => ok.get(e[0]))} : it).filter(it => it.eps.length > (it.k === 'dorama' || it.k === 'bl' ? 2 : 0));
  console.log(`tocam aqui: ${out.length} de ${items.length} (sem resposta: ${unknown}, séries conferidas inteiras: ${mixed.length})`); return out;
}
if (process.argv.includes('--tidy')) { const j = JSON.parse(await readFile(OUT)); j.items = tidy(j.items); if (process.argv.includes('--check')) j.items = await onlyPlayable(j.items); await writeFile(OUT, JSON.stringify(j) + '\n'); console.log('arrumado', j.items.length); process.exit(0); }
const [d, m, a] = await Promise.all([dramas(), movies(), animes()]);
const items = await onlyPlayable(tidy([...d, ...m, ...a]));
console.log({dorama: d.length, filme: m.length, resto: a.length});
if (d.length < 20 || m.length < 40) { console.error('Catálogo pequeno demais; arquivo antigo mantido.'); process.exit(1); }
await writeFile(OUT, JSON.stringify({v: 1, em: new Date().toISOString().slice(0, 10), items}) + '\n');
console.log('ok', (await readFile(OUT)).length, 'bytes');
