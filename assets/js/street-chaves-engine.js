// Street Chaves — simulação da luta (sem DOM). Passo fixo de 60 quadros por segundo.
// Coordenadas: x em pixels do cenário (600 de largura), y = altura acima do chão.
import { F, FIGHTERS } from './street-chaves-data.js';

export const W = 600, FLOOR = 304, ROUND_TIME = 99, TPS = 60;
const GRAV = 0.55, WALK = 2.2, BACK = 1.7, JUMP_VY = 10.2, JUMP_VX = 3.4, MIN_GAP = 46;

export const BUTTONS = ['lp', 'lk', 'hp', 'hk'];
const NORMALS = {
  lp: { f: F.lp, d: [3, 6, 4], dmg: 4, stun: 12, push: 3, h: 'mid' },
  lk: { f: F.lk, d: [4, 7, 5], dmg: 5, stun: 13, push: 3, h: 'mid' },
  hp: { f: F.hp, d: [6, 8, 9], dmg: 9, stun: 17, push: 5, h: 'mid' },
  hk: { f: F.hk, d: [7, 9, 10], dmg: 10, stun: 18, push: 6, h: 'mid' },
  clp: { f: F.clp, d: [3, 6, 4], dmg: 4, stun: 12, push: 3, h: 'low', crouch: true },
  clk: { f: F.clk, d: [4, 7, 5], dmg: 5, stun: 12, push: 3, h: 'low', crouch: true },
  chp: { f: F.chp, d: [6, 8, 9], dmg: 9, stun: 17, push: 5, h: 'mid', crouch: true },
  chk: { f: F.chk, d: [7, 9, 12], dmg: 10, stun: 18, push: 4, h: 'low', crouch: true, knock: true },
  jp: { f: F.jp, d: [30], dmg: 8, stun: 16, push: 3, h: 'high', air: true },
  jk: { f: F.jk, d: [30], dmg: 9, stun: 16, push: 3, h: 'high', air: true },
};

export function fighterById(id) { return FIGHTERS.find(f => f.id === id) || FIGHTERS[0]; }

// ---- leitura dos comandos ----------------------------------------------------
// Cada direção nova (relativa ao lado que o lutador olha) vira uma "letra" no buffer.
function dirLetters(inp, face) {
  const s = new Set();
  if (inp.down) s.add('B');
  if (inp.up) s.add('C');
  const fwd = face > 0 ? inp.right : inp.left, bwd = face > 0 ? inp.left : inp.right;
  if (fwd) s.add('D');
  if (bwd) s.add('E');
  return s;
}
function matchCommand(p, cmd, button, tick) {
  const kind = button === 'lp' || button === 'hp' ? 'P' : 'K';
  const last = cmd[cmd.length - 1];
  if (last !== '?' && last !== kind && !(last === 'R')) return false;
  if (last === 'R') { // PR / KR: golpe repetido
    if (cmd[0] !== kind) return false;
    const presses = p.presses.filter(x => x.k === kind && tick - x.t < 40);
    return presses.length >= 4;
  }
  let dirs = cmd.slice(0, -1);
  if (dirs[0] === 'Y') { // segurar trás por um tempo e depois frente
    if (p.chargeBack < 40 && tick - p.chargeEnd > 12) return false;
    dirs = dirs.slice(1);
  }
  // procura as letras em ordem, dentro de uma janela de tempo
  let i = dirs.length - 1;
  for (let k = p.buf.length - 1; k >= 0 && i >= 0; k--) {
    const e = p.buf[k];
    if (tick - e.t > 26 + dirs.length * 6) break;
    if (e.l === dirs[i]) i--;
  }
  return i < 0;
}

// ---- lutador -------------------------------------------------------------------
function makeFighter(side, id, meta) {
  const def = fighterById(id);
  return {
    side, id, def, meta: meta?.fighters?.[id - 1] || null,
    x: side === 0 ? 190 : 410, y: 0, vx: 0, vy: 0, face: side === 0 ? 1 : -1,
    hp: 100, power: 0, state: 'idle', st: 0, frame: 0, anim: null, move: null,
    crouching: false, blocking: false, stun: 0, inv: 0, hitIds: new Set(), combo: 0, comboT: 0,
    buf: [], presses: [], prevDirs: new Set(), prevBtn: {}, chargeBack: 0, chargeEnd: -99,
    wins: 0, airAttack: false, input: {}, flash: 0, lastHit: 0,
  };
}

function frameMeta(p, idx) { return p.meta?.frames?.[idx] || null; }

function setAnim(p, frames, durs, loop = false) {
  p.anim = { frames, durs: Array.isArray(durs) ? durs : frames.map(() => durs), loop, i: 0, t: 0, done: false };
  p.frame = frames[0];
}
function stepAnim(p) {
  const a = p.anim; if (!a) return;
  a.t++;
  if (a.t >= a.durs[a.i]) {
    a.t = 0; a.i++;
    if (a.i >= a.frames.length) { if (a.loop) a.i = 0; else { a.i = a.frames.length - 1; a.done = true; } }
  }
  p.frame = a.frames[a.i];
}
function toState(p, s) {
  p.state = s; p.st = 0; p.move = null; p.hitIds.clear();
  if (s === 'idle') setAnim(p, F.idle, 14, true);
  if (s === 'walk') setAnim(p, F.walk, 9, true);
  if (s === 'crouch') setAnim(p, F.crouch, 10, true);
}

// ---- partida -------------------------------------------------------------------
export function createMatch({ p1, p2, meta, stage = 1, cpu = [false, true], level = 2, rounds = 2, seed = 1 }) {
  const m = {
    tick: 0, stage, rounds, round: 1, time: ROUND_TIME, phase: 'intro', phaseT: 0, freeze: 0, level,
    players: [makeFighter(0, p1, meta), makeFighter(1, p2, meta)], cpu, projectiles: [], fx: [], events: [],
    winner: -1, roundWinner: -1, rng: seed >>> 0 || 1, speed: 1,
  };
  for (const p of m.players) toState(p, 'idle');
  return m;
}
function rand(m) { m.rng = (m.rng * 1664525 + 1013904223) >>> 0; return m.rng / 4294967296; }
function emit(m, type, data = {}) { m.events.push({ type, ...data }); }

export function resetRound(m) {
  m.players.forEach((p, i) => {
    Object.assign(p, { x: i === 0 ? 190 : 410, y: 0, vx: 0, vy: 0, face: i === 0 ? 1 : -1, hp: 100, stun: 0, inv: 0, combo: 0, buf: [], presses: [] });
    toState(p, 'idle');
  });
  m.projectiles = []; m.fx = []; m.time = ROUND_TIME; m.phase = 'intro'; m.phaseT = 0; m.roundWinner = -1;
}

// boxes em coordenadas do mundo: hurt = corpo, hit = golpe ativo
function hurtBox(p) {
  const fm = frameMeta(p, p.frame);
  const top = fm ? fm.top : -140;
  const lying = p.state === 'down' || p.state === 'fall';
  const half = lying ? 50 : 20;
  return { x0: p.x - half, x1: p.x + half, y0: p.y, y1: p.y + (lying ? 40 : -top) };
}
function attackBox(p) {
  // o quadro ativo de alguns golpes foi recortado sem o braço/perna: usa o maior alcance entre os quadros do golpe
  let fm = frameMeta(p, p.frame);
  for (const f of p.anim?.frames || []) { const o = frameMeta(p, f); if (o && fm && o.reach > fm.reach) fm = o; }
  const reach = Math.max(fm ? fm.reach : 40, 38), ry = fm ? -fm.ry : 90;
  const a = p.x + p.face * Math.max(8, reach * 0.35), b = p.x + p.face * (reach + 6);
  return { x0: Math.min(a, b), x1: Math.max(a, b), y0: p.y + ry - 26, y1: p.y + ry + 26 };
}
const overlap = (A, B) => A.x0 < B.x1 && A.x1 > B.x0 && A.y0 < B.y1 && A.y1 > B.y0;

function onGround(p) { return p.y <= 0; }
function canAct(p) { return ['idle', 'walk', 'crouch'].includes(p.state); }

function startNormal(m, p, key) {
  const n = NORMALS[key];
  p.state = 'attack'; p.st = 0; p.move = { kind: 'normal', key, ...n }; p.hitIds.clear();
  setAnim(p, n.f.length === 1 ? n.f : [n.f[0], n.f[1], n.f[0]], n.d);
  if (!n.air) p.vx = 0;
  emit(m, 'sfx', { name: 'swing' });
}

function startSpecial(m, p, mv) {
  const o = m.players[1 - p.side];
  p.state = 'special'; p.st = 0; p.hitIds.clear();
  const sup = !!mv.super;
  if (sup) { p.power = 0; m.freeze = 34; emit(m, 'sfx', { name: 'super' }); emit(m, 'superFlash', { side: p.side, name: mv.n }); }
  else emit(m, 'sfx', { name: 'special' });
  emit(m, 'special', { side: p.side, name: mv.n });
  const mult = sup ? 2.4 : 1;
  const base = { kind: 'special', mv, sup, dmg: 0, hits: 1, h: mv.low ? 'low' : 'mid', knock: false, chip: true };
  const f = mv.f;
  switch (mv.t) {
    case 'proj':
      p.move = { ...base, spawnAt: Math.max(6, f.length * 5), dur: f.length * 5 + 16 };
      setAnim(p, f.length > 1 ? f : [f[0], f[0]], 5);
      if (!onGround(p)) { p.vy = Math.min(p.vy, -1); }
      else p.vx = 0;
      break;
    case 'rush': {
      const speed = mv.fast ? 9 : mv.slow ? 4.5 : 6.5;
      p.move = { ...base, dmg: Math.round(11 * mult), hits: sup ? 6 : 1, every: 7, dur: sup ? 54 : 26, vx: speed, active: [3, sup ? 54 : 24], knock: !sup };
      setAnim(p, f, mv.spin ? 3 : 5, true); p.vx = 0;
      if (mv.spin) p.inv = 8;
      break;
    }
    case 'rise':
      p.move = { ...base, dmg: Math.round(13 * mult), dur: 40, active: [1, 20], knock: true, h: 'mid' };
      setAnim(p, f, 6, f.length > 1); p.vy = 9.6; p.vx = 2.2 * p.face; p.inv = 9;
      break;
    case 'flip':
      p.move = { ...base, dmg: Math.round(11 * mult), dur: 60, active: [4, 60], knock: false, h: 'high' };
      setAnim(p, f, 5, true);
      if (onGround(p)) { p.vy = 8; p.vx = 4.4 * p.face; } else { p.vy = Math.max(p.vy, 2); p.vx = 4 * p.face; }
      break;
    case 'multi':
      p.move = { ...base, dmg: Math.round(3 * mult), hits: sup ? 12 : 6, every: 5, dur: sup ? 70 : 36, active: [2, sup ? 70 : 36], vx: sup ? 2.6 : 0.6 };
      setAnim(p, f, 3, true); p.vx = 0;
      break;
    case 'reflect':
      p.move = { ...base, dmg: 6, dur: 34, active: [3, 30], reflect: true };
      setAnim(p, f, 6, true); p.vx = 0;
      m.fx.push({ e: mv.e, x: p.x + p.face * 30, y: p.y + 80, t: 0, life: 34, follow: p.side, scale: 1.4 });
      break;
    case 'warp':
      p.move = { ...base, dur: 26, warp: true };
      setAnim(p, f, 26); p.inv = 26; p.vx = 0;
      break;
  }
  p.anim.loop = p.anim.loop && mv.t !== 'proj';
}

function trySpecial(m, p, button) {
  if (!['idle', 'walk', 'crouch', 'jump', 'attack'].includes(p.state)) return false;
  if (p.state === 'attack' && p.st > 6) return false; // cancelar só no começo do golpe
  const air = !onGround(p);
  for (const mv of [...p.def.moves].sort((a, b) => b.c.length - a.c.length)) {
    if (!!mv.air !== air) continue;
    if (mv.super && p.power < 100) continue;
    if (matchCommand(p, mv.c, button, m.tick)) { startSpecial(m, p, mv); p.buf = []; p.presses = []; return true; }
  }
  return false;
}

function handleInput(m, p) {
  const inp = p.input || {};
  const dirs = dirLetters(inp, p.face);
  for (const l of dirs) if (!p.prevDirs.has(l)) p.buf.push({ l, t: m.tick });
  if (p.buf.length > 24) p.buf.splice(0, p.buf.length - 24);
  // carga para trás (comando Y)
  if (dirs.has('E')) p.chargeBack++; else { if (p.chargeBack >= 40) p.chargeEnd = m.tick; p.chargeBack = 0; }
  p.prevDirs = dirs;
  const pressed = BUTTONS.filter(b => inp[b] && !p.prevBtn[b]);
  for (const b of BUTTONS) p.prevBtn[b] = !!inp[b];
  for (const b of pressed) p.presses.push({ k: b === 'lp' || b === 'hp' ? 'P' : 'K', t: m.tick });
  if (p.presses.length > 12) p.presses.splice(0, p.presses.length - 12);

  const fwd = dirs.has('D'), bwd = dirs.has('E');
  p.blocking = bwd && (canAct(p) || p.state === 'block');

  if (pressed.length) {
    for (const b of pressed) if (trySpecial(m, p, b)) return;
    const b = pressed[0];
    if (p.state === 'jump' && !p.airAttack) { p.airAttack = true; startAir(m, p, b === 'lp' || b === 'hp' ? 'jp' : 'jk'); return; }
    if (canAct(p)) { startNormal(m, p, (dirs.has('B') ? 'c' : '') + b); return; }
  }
  if (!canAct(p)) return;
  if (dirs.has('C') && onGround(p)) {
    p.state = 'jump'; p.st = 0; p.airAttack = false; p.vy = JUMP_VY; p.vx = fwd ? JUMP_VX * p.face : bwd ? -JUMP_VX * p.face : 0;
    setAnim(p, fwd || bwd ? [...F.jumpUp, ...F.jtuck, ...F.jumpFwd] : [...F.jumpUp, ...F.jtuck, ...F.jumpUp], [10, 14, 30]);
    return;
  }
  if (dirs.has('B')) { if (p.state !== 'crouch') toState(p, 'crouch'); p.vx = 0; return; }
  if (fwd || bwd) { if (p.state !== 'walk') toState(p, 'walk'); p.vx = (fwd ? WALK : -BACK) * p.face; return; }
  if (p.state !== 'idle') toState(p, 'idle');
  p.vx = 0;
}

function startAir(m, p, key) {
  const n = NORMALS[key];
  p.move = { kind: 'normal', key, ...n }; p.hitIds.clear();
  setAnim(p, n.f, 40);
  emit(m, 'sfx', { name: 'swing' });
}

function knockDown(m, p, dir) {
  p.state = 'fall'; p.st = 0; p.move = null; p.vy = 6.5; p.vx = 3 * dir; setAnim(p, F.fly, 99);
}

function applyHit(m, att, def, mv, fromProj = false) {
  const blockable = def.blocking && onGround(def) && def.state !== 'attack' && def.state !== 'special';
  const lowOk = mv.h !== 'low' || def.crouching || def.state === 'crouch';
  const highOk = mv.h !== 'high' || !(def.state === 'crouch');
  const dir = fromProj ? Math.sign(mv.vx || att.face) : att.face;
  const wasCrouch = def.state === 'crouch' || !!def.input?.down;
  if (blockable && lowOk && highOk) {
    const chip = mv.chip ? Math.max(1, Math.round(mv.dmg * 0.18)) : 0;
    def.hp = Math.max(1, def.hp - chip);
    def.state = 'block'; def.st = 0; def.stun = Math.round((mv.stun || 14) * 0.7);
    setAnim(def, wasCrouch ? F.cblock : F.block, 99);
    def.vx = dir * (mv.push || 4) * 0.8;
    att.power = Math.min(100, att.power + 2);
    emit(m, 'sfx', { name: 'block' }); emit(m, 'spark', { x: def.x - dir * 14, y: (mv.y ?? 90), kind: 'block' });
    return false;
  }
  if (def.inv > 0) return false;
  const scale = Math.max(0.45, 1 - att.combo * 0.1);
  const dmg = Math.max(1, Math.round(mv.dmg * scale));
  def.hp = Math.max(0, def.hp - dmg);
  att.combo = att.comboT > 0 ? att.combo + 1 : 1; att.comboT = 70;
  att.power = Math.min(100, att.power + 5 + Math.round(mv.dmg / 3));
  def.power = Math.min(100, def.power + 3);
  def.flash = 6; def.lastHit = m.tick;
  emit(m, 'sfx', { name: mv.dmg >= 9 ? 'hitStrong' : 'hitLight' });
  emit(m, 'spark', { x: def.x - dir * 10, y: def.y + (mv.y ?? 90), kind: mv.dmg >= 9 ? 'strong' : 'light' });
  if (att.combo >= 2) emit(m, 'combo', { side: att.side, n: att.combo });
  if (def.hp <= 0 || mv.knock || !onGround(def)) { knockDown(m, def, dir); }
  else {
    def.state = 'hit'; def.st = 0; def.move = null; def.stun = mv.stun || 16; def.vx = dir * (mv.push || 4);
    setAnim(def, wasCrouch || mv.h === 'low' ? F.hit2 : F.hit, 99);
  }
  m.freeze = Math.max(m.freeze, mv.dmg >= 9 ? 5 : 3);
  return true;
}

function updateFighter(m, p, o) {
  p.st++;
  if (p.inv > 0) p.inv--;
  if (p.flash > 0) p.flash--;
  if (p.comboT > 0) { p.comboT--; if (!p.comboT) p.combo = 0; }
  // virar para o adversário quando possível
  if (canAct(p) && onGround(p)) p.face = o.x >= p.x ? 1 : -1;
  p.crouching = p.state === 'crouch' || (p.move?.crouch);

  if (m.phase === 'fight') handleInput(m, p);
  else if (canAct(p) && p.state !== 'idle') toState(p, 'idle');

  // estados com tempo
  if (p.state === 'attack' && p.move) {
    if (p.move.air) { /* termina quando cai */ }
    else if (p.anim.done) toState(p, p.move.crouch ? 'crouch' : 'idle');
  }
  if (p.state === 'jump' && p.move && p.move.air) {
    // golpe aéreo ativo durante o pulo
  }
  if (p.state === 'hit' || p.state === 'block') { if (--p.stun <= 0) toState(p, 'idle'); }
  if (p.state === 'down') {
    if (p.hp <= 0 && m.phase !== 'fight') { /* fica no chão */ }
    else if (p.st > 40) { p.state = 'getup'; p.st = 0; setAnim(p, F.getup, 16); p.inv = 24; }
  }
  if (p.state === 'getup' && p.st > 16) toState(p, 'idle');
  if (p.state === 'special' && p.move) runSpecial(m, p, o);
  if (p.state === 'win' && p.anim.done && p.st % 60 === 0) setAnim(p, p.def.win, 20);

  // física
  if (p.state === 'walk' || p.state === 'attack' || p.state === 'hit' || p.state === 'block' || p.state === 'idle' || p.state === 'crouch') {
    if (onGround(p)) { p.x += p.vx; if (p.state === 'hit' || p.state === 'block') p.vx *= 0.82; }
  }
  if (!onGround(p) || p.vy > 0) {
    p.x += p.vx; p.y += p.vy; p.vy -= GRAV;
    if (p.y <= 0) {
      p.y = 0; p.vy = 0;
      if (p.state === 'fall') { p.state = 'down'; p.st = 0; setAnim(p, F.down, 99); p.vx = 0; emit(m, 'sfx', { name: 'fall' }); }
      else if (p.state === 'jump' || (p.state === 'special' && ['flip', 'rise'].includes(p.move?.mv.t)) || p.state === 'attack' || p.state === 'special') {
        toState(p, 'idle'); p.vx = 0; p.airAttack = false;
      }
    }
  } else if (p.state === 'jump') { toState(p, 'idle'); }
  stepAnim(p);
  p.x = Math.max(28, Math.min(W - 28, p.x));
}

function runSpecial(m, p, o) {
  const mv = p.move.mv, s = p.move;
  if (mv.t === 'proj' && p.st === s.spawnAt) {
    const big = mv.big || s.sup;
    const vx = (s.sup ? 6.5 : 5.2) * p.face;
    m.projectiles.push({
      owner: p.side, x: p.x + p.face * 46, y: mv.ground ? 18 : (p.y + 88), vx, e: mv.e, t: 0,
      dmg: s.sup ? 26 : 10, hits: s.sup ? 4 : 1, every: 8, life: mv.pillar ? 70 : 160, r: big ? 34 : 18,
      pillar: !!mv.pillar, h: mv.low ? 'low' : 'mid', stun: 18, push: 5, chip: true, knock: s.sup,
      scale: big ? 1.5 : 1, hitCd: 0,
    });
    if (mv.pillar) { const pr = m.projectiles[m.projectiles.length - 1]; pr.vx = 0; pr.x = p.x + p.face * Math.max(60, Math.min(Math.abs(o.x - p.x), 170)); pr.y = 0; }
    emit(m, 'sfx', { name: 'projectile' });
  }
  if (mv.t === 'rush' || mv.t === 'multi') {
    if (onGround(p)) p.x += (s.vx || 0) * p.face;
  }
  if (s.warp && p.st === 13) { p.x = Math.max(40, Math.min(W - 40, o.x - o.face * 60)); p.face = o.x >= p.x ? 1 : -1; }
  // golpes do próprio corpo
  if (s.active && p.st >= s.active[0] && p.st <= s.active[1] && s.dmg) {
    const every = s.every || 999;
    if (s.hits > 1 && p.st % every === 0) p.hitIds.clear();
    if (!p.hitIds.has(o.side) && overlap(attackBox(p), hurtBox(o)) && o.state !== 'down') {
      p.hitIds.add(o.side);
      const hit = { dmg: s.dmg, stun: 14, push: s.hits > 1 ? 1.5 : 5, h: s.h, knock: s.knock && (s.hits <= 1 || p.st >= s.active[1] - every), chip: true, y: 90 };
      const landed = applyHit(m, p, o, hit);
      if (landed && mv.t === 'rush' && s.hits <= 1) { p.st = s.dur - 6; }
      if (s.sup && mv.e) m.fx.push({ e: mv.e, x: o.x, y: o.y + 80, t: 0, life: 18, scale: 1.2 });
    }
  }
  // reflexo: devolve projéteis
  if (s.reflect) for (const pr of m.projectiles) if (pr.owner !== p.side && Math.abs(pr.x - p.x) < 60) { pr.owner = p.side; pr.vx = -pr.vx; emit(m, 'sfx', { name: 'block' }); }
  if (p.st >= s.dur && (onGround(p) || mv.t === 'proj' || mv.t === 'warp' || mv.t === 'reflect' || mv.t === 'multi' || mv.t === 'rush')) {
    if (onGround(p)) toState(p, 'idle');
    else { p.state = 'jump'; p.airAttack = true; p.move = null; setAnim(p, F.jtuck, 99); }
  }
}

function updateProjectiles(m) {
  const P = m.projectiles;
  for (const pr of P) {
    pr.t++; pr.x += pr.vx; if (pr.hitCd > 0) pr.hitCd--;
    const o = m.players[1 - pr.owner];
    const box = pr.pillar ? { x0: pr.x - 30, x1: pr.x + 30, y0: 0, y1: 200 } : { x0: pr.x - pr.r, x1: pr.x + pr.r, y0: pr.y - pr.r, y1: pr.y + pr.r };
    if (pr.hits > 0 && !pr.hitCd && o.state !== 'down' && overlap(box, hurtBox(o))) {
      const att = m.players[pr.owner];
      applyHit(m, att, o, { ...pr, y: pr.y }, true);
      pr.hits--; pr.hitCd = pr.every;
      if (pr.hits <= 0 && !pr.pillar) pr.life = 0;
    }
  }
  // projéteis de lados opostos se anulam
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j];
    if (a.owner !== b.owner && !a.pillar && !b.pillar && Math.abs(a.x - b.x) < a.r + b.r && Math.abs(a.y - b.y) < 50) {
      a.life = b.life = 0; emit(m, 'spark', { x: (a.x + b.x) / 2, y: a.y, kind: 'strong' });
    }
  }
  m.projectiles = P.filter(pr => pr.t < pr.life && pr.x > -60 && pr.x < W + 60);
}

function separate(m) {
  const [a, b] = m.players;
  if (a.state === 'down' || b.state === 'down') return;
  const air = Math.abs(a.y - b.y) > 90;
  const d = b.x - a.x;
  if (!air && Math.abs(d) < MIN_GAP) {
    const push = (MIN_GAP - Math.abs(d)) / 2 * (d >= 0 ? 1 : -1);
    a.x -= push; b.x += push;
    a.x = Math.max(28, Math.min(W - 28, a.x)); b.x = Math.max(28, Math.min(W - 28, b.x));
  }
}

function checkNormals(m) {
  for (const p of m.players) {
    const o = m.players[1 - p.side];
    const mv = p.move;
    if (!mv || mv.kind !== 'normal') continue;
    const active = mv.air ? (p.state === 'jump' || p.state === 'attack') : (p.anim && p.anim.i === 1);
    if (!active || p.hitIds.has(o.side) || o.state === 'down' || o.state === 'fall') continue;
    if (overlap(attackBox(p), hurtBox(o))) { p.hitIds.add(o.side); applyHit(m, p, o, { ...mv, y: -(frameMeta(p, p.frame)?.ry ?? -90) }); }
  }
}

// ---- IA da CPU ------------------------------------------------------------------
export function cpuInput(m, side) {
  const p = m.players[side], o = m.players[1 - side];
  const inp = { left: false, right: false, up: false, down: false, lp: false, lk: false, hp: false, hk: false };
  if (m.phase !== 'fight') return inp;
  const lv = m.level; // 1 fácil, 2 normal, 3 difícil
  const ai = p.ai || (p.ai = { plan: null, t: 0, seq: [] });
  const fwdKey = p.face > 0 ? 'right' : 'left', backKey = p.face > 0 ? 'left' : 'right';
  if (ai.seq.length) { Object.assign(inp, ai.seq.shift()); return inp; }
  const dist = Math.abs(o.x - p.x);
  const threat = (o.state === 'attack' || o.state === 'special') && dist < 150;
  const proj = m.projectiles.some(pr => pr.owner !== side && Math.abs(pr.x - p.x) < 140 && Math.sign(p.x - pr.x) === Math.sign(pr.vx));
  if ((threat || proj) && rand(m) < 0.25 + lv * 0.17) {
    inp[backKey] = true; if (o.move?.h === 'low' || o.crouching) inp.down = true;
    if (proj && rand(m) < 0.25) { inp.up = true; inp[fwdKey] = true; }
    return inp;
  }
  if (--ai.t > 0 && ai.plan) { Object.assign(inp, ai.plan); return inp; }
  ai.t = 8 + Math.floor(rand(m) * (26 - lv * 5));
  ai.plan = {};
  const r = rand(m);
  const seqFor = (cmd, btn) => {
    const map = { B: { down: true }, D: { [fwdKey]: true }, E: { [backKey]: true }, C: { up: true } };
    const steps = [];
    let dirs = cmd.slice(0, -1).replace('Y', '');
    if (cmd[0] === 'Y') for (let i = 0; i < 44; i++) steps.push({ [backKey]: true });
    for (const c of dirs) { steps.push({ ...map[c] }); steps.push({ ...map[c] }); }
    steps.push({ ...(dirs ? map[dirs[dirs.length - 1]] : {}), [btn]: true });
    return steps;
  };
  const moves = p.def.moves.filter(mv => !mv.air && (!mv.super || p.power >= 100));
  if (p.power >= 100 && rand(m) < 0.4) {
    const sup = p.def.moves.find(mv => mv.super);
    if (sup && dist < 260) { ai.seq = seqFor(sup.c, sup.c.endsWith('K') ? 'hk' : 'hp'); return inp; }
  }
  if (dist > 220) {
    const pj = moves.find(mv => mv.t === 'proj' && !mv.super);
    if (pj && r < 0.12 + lv * 0.06) { ai.seq = seqFor(pj.c, pj.c.endsWith('K') ? 'lk' : 'lp'); return inp; }
    ai.plan = { [fwdKey]: true };
    if (r > 0.9) ai.plan.up = true;
  } else if (dist > 90) {
    if (r < 0.15 + lv * 0.05 && moves.length) {
      const mv = moves[Math.floor(rand(m) * moves.length)];
      if (mv.c.endsWith('R')) { ai.seq = Array.from({ length: 10 }, (_, i) => ({ [mv.c[0] === 'P' ? 'lp' : 'lk']: i % 2 === 0 })); return inp; }
      ai.seq = seqFor(mv.c, mv.c.endsWith('K') ? 'hk' : 'hp'); return inp;
    }
    ai.plan = r < 0.6 ? { [fwdKey]: true } : r < 0.75 ? { up: true, [fwdKey]: true } : {};
  } else {
    const btn = BUTTONS[Math.floor(rand(m) * 4)];
    if (r < 0.5 + lv * 0.1) { ai.seq = [{ [btn]: true, down: rand(m) < 0.35 }, {}]; ai.t = 6 + Math.floor(rand(m) * 14); ai.plan = {}; return inp; }
    if (r < 0.8) ai.plan = { [backKey]: true, down: rand(m) < 0.5 };
    else { const rise = moves.find(mv => mv.t === 'rise'); if (rise) { ai.seq = seqFor(rise.c, 'hp'); return inp; } }
  }
  Object.assign(inp, ai.plan);
  return inp;
}

// ---- passo principal -------------------------------------------------------------
export function step(m, inputs) {
  m.events = [];
  m.tick++; m.phaseT++;
  m.players.forEach((p, i) => { p.input = m.cpu[i] ? cpuInput(m, i) : (inputs?.[i] || {}); });
  if (m.freeze > 0) { m.freeze--; return m; }
  if (m.phase === 'intro' && m.phaseT === 1) emit(m, 'round', { n: m.round });
  if (m.phase === 'intro' && m.phaseT > 110) { m.phase = 'fight'; m.phaseT = 0; emit(m, 'fight'); }
  const [a, b] = m.players;
  updateFighter(m, a, b); updateFighter(m, b, a);
  checkNormals(m);
  updateProjectiles(m);
  separate(m);
  for (const f of m.fx) f.t++;
  m.fx = m.fx.filter(f => f.t < f.life);
  if (m.phase === 'fight') {
    if (m.phaseT % TPS === 0 && m.time > 0) m.time--;
    const ko = m.players.find(p => p.hp <= 0);
    if (ko || m.time <= 0) {
      let w = -1;
      if (ko) w = 1 - ko.side; else if (a.hp !== b.hp) w = a.hp > b.hp ? 0 : 1;
      m.roundWinner = w; m.phase = 'ko'; m.phaseT = 0;
      if (w >= 0) m.players[w].wins++;
      emit(m, ko ? 'ko' : 'timeup', { winner: w });
      if (ko) emit(m, 'sfx', { name: 'ko' });
    }
  } else if (m.phase === 'ko') {
    if (m.phaseT === 80 && m.roundWinner >= 0) {
      const w = m.players[m.roundWinner];
      if (onGround(w) && !['fall', 'down'].includes(w.state)) { w.state = 'win'; w.st = 0; w.move = null; w.vx = 0; setAnim(w, w.def.win, 20); emit(m, 'winPose', { side: w.side }); }
    }
    if (m.phaseT > 200) {
      const champ = m.players.find(p => p.wins >= m.rounds);
      if (champ) { m.phase = 'over'; m.winner = champ.side; m.phaseT = 0; emit(m, 'matchOver', { winner: champ.side }); }
      else { m.round++; resetRound(m); }
    }
  }
  return m;
}
