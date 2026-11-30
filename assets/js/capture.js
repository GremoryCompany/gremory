// Pokémon — exploração de Kanto e batalhas por turnos dentro do mapa existente.
// Esta aventura guarda seu próprio progresso; não altera a economia nem a equipe da Charlotte.
import {getApps,getApp} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js';
import {getDatabase,ref,get,set} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';
import {SPECIES,SPECIES_BY_DEX,TYPES} from './pokemon-data.js';
import {STARTER_DEX,TEAM_SIZE,MOVES,createPokemon,normalizeAdventure,mergeAdventure,addCaughtPokemon,beginBattle,takeTurn,nextHealthy,pickEncounter} from './pokemon-battle.js';
import {drawPokemon as drawCreature,preloadSprites,onSpritesReady} from './pokemon-sprites.js';

const TILE = 48;
const RARITY = {
  comum:{name:'Comum',color:'#c9c4c8'}, incomum:{name:'Incomum',color:'#6fe0a0'},
  raro:{name:'Raro',color:'#6fb6ff'}, epico:{name:'Épico',color:'#c68cff'},
  lendario:{name:'Lendário',color:'#efc982'}
};

// ---------- ruído / mundo ----------
const hash=(x,y,s=0)=>{let h=(x*374761393+y*668265263+s*982451653)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967296};
const lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
function noise(x,y,s){const xi=Math.floor(x),yi=Math.floor(y),xf=smooth(x-xi),yf=smooth(y-yi);return lerp(lerp(hash(xi,yi,s),hash(xi+1,yi,s),xf),lerp(hash(xi,yi+1,s),hash(xi+1,yi+1,s),xf),yf)}
const fbm=(x,y,s)=>noise(x,y,s)*.6+noise(x*2.1,y*2.1,s+7)*.3+noise(x*4.3,y*4.3,s+13)*.1;
const tileCache=new Map();
function tileAt(tx,ty){const k=tx+','+ty;let t=tileCache.get(k);if(t)return t;
 const h=fbm(tx*.045,ty*.045,1),m=fbm(tx*.06,ty*.06,2),f=fbm(tx*.08,ty*.08,3),r=hash(tx,ty,9);
 if(Math.abs(tx)<3&&Math.abs(ty)<3)t='grass';
 else if(h<.32)t='water';else if(h<.355)t='sand';
 else if(f>.6&&r>.35)t='tree';
 else if(m>.53)t='tall';else if(r<.05)t='flower';else if(h>.72&&r<.15)t='rock';else t='grass';
 if(tileCache.size>40000)tileCache.clear();tileCache.set(k,t);return t}
const solid=t=>t==='water'||t==='tree'||t==='rock';
function habitatOf(tx, ty, night) {
  const here = tileAt(tx, ty);
  let shore = false, forest = false, rock = false;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const terrain = tileAt(tx + dx, ty + dy);
    if (terrain === 'water') shore = true;
    if (terrain === 'tree') forest = true;
    if (terrain === 'rock') rock = true;
  }
  return { here, shore, forest, rock, night, sand: here === 'sand' };
}
function pickSpecies(habitat, random) { return pickEncounter(SPECIES, habitat, () => random); }

// ---------- som ----------
let actx=null,muted=localStorage.getItem('gremory:captureMute')==='1';
function tone(f,d,{type='sine',g=.06,at=0,slide=0}={}){if(muted)return;if(!actx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;actx=new C()}if(actx.state==='suspended')actx.resume();const t=actx.currentTime+at,o=actx.createOscillator(),gn=actx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(f*slide,t+d);gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(g,t+.01);gn.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(gn).connect(actx.destination);o.start(t);o.stop(t+d+.05)}
const SFX={step:()=>tone(180+Math.random()*40,.05,{type:'triangle',g:.015}),appear:()=>{tone(660,.12,{g:.05});tone(990,.18,{g:.04,at:.1})},encounter:()=>[392,523,659,784].forEach((f,i)=>tone(f,.14,{type:'square',g:.035,at:i*.07})),throw:()=>tone(300,.4,{type:'triangle',g:.05,slide:2.6}),shake:()=>tone(140,.12,{type:'square',g:.04}),caught:()=>[523,659,784,1046,1318].forEach((f,i)=>tone(f,.22,{type:'triangle',g:.06,at:i*.08})),fail:()=>tone(330,.35,{type:'sawtooth',g:.04,slide:.5}),flee:()=>tone(500,.3,{type:'sine',g:.04,slide:.4})};

// ---------- progresso da aventura ----------
const G = {
  open: false, root: null, cv: null, ctx: null, dpr: 1, w: 0, h: 0, last: 0, raf: 0, t: 0,
  px: 0, py: 0, vx: 0, vy: 0, face: 1, walk: 0, stepAcc: 0, target: null,
  keys: new Set(), joy: null, spawns: [], nextId: 1, enc: null, dex: {},
  adventure: normalizeAdventure(), uid: '', save: 0, toast: null, lastSpawn: 0,
  encounterDistance: 0, encounterCooldown: 0, panelMode: 'dex', authEpoch: 0,
  remoteReady: false, remoteLoading: false
};
const storageKey = kind => 'gremory:' + kind + ':' + (G.uid || 'anon');
const knownSpecies = () => SPECIES.filter(species => G.dex[species.id]?.count > 0);
const caughtTotal = () => knownSpecies().reduce((sum, species) => sum + G.dex[species.id].count, 0);
const speciesCaught = () => knownSpecies().length;
const isNight = () => { const hour = new Date().getHours(); return hour >= 19 || hour < 6; };
const $ = id => G.root?.querySelector('#' + id);

function safeCount(value) {
  return Number.isFinite(Number(value)) ? Math.max(0, Math.min(99999, Math.floor(Number(value)))) : 0;
}

function normalizeDex(value) {
  const dex = {};
  for (const [id, row] of Object.entries(value || {})) {
    // As capturas antigas do jogo original ficam guardadas sem virar Pokémon inventados.
    if (!/^[a-z]{3,20}$/.test(id) || !row || typeof row !== 'object') continue;
    dex[id] = {
      count: safeCount(row.count), shiny: safeCount(row.shiny), seen: safeCount(row.seen),
      firstAt: Number.isFinite(row.firstAt) ? row.firstAt : 0
    };
  }
  return dex;
}

function loadLocal() {
  try { G.dex = normalizeDex(JSON.parse(localStorage.getItem(storageKey('captureDex')) || '{}')); }
  catch { G.dex = {}; }
  try { G.adventure = normalizeAdventure(JSON.parse(localStorage.getItem(storageKey('pokemonAdventure')) || '{}')); }
  catch { G.adventure = normalizeAdventure(); }
}

function saveLocal() {
  try {
    localStorage.setItem(storageKey('captureDex'), JSON.stringify(G.dex));
    localStorage.setItem(storageKey('pokemonAdventure'), JSON.stringify(G.adventure));
  } catch { showToast('Armazenamento do aparelho cheio. Não feche o jogo antes de sincronizar.'); }
}

function fbdb() {
  try { return getApps().length ? getDatabase(getApp()) : null; } catch { return null; }
}

async function loadRemote() {
  const db = fbdb(), uid = G.uid, epoch = G.authEpoch;
  if (!db || !uid) return;
  G.remoteLoading = true;
  refreshInterface();
  let timer;
  try {
    const snapshot = await Promise.race([
      get(ref(db, 'captureDex/' + uid)),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Sincronização indisponível')), 8000); })
    ]);
    if (uid !== G.uid || epoch !== G.authEpoch) return;
    const remote = snapshot.val() || {};
    for (const [id, row] of Object.entries(normalizeDex(remote.species))) {
      const local = G.dex[id] || {};
      const dates = [local.firstAt, row.firstAt].filter(value => value > 0);
      G.dex[id] = {
        count: Math.max(local.count || 0, row.count), shiny: Math.max(local.shiny || 0, row.shiny),
        seen: Math.max(local.seen || 0, row.seen), firstAt: dates.length ? Math.min(...dates) : 0
      };
    }
    G.adventure = mergeAdventure(G.adventure, remote.adventure);
    G.remoteReady = true;
    persist();
  } catch (error) {
    console.info('[POKÉMON] Progresso disponível neste aparelho:', error?.code || error?.message);
    if (uid === G.uid && epoch === G.authEpoch && G.open) showToast('Sem sincronização agora. Sua aventura será salva neste aparelho.');
  } finally {
    clearTimeout(timer);
    if (uid === G.uid && epoch === G.authEpoch) {
      G.remoteLoading = false;
      if (G.adventure.team.length && G.root) $('cgStarter').hidden = true;
      refreshInterface();
    }
  }
}

function persist() {
  G.adventure.savedAt = Date.now();
  saveLocal();
  clearTimeout(G.save);
  const uid = G.uid, epoch = G.authEpoch;
  const payload = {
    species: normalizeDex(G.dex),
    total: Object.values(G.dex).reduce((sum, row) => sum + (row.count || 0), 0),
    updatedAt: Date.now(), adventure: normalizeAdventure(G.adventure)
  };
  G.save = setTimeout(async () => {
    const db = fbdb();
    if (!db || !uid || !G.remoteReady || uid !== G.uid || epoch !== G.authEpoch) return;
    try { await set(ref(db, 'captureDex/' + uid), payload); }
    catch (error) {
      console.info('[POKÉMON] Progresso salvo neste aparelho:', error?.code || error?.message);
      if (G.open) showToast('Salvo neste aparelho. A sincronização com a conta está indisponível.');
    }
  }, 1200);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function showToast(text) {
  if (!G.root) return;
  const node = $('cgToast');
  node.textContent = text;
  node.hidden = false;
  node.classList.remove('show');
  void node.offsetWidth;
  node.classList.add('show');
  clearTimeout(G.toast);
  G.toast = setTimeout(() => { node.hidden = true; }, 3200);
}

function stopMovement() {
  G.keys.clear(); G.target = null; G.joy = null; G.vx = 0; G.vy = 0;
}

function build() {
  if (G.root) return;
  const root = el('div', 'cg-root');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Pokémon');
  root.innerHTML = [
    '<canvas class="cg-canvas" aria-label="Mapa Pokémon"></canvas>',
    '<div class="cg-hud"><div class="cg-title"><b>Pokémon</b><small id="cgCount"></small></div>',
    '<div class="cg-actions"><button type="button" class="cg-btn" id="cgTeamBtn">Equipe</button>',
    '<button type="button" class="cg-btn" id="cgDexBtn">Pokédex</button>',
    '<button type="button" class="cg-btn" id="cgMuteBtn" aria-label="Alternar som"></button>',
    '<button type="button" class="cg-btn" id="cgCloseBtn" aria-label="Sair do jogo">✕</button></div></div>',
    '<div class="cg-hint" id="cgHint">WASD/setas para andar · explore o mato para encontrar Pokémon</div>',
    '<div class="cg-toast" id="cgToast" role="status" hidden></div>',
    '<section class="cg-enc" id="cgEnc" aria-label="Batalha Pokémon" hidden>',
    '<div class="cg-battle-stats"><div id="cgPlayerStatus"></div><div id="cgWildStatus"></div></div>',
    '<canvas class="cg-enc-canvas" id="cgEncCanvas" aria-label="Seu Pokémon e o Pokémon selvagem"></canvas>',
    '<div class="cg-enc-msg" id="cgEncMsg" role="status" aria-live="polite"></div>',
    '<div class="cg-moves" id="cgMoves"></div><div class="cg-enc-actions">',
    '<button type="button" class="cg-btn big primary" id="cgThrowBtn">◓ Pokébola</button>',
    '<button type="button" class="cg-btn big" id="cgSwitchBtn">Trocar Pokémon</button>',
    '<button type="button" class="cg-btn big" id="cgRunBtn">Fugir</button></div></section>',
    '<div class="cg-panel" id="cgPanel" hidden><div class="cg-panel-card">',
    '<div class="cg-panel-head"><b id="cgPanelTitle">Pokédex</b><span id="cgPanelStats"></span>',
    '<button type="button" class="cg-btn" id="cgPanelClose" aria-label="Fechar painel">✕</button></div>',
    '<div id="cgPanelTools"></div><div class="cg-dex" id="cgDex"></div></div></div>',
    '<div class="cg-panel" id="cgStarter" hidden><div class="cg-panel-card cg-starter-card">',
    '<span class="tag">SUA AVENTURA COMEÇA AQUI</span><h2>Escolha seu Pokémon inicial</h2>',
    '<p>Explore o mato, enfraqueça Pokémon em batalhas por turnos e tente capturá-los.</p>',
    '<p id="cgStarterLoad" role="status" hidden></p>',
    '<div class="cg-starters" id="cgStarterChoices"></div>',
    '<small>Esta aventura tem coleção própria. Seus Pokémon e saldo da Charlotte são preservados.</small>',
    '</div></div>'
  ].join('\n');
  document.body.append(root);
  G.root = root;
  G.cv = root.querySelector('.cg-canvas');
  G.ctx = G.cv.getContext('2d');
  $('cgCloseBtn').onclick = close;
  $('cgDexBtn').onclick = () => openPanel('dex');
  $('cgTeamBtn').onclick = () => openPanel('team');
  $('cgPanelClose').onclick = closePanel;
  $('cgPanel').onclick = event => { if (event.target.id === 'cgPanel') closePanel(); };
  $('cgMuteBtn').onclick = () => {
    muted = !muted;
    localStorage.setItem('gremory:captureMute', muted ? '1' : '0');
    $('cgMuteBtn').textContent = muted ? '🔇' : '🔊';
  };
  $('cgMuteBtn').textContent = muted ? '🔇' : '🔊';
  $('cgThrowBtn').onclick = () => doBattleAction({ type: 'ball' });
  $('cgRunBtn').onclick = () => doBattleAction({ type: 'run' });
  $('cgSwitchBtn').onclick = () => openPanel('team');
  addEventListener('keydown', handleKeyDown);
  addEventListener('keyup', event => G.keys.delete(event.key.toLowerCase()));
  addEventListener('blur', stopMovement);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopMovement(); });
  addEventListener('resize', resize);
  G.cv.addEventListener('pointerdown', event => {
    if (overlayOpen()) return;
    G.cv.setPointerCapture(event.pointerId);
    if (event.pointerType !== 'mouse') {
      G.joy = { id: event.pointerId, x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY };
    } else G.target = screenToWorld(event.clientX, event.clientY);
  });
  G.cv.addEventListener('pointermove', event => {
    if (G.joy?.id === event.pointerId) { G.joy.x = event.clientX; G.joy.y = event.clientY; }
    else if (event.buttons & 1 && event.pointerType === 'mouse' && !overlayOpen()) {
      G.target = screenToWorld(event.clientX, event.clientY);
    }
  });
  const pointerUp = event => {
    if (G.joy?.id !== event.pointerId) return;
    if (Math.hypot(G.joy.x - G.joy.x0, G.joy.y - G.joy.y0) < 8) G.target = screenToWorld(event.clientX, event.clientY);
    G.joy = null;
  };
  G.cv.addEventListener('pointerup', pointerUp);
  G.cv.addEventListener('pointercancel', pointerUp);
}

function overlayOpen() {
  return Boolean(G.enc || !$('cgPanel')?.hidden || !$('cgStarter')?.hidden);
}

function handleKeyDown(event) {
  if (!G.open) return;
  const key = event.key.toLowerCase();
  if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift',' ','tab','escape'].includes(key)) event.preventDefault();
  if (key === 'escape') {
    if (!$('cgPanel').hidden) closePanel();
    else if (G.enc) doBattleAction({ type: 'run' });
    else close();
    return;
  }
  if (!$('cgStarter').hidden) return;
  if (!$('cgPanel').hidden) return;
  if (G.enc) {
    if (event.repeat) return;
    if (/^[1-4]$/.test(key)) doBattleAction({ type: 'move', moveIndex: Number(key) - 1 });
    if (key === ' ') doBattleAction({ type: 'ball' });
    return;
  }
  if (key === 'c' || key === 'tab') { event.preventDefault(); openPanel('dex'); return; }
  G.keys.add(key);
  G.target = null;
}

function resize() {
  if (!G.cv) return;
  G.dpr = Math.min(2, devicePixelRatio || 1);
  G.w = innerWidth; G.h = innerHeight;
  G.cv.width = G.w * G.dpr; G.cv.height = G.h * G.dpr;
  const canvas = $('cgEncCanvas'), bounds = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, bounds.width * G.dpr);
  canvas.height = Math.max(1, bounds.height * G.dpr);
}
const screenToWorld = (x, y) => ({ x: G.px + x - G.w / 2, y: G.py + y - G.h / 2 });

function renderHud() {
  if (G.root) $('cgCount').textContent = speciesCaught() + '/151 na Pokédex · ' + caughtTotal() + ' obtidos';
}

function refreshInterface() {
  renderCard();
  if (!G.root) return;
  renderHud();
  if (!$('cgPanel').hidden) renderPanel();
  if (G.open && !G.adventure.team.length) renderStarters();
}

function renderStarters() {
  stopMovement();
  $('cgStarter').hidden = false;
  $('cgStarterLoad').hidden = !G.remoteLoading;
  $('cgStarterLoad').textContent = G.remoteLoading ? 'Carregando seu progresso salvo…' : '';
  const container = $('cgStarterChoices');
  container.replaceChildren();
  for (const dex of STARTER_DEX) {
    const species = SPECIES_BY_DEX[dex];
    const button = el('button', 'cg-starter-choice');
    button.type = 'button';
    button.disabled = G.remoteLoading;
    button.dataset.dex = String(dex);
    const canvas = el('canvas');
    canvas.width = 120; canvas.height = 110;
    drawCreature(canvas.getContext('2d'), species, 60, 55, 1.3, 0);
    button.append(canvas, el('b', '', species.name), el('small', '', species.types.map(type => TYPES[type].name).join(' / ')));
    button.onclick = () => chooseStarter(dex);
    container.append(button);
  }
}

function chooseStarter(dex) {
  if (G.adventure.team.length || G.remoteLoading || !STARTER_DEX.includes(dex)) return;
  const pokemon = createPokemon(dex, 5);
  G.adventure.team = [pokemon];
  const species = SPECIES_BY_DEX[dex];
  const row = G.dex[species.id] || { count: 0, seen: 0, shiny: 0 };
  G.dex[species.id] = { ...row, count: row.count + 1, seen: row.seen + 1, firstAt: row.firstAt || Date.now() };
  $('cgStarter').hidden = true;
  persist(); renderHud(); renderCard();
  showToast(species.name + ' está na sua equipe. Vá explorar o mato!');
}

function openPanel(mode) {
  if (!G.adventure.team.length) { renderStarters(); return; }
  if (G.enc?.busy) return;
  stopMovement();
  G.panelMode = mode;
  renderPanel();
  $('cgPanel').hidden = false;
}

function closePanel() { $('cgPanel').hidden = true; stopMovement(); }

function pokemonCard(species, pokemon, label, onSelect) {
  const card = el('div', 'cg-dex-card known');
  const canvas = el('canvas');
  canvas.width = 120; canvas.height = 110;
  drawCreature(canvas.getContext('2d'), species, 60, 55, 1.2, 0, pokemon.shiny);
  card.append(canvas, el('b', '', species.name));
  card.append(el('small', '', 'Nv. ' + pokemon.level + ' · HP ' + pokemon.hp + '/' + pokemon.maxHp));
  const button = el('button', 'cg-btn', label);
  button.type = 'button'; button.disabled = !pokemon.hp;
  button.onclick = onSelect; card.append(button);
  return card;
}

function renderPanel() {
  if (!G.root) return;
  const box = $('cgDex'), tools = $('cgPanelTools');
  box.replaceChildren(); tools.replaceChildren();
  $('cgPanelTitle').textContent = G.panelMode === 'team' ? 'Sua equipe' : 'Pokédex de Kanto';
  if (G.panelMode === 'team') {
    $('cgPanelStats').textContent = G.adventure.team.length + '/6 na equipe · ' + G.adventure.box.length + ' no PC';
    const heal = el('button', 'cg-btn primary', 'Descansar e curar a equipe');
    heal.type = 'button'; heal.disabled = Boolean(G.enc); heal.onclick = () => { healTeam(); renderPanel(); };
    tools.append(heal);
    G.adventure.team.forEach((pokemon, index) => {
      const active = G.enc ? G.enc.battle.player.uid === pokemon.uid : index === 0;
      const card = pokemonCard(SPECIES_BY_DEX[pokemon.dex], pokemon, active ? 'Ativo' : 'Usar Pokémon', () => selectTeam(index));
      if (active) card.querySelector('button').disabled = true;
      box.append(card);
    });
    G.adventure.box.forEach((pokemon, index) => {
      box.append(pokemonCard(SPECIES_BY_DEX[pokemon.dex], pokemon, 'PC → equipe', () => selectBox(index)));
    });
    return;
  }
  $('cgPanelStats').textContent = speciesCaught() + '/151 espécies · ' + caughtTotal() + ' obtidos';
  for (const species of SPECIES) {
    const row = G.dex[species.id] || {}, known = row.count > 0, seen = row.seen > 0;
    const card = el('div', 'cg-dex-card' + (known ? ' known' : ''));
    const canvas = el('canvas'); canvas.width = 120; canvas.height = 110;
    const context = canvas.getContext('2d');
    if (known || seen) {
      drawCreature(context, species, 60, 55, 1.2, 0, false);
      if (!known) { context.globalCompositeOperation = 'source-atop'; context.fillStyle = 'rgba(10,15,15,.7)'; context.fillRect(0,0,120,110); }
    } else {
      context.fillStyle = '#64735e'; context.font = '40px monospace'; context.textAlign = 'center'; context.fillText('?',60,65);
    }
    card.append(canvas, el('small', '', '#' + String(species.dex).padStart(3, '0')));
    card.append(el('b', '', known || seen ? species.name : '???'));
    card.append(el('small', '', known ? species.types.map(type => TYPES[type].name).join(' / ') : seen ? 'Visto, não capturado' : 'Não encontrado'));
    if (known) card.append(el('span', 'cg-dex-count', '×' + row.count + (row.shiny ? ' · ✦' + row.shiny : '')));
    box.append(card);
  }
}

function healTeam(showMessage = true) {
  if (G.enc) return;
  G.adventure.team.forEach(pokemon => { pokemon.hp = pokemon.maxHp; });
  persist();
  if (showMessage) showToast('Sua equipe foi curada. Pronta para explorar!');
}

function selectTeam(index) {
  const pokemon = G.adventure.team[index];
  if (!pokemon?.hp) return;
  closePanel();
  if (G.enc) doBattleAction({ type: 'switch', pokemon });
  else { G.adventure.team.splice(index,1); G.adventure.team.unshift(pokemon); persist(); }
}

function selectBox(index) {
  if (G.enc) { showToast('Troque os Pokémon do PC fora da batalha.'); return; }
  const pokemon = G.adventure.box[index];
  if (!pokemon?.hp) return;
  if (G.adventure.team.length < TEAM_SIZE) G.adventure.team.push(pokemon);
  else G.adventure.box.push(G.adventure.team.pop());
  G.adventure.box.splice(index,1);
  persist(); renderPanel();
}

// ---------- encontros no mundo ----------
function spawnLevel() {
  const active = nextHealthy(G.adventure.team);
  return Math.max(2, Math.min(100, (active?.level || 5) - 2 + Math.floor(Math.random() * 5)));
}

function spawnAround() {
  if (G.t - G.lastSpawn < 1.2) return;
  G.lastSpawn = G.t;
  G.spawns = G.spawns.filter(spawn => Math.hypot(spawn.x-G.px,spawn.y-G.py) < 1400 && G.t-spawn.born < 180);
  if (G.spawns.length >= 7) return;
  for (let tries=0; tries<12; tries++) {
    const angle = Math.random() * Math.PI * 2, distance = 300 + Math.random() * 650;
    const tx = Math.floor((G.px + Math.cos(angle)*distance)/TILE), ty = Math.floor((G.py + Math.sin(angle)*distance)/TILE);
    if (solid(tileAt(tx,ty))) continue;
    const species = pickSpecies(habitatOf(tx,ty,isNight()), Math.random());
    G.spawns.push({
      id:G.nextId++, sp:species, x:tx*TILE+TILE/2, y:ty*TILE+TILE/2,
      born:G.t, shiny:Math.random()<1/4096, level:spawnLevel(), wander:Math.random()*7
    });
    break;
  }
}

function checkGrassEncounter(distance) {
  if (G.t < G.encounterCooldown || distance <= 0) return;
  G.encounterDistance += distance;
  if (G.encounterDistance < TILE) return;
  G.encounterDistance %= TILE;
  const tx=Math.floor(G.px/TILE), ty=Math.floor(G.py/TILE);
  if (tileAt(tx,ty)!=='tall' || Math.random()>=.18) return;
  const species=pickSpecies(habitatOf(tx,ty,isNight()),Math.random());
  startEncounter({
    id:G.nextId++, sp:species, x:G.px, y:G.py, born:G.t,
    shiny:Math.random()<1/4096, level:spawnLevel(), wander:0
  });
}

function startEncounter(spawn) {
  if (G.enc || !G.adventure.team.length || G.t < G.encounterCooldown) return;
  const player = nextHealthy(G.adventure.team);
  if (!player) { healTeam(); return; }
  stopMovement();
  const wild = createPokemon(spawn.sp.dex, spawn.level, { shiny:spawn.shiny });
  G.enc = { s:spawn, battle:beginBattle(player,wild), busy:false, timer:0 };
  const row=G.dex[spawn.sp.id]||(G.dex[spawn.sp.id]={count:0,shiny:0,seen:0});
  row.seen++; persist();
  $('cgEnc').hidden=false; $('cgEnc').classList.remove('in'); void $('cgEnc').offsetWidth; $('cgEnc').classList.add('in');
  resize(); renderBattle();
  setMsg('Um ' + (spawn.shiny ? 'Pokémon brilhante, ' : '') + spawn.sp.name + ' selvagem apareceu!');
  SFX.encounter();
}

function setMsg(message) { $('cgEncMsg').textContent = message; }

function statusCard(container, pokemon, wild) {
  const species = SPECIES_BY_DEX[pokemon.dex];
  container.replaceChildren();
  container.className='cg-battle-status';
  container.append(el('b','', (pokemon.shiny?'✦ ':'') + species.name + (wild?' selvagem':'')));
  container.append(el('small','', 'Nv. ' + pokemon.level + ' · ' + species.types.map(type=>TYPES[type].name).join(' / ')));
  const bar=el('progress'); bar.max=pokemon.maxHp; bar.value=pokemon.hp;
  bar.setAttribute('aria-label','HP de '+species.name); container.append(bar,el('span','','HP '+pokemon.hp+'/'+pokemon.maxHp));
}

function renderBattle() {
  const encounter=G.enc;
  if (!encounter) return;
  statusCard($('cgPlayerStatus'),encounter.battle.player,false);
  statusCard($('cgWildStatus'),encounter.battle.wild,true);
  const moves=$('cgMoves'); moves.replaceChildren();
  encounter.battle.player.moves.forEach((id,index)=>{
    const move=MOVES[id], button=el('button','cg-btn cg-move');
    button.type='button'; button.style.setProperty('--move-color',TYPES[move.type].color);
    button.append(el('b','',move.name),el('small','',TYPES[move.type].name+' · '+(index+1)));
    button.disabled=encounter.busy || Boolean(encounter.battle.result);
    button.onclick=()=>doBattleAction({type:'move',moveIndex:index}); moves.append(button);
  });
  for (const id of ['cgThrowBtn','cgSwitchBtn','cgRunBtn']) $(id).disabled=encounter.busy || Boolean(encounter.battle.result);
}

function saveBattlePlayer(player) {
  const index=G.adventure.team.findIndex(pokemon=>pokemon.uid===player.uid);
  if (index>=0) G.adventure.team[index]=player;
}

function doBattleAction(action) {
  const encounter=G.enc;
  if (!encounter || encounter.busy || !$('cgPanel').hidden) return;
  const battle=takeTurn(encounter.battle,action);
  if (battle===encounter.battle) return;
  encounter.busy=true; encounter.battle=battle;
  saveBattlePlayer(battle.player);
  // A captura é salva antes da animação terminar, para sobreviver a recarregar a página.
  if (battle.result==='caught') recordCapture(encounter);
  if (action.type==='switch') {
    const index=G.adventure.team.findIndex(pokemon=>pokemon.uid===battle.player.uid);
    if (index>0) G.adventure.team.unshift(G.adventure.team.splice(index,1)[0]);
  }
  persist(); renderBattle(); setMsg(battle.log.join(' '));
  if (action.type==='ball') SFX.throw(); else tone(130,.12,{type:'square',g:.025});
  encounter.timer=setTimeout(()=>{
    if (G.enc!==encounter) return;
    if (battle.result==='fainted') {
      const next=nextHealthy(G.adventure.team);
      if (next) {
        encounter.battle={...battle,player:next,result:null};
        setMsg('Vai, '+SPECIES_BY_DEX[next.dex].name+'!'); encounter.busy=false; renderBattle(); return;
      }
      finishBattle('defeat'); return;
    }
    if (battle.result) { finishBattle(battle.result); return; }
    encounter.busy=false; renderBattle();
  },battle.result?1400:850);
}

function recordCapture(encounter) {
  if (encounter.caughtRecorded) return;
  const species=encounter.s.sp;
  const row=G.dex[species.id];
  row.count++; if (encounter.s.shiny) row.shiny++;
  if (!row.firstAt) row.firstAt=Date.now();
  G.adventure=addCaughtPokemon(G.adventure,encounter.battle.wild);
  encounter.caughtRecorded=true;
}

function finishBattle(result) {
  const encounter=G.enc;
  if (!encounter) return;
  clearTimeout(encounter.timer);
  const species=encounter.s.sp;
  G.spawns=G.spawns.filter(spawn=>spawn.id!==encounter.s.id);
  G.enc=null; $('cgEnc').hidden=true; G.encounterCooldown=G.t+3; G.encounterDistance=0;
  stopMovement();
  if (result==='caught') {
    recordCapture(encounter);
    SFX.caught(); showToast(species.name+' capturado! '+(G.adventure.team.length>=TEAM_SIZE?'Confira a equipe e o PC.':'Entrou na sua equipe.'));
  } else if (result==='victory') showToast('Você venceu! Seu Pokémon ganhou experiência.');
  else if (result==='defeat') {
    G.px=0; G.py=0; healTeam(false); SFX.fail();
    showToast('Sua equipe desmaiou. Você voltou ao início e seus Pokémon foram curados.');
  } else showToast('Você fugiu do encontro.');
  persist(); renderHud(); renderCard();
}

function drawEncounter() {
  if (!G.enc) return;
  const canvas=$('cgEncCanvas'), context=canvas.getContext('2d'), d=G.dpr;
  const width=canvas.width/d, height=canvas.height/d;
  context.setTransform(d,0,0,d,0,0); context.clearRect(0,0,width,height);
  const scale=Math.max(.8,Math.min(2.7,width/220,height/130));
  const battle=G.enc.battle;
  context.fillStyle='rgba(122,162,85,.28)';
  context.beginPath(); context.ellipse(width*.72,height*.34,width*.22,20,0,0,Math.PI*2); context.fill();
  context.beginPath(); context.ellipse(width*.27,height*.79,width*.24,24,0,0,Math.PI*2); context.fill();
  drawCreature(context,SPECIES_BY_DEX[battle.wild.dex],width*.72,height*.28,scale,G.t,battle.wild.shiny);
  drawCreature(context,SPECIES_BY_DEX[battle.player.dex],width*.27,height*.68,scale*1.2,G.t,battle.player.shiny,true);
}

// ---------- mundo ----------
const mix=(a,b,k)=>{const p=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)],A=p(a),B=p(b);return`rgb(${A.map((v,i)=>Math.round(v+(B[i]-v)*k)).join(',')})`};
const TCOL={grass:['#2f6b3a','#2c6637','#33713d'],tall:['#24592d'],sand:['#c8b27a','#c2ab72'],water:['#1d4f86','#1b4a80'],tree:['#2f6b3a'],flower:['#2f6b3a'],rock:['#2f6b3a']};
function drawWorld(){const c=G.ctx,d=G.dpr;c.setTransform(d,0,0,d,0,0);const ox=G.px-G.w/2,oy=G.py-G.h/2;const tx0=Math.floor(ox/TILE)-1,ty0=Math.floor(oy/TILE)-1,tx1=Math.ceil((ox+G.w)/TILE)+1,ty1=Math.ceil((oy+G.h)/TILE)+1;
 const tall=[],trees=[];
 for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++){const t=tileAt(tx,ty),x=tx*TILE-ox,y=ty*TILE-oy,r=hash(tx,ty,5);const v=fbm(tx*.11,ty*.11,4);c.fillStyle=t==='water'?mix('#16467a','#2160a0',fbm(tx*.2,ty*.2,8)):t==='sand'?mix('#bfa76c','#d6c189',v):t==='tall'?mix('#22552b','#2d6a35',v):mix('#2a6133','#3d7f41',v);c.fillRect(x,y,TILE+1,TILE+1);if(t==='tall'){c.fillStyle='rgba(10,40,15,.25)';c.fillRect(x,y+TILE*.55,TILE+1,TILE*.45)}
  if(t==='water'){c.fillStyle='rgba(255,255,255,.08)';const w=Math.sin(G.t*1.5+tx*.7+ty*.4)*6;c.fillRect(x+8+w,y+14+(r*20|0),14,2);if(tileAt(tx,ty-1)!=='water'){c.fillStyle='rgba(255,255,255,.18)';c.fillRect(x,y,TILE,3)}}
  else if(t==='sand'){c.fillStyle='rgba(0,0,0,.06)';c.fillRect(x+(r*30|0),y+(hash(tx,ty,6)*30|0),3,3)}
  else if(t==='grass'&&r<.3){c.fillStyle='rgba(120,200,110,.25)';c.fillRect(x+(r*90|0)%40,y+(hash(tx,ty,7)*40|0),2,6)}
  if(t==='tall')tall.push([x,y,tx,ty]);if(t==='tree'||t==='rock')trees.push([x,y,t,r]);
  if(t==='flower'){const cols=['#ff8fb6','#ffd84a','#c68cff','#fff'];for(let i=0;i<3;i++){c.fillStyle=cols[(hash(tx,ty,i)*4)|0];c.beginPath();c.arc(x+8+hash(tx,ty,i+10)*32,y+8+hash(tx,ty,i+20)*32,3,0,7);c.fill()}}}
 for(const [x,y,tx,ty] of tall){for(let i=0;i<9;i++){const bx=x+4+hash(tx,ty,i+30)*40,by=y+12+hash(tx,ty,i+40)*34,sw=Math.sin(G.t*2+tx*.5+i)*3+(Math.hypot(x+24-G.w/2,y+24-G.h/2)<40?Math.sin(G.t*14)*4:0);c.strokeStyle=i%2?'#3f8a45':'#4f9c52';c.lineWidth=3;c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(bx+sw*.5,by-10,bx+sw,by-18);c.stroke()}}
 if(G.clickFx){G.clickFx.t+=1/60;const k=G.clickFx.t;if(k>.6)G.clickFx=null;else{c.strokeStyle=`rgba(255,255,255,${.8-k})`;c.lineWidth=2;c.beginPath();c.ellipse(G.clickFx.x-ox,G.clickFx.y-oy,8+k*30,4+k*14,0,0,7);c.stroke()}}
 // criaturas
 const ents=[...G.spawns.map(s=>({y:s.y,draw:()=>{const sx=s.x-ox,sy=s.y-oy;if(sx<-60||sy<-60||sx>G.w+60||sy>G.h+60)return;const inTall=tileAt(Math.floor(s.x/TILE),Math.floor(s.y/TILE))==='tall';c.save();if(inTall){c.beginPath();c.rect(sx-50,sy-80,100,96);c.clip()}drawCreature(c,s.sp,sx,sy-14,.9,G.t+s.wander,s.shiny);c.restore();c.fillStyle=RARITY[s.sp.rarity].color;c.globalAlpha=.8+.2*Math.sin(G.t*4);c.beginPath();c.moveTo(sx,sy-58);c.lineTo(sx-6,sy-68);c.lineTo(sx+6,sy-68);c.fill();c.globalAlpha=1}})),{y:G.py,draw:drawPlayer},...trees.map(([x,y,t,r])=>({y:y+oy+TILE,draw:()=>t==='tree'?drawTree(c,x,y,r):drawRock(c,x,y,r)}))].sort((a,b)=>a.y-b.y);
 for(const e of ents)e.draw();
 // noite
 if(isNight()){c.fillStyle='rgba(8,10,40,.42)';c.fillRect(0,0,G.w,G.h);const g=c.createRadialGradient(G.w/2,G.h/2,30,G.w/2,G.h/2,260);g.addColorStop(0,'rgba(255,220,160,.18)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,G.w,G.h)}
 // radar
 for(const s of G.spawns){const dx=s.x-G.px,dy=s.y-G.py,sx=dx+G.w/2,sy=dy+G.h/2;if(sx>20&&sy>70&&sx<G.w-20&&sy<G.h-20)continue;const a=Math.atan2(dy,dx),m=Math.min((G.w/2-30)/Math.abs(Math.cos(a)||1e-6),(G.h/2-50)/Math.abs(Math.sin(a)||1e-6));const ax=G.w/2+Math.cos(a)*m,ay=G.h/2+Math.sin(a)*m+20;c.save();c.translate(ax,ay);c.rotate(a);c.fillStyle=RARITY[s.sp.rarity].color;c.globalAlpha=.85;c.beginPath();c.moveTo(12,0);c.lineTo(-6,-8);c.lineTo(-6,8);c.fill();c.restore()}
 // joystick
 if(G.joy){const {x0,y0,x,y}=G.joy,dx=x-x0,dy=y-y0,m=Math.min(54,Math.hypot(dx,dy)),a=Math.atan2(dy,dx);c.fillStyle='rgba(255,255,255,.12)';c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=2;c.beginPath();c.arc(x0,y0,58,0,7);c.fill();c.stroke();c.fillStyle='rgba(255,107,130,.85)';c.beginPath();c.arc(x0+Math.cos(a)*m,y0+Math.sin(a)*m,24,0,7);c.fill()}}
function drawTree(c,x,y,r){c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(x+24,y+42,20,7,0,0,7);c.fill();c.fillStyle='#5a3a24';c.fillRect(x+19,y+18,10,26);const g=c.createRadialGradient(x+18,y-2,4,x+24,y+6,30);g.addColorStop(0,r>.5?'#4fa65a':'#5bb06a');g.addColorStop(1,r>.5?'#1f5428':'#25602f');c.fillStyle=g;c.beginPath();c.arc(x+24,y+6,24,0,7);c.arc(x+12,y+16,15,0,7);c.arc(x+36,y+16,15,0,7);c.fill()}
function drawRock(c,x,y,r){c.fillStyle='rgba(0,0,0,.2)';c.beginPath();c.ellipse(x+24,y+40,18,6,0,0,7);c.fill();c.fillStyle='#7b7f8c';c.beginPath();c.moveTo(x+8,y+40);c.lineTo(x+12,y+18);c.lineTo(x+26,y+10);c.lineTo(x+40,y+20);c.lineTo(x+42,y+40);c.fill();c.fillStyle='#a2a6b3';c.beginPath();c.moveTo(x+14,y+20);c.lineTo(x+26,y+12);c.lineTo(x+30,y+22);c.fill()}
function drawPlayer(){const c=G.ctx,x=G.w/2,y=G.h/2,step=Math.sin(G.walk*10),moving=Math.hypot(G.vx,G.vy)>10;c.save();c.translate(x,y);c.fillStyle='rgba(0,0,0,.3)';c.beginPath();c.ellipse(0,4,13,5,0,0,7);c.fill();
 const by=moving?Math.abs(step)*-3:0;c.fillStyle='#24202c';c.fillRect(-8,-12+by,6,14-(moving?step*3:0));c.fillRect(2,-12+by,6,14+(moving?step*3:0));
 c.fillStyle='#d5455f';c.beginPath();c.roundRect(-12,-34+by,24,24,7);c.fill();c.fillStyle='#efc982';c.fillRect(-12,-18+by,24,3);
 c.fillStyle='#f5cfb0';c.beginPath();c.arc(0,-44+by,11,0,7);c.fill();c.fillStyle='#2a1a22';c.beginPath();c.arc(0,-47+by,11.5,Math.PI,0);c.fill();c.fillRect(-11.5,-47+by,4,6);
 c.fillStyle='#1a1420';const fx=G.face*3;c.fillRect(fx-4,-45+by,2.5,3);c.fillRect(fx+2,-45+by,2.5,3);
 c.fillStyle='#d5455f';c.beginPath();c.arc(-G.face*13,-24+by,5,0,7);c.fill();c.fillStyle='#f3eef1';c.beginPath();c.arc(-G.face*13,-22+by,5,0,Math.PI);c.fill();c.restore()}

function update(dt){G.t+=dt;if(overlayOpen())return;const previousX=G.px,previousY=G.py;
 let ix=0,iy=0;const k=G.keys;if(k.has('a')||k.has('arrowleft'))ix--;if(k.has('d')||k.has('arrowright'))ix++;if(k.has('w')||k.has('arrowup'))iy--;if(k.has('s')||k.has('arrowdown'))iy++;
 if(G.joy){const dx=G.joy.x-G.joy.x0,dy=G.joy.y-G.joy.y0,m=Math.hypot(dx,dy);if(m>8){ix=dx/Math.max(54,m)*Math.min(1,m/54)*1.0;iy=dy/Math.max(54,m)*Math.min(1,m/54);const n=Math.hypot(ix,iy);if(n>0){ix/=Math.max(1,n);iy/=Math.max(1,n)}}}
 if(!ix&&!iy&&G.target){const dx=G.target.x-G.px,dy=G.target.y-G.py,m=Math.hypot(dx,dy);if(m<6)G.target=null;else{ix=dx/m;iy=dy/m}}
 const n=Math.hypot(ix,iy);if(n>1){ix/=n;iy/=n}const run=k.has('shift')?1.6:1,speed=210*run;
 G.vx=ix*speed;G.vy=iy*speed;if(ix)G.face=ix>0?1:-1;
 const nx=G.px+G.vx*dt,ny=G.py+G.vy*dt,free=(x,y)=>!solid(tileAt(Math.floor(x/TILE),Math.floor(y/TILE)));
 if(free(nx,G.py)&&free(nx+(ix>0?10:-10),G.py))G.px=nx;else G.target=null;if(free(G.px,ny)&&free(G.px,ny+(iy>0?6:-6)))G.py=ny;else G.target=null;
 if(n){G.walk+=dt*run;G.stepAcc+=dt*run;if(G.stepAcc>.32){G.stepAcc=0;SFX.step()}}
 checkGrassEncounter(Math.hypot(G.px-previousX,G.py-previousY));
 if(G.enc)return;
 spawnAround();
 for(const s of G.spawns){s.x+=Math.cos(G.t*.7+s.wander)*.15;if(G.t>=G.encounterCooldown&&Math.hypot(s.x-G.px,s.y-G.py)<34){startEncounter(s);break}
  if(!s.announced&&Math.hypot(s.x-G.px,s.y-G.py)<420){s.announced=true;if(s.sp.rarity!=='comum'){SFX.appear();showToast(`${s.shiny?'✦ ':''}${RARITY[s.sp.rarity].name} por perto!`)}}}}
function frame(now){if(!G.open)return;const dt=Math.min(.05,(now-(G.last||now))/1000);G.last=now;update(dt);drawWorld();drawEncounter();G.raf=requestAnimationFrame(frame)}


function open() {
  build(); G.open=true; G.root.hidden=false; document.body.classList.add('cg-lock');
  resize(); renderHud(); stopMovement(); G.last=0;
  cancelAnimationFrame(G.raf); G.raf=requestAnimationFrame(frame);
  if (!G.adventure.team.length) renderStarters();
  const fullscreen=G.root.requestFullscreen||G.root.webkitRequestFullscreen;
  if (fullscreen&&matchMedia('(pointer:coarse)').matches) {
    try { fullscreen.call(G.root).catch?.(()=>{}); } catch {}
  }
  if (!G.spawns.length) G.lastSpawn=-9;
  const hint=$('cgHint');
  hint.classList.remove('fade');
  hint.textContent=matchMedia('(pointer:coarse)').matches
    ? 'Arraste para andar · explore o mato · toque em um Pokémon para batalhar'
    : 'WASD/setas para andar · explore o mato · encoste nos Pokémon para batalhar';
  setTimeout(()=>hint.classList.add('fade'),7000);
}

function close() {
  G.open=false; cancelAnimationFrame(G.raf); stopMovement();
  if (G.enc?.battle.result==='caught') finishBattle('caught');
  if (G.enc) {
    clearTimeout(G.enc.timer); saveBattlePlayer(G.enc.battle.player); G.enc=null; $('cgEnc').hidden=true;
  }
  closePanel(); $('cgStarter').hidden=true; G.root.hidden=true;
  document.body.classList.remove('cg-lock');
  if (document.fullscreenElement) document.exitFullscreen?.().catch(()=>{});
  if (G.adventure.team.length) persist();
  renderCard();
}

function renderCard() {
  const card=document.getElementById('cgCard');
  if (!card) return;
  card.querySelector('#cgCardStats').textContent=speciesCaught()+'/151 na Pokédex · '+caughtTotal()+' obtidos';
  const preview=card.querySelector('.cg-card-preview');
  if (preview.dataset.drawn) return;
  preview.dataset.drawn='1';
  const canvas=preview.querySelector('canvas'), context=canvas.getContext('2d');
  const showcase=[1,4,7,25,133,150].map(dex=>SPECIES_BY_DEX[dex]);
  preloadSprites(showcase);
  let time=0;
  const draw=()=>{
    if (!canvas.isConnected) return;
    time+=1/60; context.clearRect(0,0,canvas.width,canvas.height);
    showcase.forEach((species,index)=>drawCreature(context,species,42+index*(canvas.width-84)/5,canvas.height/2+6,.85,time+index));
    if (document.querySelector('[data-view="pokemon"].active')&&!G.open) requestAnimationFrame(draw);
    else setTimeout(()=>requestAnimationFrame(draw),400);
  };
  draw();
}

function mountCard() {
  const view=document.querySelector('[data-view="pokemon"]');
  if (!view||document.getElementById('cgCard')) return;
  const card=el('article','panel cg-card'); card.id='cgCard';
  card.innerHTML=[
    '<div class="cg-card-copy"><span class="tag">KANTO · BATALHAS POR TURNOS</span><h3>Pokémon</h3>',
    '<p class="muted">Escolha seu inicial, explore o mato, enfrente Pokémon selvagens e complete a Pokédex.',
    ' Sprites em pixel art, golpes, captura e equipe de até seis Pokémon.</p>',
    '<small id="cgCardStats" class="cg-card-stats"></small><div class="cg-card-actions">',
    '<button type="button" class="btn primary" id="cgPlayBtn">▶ Jogar Pokémon</button>',
    '<button type="button" class="btn" id="cgCardDex">Pokédex</button></div>',
    '<small class="cg-campaign-note">Aventura com coleção própria, salva neste aparelho e sincronizada com sua conta quando disponível.</small></div>',
    '<div class="cg-card-preview"><canvas width="520" height="120" aria-hidden="true"></canvas></div>'
  ].join('');
  view.querySelector('.section-head').after(card);
  card.querySelector('#cgPlayBtn').onclick=open;
  card.querySelector('#cgCardDex').onclick=()=>{open();if(G.adventure.team.length)openPanel('dex');};
  renderCard();
}

function init() {
  loadLocal(); mountCard(); renderCard();
  preloadSprites(STARTER_DEX.map(dex=>SPECIES_BY_DEX[dex]));
  onSpritesReady(()=>{
    if (!G.root||!G.open) return;
    if (!$('cgStarter').hidden) renderStarters();
    if (!$('cgPanel').hidden) renderPanel();
  });
  let tries=0;
  const hookAuth=()=>{
    try {
      if (getApps().length) {
        onAuthStateChanged(getAuth(getApp()),user=>{
          const uid=user?.uid||'';
          if (uid!==G.uid) {
            if (G.open) close();
            clearTimeout(G.save); G.authEpoch++; G.uid=uid; G.remoteReady=false; G.remoteLoading=false;
            G.spawns=[]; G.px=0; G.py=0;
            loadLocal(); refreshInterface();
          }
          loadRemote();
        });
        return;
      }
    } catch {}
    if (++tries<40) setTimeout(hookAuth,500);
  };
  hookAuth();
  if (/[?&]cgdebug/.test(location.search)) {
    window.__cg={G,open,close,SPECIES,startEncounter,chooseStarter,doBattleAction,openPanel,checkGrassEncounter,tileAt};
  }
}
if (document.readyState==='loading') addEventListener('DOMContentLoaded',()=>setTimeout(init,400));
else setTimeout(init,400);
export {SPECIES,drawCreature,open};

