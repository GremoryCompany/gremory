// Sanatório São Lázaro — menu, salas co-op, controles em primeira pessoa, HUD e som
import { ref, get, set, remove, onValue, onDisconnect, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';
import { createSanatorio, predict, roomAt, clearLine, levelOf, GENERATORS, ITEMS, NOTES, W, H, FLOOR, ROOMS, GAME, DOORS, STAIRS, LEVEL_NAMES } from './sanatorio-engine.js?v=20261214-01';
import { createSanatorioRenderer } from './sanatorio-render.js?v=20261214-04';
import { reportWin } from './site-ranking.js?v=20261206-r1';

// Usa as mesmas salas e regras do Entre Pesadelos; o código começa com "SL" para separar os jogos
const ROOT = 'nightmareRooms';
const ROOMS_RE = /^SL[23456789A-HJ-NP-Z]{10}$/;
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const SLOTS = ['p0', 'p1', 'p2', 'p3'];
const ROOM_LIFETIME = 90 * 60 * 1000;
const DONE = new Set(['escaped', 'lost']);
const SENS = .0024;

function makeCode() {
  return 'SL' + Array.from(crypto.getRandomValues(new Uint8Array(10)), byte => ALPHABET[byte & 31]).join('');
}
function failure(error) {
  if (/permission.denied/i.test(`${error?.code || ''} ${error?.message || ''}`)) return 'O acesso às salas está indisponível. Tente novamente em alguns instantes.';
  return error?.message || 'Não foi possível concluir a ação.';
}

export function mountSanatorio(root, { db, player }) {
  const $ = name => root.querySelector(`[data-sn="${name}"]`);
  const canvas = $('canvas');
  let renderer = null;
  const keyboard = new Set();
  let visible = false, operation = false, session = null, simulation = null, snapshot = null;
  let frame = 0, interval = 0, inputInterval = 0, simAt = 0, sentAt = 0, writing = false, finalSaved = false;
  let yaw = -Math.PI / 2, pitch = 0, light = true, touchRun = false, touchUse = false, stick = null, look = null;
  const view = { x: 6, y: 7, bob: 0, sway: 0, step: 0 };
  let lastFrame = 0, lastFx = 0, lastStatus = '', startedAt = 0, doneAt = 0;

  function notice(text) { $('status').textContent = text; }
  function locked(value) {
    operation = value;
    for (const button of root.querySelectorAll('[data-sn-operation]')) button.disabled = value;
    if (session?.meta) renderLobby();
  }
  async function run(task) {
    if (operation) return;
    locked(true);
    try { await task(); } catch (error) { notice(failure(error)); } finally { locked(false); }
  }
  const roster = () => SLOTS.map(slot => session?.seats?.[slot]).filter(entry => entry?.id);
  function listPlayers(list, people) {
    list.replaceChildren(...people.map(p => {
      const li = document.createElement('li');
      const name = document.createElement('span'), info = document.createElement('small');
      name.textContent = p.id === player()?.id ? `${p.name} (você)` : p.name;
      info.textContent = p.status === 'down' ? 'Caído' : p.status === 'dead' ? 'Morto' : p.status === 'escaped' ? 'Escapou' :
        p.status === 'alive' ? (p.hide ? 'Escondido' : 'Vivo') : session?.meta?.host === p.id ? 'Anfitrião' : 'Na sala';
      li.append(name, info); return li;
    }));
  }
  function renderLobby() {
    if (!session?.meta) return;
    const players = roster(), host = session.meta.host === player()?.id;
    $('roomCode').textContent = session.code;
    listPlayers($('lobbyPlayers'), players);
    $('start').hidden = !host;
    $('start').disabled = operation || players.length < 1 || session.meta.phase !== 'lobby';
    $('roomMessage').textContent = session.meta.phase === 'running' ? 'Entrando no sanatório…' :
      players.length < 2 ? 'Mande o convite para seus amigos (até 4). Dá para começar sozinho também.' :
      host ? 'Equipe pronta. Inicie quando quiser.' : 'Aguardando o anfitrião iniciar.';
  }
  function changeView() {
    $('menu').hidden = Boolean(session || simulation);
    $('lobby').hidden = !session || Boolean(snapshot);
    $('stage').hidden = !snapshot;
    if (visible && snapshot && !frame) frame = requestAnimationFrame(renderFrame);
  }

  // ---------------- som (WebAudio procedural) ----------------
  let verb = null, verbGain = null;
  const SFX = {}, SFX_NAMES = ['passo1', 'passo2', 'passo3', 'passo4', 'passo5', 'passo6', 'porta-range', 'porta-fecha1', 'porta-fecha2', 'porta-bate',
    'grunhido1', 'grunhido2', 'grunhido3', 'grunhido4', 'grunhido5', 'grunhido6', 'rugido', 'jumpscare', 'grito-enfermeira', 'gemido1', 'gemido2', 'gemido3'];
  function loadSounds() {
    for (const name of SFX_NAMES) {
      fetch(`/assets/audio/sanatorio/${name}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => audio.decodeAudioData(b)).then(buf => { SFX[name] = buf; }).catch(() => {});
    }
  }
  const pick = (...names) => names[Math.floor(Math.random() * names.length)];
  // toca um som gravado; muffled = atrás de parede (passa-baixa), wet = quanto vai para o reverb
  function play(name, { vol = .5, pan = 0, rate = 1, muffled = 0, wet = .35, delay = 0 } = {}) {
    if (!audio || !soundOn || !SFX[name]) return false;
    const t = audio.currentTime + delay;
    const src = audio.createBufferSource(); src.buffer = SFX[name]; src.playbackRate.value = rate;
    const g = audio.createGain(); g.gain.value = vol;
    const p = audio.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    let node = src;
    if (muffled) { const f = audio.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400 - muffled * 2000; node = node.connect(f); }
    node.connect(g).connect(p); p.connect(master);
    if (wet > 0 && verb) { const send = audio.createGain(); send.gain.value = wet; p.connect(send).connect(verb); }
    src.start(t); return true;
  }
  let audio = null, soundOn = true, master = null, noiseBuffer = null, ambience = null, humGain = null, nextMonsterStep = 0, nextHeart = 0, nextBox = 0, boxNote = 0, nextBreath = 0, nextGrowl = 0, monsterFoot = 0, nextAmbient = 0, footSide = 0;
  const MELODY = [1568, 1319, 1175, 1319, 1568, 1760, 1568, 1175, 1047, 1175, 1319, 988];
  function initAudio() {
    if (audio) { audio.resume().catch(() => {}); return; }
    try {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      master = audio.createGain(); master.gain.value = soundOn ? .9 : 0;
      const comp = audio.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; master.connect(comp).connect(audio.destination);
      // reverb de corredor: resposta de impulso gerada (ruído com decaimento)
      verb = audio.createConvolver(); const len = audio.sampleRate * 2.2, ir = audio.createBuffer(2, len, audio.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 80 ? i / 80 : 1); }
      verb.buffer = ir; verbGain = audio.createGain(); verbGain.gain.value = .32; verb.connect(verbGain).connect(master);
      loadSounds();
      noiseBuffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
      const data = noiseBuffer.getChannelData(0); let last = 0;
      for (let i = 0; i < data.length; i++) { const white = Math.random() * 2 - 1; last = (last + .02 * white) / 1.02; data[i] = last * 3.5; }
      // chuva/vento abafados + zumbido grave
      const src = audio.createBufferSource(); src.buffer = noiseBuffer; src.loop = true;
      const lp = audio.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      const g = audio.createGain(); g.gain.value = .11; src.connect(lp).connect(g).connect(master); src.start();
      const drone = audio.createOscillator(); drone.type = 'sine'; drone.frequency.value = 46;
      const dg = audio.createGain(); dg.gain.value = .05; drone.connect(dg).connect(master); drone.start();
      const hum = audio.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 58;
      const hl = audio.createBiquadFilter(); hl.type = 'lowpass'; hl.frequency.value = 180;
      humGain = audio.createGain(); humGain.gain.value = 0; hum.connect(hl).connect(humGain).connect(master); hum.start();
      ambience = { g };
    } catch { audio = null; }
  }
  function burst({ freq = 200, type = 'lowpass', dur = .15, vol = .3, pan = 0, q = 1, delay = 0 }) {
    if (!audio || !soundOn) return;
    const t = audio.currentTime + delay;
    const src = audio.createBufferSource(); src.buffer = noiseBuffer; src.playbackRate.value = 1;
    const f = audio.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = audio.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    const p = audio.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    src.connect(f).connect(g).connect(p).connect(master); src.start(t, Math.random()); src.stop(t + dur + .05);
    if (verb) { const send = audio.createGain(); send.gain.value = .25; p.connect(send).connect(verb); }
  }
  function tone({ freq = 220, to = freq, type = 'sine', dur = .2, vol = .1, pan = 0, delay = 0 }) {
    if (!audio || !soundOn) return;
    const t = audio.currentTime + delay;
    const o = audio.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = audio.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    const p = audio.createStereoPanner(); p.pan.value = pan;
    o.connect(g).connect(p).connect(master); o.start(t); o.stop(t + dur + .05);
  }
  function relative(x, y) {
    const dx = x - view.x, dy = y - view.y, d = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx) - yaw;
    return { d, pan: Math.sin(ang) };
  }
  function soundFrame(snap, me, dt) {
    if (!audio || !soundOn || !snap) return;
    const m = snap.monster, now = audio.currentTime;
    const sameFloor = levelOf(m.x, m.y) === levelOf(view.x, view.y);
    const { d: rawD, pan } = relative(m.x, m.y);
    const d = sameFloor ? rawD : 99;
    const wall = !clearLine(view, m, snap);
    if (m.moving && m.mode !== 'dormant' && now > nextMonsterStep && d < 18) {
      const vol = Math.pow(Math.max(0, 1 - d / 18), 1.5) * (wall ? .5 : 1);
      // passo pesado (pé descalço) + o outro pé arrastando
      if (!play(pick('passo3', 'passo4', 'passo5'), { vol: vol * .95, pan, rate: .58 + Math.random() * .06, muffled: wall ? .8 : 0, wet: .5 })) burst({ freq: wall ? 120 : 260, dur: .18, vol, pan });
      if (monsterFoot ^= 1) burst({ freq: wall ? 300 : 650, type: 'bandpass', q: .7, dur: m.mode === 'hunt' ? .18 : .4, vol: vol * .22, pan, delay: .12 });
      nextMonsterStep = now + (m.mode === 'hunt' ? .27 : m.mode === 'patrol' ? .68 : .45);
    }
    // grunhidos e estalos de mandíbula
    if (m.mode !== 'dormant' && d < 14 && now > nextGrowl) {
      const vol = Math.pow(1 - d / 14, 1.3) * (wall ? .45 : .85);
      play(pick('grunhido1', 'grunhido2', 'grunhido3', 'grunhido4', 'grunhido5', 'grunhido6'), { vol, pan, rate: .8 + Math.random() * .25, muffled: wall ? .75 : 0, wet: .55 });
      nextGrowl = now + (m.mode === 'hunt' ? 1.6 + Math.random() * 1.5 : 3.5 + Math.random() * 5);
    }
    if (m.mode !== 'dormant' && d < 9 && me?.status === 'alive' && now > nextHeart) {
      const v = (1 - d / 9) * .55;
      tone({ freq: 62, to: 40, dur: .12, vol: v }); tone({ freq: 58, to: 38, dur: .12, vol: v * .8, delay: .18 });
      nextHeart = now + Math.max(.38, .5 + d * .09);
    }
    // respiração dele bem perto
    if (m.mode !== 'dormant' && d < 4.5 && now > nextBreath) {
      burst({ freq: 700, type: 'bandpass', q: .8, dur: .9, vol: (1 - d / 4.5) * .22, pan }); nextBreath = now + 1.6 + Math.random();
    }
    // caixinha de música da Enfermeira
    if (snap.nurse && now > nextBox) {
      const r = relative(snap.nurse.x, snap.nurse.y), v = Math.max(.05, 1 - r.d / 14) * (snap.nurse.phase === 'here' ? .16 : .11);
      const f = MELODY[boxNote++ % MELODY.length] * (1 + (Math.random() - .5) * .012);
      tone({ freq: f, to: f * .995, type: 'triangle', dur: .55, vol: v, pan: r.pan }); tone({ freq: f * 2, to: f * 2, dur: .25, vol: v * .25, pan: r.pan });
      nextBox = now + (snap.nurse.phase === 'here' ? .42 : .34);
    }
    if (!snap.nurse) boxNote = 0;
    if (!nextAmbient) nextAmbient = now + 20;
    else if (now > nextAmbient) { nextAmbient = now + 18 + Math.random() * 25; play(pick('gemido1', 'gemido2', 'gemido3'), { vol: .12, pan: Math.random() * 2 - 1, rate: .7 + Math.random() * .3, muffled: .9, wet: .9 }); }
    // gerador mais próximo funcionando
    let hum = 0;
    for (const [id, g] of Object.entries(GENERATORS)) if (snap.gens[id] >= g.steps.length) hum = Math.max(hum, Math.max(0, 1 - Math.hypot(g.x - view.x, g.y - view.y) / 12));
    humGain.gain.setTargetAtTime(hum * .09, now, .3);
    ambience.g.gain.setTargetAtTime((roomAt(view.x, view.y)?.outside ? .3 : .1), now, .5);
    // próprios passos
    if (me?.status === 'alive' && !me.hide && view.moving) {
      view.step += dt * (view.running ? 2.8 : 1.8);
      if (view.step >= 1) {
        view.step = 0;
        const floor = roomAt(view.x, view.y)?.floor || 'granilite';
        const rate = (floor === 'concreto' || floor === 'terra' ? .82 : floor === 'xadrez' || floor === 'ladrilho' ? 1.08 : .95) + (Math.random() - .5) * .12;
        const vol = view.running ? .42 : .2;
        if (!play(pick('passo1', 'passo2', 'passo3', 'passo4', 'passo5', 'passo6'), { vol, pan: (footSide ^= 1) ? -.12 : .12, rate, wet: .3 }))
          burst({ freq: view.running ? 700 : 420, type: 'bandpass', q: 1.2, dur: .07, vol: view.running ? .16 : .07 });
        if (floor === 'molhado') burst({ freq: 1800, type: 'bandpass', q: .8, dur: .14, vol: vol * .35, delay: .02 });
      }
    }
  }
  function playFx(fx) {
    const { d, pan } = relative(fx.x, fx.y);
    const v = Math.max(.15, 1 - d / 20);
    switch (fx.type) {
      case 'caught':
        if (fx.who === mine()?.id) {
          if (!play('jumpscare', { vol: 1.15, wet: .25 })) burst({ freq: 1500, type: 'highpass', dur: 1.2, vol: .9 });
          tone({ freq: 70, to: 30, type: 'sawtooth', dur: 1.4, vol: .45 }); burst({ freq: 90, dur: .6, vol: .9 }); // pancada grave
          tone({ freq: 1900, to: 2600, type: 'square', dur: .5, vol: .05, delay: .05 });
        } else { play('rugido', { vol: .7 * v, pan, rate: 1.1, wet: .6 }) || burst({ freq: 2400, type: 'highpass', dur: .7, vol: .5 * v, pan }); }
        break;
      case 'hunt': if (!play('rugido', { vol: .55 * v, pan, rate: .95 + Math.random() * .1, muffled: clearLine(view, fx, snapshot) ? 0 : .7, wet: .6 })) { tone({ freq: 90, to: 60, type: 'sawtooth', dur: 1.1, vol: .16 * v, pan }); burst({ freq: 300, dur: .9, vol: .25 * v, pan }); } break;
      case 'doorOpen': play('porta-range', { vol: .5 * v, pan, rate: .85 + Math.random() * .3, wet: .45 }); break;
      case 'doorClose': play(pick('porta-fecha1', 'porta-fecha2'), { vol: .6 * v, pan, rate: .95 + Math.random() * .1, wet: .5 }); break;
      case 'doorBang': play('porta-bate', { vol: .95 * v, pan, wet: .6 }); play('porta-range', { vol: .4 * v, pan, rate: 1.3, delay: .15 }); if (Math.hypot(fx.x - view.x, fx.y - view.y) < 6) shake(); break;
      case 'stairs': if (fx.who === mine()?.id) { fade(); for (let i = 0; i < 4; i++) play(pick('passo1', 'passo2', 'passo6'), { vol: .25, rate: 1.1, delay: i * .2, wet: .5 }); } break;
      case 'monsterStairs': if (levelOf(fx.x, fx.y) === levelOf(view.x, view.y)) { play('porta-bate', { vol: .6 * v, pan, rate: .7 }); play('grunhido3', { vol: .5 * v, pan, delay: .3 }); } break;
      case 'wake': tone({ freq: 70, to: 45, type: 'sawtooth', dur: 2, vol: .12, pan }); break;
      case 'gen': tone({ freq: 40, to: 70, type: 'sawtooth', dur: 1.6, vol: .2 * v, pan }); burst({ freq: 150, dur: 1.2, vol: .3 * v, pan }); break;
      case 'item': tone({ freq: 660, to: 990, dur: .18, vol: .08 }); break;
      case 'circuit': tone({ freq: 120, to: 240, type: 'square', dur: .4, vol: .08 }); break;
      case 'chain': burst({ freq: 3000, type: 'bandpass', q: 4, dur: .25, vol: .3 * v, pan }); break;
      case 'door': tone({ freq: 160, to: 70, type: 'sawtooth', dur: 1.4, vol: .1 * v, pan }); break;
      case 'hide': burst({ freq: 500, type: 'bandpass', dur: .2, vol: .12 * v, pan }); break;
      case 'revive': tone({ freq: 440, to: 660, dur: .3, vol: .08 }); break;
      case 'escape': tone({ freq: 523, to: 784, dur: .5, vol: .1 }); break;
      case 'dead': tone({ freq: 200, to: 60, dur: 1.2, vol: .12 }); break;
      case 'nurseScream': play('grito-enfermeira', { vol: .9, pan, wet: .5 }); burst({ freq: 3200, type: 'highpass', dur: 1.3, vol: .5, pan }); tone({ freq: 880, to: 1500, type: 'sawtooth', dur: 1.2, vol: .12, pan }); tone({ freq: 1320, to: 2100, type: 'square', dur: 1, vol: .05, pan }); break;
      case 'nurseGone': tone({ freq: 1047, to: 520, type: 'triangle', dur: 1.4, vol: .05, pan }); break;
      case 'scare':
        if (fx.kind === 'slam') { burst({ freq: 180, dur: .5, vol: .55 * v, pan }); burst({ freq: 1800, type: 'bandpass', q: 2, dur: .12, vol: .3 * v, pan }); }
        else if (fx.kind === 'whisper') { for (let i = 0; i < 6; i++) burst({ freq: 2500 + Math.random() * 1500, type: 'bandpass', q: 6, dur: .25 + Math.random() * .2, vol: .09, pan, delay: i * .22 }); }
        else if (fx.kind === 'run') { for (let i = 0; i < 5; i++) burst({ freq: 300, dur: .09, vol: .35 * v, pan: pan + (i - 2) * .2, delay: i * .12 }); tone({ freq: 70, to: 40, type: 'sawtooth', dur: .7, vol: .1 }); }
        else if (fx.kind === 'blackout') { tone({ freq: 120, to: 30, type: 'square', dur: .5, vol: .06 }); burst({ freq: 4000, type: 'highpass', dur: .06, vol: .2 }); }
        else if (fx.kind === 'cry' && play(pick('gemido1', 'gemido2', 'gemido3'), { vol: .35 * v, pan, rate: .85, wet: .8 })) { /* gravado */ }
        else if (fx.kind === 'cry') { tone({ freq: 620, to: 420, type: 'sine', dur: 1.8, vol: .07 * v, pan }); tone({ freq: 640, to: 450, type: 'triangle', dur: 1.6, vol: .04 * v, pan, delay: 1.9 }); }
        break;
    }
  }

  // ---------------- controles ----------------
  const pressed = (...codes) => codes.some(code => keyboard.has(code));
  function moveVector() {
    let f = 0, s = 0;
    if (stick) { f = -stick.y; s = stick.x; }
    else { f = Number(pressed('KeyW', 'ArrowUp')) - Number(pressed('KeyS', 'ArrowDown')); s = Number(pressed('KeyD', 'ArrowRight')) - Number(pressed('KeyA', 'ArrowLeft')); }
    const len = Math.max(1, Math.hypot(f, s)); f /= len; s /= len;
    return { x: Math.cos(yaw) * f - Math.sin(yaw) * s, y: Math.sin(yaw) * f + Math.cos(yaw) * s };
  }
  function input() {
    if (!visible || document.hidden || DONE.has(snapshot?.phase)) return { x: 0, y: 0, angle: yaw, fire: false, use: false, light };
    const v = moveVector();
    return { x: v.x, y: v.y, angle: Math.atan2(Math.sin(yaw), Math.cos(yaw)),
      fire: touchRun || pressed('ShiftLeft', 'ShiftRight'), use: touchUse || pressed('KeyE'), light };
  }
  function lockMouse() { try { const r = canvas.requestPointerLock?.(); r?.catch?.(() => {}); } catch {} }
  // Entrar no jogo: tela cheia + mouse preso + Esc capturado (abre o menu em vez de sair)
  let wantFull = true, paused = false;
  async function enterGame() {
    initAudio(); paused = false;
    const el = $('screen'), coarse = matchMedia('(pointer: coarse)').matches;
    if (wantFull && !document.fullscreenElement && el.requestFullscreen) {
      try { await el.requestFullscreen({ navigationUI: 'hide' }); } catch {}
      try { await navigator.keyboard?.lock?.(['Escape', 'F1', 'Tab']); } catch {}
      if (coarse) screen.orientation?.lock?.('landscape').catch(() => {});
    }
    if (!coarse && mine()?.status === 'alive' && !DONE.has(snapshot?.phase)) lockMouse();
    if (snapshot) syncHud(snapshot);
  }
  function openMenu() { paused = true; stopControls(); document.exitPointerLock?.(); if (snapshot) syncHud(snapshot); }
  function exitFullscreen() { navigator.keyboard?.unlock?.(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
  function stopControls() { keyboard.clear(); touchRun = touchUse = false; stick = null; look = null; }

  // ---------------- quadro de jogo ----------------
  function mine() { return snapshot?.players.find(p => p.id === (session?.uid || player()?.id)) || snapshot?.players[0]; }
  function renderFrame(now) {
    if (!visible || !snapshot) { frame = 0; return; }
    const dt = Math.min(.1, (now - (lastFrame || now)) / 1000); lastFrame = now;
    const me = mine();
    // previsão local + correção suave pela posição oficial
    if (me) {
      const ip = input();
      const ghost = { x: view.x, y: view.y, status: me.status, hide: me.hide, tired: me.tired, stamina: me.stamina };
      const before = { x: view.x, y: view.y };
      predict(ghost, ip, dt, snapshot);
      view.x = ghost.x; view.y = ghost.y;
      const moved = Math.hypot(view.x - before.x, view.y - before.y);
      view.moving = moved > .002; view.running = view.moving && ip.fire && !me.tired;
      const err = Math.hypot(me.x - view.x, me.y - view.y);
      if (me.hide || me.status !== 'alive' || err > 1.4) { view.x = me.x; view.y = me.y; }
      else { const kk = view.moving ? .03 : .18; view.x += (me.x - view.x) * kk; view.y += (me.y - view.y) * kk; }
      const speed = moved / Math.max(dt, .001);
      view.bobPhase = (view.bobPhase || 0) + dt * speed * 2.6;
      view.bob = Math.sin(view.bobPhase) * Math.min(.06, speed * .012);
      view.sway = Math.cos(view.bobPhase * .5) * Math.min(.04, speed * .008);
    }
    renderer.draw(snapshot, me?.id, { x: view.x, y: view.y, yaw, pitch, bob: view.bob, sway: view.sway, light }, now);
    soundFrame(snapshot, me, dt);
    if (!$('map').hidden && now - (view.mapAt || 0) > 150) { view.mapAt = now; drawMap(); }
    frame = requestAnimationFrame(renderFrame);
  }
  const goalText = (done, text) => `<li class="${done ? 'done' : ''}">${done ? '✔' : '○'} ${text}</li>`;
  function syncHud(snap) {
    const me = mine(); if (!me) return;
    const g = snap.gens, gDone = id => g[id] >= GENERATORS[id].steps.length;
    const genLine = (id, where) => goalText(gDone(id), `${GENERATORS[id].name} <small>${where} · ${g[id]}/${GENERATORS[id].steps.length}</small>`);
    const goalsHtml = genLine('g1', 'Casa de Máquinas') + genLine('g2', 'Lavanderia') + genLine('g3', 'Casa de Caldeiras') +
      goalText(snap.circuit || me.item === 'chave', 'Achar a chave do quadro <small>2º andar</small>') +
      goalText(snap.circuit, 'Quadro de emergência <small>Recepção</small>') + goalText(snap.chain, 'Cortar a corrente <small>alicate · subsolo</small>') +
      goalText(snap.barricade >= 1, `Barricada <small>${Math.round(snap.barricade * 100)}%</small>`) + goalText(me.status === 'escaped', 'Sair pelo pátio');
    // marca o primeiro objetivo pendente (no celular só ele aparece)
    { const html = goalsHtml.replace('<li class="">', '<li class="next">'); if ($('goals').innerHTML !== html) $('goals').innerHTML = html; }
    { const r = roomAt(me.x, me.y), lv = levelOf(me.x, me.y); $('room').textContent = r ? (r.level ? r.name : `Térreo · ${r.name}`) : LEVEL_NAMES[lv]; }
    $('item').textContent = me.item ? `Na mão: ${ITEMS[me.item]}` : 'Mãos livres';
    $('stamina').style.setProperty('--v', me.stamina.toFixed(3)); $('stamina').classList.toggle('tired', !!me.tired);
    $('prompt').textContent = me.prompt ? (me.prompt.startsWith('Caído') || me.lock ? me.prompt : `[E] ${me.prompt}`) : '';
    $('prompt').classList.toggle('locked', !!me.lock);
    $('bar').style.setProperty('--v', String(me.progress || 0)); $('bar').hidden = !(me.progress > 0);
    if ($('event').textContent !== snap.event) $('event').textContent = snap.event;
    $('slits').hidden = !me.hide;
    const note = NOTES.find(n => n.id === me.note);
    $('note').hidden = !note;
    if (note && $('noteTitle').textContent !== note.title) { $('noteTitle').textContent = note.title; $('noteText').textContent = note.text; }
    $('hurt').classList.toggle('on', me.status === 'down');
    listPlayers($('team'), snap.players);
    for (const fx of snap.fx) if (fx.id > lastFx) { lastFx = fx.id; playFx(fx); if (fx.type === 'caught' && fx.who === me.id) shake(); }
    if (me.status !== lastStatus) { lastStatus = me.status; if (me.status !== 'alive') document.exitPointerLock?.(); }
    if (DONE.has(snap.phase) && !doneAt) { doneAt = performance.now(); if (snap.phase === 'escaped' && me.status === 'escaped') reportWin('sanatorio', { detail: 'escapou do sanatório' }); setTimeout(() => { if (snapshot) syncHud(snapshot); }, 1900); }
    const showResult = DONE.has(snap.phase) && performance.now() - doneAt > 1800;
    $('result').hidden = !showResult;
    if (showResult) {
      const out = snap.players.filter(p => p.status === 'escaped').map(p => p.name);
      $('resultTitle').textContent = snap.phase === 'escaped' ? (me.status === 'escaped' ? 'Você escapou' : 'A equipe escapou') : 'O sanatório venceu';
      const time = Math.round(snap.clock), mm = Math.floor(time / 60), ss = String(time % 60).padStart(2, '0');
      $('resultStats').textContent = `${out.length ? `Escaparam: ${out.join(', ')}` : 'Ninguém escapou'} · tempo ${mm}:${ss} · geradores ${Object.keys(GENERATORS).filter(gDone).length}/3`;
      document.exitPointerLock?.();
    }
    const coarse = matchMedia('(pointer: coarse)').matches;
    $('pause').hidden = DONE.has(snap.phase) || !(paused || (!coarse && me.status === 'alive' && document.pointerLockElement !== canvas));
  }
  function shake() { const el = $('screen'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  // mapa do andar atual (cada andar ocupa uma área da planta)
  const AREAS = { 0: [0, 0, 48, 34], '-1': [49, 0, 25, 16], 1: [49, 18, 25, 16] };
  function drawMap() {
    const c = $('map'), g = c.getContext('2d'), lv = levelOf(view.x, view.y), [ax, ay, aw, ah] = AREAS[lv];
    const sc = Math.min((c.width - 20) / aw, (c.height - 44) / ah), ox = (c.width - aw * sc) / 2 - ax * sc, oy = 34 + (c.height - 44 - ah * sc) / 2 - ay * sc;
    const X = x => ox + x * sc, Y = y => oy + y * sc, inArea = (x, y) => x >= ax && x < ax + aw && y >= ay && y < ay + ah;
    g.clearRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(6,10,9,.9)'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#e6c27e'; g.font = 'bold 15px system-ui'; g.textAlign = 'left'; g.fillText(`${LEVEL_NAMES[lv]}  ·  M fecha`, 12, 22);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (FLOOR[y * W + x] && inArea(x, y)) { g.fillStyle = '#3c4a44'; g.fillRect(X(x), Y(y), sc + .5, sc + .5); }
    for (const d of DOORS) if (inArea(d.x, d.y)) {
      g.strokeStyle = snapshot.doors?.[d.id] === false ? '#c8783a' : '#6f8a7c'; g.lineWidth = 3; g.beginPath();
      if (d.axis === 'h') { g.moveTo(X(d.x), Y(d.y)); g.lineTo(X(d.x + d.len), Y(d.y)); } else { g.moveTo(X(d.x), Y(d.y)); g.lineTo(X(d.x), Y(d.y + d.len)); }
      g.stroke();
    }
    for (const st of STAIRS) if (inArea(st.x, st.y)) { g.fillStyle = '#e6c27e'; g.font = `bold ${Math.max(11, sc * .9)}px system-ui`; g.textAlign = 'center'; g.fillText(st.id.startsWith('sobe') ? '▲' : '▼', X(st.x), Y(st.y) + 4); }
    g.fillStyle = '#e8dcc0'; g.font = `${Math.max(9, Math.min(13, sc * .7))}px system-ui`; g.textAlign = 'center';
    for (const r of ROOMS) if (r.w > 3 && inArea(r.x, r.y)) g.fillText(r.name.split(' · ').pop(), X(r.x + r.w / 2), Y(r.y + r.h / 2));
    for (const [id, gen] of Object.entries(GENERATORS)) if (inArea(gen.x, gen.y)) { g.fillStyle = snapshot.gens[id] >= gen.steps.length ? '#4cff7a' : '#ff5a3a'; g.fillRect(X(gen.x) - 3, Y(gen.y) - 3, 6, 6); }
    for (const p of snapshot.players) if ((p.status === 'alive' || p.status === 'down') && inArea(p.x, p.y)) {
      g.fillStyle = p.color; g.beginPath(); g.arc(X(p.x), Y(p.y), 4, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(view.x), Y(view.y)); g.lineTo(X(view.x + Math.cos(yaw) * 1.6), Y(view.y + Math.sin(yaw) * 1.6)); g.stroke();
  }
  function fade() { const el = $('fade'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }

  function updateSnapshot(next) {
    const fresh = !snapshot;
    snapshot = next;
    if (fresh) {
      lastFx = 0; lastStatus = ''; doneAt = 0; notice(''); startedAt = performance.now();
      const me = mine(); if (me) { view.x = me.x; view.y = me.y; yaw = me.a; pitch = 0; }
      if (!document.fullscreenElement && document.pointerLockElement !== canvas) paused = true;
      renderer ||= createSanatorioRenderer(canvas);
      renderer.draw.onThunder = () => { burst({ freq: 140, dur: 2.6, vol: .45 }); burst({ freq: 900, dur: .4, vol: .15 }); };
    }
    syncHud(next); changeView();
  }

  function teardown() {
    const previous = session;
    session = null; simulation = null; snapshot = null; finalSaved = false; stopControls();
    clearInterval(interval); clearInterval(inputInterval); interval = inputInterval = 0;
    if (frame) cancelAnimationFrame(frame); frame = 0;
    previous?.listeners.forEach(unsubscribe => unsubscribe());
    document.exitPointerLock?.(); exitFullscreen(); paused = false;
    changeView();
    return previous;
  }
  async function leave() {
    const current = teardown();
    if (!current) { notice(''); return; }
    if (current.isHost) await remove(ref(db, current.path));
    else { await remove(ref(db, `${current.path}/inputs/${current.uid}`)); await remove(ref(db, `${current.path}/seats/${current.slot}`)); }
    await Promise.all(current.disconnects.map(task => task.cancel().catch(() => {})));
    notice('Você saiu da sala.');
  }
  function publishInput(current) {
    if (session !== current || current.inputWriting) return;
    if (current.meta?.phase !== 'running' || DONE.has(snapshot?.phase)) return;
    current.inputWriting = true;
    const i = input();
    set(ref(db, `${current.path}/inputs/${current.uid}`), { x: i.x, y: i.y, angle: Math.atan2(Math.sin(yaw), Math.cos(yaw)), fire: i.fire, use: i.use, light: i.light, at: serverTimestamp() })
      .catch(error => { if (session === current) notice(failure(error)); })
      .finally(() => { current.inputWriting = false; });
  }
  function attach(code, entry, isHost, slot) {
    const path = `${ROOT}/${code}`;
    const current = { code, path, uid: entry.id, slot, isHost, listeners: [], disconnects: [], inputs: new Map(), seats: {}, meta: null };
    session = current;
    const listen = (child, receive) => current.listeners.push(onValue(ref(db, `${path}/${child}`), value => { if (session === current) receive(value.val()); }, error => {
      if (session === current) { teardown(); notice(failure(error)); }
    }));
    const disconnectPaths = isHost ? [ref(db, path)] : [ref(db, `${path}/inputs/${entry.id}`), ref(db, `${path}/seats/${slot}`)];
    for (const target of disconnectPaths) {
      const task = onDisconnect(target); current.disconnects.push(task);
      task.remove().catch(() => { if (session === current) notice('A conexão ainda está sendo estabelecida.'); });
    }
    listen('meta', meta => { if (!meta) { teardown(); notice('O anfitrião encerrou a sala.'); return; } current.meta = meta; renderLobby(); });
    listen('seats', seats => {
      current.seats = seats || {};
      if (!roster().some(member => member.id === current.uid)) { teardown(); notice('Você saiu da sala.'); return; }
      renderLobby();
    });
    if (isHost) listen('inputs', value => {
      const now = performance.now();
      for (const [id, row] of Object.entries(value || {})) if (current.inputs.get(id)?.at !== row.at) current.inputs.set(id, { ...row, receivedAt: now });
    });
    else {
      listen('snapshot', value => {
        if (typeof value !== 'string' || value.length > 28000) return;
        try {
          const data = JSON.parse(value);
          if (data.game === GAME && Array.isArray(data.players) && data.players.some(p => p.id === current.uid)) updateSnapshot(data);
        } catch { notice('Aguardando a atualização da partida…'); }
      });
      inputInterval = setInterval(() => publishInput(current), 100);
    }
    changeView();
  }
  async function createRoom() {
    const entry = player(); if (!entry) throw new Error('Entre na sua conta para criar a sala.');
    const code = makeCode(), path = `${ROOT}/${code}`;
    const offset = Number((await get(ref(db, '.info/serverTimeOffset')).catch(() => null))?.val() || 0);
    await set(ref(db, path), { meta: { host: entry.id, phase: 'lobby', expiresAt: Date.now() + offset + ROOM_LIFETIME }, seats: { p0: entry } });
    attach(code, entry, true, 'p0'); notice('Sala criada. Copie o convite e mande para seus amigos.');
  }
  async function joinRoom(code) {
    const entry = player(); if (!entry) throw new Error('Entre na sua conta para entrar na sala.');
    code = code.trim().toUpperCase();
    if (!ROOMS_RE.test(code)) throw new Error('Digite o código da sala do Sanatório (começa com SL, 12 caracteres).');
    const path = `${ROOT}/${code}`, room = (await get(ref(db, path))).val();
    if (!room?.meta) throw new Error('A sala não existe ou já foi encerrada.');
    if (room.meta.host === entry.id) throw new Error('Você já é o anfitrião. Abra a aba original da sala.');
    const known = SLOTS.find(slot => room.seats?.[slot]?.id === entry.id);
    if (known) { attach(code, entry, false, known); return; }
    if (room.meta.phase !== 'lobby') throw new Error('A partida já começou. Peça ao anfitrião um convite para a próxima.');
    for (const slot of SLOTS.slice(1).filter(candidate => !room.seats?.[candidate])) {
      const claim = await runTransaction(ref(db, `${path}/seats/${slot}`), value => value ? undefined : entry, { applyLocally: false })
        .catch(error => { if (/permission.denied/i.test(`${error?.code || ''} ${error?.message || ''}`)) return null; throw error; });
      if (claim?.committed) { attach(code, entry, false, slot); notice('Você entrou na equipe.'); return; }
    }
    throw new Error('A sala está cheia ou a partida já começou.');
  }
  async function writeSnapshot(current, now) {
    if (writing || session !== current || now - sentAt < 100 || finalSaved) return;
    writing = true; sentAt = now;
    const ending = DONE.has(snapshot.phase);
    try { await set(ref(db, `${current.path}/snapshot`), JSON.stringify(snapshot)); if (ending && session === current) finalSaved = true; }
    catch (error) { if (session === current) notice(failure(error)); }
    finally { writing = false; }
  }
  function runSimulation(team) {
    initAudio();
    simulation = createSanatorio(team);
    if (/[?&]sndebug/.test(location.search)) window.__sn = () => simulation;
    simAt = performance.now(); sentAt = 0; finalSaved = false;
    updateSnapshot(simulation.state);
    clearInterval(interval);
    interval = setInterval(() => {
      if (!simulation || !snapshot) return;
      const now = performance.now(), dt = (now - simAt) / 1000; simAt = now;
      const current = session, localId = current?.uid || team[0].id;
      if (!current && !visible) return;
      const inputs = new Map([[localId, { ...input(), angle: yaw }]]);
      const present = current ? new Set(roster().map(p => p.id)) : null;
      if (current) for (const [id, row] of current.inputs) {
        if (now - row.receivedAt < 600) inputs.set(id, row); else inputs.set(id, { ...row, x: 0, y: 0, use: false });
        if (now - row.receivedAt > 15000) present.delete(id);
      }
      simulation.step(dt, inputs, present); syncHud(snapshot);
      if (current) writeSnapshot(current, now);
      if (DONE.has(snapshot.phase) && (!current || finalSaved)) { clearInterval(interval); interval = 0; }
    }, 50);
  }
  async function startRoom() {
    const current = session;
    if (!current?.isHost || current.meta?.phase !== 'lobby') return;
    const meta = ref(db, `${current.path}/meta/phase`);
    await set(meta, 'running');
    const seats = (await get(ref(db, `${current.path}/seats`))).val() || {};
    const team = SLOTS.map(slot => seats[slot]).filter(Boolean);
    if (session === current) { runSimulation(team); enterGame(); }
  }

  // ---------------- eventos ----------------
  function acceptKey(event, down) {
    if (!visible || !snapshot || event.target?.closest?.('input,textarea,select,[contenteditable=true]')) return;
    const codes = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyE', 'KeyF', 'KeyM', 'Tab', 'Escape', 'F1'];
    if (!codes.includes(event.code)) return;
    event.preventDefault();
    if (event.code === 'F1') { if (down && !event.repeat) { exitFullscreen(); openMenu(); } return; }
    if (event.code === 'Escape') { if (down && !event.repeat) { if (paused || document.pointerLockElement !== canvas) enterGame(); else openMenu(); } return; }
    if (event.code === 'KeyM' && down && !event.repeat) { const m = $('map'); m.hidden = !m.hidden; if (!m.hidden) drawMap(); return; }
    if (event.code === 'KeyM') return;
    if (event.code === 'Tab') { $('map').hidden = !down; if (down) drawMap(); return; }
    if (event.code === 'KeyF') { if (down && !event.repeat) { light = !light; tone({ freq: light ? 1800 : 1400, dur: .03, vol: .05 }); } return; }
    if (down) keyboard.add(event.code); else keyboard.delete(event.code);
  }
  window.addEventListener('keydown', event => acceptKey(event, true));
  window.addEventListener('keyup', event => acceptKey(event, false));
  window.addEventListener('blur', stopControls);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopControls(); });
  window.addEventListener('resize', () => renderer?.resize());
  canvas.addEventListener('click', () => { if (!matchMedia('(pointer: coarse)').matches && mine()?.status === 'alive' && !DONE.has(snapshot?.phase)) enterGame(); else initAudio(); });
  $('resume').addEventListener('click', enterGame);
  $('pMap').addEventListener('click', () => { const m = $('map'); m.hidden = !m.hidden; if (!m.hidden) drawMap(); });
  $('pFull').addEventListener('click', () => { wantFull = !document.fullscreenElement; if (wantFull) $('screen').requestFullscreen?.().catch(() => {}); else exitFullscreen(); });
  $('menuBtn').addEventListener('click', openMenu);
  document.addEventListener('pointerlockchange', () => {
    // o navegador soltou o mouse (Esc sem captura de teclado): abre o menu
    if (document.pointerLockElement !== canvas && snapshot && !DONE.has(snapshot.phase)) paused = true;
    if (snapshot) syncHud(snapshot);
  });
  document.addEventListener('mousemove', event => {
    if (document.pointerLockElement !== canvas) return;
    yaw += event.movementX * SENS; pitch = Math.max(-1.2, Math.min(1.2, pitch - event.movementY * SENS));
  });
  // toque: analógico (esquerda), olhar (arrastar à direita), botões
  const hold = (button, callback) => {
    button.addEventListener('pointerdown', event => { event.preventDefault(); button.setPointerCapture(event.pointerId); callback(true, event); });
    button.addEventListener('pointerup', () => callback(false));
    button.addEventListener('pointercancel', () => callback(false));
  };
  const joystick = $('stick'), knob = joystick.querySelector('i');
  function steer(event) {
    const b = joystick.getBoundingClientRect(), len = b.width * .38;
    let x = (event.clientX - b.left - b.width / 2) / len, y = (event.clientY - b.top - b.height / 2) / len;
    const n = Math.max(1, Math.hypot(x, y)); x /= n; y /= n; stick = { x, y, id: event.pointerId };
    knob.style.transform = `translate(${x * len}px,${y * len}px)`;
  }
  hold(joystick, (active, event) => { if (active) steer(event); else { stick = null; knob.style.transform = ''; } });
  joystick.addEventListener('pointermove', event => { if (stick?.id === event.pointerId) steer(event); });
  const lookPad = $('look');
  lookPad.addEventListener('pointerdown', event => { initAudio(); lookPad.setPointerCapture(event.pointerId); look = { id: event.pointerId, x: event.clientX, y: event.clientY }; });
  lookPad.addEventListener('pointermove', event => {
    if (look?.id !== event.pointerId) return;
    yaw += (event.clientX - look.x) * .006; pitch = Math.max(-1.2, Math.min(1.2, pitch - (event.clientY - look.y) * .006));
    look.x = event.clientX; look.y = event.clientY;
  });
  const endLook = () => { look = null; };
  lookPad.addEventListener('pointerup', endLook); lookPad.addEventListener('pointercancel', endLook);
  hold($('run'), value => { touchRun = value; });
  hold($('use'), value => { touchUse = value; });
  $('light').addEventListener('click', () => { light = !light; });
  $('mapBtn').addEventListener('click', () => { const m = $('map'); m.hidden = !m.hidden; if (!m.hidden) drawMap(); });
  $('sound').addEventListener('click', () => {
    soundOn = !soundOn; initAudio(); if (master) master.gain.value = soundOn ? .9 : 0;
    $('sound').textContent = soundOn ? 'Som: ligado' : 'Som: desligado'; $('sound').setAttribute('aria-pressed', String(soundOn));
  });
  document.addEventListener('fullscreenchange', () => {
    setTimeout(() => renderer?.resize(), 60);
    $('pFull').textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia';
    if (!document.fullscreenElement) navigator.keyboard?.unlock?.();
  });

  $('roomForm').addEventListener('submit', event => { event.preventDefault(); run(() => joinRoom($('codeInput').value)); });
  $('create').addEventListener('click', () => run(createRoom));
  $('start').addEventListener('click', () => run(startRoom));
  $('solo').addEventListener('click', () => { notice(''); runSimulation([player() || { id: 'solo', name: 'Você' }]); setTimeout(enterGame, 30); });
  $('copy').addEventListener('click', () => run(async () => {
    if (!session) return;
    const url = new URL('/', location.origin); url.searchParams.set('sanatorio', session.code); url.hash = '#games/sanatorio';
    await navigator.clipboard.writeText(url.href); notice('Convite copiado.');
  }));
  for (const button of root.querySelectorAll('[data-sn-exit]')) button.addEventListener('click', () => run(leave));
  const linkCode = new URLSearchParams(location.search).get('sanatorio');
  if (ROOMS_RE.test(linkCode || '')) $('codeInput').value = linkCode;
  changeView();
  return {
    show(value) { visible = value; if (!value) { stopControls(); document.exitPointerLock?.(); audio?.suspend().catch(() => {}); } else if (snapshot) audio?.resume().catch(() => {}); changeView(); },
    authChanged() { if (session && session.uid !== player()?.id) teardown(); },
    // usado só nos testes de navegador (.preview)
    debug: () => ({ simulation, view, look(a, b = 0) { yaw = a; pitch = b; }, place(x, y) { const me = mine(); if (me) { me.x = x; me.y = y; } view.x = x; view.y = y; } }),
  };
}
