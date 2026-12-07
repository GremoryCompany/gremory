// Regras e IA dos jogos de tabuleiro (Xadrez, Damas, Lig 4, Reversi).
// Cada motor: init() → estado · legal(s) → lances [{k,...}] · play(s,m) → novo estado
// status(s, lances?) → {over, winner: 0|1|null, reason} · eval(s) → pontos do jogador 0.
// O estado é sempre recriado a partir da lista de lances (chaves "k"), assim o online só troca textos curtos.

/* ───────────── Xadrez ───────────── */
const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const DG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const OR = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const isW = p => !!p && p === p.toUpperCase();
const sideOf = p => (p ? (isW(p) ? 0 : 1) : -1);
const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const VAL = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 0 };

function chessAttacked(b, sq, by) { // a casa sq é atacada pelo lado "by"?
  const r = sq >> 3, c = sq & 7;
  const own = p => p && sideOf(p) === by;
  const pr = by === 0 ? r + 1 : r - 1;
  for (const dc of [-1, 1]) if (inB(pr, c + dc)) { const p = b[pr * 8 + c + dc]; if (own(p) && p.toLowerCase() === 'p') return true; }
  for (const [dr, dc] of KN) if (inB(r + dr, c + dc)) { const p = b[(r + dr) * 8 + c + dc]; if (own(p) && p.toLowerCase() === 'n') return true; }
  for (const [dr, dc] of [...DG, ...OR]) if (inB(r + dr, c + dc)) { const p = b[(r + dr) * 8 + c + dc]; if (own(p) && p.toLowerCase() === 'k') return true; }
  for (const [dirs, kinds] of [[DG, 'bq'], [OR, 'rq']]) for (const [dr, dc] of dirs) {
    let rr = r + dr, cc = c + dc;
    while (inB(rr, cc)) { const p = b[rr * 8 + cc]; if (p) { if (own(p) && kinds.includes(p.toLowerCase())) return true; break; } rr += dr; cc += dc; }
  }
  return false;
}
function chessKing(b, side) { const k = side === 0 ? 'K' : 'k'; return b.indexOf(k); }
function chessPseudo(s) {
  const b = s.b, me = s.t, out = [];
  const add = (f, t, p = '') => out.push({ f, t, p, k: `${f}-${t}${p}` });
  for (let f = 0; f < 64; f++) {
    const pc = b[f]; if (!pc || sideOf(pc) !== me) continue;
    const r = f >> 3, c = f & 7, kind = pc.toLowerCase();
    if (kind === 'p') {
      const dir = me === 0 ? -1 : 1, start = me === 0 ? 6 : 1, last = me === 0 ? 0 : 7;
      const push = (t) => { if ((t >> 3) === last) for (const p of 'qrbn') add(f, t, p); else add(f, t); };
      const one = (r + dir) * 8 + c;
      if (inB(r + dir, c) && !b[one]) { push(one); const two = (r + 2 * dir) * 8 + c; if (r === start && !b[two]) add(f, two); }
      for (const dc of [-1, 1]) {
        if (!inB(r + dir, c + dc)) continue; const t = (r + dir) * 8 + c + dc;
        if (b[t] && sideOf(b[t]) !== me) push(t); else if (t === s.ep) add(f, t);
      }
    } else if (kind === 'n' || kind === 'k') {
      for (const [dr, dc] of kind === 'n' ? KN : [...DG, ...OR]) {
        if (!inB(r + dr, c + dc)) continue; const t = (r + dr) * 8 + c + dc;
        if (!b[t] || sideOf(b[t]) !== me) add(f, t);
      }
      if (kind === 'k') {
        const opp = 1 - me, home = me === 0 ? 60 : 4, [K, Q] = me === 0 ? ['K', 'Q'] : ['k', 'q'];
        if (f === home && !chessAttacked(b, home, opp)) {
          if (s.c.includes(K) && !b[home + 1] && !b[home + 2] && b[home + 3]?.toLowerCase() === 'r' && !chessAttacked(b, home + 1, opp) && !chessAttacked(b, home + 2, opp)) add(f, home + 2);
          if (s.c.includes(Q) && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4]?.toLowerCase() === 'r' && !chessAttacked(b, home - 1, opp) && !chessAttacked(b, home - 2, opp)) add(f, home - 2);
        }
      }
    } else {
      const dirs = kind === 'b' ? DG : kind === 'r' ? OR : [...DG, ...OR];
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (inB(rr, cc)) { const t = rr * 8 + cc; if (b[t]) { if (sideOf(b[t]) !== me) add(f, t); break; } add(f, t); rr += dr; cc += dc; }
      }
    }
  }
  return out;
}
function chessPlay(s, m) {
  const b = s.b.slice(), pc = b[m.f], kind = pc.toLowerCase(), me = s.t;
  let captured = b[m.t], c = s.c, ep = -1;
  if (kind === 'p' && m.t === s.ep && !captured) { const cap = m.t + (me === 0 ? 8 : -8); captured = b[cap]; b[cap] = ''; }
  b[m.t] = m.p ? (me === 0 ? m.p.toUpperCase() : m.p) : pc; b[m.f] = '';
  if (kind === 'k' && Math.abs(m.t - m.f) === 2) { // roque
    if (m.t > m.f) { b[m.f + 1] = b[m.f + 3]; b[m.f + 3] = ''; } else { b[m.f - 1] = b[m.f - 4]; b[m.f - 4] = ''; }
  }
  if (kind === 'p' && Math.abs(m.t - m.f) === 16) ep = (m.t + m.f) / 2;
  if (kind === 'k') c = c.replace(me === 0 ? /[KQ]/g : /[kq]/g, '');
  for (const [sq, ch] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.f === sq || m.t === sq) c = c.replace(ch, '');
  return { b, t: 1 - me, c, ep, h: kind === 'p' || captured ? 0 : s.h + 1, n: s.n + 1, last: [m.f, m.t], cap: captured || '' };
}
export const chess = {
  id: 'xadrez', name: 'Xadrez', sides: ['Brancas', 'Pretas'], flip: true,
  init() {
    const back = 'rnbqkbnr';
    const b = Array(64).fill('');
    for (let c = 0; c < 8; c++) { b[c] = back[c]; b[8 + c] = 'p'; b[48 + c] = 'P'; b[56 + c] = back[c].toUpperCase(); }
    return { b, t: 0, c: 'KQkq', ep: -1, h: 0, n: 0, last: null, cap: '' };
  },
  legal(s) {
    return chessPseudo(s).filter(m => { const n = chessPlay(s, m); return !chessAttacked(n.b, chessKing(n.b, s.t), 1 - s.t); });
  },
  play: chessPlay,
  inCheck(s) { const k = chessKing(s.b, s.t); return k >= 0 && chessAttacked(s.b, k, 1 - s.t) ? k : -1; },
  status(s, moves = this.legal(s)) {
    if (!moves.length) return this.inCheck(s) >= 0 ? { over: true, winner: 1 - s.t, reason: 'Xeque-mate!' } : { over: true, winner: null, reason: 'Afogamento — empate.' };
    if (s.h >= 100) return { over: true, winner: null, reason: '50 lances sem captura — empate.' };
    if (s.n >= 500) return { over: true, winner: null, reason: 'Partida longa demais — empate.' };
    const rest = s.b.filter(p => p && p.toLowerCase() !== 'k').map(p => p.toLowerCase());
    if (!rest.length || (rest.length === 1 && 'nb'.includes(rest[0]))) return { over: true, winner: null, reason: 'Material insuficiente — empate.' };
    return { over: false };
  },
  eval(s) {
    let v = 0;
    for (let i = 0; i < 64; i++) {
      const p = s.b[i]; if (!p) continue;
      const k = p.toLowerCase(), w = isW(p), r = i >> 3, c = i & 7;
      const center = 3.5 - Math.max(Math.abs(3.5 - r), Math.abs(3.5 - c));
      let x = VAL[k];
      if (k === 'n' || k === 'b') x += center * 8;
      if (k === 'p') x += (w ? 6 - r : r - 1) * 6 + (c > 1 && c < 6 ? center * 4 : 0);
      if (k === 'q') x += center * 2;
      if (k === 'k') x += s.n < 60 ? (w ? (r === 7 && (c <= 2 || c >= 6) ? 20 : 0) : (r === 0 && (c <= 2 || c >= 6) ? 20 : 0)) : center * 6;
      v += w ? x : -x;
    }
    return v;
  },
  order(s, moves) { return moves.map(m => [m, (s.b[m.t] ? VAL[s.b[m.t].toLowerCase()] * 10 - VAL[s.b[m.f].toLowerCase()] : 0) + (m.p === 'q' ? 800 : 0)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); },
  depth: [1, 2, 3],
};

/* ───────────── Damas (regra brasileira) ───────────── */
// w/W = brancas (jogador 0, começam embaixo e sobem) · b/B = pretas · maiúscula = dama
const dSide = p => (p ? (p.toLowerCase() === 'w' ? 0 : 1) : -1);
function damasCaptures(b, from, piece) {
  const me = dSide(piece), king = piece === piece.toUpperCase(), out = [];
  function rec(sq, path, caps) {
    let any = false;
    for (const [dr, dc] of DG) {
      const r = sq >> 3, c = sq & 7;
      if (king) {
        let rr = r + dr, cc = c + dc;
        while (inB(rr, cc) && !b[rr * 8 + cc] || (inB(rr, cc) && rr * 8 + cc === from)) { rr += dr; cc += dc; }
        if (!inB(rr, cc)) continue;
        const over = rr * 8 + cc;
        if (caps.includes(over) || dSide(b[over]) === me || !b[over]) continue;
        let lr = rr + dr, lc = cc + dc;
        while (inB(lr, lc) && (!b[lr * 8 + lc] || lr * 8 + lc === from)) {
          any = true; rec(lr * 8 + lc, [...path, lr * 8 + lc], [...caps, over]); lr += dr; lc += dc;
        }
      } else {
        const or = r + dr, oc = c + dc, lr = r + 2 * dr, lc = c + 2 * dc;
        if (!inB(lr, lc)) continue;
        const over = or * 8 + oc, land = lr * 8 + lc;
        if (!b[over] || dSide(b[over]) === me || caps.includes(over)) continue;
        if (b[land] && land !== from) continue;
        any = true; rec(land, [...path, land], [...caps, over]);
      }
    }
    if (!any && caps.length) out.push({ path, caps });
  }
  rec(from, [from], []);
  return out;
}
export const damas = {
  id: 'damas', name: 'Damas', sides: ['Brancas', 'Pretas'], flip: true,
  init() {
    const b = Array(64).fill('');
    for (let i = 0; i < 64; i++) { const r = i >> 3, c = i & 7; if ((r + c) % 2 === 1) { if (r < 3) b[i] = 'b'; else if (r > 4) b[i] = 'w'; } }
    return { b, t: 0, q: 0, n: 0, last: null };
  },
  legal(s) {
    const caps = [], moves = [];
    for (let f = 0; f < 64; f++) {
      const p = s.b[f]; if (!p || dSide(p) !== s.t) continue;
      for (const c of damasCaptures(s.b, f, p)) caps.push(c);
      if (caps.length) continue;
      const king = p === p.toUpperCase(), r = f >> 3, c = f & 7, fwd = s.t === 0 ? -1 : 1;
      for (const [dr, dc] of DG) {
        if (!king && dr !== fwd) continue;
        let rr = r + dr, cc = c + dc;
        while (inB(rr, cc) && !s.b[rr * 8 + cc]) { moves.push({ path: [f, rr * 8 + cc], caps: [] }); if (!king) break; rr += dr; cc += dc; }
      }
    }
    let list = moves;
    if (caps.length) { const max = Math.max(...caps.map(c => c.caps.length)); list = caps.filter(c => c.caps.length === max); }
    const seen = new Set();
    return list.map(m => ({ ...m, f: m.path[0], t: m.path[m.path.length - 1], k: m.path.join('-') })).filter(m => !seen.has(m.k) && seen.add(m.k));
  },
  play(s, m) {
    const b = s.b.slice(); let p = b[m.f]; const wasKing = p === p.toUpperCase();
    b[m.f] = ''; for (const c of m.caps) b[c] = '';
    const r = m.t >> 3; if (!wasKing && ((s.t === 0 && r === 0) || (s.t === 1 && r === 7))) p = p.toUpperCase();
    b[m.t] = p;
    return { b, t: 1 - s.t, q: m.caps.length || !wasKing ? 0 : s.q + 1, n: s.n + 1, last: m.path };
  },
  status(s, moves = this.legal(s)) {
    if (!moves.length) return { over: true, winner: 1 - s.t, reason: 'Sem lances — fim de jogo!' };
    if (s.q >= 40) return { over: true, winner: null, reason: '20 lances só de damas sem captura — empate.' };
    if (s.n >= 400) return { over: true, winner: null, reason: 'Partida longa demais — empate.' };
    return { over: false };
  },
  eval(s) {
    let v = 0;
    for (let i = 0; i < 64; i++) {
      const p = s.b[i]; if (!p) continue; const w = dSide(p) === 0, r = i >> 3, c = i & 7;
      let x = p === p.toUpperCase() ? 320 : 100 + (w ? 7 - r : r) * 5;
      if (c === 0 || c === 7) x += 6;
      v += w ? x : -x;
    }
    return v;
  },
  order(s, moves) { return moves; },
  depth: [1, 3, 5],
};

/* ───────────── Lig 4 ───────────── */
const C4W = 7, C4H = 6;
function c4Lines() {
  const L = [];
  for (let r = 0; r < C4H; r++) for (let c = 0; c < C4W; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cells = []; for (let k = 0; k < 4; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr >= C4H || cc < 0 || cc >= C4W) break; cells.push(rr * C4W + cc); }
    if (cells.length === 4) L.push(cells);
  }
  return L;
}
const C4L = c4Lines();
export const lig4 = {
  id: 'lig4', name: 'Lig 4', sides: ['Vermelho', 'Amarelo'], flip: false, cols: C4W, rows: C4H,
  init() { return { b: Array(C4W * C4H).fill(0), t: 0, n: 0, w: -1, line: null, last: null }; },
  legal(s) { if (s.w >= 0) return []; const out = []; for (const c of [3, 2, 4, 1, 5, 0, 6]) if (!s.b[c]) out.push({ c, k: String(c) }); return out; },
  play(s, m) {
    const b = s.b.slice(); let r = C4H - 1; while (b[r * C4W + m.c]) r--;
    const i = r * C4W + m.c; b[i] = s.t + 1;
    let w = -1, line = null;
    for (const L of C4L) if (L.includes(i) && L.every(x => b[x] === s.t + 1)) { w = s.t; line = L; break; }
    return { b, t: 1 - s.t, n: s.n + 1, w, line, last: [i] };
  },
  status(s, moves = this.legal(s)) {
    if (s.w >= 0) return { over: true, winner: s.w, reason: 'Quatro em linha!' };
    if (!moves.length) return { over: true, winner: null, reason: 'Tabuleiro cheio — empate.' };
    return { over: false };
  },
  eval(s) {
    let v = 0;
    for (const L of C4L) {
      let a = 0, b = 0; for (const x of L) { if (s.b[x] === 1) a++; else if (s.b[x] === 2) b++; }
      if (a && !b) v += a === 3 ? 50 : a === 2 ? 8 : 1; else if (b && !a) v -= b === 3 ? 50 : b === 2 ? 8 : 1;
    }
    for (let r = 0; r < C4H; r++) { const x = s.b[r * C4W + 3]; if (x === 1) v += 4; else if (x === 2) v -= 4; }
    return v;
  },
  order(s, moves) { return moves; },
  depth: [2, 4, 7],
};

/* ───────────── Reversi ───────────── */
const RW = [120, -20, 20, 5, 5, 20, -20, 120, -20, -40, -5, -5, -5, -5, -40, -20, 20, -5, 15, 3, 3, 15, -5, 20, 5, -5, 3, 3, 3, 3, -5, 5, 5, -5, 3, 3, 3, 3, -5, 5, 20, -5, 15, 3, 3, 15, -5, 20, -20, -40, -5, -5, -5, -5, -40, -20, 120, -20, 20, 5, 5, 20, -20, 120];
function rvFlips(b, i, me) {
  if (b[i]) return [];
  const r = i >> 3, c = i & 7, all = [];
  for (const [dr, dc] of [...DG, ...OR]) {
    const line = []; let rr = r + dr, cc = c + dc;
    while (inB(rr, cc) && b[rr * 8 + cc] === 2 - me) { line.push(rr * 8 + cc); rr += dr; cc += dc; }
    if (line.length && inB(rr, cc) && b[rr * 8 + cc] === me + 1) all.push(...line);
  }
  return all;
}
function rvMoves(b, me) { const out = []; for (let i = 0; i < 64; i++) { const f = rvFlips(b, i, me); if (f.length) out.push({ i, f, k: String(i) }); } return out; }
export const reversi = {
  id: 'reversi', name: 'Reversi', sides: ['Pretas', 'Brancas'], flip: false,
  init() { const b = Array(64).fill(0); b[27] = 2; b[36] = 2; b[28] = 1; b[35] = 1; return { b, t: 0, n: 0, last: null, flipped: [] }; },
  legal(s) {
    const m = rvMoves(s.b, s.t); if (m.length) return m;
    return rvMoves(s.b, 1 - s.t).length ? [{ k: 'pass', pass: true }] : [];
  },
  play(s, m) {
    if (m.pass) return { ...s, t: 1 - s.t, n: s.n + 1, last: null, flipped: [], passed: true };
    const b = s.b.slice(), f = m.f || rvFlips(b, m.i, s.t); b[m.i] = s.t + 1; for (const x of f) b[x] = s.t + 1;
    return { b, t: 1 - s.t, n: s.n + 1, last: [m.i], flipped: f, passed: false };
  },
  count(s) { let a = 0, b = 0; for (const x of s.b) { if (x === 1) a++; else if (x === 2) b++; } return [a, b]; },
  status(s, moves = this.legal(s)) {
    if (moves.length) return { over: false };
    const [a, b] = this.count(s);
    return { over: true, winner: a === b ? null : a > b ? 0 : 1, reason: `Placar final ${a} × ${b}.` };
  },
  eval(s) {
    let v = 0; const [a, b] = this.count(s);
    if (a + b > 54) return (a - b) * 10;
    for (let i = 0; i < 64; i++) if (s.b[i] === 1) v += RW[i]; else if (s.b[i] === 2) v -= RW[i];
    return v + (rvMoves(s.b, 0).length - rvMoves(s.b, 1).length) * 6;
  },
  order(s, moves) { return moves.slice().sort((x, y) => (RW[y.i] ?? 0) - (RW[x.i] ?? 0)); },
  depth: [1, 3, 4],
};

export const ENGINES = { xadrez: chess, damas, lig4, reversi };

/* ───────────── IA genérica (negamax com poda alfa-beta) ───────────── */
export function bestMove(E, s, level = 1, budgetMs = 1600) {
  const depth = E.depth[Math.max(0, Math.min(2, level))];
  const t0 = performance.now(); let timeUp = false;
  function nega(st, d, a, b) {
    if ((performance.now() - t0) > budgetMs) timeUp = true;
    const moves = E.legal(st), res = E.status(st, moves);
    if (res.over) return res.winner == null ? 0 : (res.winner === st.t ? 1e6 + d : -1e6 - d);
    if (d <= 0 || timeUp) return E.eval(st) * (st.t === 0 ? 1 : -1);
    let best = -Infinity;
    for (const m of E.order(st, moves)) {
      const v = -nega(E.play(st, m), d - 1, -b, -a);
      if (v > best) best = v; if (v > a) a = v; if (a >= b) break;
    }
    return best;
  }
  const moves = E.order(s, E.legal(s)); if (moves.length <= 1) return moves[0] || null;
  const scored = [];
  let a = -Infinity;
  for (const m of moves) { const v = -nega(E.play(s, m), depth - 1, -Infinity, -a); scored.push([m, v]); if (v > a) a = v; }
  scored.sort((x, y) => y[1] - x[1]);
  const slack = level === 0 ? 120 : level === 1 ? 15 : 0; // fácil erra de propósito às vezes
  const pool = scored.filter(([, v]) => v >= scored[0][1] - slack);
  if (level === 0 && Math.random() < 0.25) return scored[Math.floor(Math.random() * scored.length)][0];
  return pool[Math.floor(Math.random() * pool.length)][0];
}

/* Recria o estado a partir das chaves dos lances; para no primeiro lance inválido. */
export function replay(E, keys) {
  let s = E.init(); const ok = [];
  for (const k of keys) { const m = E.legal(s).find(x => x.k === k); if (!m) break; s = E.play(s, m); ok.push(k); }
  return { s, keys: ok };
}
