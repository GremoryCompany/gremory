// Street Chaves — menu, seleção de lutadores, desenho da luta, sons e controles
// (teclado com as teclas do jogo original, controle/joystick e botões na tela).
import { BASE, FIGHTERS, F, STAGE_ANIMS, SFX } from './street-chaves-data.js';
import { createMatch, step, W, FLOOR, TPS } from './street-chaves-engine.js';

const H = 320;
// Teclas: em 2 jogadores, J1 usa W A S D + F G R T (ou Z X C V, as do jogo original) e J2 usa as
// setas + K L I O (ou 1 2 4 5 do teclado numérico). No modo solo, todas essas teclas controlam o J1
// e a CPU nunca recebe teclado.
const KEYS = [
  { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], lp: ['KeyF', 'KeyZ'], lk: ['KeyG', 'KeyX'], hp: ['KeyR', 'KeyC'], hk: ['KeyT', 'KeyV'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], lp: ['KeyK', 'Numpad1'], lk: ['KeyL', 'Numpad2'], hp: ['KeyI', 'Numpad4'], hk: ['KeyO', 'Numpad5'] },
];
const SOLO_KEYS = Object.fromEntries(Object.keys(KEYS[0]).map(k => [k, [...KEYS[0][k], ...KEYS[1][k]]]));
const GAME_KEYS = new Set([...KEYS.flatMap(k => Object.values(k).flat()), 'KeyM', 'Backspace', 'Digit1', 'Digit2', 'Digit5', 'Minus', 'Equal', 'NumpadAdd', 'NumpadSubtract', 'Space', 'Enter', 'Escape']);
const BTN_LABEL = { lp: 'Soco fraco', lk: 'Chute fraco', hp: 'Soco forte', hk: 'Chute forte' };
const CMD_TEXT = { B: '↓', D: '→', E: '←', C: '↑', Y: '←(segure)', P: ' + Soco', K: ' + Chute', '?': ' + qualquer botão' };
export function commandText(c) {
  if (c === 'PR') return 'Soco várias vezes';
  if (c === 'KR') return 'Chute várias vezes';
  return [...c].map(ch => CMD_TEXT[ch] || ch).join(' ').replace(/ \+/g, ' +');
}

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  e.append(...kids.filter(Boolean));
  return e;
}
const loadImage = src => new Promise((ok, fail) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = fail; i.src = src; });

export function mountStreetChaves(root) {
  // ---------- estrutura ----------
  const status = el('p', { class: 'sc-notice', role: 'status' });
  const menu = el('div', { class: 'sc-menu' });
  const select = el('div', { class: 'sc-select', hidden: '' });
  const stage = el('div', { class: 'sc-stage', hidden: '' });
  root.append(status, menu, select, stage);

  const levelSel = el('select', { 'aria-label': 'Dificuldade da CPU' },
    el('option', { value: '1', text: 'Fácil' }), el('option', { value: '2', text: 'Normal', selected: '' }), el('option', { value: '3', text: 'Difícil' }));
  menu.append(
    el('div', { class: 'sc-menu-image', 'aria-hidden': 'true' }),
    el('div', { class: 'sc-menu-actions' },
      el('p', { class: 'sc-eyebrow', text: 'O Lutador da Vila · v1.5A' }),
      el('h3', { text: 'Street Chaves' }),
      el('p', { text: '15 lutadores da vila, golpes especiais e os cenários do jogo original. Lute sozinho contra a CPU ou chame um amigo para jogar no mesmo aparelho.' }),
      el('button', { class: 'btn primary', type: 'button', 'data-sc': 'solo', text: 'Jogar contra a CPU' }),
      el('button', { class: 'btn', type: 'button', 'data-sc': 'versus', text: '2 jogadores (contra um amigo)' }),
      el('label', { class: 'sc-level' }, 'Dificuldade da CPU ', levelSel),
      el('details', { class: 'sc-help' },
        el('summary', { text: 'Teclas' }),
        el('p', {}, el('b', { text: 'Contra a CPU: ' }), 'W A S D ou setas movem · F/Z/K soco fraco · G/X/L chute fraco · R/C/I soco forte · T/V/O chute forte'),
        el('p', {}, el('b', { text: '2 jogadores — J1 (esquerda): ' }), 'W A S D movem · F soco fraco · G chute fraco · R soco forte · T chute forte (Z X C V também)'),
        el('p', {}, el('b', { text: '2 jogadores — J2 (direita): ' }), 'setas movem · K soco fraco · L chute fraco · I soco forte · O chute forte (ou 1 2 4 5 do teclado numérico, ou um controle)'),
        el('p', { text: 'Esc pausa · M mostra os golpes · − / + mudam a velocidade · 1 e 2 começam (START) · no celular use os botões na tela.' })),
    ));

  // seleção
  const selTitle = el('h3', { class: 'sc-select-title' });
  const grid = el('div', { class: 'sc-grid', role: 'listbox', 'aria-label': 'Lutadores' });
  const previews = [el('div', { class: 'sc-preview p1' }), el('div', { class: 'sc-preview p2' })];
  const selBack = el('button', { class: 'btn', type: 'button', text: 'Voltar' });
  const selHint = el('p', { class: 'sc-select-hint muted' });
  select.append(el('div', { class: 'sc-select-head' }, selTitle, selBack), el('div', { class: 'sc-select-body' }, previews[0], grid, previews[1]), selHint);

  // luta
  const screen = el('div', { class: 'sc-screen' });
  const canvas = el('canvas', { width: String(W), height: String(H), 'aria-label': 'Luta do Street Chaves', tabindex: '-1' });
  const overlay = el('div', { class: 'sc-overlay', hidden: '' });
  screen.append(canvas, overlay);
  const bar = el('div', { class: 'sc-bar' });
  const pauseBtn = el('button', { class: 'btn', type: 'button', text: 'Pausar (Esc)' });
  const movesBtn = el('button', { class: 'btn', type: 'button', text: 'Golpes (M)' });
  const soundBtn = el('button', { class: 'btn', type: 'button', 'aria-pressed': 'true', text: 'Som ligado' });
  const fullBtn = el('button', { class: 'btn', type: 'button', text: 'Tela cheia' });
  const quitBtn = el('button', { class: 'btn', type: 'button', text: 'Sair da luta' });
  bar.append(pauseBtn, movesBtn, soundBtn, fullBtn, quitBtn);
  const touch = el('div', { class: 'sc-touch' });
  stage.append(el('p', { class: 'sc-rotate', text: 'Dica: deite o celular para ver a luta maior.' }), screen, touch, bar);
  const ctx = canvas.getContext('2d');

  // ---------- estado ----------
  let visible = false, meta = null, metaLoading = null, mode = 'solo', level = 2;
  let match = null, raf = 0, last = 0, acc = 0, paused = false, showMoves = false, speed = 1;
  let picks = [null, null], cursor = [0, 1], ladder = [], ladderPos = 0, continues = 0;
  let selectActive = false;
  const images = { fighters: {}, stages: {}, effects: null, anims: null, faces: null };
  const keys = new Set();
  const touchState = [{}, {}];
  let banner = null, sparks = [], comboShow = [null, null], shake = 0;

  // ---------- áudio ----------
  let audio = null, master = null, musicGain = null, musicNode = null, musicName = '', soundOn = true;
  const buffers = new Map(), loadingBuf = new Map();
  function ensureAudio() {
    if (audio) { if (audio.state === 'suspended') audio.resume(); return audio; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    audio = new AC(); master = audio.createGain(); master.gain.value = soundOn ? 0.9 : 0; master.connect(audio.destination);
    musicGain = audio.createGain(); musicGain.gain.value = 0.5; musicGain.connect(master);
    return audio;
  }
  function buffer(name) {
    if (buffers.has(name)) return Promise.resolve(buffers.get(name));
    if (!loadingBuf.has(name)) {
      loadingBuf.set(name, fetch(`${BASE}som/${name}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error(name)))
        .then(b => new Promise((ok, fail) => audio.decodeAudioData(b, ok, fail))).then(buf => { buffers.set(name, buf); return buf; })
        .catch(() => { loadingBuf.delete(name); return null; }));
    }
    return loadingBuf.get(name);
  }
  function play(name, vol = 1) {
    if (!soundOn || !ensureAudio()) return;
    const buf = buffers.get(name);
    if (!buf) { buffer(name); return; }
    const src = audio.createBufferSource(), g = audio.createGain();
    src.buffer = buf; g.gain.value = vol; src.connect(g).connect(master); src.start();
  }
  function sfx(kind) { const list = SFX[kind]; if (list) play(list[Math.floor(Math.random() * list.length)], 0.8); }
  function preloadSfx() { if (!ensureAudio()) return; for (const list of Object.values(SFX)) for (const n of list) buffer(n); }
  async function music(name) {
    if (musicName === name) return;
    musicName = name;
    if (musicNode) { try { musicNode.stop(); } catch {} musicNode = null; }
    if (!name || !ensureAudio()) return;
    const buf = await buffer(name);
    if (!buf || musicName !== name) return;
    musicNode = audio.createBufferSource(); musicNode.buffer = buf; musicNode.loop = true; musicNode.connect(musicGain); musicNode.start();
  }
  function setSound(on) {
    soundOn = on; soundBtn.textContent = on ? 'Som ligado' : 'Som desligado'; soundBtn.setAttribute('aria-pressed', String(on));
    if (master) master.gain.value = on ? 0.9 : 0;
    try { localStorage.setItem('sc-sound', on ? '1' : '0'); } catch {}
  }
  try { if (localStorage.getItem('sc-sound') === '0') setSound(false); } catch {}

  // ---------- carregamento ----------
  function loadMeta() {
    metaLoading ||= (async () => {
      const [m, eff, anim, faces] = await Promise.all([
        fetch(BASE + 'dados.json').then(r => { if (!r.ok) throw new Error('dados'); return r.json(); }),
        loadImage(BASE + 'efeitos.webp'), loadImage(BASE + 'animacoes.webp'), loadImage(BASE + 'rostos.webp'),
      ]);
      meta = m; images.effects = eff; images.anims = anim; images.faces = faces;
      return m;
    })().catch(e => { metaLoading = null; throw e; });
    return metaLoading;
  }
  function fighterImg(id) {
    images.fighters[id] ||= loadImage(`${BASE}lutador-${String(id).padStart(2, '0')}.webp`);
    return images.fighters[id];
  }
  function stageImg(n) {
    images.stages[n] ||= loadImage(`${BASE}cenario-${String(n).padStart(2, '0')}.webp`);
    return images.stages[n];
  }
  const ready = {};
  function track(promise, key) { promise.then(v => { ready[key] = v; }).catch(() => {}); return promise; }

  // ---------- telas ----------
  function show(part) {
    menu.hidden = part !== 'menu'; select.hidden = part !== 'select'; stage.hidden = part !== 'stage';
    selectActive = part === 'select';
  }
  function notice(t) { status.textContent = t || ''; }

  function faceStyle(node, key) {
    const r = meta?.faces?.[key]; if (!r) return;
    const [x, y, w, h] = r;
    node.style.width = w + 'px'; node.style.height = h + 'px';
    node.style.backgroundImage = `url(${BASE}rostos.webp)`; node.style.backgroundPosition = `-${x}px -${y}px`;
  }
  function faceKey(id, v) { return `R${String(id).padStart(2, '0')}-${v}`; }

  async function openSelect(m) {
    mode = m; level = Number(levelSel.value) || 2;
    ensureAudio(); preloadSfx();
    notice('Carregando o jogo…');
    try { await loadMeta(); } catch { notice('Não foi possível carregar os arquivos do jogo. Verifique a conexão e tente de novo.'); return; }
    notice('');
    picks = [null, null]; cursor = [0, mode === 'versus' ? 1 : 0];
    grid.replaceChildren(...FIGHTERS.map((f, i) => {
      const face = el('span', { class: 'sc-face', 'aria-hidden': 'true' }); faceStyle(face, faceKey(f.id, 'a'));
      const b = el('button', { type: 'button', class: 'sc-pick', role: 'option', 'data-i': String(i), title: f.name }, face, el('small', { text: f.name }));
      b.addEventListener('click', () => choose(chooserFor(i), i));
      b.addEventListener('mouseenter', () => { const s = picks[0] == null ? 0 : 1; if (s === 0 || mode === 'versus') { cursor[s] = i; renderSelect(); } });
      return b;
    }));
    renderSelect(); show('select'); music('musica-03');
    grid.querySelector('.sc-pick')?.focus({ preventScroll: true });
  }
  function chooserFor() { return picks[0] == null ? 0 : (mode === 'versus' && picks[1] == null ? 1 : 0); }
  function renderSelect() {
    const who = picks[0] == null ? 1 : 2;
    selTitle.textContent = mode === 'versus' ? `Selecione seu lutador — Jogador ${who}` : 'Selecione seu lutador';
    selHint.textContent = mode === 'versus'
      ? 'Jogador 1: W A S D + F · Jogador 2: setas + K · ou toque no rosto.'
      : 'Setas ou W A S D para escolher, Z ou F para confirmar, ou toque no rosto.';
    grid.querySelectorAll('.sc-pick').forEach((b, i) => {
      b.classList.toggle('c1', cursor[0] === i && picks[0] == null);
      b.classList.toggle('c2', mode === 'versus' && cursor[1] === i && picks[0] != null && picks[1] == null);
      b.classList.toggle('chosen1', picks[0] === i); b.classList.toggle('chosen2', picks[1] === i);
      b.setAttribute('aria-selected', String(picks[0] === i || picks[1] === i));
    });
    previews.forEach((pv, s) => {
      const i = picks[s] ?? (s === 0 || mode === 'versus' ? cursor[s] : null);
      pv.replaceChildren();
      if (i == null || (s === 1 && mode !== 'versus')) { pv.append(el('span', { class: 'sc-cpu', text: mode === 'versus' ? '' : 'CPU' })); return; }
      const f = FIGHTERS[i];
      const big = el('span', { class: 'sc-face big' }); faceStyle(big, faceKey(f.id, 'c'));
      pv.append(...[el('small', { text: s === 0 ? 'Jogador 1' : 'Jogador 2' }), big, el('strong', { text: f.name }), picks[s] != null ? el('em', { text: 'Pronto!' }) : null].filter(Boolean));
    });
  }
  function moveCursor(s, d) {
    const cols = window.matchMedia('(max-width: 640px)').matches ? 5 : 8;
    const n = FIGHTERS.length;
    let i = cursor[s];
    if (d === 'left') i = (i + n - 1) % n; if (d === 'right') i = (i + 1) % n;
    if (d === 'up') i = (i - cols + n * 3) % n; if (d === 'down') i = (i + cols) % n;
    cursor[s] = i; sfx('select'); renderSelect();
  }
  function choose(s, i) {
    if (picks[s] != null) return;
    picks[s] = i; cursor[s] = i; sfx('confirm');
    play(`fala-${String(FIGHTERS[i].id).padStart(2, '0')}-a`);
    renderSelect();
    fighterImg(FIGHTERS[i].id);
    const done = mode === 'versus' ? picks[0] != null && picks[1] != null : picks[0] != null;
    if (done) setTimeout(startGame, 650);
  }

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function startGame() {
    if (mode === 'solo') {
      const me = FIGHTERS[picks[0]].id;
      ladder = shuffle(FIGHTERS.map(f => f.id).filter(id => id !== me)); ladderPos = 0; continues = 0;
      startFight(me, ladder[0]);
    } else startFight(FIGHTERS[picks[0]].id, FIGHTERS[picks[1]].id);
  }
  async function startFight(a, b) {
    const defB = FIGHTERS.find(f => f.id === b), defA = FIGHTERS.find(f => f.id === a);
    const stageN = mode === 'solo' ? defB.stage : 1 + Math.floor(Math.random() * 12);
    notice('Carregando a luta…');
    try {
      await Promise.all([track(fighterImg(a), 'f' + a), track(fighterImg(b), 'f' + b), track(stageImg(stageN), 's' + stageN)]);
    } catch { notice('Não foi possível carregar os lutadores. Tente de novo.'); show('menu'); return; }
    notice('');
    match = createMatch({ p1: a, p2: b, meta, stage: stageN, cpu: [false, mode === 'solo'], level, seed: (Math.random() * 2 ** 31) | 0 });
    sparks = []; banner = null; comboShow = [null, null]; paused = false; showMoves = false; overlay.hidden = true;
    show('stage'); buildTouch();
    music(`musica-${String(((mode === 'solo' ? defB.music : defA.music) - 1) % 5 + 1).padStart(2, '0')}`);
    canvas.focus({ preventScroll: true });
    loop();
  }
  function quit() {
    match = null; cancelAnimationFrame(raf); raf = 0; overlay.hidden = true; music(''); show('menu');
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }

  // ---------- resultado ----------
  function matchOver(winner) {
    const human = mode === 'solo' ? 0 : -1;
    const wDef = match.players[winner].def, lDef = match.players[1 - winner].def;
    play(`fala-${String(wDef.id).padStart(2, '0')}-b`);
    const box = el('div', { class: 'sc-result' });
    const wFace = el('span', { class: 'sc-face big' }); faceStyle(wFace, faceKey(wDef.id, 'c'));
    const lFace = el('span', { class: 'sc-face' }); faceStyle(lFace, faceKey(lDef.id, 'b'));
    const faces = el('div', { class: 'sc-result-faces' }, wFace, lFace);
    if (mode === 'solo') {
      if (winner === human) {
        ladderPos++;
        if (ladderPos >= ladder.length) {
          music('musica-06');
          box.append(faces, el('h3', { text: `${wDef.name} é o Lutador da Vila!` }), el('p', { text: `Venceu os ${ladder.length} adversários.` }),
            el('button', { class: 'btn primary', type: 'button', text: 'Voltar ao menu', onclick: quit }));
        } else {
          box.append(faces, el('h3', { text: `${wDef.name} venceu!` }), el('p', { text: `Próximo adversário: ${FIGHTERS.find(f => f.id === ladder[ladderPos]).name} (${ladderPos + 1} de ${ladder.length})` }),
            el('button', { class: 'btn primary', type: 'button', text: 'Próxima luta', onclick: () => startFight(wDef.id, ladder[ladderPos]) }),
            el('button', { class: 'btn', type: 'button', text: 'Sair', onclick: quit }));
        }
      } else {
        box.append(faces, el('h3', { text: 'Você perdeu!' }), el('p', { text: `${wDef.name} venceu esta. Quer continuar? (fichas usadas: ${continues})` }),
          el('button', { class: 'btn primary', type: 'button', text: 'Continuar', onclick: () => { continues++; startFight(lDef.id, wDef.id); } }),
          el('button', { class: 'btn', type: 'button', text: 'Sair', onclick: quit }));
      }
    } else {
      box.append(faces, el('h3', { text: `Jogador ${winner + 1} venceu com ${wDef.name}!` }),
        el('button', { class: 'btn primary', type: 'button', text: 'Revanche', onclick: () => startFight(match.players[0].def.id, match.players[1].def.id) }),
        el('button', { class: 'btn', type: 'button', text: 'Trocar lutadores', onclick: () => { match = null; openSelect('versus'); } }),
        el('button', { class: 'btn', type: 'button', text: 'Sair', onclick: quit }));
    }
    overlay.replaceChildren(box); overlay.hidden = false;
    box.querySelector('button')?.focus({ preventScroll: true });
  }

  // ---------- golpes / pausa ----------
  function renderOverlay() {
    if (!match) return;
    if (!paused && !showMoves) { if (overlay.dataset.kind) { overlay.hidden = true; delete overlay.dataset.kind; } return; }
    overlay.dataset.kind = showMoves ? 'moves' : 'pause';
    const box = el('div', { class: 'sc-result sc-moves' });
    if (showMoves) {
      box.append(el('h3', { text: 'Golpes especiais' }));
      const cols = el('div', { class: 'sc-moves-cols' });
      for (const p of match.players) {
        const list = el('ul');
        for (const mv of p.def.moves) list.append(el('li', {}, el('b', { text: (mv.super ? '★ ' : '') + mv.n }), el('span', { text: commandText(mv.c) })));
        cols.append(el('div', {}, el('h4', { text: p.def.name }), list));
      }
      box.append(cols, el('p', { class: 'muted', text: '★ = especial máximo: só sai com a barra de especial cheia. Comandos para quem está olhando para a direita.' }),
        el('button', { class: 'btn primary', type: 'button', text: 'Voltar à luta', onclick: () => { showMoves = false; paused = false; renderOverlay(); } }));
    } else {
      box.append(el('h3', { text: 'Pausa' }),
        el('button', { class: 'btn primary', type: 'button', text: 'Continuar', onclick: () => { paused = false; renderOverlay(); } }),
        el('button', { class: 'btn', type: 'button', text: 'Ver golpes', onclick: () => { showMoves = true; renderOverlay(); } }),
        el('button', { class: 'btn', type: 'button', text: 'Sair da luta', onclick: quit }));
    }
    overlay.replaceChildren(box); overlay.hidden = false;
  }
  pauseBtn.addEventListener('click', () => { if (!match || match.phase === 'over') return; paused = !paused; showMoves = false; renderOverlay(); });
  movesBtn.addEventListener('click', () => { if (!match || match.phase === 'over') return; showMoves = !showMoves; paused = showMoves; renderOverlay(); });
  soundBtn.addEventListener('click', () => { ensureAudio(); setSound(!soundOn); });
  fullBtn.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen?.(); else stage.requestFullscreen?.().catch(() => notice('Este navegador não permite tela cheia aqui.'));
  });
  quitBtn.addEventListener('click', quit);
  selBack.addEventListener('click', () => { music(''); show('menu'); });
  menu.querySelector('[data-sc="solo"]').addEventListener('click', () => openSelect('solo'));
  menu.querySelector('[data-sc="versus"]').addEventListener('click', () => openSelect('versus'));

  // ---------- controles na tela ----------
  function buildTouch() {
    touch.replaceChildren();
    const players = mode === 'versus' ? [0, 1] : [0];
    touch.classList.toggle('two', players.length > 1);
    for (const s of players) {
      const pad = el('div', { class: 'sc-pad', 'aria-label': `Direcional do jogador ${s + 1}` }, el('i'), el('b', { class: 'u', text: '▲' }), el('b', { class: 'd', text: '▼' }), el('b', { class: 'l', text: '◀' }), el('b', { class: 'r', text: '▶' }));
      const btns = el('div', { class: 'sc-btns' });
      for (const k of ['lp', 'hp', 'lk', 'hk']) {
        const b = el('button', { type: 'button', class: 'sc-tbtn ' + k, 'aria-label': BTN_LABEL[k] + ` (jogador ${s + 1})` },
          el('span', { text: k[1] === 'p' ? 'Soco' : 'Chute' }), el('small', { text: k[0] === 'l' ? 'fraco' : 'forte' }));
        const on = e => { e.preventDefault(); ensureAudio(); touchState[s][k] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch {} };
        const off = e => { e.preventDefault(); touchState[s][k] = false; b.classList.remove('on'); };
        b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
        b.addEventListener('contextmenu', e => e.preventDefault());
        btns.append(b);
      }
      const setDir = (e) => {
        const r = pad.getBoundingClientRect();
        const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
        const dead = 0.14, st = touchState[s];
        st.left = dx < -dead; st.right = dx > dead; st.up = dy < -dead * 1.6; st.down = dy > dead * 1.3;
        pad.dataset.dir = (st.up ? 'u' : '') + (st.down ? 'd' : '') + (st.left ? 'l' : '') + (st.right ? 'r' : '');
      };
      const clear = () => { Object.assign(touchState[s], { left: false, right: false, up: false, down: false }); pad.dataset.dir = ''; };
      pad.addEventListener('pointerdown', e => { e.preventDefault(); ensureAudio(); try { pad.setPointerCapture(e.pointerId); } catch {} setDir(e); });
      pad.addEventListener('pointermove', e => { if (pad.hasPointerCapture?.(e.pointerId)) setDir(e); });
      pad.addEventListener('pointerup', clear); pad.addEventListener('pointercancel', clear); pad.addEventListener('lostpointercapture', clear);
      touch.append(el('div', { class: `sc-touch-side p${s + 1}` }, players.length > 1 ? el('span', { class: 'sc-touch-tag', text: `J${s + 1}` }) : null, pad, btns));
    }
  }

  // ---------- teclado e controle ----------
  function readInputs() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    return [0, 1].map(s => {
      const inp = {};
      // a CPU (J2 no modo solo) nunca lê teclado nem toque
      if (match?.cpu?.[s] || (mode === 'solo' && s === 1)) return inp;
      const map = mode === 'solo' ? SOLO_KEYS : KEYS[s];
      for (const [k, codes] of Object.entries(map)) inp[k] = codes.some(c => keys.has(c)) || !!touchState[s][k];
      // controle: no modo solo o primeiro controle é do jogador 1; em 2 jogadores, controle 1 = J1? o J2 usava joystick no original
      const gp = mode === 'versus' ? pads[pads.length > 1 ? s : 1 - s] ?? (s === 1 ? pads[0] : null) : (s === 0 ? pads[0] : null);
      if (gp) {
        const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, b = i => !!gp.buttons[i]?.pressed;
        inp.left ||= ax < -0.45 || b(14); inp.right ||= ax > 0.45 || b(15); inp.up ||= ay < -0.5 || b(12); inp.down ||= ay > 0.5 || b(13);
        inp.lp ||= b(2); inp.lk ||= b(0); inp.hp ||= b(3); inp.hk ||= b(1);
        if (b(9) && !gp._start) { gp._start = true; }
      }
      return inp;
    });
  }
  function onKey(e) {
    if (!visible) return;
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const down = e.type === 'keydown';
    if (selectActive && down) {
      for (const s of [0, 1]) {
        if (s === 1 && mode !== 'versus') continue;
        const k = mode === 'solo' ? SOLO_KEYS : KEYS[s];
        const active = picks[0] == null ? 0 : (mode === 'versus' ? 1 : -1);
        if (active !== s) continue;
        for (const d of ['left', 'right', 'up', 'down']) if (k[d].includes(e.code)) { e.preventDefault(); moveCursor(s, d); return; }
        if (k.lp.includes(e.code) || k.hp.includes(e.code) || (e.code === 'Enter') || e.code === `Digit${s + 1}`) { e.preventDefault(); choose(s, cursor[s]); return; }
      }
      if (e.code === 'Escape') { e.preventDefault(); music(''); show('menu'); }
      return;
    }
    if (!match || stage.hidden) return;
    if (!GAME_KEYS.has(e.code)) return;
    const onButton = tag === 'button';
    if (onButton && (e.code === 'Space' || e.code === 'Enter')) return;
    e.preventDefault();
    if (down) {
      ensureAudio();
      if (!e.repeat) {
        if (e.code === 'Escape' || e.code === 'Backspace') { if (match.phase !== 'over') { paused = !paused; showMoves = false; renderOverlay(); } }
        if (e.code === 'KeyM') { if (match.phase !== 'over') { showMoves = !showMoves; paused = showMoves; renderOverlay(); } }
        if (e.code === 'Minus' || e.code === 'NumpadSubtract') speed = Math.max(0.5, +(speed - 0.25).toFixed(2));
        if (e.code === 'Equal' || e.code === 'NumpadAdd') speed = Math.min(2, +(speed + 0.25).toFixed(2));
        if ((e.code === 'Digit2' || e.code === 'Digit1') && mode === 'solo' && e.code === 'Digit2' && match.phase !== 'over') {
          // START no P2 durante o modo solo: um amigo entra na luta (como no fliperama)
          mode = 'versus'; match.cpu[1] = false; buildTouch(); notice('Jogador 2 entrou na luta!');
        }
      }
      keys.add(e.code);
    } else keys.delete(e.code);
  }
  window.addEventListener('keydown', onKey, { passive: false });
  window.addEventListener('keyup', onKey, { passive: false });
  window.addEventListener('blur', () => { keys.clear(); for (const t of touchState) for (const k in t) t[k] = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && match && match.phase !== 'over') { paused = true; renderOverlay(); } });

  // ---------- desenho ----------
  function drawFrame(p, img) {
    const fm = p.meta?.frames?.[p.frame]; if (!fm || !img) return;
    const [sx, sy, w, h] = fm.r;
    const x = Math.round(p.x), y = Math.round(FLOOR - p.y);
    ctx.save();
    if (p.inv > 0 && p.state !== 'getup' && (match.tick >> 1) % 2) ctx.globalAlpha = 0.55;
    if (p.face > 0) ctx.drawImage(img, sx, sy, w, h, x + fm.dx, y + fm.dy, w, h);
    else { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(img, sx, sy, w, h, fm.dx, y + fm.dy, w, h); }
    ctx.restore();
    if (p.flash > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = p.flash / 10;
      if (p.face > 0) ctx.drawImage(img, sx, sy, w, h, x + fm.dx, y + fm.dy, w, h);
      else { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(img, sx, sy, w, h, fm.dx, y + fm.dy, w, h); }
      ctx.restore();
    }
  }
  function drawEffect(key, x, y, { flip = false, scale = 1, alpha = 1, anchor = 'center' } = {}) {
    const e = meta?.effects?.[key]; if (!e || !images.effects) return;
    const [sx, sy, w, h] = e.r;
    const dw = w * scale, dh = h * scale;
    const dy = anchor === 'bottom' ? y - dh : y - dh / 2;
    ctx.save(); ctx.globalAlpha = alpha;
    if (flip) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(images.effects, sx, sy, w, h, -dw / 2, dy, dw, dh); }
    else ctx.drawImage(images.effects, sx, sy, w, h, x - dw / 2, dy, dw, dh);
    ctx.restore();
  }
  function effName(n) { return `Efeito-${String(n).padStart(3, '0')}`; }
  function drawAnims() {
    const list = STAGE_ANIMS[match.stage]; if (!list || !images.anims) return;
    for (const [frames, x, floor] of list) {
      const key = frames[Math.floor(match.tick / 22) % frames.length];
      const a = meta.anims[key]; if (!a) continue;
      const [sx, sy, w, h] = a.r, sc = 0.72;
      ctx.drawImage(images.anims, sx, sy, w, h, x - (w * sc) / 2, floor - h * sc, w * sc, h * sc);
    }
  }
  function drawBar(x, y, w, h, v, color, right) {
    ctx.fillStyle = '#200'; ctx.fillRect(x, y, w, h);
    const vw = Math.max(0, Math.min(1, v)) * (w - 2);
    ctx.fillStyle = color; ctx.fillRect(right ? x + w - 1 - vw : x + 1, y + 1, vw, h - 2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  function text(t, x, y, { size = 14, color = '#fff', align = 'center', stroke = '#000', weight = 900 } = {}) {
    ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, size / 5); ctx.strokeStyle = stroke; ctx.strokeText(t, x, y); ctx.fillStyle = color; ctx.fillText(t, x, y);
  }
  function drawHud() {
    const [a, b] = match.players;
    // rostos
    for (const [p, x] of [[a, 4], [b, W - 4 - 34]]) {
      const r = meta.faces[faceKey(p.def.id, p.hp < 30 ? 'b' : 'a')];
      if (r && images.faces) { ctx.drawImage(images.faces, r[0], r[1], r[2], r[3], x, 4, 34, 40); ctx.strokeStyle = '#fff'; ctx.strokeRect(x + 0.5, 4.5, 33, 39); }
    }
    drawBar(42, 8, 220, 14, a.hp / 100, a.hp < 30 ? '#ff3d3d' : '#ffd400', false);
    drawBar(W - 42 - 220, 8, 220, 14, b.hp / 100, b.hp < 30 ? '#ff3d3d' : '#ffd400', true);
    text(a.def.name.toUpperCase(), 44, 31, { size: 11, align: 'left' });
    text(b.def.name.toUpperCase(), W - 44, 31, { size: 11, align: 'right' });
    for (let i = 0; i < match.rounds; i++) {
      ctx.fillStyle = i < a.wins ? '#ffd400' : '#333'; ctx.beginPath(); ctx.arc(250 - i * 13, 32, 4.5, 0, 7); ctx.fill();
      ctx.fillStyle = i < b.wins ? '#ffd400' : '#333'; ctx.beginPath(); ctx.arc(350 + i * 13, 32, 4.5, 0, 7); ctx.fill();
    }
    text(String(match.time).padStart(2, '0'), W / 2, 22, { size: 24, color: match.time <= 10 ? '#ff5050' : '#fff' });
    // barra de especial
    drawBar(8, H - 16, 150, 9, a.power / 100, a.power >= 100 ? (match.tick % 20 < 10 ? '#4cf' : '#fff') : '#28f', false);
    drawBar(W - 158, H - 16, 150, 9, b.power / 100, b.power >= 100 ? (match.tick % 20 < 10 ? '#4cf' : '#fff') : '#28f', true);
    if (a.power >= 100) text('ESPECIAL!', 83, H - 26, { size: 10, color: '#8ef' });
    if (b.power >= 100) text('ESPECIAL!', W - 83, H - 26, { size: 10, color: '#8ef' });
    if (speed !== 1) text(`VEL ${speed.toFixed(2)}x`, W / 2, H - 12, { size: 10, color: '#ccc' });
    comboShow.forEach((c, s) => {
      if (!c || match.tick - c.t > 70) return;
      text(`${c.n} HITS`, s === 0 ? 70 : W - 70, 80, { size: 18, color: '#ffde3b' });
    });
    if (match.cpu[1] && mode === 'solo') text(`CPU · ${['', 'FÁCIL', 'NORMAL', 'DIFÍCIL'][match.level]}`, W - 44, 43, { size: 8, align: 'right', color: '#bbb' });
  }
  function draw() {
    const m = match; if (!m) return;
    ctx.save();
    if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.85; if (shake < 0.5) shake = 0; }
    const st = ready['s' + m.stage];
    if (st) ctx.drawImage(st, 0, 0, W, H); else { ctx.fillStyle = '#222'; ctx.fillRect(0, 0, W, H); }
    drawAnims();
    // sombras
    for (const p of m.players) drawEffect('Efeito-001', p.x, FLOOR + 2, { scale: Math.max(0.5, 1 - p.y / 260), alpha: 0.6 });
    // superflash escurece o fundo
    if (m.freeze > 6 && banner?.super) { ctx.fillStyle = 'rgba(0,0,30,.55)'; ctx.fillRect(0, 0, W, H); }
    // quem atacou por último fica na frente
    const order = [...m.players].sort((p, q) => (p.state === 'attack' || p.state === 'special') - (q.state === 'attack' || q.state === 'special'));
    for (const p of order) drawFrame(p, ready['f' + p.def.id]);
    // marcador de quem é quem (continua certo quando um pula por cima do outro)
    for (const p of m.players) {
      const top = p.meta?.frames?.[p.frame]?.top ?? -120;
      const tag = p.side === 0 ? 'J1' : (m.cpu[1] ? 'CPU' : 'J2');
      text(tag, Math.round(p.x), Math.max(54, FLOOR - p.y + top - 10), { size: 10, color: p.side === 0 ? '#7cc1ff' : '#ff8a8a' });
    }
    for (const pr of m.projectiles) {
      const keyN = pr.e[Math.floor(pr.t / 4) % pr.e.length];
      if (pr.pillar) drawEffect(effName(keyN), pr.x, FLOOR, { scale: 1.3, anchor: 'bottom', flip: pr.vx < 0 });
      else drawEffect(effName(keyN), pr.x, FLOOR - pr.y, { flip: (pr.vx || 1) < 0, scale: pr.scale });
    }
    for (const f of m.fx) {
      const keyN = f.e[Math.floor(f.t / 4) % f.e.length];
      const p = f.follow != null ? m.players[f.follow] : null;
      drawEffect(effName(keyN), p ? p.x + p.face * 34 : f.x, FLOOR - (p ? p.y + 80 : f.y), { scale: f.scale || 1, alpha: 0.9 });
    }
    sparks = sparks.filter(s => m.tick - s.t < 14);
    for (const s of sparks) {
      const age = m.tick - s.t;
      const seq = s.kind === 'block' ? [5, 6, 7] : s.kind === 'strong' ? [2, 3, 4] : [5, 6, 7, 8, 9];
      drawEffect(effName(seq[Math.min(seq.length - 1, Math.floor(age / 4))]), s.x, FLOOR - s.y, { scale: s.kind === 'strong' ? 0.9 : 1.6 });
    }
    ctx.restore();
    drawHud();
    if (banner && m.tick - banner.t < banner.life) {
      const age = m.tick - banner.t;
      const sc = Math.min(1, age / 8);
      ctx.save(); ctx.translate(W / 2, banner.y); ctx.scale(sc, sc);
      text(banner.text, 0, 0, { size: banner.size, color: banner.color });
      if (banner.sub) text(banner.sub, 0, banner.size * 0.9, { size: 14, color: '#fff' });
      ctx.restore();
    }
    if (paused || showMoves) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, H); }
  }
  function say(t, opts = {}) { banner = { text: t, t: match.tick, life: 90, y: 150, size: 40, color: '#ffde3b', ...opts }; }
  function handleEvents() {
    for (const e of match.events) {
      if (e.type === 'sfx') sfx(e.name);
      else if (e.type === 'spark') { sparks.push({ ...e, t: match.tick }); if (e.kind === 'strong') shake = 6; }
      else if (e.type === 'combo') comboShow[e.side] = { n: e.n, t: match.tick };
      else if (e.type === 'round') say(`ROUND ${e.n}`, { life: 70 });
      else if (e.type === 'fight') say('LUTEM!', { life: 50, color: '#ff5a3b' });
      else if (e.type === 'ko') { say('K.O.', { size: 64, color: '#ff3b3b', life: 120 }); shake = 10; }
      else if (e.type === 'timeup') say('TEMPO!', { life: 120 });
      else if (e.type === 'superFlash') say(e.name.toUpperCase(), { size: 22, color: '#8ef', life: 40, y: 110, super: true });
      else if (e.type === 'winPose') {
        const w = match.players[e.side];
        say(`${w.def.name.toUpperCase()} VENCEU`, { size: 26, life: 120 });
        play(`fala-${String(w.def.id).padStart(2, '0')}-b`);
      } else if (e.type === 'matchOver') setTimeout(() => match && matchOver(e.winner), 300);
    }
  }
  function loop() {
    cancelAnimationFrame(raf); last = performance.now(); acc = 0;
    const tick = now => {
      raf = requestAnimationFrame(tick);
      if (!visible || !match) return;
      const dt = Math.min(100, now - last); last = now;
      if (!paused && !showMoves && match.phase !== 'over') {
        acc += dt * speed;
        const inputs = readInputs();
        let n = 0;
        while (acc >= 1000 / TPS && n < 6) { step(match, inputs); handleEvents(); acc -= 1000 / TPS; n++; }
      }
      draw();
    };
    raf = requestAnimationFrame(tick);
  }

  // para testes
  window.__sc = {
    get match() { return match; }, keys, touchState, openSelect, choose, startFight, commandText,
    // avança a luta sem depender da tela estar visível (testes)
    advance(n = 1) { for (let i = 0; i < n && match; i++) { step(match, readInputs()); handleEvents(); } draw(); return match?.tick; },
  };

  return {
    show(v) {
      visible = v;
      if (!v) { keys.clear(); if (match && match.phase !== 'over') { paused = true; renderOverlay(); } music(''); }
      else if (match && !stage.hidden) { const d = mode === 'solo' ? match.players[1].def : match.players[0].def; music(`musica-${String((d.music - 1) % 5 + 1).padStart(2, '0')}`); }
      else if (!select.hidden) music('musica-03');
    },
  };
}
