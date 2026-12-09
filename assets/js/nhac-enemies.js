// Lumi & Nox — inteligência dos inimigos (roda só no anfitrião).
// Todo inimigo segue o mesmo ciclo, com um "jeito" próprio por tipo:
//   patrulha → percebe (visão em cone + ouvido) → "!" → persegue → PREPARA (aviso) → ataca → recupera.
// O aviso é obrigatório: e.tele > 0 faz a criatura brilhar/encolher na tela antes de qualquer golpe,
// para o jogador sempre ter tempo de reagir. Inimigos que cercam usam um ângulo próprio (pelo id)
// em volta do alvo, para chegar espalhados e não em fila.
import { ENEMY } from './nhac-bestiary.js?v=20261211-01';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const GRAV = 28;

// contexto montado a cada passo: o motor entrega as ferramentas (K) para não haver dependência circular
function ctxFor(G, e, dt, list, P, K) {
  let near = null, nd = 1e9;
  for (const p of P) { if (p.bubble > 0) continue; const dd = Math.hypot(p.x - e.x, p.z - e.z) + Math.abs(p.y - e.y) * .5; if (dd < nd) { nd = dd; near = p; } }
  const dx = near ? near.x - e.x : 0, dz = near ? near.z - e.z : 0, l = Math.hypot(dx, dz) || 1;
  return { G, e, dt, list, P, K, d: ENEMY[e.t], near, nd, dx, dz, l };
}

// percepção: vê em cone na frente, ouve perto (ou longe, se o jogador corre/pisa/infla)
function perceive(c) {
  const { e, near, nd, d } = c;
  if (!near || nd > 13) { e.aware = Math.max(0, (e.aware || 0) - c.dt); return e.aware > 0; }
  const da = Math.abs(wrap(Math.atan2(c.dz, c.dx) - e.yaw));
  const sight = nd < (d.see || 7) && da < 1.15 && Math.abs(near.y - e.y) < 3.2;
  const hear = nd < 3.2 || (nd < 6.5 && (near.dashing || near.pound || near.puff || near.use));
  if (sight || hear) {
    if (!(e.aware > 0)) { e.alertT = .55; c.K.emit(c.G, { k: 'fx', fx: 'alert', x: e.x, y: e.y + d.h, z: e.z }); }
    e.aware = 4.5;
  } else e.aware = Math.max(0, (e.aware || 0) - c.dt);
  return e.aware > 0;
}
const face = (e, x, z, k = 1) => { e.yaw += wrap(Math.atan2(z - e.z, x - e.x) - e.yaw) * Math.min(1, k); };
// chão à frente? (não anda para o buraco)
const groundAhead = (c, wx, wz) => {
  const { e } = c, l = Math.hypot(wx, wz); if (!l || !e.ground) return true;
  return !!c.K.groundAt(c.list, e.x + wx / l * (e.r + .3), e.z + wz / l * (e.r + .3), e.y);
};
// vai até (tx,tz) com aceleração suave
function steer(c, tx, tz, sp) {
  const { e } = c, dx = tx - e.x, dz = tz - e.z, l = Math.hypot(dx, dz);
  if (l < .2) return [0, 0];
  const wx = dx / l * sp, wz = dz / l * sp;
  return groundAhead(c, wx, wz) ? [wx, wz] : [0, 0];
}
// patrulha de um lado para o outro em volta de casa (eixo e.pa), virando na beirada
function patrol(c) {
  const { e, d } = c, pa = e.pa || 0, ux = Math.cos(pa), uz = Math.sin(pa);
  const off = (e.x - e.hx) * ux + (e.z - e.hz) * uz;
  if (Math.abs(off) > (e.range || 2.6) && Math.sign(off) === e.dir) e.dir *= -1;
  let wx = ux * e.dir * d.sp * .7, wz = uz * e.dir * d.sp * .7;
  if (!groundAhead(c, wx, wz)) { e.dir *= -1; wx = -wx; wz = -wz; }
  face(e, e.x + wx, e.z + wz, c.dt * 8);
  return [wx, wz];
}
// ponto em volta do alvo (cerco)
const ringPoint = (c, rad) => { const a = c.e.id * 2.399 + c.G.t * .15; return [c.near.x + Math.cos(a) * rad, c.near.z + Math.sin(a) * rad]; };
// começa a preparar um golpe: o aviso aparece por "dur" segundos e depois "next" acontece
const windup = (e, dur, next) => { e.st = 'wind'; e.stT = dur; e.teleMax = dur; e.next = next; };
const hits = (c, p, x, z, rad, dy = 1.3) => p.bubble <= 0 && p.inv <= 0 && !p.stone && !p.dig && c.G.t > p.lock && Math.hypot(p.x - x, p.z - z) < rad + p.r && Math.abs(p.y - c.e.y) < dy;
function shoot(c, k, speed, extra = {}) {
  const { e, G } = c, a = e.yaw;
  G.proj.push({ id: G.nextId++, k, o: -1, x: e.x + Math.cos(a) * .55, y: e.y + (extra.y ?? .45), z: e.z + Math.sin(a) * .55, vx: Math.cos(a) * speed, vy: extra.vy || 0, vz: Math.sin(a) * speed, life: extra.life || 1.8, dmg: 1 });
}

// ---------- jeitos por tipo ----------
// cada um devolve a vontade de andar [wx, wz] (ou null quando já cuidou de tudo, como os voadores)
const BRAIN = {
  sombra(c) {
    const { e, near } = c;
    if (near?.pw === 'vela' && near.use && c.nd < 6) { e.st = 'flee'; return steer(c, e.x - c.dx, e.z - c.dz, c.d.sp * 1.3); } // foge da luz
    if (!perceive(c)) return patrol(c);
    face(c.e, near.x, near.z, c.dt * 6);
    const [tx, tz] = c.l > 2 ? ringPoint(c, .9) : [near.x, near.z];
    return steer(c, tx, tz, c.d.sp);
  },
  // atiradores: mantêm distância, avisam e atiram
  brasa(c) { return shooter(c, 4.5, .6, () => { shoot(c, 'fire', 6.5); c.K.emit(c.G, { k: 'fx', fx: 'fireball', x: c.e.x, z: c.e.z }); }, 2.6); },
  geada(c) {
    return shooter(c, 4.5, .7, () => {
      const y0 = c.e.yaw; for (const s of [-.3, 0, .3]) { c.e.yaw = y0 + s; shoot(c, 'shard', 6.5); } c.e.yaw = y0;
      c.K.emit(c.G, { k: 'fx', fx: 'shardshot', x: c.e.x, z: c.e.z });
    }, 3);
  },
  arqueiro(c) {
    const { e } = c;
    if (e.st === 'wind') { e.aimX = c.near?.x ?? e.aimX; e.aimZ = c.near?.z ?? e.aimZ; }
    return shooter(c, 7, .95, () => { shoot(c, 'arrow', 12, { life: 1.4 }); c.K.emit(c.G, { k: 'fx', fx: 'arrow', x: e.x, z: e.z }); }, 2.4, 3.5);
  },
  reflexo(c) { return shooter(c, 5, .75, () => { shoot(c, 'beam', 10, { life: 1.6 }); c.K.emit(c.G, { k: 'fx', fx: 'beam', x: c.e.x, z: c.e.z }); }, 2.8); },
  // rola em cima do jogador; bater na parede deixa tonto
  rocha(c) {
    const { e } = c;
    if (e.st === 'roll') {
      const wx = Math.cos(e.yaw) * 7, wz = Math.sin(e.yaw) * 7;
      for (const p of c.P) if (hits(c, p, e.x, e.z, e.r)) c.K.hurt(c.G, p, e.x, e.z, 1);
      if (e.stT <= 0 || !groundAhead(c, wx, wz)) { e.st = 'dizzy'; e.stT = 1.2; e.cd = 2; return [0, 0]; }
      return [wx, wz];
    }
    if (e.st === 'dizzy') return e.stT <= 0 ? ((e.st = 'walk'), [0, 0]) : [0, 0];
    if (!perceive(c)) return patrol(c);
    face(e, c.near.x, c.near.z, c.dt * 5);
    if (e.cd <= 0 && c.l < 8) windup(e, .7, 'roll');
    return [0, 0];
  },
  cavaleiro(c) {
    const { e } = c;
    if (e.st === 'atk') {
      const fx = Math.cos(e.yaw), fz = Math.sin(e.yaw);
      for (const p of c.P) if (hits(c, p, e.x + fx, e.z + fz, .7, 1.4)) c.K.hurt(c.G, p, e.x, e.z, 1);
      if (e.stT <= 0) { e.st = 'walk'; e.cd = 1.3; }
      return [0, 0];
    }
    if (!perceive(c)) return patrol(c);
    face(e, c.near.x, c.near.z, c.dt * 7);
    if (c.l < 1.7 && e.cd <= 0) { windup(e, .5, 'atk'); return [0, 0]; }
    const [tx, tz] = c.l > 2.4 ? ringPoint(c, 1.3) : [c.near.x, c.near.z];
    return c.l > 1.2 ? steer(c, tx, tz, c.d.sp) : [0, 0];
  },
  // lobo: rodeia, avisa (abaixa) e dá o bote; depois fica tonto. Com pouca vida, foge um pouco.
  lobo(c) {
    const { e } = c;
    if (e.st === 'lunge') {
      const wx = Math.cos(e.yaw) * 9, wz = Math.sin(e.yaw) * 9;
      for (const p of c.P) if (hits(c, p, e.x, e.z, e.r)) c.K.hurt(c.G, p, e.x, e.z, 1);
      if (e.stT <= 0 || !groundAhead(c, wx, wz)) { e.st = 'dizzy'; e.stT = .9; e.cd = 1.6; return [0, 0]; }
      return [wx, wz];
    }
    if (e.st === 'dizzy') { if (e.stT <= 0) e.st = 'walk'; return [0, 0]; }
    if (!perceive(c)) return patrol(c);
    if (e.hp < c.d.hp && e.fleeT > 0) { e.fleeT -= c.dt; face(e, e.x - c.dx, e.z - c.dz, c.dt * 8); return steer(c, e.x - c.dx, e.z - c.dz, c.d.sp); }
    face(e, c.near.x, c.near.z, c.dt * 8);
    if (c.l < 4.5 && e.cd <= 0) { windup(e, .55, 'lunge'); return [0, 0]; }
    // cerca: anda em volta do alvo a 3,5 m
    const [tx, tz] = ringPoint(c, 3.5);
    return steer(c, tx, tz, c.d.sp * .8);
  },
  // sineiro: lento e pesado; martelada no chão que solta uma onda (pule por cima)
  sineiro(c) {
    const { e } = c;
    if (!perceive(c)) return patrol(c);
    face(e, c.near.x, c.near.z, c.dt * 3);
    if (c.l < 2.8 && e.cd <= 0 && e.stun <= 0) { windup(e, .85, 'slam'); return [0, 0]; }
    return e.stun > 0 ? [0, 0] : steer(c, c.near.x, c.near.z, c.d.sp);
  },
  gosma(c) { return hopper(c, 1.1); },
  gosminha(c) { return hopper(c, .7); },
  // gatuno: com poder por perto, avisa e dá o bote para roubar; com o poder, foge
  gatuno(c) {
    const { e, near } = c;
    if (e.st === 'snatch') {
      const wx = Math.cos(e.yaw) * 9, wz = Math.sin(e.yaw) * 9;
      for (const p of c.P) if (p.pw && hits(c, p, e.x, e.z, e.r + .2)) { e.stolen = p.pw; c.K.emit(c.G, { k: 'steal', to: p.i }); c.K.emit(c.G, { k: 'fx', fx: 'steal', x: p.x, z: p.z, who: p.i }); e.st = 'run'; e.stT = 7; break; }
      if (e.st === 'snatch' && (e.stT <= 0 || !groundAhead(c, wx, wz))) { e.st = 'walk'; e.cd = 1.5; }
      return e.st === 'snatch' ? [wx, wz] : [0, 0];
    }
    if (!perceive(c)) return patrol(c);
    if (e.stolen || !near.pw) {
      // foge de quem chega perto (fica rindo de longe)
      if (c.l < 5) { face(e, e.x - c.dx, e.z - c.dz, c.dt * 8); return steer(c, e.x - c.dx, e.z - c.dz, c.d.sp * (e.stolen ? 1.1 : .8)); }
      face(e, near.x, near.z, c.dt * 6); return [0, 0];
    }
    face(e, near.x, near.z, c.dt * 8);
    if (c.l < 4 && e.cd <= 0) { windup(e, .45, 'snatch'); return [0, 0]; }
    return steer(c, near.x, near.z, c.d.sp * .7);
  },
};
function shooter(c, keep, tele, fire, cd, tooClose = 3) {
  const { e } = c;
  if (!perceive(c)) return patrol(c);
  face(e, c.near.x, c.near.z, c.dt * 6);
  if (e.cd <= 0 && c.l < (c.d.see || 8)) { e.fire = fire; windup(e, tele, 'fire'); e.cdNext = cd; return [0, 0]; }
  if (c.l < tooClose) return steer(c, e.x - c.dx, e.z - c.dz, c.d.sp * .8);
  if (c.l > keep + 1.5) return steer(c, c.near.x, c.near.z, c.d.sp * .6);
  return [0, 0];
}
function hopper(c, every) {
  const { e } = c;
  if (!perceive(c)) return patrol(c);
  face(e, c.near.x, c.near.z, c.dt * 6);
  if (e.ground && e.cd <= 0) { windup(e, .35, 'hop'); e.cdNext = every; }
  return e.ground ? [0, 0] : [Math.cos(e.yaw) * c.d.sp * 1.6, Math.sin(e.yaw) * c.d.sp * 1.6];
}

// fim do aviso: o golpe acontece
function release(c) {
  const { e, G, K, P } = c, nx = e.next; e.next = null; e.st = 'walk';
  if (nx === 'fire') { e.fire?.(); e.cd = e.cdNext || 2.5; }
  else if (nx === 'roll') { e.st = 'roll'; e.stT = 1.3; K.emit(G, { k: 'fx', fx: 'roll', x: e.x, z: e.z }); }
  else if (nx === 'atk') { e.st = 'atk'; e.stT = .25; K.emit(G, { k: 'fx', fx: 'slash', x: e.x, z: e.z }); }
  else if (nx === 'lunge') { e.st = 'lunge'; e.stT = .45; K.emit(G, { k: 'fx', fx: 'lunge', x: e.x, z: e.z }); }
  else if (nx === 'snatch') { e.st = 'snatch'; e.stT = .5; }
  else if (nx === 'hop') { e.vy = 7; e.ground = null; e.cd = e.cdNext || 1; }
  else if (nx === 'slam') {
    e.cd = 2.2; e.st = 'dizzy'; e.stT = .6;
    K.emit(G, { k: 'fx', fx: 'bellslam', x: e.x, z: e.z });
    G.proj.push({ id: G.nextId++, k: 'ring', o: -1, x: e.x, y: e.y, z: e.z, vx: 0, vy: 0, vz: 0, life: 2, rad: .8, sp: 6, max: 4.5, dmg: 1 });
    for (const p of P) if (hits(c, p, e.x, e.z, 1.4)) K.hurt(G, p, e.x, e.z, 1);
  }
}

// ---------- voadores ----------
function flyer(c) {
  const { e, G, K, P, d, near, nd, dt } = c;
  e.ph = (e.ph || Math.random() * 6) + dt;
  if (e.t === 'broto') {
    e.x = e.hx + Math.sin(e.ph * .9) * 2.2; e.z = e.hz + Math.sin(e.ph * .5) * 1.2; e.y = e.hy + Math.abs(Math.sin(e.ph * 1.8)) * .6;
    e.yaw = Math.cos(e.ph * .9) > 0 ? 0 : Math.PI;
    if (e.st === 'wind') { if (near) face(e, near.x, near.z); return; }
    if (near && nd < 7 && e.cd <= 0) { e.fire = () => { face(e, near.x, near.z); shoot(c, 'leafe', 5, { y: .3, life: 1.6 }); }; windup(e, .45, 'fire'); e.cdNext = 3; }
    return;
  }
  if (e.t === 'morcego') {
    // circula em volta de casa; ao ver alguém, para, treme (aviso) e mergulha; depois volta
    if (e.st === 'swoop') {
      e.x += Math.cos(e.yaw) * 8 * dt; e.z += Math.sin(e.yaw) * 8 * dt; e.y += (e.ty - e.y) * Math.min(1, dt * 5);
      for (const p of P) if (hits(c, p, e.x, e.z, e.r, 1)) K.hurt(G, p, e.x, e.z, 1);
      if (e.stT <= 0) { e.st = 'back'; e.cd = 2.2; }
      return;
    }
    if (e.st === 'back') { e.x += (e.hx - e.x) * Math.min(1, dt * 1.5); e.y += (e.hy - e.y) * Math.min(1, dt * 1.5); e.z += (e.hz - e.z) * Math.min(1, dt * 1.5); if (Math.hypot(e.hx - e.x, e.hz - e.z) < .5) e.st = 'walk'; return; }
    if (e.st === 'wind') { if (near) face(e, near.x, near.z); return; }
    e.x = e.hx + Math.sin(e.ph * .8) * 3; e.z = e.hz + Math.sin(e.ph * 1.6) * 1.6; e.y = e.hy + Math.sin(e.ph * 2.4) * .5;
    e.yaw = Math.cos(e.ph * .8) > 0 ? 0 : Math.PI;
    if (perceive(c) && nd < 7 && e.cd <= 0) { face(e, near.x, near.z); e.ty = near.y + .4; windup(e, .55, 'swoop'); }
    return;
  }
  if (e.t === 'pavio') {
    // flutua acima de quem viu e pinga cera (a marca no chão mostra onde cai)
    e.y = (e.ty ?? e.hy) + Math.sin(e.ph * 2) * .25;
    if (e.st === 'wind') return;
    if (perceive(c) && near) {
      e.ty = Math.max(e.hy, near.y + 2.4);
      const tx = near.x - c.dx / c.l * 1.2, tz = near.z - c.dz / c.l * 1.2;
      e.x += clamp(tx - e.x, -1, 1) * d.sp * dt; e.z += clamp(tz - e.z, -1, 1) * d.sp * dt; face(e, near.x, near.z, dt * 4);
      if (e.cd <= 0 && c.l < 3) { e.fire = () => { G.proj.push({ id: G.nextId++, k: 'wax', o: -1, x: near.x, y: e.y, z: near.z, vx: 0, vy: -1, vz: 0, life: 3, dmg: 1, mark: true }); }; windup(e, .6, 'fire'); e.cdNext = 2.2; }
    } else { e.ty = e.hy; e.x += (e.hx + Math.sin(e.ph * .6) * 1.5 - e.x) * Math.min(1, dt); }
    return;
  }
  // fagulha: flutua e dá choque perto (o aviso é ela crescer e piscar)
  e.y = e.hy + Math.sin(e.ph * 2) * .3;
  if (e.st === 'wind') return;
  if (near && nd < 2.6 && e.cd <= 0) { windup(e, .75, 'zap'); return; }
  if (near && nd < 7) { if (c.l > 1.5) { e.x += c.dx / c.l * d.sp * dt * .6; e.z += c.dz / c.l * d.sp * dt * .6; } e.yaw = Math.atan2(c.dz, c.dx); }
}

export function stepEnemy(G, e, dt, list, P, K) {
  const d = ENEMY[e.t];
  e.hurt = Math.max(0, e.hurt - dt); e.cd -= dt; e.stT -= dt; e.stun = Math.max(0, (e.stun || 0) - dt); e.alertT = Math.max(0, (e.alertT || 0) - dt);
  e.dashing = false;
  if (e.pulled > 0) { e.pulled -= dt; return; }
  const c = ctxFor(G, e, dt, list, P, K);
  // aviso acabou → golpe
  if (e.st === 'wind' && e.stT <= 0) {
    if (e.next === 'zap') {
      e.st = 'walk'; e.cd = 2.6; K.emit(G, { k: 'fx', fx: 'zap', x: e.x, z: e.z });
      for (const p of P) if (p.bubble <= 0 && Math.hypot(p.x - e.x, p.z - e.z) < 2.3 && Math.abs(p.y - e.y) < 2) K.hurt(G, p, e.x, e.z, 1);
    } else if (e.next === 'swoop') { e.st = 'swoop'; e.stT = .7; K.emit(G, { k: 'fx', fx: 'swoop', x: e.x, z: e.z }); }
    else release(c);
  }
  e.tele = e.st === 'wind' ? clamp(1 - e.stT / (e.teleMax || 1), 0, 1) : 0;
  if (d.fly) { flyer(c); return; }
  let wx = 0, wz = 0;
  if (e.hurt > 0) { wx = e.vx; wz = e.vz; e.vx *= .85; e.vz *= .85; }
  else if (e.t === 'toupeira') { const r = mole(c); if (!r) return; [wx, wz] = r; }
  else if (e.st === 'wind' || e.alertT > 0) { if (c.near) face(e, c.near.x, c.near.z, dt * 8); }
  else if (e.stun > 0 && d.tough) { /* atordoado: parado, dá para sugar */ }
  else [wx, wz] = (BRAIN[e.t] || BRAIN.sombra)(c);
  // tremida de passo: quem anda balança (o desenho usa e.mv)
  e.mv = Math.hypot(wx, wz);
  e.vy = Math.max(e.vy - GRAV * dt, -20);
  const res = K.moveActor(G, e, wx * dt, e.vy * dt, wz * dt, list);
  if (res.ground) { e.vy = 0; e.ground = res.ground; } else e.ground = null;
  if ((res.hitX || res.hitZ) && e.hurt <= 0) { e.dir *= -1; if (e.st === 'roll' || e.st === 'lunge') { e.st = 'dizzy'; e.stT = 1.2; K.emit(G, { k: 'fx', fx: 'bonk', x: e.x, z: e.z }); } }
  if (e.y < -14) e.dead = true;
}

// cavuco: anda por baixo da terra até você e sai de surpresa (o monte de terra é o aviso)
function mole(c) {
  const { e, G, K, P, near, nd, dt } = c;
  if (e.st === 'under') {
    if (near && nd < 8) { if (c.l > .6) { e.x += c.dx / c.l * 2.2 * dt; e.z += c.dz / c.l * 2.2 * dt; } }
    if (e.stT <= 0) { e.st = 'walk'; e.cd = 2.4; K.emit(G, { k: 'fx', fx: 'pop', x: e.x, z: e.z, y: e.y }); for (const p of P) if (c.G.t > p.lock && p.bubble <= 0 && p.inv <= 0 && !p.stone && Math.hypot(p.x - e.x, p.z - e.z) < 1.2 && Math.abs(p.y - e.y) < 1) K.hurt(G, p, e.x, e.z, 1); }
    e.vy = 0; return null;
  }
  if (near && nd < 7 && e.cd <= 0) { e.st = 'under'; e.stT = 1.6; K.emit(G, { k: 'fx', fx: 'dig', x: e.x, z: e.z, y: e.y }); return null; }
  return patrol(c);
}
