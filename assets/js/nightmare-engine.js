export const WIDTH = 1320;
export const HEIGHT = 880;
export const WAVES = 5;
export const RESCUE = { x: 653, y: 708, radius: 85 };
export const OBSTACLES = [
  { x: 70, y: 80, w: 360, h: 196, kind: 'depot' },
  { x: 855, y: 66, w: 380, h: 172, kind: 'garage' },
  { x: 100, y: 603, w: 252, h: 169, kind: 'office' },
  { x: 1012, y: 620, w: 225, h: 160, kind: 'garage' },
  { x: 466, y: 288, w: 99, h: 89, kind: 'cargo' },
  { x: 764, y: 430, w: 117, h: 57, kind: 'car' },
  { x: 339, y: 444, w: 95, h: 62, kind: 'barrier' },
  { x: 930, y: 327, w: 116, h: 44, kind: 'cargo' },
];
export const MONSTERS = {
  comum: { hp: 2, speed: 88, radius: 15, damage: 11, color: '#aab87a' },
  bruto: { hp: 7, speed: 57, radius: 24, damage: 25, color: '#d88765' },
  vulto: { hp: 3, speed: 146, radius: 12, damage: 14, color: '#aad2ff' },
};
const GATES = [[35, 365], [665, 36], [1280, 473], [405, 844], [930, 843], [1258, 286]];
const SUPPLIES = [[134, 382], [277, 318], [1100, 435], [813, 256], [490, 645], [897, 727], [1238, 556], [638, 512]];
const PLAYER_COLORS = ['#ffd18a', '#89e4d2', '#a9c4ff', '#f6a5c5'];
const EMPTY_INPUT = { x: 0, y: 0, angle: 0, fire: false, use: false, light: true };
const TAU = Math.PI * 2;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const finite = value => typeof value === 'number' && Number.isFinite(value) ? value : 0;

export function cleanInput(value) {
  const x = clamp(finite(value?.x), -1, 1), y = clamp(finite(value?.y), -1, 1);
  const length = Math.max(1, Math.hypot(x, y));
  return { x: x / length, y: y / length, angle: finite(value?.angle) % TAU,
    fire: value?.fire === true, use: value?.use === true, light: value?.light !== false };
}

function blocked(x, y, radius) {
  if (x < radius + 13 || x > WIDTH - radius - 13 || y < radius + 13 || y > HEIGHT - radius - 13) return true;
  return OBSTACLES.some(b => Math.hypot(x - clamp(x, b.x, b.x + b.w), y - clamp(y, b.y, b.y + b.h)) < radius);
}

export function move(actor, x, y, radius = 14) {
  if (!blocked(actor.x + x, actor.y, radius)) actor.x += x;
  if (!blocked(actor.x, actor.y + y, radius)) actor.y += y;
}

function clearLine(from, to, radius = 2) {
  const steps = Math.ceil(distance(from, to) / 11);
  for (let i = 1; i < steps; i++) {
    if (blocked(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps, radius)) return false;
  }
  return true;
}

// Shared navigation grid lets the monsters use the alleys when a building blocks a survivor.
const GRID = 40;
const COLS = Math.floor(WIDTH / GRID), ROWS = Math.floor(HEIGHT / GRID);
const cellAt = (x, y) => clamp(Math.floor(y / GRID), 0, ROWS - 1) * COLS + clamp(Math.floor(x / GRID), 0, COLS - 1);
const cellCenter = index => ({ x: (index % COLS + .5) * GRID, y: (Math.floor(index / COLS) + .5) * GRID });
function neighbors(index) {
  const x = index % COLS, y = Math.floor(index / COLS);
  return [x > 0 ? index - 1 : -1, x + 1 < COLS ? index + 1 : -1, y > 0 ? index - COLS : -1, y + 1 < ROWS ? index + COLS : -1].filter(i => i >= 0);
}
function flowField(goal, radius) {
  const distances = new Int16Array(COLS * ROWS).fill(-1);
  const queue = [goal]; distances[goal] = 0;
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index];
    for (const other of neighbors(current)) {
      const p = cellCenter(other);
      if (distances[other] !== -1 || blocked(p.x, p.y, radius)) continue;
      distances[other] = distances[current] + 1;
      queue.push(other);
    }
  }
  return distances;
}

function newPlayer(entry, slot) {
  return { id: entry.id, name: entry.name, color: PLAYER_COLORS[slot], x: 592 + slot * 39, y: 628 + (slot % 2) * 26,
    angle: -Math.PI / 2, hp: 100, ammo: 32, syringes: 1, status: 'alive', light: true,
    cooldown: 0, actionCooldown: 0, interact: 0, bleed: 0, rescued: false, carrying: '' };
}

export function createNightmare(team) {
  const state = { phase: 'preparing', round: 0, timer: 5, clock: 0, players: team.map(newPlayer),
    enemies: [], loot: [], shots: [], queued: 0, spawned: 0, nextSpawn: 0, event: '', kills: 0 };
  const navCache = new Map();
  let nextId = 0;

  function giveSupplies() {
    state.loot = state.loot.filter(item => item.kind === 'badge');
    for (let i = 0; i < 5; i++) {
      const [x, y] = SUPPLIES[(state.round * 3 + i) % SUPPLIES.length];
      state.loot.push({ id: ++nextId, kind: i < 3 ? 'ammo' : i === 3 ? 'syringe' : 'medkit', x, y });
    }
  }
  giveSupplies();

  function startWave() {
    state.phase = 'wave'; state.round++;
    const alive = state.players.filter(p => p.status === 'alive').length;
    state.queued = 4 + state.round * 2 + (alive - 1) * 2;
    state.spawned = 0; state.nextSpawn = .4;
    state.event = `Onda ${state.round} começou.`;
  }

  function spawn() {
    const index = state.spawned++;
    const [x, y] = GATES[(state.round + index * 5) % GATES.length];
    const kind = state.round >= 3 && index % 5 === 2 ? 'vulto' : state.round >= 2 && index % 4 === 1 ? 'bruto' : 'comum';
    state.enemies.push({ id: ++nextId, kind, x, y, hp: MONSTERS[kind].hp, cooldown: 0, hit: 0 });
    state.queued--;
    state.nextSpawn = Math.max(.6, 1.4 - state.round * .14);
  }

  function eliminate(player) {
    player.status = 'dead'; player.bleed = 0; player.interact = 0;
    state.loot.push({ id: ++nextId, kind: 'badge', x: player.x, y: player.y, owner: player.id });
    if (player.carrying) {
      state.loot.push({ id: ++nextId, kind: 'badge', x: player.x + 10, y: player.y + 10, owner: player.carrying });
      player.carrying = '';
    }
    state.event = `${player.name} precisa de resgate. Leve o crachá até a van.`;
  }

  function down(player) {
    player.hp = 0; player.status = 'down'; player.bleed = 22; player.interact = 0;
    state.event = `${player.name} caiu. Alguém precisa reanimar.`;
  }

  function shoot(player) {
    player.ammo--; player.cooldown = .24;
    const aim = { x: Math.cos(player.angle), y: Math.sin(player.angle) };
    let hit = null, length = 320;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const dx = enemy.x - player.x, dy = enemy.y - player.y;
      const along = dx * aim.x + dy * aim.y;
      if (along < 0 || along > length || Math.abs(dx * aim.y - dy * aim.x) > MONSTERS[enemy.kind].radius + 8) continue;
      if (clearLine(player, enemy)) { hit = enemy; length = along; }
    }
    for (let offset = 17; offset < length; offset += 10) {
      if (blocked(player.x + aim.x * offset, player.y + aim.y * offset, 2)) { length = offset; hit = null; break; }
    }
    state.shots.push({ id: ++nextId, x: player.x, y: player.y, angle: player.angle, length, ttl: .14 });
    if (!hit) return;
    hit.hp--; hit.hit = .15;
    if (hit.hp === 0) {
      state.kills++;
      if (state.kills % 4 === 0) state.loot.push({ id: ++nextId, kind: 'ammo', x: hit.x, y: hit.y });
    }
  }

  function interact(player, dt) {
    const ally = state.players.find(p => p.status === 'down' && distance(p, player) < 51);
    if (ally && player.syringes && clearLine(player, ally)) {
      player.interact += dt;
      if (player.interact < 1.25) return;
      ally.status = 'alive'; ally.hp = 52; ally.bleed = 0;
      player.syringes--; player.interact = 0;
      state.event = `${player.name} reanimou ${ally.name}.`;
      return;
    }
    player.interact = 0;
    if (player.actionCooldown > 0) return;
    if (player.carrying && distance(player, RESCUE) < RESCUE.radius) {
      const rescued = state.players.find(p => p.id === player.carrying);
      if (rescued) { rescued.rescued = true; state.event = `${rescued.name} volta no fim da onda.`; }
      player.carrying = ''; player.actionCooldown = .4;
      return;
    }
    const item = state.loot.filter(item => distance(item, player) < 43 && clearLine(player, item)).sort((a, b) => distance(a, player) - distance(b, player))
      .find(item => item.kind === 'ammo' && player.ammo < 72 || item.kind === 'syringe' && player.syringes < 3 ||
        item.kind === 'medkit' && player.hp < 100 || item.kind === 'badge' && !player.carrying);
    if (!item) return;
    if (item.kind === 'ammo') player.ammo = Math.min(72, player.ammo + 20);
    if (item.kind === 'syringe') player.syringes++;
    if (item.kind === 'medkit') player.hp = Math.min(100, player.hp + 40);
    if (item.kind === 'badge') { player.carrying = item.owner; state.event = 'Crachá recolhido. Volte à van de resgate.'; }
    state.loot = state.loot.filter(entry => entry !== item); player.actionCooldown = .4;
  }

  function steer(enemy, target, kind, dt) {
    let goal = target;
    if (!clearLine(enemy, target, kind.radius + 2)) {
      const targetCell = cellAt(target.x, target.y), current = cellAt(enemy.x, enemy.y), cacheKey = `${kind.radius}:${targetCell}`;
      if (navCache.size > 48) navCache.clear();
      if (!navCache.has(cacheKey)) navCache.set(cacheKey, flowField(targetCell, kind.radius));
      const field = navCache.get(cacheKey);
      const options = neighbors(current).filter(index => field[index] >= 0).sort((a, b) => field[a] - field[b]);
      if (options.length) goal = cellCenter(options[0]);
    }
    const range = distance(enemy, goal);
    if (range > 1) move(enemy, (goal.x - enemy.x) / range * kind.speed * dt, (goal.y - enemy.y) / range * kind.speed * dt, kind.radius);
  }

  function nextWave() {
    state.phase = state.round >= WAVES ? 'won' : 'intermission';
    state.timer = 12;
    for (const p of state.players) {
      if (p.rescued) Object.assign(p, { x: RESCUE.x, y: RESCUE.y - 55, status: 'alive', hp: 60, ammo: 25, syringes: 0, rescued: false });
      if (p.status === 'alive') { p.hp = Math.min(100, p.hp + 14); p.ammo = Math.min(72, p.ammo + 10); }
    }
    giveSupplies();
    state.event = state.phase === 'won' ? 'A equipe sobreviveu à madrugada.' : 'A onda acabou. Aproveite para recolher suprimentos e reanimar a equipe.';
  }

  function step(dt, inputs = new Map(), present = null) {
    if (state.phase === 'won' || state.phase === 'lost') return;
    dt = clamp(finite(dt), 0, .08); state.clock += dt;
    for (const shot of state.shots) shot.ttl -= dt;
    state.shots = state.shots.filter(shot => shot.ttl > 0);
    for (const p of state.players) {
      if (present && !present.has(p.id) && p.status !== 'dead') { eliminate(p); continue; }
      if (p.status === 'down') { p.bleed -= dt; if (p.bleed <= 0) eliminate(p); continue; }
      if (p.status !== 'alive') continue;
      const input = inputs.has(p.id) ? cleanInput(inputs.get(p.id)) : { ...EMPTY_INPUT, light: p.light, angle: p.angle };
      p.angle = input.angle; p.light = input.light;
      move(p, input.x * 184 * dt, input.y * 184 * dt);
      p.cooldown -= dt; p.actionCooldown -= dt;
      if (input.fire && p.cooldown <= 0 && p.ammo > 0 && state.phase === 'wave') shoot(p);
      if (input.use) interact(p, dt); else p.interact = 0;
    }
    const living = state.players.filter(p => p.status === 'alive');
    if (!living.length) { state.phase = 'lost'; state.event = 'O último sobrevivente caiu.'; return; }
    if (state.phase !== 'wave') {
      state.timer -= dt;
      if (state.timer <= 0) {
        if (state.phase === 'intermission') for (const p of state.players.filter(p => p.rescued)) {
          Object.assign(p, { x: RESCUE.x, y: RESCUE.y - 55, status: 'alive', hp: 60, ammo: 25, syringes: 0, rescued: false });
        }
        startWave();
      }
      return;
    }
    state.nextSpawn -= dt;
    if (state.queued && state.nextSpawn <= 0) spawn();
    state.enemies = state.enemies.filter(enemy => enemy.hp > 0);
    for (const enemy of state.enemies) {
      const type = MONSTERS[enemy.kind];
      const target = living.reduce((best, p) => p.status === 'alive' && (!best || distance(enemy, p) < distance(enemy, best)) ? p : best, null);
      if (!target) break;
      enemy.cooldown -= dt; enemy.hit -= dt;
      if (distance(enemy, target) > type.radius + 16) steer(enemy, target, type, dt);
      else if (enemy.cooldown <= 0 && clearLine(enemy, target)) {
        enemy.cooldown = 1.05; target.hp -= type.damage;
        if (target.hp <= 0) down(target);
      }
    }
    if (!state.queued && !state.enemies.length) nextWave();
  }

  return { state, step };
}
