// Street Chaves — menu, seleção de lutadores, desenho da luta, sons e controles
// (teclado com as teclas do jogo original, controle/joystick e botões na tela).
import { BASE, FIGHTERS, F, STAGE_ANIMS, SFX } from './street-chaves-data.js';
import { createMatch, step, W, FLOOR, TPS } from './street-chaves-engine.js?v=20261206-03';
import { reportWin } from './site-ranking.js?v=20261206-r1';
import { friendInviteList } from './friend-invite-ui.js?v=20261209-01';

const H = 320;
// Teclas. Um jogador por teclado (contra a CPU ou online): W A S D andam e as setas batem
// (← soco fraco, → chute fraco, ↑ soco forte, ↓ chute forte); Q e E são atalhos de soco e chute forte.
// 2 jogadores no mesmo teclado: J1 usa W A S D + F G R T e J2 usa as setas + K L I O (ou 1 2 4 5 do numérico).
const KEYS = [
  { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], lp: ['KeyF', 'KeyZ'], lk: ['KeyG', 'KeyX'], hp: ['KeyR', 'KeyC'], hk: ['KeyT', 'KeyV'] },
  { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], lp: ['KeyK', 'Numpad1'], lk: ['KeyL', 'Numpad2'], hp: ['KeyI', 'Numpad4'], hk: ['KeyO', 'Numpad5'] },
];
const ONE_KEYS = { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], lp: ['ArrowLeft'], lk: ['ArrowRight'], hp: ['ArrowUp', 'KeyQ'], hk: ['ArrowDown', 'KeyE'] };
// na tela de escolha, um jogador sozinho anda com W A S D ou setas e confirma com Enter, Espaço, Q ou E
const ONE_SELECT = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], lp: ['KeyQ', 'KeyE', 'Space'], hp: [] };
const GAME_KEYS = new Set([...KEYS.flatMap(k => Object.values(k).flat()), ...Object.values(ONE_KEYS).flat(), 'KeyM', 'Backspace', 'Digit1', 'Digit2', 'Digit5', 'Minus', 'Equal', 'NumpadAdd', 'NumpadSubtract', 'Space', 'Enter', 'Escape']);
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown', 'Home', 'End']);
// salas online: usam o mesmo formato de sala do co-op do site (nightmareRooms), com códigos que começam com SC
const ROOT = 'nightmareRooms';
const ROOM_RE = /^SC[23456789A-HJ-NP-Z]{10}$/;
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const ROOM_LIFETIME = 110 * 60 * 1000;
const FB_DB = 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';
const makeCode = () => 'SC' + Array.from(crypto.getRandomValues(new Uint8Array(10)), b => ALPHABET[b & 31]).join('');
const r1 = v => Math.round(v * 10) / 10;
function netFailure(error) {
  if (/permission.denied/i.test(`${error?.code || ''} ${error?.message || ''}`)) return 'O servidor recusou o acesso à sala. Confira se você entrou na sua conta e tente de novo.';
  return error?.message || 'Não foi possível concluir a ação.';
}
// entrada do convidado → campos aceitos pelas regras da sala (x, y, angle, fire, use, light)
// Os golpes vão como contadores (0–3 por botão, 2 bits cada) dentro de "angle", que fica negativo:
// cada apertada conta mesmo se duas chegarem no mesmo pacote, e o convidado não precisa esperar
// um "soltou" chegar no anfitrião para o próximo golpe valer. angle 0/1 = formato antigo (só segurando).
const BTNS = ['lp', 'lk', 'hp', 'hk'];
const ANG_SPAN = 2.9;
function encodeInput(inp, cnt) {
  let code = 0; BTNS.forEach((k, i) => { code |= ((cnt?.[k] || 0) & 3) << (i * 2); });
  return { x: (inp.right ? 1 : 0) - (inp.left ? 1 : 0), y: (inp.up ? 1 : 0) - (inp.down ? 1 : 0),
    angle: (inp.hk ? -3.9 : -6.9) + code / 256 * ANG_SPAN, fire: !!inp.lp, use: !!inp.lk, light: !!inp.hp };
}
function decodeInput(row) {
  if (!row || row.angle >= 4) return {};
  const out = { right: row.x > 0, left: row.x < 0, up: row.y > 0, down: row.y < 0, lp: !!row.fire, lk: !!row.use, hp: !!row.light, hk: row.angle >= 0.5 };
  if (row.angle < 0) {
    const neg = row.angle < -4, base = neg ? -6.9 : -3.9;
    const code = Math.round((row.angle - base) / ANG_SPAN * 256) & 255;
    out.hk = !neg; out.cnt = {}; BTNS.forEach((k, i) => { out.cnt[k] = (code >> (i * 2)) & 3; });
  }
  return out;
}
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

export function mountStreetChaves(root, { db = null, player = null, friends = null, invite = null } = {}) {
  let starting = false;
  // ---------- estrutura ----------
  const status = el('p', { class: 'sc-notice', role: 'status' });
  const menu = el('div', { class: 'sc-menu' });
  const select = el('div', { class: 'sc-select', hidden: '' });
  const stage = el('div', { class: 'sc-stage', hidden: '' });
  const online = el('div', { class: 'sc-online', hidden: '' });
  root.append(status, menu, online, select, stage);

  // música: pausar/continuar e volume (aparecem no menu e na barra da luta)
  const musicBtns = [], volInputs = [];
  function audioRow() {
    const b = el('button', { class: 'btn sc-music-btn', type: 'button', 'aria-pressed': 'true', text: 'Pausar música' });
    const v = el('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': 'Volume da música' });
    musicBtns.push(b); volInputs.push(v);
    b.addEventListener('click', () => { ensureAudio(); setMusic(!musicOn); });
    v.addEventListener('input', () => setMusicVol(Number(v.value) / 100));
    return el('div', { class: 'sc-audio' }, b, el('label', { class: 'sc-vol' }, el('span', { text: 'Volume da música' }), v));
  }
  const fullBtns = [];
  function fullButton(cls = 'btn') { const b = el('button', { class: cls, type: 'button', text: 'Tela cheia' }); fullBtns.push(b); b.addEventListener('click', () => setFull(!isFull)); return b; }
  const menuAudio = el('div', { class: 'sc-menu-tools' }, audioRow(), fullButton());
  const levelSel = el('select', { 'aria-label': 'Dificuldade da CPU' },
    el('option', { value: '1', text: 'Fácil' }), el('option', { value: '2', text: 'Normal', selected: '' }), el('option', { value: '3', text: 'Difícil' }));
  menu.append(
    el('div', { class: 'sc-menu-image', 'aria-hidden': 'true' }),
    el('div', { class: 'sc-menu-actions' },
      el('p', { class: 'sc-eyebrow', text: 'O Lutador da Vila · v1.5A' }),
      el('h3', { text: 'Street Chaves' }),
      el('p', { text: '15 lutadores da vila, golpes especiais e os cenários do jogo original. Lute sozinho contra a CPU ou chame um amigo para lutar online.' }),
      el('button', { class: 'btn primary', type: 'button', 'data-sc': 'solo', text: 'Jogar contra a CPU' }),
      el('button', { class: 'btn primary', type: 'button', 'data-sc': 'online', text: 'Online (amigo em outro computador)' }),
      el('label', { class: 'sc-level' }, 'Dificuldade da CPU ', levelSel),
      el('details', { class: 'sc-help' },
        el('summary', { text: 'Teclas' }),
        el('p', {}, el('b', { text: 'Contra a CPU e online: ' }), 'W A S D andam · ← soco fraco · → chute fraco · ↑ soco forte · ↓ chute forte · Q soco forte · E chute forte'),
        el('p', {}, el('b', { text: '2 jogadores no mesmo teclado — J1: ' }), 'W A S D andam · F soco fraco · G chute fraco · R soco forte · T chute forte (Z X C V também)'),
        el('p', {}, el('b', { text: '2 jogadores no mesmo teclado — J2: ' }), 'setas movem · K soco fraco · L chute fraco · I soco forte · O chute forte (ou 1 2 4 5 do teclado numérico, ou um controle)'),
        el('p', {}, el('b', { text: 'No celular: ' }), 'direcional à esquerda, socos e chutes à direita e os botões amarelos soltam os golpes especiais sozinhos (o ★ precisa da barra de especial cheia).'),
        el('p', { text: 'Esc pausa · M mostra os golpes · N pausa/continua a música · − / + mudam a velocidade · 1 e 2 começam (START) · no celular use os botões na tela.' })),
      menuAudio,
    ));

  // online
  const codeInput = el('input', { type: 'text', maxlength: '12', placeholder: 'SC…', 'aria-label': 'Código da sala', autocomplete: 'off', spellcheck: 'false' });
  const onCreate = el('button', { class: 'btn primary', type: 'button', text: 'Criar sala' });
  const onJoin = el('button', { class: 'btn', type: 'button', text: 'Entrar' });
  const onBack = el('button', { class: 'btn', type: 'button', text: 'Voltar' });
  // convite simples: escolhe o amigo e clica em Convidar; a sala é criada sozinha e o site avisa o amigo
  const inviteFriend = async uid => {
    if (!invite) throw new Error('Convites só funcionam dentro do site.');
    if (!net) { autoFull(); await createRoom(); }
    if (!net?.isHost) throw new Error('Só quem criou a sala pode convidar.');
    await invite(uid, net.code);
    notice('Convite enviado! Seu amigo recebe um aviso no site e entra com um clique.');
  };
  const inviteErr = e => notice(netFailure(e.detail));
  const sentInvites = new Map();
  const startFriends = friendInviteList({ friends, onInvite: inviteFriend, sent: sentInvites }); startFriends.el.addEventListener('fi-error', inviteErr);
  const roomFriends = friendInviteList({ friends, onInvite: inviteFriend, sent: sentInvites }); roomFriends.el.addEventListener('fi-error', inviteErr);
  const onStart = el('div', { class: 'sc-online-start' },
    el('p', { text: 'Escolha um amigo e clique em Convidar. Ele recebe um aviso no site e entra na luta com um clique.' }),
    startFriends.el,
    el('details', { class: 'sc-more' }, el('summary', { text: 'Entrar com código' }),
      el('div', { class: 'sc-online-join' }, codeInput, onJoin), onCreate));
  const roomCode = el('strong', { class: 'sc-room-code' });
  const roomInfo = el('p', { class: 'sc-room-info' });
  const copyBtn = el('button', { class: 'btn', type: 'button', text: 'Copiar código' });
  const linkBtn = el('button', { class: 'btn primary', type: 'button', text: 'Copiar link de convite' });
  const waBtn = el('a', { class: 'btn', target: '_blank', rel: 'noopener', text: 'Mandar no WhatsApp' });
  const shareBtn = el('button', { class: 'btn', type: 'button', text: 'Compartilhar…' });
  const friendSel = el('select', { 'aria-label': 'Amigo para convidar' });
  const friendBtn = el('button', { class: 'btn', type: 'button', text: 'Convidar' });
  const friendRow = el('div', { class: 'sc-invite-friend' }, friendSel, friendBtn);
  friendRow.hidden = true;
  const inviteBox = el('div', { class: 'sc-invite' }, el('small', { text: 'Convidar amigo' }), roomFriends.el,
    el('details', { class: 'sc-more' }, el('summary', { text: 'Outras formas (link, WhatsApp, código)' }), el('div', { class: 'sc-invite-links' }, linkBtn, waBtn, shareBtn, copyBtn)), friendRow);
  const leaveBtn = el('button', { class: 'btn', type: 'button', text: 'Sair da sala' });
  const onRoom = el('div', { class: 'sc-online-room', hidden: '' }, roomInfo, inviteBox, el('small', { class: 'sc-room-code-line' }, 'Código da sala: ', roomCode), leaveBtn);
  online.append(el('div', { class: 'sc-menu-image', 'aria-hidden': 'true' }),
    el('div', { class: 'sc-menu-actions' }, el('p', { class: 'sc-eyebrow', text: 'Online' }), el('h3', { text: 'Jogar com um amigo' }), onStart, onRoom, onBack));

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
  const quitBtn = el('button', { class: 'btn', type: 'button', text: 'Sair da luta' });
  bar.append(pauseBtn, movesBtn, soundBtn, audioRow(), fullButton(), quitBtn);
  const touch = el('div', { class: 'sc-touch' });
  stage.append(el('p', { class: 'sc-rotate', text: 'Dica: deite o celular para ver a luta maior.' }), screen, touch, bar);
  const ctx = canvas.getContext('2d');

  // ---------- estado ----------
  let visible = false, meta = null, metaLoading = null, mode = 'solo', level = 2;
  let match = null, raf = 0, last = 0, acc = 0, paused = false, showMoves = false, speed = 1;
  let picks = [null, null], cursor = [0, 1], ladder = [], ladderPos = 0, continues = 0;
  let selectActive = false;
  // net: sala online atual. isHost = quem criou a sala (roda a luta e manda o estado para o convidado)
  let net = null;
  const images = { fighters: {}, stages: {}, effects: null, anims: null, faces: null };
  const keys = new Set();
  // teclas apertadas desde o último passo da luta: um toque rápido entre dois quadros ainda conta
  const tapped = new Set();
  const isDown = c => keys.has(c) || tapped.has(c);
  const touchState = [{}, {}];
  // botões de especial no toque: tocam o comando do golpe sozinhos, um passo por tick (igual a CPU faz)
  const macros = [[], []];
  function macroFor(side, mv) {
    const p = match?.players?.[side]; if (!p) return [];
    const fwd = p.face > 0 ? 'right' : 'left', back = p.face > 0 ? 'left' : 'right';
    const map = { B: { down: true }, D: { [fwd]: true }, E: { [back]: true }, C: { up: true } };
    if (mv.c.endsWith('R')) { const k = mv.c[0] === 'P' ? 'lp' : 'lk'; return Array.from({ length: 12 }, (_, i) => ({ [k]: i % 2 === 0 })); }
    const btn = mv.c.endsWith('K') ? (mv.super ? 'hk' : 'lk') : (mv.super ? 'hp' : 'lp');
    const steps = [];
    let dirs = mv.c.slice(0, -1);
    if (dirs[0] === 'Y') { for (let i = 0; i < 46; i++) steps.push({ [back]: true }); dirs = dirs.slice(1); }
    // "para cima" no fim: o botão sai no mesmo tick, senão o lutador pula antes do golpe
    const upLast = dirs.endsWith('C');
    [...dirs].forEach((c, i) => { if (upLast && i === dirs.length - 1) return; steps.push({ ...map[c] }); steps.push({ ...map[c] }); });
    steps.push({ ...(dirs ? map[dirs[dirs.length - 1]] : {}), [btn]: true }, { [btn]: true }, {});
    return steps;
  }
  const withMacro = (s, inp) => (macros[s].length ? macros[s].shift() : inp);
  let banner = null, sparks = [], comboShow = [null, null], shake = 0;

  // ---------- áudio ----------
  let audio = null, master = null, musicGain = null, musicNode = null, musicName = '', soundOn = true;
  const buffers = new Map(), loadingBuf = new Map();
  function ensureAudio() {
    if (audio) { if (audio.state === 'suspended') audio.resume(); return audio; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    audio = new AC(); master = audio.createGain(); master.gain.value = soundOn ? 0.9 : 0; master.connect(audio.destination);
    musicGain = audio.createGain(); musicGain.gain.value = musicVol; musicGain.connect(master);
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
  // música: dá para pausar e continuar do mesmo ponto, e o volume é separado dos efeitos
  let musicOn = true, musicVol = 0.3, musicBuf = null, musicStart = 0, musicOffset = 0;
  async function music(name) {
    if (musicName === name) return;
    musicName = name; musicBuf = null; musicOffset = 0;
    stopMusicNode();
    if (!name || !ensureAudio()) return;
    const buf = await buffer(name);
    if (!buf || musicName !== name) return;
    musicBuf = buf;
    if (musicOn) startMusicNode();
  }
  function startMusicNode() {
    if (!musicBuf || musicNode || !audio) return;
    musicNode = audio.createBufferSource(); musicNode.buffer = musicBuf; musicNode.loop = true; musicNode.connect(musicGain);
    const at = musicOffset % musicBuf.duration;
    musicStart = audio.currentTime - at; musicNode.start(0, at);
  }
  function stopMusicNode() { if (musicNode) { try { musicNode.stop(); } catch {} musicNode = null; } }
  function setMusic(on) {
    musicOn = on;
    if (!on) { if (musicNode && musicBuf && audio) musicOffset = (audio.currentTime - musicStart) % musicBuf.duration; stopMusicNode(); }
    else startMusicNode();
    for (const b of musicBtns) { b.textContent = on ? 'Pausar música' : 'Continuar música'; b.setAttribute('aria-pressed', String(on)); }
    try { localStorage.setItem('sc-music', on ? '1' : '0'); } catch {}
  }
  function setMusicVol(v) {
    musicVol = Math.max(0, Math.min(1, v));
    if (musicGain) musicGain.gain.value = musicVol;
    for (const i of volInputs) i.value = String(Math.round(musicVol * 100));
    try { localStorage.setItem('sc-music-vol', String(musicVol)); } catch {}
  }
  try {
    const sv = localStorage.getItem('sc-music-vol'); setMusicVol(sv == null ? 0.3 : Number(sv) || 0);
    setMusic(localStorage.getItem('sc-music') !== '0');
  } catch { setMusicVol(0.3); }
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
    menu.hidden = part !== 'menu'; select.hidden = part !== 'select'; stage.hidden = part !== 'stage'; online.hidden = part !== 'online';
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
    picks = [null, null]; cursor = [0, mode === 'versus' ? 1 : 0]; starting = false;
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
    selTitle.textContent = mode === 'versus' ? `Selecione seu lutador — Jogador ${who}` : mode === 'online' ? 'Selecione seu lutador (online)' : 'Selecione seu lutador';
    selHint.textContent = mode === 'versus'
      ? 'Jogador 1: W A S D + F · Jogador 2: setas + K · ou toque no rosto.'
      : mode === 'online' ? (picks[0] == null ? 'W A S D ou setas para escolher, Enter para confirmar, ou toque no rosto.' : 'Aguardando seu amigo escolher…')
      : 'W A S D ou setas para escolher, Enter para confirmar, ou toque no rosto.';
    grid.querySelectorAll('.sc-pick').forEach((b, i) => {
      b.classList.toggle('c1', cursor[0] === i && picks[0] == null);
      b.classList.toggle('c2', mode === 'versus' && cursor[1] === i && picks[0] != null && picks[1] == null);
      b.classList.toggle('chosen1', picks[0] === i); b.classList.toggle('chosen2', picks[1] === i);
      b.setAttribute('aria-selected', String(picks[0] === i || picks[1] === i));
    });
    previews.forEach((pv, s) => {
      if (mode === 'online' && s === 1) {
        pv.replaceChildren();
        const ri = net?.remotePick;
        if (ri == null) { pv.append(el('small', { text: 'Seu amigo' }), el('span', { class: 'sc-cpu', text: '…' })); return; }
        const f = FIGHTERS[ri], big = el('span', { class: 'sc-face big' }); faceStyle(big, faceKey(f.id, 'c'));
        pv.append(el('small', { text: 'Seu amigo' }), big, el('strong', { text: f.name }), el('em', { text: 'Pronto!' }));
        return;
      }
      const i = picks[s] ?? (s === 0 || mode === 'versus' ? cursor[s] : null);
      pv.replaceChildren();
      if (i == null || (s === 1 && mode !== 'versus')) { pv.append(el('span', { class: 'sc-cpu', text: mode === 'versus' ? '' : 'CPU' })); return; }
      const f = FIGHTERS[i];
      const big = el('span', { class: 'sc-face big' }); faceStyle(big, faceKey(f.id, 'c'));
      pv.append(...[el('small', { text: mode === 'online' ? 'Você' : s === 0 ? 'Jogador 1' : 'Jogador 2' }), big, el('strong', { text: f.name }), picks[s] != null ? el('em', { text: 'Pronto!' }) : null].filter(Boolean));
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
    if (mode === 'online') { netPicked(); return; }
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
  async function startFight(a, b, opts = {}) {
    const defB = FIGHTERS.find(f => f.id === b), defA = FIGHTERS.find(f => f.id === a);
    const stageN = opts.stage || (mode === 'solo' ? defB.stage : 1 + Math.floor(Math.random() * 12));
    const session = net;
    notice('Carregando a luta…');
    try {
      await Promise.all([track(fighterImg(a), 'f' + a), track(fighterImg(b), 'f' + b), track(stageImg(stageN), 's' + stageN)]);
    } catch { notice('Não foi possível carregar os lutadores. Tente de novo.'); if (session) leaveRoom(); show('menu'); return; }
    if (session !== net) return;
    notice('');
    match = createMatch({ p1: a, p2: b, meta, stage: stageN, cpu: [false, mode === 'solo'], level, seed: (Math.random() * 2 ** 31) | 0 });
    if (net) { net.view = { prev: null, cur: null, at: 0, dt: 50 }; if (net.isHost) { net.mid = (net.mid || 0) + 1; net.remote = null; net.events = []; net.seq ||= 0; net.sentAt = 0; } else net.mid = opts.mid; }
    sparks = []; banner = null; comboShow = [null, null]; paused = false; showMoves = false; overlay.hidden = true;
    show('stage'); buildTouch(); pauseBtn.hidden = !!net;
    music(`musica-${String(((mode === 'solo' ? defB.music : defA.music) - 1) % 5 + 1).padStart(2, '0')}`);
    canvas.focus({ preventScroll: true });
    loop();
  }
  function quit() {
    if (net) leaveRoom();
    match = null; cancelAnimationFrame(raf); raf = 0; overlay.hidden = true; music(''); show('menu');
  }

  // ---------- tela cheia ----------
  // O jogo inteiro (menu, escolha e luta) ocupa a tela. Usa a tela cheia do navegador quando dá
  // e, onde ela não existe (iPhone), cobre a página do mesmo jeito.
  let isFull = false;
  function setFull(on) {
    isFull = !!on;
    root.classList.toggle('sc-full', isFull);
    document.documentElement.classList.toggle('sc-full-lock', isFull);
    for (const b of fullBtns) b.textContent = isFull ? 'Sair da tela cheia' : 'Tela cheia';
    if (isFull) {
      // tela cheia de verdade + deita a tela sozinho (Android); no iPhone fica a tela cheia da página
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      const req = root.requestFullscreen ? o => root.requestFullscreen(o) : root.webkitRequestFullscreen ? () => Promise.resolve(root.webkitRequestFullscreen()) : null;
      const lock = () => { try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch { } };
      if (!fsEl && req) { try { Promise.resolve(req({ navigationUI: 'hide' })).then(lock).catch(lock); } catch { lock(); } } else lock();
      setTimeout(() => window.scrollTo(0, 1), 50);
    } else if ((document.fullscreenElement || document.webkitFullscreenElement) === root) {
      try { screen.orientation?.unlock?.(); } catch { }
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
    }
    if (!stage.hidden) canvas.focus({ preventScroll: true });
  }
  // saiu da tela cheia do navegador (Esc ou botão do celular): volta ao normal também
  let fsSeen = false;
  const onFs = () => { const el = document.fullscreenElement || document.webkitFullscreenElement; if (el === root) fsSeen = true; else if (isFull && fsSeen) { fsSeen = false; setFull(false); } };
  document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
  // ao começar a jogar, entra em tela cheia (precisa ser no clique)
  const autoFull = () => { if (!isFull) setFull(true); };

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
        reportWin('street_chaves', { detail: `${wDef.name} venceu ${lDef.name} (CPU nível ${level})` });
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
    } else if (mode === 'online') {
      const mine = winner === (net?.isHost ? 0 : 1);
      if (mine) reportWin('street_chaves', { detail: `${wDef.name} venceu online`, matchKey: `${net?.code || ''}_${net?.mid || 0}` });
      box.append(faces, el('h3', { text: mine ? `Você venceu com ${wDef.name}!` : `Seu amigo venceu com ${wDef.name}!` }));
      if (net?.isHost) box.append(
        el('button', { class: 'btn primary', type: 'button', text: 'Revanche', onclick: () => startFight(match.players[0].def.id, match.players[1].def.id) }),
        el('button', { class: 'btn', type: 'button', text: 'Trocar lutadores', onclick: () => { match = null; net.gen++; net.remotePick = null; openSelect('online'); } }),
        el('button', { class: 'btn', type: 'button', text: 'Sair da sala', onclick: quit }));
      else box.append(el('p', { text: 'Aguardando quem criou a sala escolher revanche ou trocar de lutadores…' }),
        el('button', { class: 'btn', type: 'button', text: 'Sair da sala', onclick: quit }));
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
      box.append(cols, el('p', { class: 'muted', text: `★ = especial máximo: só sai com a barra de especial cheia. Comandos para quem está olhando para a direita.${mode === 'versus' ? '' : ' Direções: W cima, S baixo, A esquerda, D direita.'}${mode === 'online' ? ' A luta online não para enquanto esta lista está aberta.' : ''}` }),
        el('button', { class: 'btn primary', type: 'button', text: 'Voltar à luta', onclick: () => { showMoves = false; paused = false; renderOverlay(); } }));
    } else {
      box.append(el('h3', { text: 'Pausa' }),
        el('button', { class: 'btn primary', type: 'button', text: 'Continuar', onclick: () => { paused = false; renderOverlay(); } }),
        el('button', { class: 'btn', type: 'button', text: 'Ver golpes', onclick: () => { showMoves = true; renderOverlay(); } }),
        el('button', { class: 'btn', type: 'button', text: 'Sair da luta', onclick: quit }));
    }
    overlay.replaceChildren(box); overlay.hidden = false;
  }
  pauseBtn.addEventListener('click', () => { if (!match || match.phase === 'over') return; if (net) { notice('A luta online não pode ser pausada.'); return; } paused = !paused; showMoves = false; renderOverlay(); });
  movesBtn.addEventListener('click', () => { if (!match || match.phase === 'over') return; showMoves = !showMoves; paused = showMoves; renderOverlay(); });
  soundBtn.addEventListener('click', () => { ensureAudio(); setSound(!soundOn); });
  quitBtn.addEventListener('click', quit);
  selBack.addEventListener('click', () => { if (net) leaveRoom(); music(''); show('menu'); });
  menu.querySelector('[data-sc="solo"]').addEventListener('click', () => { autoFull(); openSelect('solo'); });
  menu.querySelector('[data-sc="versus"]')?.addEventListener('click', () => { autoFull(); openSelect('versus'); });
  menu.querySelector('[data-sc="online"]').addEventListener('click', () => { notice(''); roomPanel(); show('online'); });
  onBack.addEventListener('click', () => { if (net) leaveRoom(); show('menu'); });
  leaveBtn.addEventListener('click', () => { leaveRoom(); show('online'); });
  onCreate.addEventListener('click', () => (autoFull(), createRoom()).catch(e => { notice(netFailure(e)); roomPanel(); }));
  onJoin.addEventListener('click', () => (autoFull(), joinRoom)(codeInput.value).catch(e => { notice(netFailure(e)); roomPanel(); }));
  codeInput.addEventListener('keydown', e => { if (e.key === 'Enter') onJoin.click(); });
  copyBtn.addEventListener('click', () => {
    if (!net) return;
    navigator.clipboard?.writeText(net.code).then(() => notice('Código copiado! Mande para seu amigo.'), () => notice('Copie o código: ' + net.code));
  });
  // convite: link que abre o jogo já entrando na sala
  const inviteUrl = code => `${location.origin}/?sc=${encodeURIComponent(code)}#games/street-chaves`;
  const inviteText = code => `Bora lutar no Street Chaves! Entra na minha sala: ${inviteUrl(code)}`;
  linkBtn.addEventListener('click', () => {
    if (!net) return;
    const url = inviteUrl(net.code);
    navigator.clipboard?.writeText(url).then(() => notice('Link copiado! Mande para seu amigo: quem abrir entra direto na sala.'), () => notice('Copie o link: ' + url));
  });
  shareBtn.hidden = !navigator.share;
  shareBtn.addEventListener('click', () => { if (net) navigator.share?.({ title: 'Street Chaves', text: inviteText(net.code), url: inviteUrl(net.code) }).catch(() => {}); });
  friendBtn.addEventListener('click', async () => {
    if (!net || !invite) return;
    const uid = friendSel.value; if (!uid) { notice('Escolha um amigo.'); return; }
    const name = friendSel.selectedOptions[0]?.textContent || 'seu amigo';
    friendBtn.disabled = true;
    try { await invite(uid, net.code); notice(`Convite enviado para ${name}! Ele recebe nas notificações do site.`); }
    catch (e) { notice(/permission/i.test(`${e?.code || ''} ${e?.message || ''}`) ? 'O convite pelas notificações ainda não foi liberado no servidor. Mande o link de convite enquanto isso.' : (e?.message || 'Não foi possível convidar.')); }
    finally { friendBtn.disabled = false; }
  });
  function fillFriends() {
    const list = (friends?.() || []).filter(f => f?.uid).sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
    const keep = friendSel.value;
    friendSel.replaceChildren(el('option', { value: '', text: list.length ? 'Escolha um amigo do site…' : 'Você ainda não tem amigos no site' }),
      ...list.map(f => el('option', { value: f.uid, text: f.name || 'Amigo' })));
    if (list.some(f => f.uid === keep)) friendSel.value = keep;
    friendRow.hidden = true;
    roomFriends.render();
  }

  // ---------- controles na tela ----------
  function buildTouch() {
    touch.replaceChildren();
    const players = mode === 'versus' ? [0, 1] : [0];  // online: os botões são sempre do jogador deste aparelho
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
      // direcional tipo analógico: a direção sai do ângulo do dedo. Andar para o lado aceita o dedo bem
      // inclinado (até ~35°) sem virar pulo; o centro acompanha o dedo, então voltar é rápido.
      const knob = pad.querySelector('i');
      let org = null;
      const setDir = (e) => {
        const r = pad.getBoundingClientRect(), w = r.width || 100;
        const cx = r.left + w / 2, cy = r.top + r.height / 2;
        if (!org) org = { x: cx, y: cy };
        let dx = e.clientX - org.x, dy = e.clientY - org.y, d = Math.hypot(dx, dy);
        const R = w * 0.3, dead = w * 0.12;
        if (d > R) { org.x += dx * (d - R) / d; org.y += dy * (d - R) / d; dx = e.clientX - org.x; dy = e.clientY - org.y; d = R; }
        const st = touchState[s];
        if (d < dead) Object.assign(st, { left: false, right: false, up: false, down: false });
        else {
          const ang = Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI; // 0 = deitado, 90 = em pé
          st.left = dx < 0 && ang < 62; st.right = dx > 0 && ang < 62;
          st.up = dy < 0 && ang > 36; st.down = dy > 0 && ang > 30;
        }
        let kx = e.clientX - cx, ky = e.clientY - cy; const kd = Math.hypot(kx, ky); if (kd > R) { kx *= R / kd; ky *= R / kd; }
        knob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
        pad.dataset.dir = (st.up ? 'u' : '') + (st.down ? 'd' : '') + (st.left ? 'l' : '') + (st.right ? 'r' : '');
      };
      const clear = () => { org = null; knob.style.transform = ''; Object.assign(touchState[s], { left: false, right: false, up: false, down: false }); pad.dataset.dir = ''; };
      pad.addEventListener('pointerdown', e => { e.preventDefault(); ensureAudio(); try { pad.setPointerCapture(e.pointerId); } catch {} org = null; setDir(e); });
      pad.addEventListener('pointermove', e => { if (pad.hasPointerCapture?.(e.pointerId)) setDir(e); });
      pad.addEventListener('pointerup', clear); pad.addEventListener('pointercancel', clear); pad.addEventListener('lostpointercapture', clear);
      // especiais do lutador deste lado
      const who = mode === 'online' && net && !net.isHost ? 1 : s;
      const def = match?.players?.[who]?.def;
      const sp = el('div', { class: 'sc-sp' });
      if (def) {
        const list = def.moves.filter(mv => !mv.air && !mv.super).slice(0, 3), sup = def.moves.find(mv => mv.super && !mv.air);
        for (const mv of sup ? [...list, sup] : list) {
          const b = el('button', { type: 'button', class: 'sc-spbtn' + (mv.super ? ' super' : ''), title: `${mv.n}: ${commandText(mv.c)}`, 'aria-label': `Especial ${mv.n}` }, el('span', { text: (mv.super ? '★ ' : '') + mv.n }));
          b.addEventListener('pointerdown', e => { e.preventDefault(); ensureAudio(); macros[s] = macroFor(who, mv); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 180); });
          b.addEventListener('contextmenu', e => e.preventDefault());
          sp.append(b);
        }
      }
      touch.append(el('div', { class: `sc-touch-side p${s + 1}` }, players.length > 1 ? el('span', { class: 'sc-touch-tag', text: `J${s + 1}` }) : null, pad, el('div', { class: 'sc-touch-right' }, sp, btns)));
    }
  }

  // ---------- teclado e controle ----------
  function readPad(inp, gp) {
    if (!gp) return inp;
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, b = i => !!gp.buttons[i]?.pressed;
    inp.left ||= ax < -0.45 || b(14); inp.right ||= ax > 0.45 || b(15); inp.up ||= ay < -0.5 || b(12); inp.down ||= ay > 0.5 || b(13);
    inp.lp ||= b(2); inp.lk ||= b(0); inp.hp ||= b(3); inp.hk ||= b(1);
    return inp;
  }
  // um jogador neste aparelho (contra a CPU ou online): W A S D + setas/Q/E, botões na tela e o 1º controle
  function readLocal() {
    const inp = {};
    for (const [k, codes] of Object.entries(ONE_KEYS)) inp[k] = codes.some(isDown) || !!touchState[0][k];
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    return withMacro(0, readPad(inp, pads[0]));
  }
  function remoteInput() {
    const r = net?.remote; if (!r || performance.now() - r.at > 1500) return {};
    const inp = { ...r.held }, t = match.tick;
    // cada golpe vira um toque de 2 ticks seguido de 1 tick solto (para o próximo também contar)
    for (const k of BTNS) {
      let p = r.pulse[k];
      if (p && t > p.end) p = r.pulse[k] = null;
      if (!p && r.queue[k] > 0) { r.queue[k]--; p = r.pulse[k] = { end: t + 2 }; net.hitsIn = (net.hitsIn || 0) + 1; }
      inp[k] = !!p && t < p.end;
    }
    return inp;
  }
  function readInputs() {
    if (mode === 'solo') return [readLocal(), {}];   // a CPU nunca recebe teclado nem toque
    if (mode === 'online') return [readLocal(), remoteInput()];
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    return [0, 1].map(s => {
      const inp = {};
      for (const [k, codes] of Object.entries(KEYS[s])) inp[k] = codes.some(isDown) || !!touchState[s][k];
      // controle: com dois controles, um para cada; com um só, ele fica com o J2 (no original o J2 usava joystick)
      return withMacro(s, readPad(inp, pads[pads.length > 1 ? s : 1 - s] ?? (s === 1 ? pads[0] : null)));
    });
  }
  function onKey(e) {
    if (!visible) return;
    const tag = (e.target?.tagName || '').toLowerCase();
    const typing = (tag === 'input' && e.target.type !== 'range') || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;
    if (typing) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const down = e.type === 'keydown';
    // com o jogo aberto, setas, espaço e Page Up/Down nunca rolam a página do site
    if (SCROLL_KEYS.has(e.code) && !(tag === 'button' && e.code === 'Space')) e.preventDefault();
    if (down && e.code === 'KeyN' && !e.repeat) { e.preventDefault(); ensureAudio(); setMusic(!musicOn); return; }
    if (selectActive && down) {
      for (const s of [0, 1]) {
        if (s === 1 && mode !== 'versus') continue;
        const k = mode === 'versus' ? KEYS[s] : ONE_SELECT;
        const active = picks[0] == null ? 0 : (mode === 'versus' ? 1 : -1);
        if (active !== s) continue;
        for (const d of ['left', 'right', 'up', 'down']) if (k[d].includes(e.code)) { e.preventDefault(); moveCursor(s, d); return; }
        if (k.lp.includes(e.code) || k.hp.includes(e.code) || (e.code === 'Enter') || e.code === `Digit${s + 1}`) { e.preventDefault(); choose(s, cursor[s]); return; }
      }
      if (e.code === 'Escape') { e.preventDefault(); if (net) leaveRoom(); music(''); show('menu'); }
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
        if (net && (e.code === 'Escape' || e.code === 'Backspace')) { if (showMoves) { showMoves = false; renderOverlay(); } }
        else if (e.code === 'Escape' || e.code === 'Backspace') { if (match.phase !== 'over') { paused = !paused; showMoves = false; renderOverlay(); } }
        if (e.code === 'KeyM') { if (match.phase !== 'over') { showMoves = !showMoves; paused = showMoves && !net; renderOverlay(); } }
        if (net) { keys.add(e.code); tapped.add(e.code); return; }
        if (e.code === 'Minus' || e.code === 'NumpadSubtract') speed = Math.max(0.5, +(speed - 0.25).toFixed(2));
        if (e.code === 'Equal' || e.code === 'NumpadAdd') speed = Math.min(2, +(speed + 0.25).toFixed(2));
        if ((e.code === 'Digit2' || e.code === 'Digit1') && mode === 'solo' && e.code === 'Digit2' && match.phase !== 'over') {
          // START no P2 durante o modo solo: um amigo entra na luta (como no fliperama)
          mode = 'versus'; match.cpu[1] = false; buildTouch(); notice('Jogador 2 entrou na luta!');
        }
      }
      keys.add(e.code); tapped.add(e.code);
    } else keys.delete(e.code);
  }
  window.addEventListener('keydown', onKey, { passive: false });
  window.addEventListener('keyup', onKey, { passive: false });
  window.addEventListener('blur', () => { keys.clear(); tapped.clear(); for (const t of touchState) for (const k in t) t[k] = false; });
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
      const tag = net ? (p.side === (net.isHost ? 0 : 1) ? 'VOCÊ' : 'AMIGO') : p.side === 0 ? 'J1' : (m.cpu[1] ? 'CPU' : 'J2');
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
  function handleEvents(list = match.events) {
    if (net?.isHost) for (const e of list) { net.events.push({ ...e, q: ++net.seq }); if (net.events.length > 60) net.events.shift(); }
    for (const e of list) {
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
      if (net && !net.isHost) { guestFrame(now); draw(); return; }
      if (net) {
        if (match.phase !== 'over') {
          acc += dt;
          // lê as teclas a cada tick (não só por quadro): os golpes do convidado saem no ritmo certo
          // mesmo se o aparelho do anfitrião estiver lento
          let n = 0;
          while (acc >= 1000 / TPS && n < 6) { step(match, readInputs()); handleEvents(); acc -= 1000 / TPS; n++; }
          if (n) tapped.clear();
        }
        hostSend(now);
        draw(); return;
      }
      if (!paused && !showMoves && match.phase !== 'over') {
        acc += dt * speed;
        let n = 0;
        while (acc >= 1000 / TPS && n < 6) { step(match, readInputs()); handleEvents(); acc -= 1000 / TPS; n++; }
        if (n) tapped.clear();
      }
      draw();
    };
    raf = requestAnimationFrame(tick);
  }

  // ---------- online ----------
  let fb = null;
  async function firebase() { fb ||= await import(FB_DB); return fb; }
  function roomPanel() {
    onStart.hidden = !!net; onRoom.hidden = !net;
    if (!net) { startFriends.render(); return; }
    roomCode.textContent = net.code;
    const friend = net.seats?.p1?.name;
    roomInfo.textContent = net.isHost ? (friend ? `${friend} entrou! Abrindo a escolha de lutadores…` : 'Sala pronta! Convide um amigo abaixo — quando ele aceitar, a escolha de lutadores abre sozinha.') : 'Conectado. Aguardando quem criou a sala…';
    inviteBox.hidden = !net.isHost;
    if (net.isHost) { waBtn.href = `https://wa.me/?text=${encodeURIComponent(inviteText(net.code))}`; fillFriends(); }
  }
  function attachRoom(code, entry, isHost) {
    const { ref, onValue, onDisconnect, set } = fb;
    const path = `${ROOT}/${code}`;
    const session = { code, path, uid: entry.id, isHost, listeners: [], disconnects: [], seats: {}, meta: null, gen: 1, remotePick: null, remote: null, events: [], seq: 0, sentAt: 0, sending: false, lastSel: '', mid: 0, view: null, lastQ: 0, out: { last: '', at: 0, sending: false, latch: {} } };
    net = session; mode = 'online';
    const listen = (child, fn) => session.listeners.push(onValue(ref(db, `${path}/${child}`), v => { if (net === session) fn(v.val()); }, err => { if (net === session) { leaveRoom(true); notice(netFailure(err)); show('online'); } }));
    for (const target of isHost ? [ref(db, path)] : [ref(db, `${path}/inputs/${entry.id}`), ref(db, `${path}/seats/p1`)]) {
      const task = onDisconnect(target); session.disconnects.push(task); task.remove().catch(() => {});
    }
    listen('meta', m => {
      if (!m) { leaveRoom(true); notice('Quem criou a sala saiu. A sala foi encerrada.'); show('online'); return; }
      session.meta = m;
    });
    listen('seats', seats => {
      session.seats = seats || {};
      if (!isHost && session.seats.p1?.id !== session.uid) { leaveRoom(true); notice('Você saiu da sala.'); show('online'); return; }
      if (isHost) {
        const guest = session.seats.p1;
        if (guest && session.meta?.phase === 'lobby' && !session.opening) {
          session.opening = true;
          set(ref(db, `${path}/meta/phase`), 'running').then(() => { if (net === session) { session.gen++; session.remotePick = null; openSelect('online'); } })
            .catch(e => notice(netFailure(e)));
        } else if (!guest && session.meta?.phase === 'running') {
          session.opening = false; session.remotePick = null;
          match = null; cancelAnimationFrame(raf); raf = 0; overlay.hidden = true; music('');
          set(ref(db, `${path}/meta/phase`), 'lobby').catch(() => {});
          notice('Seu amigo saiu da sala. Mande o código de novo para jogar.'); show('online');
        }
      }
      roomPanel();
    });
    if (isHost) listen('inputs', rows => {
      const row = rows?.[session.seats.p1?.id];
      if (!row) { session.remote = null; return; }
      if (row.angle >= 4) {           // escolha de lutador: angle = 5 + paridade da rodada de escolha, x = (índice + 1) / 16
        if (Math.round(row.angle - 5) === session.gen % 2 && row.x > 0) {
          const i = Math.round(row.x * 16) - 1;
          if (i >= 0 && i < FIGHTERS.length && session.remotePick !== i) { session.remotePick = i; fighterImg(FIGHTERS[i].id); if (!select.hidden) renderSelect(); netPicked(); }
        }
        return;
      }
      const held = decodeInput(row), old = session.remote, prev = old?.held || {};
      const queue = old?.queue || { lp: 0, lk: 0, hp: 0, hk: 0 }, pulse = old?.pulse || {};
      for (const k of BTNS) {
        if (held.cnt && prev.cnt) queue[k] += (held.cnt[k] - prev.cnt[k]) & 3;   // golpes novos desde o último pacote
        else if (held[k] && !prev[k]) queue[k]++;                                 // primeiro pacote ou formato antigo
        queue[k] = Math.min(queue[k], 5);
      }
      session.remote = { held, queue, pulse, at: performance.now() };
    });
    if (isHost) session.timer = setInterval(() => hostSend(performance.now()), 200);
    else {
      listen('snapshot', v => {
        if (typeof v !== 'string') return;
        let d; try { d = JSON.parse(v); } catch { return; }
        if (d?.g === 'sc') guestSnapshot(d);
      });
      session.timer = setInterval(() => guestSend(), 25);
    }
    roomPanel(); show('online');
  }
  async function createRoom() {
    const entry = player?.(); if (!entry) throw new Error('Entre na sua conta do Gremory para jogar online.');
    if (!db) throw new Error('O modo online só funciona dentro do site.');
    await firebase(); await loadMeta();
    const { ref, get, set } = fb;
    const code = makeCode();
    const offset = Number((await get(ref(db, '.info/serverTimeOffset')).catch(() => null))?.val() || 0);
    await set(ref(db, `${ROOT}/${code}`), { meta: { host: entry.id, phase: 'lobby', expiresAt: Date.now() + offset + ROOM_LIFETIME }, seats: { p0: entry } });
    notice('');
    attachRoom(code, entry, true);
  }
  async function joinRoom(raw) {
    const entry = player?.(); if (!entry) throw new Error('Entre na sua conta do Gremory para jogar online.');
    if (!db) throw new Error('O modo online só funciona dentro do site.');
    const code = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!ROOM_RE.test(code)) throw new Error('Digite o código da sala do Street Chaves (começa com SC e tem 12 letras e números).');
    await firebase(); await loadMeta();
    const { ref, get, runTransaction } = fb;
    const room = (await get(ref(db, `${ROOT}/${code}`))).val();
    if (!room?.meta) throw new Error('Essa sala não existe ou já foi encerrada.');
    if (room.meta.host === entry.id) throw new Error('Esta sala é sua. Abra em outro computador com outra conta.');
    if (room.seats?.p1?.id !== entry.id) {
      if (room.meta.phase !== 'lobby' || room.seats?.p1) throw new Error('A sala já tem dois jogadores.');
      const claim = await runTransaction(ref(db, `${ROOT}/${code}/seats/p1`), v => v ? undefined : entry, { applyLocally: false });
      if (!claim?.committed) throw new Error('A sala já tem dois jogadores.');
    }
    notice('Você entrou na sala!');
    attachRoom(code, entry, false);
  }
  function leaveRoom(silent) {
    startFriends.reset(); roomFriends.reset();
    const session = net; if (!session) return;
    net = null; mode = 'solo'; starting = false;
    clearInterval(session.timer);
    session.listeners.forEach(off => off());
    if (match) { match = null; cancelAnimationFrame(raf); raf = 0; overlay.hidden = true; }
    music('');
    if (fb && !silent) {
      const { ref, remove } = fb;
      const done = session.isHost ? remove(ref(db, session.path)) : Promise.all([remove(ref(db, `${session.path}/inputs/${session.uid}`)), remove(ref(db, `${session.path}/seats/p1`))]);
      done.catch(() => {}).finally(() => session.disconnects.forEach(t => t.cancel().catch(() => {})));
      notice('Você saiu da sala.');
    } else session.disconnects.forEach(t => t.cancel().catch(() => {}));
    roomPanel();
  }
  // escolheu lutador no modo online
  function netPicked() {
    if (!net) return;
    if (!net.isHost) { guestSend(true); renderSelect(); return; }
    renderSelect(); hostSend(performance.now(), true);
    if (picks[0] != null && net.remotePick != null && !starting && !select.hidden) {
      starting = true;
      setTimeout(() => { if (net && !select.hidden) startFight(FIGHTERS[picks[0]].id, FIGHTERS[net.remotePick].id); }, 700);
    }
  }
  function hostSnapshot() {
    if (!match || select.hidden === false) return { g: 'sc', k: 'sel', gen: net.gen, pk: picks[0] };
    const m = match;
    return {
      g: 'sc', k: 'fight', gen: net.gen, mid: net.mid, ids: m.players.map(p => p.def.id), st: m.stage, t: m.tick, tm: m.time, ph: m.phase, rd: m.round, fz: m.freeze, w: m.winner,
      P: m.players.map(p => [r1(p.x), r1(p.y), p.face, p.frame, r1(p.hp), Math.round(p.power), p.wins, p.inv, p.flash, p.state]),
      J: m.projectiles.map(o => [r1(o.x), r1(o.y), o.vx < 0 ? -1 : o.vx > 0 ? 1 : 0, o.e, o.t, o.pillar ? 1 : 0, o.scale || 1]),
      X: m.fx.map(f => [r1(f.x), r1(f.y), f.e, f.t, f.follow ?? -1, f.scale || 1]),
      E: net.events.slice(-40),
    };
  }
  function hostSend(now, force) {
    const session = net;
    if (!session?.isHost || (session.inflight || 0) >= 3 || session.meta?.phase !== 'running' || !session.seats.p1) return;
    const fight = match && select.hidden;
    if (!force && now - session.sentAt < (fight ? 50 : 400)) return;
    const data = JSON.stringify(hostSnapshot());
    if (!fight && data === session.lastSel && now - session.sentAt < 1500) return;
    if (data.length > 27000) return;
    session.inflight = (session.inflight || 0) + 1; session.sentAt = now; if (!fight) session.lastSel = data;
    fb.set(fb.ref(db, `${session.path}/snapshot`), data).catch(e => { if (net === session) notice(netFailure(e)); }).finally(() => { session.inflight--; });
  }
  // convidado: manda as teclas (com trava para toques rápidos não se perderem) ou a escolha de lutador
  function guestSend(force) {
    const session = net; const out = session?.out;
    if (!session || session.isHost || session.meta?.phase !== 'running') return;
    let row;
    if (!select.hidden || !match) row = { x: picks[0] != null ? (picks[0] + 1) / 16 : 0, y: 0, angle: 5 + (session.gen % 2), fire: false, use: false, light: false };
    else {
      const inp = readLocal(); tapped.clear();
      out.cnt ||= { lp: 0, lk: 0, hp: 0, hk: 0 }; out.prev ||= {};
      for (const k of BTNS) { if (inp[k] && !out.prev[k]) out.cnt[k] = (out.cnt[k] + 1) & 3; out.prev[k] = !!inp[k]; }
      row = encodeInput(inp, out.cnt);
    }
    const key = JSON.stringify(row), now = performance.now();
    if (!force && key === out.last && now - out.at < 450) return;
    // não espera a resposta do servidor: o Firebase entrega na ordem (limite de 4 pendentes)
    if ((out.inflight || 0) >= 4) return;
    out.inflight = (out.inflight || 0) + 1; out.last = key; out.at = now;
    fb.set(fb.ref(db, `${session.path}/inputs/${session.uid}`), { ...row, at: fb.serverTimestamp() })
      .catch(e => { if (net === session) notice(netFailure(e)); })
      .finally(() => { out.inflight--; });
  }
  function guestSnapshot(d) {
    const session = net;
    if (d.k === 'sel') {
      session.remotePick = d.pk ?? null;
      if (d.gen !== session.gen || (select.hidden && !starting)) {
        session.gen = d.gen; match = null; cancelAnimationFrame(raf); raf = 0; overlay.hidden = true;
        openSelect('online');
      } else renderSelect();
      return;
    }
    if (d.k !== 'fight') return;
    session.gen = d.gen; session.lastSnap = d;
    if (session.mid !== d.mid) {
      if (session.loadingMid === d.mid) return;
      session.loadingMid = d.mid; starting = true;
      startFight(d.ids[0], d.ids[1], { stage: d.st, mid: d.mid }).then(() => { if (net === session) { session.loadingMid = 0; if (session.lastSnap) applySnapshot(session.lastSnap); } });
      return;
    }
    applySnapshot(d);
  }
  function applySnapshot(d) {
    const m = match, session = net; if (!m || !session || d.mid !== session.mid) return;
    Object.assign(m, { tick: d.t, time: d.tm, phase: d.ph, round: d.rd, freeze: d.fz, winner: d.w });
    const v = session.view, now = performance.now();
    v.prev = v.cur ? v.cur.map(p => [...p]) : null;
    v.dt = v.cur ? Math.max(30, Math.min(150, now - v.at)) : 50; v.at = now;
    v.cur = d.P.map(p => [p[0], p[1]]);
    d.P.forEach((q, i) => Object.assign(m.players[i], { face: q[2], frame: q[3], hp: q[4], power: q[5], wins: q[6], inv: q[7], flash: q[8], state: q[9] }));
    m.projectiles = d.J.map(o => ({ x: o[0], y: o[1], vx: o[2], e: o[3], t: o[4], pillar: !!o[5], scale: o[6] }));
    m.fx = d.X.map(f => ({ x: f[0], y: f[1], e: f[2], t: f[3], follow: f[4] < 0 ? null : f[4], scale: f[5] }));
    const fresh = (d.E || []).filter(e => e.q > session.lastQ);
    if (fresh.length) { session.lastQ = fresh[fresh.length - 1].q; handleEvents(fresh); }
    if (!v.prev) guestFrame(now);
  }
  // convidado: desliza os lutadores entre um estado recebido e o próximo
  function guestFrame(now) {
    const v = net?.view; if (!v?.cur || !match) return;
    const a = Math.min(1, (now - v.at) / v.dt);
    match.players.forEach((p, i) => {
      const c = v.cur[i], o = v.prev?.[i];
      if (!o || Math.abs(c[0] - o[0]) > 90) { p.x = c[0]; p.y = c[1]; return; }
      p.x = o[0] + (c[0] - o[0]) * a; p.y = o[1] + (c[1] - o[1]) * a;
    });
  }

  // para testes
  window.__sc = {
    get match() { return match; }, get net() { return net; }, keys, touchState, openSelect, choose, startFight, commandText, createRoom, joinRoom, leaveRoom,
    // avança a luta sem depender da tela estar visível (testes)
    advance(n = 1) { for (let i = 0; i < n && match; i++) { step(match, readInputs()); tapped.clear(); handleEvents(); } draw(); return match?.tick; },
  };

  return {
    show(v) {
      visible = v;
      if (!v && isFull) setFull(false);
      if (!v) { keys.clear(); if (net) { leaveRoom(); show('online'); } if (match && match.phase !== 'over') { paused = true; renderOverlay(); } music(''); }
      else if (match && !stage.hidden) { const d = mode === 'solo' ? match.players[1].def : match.players[0].def; music(`musica-${String((d.music - 1) % 5 + 1).padStart(2, '0')}`); }
      else if (!select.hidden) music('musica-03');
    },
    // abriu um link ou notificação de convite: entra direto na sala
    join(code) {
      if (net?.code === code) { show('online'); return; }
      if (net) leaveRoom(true);
      match = null; cancelAnimationFrame(raf); raf = 0; overlay.hidden = true;
      notice('Entrando na sala do convite…'); show('online'); roomPanel();
      joinRoom(code).catch(e => { notice(netFailure(e)); roomPanel(); });
    },
    // convite vindo da aba Amigos: abre o online, cria a sala e convida
    async invite(uid) {
      if (net && !net.isHost) leaveRoom(true);
      if (!net) { match = null; cancelAnimationFrame(raf); raf = 0; overlay.hidden = true; }
      notice(''); show('online'); roomPanel();
      sentInvites.set(uid, 'busy'); roomPanel();
      try { await inviteFriend(uid); sentInvites.set(uid, 'ok'); } catch (e) { sentInvites.delete(uid); notice(netFailure(e)); throw e; } finally { roomPanel(); }
    },
  };
}
