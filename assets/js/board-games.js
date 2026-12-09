// Jogos de tabuleiro dos Minigames: Xadrez, Damas, Lig 4 e Reversi.
// Modos: contra o computador, 2 jogadores no mesmo aparelho e online com amigo.
// Online usa as salas raceRooms/{código} (regras já publicadas) com kind:'board':
// o anfitrião grava os lances em mv/{n}; o convidado manda o lance dele em state/{uid} e o anfitrião confere e grava.
import { ENGINES, bestMove, replay } from './board-engines.js?v=20261207-01';
import { friendInviteList } from './friend-invite-ui.js?v=20261209-01';

const FB_DB = 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const PROMO_NAMES = { q: 'Dama', r: 'Torre', b: 'Bispo', n: 'Cavalo' };
const LEVELS = ['Fácil', 'Médio', 'Difícil'];
const ABOUT = {
  xadrez: 'Xeque-mate no rei adversário. Vale roque, en passant e promoção.',
  damas: 'Regra brasileira: captura obrigatória (a que pega mais peças), peão captura para trás e a dama anda várias casas.',
  lig4: 'Solte as fichas nas colunas e faça 4 em linha — na horizontal, vertical ou diagonal.',
  reversi: 'Cerque as peças do adversário para virá-las. Ganha quem tiver mais peças no fim.',
};

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids) if (k != null) e.append(k);
  return e;
}
const sq = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));

export function mountBoardGame(root, { game, db = null, player = null, friends = null, invite = null }) {
  const E = ENGINES[game]; if (!E) throw new Error('Jogo desconhecido: ' + game);
  root.classList.add('bg-root', `bg-${game}`);
  root.replaceChildren();

  // ---------- estado ----------
  let mode = null;          // 'cpu' | 'local' | 'online'
  let level = Number(localStorage.getItem('bg-level') || 1);
  let humanSide = 0;        // contra o computador: lado do jogador
  let keys = [], s = E.init(), moves = E.legal(s), st = E.status(s, moves);
  let sel = -1, promo = null, thinking = false, aiTimer = 0, over = false;
  let net = null, fb = null;

  // ---------- menu ----------
  const levelSel = el('select', { 'aria-label': 'Dificuldade' }, ...LEVELS.map((n, i) => el('option', { value: i, text: n })));
  levelSel.value = String(level);
  levelSel.onchange = () => { level = Number(levelSel.value); localStorage.setItem('bg-level', level); };
  const sideSel = el('select', { 'aria-label': 'Seu lado' }, el('option', { value: '0', text: `${E.sides[0]} (começa)` }), el('option', { value: '1', text: E.sides[1] }), el('option', { value: 'r', text: 'Sortear' }));
  const notice = el('p', { class: 'bg-notice', role: 'status' });
  const say = t => { notice.textContent = t || ''; };
  const inviteErr = e => say(netError(e.detail));
  const codeInput = el('input', { type: 'text', maxlength: '5', placeholder: 'CÓDIGO', autocomplete: 'off', 'aria-label': 'Código da sala' });
  const menuFriends = friendInviteList({ friends, onInvite: (uid, name) => inviteFriend(uid, name) });
  menuFriends.el.addEventListener('fi-error', inviteErr);
  const menu = el('div', { class: 'bg-menu' },
    el('div', { class: 'bg-menu-head' }, el('p', { class: 'muted', text: ABOUT[game] })),
    el('div', { class: 'bg-modes' },
      el('article', { class: 'bg-mode' }, el('span', { class: 'tag', text: 'SOLO' }), el('h4', { text: 'Contra o computador' }),
        el('div', { class: 'bg-row' }, el('label', {}, 'Dificuldade', levelSel), el('label', {}, 'Seu lado', sideSel)),
        el('button', { class: 'btn primary', type: 'button', text: '▶ Jogar', onclick: startCpu })),
      el('article', { class: 'bg-mode' }, el('span', { class: 'tag', text: 'ONLINE' }), el('h4', { text: 'Jogar com um amigo' }),
        el('p', { class: 'muted', text: 'Clique em Convidar: a sala é criada e seu amigo recebe um aviso no site.' }),
        menuFriends.el,
        el('details', { class: 'bg-more' }, el('summary', { text: 'Entrar com código' }),
          el('div', { class: 'bg-row' }, codeInput, el('button', { class: 'btn', type: 'button', text: 'Entrar', onclick: () => joinRoom(codeInput.value).catch(e => say(netError(e))) })))),
      el('article', { class: 'bg-mode' }, el('span', { class: 'tag', text: 'LOCAL' }), el('h4', { text: '2 jogadores aqui' }),
        el('p', { class: 'muted', text: 'Os dois jogam no mesmo aparelho, um de cada vez.' }),
        el('button', { class: 'btn', type: 'button', text: 'Jogar no mesmo aparelho', onclick: startLocal }))),
    notice);

  // ---------- partida ----------
  const title = el('strong', { class: 'bg-title' });
  const turnTxt = el('span', { class: 'bg-turn' });
  const board = el('div', { class: 'bg-board', role: 'grid', 'aria-label': `Tabuleiro de ${E.name}` });
  const boardWrap = el('div', { class: 'bg-board-wrap' }, board);
  const promoBox = el('div', { class: 'bg-promo', hidden: true });
  boardWrap.append(promoBox);
  const scoreBox = el('div', { class: 'bg-score' });
  const log = el('ol', { class: 'bg-log' });
  const resignBtn = el('button', { class: 'btn danger-ghost', type: 'button', text: 'Desistir', onclick: resign });
  const undoBtn = el('button', { class: 'btn', type: 'button', text: '↶ Voltar lance', onclick: undo });
  const againBtn = el('button', { class: 'btn primary', type: 'button', text: 'Jogar de novo', onclick: again, hidden: true });
  const exitBtn = el('button', { class: 'btn', type: 'button', text: 'Sair', onclick: exitMatch });
  const roomBox = el('div', { class: 'bg-room', hidden: true });
  const roomFriendsHolder = el('div');
  let roomFriends = null;
  const roomSent = new Map();
  const result = el('div', { class: 'bg-result', hidden: true });
  const side = el('aside', { class: 'bg-side' }, scoreBox, roomBox, el('div', { class: 'bg-actions' }, againBtn, undoBtn, resignBtn, exitBtn), el('h5', { text: 'Lances' }), log);
  const match = el('div', { class: 'bg-match', hidden: true },
    el('div', { class: 'bg-head' }, el('div', {}, title, turnTxt)),
    el('div', { class: 'bg-stage' }, boardWrap, side), result);
  root.append(menu, match);

  // ---------- fluxo ----------
  function reset(list = []) {
    const r = replay(E, list); keys = r.keys; s = r.s; moves = E.legal(s); st = E.status(s, moves);
    sel = -1; promo = null; over = st.over;
  }
  function openMatch() { menu.hidden = true; match.hidden = false; result.hidden = true; render(); }
  function startCpu() {
    mode = 'cpu'; level = Number(levelSel.value);
    humanSide = sideSel.value === 'r' ? (Math.random() < .5 ? 0 : 1) : Number(sideSel.value);
    reset(); openMatch(); maybeAi();
  }
  function startLocal() { mode = 'local'; humanSide = 0; reset(); openMatch(); }
  function again() {
    if (mode === 'online') return onlineAgain();
    if (mode === 'cpu' && sideSel.value === 'r') humanSide = Math.random() < .5 ? 0 : 1;
    reset(); openMatch(); maybeAi();
  }
  function exitMatch() {
    clearTimeout(aiTimer); thinking = false;
    if (mode === 'online') leaveRoom();
    mode = null; match.hidden = true; menu.hidden = false; menuFriends.reset(); say('');
  }
  function mySide() { return mode === 'online' ? net?.side ?? -1 : mode === 'cpu' ? humanSide : s.t; }
  function canAct() { return !over && !thinking && (mode === 'local' || s.t === mySide()) && !(mode === 'online' && !net?.ready); }

  function commit(m) {
    if (mode === 'online') return sendOnline(m);
    keys = [...keys, m.k]; s = E.play(s, m); moves = E.legal(s); st = E.status(s, moves); over = st.over; sel = -1; promo = null;
    sound(m); render();
    if (!over) maybeAi();
  }
  function undo() {
    if (mode === 'online' || thinking || !keys.length) return;
    let list = keys.slice(0, -1);
    if (mode === 'cpu') while (list.length && replay(E, list).s.t !== humanSide) list = list.slice(0, -1);
    reset(list); render(); maybeAi();
  }
  function resign() {
    if (over) return;
    if (mode === 'online') { onlineResign(); return; }
    st = { over: true, winner: mode === 'cpu' ? 1 - humanSide : 1 - s.t, reason: `${mode === 'cpu' ? 'Você' : E.sides[s.t]} desistiu.` };
    over = true; clearTimeout(aiTimer); thinking = false; render();
  }
  function maybeAi() {
    if (mode !== 'cpu' || over || s.t === humanSide) return;
    thinking = true; render();
    clearTimeout(aiTimer);
    aiTimer = setTimeout(() => {
      const m = bestMove(E, s, level);
      thinking = false;
      if (m && mode === 'cpu') commit(m); else render();
    }, 380);
  }

  // ---------- desenho ----------
  const flipped = () => E.flip && mode !== 'local' && mySide() === 1;
  function cellIndex(v) { return flipped() ? (E.cols ? v : 63 - v) : v; }
  function render() {
    if (match.hidden) return;
    const me = mySide();
    const names = mode === 'online' ? net?.names || ['', ''] : mode === 'cpu' ? (humanSide === 0 ? ['Você', 'Computador'] : ['Computador', 'Você']) : E.sides;
    title.textContent = mode === 'online' ? `${names[0] || '…'} (${E.sides[0]}) × ${names[1] || '…'} (${E.sides[1]})` : mode === 'cpu' ? `Você (${E.sides[humanSide]}) × Computador — ${LEVELS[level]}` : `${E.name} — 2 jogadores`;
    let turn;
    if (over) turn = st.winner == null ? `Empate. ${st.reason || ''}` : `${mode === 'local' ? E.sides[st.winner] : st.winner === me ? 'Você' : (names[st.winner] || E.sides[st.winner])} venceu! ${st.reason || ''}`;
    else if (mode === 'online' && !net?.ready) turn = net?.isHost ? 'Esperando seu amigo entrar…' : 'Conectando…';
    else if (thinking) turn = 'O computador está pensando…';
    else if (mode === 'local') turn = `Vez das ${E.sides[s.t]}`;
    else turn = s.t === me ? 'Sua vez!' : `Vez de ${mode === 'cpu' ? 'Computador' : names[s.t] || 'seu amigo'}`;
    if (!over && game === 'xadrez' && E.inCheck(s) >= 0) turn += ' — Xeque!';
    turnTxt.textContent = turn;
    turnTxt.classList.toggle('mine', !over && (mode === 'local' || s.t === me));

    drawBoard();
    // placar / peças capturadas
    if (game === 'reversi') { const [a, b] = E.count(s); scoreBox.replaceChildren(el('div', { class: 'bg-chip p0' }, el('i'), el('b', { text: a }), el('span', { text: E.sides[0] })), el('div', { class: 'bg-chip p1' }, el('i'), el('b', { text: b }), el('span', { text: E.sides[1] }))); }
    else if (game === 'damas') { const c = [0, 0]; for (const p of s.b) if (p) c[p.toLowerCase() === 'w' ? 0 : 1]++; scoreBox.replaceChildren(el('div', { class: 'bg-chip p0' }, el('i'), el('b', { text: c[0] }), el('span', { text: 'peças brancas' })), el('div', { class: 'bg-chip p1' }, el('i'), el('b', { text: c[1] }), el('span', { text: 'peças pretas' }))); }
    else if (game === 'xadrez') {
      const start = { p: 8, n: 2, b: 2, r: 2, q: 1 }, have = { w: {}, b: {} };
      for (const p of s.b) if (p) { const k = p.toLowerCase(); const w = p === p.toUpperCase() ? 'w' : 'b'; have[w][k] = (have[w][k] || 0) + 1; }
      const lost = w => Object.keys(start).flatMap(k => Array(Math.max(0, start[k] - (have[w][k] || 0))).fill(GLYPH[k])).join('');
      scoreBox.replaceChildren(el('div', { class: 'bg-caps' }, el('small', { text: 'Brancas capturaram' }), el('span', { class: 'cb', text: lost('b') || '—' })), el('div', { class: 'bg-caps' }, el('small', { text: 'Pretas capturaram' }), el('span', { class: 'cw', text: lost('w') || '—' })));
    } else scoreBox.replaceChildren(el('div', { class: 'bg-chip p0' }, el('i'), el('span', { text: E.sides[0] + (mode === 'cpu' ? (humanSide === 0 ? ' — você' : ' — computador') : '') })), el('div', { class: 'bg-chip p1' }, el('i'), el('span', { text: E.sides[1] + (mode === 'cpu' ? (humanSide === 1 ? ' — você' : ' — computador') : '') })));
    // lances
    log.replaceChildren(...keys.map((k, i) => el('li', { text: moveText(k, i) })));
    log.scrollTop = log.scrollHeight;
    undoBtn.hidden = mode === 'online' || !keys.length || over;
    resignBtn.hidden = over || (mode === 'online' && !net?.ready);
    againBtn.hidden = !over;
    againBtn.textContent = mode === 'online' ? (net?.isHost ? 'Revanche (trocar lados)' : 'Pedir revanche') : 'Jogar de novo';
    // sala online
    roomBox.hidden = mode !== 'online';
    if (mode === 'online' && net) {
      const kids = [el('small', { text: `Sala ${net.code}` })];
      if (net.isHost && !net.ready) { kids.push(el('b', { text: 'Convide um amigo:' })); kids.push(roomFriendsHolder); }
      roomBox.replaceChildren(...kids);
    }
    // resultado
    if (over && !result.dataset.shown) {
      result.dataset.shown = '1';
      const win = st.winner != null && (mode === 'local' || st.winner === me);
      result.replaceChildren(el('div', {}, el('strong', { text: st.winner == null ? 'Empate!' : mode === 'local' ? `${E.sides[st.winner]} venceram!` : win ? 'Vitória! 🏆' : 'Derrota' }), el('p', { text: st.reason || '' }),
        el('button', { class: 'btn primary', type: 'button', text: againBtn.textContent, onclick: () => { result.hidden = true; again(); } }),
        el('button', { class: 'btn', type: 'button', text: 'Ver tabuleiro', onclick: () => { result.hidden = true; } })));
      result.hidden = false;
      if (st.winner != null) chime(win || mode === 'local');
    }
    if (!over) { delete result.dataset.shown; result.hidden = true; }
  }
  function moveText(k, i) {
    const n = `${Math.floor(i / 2) + 1}${i % 2 ? '…' : '.'} `;
    if (game === 'lig4') return `${n}coluna ${Number(k) + 1}`;
    if (game === 'reversi') return k === 'pass' ? `${n}passou` : n + sq(Number(k));
    if (game === 'damas') return n + k.split('-').map(Number).map(sq).join(' → ');
    const [f, t] = k.split('-'); return n + sq(Number(f)) + '-' + sq(parseInt(t, 10)) + (/[qrbn]$/.test(k) ? '=' + k.slice(-1).toUpperCase() : '');
  }
  function drawBoard() {
    const W = E.cols || 8, H = E.rows || 8, n = W * H;
    board.style.setProperty('--cols', W); board.style.setProperty('--rows', H);
    if (board.children.length !== n) {
      board.replaceChildren();
      for (let v = 0; v < n; v++) { const b = el('button', { type: 'button', class: 'bg-cell', 'data-v': v }); board.append(b); }
    }
    const mine = canAct();
    const targets = new Set(), sources = new Set();
    if (mine && game !== 'lig4') for (const m of moves) { if (m.f != null) sources.add(m.f); if (m.i != null) targets.add(m.i); }
    if (mine && sel >= 0) for (const m of moves) if (m.f === sel) targets.add(m.t);
    const last = new Set(s.last || []);
    const check = game === 'xadrez' ? E.inCheck(s) : -1;
    const win = new Set(s.line || []);
    for (let v = 0; v < n; v++) {
      const i = cellIndex(v), cell = board.children[v], r = Math.floor(i / W), c = i % W;
      cell.dataset.i = i;
      let cls = 'bg-cell';
      if (game !== 'lig4') cls += (r + c) % 2 ? ' dark' : ' light';
      if (last.has(i)) cls += ' last';
      if (i === sel) cls += ' sel';
      if (targets.has(i)) cls += ' target';
      if (sources.has(i) && sel < 0 && game !== 'reversi') cls += ' movable';
      if (i === check) cls += ' check';
      if (win.has(i)) cls += ' win';
      if (s.flipped?.includes(i)) cls += ' flip';
      cell.className = cls;
      cell.replaceChildren(pieceFor(i));
      cell.setAttribute('aria-label', label(i));
    }
    board.classList.toggle('my-turn', mine);
  }
  function pieceFor(i) {
    const p = s.b[i];
    if (game === 'xadrez') return p ? el('span', { class: `pc ${p === p.toUpperCase() ? 'w' : 'b'}`, text: GLYPH[p.toLowerCase()] + '︎' }) : '';
    if (game === 'damas') return p ? el('span', { class: `dk ${p.toLowerCase() === 'w' ? 'w' : 'b'}${p === p.toUpperCase() ? ' king' : ''}` }) : '';
    if (game === 'lig4') return el('span', { class: `disc${p ? ' p' + (p - 1) : ''}${s.last?.[0] === i ? ' drop' : ''}` });
    return p ? el('span', { class: `rv p${p - 1}` }) : '';
  }
  function label(i) {
    const p = s.b[i];
    if (game === 'lig4') return `Coluna ${(i % 7) + 1}${p ? ', ' + E.sides[p - 1] : ''}`;
    if (game === 'reversi') return `${sq(i)} ${p ? E.sides[p - 1] : 'vazia'}`;
    return `${sq(i)} ${p || 'vazia'}`;
  }
  board.addEventListener('click', e => {
    const cell = e.target.closest('.bg-cell'); if (!cell || !canAct()) return;
    const i = Number(cell.dataset.i);
    if (game === 'lig4') { const m = moves.find(x => x.c === i % 7); if (m) commit(m); return; }
    if (game === 'reversi') { const m = moves.find(x => x.i === i); if (m) commit(m); return; }
    // xadrez / damas: escolher peça e destino
    if (sel >= 0) {
      const opts = moves.filter(m => m.f === sel && m.t === i);
      if (opts.length === 1) return commit(opts[0]);
      if (opts.length > 1 && game === 'xadrez') return askPromo(opts);
      if (opts.length > 1) return commit(opts.sort((a, b) => b.caps.length - a.caps.length)[0]);
    }
    sel = moves.some(m => m.f === i) && sel !== i ? i : -1;
    render();
  });
  function askPromo(opts) {
    promoBox.replaceChildren(el('p', { text: 'Promover para:' }), ...opts.map(m => el('button', { type: 'button', class: 'btn', onclick: () => { promoBox.hidden = true; commit(m); } }, el('span', { class: `pc ${s.t === 0 ? 'w' : 'b'}`, text: GLYPH[m.p] + '︎' }), ' ' + PROMO_NAMES[m.p])));
    promoBox.hidden = false;
  }
  // passe automático do Reversi
  const autoPass = () => { if (game === 'reversi' && !over && moves.length === 1 && moves[0].pass && canAct()) setTimeout(() => { if (moves[0]?.pass && canAct()) { say('Sem lances: a vez passou.'); commit(moves[0]); } }, 700); };
  const _render = render; render = function () { _render(); autoPass(); }; // eslint-disable-line no-func-assign

  // ---------- som ----------
  let ac = null;
  function beep(freq, dur = .08, type = 'triangle', vol = .08) {
    try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + dur); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur); } catch { }
  }
  function sound(m) { if (m?.caps?.length || (game === 'xadrez' && s.cap)) beep(220, .12, 'square', .06); else beep(game === 'lig4' ? 330 : 520, .07); }
  function chime(good) { (good ? [523, 659, 784] : [392, 330, 262]).forEach((f, k) => setTimeout(() => beep(f, .18, 'sine', .07), k * 140)); }

  // ---------- online ----------
  async function firebase() { fb ||= await import(FB_DB); return fb; }
  function netError(e) {
    const m = `${e?.code || ''} ${e?.message || e || ''}`;
    if (/permission/i.test(m)) return 'O servidor recusou. Recarregue o site e tente de novo.';
    return e?.message || String(e || 'Erro de conexão.');
  }
  const makeCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => CODE_CHARS[b % CODE_CHARS.length]).join('');
  async function inviteFriend(uid) {
    if (!invite) throw new Error('Convites só funcionam dentro do site.');
    if (!net) await createRoom();
    if (!net?.isHost) throw new Error('Só quem criou a sala pode convidar.');
    await invite(uid, net.code);
    roomSent.set(uid, 'ok');
    say('Convite enviado! Seu amigo recebe um aviso no site e entra com um clique.');
  }
  async function createRoom() {
    const me = player?.(); if (!me) throw new Error('Entre na sua conta para jogar online.');
    if (!db) throw new Error('O modo online só funciona dentro do site.');
    const { ref, get, set, onDisconnect } = await firebase();
    for (let k = 0; k < 5; k++) {
      const code = makeCode(), r = ref(db, `raceRooms/${code}`);
      if ((await get(r)).exists()) continue;
      await set(r, { code, host: me.id, hostName: me.name.slice(0, 40), status: 'lobby', kind: 'board', game, round: 0, swap: false, createdAt: Date.now(), players: { [me.id]: { name: me.name.slice(0, 40), model: 'board', joinedAt: Date.now() } } });
      onDisconnect(r).remove().catch(() => { });
      attach(code, me, true);
      return;
    }
    throw new Error('Não consegui criar a sala. Tente de novo.');
  }
  async function joinRoom(raw) {
    const me = player?.(); if (!me) throw new Error('Entre na sua conta para jogar online.');
    if (!db) throw new Error('O modo online só funciona dentro do site.');
    const code = String(raw || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(code)) throw new Error('O código tem 5 letras e números.');
    const { ref, get, set, onDisconnect } = await firebase();
    const sn = await get(ref(db, `raceRooms/${code}`));
    if (!sn.exists()) throw new Error('Sala não encontrada — talvez quem convidou já tenha saído.');
    const room = sn.val();
    if (room.kind !== 'board' || room.game !== game) throw new Error(`Esse código não é de uma sala de ${E.name}.`);
    const others = Object.keys(room.players || {}).filter(u => u !== room.host && u !== me.id);
    if (room.host === me.id) throw new Error('Essa sala é sua.');
    if (others.length) throw new Error('Essa sala já está cheia.');
    if (net) leaveRoom();
    await set(ref(db, `raceRooms/${code}/players/${me.id}`), { name: me.name.slice(0, 40), model: 'board', joinedAt: Date.now() });
    onDisconnect(ref(db, `raceRooms/${code}/state/${me.id}`)).remove().catch(() => { });
    onDisconnect(ref(db, `raceRooms/${code}/players/${me.id}`)).remove().catch(() => { });
    attach(code, me, false);
  }
  function attach(code, me, isHost) {
    const { ref, onValue } = fb;
    clearTimeout(aiTimer); thinking = false;
    mode = 'online';
    net = { code, me, isHost, side: isHost ? 0 : 1, ready: false, names: ['', ''], round: 0, room: null, handled: '', unsub: null };
    roomSent.clear();
    roomFriends = friendInviteList({ friends: () => (friends?.() || []), onInvite: uid => inviteFriend(uid), sent: roomSent });
    roomFriends.el.addEventListener('fi-error', inviteErr);
    roomFriendsHolder.replaceChildren(roomFriends.el);
    reset(); openMatch();
    const session = net;
    net.unsub = onValue(ref(db, `raceRooms/${code}`), sn => { if (net === session) onRoom(sn.val()); }, err => { if (net === session) { say(netError(err)); exitMatch(); } });
  }
  function onRoom(room) {
    const session = net;
    if (!room) { if (!session.isHost) { say('Quem criou a sala saiu.'); exitMatch(); } return; }
    session.room = room;
    const guestUid = Object.keys(room.players || {}).find(u => u !== room.host) || '';
    const hadGuest = session.guest, hadGuestName = session.names?.[session.side === 0 ? 1 : 0];
    session.guest = guestUid;
    if (!session.isHost && !room.players?.[session.me.id]) { say('Você saiu da sala.'); exitMatch(); return; }
    const hostName = room.players?.[room.host]?.name || room.hostName || 'Anfitrião', guestName = room.players?.[guestUid]?.name || '';
    const swap = !!room.swap;
    session.names = swap ? [guestName, hostName] : [hostName, guestName];
    session.side = (session.isHost ? 0 : 1) ^ (swap ? 1 : 0);
    session.ready = !!guestUid;
    if (session.isHost && hadGuest && !guestUid && !over) {
      say('Seu amigo saiu da sala. Convide outro amigo.');
      if (keys.length) { reset(keys); st = { over: true, winner: session.side, reason: `${hadGuestName || 'Seu amigo'} saiu da partida.` }; over = true; render(); return; }
    }
    if (session.isHost && guestUid && !hadGuest) { say(''); beep(660, .12, 'sine'); }
    // rodada nova (revanche)
    if (Number(room.round || 0) !== session.round) { session.round = Number(room.round || 0); session.handled = ''; reset([]); }
    const list = []; const mv = room.mv || {};
    for (let n = 0; mv[n] != null; n++) list.push(String(mv[n]));
    if (list.join('|') !== keys.join('|')) {
      const prevLen = keys.length; reset(list);
      if (keys.length > prevLen) sound(null);
    }
    if (room.res && !over) {
      const loserSide = room.res === room.host ? (swap ? 1 : 0) : (swap ? 0 : 1);
      st = { over: true, winner: 1 - loserSide, reason: `${session.names[loserSide] || 'Um jogador'} desistiu.` }; over = true;
    }
    // anfitrião confere o lance do convidado
    if (session.isHost && guestUid) {
      const g = room.state?.[guestUid];
      const tag = g ? `${g.x}|${g.z}|${g.m}|${g.t}` : '';
      if (g && tag !== session.handled) {
        session.handled = tag;
        if (Number(g.x) === session.round) hostApply(g, guestUid);
      }
    }
    render();
  }
  async function hostApply(g, guestUid) {
    const { ref, update } = fb, room = net.room, guestSide = room.swap ? 0 : 1;
    if (g.m === 'resign' && !over) return update(ref(db, `raceRooms/${net.code}`), { res: guestUid }).catch(() => { });
    if (g.m === 'again' && over) return onlineAgain(true);
    if (over || Number(g.z) !== keys.length || s.t !== guestSide) return;
    const m = moves.find(x => x.k === g.m); if (!m) return;
    update(ref(db, `raceRooms/${net.code}`), { [`mv/${keys.length}`]: m.k }).catch(e => say(netError(e)));
  }
  function sendOnline(m) {
    if (!net) return;
    const { ref, update, set } = fb;
    sel = -1; promo = null;
    // mostra na hora e espera a confirmação do anfitrião
    const n = keys.length; keys = [...keys, m.k]; s = E.play(s, m); moves = E.legal(s); st = E.status(s, moves); over = st.over; sound(m); render();
    if (net.isHost) update(ref(db, `raceRooms/${net.code}`), { [`mv/${n}`]: m.k }).catch(e => say(netError(e)));
    else set(ref(db, `raceRooms/${net.code}/state/${net.me.id}`), { z: n, x: net.round, m: m.k, t: Date.now() }).catch(e => say(netError(e)));
  }
  function onlineResign() {
    if (!net) return; const { ref, update, set } = fb;
    if (net.isHost) update(ref(db, `raceRooms/${net.code}`), { res: net.me.id }).catch(e => say(netError(e)));
    else set(ref(db, `raceRooms/${net.code}/state/${net.me.id}`), { z: -1, x: net.round, m: 'resign', t: Date.now() }).catch(e => say(netError(e)));
  }
  function onlineAgain(fromGuest = false) {
    if (!net) return; const { ref, update, set } = fb;
    if (net.isHost) update(ref(db, `raceRooms/${net.code}`), { mv: null, res: null, swap: !net.room?.swap, round: (net.round || 0) + 1 }).catch(e => say(netError(e)));
    else if (!fromGuest) { set(ref(db, `raceRooms/${net.code}/state/${net.me.id}`), { z: -2, x: net.round, m: 'again', t: Date.now() }).catch(e => say(netError(e))); say('Pedido de revanche enviado.'); }
  }
  function leaveRoom() {
    const session = net; if (!session) return; net = null;
    try { session.unsub?.(); } catch { }
    if (!fb) return; const { ref, remove, onDisconnect } = fb;
    if (session.isHost) { remove(ref(db, `raceRooms/${session.code}`)).catch(() => { }); onDisconnect(ref(db, `raceRooms/${session.code}`)).cancel().catch(() => { }); }
    else { remove(ref(db, `raceRooms/${session.code}/state/${session.me.id}`)).catch(() => { }); remove(ref(db, `raceRooms/${session.code}/players/${session.me.id}`)).catch(() => { }); }
  }

  // teclado: Esc tira a seleção
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && sel >= 0) { sel = -1; render(); e.stopPropagation(); } });

  return {
    show(v) { if (!v && mode === 'cpu') clearTimeout(aiTimer); if (v && mode === 'cpu') maybeAi(); if (v && mode === null) menuFriends.render(); },
    async invite(uid) {
      if (mode && !(mode === 'online' && net?.isHost && !net.ready)) exitMatch();
      await inviteFriend(uid);
      roomFriends?.render();
    },
    join(code) { if (mode === 'online') exitMatch(); say('Entrando na sala do convite…'); joinRoom(code).then(() => say('')).catch(e => { exitMatch(); say(netError(e)); }); },
    get state() { return { mode, keys, s, st, net } },
    _test: { commit, get moves() { return moves; } },
  };
}
