const assert = require('node:assert/strict');
const { test } = require('node:test');

const engine = import('../assets/js/nhac-engine.js');
const DT = 1 / 60;
function run(E, G, sec, inputs = [], each) {
  for (let k = 0; k < Math.round(sec / DT); k++) {
    G.players.forEach((p, i) => E.stepPlayer(G, p, typeof inputs[i] === 'function' ? inputs[i](k) : (inputs[i] || {}), DT));
    E.stepWorld(G, DT);
    each?.(k);
  }
}
const at = (p, x, y, z) => Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, ground: null });
const obj = (G, id) => G.obj.find(o => o.id === id);

test('nhac: cai no chão e fica em pé', async () => {
  const E = await engine; const G = E.createGame({});
  run(E, G, 1);
  assert.ok(Math.abs(G.players[0].y) < .01, `y=${G.players[0].y}`);
  assert.ok(G.players[0].ground);
});

test('nhac: pula o primeiro buraco flutuando', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0];
  G.enemies = [];
  at(p, 19, 0, 0); run(E, G, .2);
  run(E, G, 2.2, [k => ({ mx: 1, jump: true, jumpP: k === 0 || (k > 20 && k % 12 === 0 && k < 110) })]);
  assert.ok(p.x > 27 && p.y > -1, `x=${p.x} y=${p.y}`);
  assert.ok(p.hp === 6);
});

test('nhac: engole a Brasinha, ganha fogo e acende a tocha que abre o portão', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0];
  const brasa = G.enemies.find(e => e.t === 'brasa');
  G.enemies = [brasa]; at(brasa, 36, 0, 0); brasa.cd = 99; brasa.hx = 36;
  at(p, 33.5, 0, 0); p.yaw = 0; run(E, G, .2);
  run(E, G, 1.5, [{ act: true }]);
  assert.equal(p.pw, 'fogo');
  at(p, 39.6, 0, -3.6); p.yaw = 0; run(E, G, .2);
  run(E, G, 1, [{ act: true }]);
  assert.ok(G.sig.t1, 'tocha acesa');
  run(E, G, 1.5);
  assert.ok(obj(G, 'g1').o > .9, 'portão abriu');
});

test('nhac: sem poder, engole sombra e cospe estrela que mata outro inimigo', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0];
  const [a, b] = G.enemies.filter(e => e.t === 'sombra');
  G.enemies = [a, b]; at(a, 9, 0, 0); at(b, 14, 0, 0); a.hx = 9; b.hx = 14;
  at(p, 7, 0, 0); p.yaw = 0; run(E, G, .1);
  run(E, G, 1, [{ act: true }]);
  assert.equal(p.mouth, 'sombra');
  p.yaw = 0; at(b, 11, 0, 0); b.hx = 11;
  run(E, G, .1, [k => ({ actP: k === 0 })]);
  run(E, G, .6);
  assert.equal(G.enemies.length, 0, 'a estrela derrubou a outra sombra');
});

test('nhac: em dupla, as duas placas juntas abrem o portão e ele fica aberto', async () => {
  const E = await engine; const G = E.createGame({ coop: true, local: [0, 1] });
  G.enemies = [];
  const [a, b] = G.players; const pa = obj(G, 'pa'), pb = obj(G, 'pb');
  assert.ok(!G.obj.some(o => o.k === 'crate'), 'em dupla não tem caixote');
  at(a, pa.x, pa.y + .1, pa.z); at(b, pb.x - 3, .1, pb.z); run(E, G, .5);
  assert.ok(G.sig.pa && !G.sig.pb);
  at(b, pb.x, .1, pb.z); run(E, G, .3);
  run(E, G, 2);
  at(a, 50, .1, 0); at(b, 50, .1, 1); run(E, G, 1);
  assert.ok(obj(G, 'g2').o > .9, 'portão travado aberto');
});

test('nhac: sozinho, o caixote empurrado conta como peso na placa', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0];
  G.enemies = [];
  const c = G.obj.find(o => o.k === 'crate'), pb = obj(G, 'pb');
  at(c, pb.x - 2.2, 0, pb.z); at(p, pb.x - 3.4, 0, pb.z); run(E, G, .3);
  for (let k = 0; k < 200 && c.x < pb.x - .4; k++) run(E, G, DT, [{ mx: 1 }]);
  run(E, G, .3);
  assert.ok(G.sig.pb, `caixote em x=${c.x}`);
});

test('nhac: pedra caindo quebra o chão rachado', async () => {
  const E = await engine; const G = E.createGame({ level: 1 }); const p = G.players[0];
  G.enemies = []; p.pw = 'pedra';
  at(p, 26, 4, 0); run(E, G, .05, [{ actP: true }]);
  run(E, G, 1);
  assert.ok(G.obj.find(o => o.k === 'crack').gone);
  run(E, G, 1);
  assert.ok(p.y < -2.5, `caiu no túnel, y=${p.y}`);
});

test('nhac: estrela cuspida corta a corda e a ponte desce', async () => {
  const E = await engine; const G = E.createGame({ level: 1 }); const p = G.players[0];
  G.enemies = []; at(p, 56, 0, -3); p.mouth = 'sombra'; p.yaw = 0; run(E, G, .1);
  run(E, G, .05, [{ actP: true }]); run(E, G, 1);
  assert.ok(G.sig.r1); assert.ok(G.obj.find(o => o.k === 'bridge').on);
});

test('nhac: elevador da fase 2 sobe com a placa e leva o jogador', async () => {
  const E = await engine; const G = E.createGame({ level: 1, coop: true, local: [0, 1] });
  G.enemies = []; const [a, b] = G.players, q1 = obj(G, 'q1');
  at(a, q1.x, .1, q1.z); at(b, 86, .5, 0); run(E, G, 3.5);
  assert.ok(b.y > 5.3, `subiu y=${b.y}`);
  run(E, G, 1.4, [{}, { mx: 1 }]);
  assert.ok(b.x > 88.5 && b.y > 5.3, `entrou na plataforma x=${b.x} y=${b.y}`);
});

test('nhac: chefe acorda, toma dano e a dupla vence', async () => {
  const E = await engine; const G = E.createGame({ level: 2, coop: true, local: [0, 1] });
  G.enemies = []; const [a, b] = G.players;
  at(a, 64, 0, 0); at(b, 64, 0, 2); run(E, G, .5);
  assert.ok(G.boss.active);
  let guard = 0;
  while (G.phase !== 'win' && guard++ < 400) {
    a.mouth = 'sombra'; a.inv = 9; b.inv = 9; a.yaw = Math.atan2(G.boss.z - a.z, G.boss.x - a.x);
    at(a, a.x, Math.max(0, G.boss.y - .5), a.z); a.puff = true;
    run(E, G, .05, [{ actP: true }]); run(E, G, .3);
  }
  assert.equal(G.phase, 'win');
});

test('nhac: chegar no portal com a dupla passa de fase', async () => {
  const E = await engine; const G = E.createGame({ coop: true, local: [0, 1] });
  G.enemies = []; const [a, b] = G.players;
  at(a, 121, .1, 0); at(b, 110, .1, 0); run(E, G, .5);
  assert.equal(G.phase, 'play'); assert.ok(G.waiting);
  at(b, 121, .1, 1); run(E, G, 4);
  assert.equal(G.L, 1);
});

test('nhac: retrato do anfitrião chega igual no convidado e o convidado manda o dele', async () => {
  const E = await engine;
  const H = E.createGame({ coop: true, local: [0] }), C = E.createGame({ coop: true, local: [1] });
  run(E, H, .5);
  const snap = JSON.parse(JSON.stringify(E.pack(H)));
  E.applySnapshot(C, snap, 1);
  assert.equal(C.enemies.length, H.enemies.length);
  assert.ok(Math.abs(C.players[0].x - H.players[0].x) < .02);
  const g = C.players[1]; g.x = 5; g.mouth = null;
  E.stepPlayer(C, g, { jumpP: true, jump: true }, DT);
  E.applyGuest(H, 1, JSON.parse(JSON.stringify(E.guestPacket(g))));
  assert.ok(Math.abs(H.players[1].x - 5) < .1);
  E.stepWorld(H, DT);
  assert.equal(H.players[1].actDone, g.actSeq);
  // evento de dano para o convidado chega e é aplicado só por ele
  H.players[1].inv = 0; H.players[1].lock = 0; H.enemies[0].x = H.players[1].x; H.enemies[0].z = H.players[1].z; H.enemies[0].y = H.players[1].y;
  E.stepWorld(H, DT);
  const s2 = JSON.parse(JSON.stringify(E.pack(H)));
  const hurt = s2.ev.find(e => e.k === 'hurt' && e.to === 1);
  assert.ok(hurt, 'evento de dano');
  E.applyEvent(C, g, hurt);
  assert.equal(g.hp, 5);
});
