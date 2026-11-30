'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const model = import('../assets/js/pokemon-battle.js');
const catalog = import('../assets/js/pokemon-data.js');

test('catálogo contém os 151 Pokémon de Kanto com nomes, tipos e IDs válidos para o salvamento atual', async () => {
  const { SPECIES } = await catalog;
  assert.equal(SPECIES.length, 151);
  assert.equal(new Set(SPECIES.map(p => p.dex)).size, 151);
  assert.equal(new Set(SPECIES.map(p => p.id)).size, 151);
  for (const pokemon of SPECIES) {
    assert.match(pokemon.id, /^[a-z]{3,20}$/);
    assert.ok(pokemon.types.length >= 1 && pokemon.types.length <= 2);
    assert.ok(pokemon.catchRate > 0 && pokemon.catchRate <= 255);
    assert.equal(Object.keys(pokemon.baseStats).length, 6);
  }
  assert.equal(SPECIES[24].name, 'Pikachu');
  assert.equal(SPECIES[121].name, 'Mr. Mime');
});

test('iniciais são independentes e um save inválido não injeta atributos nem Pokémon inexistentes', async () => {
  const { STARTER_DEX, createPokemon, normalizeAdventure } = await model;
  assert.deepEqual(STARTER_DEX, [1, 4, 7]);
  const a = createPokemon(1), b = createPokemon(1);
  assert.notEqual(a.uid, b.uid);
  const saved = normalizeAdventure({ team: [{ ...a, hp: Infinity, stats: { attack: 99999 } }, { dex: 9001 }] });
  assert.equal(saved.team.length, 1);
  assert.equal(saved.team[0].hp, a.maxHp);
  assert.equal(saved.team[0].stats.attack, a.stats.attack);
});

test('golpe supereficaz causa dano e imunidade realmente impede dano', async () => {
  const { createPokemon, beginBattle, takeTurn, effectiveness } = await model;
  assert.equal(effectiveness('electric', ['ground']), 0);
  assert.equal(effectiveness('fire', ['grass', 'poison']), 2);
  const battle = beginBattle(createPokemon(4, 10), createPokemon(1, 10));
  const result = takeTurn(battle, { type: 'move', moveIndex: 1 }, () => .5);
  assert.ok(result.wild.hp < battle.wild.hp);
  assert.ok(result.log.includes('É supereficaz!'));
  assert.equal(battle.wild.hp, battle.wild.maxHp, 'o estado anterior não deve ser alterado');
});

test('um Pokémon mais lento que desmaia não ataca depois do nocaute', async () => {
  const { createPokemon, beginBattle, takeTurn } = await model;
  const battle = beginBattle(createPokemon(7, 2), createPokemon(150, 80));
  const result = takeTurn(battle, { type: 'move', moveIndex: 0 }, () => .5);
  assert.equal(result.result, 'fainted');
  assert.equal(result.player.hp, 0);
  assert.equal(result.wild.hp, battle.wild.hp);
});

test('Pokébola tem mais chance com HP baixo; captura confirmada não permite contra-ataque', async () => {
  const { createPokemon, beginBattle, takeTurn, captureChance } = await model;
  const wild = createPokemon(19, 5);
  assert.ok(captureChance({ ...wild, hp: 1 }) > captureChance(wild));
  const battle = beginBattle(createPokemon(1, 5), wild);
  const result = takeTurn(battle, { type: 'ball' }, () => 0);
  assert.equal(result.result, 'caught');
  assert.equal(result.player.hp, battle.player.hp);
  assert.equal(takeTurn(result, { type: 'move', moveIndex: 0 }), result);
});

test('captura que falha consome o turno e permite um contra-ataque', async () => {
  const { createPokemon, beginBattle, takeTurn } = await model;
  const battle = beginBattle(createPokemon(1, 8), createPokemon(25, 8));
  const result = takeTurn(battle, { type: 'ball' }, () => .99);
  assert.equal(result.result, null);
  assert.ok(result.player.hp < battle.player.hp);
  assert.equal(result.turn, 1);
});

test('fugir encerra o encontro sem premiar vitória; trocar Pokémon gasta o turno', async () => {
  const { createPokemon, beginBattle, takeTurn } = await model;
  const player = createPokemon(1, 8), battle = beginBattle(player, createPokemon(19, 8));
  const escaped = takeTurn(battle, { type: 'run' }, () => 0);
  assert.equal(escaped.result, 'escaped');
  assert.equal(escaped.player.xp, player.xp);
  const replacement = createPokemon(7, 8);
  const swapped = takeTurn(battle, { type: 'switch', pokemon: replacement }, () => .5);
  assert.equal(swapped.player.uid, replacement.uid);
  assert.ok(swapped.player.hp < replacement.hp);
});

test('vencer concede XP e subir nível mantém o dano sofrido, sem curar de graça', async () => {
  const { createPokemon, beginBattle, takeTurn, gainExperience } = await model;
  const player = createPokemon(4, 5);
  player.xp = 89; player.hp -= 3;
  const leveled = gainExperience(player, createPokemon(1, 5));
  assert.ok(leveled.level > player.level);
  assert.equal(leveled.maxHp - leveled.hp, player.maxHp - player.hp);
  const battle = beginBattle(createPokemon(150, 70), createPokemon(10, 2));
  const won = takeTurn(battle, { type: 'move', moveIndex: 0 }, () => .5);
  assert.equal(won.result, 'victory');
  assert.ok(won.player.xp > 0);
});

test('sétimo Pokémon vai para o PC e mantém a equipe de seis', async () => {
  const { createPokemon, addCaughtPokemon } = await model;
  let adventure = {};
  for (let dex = 1; dex <= 7; dex++) adventure = addCaughtPokemon(adventure, createPokemon(dex));
  assert.equal(adventure.team.length, 6);
  assert.equal(adventure.box.length, 1);
  assert.equal(adventure.box[0].dex, 7);
});

test('sincronizar aparelhos preserva Pokémon diferentes sem restaurar HP ou XP antigos', async () => {
  const {createPokemon,mergeAdventure}=await model;
  const current=createPokemon(1), old={...current,hp:current.maxHp};
  current.hp=1; current.xp=10;
  const other=createPokemon(25);
  const merged=mergeAdventure({team:[current],savedAt:20},{team:[old,other],savedAt:10});
  assert.equal(merged.team[0].hp,1);
  assert.equal(merged.team[0].xp,10);
  assert.equal(merged.box[0].uid,other.uid);
  assert.equal(merged.box.length,1);
});

test('encontros respeitam os habitats e não sorteiam Pokémon aquáticos longe da água', async () => {
  const { pickEncounter } = await model;
  const { SPECIES } = await catalog;
  const field = { shore: false, forest: false, rock: false, sand: false };
  for (let index = 0; index < 200; index++) {
    const pokemon = pickEncounter(SPECIES, field, () => index / 200);
    assert.ok(['grass', 'any'].includes(pokemon.habitat), pokemon.name);
  }
  const water = SPECIES.filter(p => p.habitat === 'shore');
  assert.ok(water.length > 5);
  assert.equal(pickEncounter(water, { ...field, shore: true }, () => .5).habitat, 'shore');
});

function persistenceHarness(overrides = {}) {
  const source = fs.readFileSync(path.join(root, 'assets/js/capture.js'), 'utf8');
  const start = source.indexOf('// ---------- progresso da aventura ----------');
  const end = source.indexOf('function el(', start);
  const context = {
    normalizeAdventure: value => value || { team: [], box: [], savedAt: 0 }, mergeAdventure: value => value,
    SPECIES: [], SP: {}, getApps: () => [1], getApp: () => ({}), getDatabase: () => ({}),
    ref: (_, path) => path, localStorage: { setItem() {}, getItem: () => null },
    setTimeout, clearTimeout, showToast() {}, refreshInterface() {}, renderCard() {}, console,
    ...overrides
  };
  vm.createContext(context);
  vm.runInContext(source.slice(start, end) + '\nthis.game=G; this.loadRemoteSave=loadRemote; this.persistSave=persist;', context);
  return context;
}

test('resposta de conta antiga não altera a coleção depois de trocar usuário', async () => {
  let finish;
  const ctx = persistenceHarness({ get: () => new Promise(resolve => { finish = resolve; }) });
  ctx.game.uid = 'old-user';
  const loading = ctx.loadRemoteSave();
  ctx.game.uid = 'new-user'; ctx.game.authEpoch++;
  finish({ val: () => ({ species: { pikachu: { count: 50 } } }) });
  await loading;
  assert.equal(ctx.game.dex.pikachu, undefined);
});

test('salvamento atrasado de um usuário não grava na conta seguinte', async () => {
  let timer, writes = 0;
  const ctx = persistenceHarness({
    setTimeout: callback => { timer = callback; return 1; }, clearTimeout() {},
    set: async () => { writes++; }
  });
  ctx.game.uid = 'alice'; ctx.persistSave();
  ctx.game.uid = 'bob'; ctx.game.authEpoch++;
  await timer();
  assert.equal(writes, 0);
});

test('save do jogo mantém a coleção antiga e usa somente captureDex, sem tocar na carteira ou no bridge', async () => {
  let timer;
  const writes = [];
  const ctx = persistenceHarness({
    setTimeout: callback => { timer = callback; return 1; }, clearTimeout() {},
    set: async (path, value) => writes.push({ path, value })
  });
  ctx.game.uid = 'alice'; ctx.game.remoteReady=true; ctx.game.dex = { brasilho: { count: 3 }, pikachu: { count: 1 } };
  ctx.persistSave(); await timer();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].path, 'captureDex/alice');
  assert.equal(writes[0].value.species.brasilho.count, 3);
  assert.equal(writes[0].value.species.pikachu.count, 1);
});

test('a primeira gravação na conta espera a leitura remota, evitando apagar o save de outro aparelho', async () => {
  let sequence=0;
  const timers=new Map(), writes=[];
  const ctx=persistenceHarness({
    get:async()=>({val:()=>({species:{pikachu:{count:1}}})}),
    setTimeout:callback=>{const id=++sequence;timers.set(id,callback);return id;},
    clearTimeout:id=>timers.delete(id),
    set:async(path,value)=>writes.push({path,value})
  });
  ctx.game.uid='alice';
  ctx.persistSave();
  await timers.get(sequence)();
  assert.equal(writes.length,0);
  await ctx.loadRemoteSave();
  assert.equal(ctx.game.remoteReady,true);
  await timers.get(sequence)();
  assert.equal(writes.length,1);
  assert.equal(writes[0].value.species.pikachu.count,1);
});

