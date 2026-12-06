const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const engine = import('../assets/js/nightmare-engine.js');
const team = [{ id: 'host', name: 'Host' }, { id: 'guest', name: 'Guest' }];

function advance(match, seconds, inputs = new Map()) {
  for (let i = 0; i < Math.ceil(seconds / .05); i++) match.step(.05, inputs);
}

test('Entre Pesadelos scales enemies and introduces new creatures by wave', async () => {
  const {createNightmare, WAVES} = await engine;
  const solo = createNightmare(team.slice(0, 1)), coop = createNightmare(team);
  advance(solo, 5.1); advance(coop, 5.1);
  assert.equal(coop.state.queued, solo.state.queued + 2);
  for (let round = 1; round <= WAVES; round++) {
    assert.equal(coop.state.round, round);
    const kinds = new Set();
    while (coop.state.phase === 'wave') {
      advance(coop, .35);
      for (const creature of coop.state.enemies) { kinds.add(creature.kind); creature.hp = 0; }
    }
    assert.deepEqual([...kinds].sort(), round === 1 ? ['comum'] : round === 2 ? ['bruto','comum'] : ['bruto','comum','vulto']);
    if (round < WAVES) advance(coop, 12.1);
  }
  assert.equal(coop.state.phase, 'won');
});

test('Survivors reanimate nearby teammates and carry fallen teammates back to the rescue van', async () => {
  const {createNightmare, RESCUE} = await engine;
  const match = createNightmare(team), [host, guest] = match.state.players;
  Object.assign(guest, { status: 'down', hp: 0, bleed: 8, x: host.x + 22, y: host.y });
  advance(match, 1.4, new Map([[host.id, {use:true}]]));
  assert.equal(guest.status, 'alive');
  assert.equal(host.syringes, 0);
  assert.equal(guest.hp, 52);
  Object.assign(guest, { status: 'down', hp: 0, bleed: .1 });
  advance(match, .2);
  advance(match, .15, new Map([[host.id, {use:true}]]));
  assert.equal(host.carrying, guest.id);
  Object.assign(host, {x:RESCUE.x,y:RESCUE.y});
  advance(match, .6, new Map([[host.id, {use:true}]]));
  assert.equal(guest.rescued, true);
  advance(match, 4);
  Object.assign(match.state, {queued:0,enemies:[]});
  advance(match, .1);
  assert.equal(guest.status, 'alive');
  assert.ok(guest.ammo >= 25);
});

test('Weapons spend ammunition, walls stop players, and game inputs are bounded', async () => {
  const {cleanInput, createNightmare, move} = await engine;
  assert.deepEqual(cleanInput({x:10,y:Infinity,fire:'true'}), {x:1,y:0,angle:0,pitch:0,reload:false,fire:false,use:false,light:true});
  const first = {x:54,y:105};
  move(first,12,0);
  assert.equal(first.x,54);
  const match = createNightmare(team), [host] = match.state.players;
  advance(match,5.1);
  const before = host.ammo;
  advance(match,.55,new Map([[host.id,{fire:true}]]));
  assert.ok(host.ammo < before);
  assert.ok(match.state.shots.length);
});

test('First-person movement follows the camera and keeps compatibility with existing room inputs', async () => {
  const { cleanInput, movementFromView, packAim } = await engine;
  const {x,y} = movementFromView(0,1,Math.PI/2);
  assert.ok(Math.abs(x)<1e-8); assert.equal(y,1);
  const strafe=movementFromView(1,0,-Math.PI/2);
  assert.equal(strafe.x,1); assert.ok(Math.abs(strafe.y)<1e-8);
  for(const [yaw,pitch] of [[-1.6,-.8],[.3,.5],[3.1,.9]]) {
    const packed=packAim(yaw,pitch);
    assert.ok(packed>=4 && packed<5);
    const decoded=cleanInput({angle:packed});
    assert.ok(Math.abs(decoded.angle-yaw)<.002);
    assert.ok(Math.abs(decoded.pitch-pitch)<.006);
  }
  assert.equal(cleanInput({angle:-1.4}).pitch,0);
  assert.equal(cleanInput({angle:packAim(0,0,true)}).reload,true);
});

test('Reloading wait replenishes only the magazine and keeps ammunition accounting', async () => {
  const {createNightmare, MAGAZINE_SIZE, RELOAD_DURATION} = await engine;
  const match=createNightmare(team), [host]=match.state.players;
  host.magazine = 2; host.ammo = 7;
  advance(match,.1,new Map([[host.id,{reload:true}]]));
  assert.ok(host.reloadTime>0); assert.equal(host.magazine,2);
  advance(match,RELOAD_DURATION+.1);
  assert.equal(host.magazine,Math.min(MAGAZINE_SIZE,7)); assert.equal(host.ammo,7);
});

test('A shot fired above a creature misses while a level shot can hit', async () => {
  const {createNightmare} = await engine;
  const match=createNightmare(team), [host, guest]=match.state.players;
  Object.assign(match.state,{phase:'wave',round:1,queued:1,nextSpawn:50});
  Object.assign(host,{x:650,y:548}); Object.assign(guest,{x:710,y:625});
  const target={id:27,kind:'bruto',x:650,y:454,hp:7,cooldown:1,hit:0}; match.state.enemies.push(target);
  advance(match,.05,new Map([[host.id,{angle:-Math.PI/2,pitch:.7,fire:true}]]));
  assert.equal(target.hp,7);
  advance(match,.3,new Map([[host.id,{angle:-Math.PI/2,pitch:0,fire:true}]]));
  assert.equal(target.hp,6);
});

test('Firebase keeps the game in code-keyed rooms with distinct host, seat, and input permissions', () => {
  const rules = JSON.parse(readFileSync(join(__dirname, '../firebase.rules.production.json'), 'utf8')).rules;
  const rooms = rules.nightmareRooms, game = rooms.$code;
  assert.equal(rules['.read'], false);
  assert.equal(rooms['.read'], undefined);
  assert.deepEqual(Object.keys(game.seats).filter(key => /^p\d$/.test(key)), ['p0','p1','p2','p3']);
  assert.match(game.inputs.$uid['.write'], /auth\.uid === \$uid/);
  assert.match(game.snapshot['.write'], /child\('meta\/host'\)\.val\(\) === auth\.uid/);
  assert.match(game['.read'], /\$code\.matches/);
});
