import { SPECIES_BY_DEX } from './pokemon-data.js';

export const STARTER_DEX = [1, 4, 7];
export const TEAM_SIZE = 6;
const BOX_SIZE = 240;

export const MOVES = {
  tackle: { name: 'Investida', type: 'normal', power: 40 },
  quickattack: { name: 'Ataque Rápido', type: 'normal', power: 40, priority: 1 },
  vinewhip: { name: 'Chicote de Vinha', type: 'grass', power: 45 },
  ember: { name: 'Brasa', type: 'fire', power: 40, special: true },
  watergun: { name: "Jato d'Água", type: 'water', power: 40, special: true },
  thundershock: { name: 'Choque do Trovão', type: 'electric', power: 40, special: true },
  gust: { name: 'Rajada', type: 'flying', power: 40, special: true },
  poisonsting: { name: 'Picada Venenosa', type: 'poison', power: 35 },
  bugbite: { name: 'Picada', type: 'bug', power: 40 },
  confusion: { name: 'Confusão', type: 'psychic', power: 50, special: true },
  lick: { name: 'Lambida', type: 'ghost', power: 30 },
  rockthrow: { name: 'Lançamento de Pedra', type: 'rock', power: 50 },
  mudslap: { name: 'Tapa de Lama', type: 'ground', power: 40, special: true },
  karatechop: { name: 'Golpe de Karatê', type: 'fighting', power: 50 },
  powdersnow: { name: 'Neve em Pó', type: 'ice', power: 40, special: true },
  dragonbreath: { name: 'Sopro do Dragão', type: 'dragon', power: 40, special: true },
  bite: { name: 'Mordida', type: 'dark', power: 40 },
  metalclaw: { name: 'Garra de Metal', type: 'steel', power: 40 },
  fairywind: { name: 'Vento de Fada', type: 'fairy', power: 40, special: true },
  splash: { name: 'Splash', type: 'normal', power: 0 }
};

const TYPE_MOVE = {
  normal: 'quickattack', grass: 'vinewhip', fire: 'ember', water: 'watergun',
  electric: 'thundershock', flying: 'gust', poison: 'poisonsting', bug: 'bugbite',
  psychic: 'confusion', ghost: 'lick', rock: 'rockthrow', ground: 'mudslap',
  fighting: 'karatechop', ice: 'powdersnow', dragon: 'dragonbreath',
  dark: 'bite', steel: 'metalclaw', fairy: 'fairywind'
};

// O mesmo quadro de efetividade usado nas batalhas Pokémon do site.
const TYPE_EFFECT = {
  normal: { rock: .5, ghost: 0, steel: .5 },
  fire: { fire: .5, water: .5, grass: 2, ice: 2, bug: 2, rock: .5, dragon: .5, steel: 2 },
  water: { fire: 2, water: .5, grass: .5, ground: 2, rock: 2, dragon: .5 },
  electric: { water: 2, electric: .5, grass: .5, ground: 0, flying: 2, dragon: .5 },
  grass: { fire: .5, water: 2, grass: .5, poison: .5, ground: 2, flying: .5, bug: .5, rock: 2, dragon: .5, steel: .5 },
  ice: { fire: .5, water: .5, grass: 2, ice: .5, ground: 2, flying: 2, dragon: 2, steel: .5 },
  fighting: { normal: 2, ice: 2, poison: .5, flying: .5, psychic: .5, bug: .5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: .5 },
  poison: { grass: 2, poison: .5, ground: .5, rock: .5, ghost: .5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: .5, poison: 2, ground: 1, flying: 0, bug: .5, rock: 2, steel: 2 },
  flying: { electric: .5, grass: 2, fighting: 2, bug: 2, rock: .5, steel: .5 },
  psychic: { fighting: 2, poison: 2, psychic: .5, dark: 0, steel: .5 },
  bug: { fire: .5, grass: .5, fighting: .5, poison: .5, flying: .5, psychic: 2, ghost: .5, dark: 2, steel: .5, fairy: .5 },
  rock: { fire: 2, ice: 2, fighting: .5, ground: .5, flying: 2, bug: 2, steel: .5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: .5 },
  dragon: { dragon: 2, steel: .5, fairy: 0 },
  dark: { fighting: .5, psychic: 2, ghost: 2, dark: .5, fairy: .5 },
  steel: { fire: .5, water: .5, electric: .5, ice: 2, rock: 2, steel: .5, fairy: 2 },
  fairy: { fire: .5, fighting: 2, poison: .5, dragon: 2, dark: 2, steel: .5 }
};

const integer = (value, fallback, min, max) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, Math.floor(number))) : fallback;
};

function statsAt(species, level) {
  const stats = {};
  for (const [key, base] of Object.entries(species.baseStats)) {
    const value = Math.floor((2 * base + 15) * level / 100);
    stats[key] = value + (key === 'hp' ? level + 10 : 5);
  }
  return stats;
}

function movesFor(species) {
  if (species.dex === 129) return ['splash', 'tackle'];
  return [...new Set(['tackle', ...species.types.map(type => TYPE_MOVE[type]).filter(Boolean)])].slice(0, 4);
}

export function createPokemon(dex, level = 5, options = {}) {
  const species = SPECIES_BY_DEX[dex];
  if (!species) throw new Error('Pokémon não encontrado.');
  level = integer(level, 5, 1, 100);
  const stats = statsAt(species, level);
  return {
    uid: options.uid || globalThis.crypto?.randomUUID?.() || 'pk-' + Date.now() + '-' + Math.random().toString(36).slice(2),
    speciesId: species.id, dex: species.dex, level, shiny: Boolean(options.shiny),
    hp: stats.hp, maxHp: stats.hp, stats, moves: movesFor(species), xp: 0
  };
}

function normalizePokemon(value) {
  if (!value || !SPECIES_BY_DEX[value.dex]) return null;
  const pokemon = createPokemon(value.dex, value.level, { uid: String(value.uid || ''), shiny: value.shiny });
  pokemon.hp = integer(value.hp, pokemon.maxHp, 0, pokemon.maxHp);
  pokemon.xp = integer(value.xp, 0, 0, pokemon.level * 18 - 1);
  return pokemon;
}

export function normalizeAdventure(value = {}) {
  const team = (Array.isArray(value.team) ? value.team : []).map(normalizePokemon).filter(Boolean).slice(0, TEAM_SIZE);
  const ids = new Set(team.map(pokemon => pokemon.uid));
  const box = (Array.isArray(value.box) ? value.box : []).map(normalizePokemon)
    .filter(pokemon => { if (!pokemon || ids.has(pokemon.uid)) return false; ids.add(pokemon.uid); return true; }).slice(0, BOX_SIZE);
  return { version: 2, team, box, savedAt: integer(value.savedAt, 0, 0, Number.MAX_SAFE_INTEGER) };
}

export function addCaughtPokemon(adventure, pokemon) {
  const result = normalizeAdventure(adventure);
  const caught = normalizePokemon(pokemon);
  if (!caught) return result;
  caught.hp = caught.maxHp;
  if (result.team.length < TEAM_SIZE) result.team.push(caught);
  else if (result.box.length < BOX_SIZE) result.box.push(caught);
  return result;
}

// Ao trocar de aparelho, preservamos os Pokémon das duas cópias. Para a mesma
// instância, a cópia mais recente mantém HP, nível e experiência.
export function mergeAdventure(localValue, remoteValue) {
  const local = normalizeAdventure(localValue), remote = normalizeAdventure(remoteValue);
  if (!remote.team.length) return local;
  if (!local.team.length) return remote;
  const latest = remote.savedAt > local.savedAt ? remote : local;
  const older = latest === remote ? local : remote;
  const ids = new Set(latest.team.map(pokemon => pokemon.uid));
  const box = [];
  for (const pokemon of [...latest.box, ...older.team, ...older.box]) {
    if (ids.has(pokemon.uid)) continue;
    ids.add(pokemon.uid); box.push(pokemon);
  }
  return normalizeAdventure({ ...latest, box });
}

export function gainExperience(pokemon, defeated) {
  const result = { ...pokemon, stats: { ...pokemon.stats }, moves: [...pokemon.moves] };
  result.xp += Math.max(10, defeated.level * 8);
  const previousLevel = result.level;
  while (result.level < 100 && result.xp >= result.level * 18) {
    result.xp -= result.level * 18;
    result.level++;
  }
  if (result.level > previousLevel) {
    const stats = statsAt(SPECIES_BY_DEX[result.dex], result.level);
    result.hp += stats.hp - result.maxHp;
    result.maxHp = stats.hp;
    result.stats = stats;
  }
  return result;
}

export function beginBattle(player, wild) {
  return {
    player: normalizePokemon(player), wild: normalizePokemon(wild),
    turn: 0, fleeAttempts: 0, result: null, log: []
  };
}

export function effectiveness(moveType, defenderTypes) {
  return defenderTypes.reduce((value, type) => value * (TYPE_EFFECT[moveType]?.[type] ?? 1), 1);
}

function hit(attacker, defender, moveId, random, log) {
  const move = MOVES[moveId] || MOVES.tackle;
  const species = SPECIES_BY_DEX[attacker.dex];
  const target = SPECIES_BY_DEX[defender.dex];
  const effect = effectiveness(move.type, target.types);
  log.push(species.name + ' usou ' + move.name + '!');
  if (!move.power) { log.push('Mas nada aconteceu.'); return defender; }
  if (!effect) { log.push('Não afetou ' + target.name + '.'); return defender; }
  const attack = attacker.stats[move.special ? 'specialAttack' : 'attack'];
  const defense = defender.stats[move.special ? 'specialDefense' : 'defense'];
  const stab = species.types.includes(move.type) ? 1.5 : 1;
  const base = (2 * attacker.level / 5 + 2) * move.power * attack / defense / 50 + 2;
  const damage = Math.max(1, Math.floor(base * stab * effect * (.85 + random() * .15)));
  if (effect > 1) log.push('É supereficaz!');
  else if (effect < 1) log.push('Não é muito eficaz.');
  const hp = Math.max(0, defender.hp - damage);
  if (!hp) log.push(target.name + ' desmaiou.');
  return { ...defender, hp };
}

function enemyMove(battle, random) {
  const moves = battle.wild.moves;
  return moves[Math.min(moves.length - 1, Math.floor(random() * moves.length))];
}

function counterAttack(battle, random) {
  if (battle.wild.hp <= 0 || battle.result) return;
  battle.player = hit(battle.wild, battle.player, enemyMove(battle, random), random, battle.log);
  if (!battle.player.hp) battle.result = 'fainted';
}

export function captureChance(wild) {
  const species = SPECIES_BY_DEX[wild.dex];
  const health = (3 * wild.maxHp - 2 * wild.hp) / (3 * wild.maxHp);
  return Math.max(.02, Math.min(.95, species.catchRate / 255 * health * 1.5));
}

// Um clique resolve exatamente um turno. A interface decide quando liberar o próximo.
export function takeTurn(current, action, random = Math.random) {
  if (current.result) return current;
  const battle = { ...current, player: { ...current.player }, wild: { ...current.wild }, log: [], turn: current.turn + 1 };
  if (action.type === 'ball') {
    battle.log.push('Você lançou uma Pokébola!');
    if (random() < captureChance(battle.wild)) {
      battle.result = 'caught';
      battle.log.push('Capturado! ' + SPECIES_BY_DEX[battle.wild.dex].name + ' entrou na Pokédex.');
    } else {
      battle.log.push('O Pokémon escapou da Pokébola!');
      counterAttack(battle, random);
    }
    return battle;
  }
  if (action.type === 'run') {
    battle.fleeAttempts++;
    const chance = Math.min(1, .4 + .25 * battle.player.stats.speed / battle.wild.stats.speed + .15 * battle.fleeAttempts);
    if (random() < chance) { battle.result = 'escaped'; battle.log.push('Você conseguiu fugir!'); }
    else { battle.log.push('Não foi possível fugir!'); counterAttack(battle, random); }
    return battle;
  }
  if (action.type === 'switch') {
    const replacement = normalizePokemon(action.pokemon);
    if (!replacement || !replacement.hp || replacement.uid === battle.player.uid) return current;
    battle.player = replacement;
    battle.log.push('Vai, ' + SPECIES_BY_DEX[replacement.dex].name + '!');
    counterAttack(battle, random);
    return battle;
  }
  const moveId = battle.player.moves[action.moveIndex];
  if (action.type !== 'move' || !moveId) return current;
  const foeMove = enemyMove(battle, random);
  const priority = MOVES[moveId].priority || 0;
  const foePriority = MOVES[foeMove].priority || 0;
  const first = priority !== foePriority ? priority > foePriority : battle.player.stats.speed >= battle.wild.stats.speed;
  const attackPlayer = () => { battle.wild = hit(battle.player, battle.wild, moveId, random, battle.log); };
  const attackEnemy = () => { battle.player = hit(battle.wild, battle.player, foeMove, random, battle.log); };
  if (first) {
    attackPlayer();
    if (battle.wild.hp) attackEnemy();
  } else {
    attackEnemy();
    if (battle.player.hp) attackPlayer();
  }
  if (!battle.wild.hp) {
    battle.result = 'victory';
    battle.player = gainExperience(battle.player, battle.wild);
    battle.log.push('Seu Pokémon ganhou experiência.');
  } else if (!battle.player.hp) battle.result = 'fainted';
  return battle;
}

export function nextHealthy(team) { return team.find(pokemon => pokemon.hp > 0) || null; }

export function pickEncounter(species, habitat, random = Math.random) {
  const pool = species.filter(pokemon => pokemon.habitat === 'any'
    || pokemon.habitat === 'grass' && !habitat.sand
    || pokemon.habitat === 'shore' && habitat.shore
    || pokemon.habitat === 'forest' && habitat.forest
    || pokemon.habitat === 'sand' && habitat.sand
    || ['cave', 'rock'].includes(pokemon.habitat) && habitat.rock);
  if (!pool.length) return species[0];
  const weights = { comum: 60, incomum: 26, raro: 10, epico: 3.4, lendario: .6 };
  const total = pool.reduce((sum, pokemon) => sum + weights[pokemon.rarity], 0);
  let draw = random() * total;
  for (const pokemon of pool) {
    draw -= weights[pokemon.rarity];
    if (draw <= 0) return pokemon;
  }
  return pool[pool.length - 1];
}

