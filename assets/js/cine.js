// Assistir: catálogo livre (canais oficiais do YouTube) + TV com grade. Funciona dentro do app e na página pública /assistir.
// O vídeo toca sempre no player do YouTube; nada é baixado nem hospedado aqui.
const DATA_URL = '/assets/data/cine.json?v=20261222-02';
const YT = 'https://www.youtube-nocookie.com';
const LS = {get pos(){return 'gremory:cine:pos:'+(globalThis.gremoryStreamingUid||'anon');},get list(){return 'gremory:cine:lista:'+(globalThis.gremoryStreamingUid||'anon');}};
const KINDS = [['inicio', 'Início'], ['dorama', 'Doramas'], ['filme', 'Filmes'], ['serie', 'Séries'], ['anime', 'Animes'], ['infantil', 'Infantil'], ['tv', 'TV ao vivo']];
const LIVE = [
  ['TV Gazeta', 'UCwQ6N3gJGWFG8bXgaxkedIw', 'TV aberta'], ['Record News', 'UCuiLR4p6wQ3xLEm15pEn1Xw', 'Notícias'],
  ['Euronews', 'UCUmEPYxmnyQDeRUcFkslmQw', 'Notícias do mundo'], ['Al Jazeera', 'UCNye-wNBqNL5ZzHSJj3l8Bg', 'Notícias em inglês'],
  ['Canal Gov', 'UCjaWLFTNqLkq3ZY2BJ4NYRg', 'TV pública'], ['TV Aparecida', 'UCfYrK5JU5EznsnK3wQE7iIg', 'Religioso'],
  ['Novo Tempo', 'UC_OaSsAydgSIjUtjYn9qLog', 'Religioso']
];
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const thumb = (id, big) => `https://i.ytimg.com/vi/${id}/${big ? 'maxresdefault' : 'mqdefault'}.jpg`;
const hm = ms => new Date(ms).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
const dur = s => s >= 3600 ? `${Math.floor(s / 3600)}h${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}` : `${Math.round(s / 60)} min`;
const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function belongsToCategory(item, category) {
  if (category === 'serie') return ['serie', 'dorama', 'bl'].includes(item.k);
  return item.k === category || (category === 'dorama' && item.k === 'bl');
}

let catalog = null, loading = null;
export function loadCatalog() {
  if (catalog) return Promise.resolve(catalog);
  return loading ||= fetch(DATA_URL).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(async j => {
      const items=[...j.items],ids=new Set(items.map(item=>item.id));
      try{let next='';const signal=AbortSignal.timeout(3000);
        for(let page=0;page<25;page++){
          const response=await fetch('/api/streaming-catalog?manual=1'+(next?'&after='+encodeURIComponent(next):''),{signal});
          if(!response.ok)break;
          const data=await response.json();for(const item of data.items||[])if(item.playable&&item.availability!=='unavailable'&&item.eps?.length&&!ids.has(item.id)){items.push(item);ids.add(item.id);}
          if(!data.next||data.next===next)break;next=data.next;
        }
      }catch{}
      catalog={items,byId:new Map(items.map(item=>[item.id,item]))};return catalog;
    })
    .finally(() => { loading = null; });
}

/* ---- TV: canais programados. Todo mundo vê a mesma coisa no mesmo horário, só pelo relógio. ---- */
export function buildChannels(items) {
  const has = g => i => i.k === 'filme' && i.g?.includes(g);
  const defs = [
    ['Doramas 24h', 'Dublados', i => i.k === 'dorama' && i.dub], ['Doramas legendados', 'Legendados', i => i.k === 'dorama' && !i.dub],
    ['Sessão Romance', 'Filmes', has('Romance')], ['Sessão Ação', 'Filmes', has('Ação')], ['Sessão Terror', 'Filmes', has('Terror')],
    ['Sessão Comédia', 'Filmes', has('Comédia')], ['Suspense', 'Filmes', has('Suspense')], ['Animes', 'Animes', i => i.k === 'anime'], ['Turminha', 'Infantil', i => i.k === 'infantil']
  ];
  return defs.map(([name, tag, test], n) => {
    const slots = [];
    for (const it of items.filter(test).slice(0, 24)) it.eps.slice(0, 40).forEach((e, i) => slots.push({it, ep: i, id: e[0], s: e[1]}));
    return {n: n + 1, name, tag, slots, total: slots.reduce((a, x) => a + x.s, 0)};
  }).filter(c => c.slots.length > 2);
}
/** O que está no ar no canal em `now` e os próximos programas. */
export function onAir(ch, now = Date.now(), count = 4) {
  let t = Math.floor(now / 1000) % ch.total, i = 0;
  while (t >= ch.slots[i].s) { t -= ch.slots[i].s; i = (i + 1) % ch.slots.length; }
  const out = []; let start = now - t * 1000;
  for (let k = 0; k < count; k++) { const s = ch.slots[(i + k) % ch.slots.length]; out.push({...s, start, end: start + s.s * 1000}); start += s.s * 1000; }
  return {offset: t, list: out};
}

/** Setas para passar a fileira no computador (no toque, é só arrastar). */
function slider(track) {
  const box = el('div', 'cine-slide'); box.append(track);
  for (const [cls, sign, label] of [['prev', -1, 'Voltar'], ['next', 1, 'Avançar']]) { const b = el('button', cls, sign < 0 ? '‹' : '›'); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = () => track.scrollBy({left: sign * track.clientWidth * .85, behavior: 'smooth'}); box.append(b); }
  const mark = () => { box.dataset.start = String(track.scrollLeft < 8); box.dataset.end = String(track.scrollLeft + track.clientWidth > track.scrollWidth - 8); };
  track.addEventListener('scroll', mark, {passive: true}); new ResizeObserver(mark).observe(track); return box;
}
export function mountCine(root, {together} = {}) {
  if (!root || root.dataset.cine) return null; root.dataset.cine = '1'; root.classList.add('cine');
  let tab = 'inicio', heroTimer = 0, heroAt = 0, tvTimer = 0, player = null, lastFocus = null;

  const top = el('div', 'cine-top');
  const tabs = el('nav', 'cine-tabs'); tabs.setAttribute('aria-label', 'Categorias');
  for (const [k, name] of KINDS) { const b = el('button', '', name); b.type = 'button'; b.dataset.k = k; b.onclick = () => { search.value = ''; go(k); }; tabs.append(b); }
  const box = el('label', 'cine-search');
  box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
  const search = el('input'); search.type = 'search'; search.placeholder = 'Buscar título'; search.setAttribute('aria-label', 'Buscar título'); box.append(search);
  top.append(tabs, box);
  const body = el('div', 'cine-body'); root.append(top, body);
  const discover=el('button','btn','Descobrir títulos');discover.type='button';top.append(discover);
  discover.onclick=async()=>{stopHero();clearInterval(tvTimer);const {showDiscovery}=await import('/assets/js/streaming-discovery.js');await showDiscovery(body);};
  let typing = 0; search.oninput = () => { clearTimeout(typing); typing = setTimeout(draw, 160); };

  const progress = () => read(LS.pos, {});
  const mine = () => read(LS.list, []);
  const meta = it => [it.ano, it.eps.length > 1 ? `${it.eps.length} episódios` : dur(it.eps[0][1]), it.dub ? 'Dublado' : (it.k === 'dorama' || it.k === 'bl' || it.k === 'anime') ? 'Legendado' : '', it.src].filter(Boolean).join(' · ');

  function card(it, {resume} = {}) {
    const c = el('button', 'cine-card'); c.type = 'button';
    const p = progress()[it.id], ep = p?.ep || 0;
    const img = el('img'); img.loading = 'lazy'; img.decoding = 'async'; img.alt = ''; img.width = 320; img.height = 180; img.src = thumb((it.eps[resume ? ep : 0] || it.eps[0])[0]);
    const pic = el('span', 'cine-pic'); pic.append(img);
    if (it.dub) pic.append(el('em', '', 'DUB'));
    if (p?.t > 20) { const bar = el('i'); bar.style.setProperty('--p', Math.min(100, p.t / (it.eps[ep]?.[1] || 1) * 100) + '%'); pic.append(bar); }
    c.append(pic, el('strong', '', it.t), el('small', '', resume && it.eps.length > 1 ? `Episódio ${ep + 1}` : it.eps.length > 1 ? `${it.eps.length} episódios` : dur(it.eps[0][1])));
    c.onclick = () => openTitle(it);
    return c;
  }
  function row(title, items, opt = {}) {
    if (!items.length) return null;
    const s = el('section', 'cine-row'), h = el('header'); h.append(el('h3', '', title));
    if (opt.more) { const b = el('button', 'text-button', 'Ver tudo'); b.type = 'button'; b.onclick = () => go(opt.more); h.append(b); }
    const track = el('div', 'cine-track'); items.slice(0, 20).forEach(i => track.append(card(i, opt)));
    s.append(h, slider(track)); return s;
  }
  function hero(items) {
    const h = el('section', 'cine-hero'), layers = [el('div', 'cine-bg'), el('div', 'cine-bg')], copy = el('div', 'cine-copy'), dots = el('div', 'cine-dots');
    h.append(...layers, copy, dots); let cur = 0, layer = 0;
    const show = n => {
      cur = (n + items.length) % items.length; heroAt = cur; const it = items[cur];
      const next = layers[layer ^= 1], id = it.eps[0][0], im = new Image();
      const put = big => { next.style.backgroundImage = `url(${thumb(id, big)})`; layers.forEach(l => l.classList.toggle('on', l === next)); };
      im.onload = () => put(im.naturalWidth > 200); im.onerror = () => put(false); im.src = thumb(id, true);
      copy.replaceChildren(); copy.classList.remove('in'); void copy.offsetWidth; copy.classList.add('in');
      const acts = el('div', 'cine-acts'), a = el('button', 'btn primary', '▶ Assistir'), b = el('button', 'btn', 'Com amigos');
      a.type = b.type = 'button'; a.onclick = () => openTitle(it, {play: true}); b.onclick = () => invite(it, 0); acts.append(a, b);
      copy.append(el('h2', '', it.t), el('p', '', meta(it)), acts);
      [...dots.children].forEach((d, i) => d.setAttribute('aria-current', String(i === cur)));
    };
    items.forEach((it, i) => { const d = el('button'); d.type = 'button'; d.setAttribute('aria-label', it.t); d.onclick = () => { stopHero(); show(i); }; dots.append(d); });
    show(heroAt);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) heroTimer = setInterval(() => { if (!document.hidden && root.offsetParent && !player) show(cur + 1); }, 8000);
    return h;
  }
  const stopHero = () => { clearInterval(heroTimer); heroTimer = 0; };

  function grid(items) {
    const g = el('div', 'cine-grid'); let n = 0;
    const more = () => { items.slice(n, n + 48).forEach(i => g.append(card(i))); n += 48; };
    more(); const wrap = el('div'); wrap.append(g);
    if (items.length > n) { const b = el('button', 'btn cine-more', 'Mostrar mais'); b.type = 'button'; b.onclick = () => { more(); if (n >= items.length) b.remove(); }; wrap.append(b); }
    return wrap;
  }
  function draw() {
    stopHero(); clearInterval(tvTimer);
    [...tabs.children].forEach(b => b.setAttribute('aria-current', String(b.dataset.k === tab)));
    if (!catalog) return;
    const {items, byId} = catalog, q = fold(search.value.trim());
    if (q) {
      const hit = items.filter(i => fold(i.t).includes(q));
      body.replaceChildren(hit.length ? grid(hit) : el('p', 'cine-empty', `Nada com “${search.value.trim()}”. Tente outro nome.`)); return;
    }
    const of = k => items.filter(i => belongsToCategory(i, k));
    if (tab === 'inicio') {
      const pos = progress(), cont = Object.entries(pos).sort((a, b) => b[1].at - a[1].at).map(([id]) => byId.get(id)).filter(Boolean);
      const genre = g => items.filter(i => i.g?.includes(g)), dor = of('dorama'), mov = of('filme');
      const heroItems = [dor.find(i => i.dub), mov[0], dor.find(i => !i.dub), mov[1], dor.filter(i => i.dub)[1]].filter(Boolean);
      body.replaceChildren(...[hero(heroItems), row('Continuar assistindo', cont, {resume: true}), row('Minha lista', mine().map(i => byId.get(i)).filter(Boolean)),
        row('Doramas dublados', dor.filter(i => i.dub), {more: 'dorama'}), row('Filmes completos', mov, {more: 'filme'}), row('Doramas legendados', dor.filter(i => !i.dub && i.k === 'dorama'), {more: 'dorama'}),
        row('Romance', genre('Romance')), row('Animes', of('anime'), {more: 'anime'}), row('Terror e suspense', [...genre('Terror'), ...genre('Suspense')]), row('Séries BL e GL', items.filter(i => i.k === 'bl')), row('Comédia', genre('Comédia')), row('Para crianças', of('infantil'), {more: 'infantil'})].filter(Boolean));
    } else if (tab === 'tv') drawTv();
    else {
      const all = of(tab), chips = tab === 'filme' ? ['Ação', 'Comédia', 'Romance', 'Terror', 'Suspense', 'Aventura', 'Drama', 'Policial'].map(g => [g, i => i.g.includes(g)])
        : tab === 'dorama' ? [['Dublados', i => i.dub], ['Legendados', i => !i.dub], ['BL e GL', i => i.k === 'bl']] : [];
      const bar = el('div', 'cine-chips'), slot = el('div');
      const pick = (test, btn) => { [...bar.children].forEach(x => x.setAttribute('aria-pressed', String(x === btn))); slot.replaceChildren(grid(test ? all.filter(test) : all)); };
      if (chips.length) for (const [name, test] of [['Todos', null], ...chips]) { const b = el('button', '', name); b.type = 'button'; b.onclick = () => pick(test, b); bar.append(b); }
      body.replaceChildren(...(chips.length ? [bar] : []), slot); pick(null, bar.firstChild);
    }
  }
  function drawTv() {
    const chans = buildChannels(catalog.items), wrap = el('div', 'cine-tv'), screen = el('div', 'cine-screen'), info = el('div', 'cine-now'), guide = el('div', 'cine-guide');
    const left = el('div', 'cine-tvmain'); left.append(screen, info); wrap.append(left, guide); body.replaceChildren(wrap);
    let current = null, ends = 0;
    const frame = src => { const f = el('iframe'); f.src = src; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.title = 'TV'; screen.replaceChildren(f); };
    const tune = async (ch, live) => {
      const {requireStreamingLogin}=await import('/assets/js/streaming-account.js');
      if(!await requireStreamingLogin())return;
      current = live || ch; [...guide.querySelectorAll('button')].forEach(b => b.setAttribute('aria-pressed', String(b.ref === current)));
      if (live) { ends = 0; frame(`${YT}/embed/live_stream?channel=${live[1]}&autoplay=1&playsinline=1`); info.replaceChildren(el('strong', '', live[0]), el('span', '', 'Ao vivo pelo canal oficial')); return; }
      const air = onAir(ch), now = air.list[0]; ends = now.end;
      frame(`${YT}/embed/${now.id}?autoplay=1&playsinline=1&rel=0&start=${air.offset}`);
      const go = el('button', 'btn', 'Ver do começo'); go.type = 'button'; go.onclick = () => { screen.replaceChildren(); openTitle(now.it, {play: true, ep: now.ep}); };
      info.replaceChildren(el('strong', '', now.it.t + (now.it.eps.length > 1 ? `, episódio ${now.ep + 1}` : '')), el('span', '', `${ch.name} · até ${hm(now.end)}`), go);
    };
    const paint = () => {
      guide.replaceChildren(el('h3', '', 'Canais Gremory'));
      for (const ch of chans) {
        const {list} = onAir(ch, Date.now(), 3), b = el('button', 'cine-ch'); b.type = 'button'; b.ref = ch; b.setAttribute('aria-pressed', String(ch.name === current?.name)); if (ch.name === current?.name) { b.ref = current; }
        const no = el('b', '', String(ch.n).padStart(2, '0')), mid = el('span'), pct = (Date.now() - list[0].start) / (list[0].end - list[0].start) * 100;
        const bar = el('i'); bar.style.setProperty('--p', pct + '%');
        mid.append(el('strong', '', ch.name), el('small', '', list[0].it.t), bar, el('small', 'next', `${hm(list[1].start)} ${list[1].it.t}`)); b.append(no, mid); b.onclick = () => tune(ch); guide.append(b);
      }
      guide.append(el('h3', '', 'TV aberta e notícias'));
      LIVE.forEach((l, i) => { const b = el('button', 'cine-ch'); b.type = 'button'; b.ref = l; b.setAttribute('aria-pressed', String(current === l)); const mid = el('span'); mid.append(el('strong', '', l[0]), el('small', '', l[2])); b.append(el('b', '', String(chans.length + i + 1).padStart(2, '0')), mid); b.onclick = () => tune(null, l); guide.append(b); });
    };
    paint(); if (chans.length) tune(chans[0]);
    tvTimer = setInterval(() => { if (!root.offsetParent) { return; } paint(); if (ends && Date.now() > ends + 3000) { const c = chans.find(x => x.name === current?.name); if (c) tune(c); } }, 30000);
  }

  /* ---- título e player ---- */
  function invite(it, ep) {
    const media = {id: it.eps[ep][0], title: it.t + (it.eps.length > 1 ? ` · Ep. ${ep + 1}` : '')};
    if (together) { closeTitle(); together(media); } else location.href = `/?juntos=${media.id}&titulo=${encodeURIComponent(media.title)}#watch`;
  }
  async function openTitle(it, {play = true, ep} = {}) {
    const {requireStreamingLogin}=await import('/assets/js/streaming-account.js');
    if(!await requireStreamingLogin())return;
    closeTitle(); lastFocus = document.activeElement; stopTv();
    const pos = progress()[it.id]; let at = ep ?? pos?.ep ?? 0; if (!it.eps[at]) at = 0;
    const d = el('dialog', 'cine-title'), screen = el('div', 'cine-screen'), side = el('div', 'cine-side'); let time = 0, saved = 0, poll = 0;
    const close = el('button', 'cine-close', '×'); close.type = 'button'; close.setAttribute('aria-label', 'Fechar'); close.onclick = closeTitle;
    const h = el('h2', '', it.t), p = el('p', '', meta(it)), acts = el('div', 'cine-acts');
    const w = el('button', 'btn primary', 'Assistir com amigos'), l = el('button', 'btn'), nx = el('button', 'btn', 'Próximo episódio');
    const paintList = () => { l.textContent = mine().includes(it.id) ? '✓ Na minha lista' : '+ Minha lista'; };
    l.onclick = () => { const m = mine(); write(LS.list, m.includes(it.id) ? m.filter(x => x !== it.id) : [it.id, ...m].slice(0, 100)); paintList(); }; paintList();
    w.onclick = () => invite(it, at); nx.onclick = () => start(at + 1); [w, l, nx].forEach(b => { b.type = 'button'; });
    acts.append(w, l); if (it.eps.length > 1) acts.append(nx);
    const eps = el('div', 'cine-eps');
    if(it.episodes?.length){
      const label=el('label','','Temporada'),select=el('select');
      for(const number of [...new Set(it.episodes.map(row=>row.season))])select.add(new Option(String(number),String(number)));
      select.onchange=()=>{[...eps.children].forEach((button,index)=>{button.hidden=it.episodes[index].season!==Number(select.value);});};
      label.append(select);acts.append(label);queueMicrotask(select.onchange);
    }
    if (it.eps.length > 1) it.eps.forEach((e, i) => { const b = el('button'); b.type = 'button'; const im = el('img'); im.loading = 'lazy'; im.alt = ''; im.src = thumb(e[0]); const s = el('span'); s.append(el('strong', '', `Episódio ${i + 1}`), el('small', '', dur(e[1]))); b.append(im, s); b.onclick = () => start(i); eps.append(b); });
    const out = el('a', 'cine-ext', 'Não abriu? Ver no YouTube'); out.target = '_blank'; out.rel = 'noopener';
    side.append(h, p, acts, eps, out); d.append(close, screen, side); root.append(d);
    const accountAtOpen=globalThis.gremoryStreamingUid||'anon';
    const save = () => { if (time < 5||(globalThis.gremoryStreamingUid||'anon')!==accountAtOpen) return; const all = progress(); all[it.id] = {ep: at, t: Math.round(time), at: Date.now()}; const keep = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, 40); write(LS.pos, Object.fromEntries(keep)); dispatchEvent(new CustomEvent('gremory:streaming-progress',{detail:{titleId:it.id,episode:at,position:Math.round(time)}})); };
    let frame = null;
    function start(i) {
      if (!it.eps[i]) return; save(); at = i; const again = progress()[it.id], from = again?.ep === i && again.t < it.eps[i][1] * .95 ? again.t : 0; time = from; saved = Date.now();
      frame = el('iframe'); frame.title = it.t; frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; frame.allowFullscreen = true;
      frame.src = `${YT}/embed/${it.eps[i][0]}?autoplay=1&playsinline=1&rel=0&enablejsapi=1&start=${from}&origin=${encodeURIComponent(location.origin)}`;
      const f = frame; f.onload = () => { clearInterval(poll); poll = setInterval(() => f.contentWindow?.postMessage(JSON.stringify({event: 'listening', id: 'cine', channel: 'widget'}), YT), 1000); };
      screen.replaceChildren(frame); nx.disabled = i + 1 >= it.eps.length; out.href = 'https://www.youtube.com/watch?v=' + it.eps[i][0];
      [...eps.children].forEach((b, k) => b.setAttribute('aria-current', String(k === i))); const on = eps.children[i]; if (on) eps.scrollTop = on.offsetTop - eps.offsetTop - 40;
    }
    const onMsg = ev => {
      if (!frame || ev.source !== frame.contentWindow || !/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(ev.origin)) return;
      let m; try { m = JSON.parse(ev.data); } catch { return; } const info = m.info;
      if (m.event === 'onError') { screen.dataset.err = '1'; out.classList.add('hot'); }
      if (info && Number.isFinite(info.currentTime)) { time = info.currentTime; if (Date.now() - saved > 4000) { saved = Date.now(); save(); } }
      const st = m.event === 'onStateChange' ? Number(info) : info?.playerState;
      if (st === 0 && time > it.eps[at][1] * .9) { time = 0; if (it.eps[at + 1]) { const all = progress(); all[it.id] = {ep: at + 1, t: 0, at: Date.now()}; write(LS.pos, all); start(at + 1); } else { const all = progress(); delete all[it.id]; write(LS.pos, all); } }
    };
    addEventListener('message', onMsg);
    player = {d, end() { save(); clearInterval(poll); removeEventListener('message', onMsg); }};
    d.addEventListener('cancel', e => { e.preventDefault(); closeTitle(); }); d.addEventListener('click', e => { if (e.target === d) closeTitle(); });
    d.showModal(); if (play) start(at);
    dispatchEvent(new CustomEvent('gremory:streaming-start',{detail:{titleId:it.id}}));
  }
  function closeTitle() { if (!player) return; const {d, end} = player; player = null; end(); d.close(); d.remove(); if (tab === 'inicio' && !search.value) { const y = scrollY; draw(); scrollTo(0, y); } lastFocus?.focus?.({preventScroll: true}); }
  function stopTv() { const s = body.querySelector('.cine-tv .cine-screen'); if (s) s.replaceChildren(); }
  function go(k) { tab = KINDS.some(x => x[0] === k) ? k : 'inicio'; draw(); const y = root.getBoundingClientRect().top; if (y < 0) scrollBy(0, y - 100); }
  async function open(k) {
    if (k) tab = k;
    if (!catalog) { body.replaceChildren(el('div', 'cine-skel')); try { await loadCatalog(); } catch { const p = el('p', 'cine-empty', 'O catálogo não carregou. '), b = el('button', 'btn', 'Tentar de novo'); b.type = 'button'; b.onclick = () => open(); p.append(b); body.replaceChildren(p); return; } }
    go(tab);
  }
  function leave() { closeTitle(); stopHero(); clearInterval(tvTimer); stopTv(); }
  addEventListener('gremory:streaming-auth',()=>{closeTitle();stopTv();if(catalog)draw();});
  addEventListener('gremory:streaming-history',()=>{if(catalog&&!player)draw();});
  return {open, leave, openId: async id => { await loadCatalog(); const it = catalog.byId.get(id); if (it) openTitle(it); }};
}

/** Vitrine do início: mosaico no topo e uma fileira de títulos. Clicar abre a aba Assistir já no título. */
export async function mountHomeCine(rowBox, wall, openTitle) {
  const {items, byId} = await loadCatalog();
  if (!rowBox || rowBox.dataset.ready) return; rowBox.dataset.ready = '1';
  const saved = read(LS.pos, {}), cont = Object.entries(saved).sort((a, b) => b[1].at - a[1].at).map(([id]) => byId.get(id)).filter(Boolean).slice(0, 4);
  const pick = (test, n) => items.filter(i => test(i) && !cont.includes(i)).slice(0, n), a = pick(i => i.k === 'dorama', 7), b = pick(i => i.k === 'filme', 7);
  const list = [...cont, ...a.flatMap((x, i) => [x, b[i]]).filter(Boolean)];
  const head = el('div', 'home-games-head'), track = el('div', 'cine-track'); head.append(el('h3', '', cont.length ? 'Continue e descubra' : 'Doramas e filmes de graça'));
  for (const it of list) {
    const c = el('button', 'cine-card'), pic = el('span', 'cine-pic'), im = el('img'); c.type = 'button'; im.alt = ''; im.loading = 'lazy'; im.src = thumb(it.eps[saved[it.id]?.ep || 0]?.[0] || it.eps[0][0]); pic.append(im);
    if (it.dub) pic.append(el('em', '', 'DUB'));
    c.append(pic, el('strong', '', it.t), el('small', '', it.eps.length > 1 ? `${it.eps.length} episódios` : dur(it.eps[0][1]))); c.onclick = () => openTitle(it.id); track.append(c);
  }
  const row = el('div', 'cine-row'); row.append(head, slider(track)); rowBox.append(row); rowBox.hidden = false;
  if (wall) for (let k = 0; k < 3; k++) { const col = el('div'); const set = list.filter((_, i) => i % 3 === k).slice(0, 4); for (const it of [...set, ...set]) { const im = el('img'); im.alt = ''; im.loading = 'lazy'; im.src = thumb(it.eps[0][0]); col.append(im); } wall.append(col); }
}

