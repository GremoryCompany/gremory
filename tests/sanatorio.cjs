const assert = require('node:assert/strict');
const { test } = require('node:test');

const engine = import('../assets/js/sanatorio-engine.js');
const team = [{ id: 'host', name: 'Host' }, { id: 'guest', name: 'Guest' }];

function advance(match, seconds, inputs = new Map()) {
  for (let i = 0; i < Math.ceil(seconds / .05); i++) match.step(.05, inputs);
}
function holdAt(match, p, point, seconds) {
  p.x = point.x; p.y = point.y;
  advance(match, seconds, new Map([[p.id, { use: true }]]));
  advance(match, .1);
}

test('Sanatório hides each item in exactly one spot of its kind', async () => {
  const { createSanatorio, SPOTS, ITEMS } = await engine;
  for (let seed = 1; seed < 30; seed++) {
    const { debug } = createSanatorio(team, seed);
    const kinds = Object.values(debug.hidden).sort();
    assert.deepEqual(kinds, Object.keys(ITEMS).sort());
    for (const [spot, kind] of Object.entries(debug.hidden)) assert.equal(SPOTS.find(s => s.id === spot).item, kind);
  }
});

test('Solo player can restore the generators, open the main door and escape', async () => {
  const { createSanatorio, SPOTS, GENERATORS, LEVER, CHAIN } = await engine;
  const match = createSanatorio(team.slice(0, 1), 7);
  match.debug.internal.timer = 1e9; // O Interno dorme durante o teste
  const [p] = match.state.players;
  const fetch = item => {
    const spot = SPOTS.find(s => match.debug.hidden[s.id] === item);
    holdAt(match, p, spot, 1.4);
    assert.equal(p.item, item);
  };
  const runGenerator = id => {
    for (const step of GENERATORS[id].steps) holdAt(match, p, GENERATORS[id], step.hold + .2);
    assert.equal(match.state.gens[id], GENERATORS[id].steps.length);
  };
  fetch('fusivel'); runGenerator('g1');
  fetch('correia'); runGenerator('g2');
  fetch('volante'); runGenerator('g3');
  holdAt(match, p, LEVER, 1.8);
  assert.equal(match.state.circuit, false, 'sem a chave o quadro fica trancado');
  fetch('chave'); holdAt(match, p, LEVER, 1.8);
  assert.equal(match.state.circuit, true);
  fetch('alicate'); holdAt(match, p, CHAIN, 2.7);
  assert.equal(match.state.chain, true);
  holdAt(match, p, CHAIN, 9.3);
  assert.equal(match.state.doorOpen, true);
  advance(match, 2.5, new Map([[p.id, { x: 0, y: 1 }]]));
  assert.equal(p.status, 'escaped');
  assert.equal(match.state.phase, 'escaped');
});

test('O Interno hunts a running player and a teammate can revive the fallen one', async () => {
  const { createSanatorio } = await engine;
  const match = createSanatorio(team, 3);
  const [host, guest] = match.state.players;
  match.debug.internal.timer = .05;
  advance(match, .2);
  Object.assign(match.state.monster, { x: 24, y: 16.5 });
  Object.assign(host, { x: 28, y: 16.5 });
  Object.assign(guest, { x: 10, y: 16.5 });
  advance(match, 4, new Map([[host.id, { x: -1, y: 0, fire: true }]]));
  assert.equal(match.state.monster.mode === 'retreat' || host.status === 'down', true);
  assert.equal(host.status, 'down');
  Object.assign(guest, { x: host.x + .4, y: host.y });
  advance(match, 3.3, new Map([[guest.id, { use: true }]]));
  assert.equal(host.status, 'alive');
});

test('Hiding is safe unless the monster is already hunting you close by', async () => {
  const { createSanatorio, HIDES } = await engine;
  const match = createSanatorio(team, 5);
  const [host, guest] = match.state.players;
  match.debug.internal.timer = 1e9;
  const h = HIDES.find(x => x.id === 'H4');
  Object.assign(host, { x: h.x, y: h.y });
  advance(match, .1, new Map([[host.id, { use: true }]]));
  advance(match, .1);
  assert.equal(host.hide, 'H4');
  advance(match, .1, new Map([[host.id, { use: true }]]));
  assert.equal(host.hide, '');

  // agora caçado de perto
  match.debug.internal.timer = 0; match.state.monster.mode = 'hunt';
  match.debug.internal.huntId = guest.id; match.debug.internal.lastHeard = match.state.clock;
  const h2 = HIDES.find(x => x.id === 'H8');
  Object.assign(guest, { x: h2.x, y: h2.y });
  Object.assign(match.state.monster, { x: h2.x - 1.5, y: h2.y });
  advance(match, .1);
  advance(match, .1, new Map([[guest.id, { use: true }]]));
  assert.equal(guest.status, 'down');
});

test('A Enfermeira grita se a lanterna estiver acesa e vai embora se o jogador ficar no escuro', async () => {
  const { createSanatorio } = await engine;
  for (const lightOn of [true, false]) {
    const match = createSanatorio(team.slice(0, 1), 11);
    const [p] = match.state.players;
    Object.assign(p, { x: 9, y: 16.5, a: 0 });
    match.debug.internal.timer = .01; advance(match, .1, new Map([[p.id, { light: false, angle: 0 }]]));
    Object.assign(match.state.monster, { x: 40, y: 26 });
    match.debug.internal.nextNurse = 0;
    match.debug.internal.nextScare = 1e9;
    const still = new Map([[p.id, { light: lightOn, angle: 0 }]]);
    advance(match, .1, still);
    assert.ok(match.state.nurse, 'enfermeira apareceu');
    advance(match, 4, still);
    if (lightOn) { assert.equal(match.state.nurse, null); assert.equal(match.state.monster.mode, 'hunt'); }
    else { advance(match, 2.5, still); assert.equal(match.state.nurse, null); assert.notEqual(match.state.monster.mode, 'hunt'); }
  }
});

test('Portas fechadas bloqueiam passagem e visão; O Interno arromba', async () => {
  const { createSanatorio, DOORS, blocked, clearLine, STAIRS } = await engine;
  const match = createSanatorio(team.slice(0, 1), 9);
  const [p] = match.state.players;
  match.debug.internal.timer = 1e9;
  const d = DOORS.find(x => x.id === 'enf');
  match.state.doors.enf = false;
  assert.equal(blocked(9, 14, .3, match.state), true);
  assert.equal(clearLine({ x: 9, y: 12 }, { x: 9, y: 16 }, match.state), false);
  // abrir com E
  Object.assign(p, { x: 9, y: 13.2 });
  advance(match, .1, new Map([[p.id, { use: true }]])); advance(match, .1);
  assert.equal(match.state.doors.enf, true);
  // escada leva ao subsolo
  const st = STAIRS.find(s => s.id === 'desce');
  holdAt(match, p, st, 3);
  assert.ok(p.x > 48 && p.y < 17, 'chegou ao subsolo e não voltou segurando E');
  // monstro atravessa porta fechada
  match.state.doors.enf = false;
  match.debug.internal.timer = 9; match.state.monster.mode = 'investigate';
  Object.assign(match.state.monster, { x: 9, y: 16.3 });
  match.debug.internal.target = { x: 9, y: 9 }; match.debug.internal.pathAt = -1;
  advance(match, 3);
  assert.equal(match.state.doors.enf, true);
  assert.ok(match.state.monster.y < 13, 'entrou na enfermaria');
  assert.ok(d);
});
