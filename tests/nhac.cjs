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
const press = n => ({ actP: n === 0 });

test('nhac: cai no chão e fica em pé', async () => {
  const E = await engine; const G = E.createGame({}); G.enemies = [];
  run(E, G, 1);
  assert.ok(Math.abs(G.players[0].y) < .01, `y=${G.players[0].y}`);
  assert.ok(G.players[0].ground);
});

test('nhac: pula o primeiro buraco flutuando, mas o vão do elevador é largo demais', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0];
  G.enemies = [];
  at(p, 19, 0, 0); run(E, G, .2);
  run(E, G, 2.2, [k => ({ mx: 1, jump: true, jumpP: k === 0 || (k > 20 && k % 12 === 0 && k < 110) })]);
  assert.ok(p.x > 25 && p.y > -1, `x=${p.x} y=${p.y}`);
  G.obj = G.obj.filter(o => o.k !== 'lift');
  at(p, 91.5, 0, 2.5); obj(G, 'g3').o = 1; obj(G, 'g3').latched = true; p.hp = 6; run(E, G, .2);
  run(E, G, 4, [k => ({ mx: 1, jump: true, jumpP: k === 0 || (k > 20 && k % 12 === 0) })]);
  assert.ok(p.hp < 6 || p.x < 100, `não atravessa flutuando: x=${p.x} hp=${p.hp}`);
});

test('nhac: não dá para contornar a teia por fora do caminho; o fogo queima a teia', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0];
  const brasa = G.enemies.find(e => e.t === 'brasa');
  G.enemies = [brasa]; at(brasa, 36, 0, 0); brasa.cd = 99; brasa.hx = 36;
  at(p, 38, 0, 3); run(E, G, .2);
  run(E, G, 2, [{ mx: 1, mz: 1 }]);
  assert.ok(p.x < 40 && p.z < 4.6, `travou: x=${p.x} z=${p.z}`);
  at(p, 33.5, 0, 0); p.yaw = 0; run(E, G, .2);
  run(E, G, 1.5, [{ act: true }]);
  assert.equal(p.pw, 'fogo');
  at(p, 38.6, 0, 0); p.yaw = 0; run(E, G, .2);
  run(E, G, 7, [{ act: true }]);
  assert.ok(G.obj.find(o => o.k === 'wall').hp <= 0, 'teia queimada');
  run(E, G, 1.5, [{ mx: 1 }]);
  assert.ok(p.x > 41.5, `passou x=${p.x}`);
});

test('nhac: inimigo de poder volta depois de engolido', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0];
  const brasa = G.enemies.find(e => e.t === 'brasa');
  G.enemies = [brasa]; at(brasa, 33, 0, 1); brasa.cd = 99;
  at(p, 31, 0, 1); p.yaw = 0; run(E, G, 1.2, [{ act: true }]);
  assert.equal(p.pw, 'fogo'); assert.equal(G.enemies.length, 0);
  at(p, 20, 0, 0); run(E, G, 5);
  assert.ok(G.enemies.some(e => e.t === 'brasa'), 'Velinha voltou');
});

test('nhac: tochas acesas abrem o portão', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0];
  G.enemies = []; p.pw = 'fogo';
  for (const id of ['t2', 't3']) { const t = obj(G, id); at(p, t.x - 1.6, 0, t.z); p.yaw = 0; run(E, G, .2); run(E, G, .6, [{ act: true }]); }
  run(E, G, 1.5);
  assert.ok(obj(G, 'g3').o > .9);
});

test('nhac: sem poder, engole sombra e cospe estrela que mata outro inimigo', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0];
  const [a, b] = G.enemies.filter(e => e.t === 'sombra');
  G.enemies = [a, b]; at(a, 9, 0, 0); at(b, 14, 0, 0); a.hx = 9; b.hx = 14;
  at(p, 7, 0, 0); p.yaw = 0; run(E, G, .1);
  run(E, G, 1, [{ act: true }]);
  assert.equal(p.mouth, 'sombra');
  p.yaw = 0; at(b, 11, 0, 0); b.hx = 11;
  run(E, G, .1, [press]);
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
  at(b, pb.x, .1, pb.z); run(E, G, 2.3);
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

test('nhac: espada corta os espinhos e a corda baixa a ponte', async () => {
  const E = await engine; const G = E.createGame({ level: 1 }); const p = G.players[0];
  G.enemies = []; p.pw = 'espada'; at(p, 50.8, 0, 0); p.yaw = 0; run(E, G, .2);
  for (let k = 0; k < 6; k++) run(E, G, .4, [press]);
  assert.ok(G.obj.find(o => o.t === 'espinhos').hp <= 0, 'espinhos cortados');
  at(p, 58.6, 0, -3.4); p.yaw = 0; run(E, G, .2); run(E, G, .4, [press]);
  assert.ok(G.sig.r1); assert.ok(G.obj.find(o => o.k === 'bridge').on);
});

test('nhac: vento espanta a névoa e gira o cata-vento que sobe o elevador', async () => {
  const E = await engine; const G = E.createGame({ level: 1 }); const p = G.players[0];
  G.enemies = []; p.pw = 'vento'; at(p, 82.5, 0, 0); p.yaw = 0; run(E, G, .2);
  for (let k = 0; k < 12; k++) run(E, G, .5, [press]);
  assert.ok(G.obj.find(o => o.t === 'nevoa').hp <= 0, 'névoa sumiu');
  const m = obj(G, 'm1'); at(p, m.x - 2, 0, m.z); p.yaw = 0; run(E, G, .2); run(E, G, .5, [press]);
  assert.ok(G.sig.m1, 'cata-vento girando');
  at(p, 96, .5, 0); run(E, G, 3.2);
  assert.ok(p.y > 7, `subiu y=${p.y}`);
});

test('nhac: rajada gira o cata-vento de longe e a plataforma subindo não joga para o lado', async () => {
  const E = await engine; const G = E.createGame({ level: 1 }); const p = G.players[0];
  G.enemies = []; p.pw = 'vento'; G.obj.find(o => o.t === 'nevoa').hp = 0;
  at(p, 85.5, 0, 0); p.yaw = 0; run(E, G, .2); run(E, G, .3, [press]);
  assert.ok(G.sig.m1, 'cata-vento girou de longe');
  run(E, G, 1); const L = obj(G, 'L2'); const top = L.cur.y1;
  at(p, 94.3, top - .3, 0); p.vy = -2; run(E, G, DT * 3);
  assert.ok(Math.abs(p.x - 94.3) < .05 && p.y >= top - .05, `ficou em cima x=${p.x} y=${p.y} top=${top}`);
});

test('nhac: faísca carrega o cristal de longe e o elevador do castelo espera alguém subir', async () => {
  const E = await engine; const G = E.createGame({ level: 5 }); const p = G.players[0];
  G.enemies = []; p.pw = 'faisca'; G.obj.find(o => o.t === 'gelo').hp = 0;
  const c = obj(G, 'c1'); at(p, c.x + 4.5, 0, c.z + 1); run(E, G, .2); run(E, G, .3, [press]);
  assert.ok(G.sig.c1, 'cristal carregado de longe');
  run(E, G, 2); assert.equal(obj(G, 'L3').ph, 0, 'elevador esperou');
  at(p, 36, .3, 0); run(E, G, 2.6);
  assert.ok(p.y > 7, `subiu y=${p.y}`);
});

test('nhac: gelo congela o lago e dá para atravessar andando', async () => {
  const E = await engine; const G = E.createGame({ level: 2 }); const p = G.players[0];
  G.enemies = []; p.pw = 'gelo'; at(p, 19, 0, 0); p.yaw = 0; run(E, G, .2);
  for (let k = 0; k < 600 && p.x < 39; k++) run(E, G, DT, [{ mx: 1, act: true }]);
  assert.ok(p.x > 38.5 && p.hp === 6, `atravessou x=${p.x} hp=${p.hp}`);
  const G2 = E.createGame({ level: 2 }); const q = G2.players[0]; G2.enemies = [];
  at(q, 19, 0, 0); run(E, G2, .2); run(E, G2, 1.5, [{ mx: 1 }]);
  assert.ok(q.hp < 6 && q.x < 21, `sem gelo cai na água e volta x=${q.x} hp=${q.hp}`);
});

test('nhac: muralha de fogo machuca e o gelo apaga; raiz só passa cavando', async () => {
  const E = await engine; const G = E.createGame({ level: 2 }); const p = G.players[0];
  G.enemies = []; at(p, 42, 0, 0); run(E, G, .2); run(E, G, 1, [{ mx: 1 }]);
  assert.ok(p.hp < 6, 'queimou');
  p.hp = 6; p.inv = 0; p.pw = 'gelo'; at(p, 42.4, 0, 0); p.yaw = 0; run(E, G, .2);
  run(E, G, 7, [{ act: true }]);
  assert.ok(G.obj.find(o => o.t === 'chama').hp <= 0, 'apagou');
  p.pw = 'terra'; at(p, 65, 0, 0); p.yaw = 0; run(E, G, .3);
  run(E, G, 1.2, [{ mx: 1 }]); assert.ok(p.x < 67, 'raiz bloqueia');
  run(E, G, .1, [press]); assert.ok(p.dig, 'cavando');
  run(E, G, 1.2, [{ mx: 1 }]); assert.ok(p.x > 68.5, `passou por baixo x=${p.x}`);
  run(E, G, .1, [press]); run(E, G, .8); assert.ok(!p.dig);
});

test('nhac: chefe acorda, toma dano e a dupla vence', async () => {
  const E = await engine; const G = E.createGame({ level: 6, coop: true, local: [0, 1] });
  G.enemies = []; const [a, b] = G.players;
  at(a, 64, 0, 0); at(b, 64, 0, 2); run(E, G, .5);
  assert.ok(G.boss.active);
  let guard = 0;
  while (G.phase !== 'win' && guard++ < 400) {
    a.mouth = 'sombra'; a.inv = 9; b.inv = 9; a.yaw = Math.atan2(G.boss.z - a.z, G.boss.x - a.x);
    at(a, a.x, Math.max(0, G.boss.y - .5), a.z); a.puff = true; a.puffT = 0;
    run(E, G, .05, [{ actP: true }]); run(E, G, .3);
  }
  assert.equal(G.phase, 'win');
});

test('nhac: chegar no portal com a dupla passa de fase', async () => {
  const E = await engine; const G = E.createGame({ coop: true, local: [0, 1] });
  G.enemies = []; const [a, b] = G.players;
  at(a, 119, .1, 0); at(b, 110, .1, 0); run(E, G, .5);
  assert.equal(G.phase, 'play'); assert.ok(G.waiting);
  at(b, 119, .1, 1); run(E, G, 4);
  assert.equal(G.L, 1);
});

test('nhac: falas da história disparam uma vez ao passar', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0];
  G.enemies = []; at(p, 4, 0, 0); run(E, G, .2);
  assert.equal(G.ev.filter(e => e.k === 'story').length, 1);
  run(E, G, .5); assert.equal(G.ev.filter(e => e.k === 'story').length, 1);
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
  H.players[1].inv = 0; H.players[1].lock = 0; H.enemies[0].x = H.players[1].x; H.enemies[0].z = H.players[1].z; H.enemies[0].y = H.players[1].y;
  E.stepWorld(H, DT);
  const s2 = JSON.parse(JSON.stringify(E.pack(H)));
  const hurt = s2.ev.find(e => e.k === 'hurt' && e.to === 1);
  assert.ok(hurt, 'evento de dano');
  E.applyEvent(C, g, hurt);
  assert.equal(g.hp, 5);
  const w = H.obj.find(o => o.k === 'wall'); w.hp = 0;
  E.applySnapshot(C, JSON.parse(JSON.stringify(E.pack(H))), 1);
  assert.equal(C.obj.find(o => o.k === 'wall').hp, 0);
});

test('nhac: corrida, pisão e agarrar na borda', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0]; G.enemies = [];
  at(p, 2, 0, 0); p.yaw = 0; run(E, G, .3);
  const x0 = p.x; run(E, G, .05, [{ dashP: true, dash: true }]); run(E, G, .3);
  assert.ok(p.x - x0 > 2.5, `correu ${p.x - x0}`);
  // pisão: no ar, o botão de correr desce com tudo
  at(p, 6, 3, 0); run(E, G, .1); run(E, G, .05, [{ dashP: true }]); assert.ok(p.pound, 'pisão');
  run(E, G, .5); assert.ok(p.ground && !p.pound, 'aterrissou');
  // borda: caixa de pedra 1,2 de altura em x 13..15
  at(p, 11.6, 0, -3.5); p.yaw = 0; run(E, G, .2);
  run(E, G, .12, [{ mx: 1, jumpP: true, jump: true }]); run(E, G, .5, [{ mx: 1 }]);
  assert.ok(p.y >= 1.19, `subiu na borda y=${p.y}`);
});

test('nhac: forte só é sugado depois de atordoado; martelo toca sino e abre a porta da torre', async () => {
  const E = await engine; const G = E.createGame({ level: 3 }); const p = G.players[0];
  const s = G.enemies.find(e => e.t === 'sineiro'); G.enemies = [s];
  at(p, s.x - 2, s.y, s.z); s.x = p.x + 1.6; s.z = p.z; p.yaw = 0; s.cd = 99;
  run(E, G, .4, [{ act: true }]); assert.ok(!s.dead, 'resistiu');
  s.stun = 3; s.x = p.x + 1.6; s.z = p.z; run(E, G, 1.2, [{ act: true }]);
  assert.equal(p.pw, 'martelo', 'atordoado foi sugado');
  const b = obj(G, 'b1'); at(p, b.x, b.y + .1, b.z); run(E, G, .3); p.yaw = 0;
  for (let k = 0; k < 8 && !G.sig.b1; k++) { p.yaw = k * Math.PI / 4; run(E, G, .7, [press]); }
  assert.ok(G.sig.b1, 'sino tocou'); run(E, G, 1);
  assert.ok(obj(G, 'g1').o > .9, 'porta abriu');
});

test('nhac: vela revela a ponte de sonho; espelho devolve o raio para o cristal', async () => {
  const E = await engine; const G = E.createGame({ level: 4 }); const p = G.players[0]; G.enemies = [];
  at(p, -23, 0, 0); run(E, G, .3); run(E, G, 1.5, [{ mx: -1 }]);
  assert.ok(p.y < -1 || p.hp < 6, 'sem luz cai');
  p.hp = 6; p.pw = 'vela'; at(p, -23, 0, 0); run(E, G, .3);
  for (let k = 0; k < 600 && p.x > -37; k++) run(E, G, DT, [{ mx: -1, act: true }]);
  assert.ok(p.x < -36 && p.y > -.2, `atravessou x=${p.x} y=${p.y}`);
  p.pw = 'espelho'; at(p, 33, 0, 6); p.yaw = -Math.PI / 2; run(E, G, .2);
  for (let k = 0; k < 30 && !G.sig.rE; k++) { p.yaw = -Math.PI / 2; p.inv = 9; run(E, G, .25, [press]); }
  assert.ok(G.sig.rE, 'receptor aceso');
});

test('nhac: Sir Eclipse cai com notas devolvidas e leva ao céu', async () => {
  const E = await engine; const G = E.createGame({ level: 5 }); const p = G.players[0];
  G.enemies = []; at(p, 64, 0, 0); run(E, G, .5); assert.ok(G.boss.active && G.boss.kind === 'eclipse');
  let sucked = false;
  for (let guard = 0; guard < 400 && !sucked; guard++) {
    p.inv = 9; G.enemies = [];
    const note = G.proj.find(j => j.k === 'note');
    if (note) { at(p, note.x - Math.cos(Math.atan2(note.vz, note.vx)) * -1.5, 0, note.z - Math.sin(Math.atan2(note.vz, note.vx)) * -1.5); p.yaw = Math.atan2(note.z - p.z, note.x - p.x); run(E, G, .4, [{ act: true }]); sucked = p.mouth === 'nota'; }
    else run(E, G, .1);
  }
  for (let guard = 0; guard < 900 && G.L === 5; guard++) {
    p.inv = 9; G.enemies = []; G.proj = G.proj.filter(j => j.k !== 'note');
    if (!p.mouth) p.mouth = 'sombra';
    at(p, G.boss.x - 4, 0, G.boss.z); p.yaw = 0; run(E, G, .05, [{ actP: true }]); run(E, G, .3);
  }
  assert.ok(sucked, 'sugou uma nota'); assert.equal(G.L, 6);
});

test('nhac: gatuno rouba o poder e devolve ao ser engolido', async () => {
  const E = await engine; const G = E.createGame({}); const p = G.players[0];
  const g = { ...G.enemies[0] }; G.enemies = [];
  at(p, 5, 0, 0); p.pw = 'fogo'; run(E, G, .2);
  const E2 = (await engine); G.enemies.push(Object.assign(g, { t: 'gatuno', x: 7, y: 0, z: 0, hp: 1, r: .4, h: .8, cd: 0, st: 'walk', dead: false, aware: 0 }));
  for (let k = 0; k < 120 && p.pw; k++) run(E2, G, DT * 5);
  assert.equal(p.pw, null, 'roubou'); assert.equal(g.stolen, 'fogo');
  at(p, g.x - 1.6, g.y, g.z); p.yaw = Math.atan2(g.z - p.z, g.x - p.x); g.st = 'walk'; g.aware = 0;
  g.x = p.x + Math.cos(p.yaw) * 1.4; g.z = p.z + Math.sin(p.yaw) * 1.4;
  for (let k = 0; k < 40 && !p.pw; k++) { p.yaw = Math.atan2(g.z - p.z, g.x - p.x); run(E2, G, DT * 3, [{ act: true }]); }
  assert.equal(p.pw, 'fogo', 'pegou de volta');
});
