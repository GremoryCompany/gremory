export const WIDTH = 1680;
export const HEIGHT = 1120;
export const WAVES = 5;
export const WORLD_SCALE = .036;
export const EYE_HEIGHT = 1.62;
export const MAX_PITCH = 1.05;
export const MAGAZINE_SIZE = 10;
export const RELOAD_DURATION = 1.08;
export const RESCUE = { x: 653, y: 708, radius: 85 };
export const ARMORY = {
  pistol: { name: 'Pistola', capacity: MAGAZINE_SIZE, reload: RELOAD_DURATION, interval: .24, range: 320, damage: 1, reserve: 32, refill: 20, limit: 72, spread: [0] },
  shotgun: { name: 'Escopeta', capacity: 5, reload: 1.62, interval: .69, range: 238, damage: 1, reserve: 14, refill: 8, limit: 32, spread: [-.085,-.04,0,.04,.085] },
  carbine: { name: 'Carabina', capacity: 18, reload: 1.42, interval: .13, range: 425, damage: 1, reserve: 36, refill: 24, limit: 90, spread: [0] },
};
const weaponOrder = Object.keys(ARMORY);
export const CHECKPOINT = { x: 100, y: 603, w: 252, h: 169, door: 235, opening: 78 };
const WALL = 8;
export const OBSTACLES = [
  { x: 70, y: 80, w: 360, h: 196, kind: 'depot' },
  { x: 855, y: 66, w: 380, h: 172, kind: 'garage' },
  { x: CHECKPOINT.x, y: CHECKPOINT.y, w: CHECKPOINT.door-CHECKPOINT.opening/2-CHECKPOINT.x, h: WALL, kind: 'checkpointWall' },
  { x: CHECKPOINT.door+CHECKPOINT.opening/2, y: CHECKPOINT.y, w: CHECKPOINT.x+CHECKPOINT.w-CHECKPOINT.door-CHECKPOINT.opening/2, h: WALL, kind: 'checkpointWall' },
  { x: CHECKPOINT.x, y: CHECKPOINT.y+CHECKPOINT.h-WALL, w: CHECKPOINT.w, h: WALL, kind: 'checkpointWall' },
  { x: CHECKPOINT.x, y: CHECKPOINT.y+WALL, w: WALL, h: CHECKPOINT.h-WALL*2, kind: 'checkpointWall' },
  { x: CHECKPOINT.x+CHECKPOINT.w-WALL, y: CHECKPOINT.y+WALL, w: WALL, h: CHECKPOINT.h-WALL*2, kind: 'checkpointWall' },
  { x: 111, y: 648, w: 55, h: 51, kind: 'checkpointDesk' },
  { x: 1012, y: 620, w: 225, h: 160, kind: 'garage' },
  { x: 466, y: 288, w: 99, h: 89, kind: 'cargo' },
  { x: 764, y: 430, w: 117, h: 57, kind: 'car' },
  { x: 339, y: 444, w: 95, h: 62, kind: 'barrier' },
  { x: 930, y: 327, w: 116, h: 44, kind: 'cargo' },
  { x: 609, y: 732, w: 88, h: 48, kind: 'van' },
  { x: 1370, y: 90, w: 245, h: 200, kind: 'substation' },
  { x: 1470, y: 410, w: 128, h: 75, kind: 'cargo' },
  { x: 1315, y: 660, w: 252, h: 135, kind: 'garage' },
  { x: 960, y: 935, w: 312, h: 113, kind: 'depot' },
  { x: 415, y: 920, w: 170, h: 88, kind: 'cargo' },
  { x: 691, y: 890, w: 95, h: 60, kind: 'car' },
  { x: 1340, y: 910, w: 86, h: 60, kind: 'barrier' },
];
export const MONSTERS = {
  comum: { hp: 2, speed: 88, radius: 15, damage: 11, height: 1.91, color: '#7b815c', windup: .32, recover: .73, reach: 33 },
  bruto: { hp: 7, speed: 57, radius: 24, damage: 25, height: 2.64, color: '#8b4d3e', windup: .71, recover: 1.1, reach: 55 },
  vulto: { hp: 3, speed: 146, radius: 12, damage: 14, height: 2.26, color: '#495d6a', windup: .42, recover: .62, reach: 58 },
};
const GATES = [[35,365], [665,36], [1625,505], [409,1072], [1510,1049], [1290,254], [875,1067], [1477,606]];
const SUPPLIES = [[134,382], [277,318], [1100,435], [813,256], [490,645], [251,705], [1238,556], [638,512],
  [1451,335], [1532,578], [1419,850], [808,980], [324,1001]];
const PLAYER_COLORS = ['#ffd18a', '#89e4d2', '#a9c4ff', '#f6a5c5'];
const EMPTY_INPUT = { x: 0, y: 0, angle: 0, pitch: 0, reload: false, fire: false, use: false, light: true };
const TAU = Math.PI * 2;
const AIM_MARKER = 4;
const YAW_STEPS = 4096;
const PITCH_STEPS = 512;
const AIM_STEPS = YAW_STEPS * PITCH_STEPS;
const ACTIONS = ['reload','swap','jump','sprint','adrenaline','bandage','kit'];
const ACTION_STEPS = 2 ** ACTIONS.length;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const finite = value => typeof value === 'number' && Number.isFinite(value) ? value : 0;

// The room rules accept one angle in [-7, 7]. Keep the original aim encoding when no new action is held.
export function packAim(yaw, pitch, reload = false, actions = {}) {
  const turn = ((finite(yaw) + Math.PI) % TAU + TAU) % TAU;
  const row = Math.floor(turn / TAU * YAW_STEPS);
  const column = Math.round((clamp(finite(pitch), -MAX_PITCH, MAX_PITCH) / MAX_PITCH + 1) / 2 * (PITCH_STEPS - 1));
  const aim = row * PITCH_STEPS + column;
  const flags = ACTIONS.reduce((value, action, index) => value + Number(action === 'reload' ? reload : Boolean(actions[action])) * 2 ** index, 0);
  return flags > 1 ? -7+(flags*AIM_STEPS+aim)/(ACTION_STEPS*AIM_STEPS) : AIM_MARKER+flags+aim/AIM_STEPS;
}

function unpackAim(value) {
  const angle = finite(value?.angle);
  const decode = index => ({
    angle: Math.floor(index / PITCH_STEPS) / YAW_STEPS * TAU - Math.PI,
    pitch: (index % PITCH_STEPS / (PITCH_STEPS - 1) * 2 - 1) * MAX_PITCH,
  });
  if (angle >= -7 && angle < -6) {
    const packed = Math.floor((angle+7)*ACTION_STEPS*AIM_STEPS);
    const flags = Math.floor(packed/AIM_STEPS);
    const actions = Object.fromEntries(ACTIONS.filter((_,index)=>flags&(1<<index)).map(action=>[action,true]));
    return {...decode(packed%AIM_STEPS),reload:false,...actions};
  }
  if (angle >= AIM_MARKER && angle < AIM_MARKER + 2) {
    const reload = angle >= AIM_MARKER + 1;
    const index = Math.floor((angle - AIM_MARKER - Number(reload)) * YAW_STEPS * PITCH_STEPS);
    return { ...decode(index), reload };
  }
  return { angle: angle % TAU, pitch: clamp(finite(value?.pitch), -MAX_PITCH, MAX_PITCH), reload: value?.reload === true,
    ...Object.fromEntries(ACTIONS.slice(1).filter(action=>value?.[action]===true).map(action=>[action,true])) };
}

export function movementFromView(strafe, forward, yaw) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return { x: cos * forward - sin * strafe, y: sin * forward + cos * strafe };
}

export function cleanInput(value) {
  const x = clamp(finite(value?.x), -1, 1), y = clamp(finite(value?.y), -1, 1);
  const length = Math.max(1, Math.hypot(x, y));
  return { x: x / length, y: y / length, ...unpackAim(value),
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

export function clearLine(from, to, radius = 2) {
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
    angle: -Math.PI / 2, pitch: 0, hp: 100, ammo: 32, magazine: MAGAZINE_SIZE, reloadTime: 0, syringes: 1, status: 'alive', light: true,
    cooldown: 0, drawTime: 0, swapHeld: false, weapon: 'pistol',
    stowed: { shotgun: {ammo:ARMORY.shotgun.reserve,magazine:ARMORY.shotgun.capacity},
      carbine: {ammo:ARMORY.carbine.reserve,magazine:ARMORY.carbine.capacity} },
    actionCooldown: 0, interact: 0, bleed: 0, rescued: false, carrying: '',
    jumpHeight:0, verticalSpeed:0, sprint:false, stamina:1, boost:0, bandages:1, kits:1, medCooldown:0 };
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
      state.loot.push({ id: ++nextId, kind: ['ammo','ammo','bandage','syringe','medkit'][i], x, y });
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
    state.enemies.push({ id: ++nextId, kind, x, y, hp: MONSTERS[kind].hp, cooldown: 0, hit: 0, windup: 0, facing: 0, strike: 0 });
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
    player.hp = 0; player.status = 'down'; player.bleed = 22; player.interact = 0; player.jumpHeight=0; player.verticalSpeed=0; player.sprint=false;
    state.event = `${player.name} caiu. Alguém precisa reanimar.`;
  }

  function trace(player, angle, maxDistance) {
    const aim = { x: Math.cos(angle), y: Math.sin(angle) };
    const rise = Math.tan(player.pitch) * WORLD_SCALE;
    const origin = EYE_HEIGHT+player.jumpHeight;
    let hit = null, length = rise < 0 ? Math.min(maxDistance, origin / -rise) : maxDistance;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const dx = enemy.x - player.x, dy = enemy.y - player.y;
      const along = dx * aim.x + dy * aim.y;
      const height = origin + along * rise, shape = MONSTERS[enemy.kind];
      if (along < 0 || along > length || height < .18 || height > shape.height || Math.abs(dx * aim.y - dy * aim.x) > shape.radius + 4) continue;
      if (clearLine(player, enemy)) { hit = enemy; length = along; }
    }
    for (let offset = 17; offset < length; offset += 10) {
      if (blocked(player.x + aim.x * offset, player.y + aim.y * offset, 2)) { length = offset; hit = null; break; }
    }
    return {hit,length};
  }

  function shoot(player, weapon) {
    player.ammo--; player.magazine--; player.cooldown = weapon.interval;
    const pellets = weapon.spread.map(offset => trace(player,player.angle+offset,weapon.range));
    const impact = pellets.some(pellet => pellet.hit);
    const length = pellets[Math.floor(pellets.length/2)].length;
    state.shots.push({ id: ++nextId, owner: player.id, x: player.x, y: player.y, angle: player.angle, pitch: player.pitch,
      length, height:EYE_HEIGHT+player.jumpHeight, ttl: .19, weapon: player.weapon, impact });
    for (const {hit} of pellets) {
      if (!hit || hit.hp <= 0) continue;
      hit.hp = Math.max(0,hit.hp - weapon.damage); hit.hit = .19;
      if (hit.hp === 0) {
        state.kills++;
        if (state.kills % 4 === 0) state.loot.push({ id: ++nextId, kind: 'ammo', x: hit.x, y: hit.y });
      }
    }
  }

  function stepWeapon(player, input, dt) {
    if (input.swap && !player.swapHeld) {
      const next = weaponOrder[(weaponOrder.indexOf(player.weapon)+1)%weaponOrder.length];
      player.stowed[player.weapon] = {ammo:player.ammo,magazine:player.magazine};
      Object.assign(player,player.stowed[next],{weapon:next,drawTime:.33,reloadTime:0});
      delete player.stowed[next];
    }
    player.swapHeld = Boolean(input.swap);
    player.drawTime = Math.max(0,player.drawTime-dt);
    if (player.drawTime > 0) return;
    const weapon = ARMORY[player.weapon];
    const loadable = Math.min(weapon.capacity, player.ammo);
    if (player.reloadTime > 0) {
      player.reloadTime = Math.max(0, player.reloadTime - dt);
      if (player.reloadTime === 0) player.magazine = loadable;
      return;
    }
    if (player.magazine < loadable && (input.reload || player.magazine === 0)) {
      player.reloadTime = weapon.reload;
      return;
    }
    if (input.fire && player.cooldown <= 0 && player.magazine > 0 && state.phase === 'wave') shoot(player,weapon);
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
    const weapon = ARMORY[player.weapon];
    const item = state.loot.filter(item => distance(item, player) < 43 && clearLine(player, item)).sort((a, b) => distance(a, player) - distance(b, player))
      .find(item => item.kind === 'ammo' && player.ammo < weapon.limit || item.kind === 'syringe' && player.syringes < 3 ||
        item.kind === 'medkit' && player.kits < 2 || item.kind === 'bandage' && player.bandages < 3 || item.kind === 'badge' && !player.carrying);
    if (!item) return;
    if (item.kind === 'ammo') player.ammo = Math.min(weapon.limit, player.ammo + weapon.refill);
    if (item.kind === 'syringe') player.syringes++;
    if (item.kind === 'medkit') player.kits++;
    if (item.kind === 'bandage') player.bandages++;
    if (item.kind === 'badge') { player.carrying = item.owner; state.event = 'Crachá recolhido. Volte à van de resgate.'; }
    state.loot = state.loot.filter(entry => entry !== item); player.actionCooldown = .4;
  }

  function useMedical(player,input) {
    if (player.medCooldown>0 || player.status==='dead') return;
    if (input.adrenaline && player.syringes>0) {
      player.syringes--; player.medCooldown=.8;
      if (player.status==='down') {
        Object.assign(player,{status:'alive',hp:33,bleed:0,interact:0});
        state.event = player.name+' voltou com adrenalina.';
      } else {
        player.boost=6; player.stamina=1;
        state.event = player.name+' usou adrenalina.';
      }
    } else if (player.status==='alive' && player.hp<100) {
      if (input.kit && player.kits>0) {
        player.kits--; player.hp=Math.min(100,player.hp+55); player.medCooldown=.8;
      } else if (input.bandage && player.bandages>0) {
        player.bandages--; player.hp=Math.min(100,player.hp+24); player.medCooldown=.8;
      }
    }
  }

  function moveSurvivor(player,input,dt) {
    if (input.jump && !player.jumpHeld && player.jumpHeight===0) player.verticalSpeed=4.6;
    player.jumpHeld=Boolean(input.jump);
    if (player.verticalSpeed || player.jumpHeight>0) {
      player.jumpHeight=Math.max(0,player.jumpHeight+player.verticalSpeed*dt);
      player.verticalSpeed=player.jumpHeight>0?player.verticalSpeed-12*dt:0;
    }
    const moving=Math.hypot(input.x,input.y)>.12;
    if (!input.sprint || player.stamina>.22) player.tired=false;
    const sprint=Boolean(input.sprint&&moving&&!player.tired);
    player.sprint=sprint;
    player.stamina=clamp(player.stamina+(sprint?-.22:.18)*dt,0,1);
    if (player.stamina===0) player.tired=true;
    const speed=(sprint?267:184)*(player.boost>0?1.25:1);
    move(player,input.x*speed*dt,input.y*speed*dt);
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
      if (p.rescued) restoreRescued(p);
      if (p.status === 'alive') {
        p.hp = Math.min(100, p.hp + 14);
        const weapon = ARMORY[p.weapon]; p.ammo = Math.min(weapon.limit, p.ammo + Math.ceil(weapon.refill/2));
      }
    }
    giveSupplies();
    state.event = state.phase === 'won' ? 'A equipe sobreviveu à madrugada.' : 'A onda acabou. Aproveite para recolher suprimentos e reanimar a equipe.';
  }

  function restoreRescued(player) {
    const weapon = ARMORY[player.weapon];
    Object.assign(player,{x:RESCUE.x,y:RESCUE.y-55,status:'alive',hp:60,ammo:Math.max(player.ammo,weapon.capacity*2+5),
      magazine:weapon.capacity,reloadTime:0,syringes:0,rescued:false,drawTime:0});
  }

  function step(dt, inputs = new Map(), present = null) {
    if (state.phase === 'won' || state.phase === 'lost') return;
    dt = clamp(finite(dt), 0, .08); state.clock += dt;
    for (const shot of state.shots) shot.ttl -= dt;
    state.shots = state.shots.filter(shot => shot.ttl > 0);
    for (const p of state.players) {
      if (present && !present.has(p.id) && p.status !== 'dead') { eliminate(p); continue; }
      const input = inputs.has(p.id) ? cleanInput(inputs.get(p.id)) : { ...EMPTY_INPUT, light: p.light, angle: p.angle, pitch: p.pitch };
      p.medCooldown=Math.max(0,p.medCooldown-dt); p.boost=Math.max(0,p.boost-dt);
      useMedical(p,input);
      if (p.status === 'down') { p.bleed -= dt; if (p.bleed <= 0) eliminate(p); continue; }
      if (p.status !== 'alive') continue;
      p.angle = input.angle; p.pitch = input.pitch; p.light = input.light;
      moveSurvivor(p,input,dt);
      p.cooldown -= dt; p.actionCooldown -= dt;
      stepWeapon(p,input,dt);
      if (input.use) interact(p, dt); else p.interact = 0;
    }
    const living = state.players.filter(p => p.status === 'alive');
    if (!living.length) {
      if (state.players.some(p=>p.status==='down'&&p.syringes>0)) return;
      state.phase='lost'; state.event='O último sobrevivente caiu.'; return;
    }
    if (state.phase !== 'wave') {
      state.timer -= dt;
      if (state.timer <= 0) {
        if (state.phase === 'intermission') for (const p of state.players.filter(p => p.rescued)) restoreRescued(p);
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
      if (enemy.lunge>0) {
        const shift=Math.min(dt,enemy.lunge)*220;
        enemy.lunge=Math.max(0,enemy.lunge-dt);
        move(enemy,Math.cos(enemy.facing)*shift,Math.sin(enemy.facing)*shift,type.radius);
        const aimed=living.find(p=>p.status==='alive'&&distance(enemy,p)<type.radius+13&&p.jumpHeight<.46&&clearLine(enemy,p));
        if (aimed) {
          enemy.lunge=0; aimed.hp-=type.damage;
          if (aimed.hp<=0) down(aimed);
        }
        continue;
      }
      if (enemy.windup > 0) {
        enemy.windup = Math.max(0,enemy.windup-dt);
        if (enemy.windup > 0) continue;
        enemy.cooldown = type.recover; enemy.strike = (enemy.strike || 0)+1;
        if (enemy.kind==='vulto') { enemy.lunge=.23; continue; }
        for (const aimed of living) {
          if (enemy.kind!=='bruto'&&aimed.id!==enemy.target) continue;
          if (aimed.status!=='alive'||distance(enemy,aimed)>type.reach||!clearLine(enemy,aimed)) continue;
          const direction=Math.atan2(aimed.y-enemy.y,aimed.x-enemy.x);
          if (Math.cos(direction-enemy.facing)<.57 || aimed.jumpHeight>(enemy.kind==='bruto'?.58:.66)) continue;
          aimed.hp-=type.damage;
          if (aimed.hp<=0) down(aimed);
        }
      } else if (distance(enemy,target)>type.reach*.8) {
        const x=enemy.x,y=enemy.y; steer(enemy,target,type,dt);
        if (enemy.x!==x||enemy.y!==y) enemy.facing=Math.atan2(enemy.y-y,enemy.x-x);
      } else if (enemy.cooldown<=0 && clearLine(enemy,target)) {
        enemy.facing=Math.atan2(target.y-enemy.y,target.x-enemy.x);
        enemy.windup=type.windup; enemy.target=target.id;
      }
    }
    if (!state.queued && !state.enemies.length) nextWave();
  }

  return { state, step };
}
