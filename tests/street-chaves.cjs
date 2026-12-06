const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const engine = import('../assets/js/street-chaves-engine.js');
const data = import('../assets/js/street-chaves-data.js');
const metaPath = path.join(__dirname, '..', 'assets', 'games', 'street-chaves', 'dados.json');
const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));

function run(m, step, ticks, inputs = []) { for (let i = 0; i < ticks; i++) step(m, inputs); }
function fight(m, step) { run(m, step, 130); assert.equal(m.phase, 'fight'); }

test('Street Chaves: os 15 lutadores têm quadros e 5 golpes válidos', async () => {
  const { FIGHTERS, F } = await data;
  assert.equal(FIGHTERS.length, 15);
  assert.equal(meta.fighters.length, 15);
  const common = Object.values(F).flat();
  for (const f of FIGHTERS) {
    const frames = meta.fighters[f.id - 1].frames.length;
    assert.equal(f.moves.length, 5, f.name);
    assert.equal(f.moves.filter(m => m.super).length, 1, f.name);
    for (const i of [...common, ...f.win, ...f.moves.flatMap(m => m.f)]) assert.ok(i < frames, `${f.name}: quadro ${i} de ${frames}`);
    for (const m of f.moves) for (const e of m.e || []) assert.ok(meta.effects[`Efeito-${String(e).padStart(3, '0')}`], `${f.name}: efeito ${e}`);
  }
});

test('Street Chaves: CPU contra CPU termina a luta por nocaute', async () => {
  const { createMatch, step } = await engine;
  for (const [a, b] of [[1, 2], [8, 13], [15, 4]]) {
    const m = createMatch({ p1: a, p2: b, meta, cpu: [true, true], level: 3, seed: a * 31 + b });
    run(m, step, 60 * 60 * 6);
    assert.equal(m.phase, 'over', `${a} x ${b}`);
    assert.ok(m.players[m.winner].wins >= 2);
  }
});

test('Street Chaves: soco do jogador acerta e Power Wave (↓ → + soco) solta projétil', async () => {
  const { createMatch, step } = await engine;
  const m = createMatch({ p1: 1, p2: 2, meta, cpu: [false, false] });
  fight(m, step);
  const [p, o] = m.players;
  p.x = 200; o.x = 270;
  step(m, [{ lp: true }, {}]); run(m, step, 20);
  assert.ok(o.hp < 100, 'soco fraco acertou');
  o.x = 450; run(m, step, 30);
  for (const inp of [{ down: true }, { down: true }, { down: true, right: true }, { right: true }, { right: true, lp: true }]) run(m, step, 2, [inp, {}]);
  assert.equal(p.move?.mv?.n, 'Power Wave');
  run(m, step, 20);
  assert.equal(m.projectiles.length, 1);
});

test('Street Chaves: especial máximo só sai com a barra cheia', async () => {
  const { createMatch, step } = await engine;
  const seq = [{ down: true }, { down: true }, { left: true }, { left: true }, { down: true }, { down: true }, { right: true }, { right: true, lp: true }];
  const m = createMatch({ p1: 1, p2: 2, meta, cpu: [false, false] });
  fight(m, step);
  const p = m.players[0];
  for (const inp of seq) run(m, step, 2, [inp, {}]);
  assert.notEqual(p.move?.mv?.n, 'Power Geyser');
  run(m, step, 60); p.power = 100;
  for (const inp of seq) run(m, step, 2, [inp, {}]);
  assert.equal(p.move?.mv?.n, 'Power Geyser');
  assert.equal(p.power, 0);
});
