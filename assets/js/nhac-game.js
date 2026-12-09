// Lumi & Nox: A Fome da Lua (id interno nhac): menu, história, controles, som, HUD e dupla online.
// Online usa as salas raceRooms/{código} (regras já publicadas) com kind:'coop', game:'nhac':
// o anfitrião simula o mundo e grava o retrato em "w"; o convidado manda o próprio jogador em state/{uid}.
import { createGame, stepPlayer, stepWorld, stepKin, applyEvent, pack, applySnapshot, guestPacket, applyGuest, LEVELS, POWERS, FITAS, SCENES } from './nhac-engine.js?v=20261211-01';
import { createNhacRenderer } from './nhac-render.js?v=20261211-01';
import { friendInviteList } from './friend-invite-ui.js?v=20261209-01';

const FB_DB = 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SAVE_KEY = 'nhac-save-v2';
const WHO = { A: { n: 'Lumi', c: '#c9a8ff', v: 1.25 }, B: { n: 'Nox', c: '#7fe8d2', v: .85 }, N: { n: '', c: '#e8dcc0', v: .62 }, L: { n: 'A Lua', c: '#ffe39a', v: .42 }, K: { n: 'Sir Leandro', c: '#9ab8e8', v: .55 }, W: { n: 'Bruxa do Lago', c: '#9ae8a8', v: 1.05 }, E: { n: 'Sir Eclipse', c: '#ff8a7a', v: .38 }, P: { n: 'Princesa Alba', c: '#ffb8e0', v: 1.45 } };
const STEP = 1 / 60;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v; else if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids) if (k != null) e.append(k);
  return e;
}
const loadSave = () => { try { return { unlocked: 1, fitas: [], best: 0, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') }; } catch { return { unlocked: 1, fitas: [], best: 0 }; } };
const storeSave = s => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { } };

// ---------- som (sintetizado) ----------
function createAudio() {
  let ac = null, master = null, musicGain = null, sfxGain = null, seq = 0, timer = 0, song = -1, on = localStorage.getItem('nhac-sound') !== '0';
  const ctx = () => {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = on ? .8 : 0; master.connect(ac.destination);
      musicGain = ac.createGain(); musicGain.gain.value = .26; musicGain.connect(master); sfxGain = ac.createGain(); sfxGain.gain.value = .55; sfxGain.connect(master);
      const conv = ac.createConvolver(), len = ac.sampleRate * 2.2, buf = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
      conv.buffer = buf; const wet = ac.createGain(); wet.gain.value = .35; musicGain.connect(conv); conv.connect(wet); wet.connect(master);
    }
    if (ac.state === 'suspended') ac.resume().catch(() => { });
    return ac;
  };
  function tone(f, d = .12, type = 'square', v = .2, slide = 0, at = 0, dest = null) {
    if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g).connect(dest || sfxGain); o.start(t); o.stop(t + d + .02);
  }
  function noise(d = .2, v = .2, freq = 1200, q = 1, at = 0, sweep = 0) {
    if (!ac) return; const t = ac.currentTime + at, len = Math.ceil(ac.sampleRate * d), b = ac.createBuffer(1, len, ac.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < len; i++) x[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + d); f.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(f).connect(g).connect(sfxGain); s.start(t);
  }
  const SFX = {
    jump: () => tone(380, .14, 'square', .12, 1.9), flap: () => { noise(.12, .12, 900, 2, 0, 1.6); tone(520, .08, 'sine', .06, 1.3); },
    land: () => noise(.08, .14, 300, 1), spit: () => { tone(880, .18, 'square', .14, .4); noise(.1, .1, 2400, 1); }, gulp: () => tone(300, .16, 'sine', .25, .4),
    copy: () => [523, 659, 784, 1046].forEach((f, k) => tone(f, .16, 'triangle', .14, 1, k * .06)), drop: () => tone(660, .25, 'triangle', .12, .5),
    hit: () => { noise(.07, .2, 1800, 1); tone(220, .08, 'square', .1, .6); }, poof: () => { noise(.25, .2, 900, .8, 0, .3); tone(660, .1, 'sine', .1, 2); },
    gem: () => { tone(1318, .12, 'sine', .14); tone(1760, .2, 'sine', .12, 1, .06); }, heal: () => [392, 523, 659].forEach((f, k) => tone(f, .2, 'sine', .14, 1, k * .08)),
    hurt: () => { tone(300, .25, 'sawtooth', .16, .45); noise(.15, .12, 700, 1); }, fall: () => tone(600, .6, 'sine', .14, .2), down: () => [392, 330, 262, 196].forEach((f, k) => tone(f, .22, 'triangle', .14, 1, k * .12)),
    click: () => tone(1200, .05, 'square', .1), open: () => { noise(.8, .18, 160, 1); tone(70, .8, 'sawtooth', .1, .8); }, torch: () => noise(.5, .2, 600, .6, 0, 3),
    melt: () => noise(.6, .12, 3000, 1, 0, .3), charge: () => tone(200, .5, 'sawtooth', .1, 6), cut: () => noise(.12, .2, 3500, 2), zap: () => { noise(.2, .18, 5000, .5); tone(1500, .2, 'square', .06, .3); },
    slam: () => { noise(.35, .35, 120, .8); tone(60, .3, 'sine', .3, .6); }, break: () => { noise(.5, .3, 400, .6, 0, .4); }, fireball: () => noise(.25, .1, 800, 1, 0, 2), slash: () => noise(.12, .12, 2500, 3, 0, .5),
    check: () => [659, 880].forEach((f, k) => tone(f, .2, 'triangle', .12, 1, k * .1)), clear: () => [523, 659, 784, 1046, 1318].forEach((f, k) => tone(f, .26, 'triangle', .14, 1, k * .09)),
    boss: () => { tone(55, 2.2, 'sawtooth', .18, .7); noise(1.6, .14, 200, .5, 0, .5); }, bosshit: () => { tone(160, .22, 'square', .14, .6); noise(.15, .2, 1000, 1); },
    bossdie: () => { for (let k = 0; k < 8; k++) noise(.4, .2, 300 + k * 200, .7, k * .12); [262, 330, 392, 523, 659, 784].forEach((f, k) => tone(f, .4, 'triangle', .14, 1, 1 + k * .12)); },
    ring: () => tone(90, .6, 'sawtooth', .16, .5), tears: () => [880, 740, 660].forEach((f, k) => tone(f, .3, 'sine', .08, .7, k * .1)), spawn: () => noise(.6, .14, 300, 1, 0, 2.5),
    tired: () => [600, 500, 400].forEach((f, k) => tone(f, .3, 'sine', .1, .8, k * .15)), boom: () => noise(.3, .25, 500, .7, 0, .4), win: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, k) => tone(f, .3, 'triangle', .14, 1, k * .14)),
    fita: () => { noise(.4, .12, 1500, .4); tone(110, .5, 'sawtooth', .06, 1.02); },
    freeze: () => { tone(1800 + Math.random() * 600, .08, 'sine', .05, 1.4); noise(.06, .05, 6000, 2); },
    chip: () => noise(.05, .06, 2200, 2), steam: () => { noise(1.2, .22, 3000, .5, 0, .2); tone(220, .4, 'sine', .06, .5); },
    melt: () => { noise(.6, .14, 3000, 1, 0, .3); [880, 660, 440].forEach((f, k) => tone(f, .2, 'sine', .05, .8, k * .08)); },
    cutwall: () => { noise(.35, .25, 2600, 1.5, 0, .4); tone(160, .2, 'square', .08, .5); }, clearfog: () => { noise(1, .18, 600, .6, 0, 4); [523, 784, 1046].forEach((f, k) => tone(f, .3, 'sine', .07, 1, k * .1)); },
    gust: () => noise(.3, .16, 900, .8, 0, 3), dig: () => { noise(.25, .2, 220, .8); tone(90, .2, 'sine', .14, .6); }, pop: () => { tone(160, .14, 'sine', .2, 3); noise(.15, .16, 400, 1); },
    splash: () => { noise(.45, .25, 1200, .6, 0, .3); tone(300, .2, 'sine', .1, .4); }, respawn: () => [392, 523].forEach((f, k) => tone(f, .14, 'sine', .06, 1, k * .07)),
    alert: () => tone(1400, .09, 'square', .07, 1.3), dash: () => noise(.18, .14, 1600, 1.2, 0, .5), pound: () => tone(500, .18, 'sine', .1, .3), mantle: () => tone(420, .1, 'triangle', .08, 1.5),
    hammer: () => noise(.14, .16, 900, 1.5), bell: () => [784, 1175, 1568].forEach((f, k) => tone(f, 1.6, 'sine', .09 - k * .02, 1, k * .01)), bellslam: () => { tone(98, 1.2, 'sine', .2, .98); noise(.3, .2, 300, .6); },
    mirror: () => tone(1800, .2, 'sine', .07, 1.5), reflect: () => [1568, 2093].forEach((f, k) => tone(f, .12, 'triangle', .07, 1, k * .05)), steal: () => [700, 500].forEach((f, k) => tone(f, .12, 'square', .07, 1, k * .08)),
    resist: () => tone(150, .2, 'square', .08, .8), stun: () => [1200, 1500, 1200].forEach((f, k) => tone(f, .08, 'sine', .05, 1, k * .09)), lunge: () => noise(.2, .14, 600, 1, 0, 2),
    roll: () => noise(.4, .14, 200, .7), swoop: () => noise(.3, .1, 1400, 1, 0, .4), bonk: () => tone(240, .12, 'square', .12, .5), arrow: () => noise(.1, .1, 4000, 2, 0, .6), beam: () => tone(1200, .25, 'sine', .05, 1.6),
    stomp: () => { noise(.5, .35, 90, .8); tone(45, .5, 'sine', .3, .6); }, raise: () => tone(110, .8, 'sawtooth', .06, 2), notes: () => [659, 784, 988].forEach((f, k) => tone(f, .18, 'triangle', .08, 1, k * .1)),
    mill: () => [659, 784, 988].forEach((f, k) => tone(f, .14, 'triangle', .08, 1, k * .06)), shardshot: () => tone(2200, .12, 'sine', .06, .5),
  };
  // voz "fofa": balbucio por sílaba, cada personagem num tom (sem palavras de verdade)
  function babble(who, ch) {
    if (!ac || !on || !/[a-zà-ú]/i.test(ch)) return;
    const W = WHO[who] || WHO.N, t = ac.currentTime, vow = 'aeiouáéíóúãõâêô'.includes(ch.toLowerCase());
    const base = 220 * W.v * (vow ? 1.12 : 1) * (1 + (ch.charCodeAt(0) % 5) * .05);
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = who === 'L' ? 'sawtooth' : 'triangle'; o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * (vow ? 1.06 : .9), t + .07);
    f.type = 'bandpass'; f.frequency.value = (vow ? 900 : 1600) * W.v + 200; f.Q.value = 2.2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(who === 'N' ? .07 : .12, t + .01); g.gain.exponentialRampToValueAtTime(.0008, t + .085);
    o.connect(f).connect(g).connect(sfxGain); o.start(t); o.stop(t + .1);
    if (who === 'L') { const o2 = ac.createOscillator(), g2 = ac.createGain(); o2.frequency.value = base / 2; g2.gain.setValueAtTime(.05, t); g2.gain.exponentialRampToValueAtTime(.0008, t + .14); o2.connect(g2).connect(sfxGain); o2.start(t); o2.stop(t + .15); }
  }
  // ambiente de cada lugar: vento, grilos, água, corujas, sinos
  let amb = null;
  function ambience(set) {
    if (amb) { try { amb.stop(); } catch { } amb = null; }
    if (!ac || !set) return;
    const len = ac.sampleRate * 4, b = ac.createBuffer(1, len, ac.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < len; i++) x[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = b; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = set === 'lago' ? 500 : 320;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .09; lg.gain.value = set === 'castelo' ? 120 : 200; lfo.connect(lg).connect(f.frequency); lfo.start();
    const g = ac.createGain(); g.gain.value = set === 'castelo' ? .05 : .08; src.connect(f).connect(g).connect(sfxGain); src.start();
    const iv = setInterval(() => {
      if (!on) return;
      const r = Math.random();
      if (set === 'vila' || set === 'bosque') { if (r < .5) for (let k = 0; k < 3; k++) tone(4200 + Math.random() * 300, .03, 'sine', .015, 1, k * .06); else if (r < .58) { tone(380, .35, 'sine', .04, .9); tone(320, .45, 'sine', .04, .9, .4); } }
      else if (set === 'lago') { if (r < .4) tone(1400 + Math.random() * 900, .25, 'sine', .03, .5); else if (r < .5) [1568, 2093].forEach((q, k) => tone(q, .8, 'sine', .015, 1, k * .3)); }
      else if (set === 'torre') { if (r < .2) [523, 784].forEach((q, k) => tone(q, 2.5, 'sine', .018, 1, k * .02)); else if (r < .5) noise(.8, .03, 500, .6, 0, 2); }
      else if (set === 'jardim') { if (r < .45) for (let k = 0; k < 2; k++) tone(3800 + Math.random() * 400, .04, 'sine', .015, 1, k * .08); else if (r < .55) tone(1046, .6, 'sine', .02, .99); }
      else if (set === 'ceu') { if (r < .4) tone(220 + Math.random() * 60, 2.5, 'sine', .025, 1.01); }
      else if (set === 'castelo') { if (r < .25) tone(110 + Math.random() * 40, 2, 'sine', .03, 1); else if (r < .35) noise(.6, .05, 300, .5, 0, .3); }
    }, 1400);
    amb = { stop() { src.stop(); lfo.stop(); clearInterval(iv); } };
  }
  // músicas: canção de ninar sombria (arpejo + baixo + "caixinha de música")
  const SONGS = [
    { bpm: 92, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 6], box: true },
    { bpm: 80, root: 55, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 3, 5, 4], box: true },
    { bpm: 84, root: 52, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 5, 1, 4], box: true },
    { bpm: 88, root: 53, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 6, 5, 4], box: true },
    { bpm: 96, root: 58, scale: [0, 2, 4, 5, 7, 9, 10], prog: [0, 3, 4, 0], box: true },
    { bpm: 100, root: 52, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 0, 6], box: false },
    { bpm: 70, root: 60, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 5, 3, 4], box: true },
    { bpm: 138, root: 50, scale: [0, 1, 3, 5, 6, 8, 10], prog: [0, 1, 5, 4], box: false, boss: true },
  ];
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  function playSong(n) {
    if (song === n) return; song = n; clearInterval(timer); if (n < 0 || !ac) return;
    const S = SONGS[n], beat = 60 / S.bpm / 2; let next = ac.currentTime + .1, step = 0; const my = ++seq;
    const deg = (d, oct = 0) => S.root + S.scale[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + oct);
    timer = setInterval(() => {
      if (my !== seq) return;
      while (next < ac.currentTime + .25) {
        const bar = Math.floor(step / 16) % S.prog.length, ch = S.prog[bar], s16 = step % 16, at = next - ac.currentTime;
        if (s16 % 8 === 0) tone(midi(deg(ch, -2)), beat * 7, 'triangle', S.boss ? .22 : .16, 1, at, musicGain);
        if (S.boss && s16 % 2 === 0) tone(midi(deg(ch, -1)), beat * .9, 'sawtooth', .05, 1, at, musicGain);
        const arp = [0, 2, 4, 7, 4, 2, 0, 4][s16 % 8];
        if (S.box ? s16 % 2 === 0 : true) tone(midi(deg(ch + arp, S.box ? 1 : 0)), beat * (S.box ? 3 : 1.2), S.box ? 'sine' : 'square', S.box ? .07 : .035, 1, at, musicGain);
        if (s16 === 0 && Math.random() < .6) tone(midi(deg(ch + 4, 2)), beat * 6, 'sine', .04, 1, at + beat * 4, musicGain);
        if (S.boss && s16 % 4 === 0) noise(.06, .08, 6000, 1, at);
        if (s16 === 0) for (const d of [0, 2, 4]) tone(midi(deg(ch + d, 0)), beat * 15, 'sawtooth', .012, 1, at, musicGain);
        next += beat; step++;
      }
    }, 80);
  }
  return {
    unlock() { ctx(); }, sfx(k) { if (on && ac && SFX[k]) SFX[k](); }, music(n) { if (ac) playSong(n); else song = -2; },
    babble, ambience(set) { if (ac) ambience(set); },
    stop() { song = -1; clearInterval(timer); seq++; ambience(null); },
    hush(v) { if (master) master.gain.value = v || !on ? 0 : .8; if (ac) { if (v) ac.suspend().catch(() => { }); else ac.resume().catch(() => { }); } },
    get on() { return on; }, toggle() { on = !on; localStorage.setItem('nhac-sound', on ? '1' : '0'); if (master) master.gain.value = on ? .8 : 0; return on; },
    inhale(active) {
      if (!ac || !on) return;
      if (active && !this._in) { const len = ac.sampleRate, b = ac.createBuffer(1, len, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < len; i++) x[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .8; const g = ac.createGain(); g.gain.value = .0001; g.gain.linearRampToValueAtTime(.16, ac.currentTime + .1); s.connect(f).connect(g).connect(sfxGain); s.start(); this._in = { s, g, f }; }
      if (active && this._in) this._in.f.frequency.value = 700 + Math.sin(ac.currentTime * 9) * 200;
      if (!active && this._in) { const { s, g } = this._in; g.gain.linearRampToValueAtTime(.0001, ac.currentTime + .08); s.stop(ac.currentTime + .1); this._in = null; }
    },
    flame(active) {
      if (!ac || !on) return;
      if (active && !this._fl) { const len = ac.sampleRate, b = ac.createBuffer(1, len, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < len; i++) x[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const g = ac.createGain(); g.gain.value = .14; s.connect(f).connect(g).connect(sfxGain); s.start(); this._fl = { s, g }; }
      if (!active && this._fl) { this._fl.s.stop(); this._fl = null; }
    },
  };
}

// ---------- montagem ----------
export function mountNhac(root, { db = null, player = null, friends = null, invite = null } = {}) {
  root.classList.add('nh-root'); root.replaceChildren();
  const audio = createAudio();
  let save = loadSave(), mode = null, G = null, R = null, mine = 0, visible = false, raf = 0, last = 0, acc = 0, paused = false;
  let net = null, fb = null, lastEv = 0, lastFx = 0, sendAt = 0, startLevel = 0, shownFitas = new Set(), ended = false;
  const keys = new Set(), touch = { mx: 0, mz: 0, jump: false, act: false, drop: false, dash: false, turn: 0 };
  const prev = [{}, {}];
  const roomSent = new Map();

  // ---------- telas ----------
  const notice = el('p', { class: 'nh-notice', role: 'status' });
  const levelBtns = el('div', { class: 'nh-levels' });
  const menuFriends = friendInviteList({ friends: () => friends?.() || [], onInvite: uid => inviteFriend(uid), sent: roomSent, empty: 'Adicione amigos na aba Amigos para jogar em dupla.' });
  menuFriends.el.addEventListener('fi-error', e => say(e.detail?.message || 'Não foi possível convidar.'));
  const codeInput = el('input', { class: 'nh-code', maxlength: '5', placeholder: 'CÓDIGO', 'aria-label': 'Código da sala', autocomplete: 'off' });
  const menu = el('div', { class: 'nh-menu' },
    el('div', { class: 'nh-hero', 'aria-hidden': 'true' }, el('span', { class: 'nh-moon' }), el('span', { class: 'nh-castle' }), el('span', { class: 'nh-blob' }), el('span', { class: 'nh-blob two' })),
    el('div', { class: 'nh-menu-body' },
      el('p', { class: 'nh-kicker', text: 'Aventura 3D · em dupla online' }),
      el('h3', { class: 'nh-title' }, el('span', { text: 'Lumi & Nox' }), el('small', { text: 'A Fome da Lua' })),
      el('p', { class: 'nh-lead', text: 'A Lua parou de cantar e começou a engolir os sonhos do reino. Lumi e Nox, dois devoradores de pesadelo, engolem monstrinhos, copiam seus poderes e sobem até o castelo para entender o que aconteceu.' }),
      levelBtns,
      el('div', { class: 'nh-actions' },
        el('button', { class: 'btn', type: 'button', text: 'Treinar sozinho', onclick: () => startLocal(false) }),
        el('button', { class: 'btn', type: 'button', text: audio.on ? '🔊 Som' : '🔇 Som', onclick: e => { audio.unlock(); e.currentTarget.textContent = audio.toggle() ? '🔊 Som' : '🔇 Som'; } })),
      el('section', { class: 'nh-online' },
        el('h4', { text: 'Jogar em dupla' }),
        el('p', { text: 'Escolha um amigo e clique em Convidar. Ele recebe um aviso no site e entra com um clique.' }),
        menuFriends.el,
        el('details', { class: 'nh-more' }, el('summary', { text: 'Entrar com código' }),
          el('div', { class: 'nh-code-row' }, codeInput, el('button', { class: 'btn', type: 'button', text: 'Entrar', onclick: () => joinRoom(codeInput.value).catch(e => say(netError(e))) }), el('button', { class: 'btn', type: 'button', text: 'Criar sala', onclick: () => createRoom().then(() => say('Sala criada. Convide sua dupla.')).catch(e => say(netError(e))) })))),
      el('details', { class: 'nh-help' }, el('summary', { text: 'Controles' }),
        el('ul', {},
          el('li', { text: 'Andar: WASD ou setas · Pular: Espaço ou K (no ar, aperte de novo para inflar e flutuar um pouco)' }),
          el('li', { text: 'Poder: J — sem poder, segure para sugar; com algo na boca, aperte para cuspir uma estrela' }),
          el('li', { text: 'Soltar poder: Q ou L — vira uma estrela que você ou sua dupla pode pegar · Pausar: Esc' }),
          el('li', { text: 'Fogo queima teia e derrete gelo · Gelo congela água e apaga fogo · Pedra quebra chão rachado · Espada corta espinhos · Vento sopra névoa e gira cata-vento de longe · Terra cava por baixo de raízes · Faísca carrega cristais' }),
          el('li', { text: 'Controle (gamepad): A pula, X/B poder, Y solta. No celular aparecem botões na tela.' }))),
      el('p', { class: 'nh-fitas-line' })));
  const canvas = el('canvas', { class: 'nh-canvas', 'aria-label': 'Jogo Nhac' });
  const hud = el('div', { class: 'nh-hud' });
  const banner = el('div', { class: 'nh-banner' });
  const toast = el('div', { class: 'nh-toast' });
  const talkBox = el('div', { class: 'nh-talk', hidden: true });
  const ctrlCard = el('div', { class: 'nh-ctrl', hidden: true });
  const sceneBox = el('div', { class: 'nh-scene', hidden: true });
  const bossBar = el('div', { class: 'nh-bossbar', hidden: true }, el('span', { text: 'A Lua Faminta' }), el('i'));
  const waitBox = el('div', { class: 'nh-wait', hidden: true });
  const pauseBox = el('div', { class: 'nh-pause', hidden: true },
    el('h4', { text: 'Pausado' }),
    el('button', { class: 'btn primary', type: 'button', text: 'Continuar', onclick: () => setPause(false) }),
    el('button', { class: 'btn', type: 'button', text: 'Recomeçar fase', onclick: () => restartLevel() }),
    el('button', { class: 'btn', type: 'button', text: 'Sair para o menu', onclick: () => exitGame() }));
  const resultBox = el('div', { class: 'nh-result', hidden: true });
  const fitaBox = el('div', { class: 'nh-fita', hidden: true });
  const roomBox = el('div', { class: 'nh-room', hidden: true });
  const fullBtn = el('button', { class: 'nh-iconbtn', type: 'button', 'aria-label': 'Tela cheia', text: '⛶', onclick: () => toggleFull() });
  const pauseBtn = el('button', { class: 'nh-iconbtn', type: 'button', 'aria-label': 'Pausar', text: 'II', onclick: () => setPause(!paused) });
  const tc = buildTouch();
  const stage = el('div', { class: 'nh-stage', hidden: true }, canvas, el('div', { class: 'nh-crt', 'aria-hidden': 'true' }), hud, bossBar, banner, toast, talkBox, ctrlCard, waitBox, el('div', { class: 'nh-topbtns' }, pauseBtn, fullBtn), tc, sceneBox, pauseBox, resultBox, fitaBox, roomBox);
  root.append(notice, menu, stage);

  function say(t) { notice.textContent = t || ''; }
  function renderMenu() {
    save = loadSave();
    levelBtns.replaceChildren(el('span', { class: 'nh-levels-label', text: 'Começar da:' }), ...LEVELS.map((lv, i) => el('button', {
      type: 'button', class: 'nh-level' + (i === startLevel ? ' on' : ''), disabled: i >= save.unlocked, title: i >= save.unlocked ? 'Termine a fase anterior' : lv.name,
      onclick: () => { startLevel = i; renderMenu(); },
    }, el('b', { text: lv.sub }), el('small', { text: i >= save.unlocked ? '🔒' : lv.name }))));
    menu.querySelector('.nh-fitas-line').textContent = save.fitas.length ? `📼 Fitas encontradas: ${save.fitas.length}/${FITAS.length}` : '';
    menuFriends.render();
  }

  // ---------- controles na tela ----------
  function buildTouch() {
    const pad = el('div', { class: 'nh-pad', 'aria-label': 'Direcional' }, el('i'));
    const knob = pad.firstChild; let org = null, pid = null;
    const setDir = e => {
      const r = pad.getBoundingClientRect(), w = r.width; if (!org) org = { x: r.left + w / 2, y: r.top + r.height / 2 };
      let dx = e.clientX - org.x, dy = e.clientY - org.y, d = Math.hypot(dx, dy); const R = w * .34;
      if (d > R) { org.x += dx * (d - R) / d; org.y += dy * (d - R) / d; dx = e.clientX - org.x; dy = e.clientY - org.y; d = R; }
      const dead = w * .08; touch.mx = d < dead ? 0 : dx / R; touch.mz = d < dead ? 0 : dy / R;
      knob.style.transform = `translate(${(touch.mx * R).toFixed(1)}px,${(touch.mz * R).toFixed(1)}px)`;
    };
    const clear = () => { org = null; pid = null; touch.mx = touch.mz = 0; knob.style.transform = ''; };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); audio.unlock(); pid = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch { } org = null; setDir(e); });
    pad.addEventListener('pointermove', e => { if (e.pointerId === pid) setDir(e); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, e => { if (e.pointerId === pid) clear(); });
    const btn = (cls, label, key) => {
      const b = el('button', { type: 'button', class: 'nh-tbtn ' + cls, 'aria-label': label }, el('span', { text: label }));
      const on = e => { e.preventDefault(); audio.unlock(); touch[key] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch { } };
      const off = e => { e.preventDefault(); touch[key] = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off); b.addEventListener('contextmenu', e => e.preventDefault());
      return b;
    };
    const turnBtn = (label, d) => { const b = el('button', { type: 'button', class: 'nh-tbtn turn', 'aria-label': d < 0 ? 'Girar câmera para a esquerda' : 'Girar câmera para a direita' }, el('span', { text: label }));
      const on = e => { e.preventDefault(); touch.turn = d; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch { } }, off = e => { e.preventDefault(); touch.turn = 0; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off); return b; };
    return el('div', { class: 'nh-touch' }, pad, el('div', { class: 'nh-tcam' }, turnBtn('⟲', -1), turnBtn('⟳', 1)), el('div', { class: 'nh-tbtns' }, btn('drop', 'Soltar', 'drop'), btn('dash', 'Correr', 'dash'), btn('act', 'Poder', 'act'), btn('jump', 'Pular', 'jump')));
  }

  // ---------- entrada ----------
  const isTyping = e => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '');
  function onKey(e) {
    if (!visible || !G || isTyping(e)) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.type === 'keydown' && scene) {
      if (k === 'Escape') endScene(); else if ([' ', 'Enter', 'j', 'k', 'z'].includes(k)) nextLine();
      e.preventDefault(); return;
    }
    if (e.type === 'keydown') {
      if (k === 'Escape' || k === 'p') { if (!resultBox.hidden || !fitaBox.hidden) { fitaBox.hidden = true; return; } setPause(!paused); e.preventDefault(); return; }
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
      audio.unlock(); keys.add(k);
    } else keys.delete(k);
  }
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  // arrastar o mouse no jogo gira a câmera (no celular há botões ⟲ ⟳)
  let mouseTurn = 0, dragX = null;
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { dragX = e.clientX; try { canvas.setPointerCapture(e.pointerId); } catch { } } });
  canvas.addEventListener('pointermove', e => { if (dragX != null) { mouseTurn -= (e.clientX - dragX) * .008; dragX = e.clientX; } });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, () => { dragX = null; });
  addEventListener('blur', () => keys.clear());
  function readInput(slot, dt = 1 / 60) {
    // slot: 0/1 em dupla local; -1 = único jogador do aparelho (sozinho/online)
    const k = c => keys.has(c);
    let mx = 0, mz = 0, jump = false, act = false, drop = false, dash = false, turn = 0;
    if (k('a') || k('ArrowLeft')) mx -= 1; if (k('d') || k('ArrowRight')) mx += 1; if (k('w') || k('ArrowUp')) mz -= 1; if (k('s') || k('ArrowDown')) mz += 1;
    jump = k(' ') || k('k'); act = k('j') || k('z'); drop = k('l'); dash = k('Shift') || k('x');
    if (k('q')) turn -= 1; if (k('e')) turn += 1;
    if (k('c') && R) R.centerCam();
    const gp = (navigator.getGamepads?.() || []).filter(Boolean)[0];
    if (gp) {
      const ax = gp.axes[0] || 0, az = gp.axes[1] || 0; if (Math.hypot(ax, az) > .2) { mx += ax; mz += az; }
      if (Math.abs(gp.axes[2] || 0) > .25) turn += gp.axes[2];
      const b = n => gp.buttons[n]?.pressed; if (b(14)) mx -= 1; if (b(15)) mx += 1; if (b(12)) mz -= 1; if (b(13)) mz += 1;
      jump ||= b(0); act ||= b(2); dash ||= b(1) || b(7); drop ||= b(3);
      if (b(11) && R) R.centerCam();
      if (b(9) && !prev[2]) setPause(!paused); prev[2] = b(9);
    }
    mx += touch.mx; mz += touch.mz; jump ||= touch.jump; act ||= touch.act; drop ||= touch.drop; dash ||= touch.dash; turn += touch.turn;
    // o direcional segue a câmera: "para cima" é sempre para longe dela
    if (R && turn) R.turnCam(clamp(turn, -1.5, 1.5) * 2.6 * dt);
    if (R && mouseTurn) { R.turnCam(mouseTurn); mouseTurn = 0; }
    const cy = R ? R.camYaw() : 0, c = Math.cos(cy), s = Math.sin(cy);
    [mx, mz] = [mx * c + mz * s, -mx * s + mz * c];
    const p = prev[0];
    const inp = { mx, mz, jump, act, drop, dash, jumpP: jump && !p.jump, actP: act && !p.act, dropP: drop && !p.drop, dashP: dash && !p.dash };
    p.jump = jump; p.act = act; p.drop = drop; p.dash = dash;
    return inp;
  }

  // ---------- partida ----------
  function ensureRenderer() {
    if (!R) { R = createNhacRenderer(canvas); new ResizeObserver(() => R?.resize()).observe(canvas); }
    R.reset(); R.resize();
  }
  function begin(opts) {
    say(''); G = createGame(opts); mine = opts.mine ?? 0; lastEv = 0; lastFx = 0; ended = false; shownFitas = new Set(G.fitas);
    menu.hidden = true; stage.hidden = false; resultBox.hidden = true; fitaBox.hidden = true; pauseBox.hidden = true; paused = false; roomBox.hidden = true;
    stage.classList.toggle('two-local', mode === 'local2');
    ensureRenderer(); R.snapCamera(G, mine);
    audio.unlock(); curLevel = -1; talkQ = []; talkBox.hidden = true;
    if (opts.intro !== false) playScene(G.L === 0 ? 'intro' : String(G.L), () => levelIntro()); else levelIntro();
    last = performance.now(); acc = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function startLocal(two) {
    say(''); leaveRoom(); mode = two ? 'local2' : 'solo';
    const me = player?.()?.name || 'Você';
    begin({ level: startLevel, coop: two, local: two ? [0, 1] : [0], names: two ? ['Jogador 1', 'Jogador 2'] : [me] });
  }
  function restartLevel() {
    setPause(false);
    if (mode === 'guest') return say('Só quem criou a sala pode recomeçar a fase.');
    const L = G.L, keep = G.players.map(p => ({ name: p.name }));
    G = createGame({ level: L, coop: G.coop, local: [...G.local], names: keep.map(k => k.name) });
    G.fitas = save.fitas.slice(); R.reset(); R.snapCamera(G, mine); levelIntro();
  }
  function exitGame() {
    setPause(false); cancelAnimationFrame(raf); raf = 0; audio.stop(); audio.inhale(false); audio.flame(false);
    if (scene) { scene = null; sceneBox.hidden = true; R?.setCine(null); } talkQ = []; clearTimeout(talkT); talkT = 0; talkBox.hidden = true; ctrlCard.hidden = true;
    leaveRoom(); G = null; mode = null; stage.hidden = true; menu.hidden = false; exitFull(); renderMenu();
  }
  function setPause(v) { if (!G) return; paused = v && !ended; pauseBox.hidden = !paused; pauseBox.querySelector('h4').textContent = mode === 'host' || mode === 'guest' ? 'Menu (o jogo continua para a dupla)' : 'Pausado'; }
  let curLevel = -1;
  // ---------- história: cenas entre capítulos e falas durante a fase ----------
  let scene = null, talkQ = [], talkT = 0;
  const duo = () => G?.players.length > 1;
  const pickLines = lines => lines.filter(l => !l[2] || (l[2] === 1 ? duo() : !duo()));
  function typeInto(node, who, text, done) {
    let i = 0; node.textContent = '';
    const iv = setInterval(() => { if (i >= text.length) { clearInterval(iv); done?.(); return; } const ch = text[i++]; node.textContent += ch; if (i % 2) audio.babble(who, ch); }, 30);
    return { finish() { clearInterval(iv); node.textContent = text; done?.(); } };
  }
  function playScene(key, after) {
    const lines = pickLines(SCENES[key] || []); if (!lines.length) return after?.();
    const lvForCam = key === 'intro' ? LEVELS[0] : key === 'end' ? LEVELS[LEVELS.length - 1] : LEVELS[key];
    const cam = key === 'end' ? { from: [80, 3, 6], to: [86, 4, -2], look: [88, 4, -8], dur: 16000 } : { ...(lvForCam?.cine || {}), dur: 4000 + lines.length * 3200 };
    scene = { lines, n: -1, after, typing: null }; sceneBox.hidden = false; R.setCine(cam.from ? cam : null);
    audio.music(key === 'end' ? 0 : key === 'intro' ? 0 : Number(key));
    nextLine();
  }
  function nextLine() {
    if (!scene) return;
    if (scene.typing) { const t = scene.typing; scene.typing = null; t.finish(); return; }
    scene.n++; const l = scene.lines[scene.n]; if (!l) return endScene();
    const W = WHO[l[0]] || WHO.N, txt = el('p', { class: 'nh-scene-text' });
    sceneBox.replaceChildren(el('div', { class: 'nh-scene-box' + (l[0] === 'N' ? ' narr' : '') },
      W.n ? el('b', { class: 'nh-scene-who', style: `color:${W.c}`, text: W.n }) : null, txt,
      el('small', { class: 'nh-scene-hint', text: matchMedia('(pointer: coarse)').matches ? 'toque para continuar' : 'Espaço para continuar · Esc pula' })),
      el('button', { class: 'nh-scene-skip', type: 'button', text: 'Pular ⏭', onclick: e => { e.stopPropagation(); endScene(); } }));
    scene.typing = typeInto(txt, l[0], l[1], () => { if (scene) scene.typing = null; });
  }
  function endScene() {
    if (!scene) return; const after = scene.after; scene.typing?.finish(); scene = null; sceneBox.hidden = true; R.setCine(null); R.snapCamera(G, mine); after?.();
  }
  sceneBox.addEventListener('pointerdown', e => { e.preventDefault(); audio.unlock(); nextLine(); });
  function talk(lines) { talkQ.push(...pickLines(lines)); if (!talkT) nextTalk(); }
  function nextTalk() {
    clearTimeout(talkT); talkT = 0;
    const l = talkQ.shift(); if (!l) { talkBox.hidden = true; return; }
    const W = WHO[l[0]] || WHO.N, txt = el('span');
    const who = l[0] === 'A' && G && G.players.length === 1 ? 'A' : l[0];
    talkBox.replaceChildren(el('b', { style: `color:${W.c}`, text: W.n || '…' }), txt); talkBox.hidden = false;
    typeInto(txt, who, l[1]); talkT = setTimeout(nextTalk, 1600 + l[1].length * 48);
  }
  function showControls() {
    const touchUI = matchMedia('(pointer: coarse)').matches;
    ctrlCard.replaceChildren(el('b', { text: 'Controles' }), ...(touchUI
      ? ['Analógico: andar', 'Pular (no ar, de novo: flutuar)', 'Poder: segure para sugar · aperte para cuspir', 'Soltar: larga o poder']
      : ['WASD / setas: andar', 'Espaço: pular (no ar: flutuar)', 'J: sugar · cuspir · usar poder', 'Q: soltar o poder']).map(t => el('span', { text: t })));
    ctrlCard.hidden = false; clearTimeout(showControls.t); showControls.t = setTimeout(() => { ctrlCard.hidden = true; }, 12000);
  }
  function levelIntro() {
    curLevel = G.L; const lv = LEVELS[G.L]; audio.ambience(lv.set);
    if (G.L === 0) showControls(); else ctrlCard.hidden = true;
    banner.replaceChildren(el('small', { text: lv.sub }), el('strong', { text: lv.name }));
    banner.classList.remove('show'); void banner.offsetWidth; banner.classList.add('show');
    audio.music(Math.min(G.L, 6));
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!visible || !G) { last = now; return; }
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    const inputs = [readInput(-1, dt)];
    if ((paused || scene) && mode !== 'host' && mode !== 'guest') { R.draw(G, scene ? dt : 0, now, mine, mode === 'guest'); return; }
    if (scene) inputs.forEach(i => Object.assign(i, { mx: 0, mz: 0, jump: false, act: false, drop: false, dash: false, jumpP: false, actP: false, dropP: false, dashP: false }));
    if (paused) inputs.forEach(i => Object.assign(i, { mx: 0, mz: 0, jump: false, act: false, drop: false, dash: false, jumpP: false, actP: false, dropP: false, dashP: false }));
    acc += dt; let first = true;
    while (acc >= STEP) {
      acc -= STEP;
      const pIn = (i) => first ? i : { ...i, jumpP: false, actP: false, dropP: false, dashP: false };
      if (mode === 'guest') {
        G.t += STEP; stepKin(G, STEP); stepPlayer(G, G.players[mine], pIn(inputs[0]), STEP);
      } else {
        stepPlayer(G, G.players[mine], pIn(inputs[0]), STEP);
        stepWorld(G, STEP);
      }
      first = false;
    }
    if (mode !== 'guest') consumeEvents(G.ev);
    if (mode === 'host' && now - sendAt > 95) { sendAt = now; sendWorld(); }
    if (mode === 'guest' && now - sendAt > 66) { sendAt = now; sendGuest(); }
    const me = G.players[mine];
    audio.inhale(!!me?.inh && visible); audio.flame(!!(me?.use && me.pw === 'fogo') && visible);
    if (G.L !== curLevel && !scene) { curLevel = G.L; talkQ = []; R.snapCamera(G, mine); playScene(String(G.L), () => levelIntro()); }
    if (!ctrlCard.hidden && G.L === 0 && (me?.x || 0) > 14) ctrlCard.hidden = true;
    R.draw(G, dt, now, mine, mode === 'guest');
    updateHud(now);
  }
  function consumeEvents(list) {
    for (const e of list) {
      if (e.s <= lastFx) continue; lastFx = e.s;
      if (e.k === 'fx') { R?.fx(e, G); audio.sfx(e.fx); if (e.fx === 'boss') audio.music(7); if (e.fx === 'clear') bumpProgress(G.L + 1); if (e.fx === 'win') audio.stop(); }
      else if (e.k === 'msg') showToast(e.text);
      else if (e.k === 'story') { const o = G.obj.find(q => q.id === e.id); if (o?.lines) talk(o.lines); }
      else if (e.k === 'fita') { audio.sfx('fita'); collectFita(e.n); }
      else if (e.k === 'power' && e.to === mine) { save = loadSave(); const seen = save.seenPw || []; if (!seen.includes(e.v)) { showToast(`${POWERS[e.v].n}! ${POWERS[e.v].tip}`, 4800); save.seenPw = [...seen, e.v]; storeSave(save); } else showToast(POWERS[e.v].n + '!', 1200); }
    }
  }
  let toastT = 0;
  function showToast(text, ms = 2600) { toast.textContent = text; toast.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), ms); }
  function bumpProgress(n) { save = loadSave(); if (n > save.unlocked && n <= LEVELS.length) { save.unlocked = n; storeSave(save); } }
  function collectFita(n) {
    save = loadSave(); if (!save.fitas.includes(n)) { save.fitas.push(n); storeSave(save); }
    if (shownFitas.has(n)) return; shownFitas.add(n);
    fitaBox.replaceChildren(el('div', { class: 'nh-vhs' }, el('span', { class: 'nh-rec', text: '● REC' }), el('span', { class: 'nh-ts', text: `03:1${n}  AM   ${['12/09/1998', '13/09/1998', '13/09/1998', '14/09/1998', '14/09/1998', '15/09/1998'][n] || ''}` }), el('p', { text: FITAS[n] }), el('small', { text: `Fita ${n + 1} de ${FITAS.length} encontrada` }), el('button', { class: 'btn', type: 'button', text: 'Fechar', onclick: () => { fitaBox.hidden = true; } })));
    fitaBox.hidden = false; setTimeout(() => { fitaBox.hidden = true; }, 9000);
  }
  let hudKey = '';
  function updateHud(now) {
    const parts = G.players.map((p, i) => {
      const hearts = Array.from({ length: p.max }, (_, n) => n < p.hp ? '♥' : '♡').join('');
      return `${i}|${p.name}|${hearts}|${p.pw || ''}|${p.mouth ? 1 : 0}|${p.bubble > 0 ? 1 : 0}|${p.present !== false ? 1 : 0}`;
    });
    const key = parts.join('#') + `#${G.gems}#${G.fitas.length}`;
    if (key !== hudKey) {
      hudKey = key;
      hud.replaceChildren(...G.players.map((p, i) => el('div', { class: `nh-card p${i}` + (i === mine && G.players.length > 1 ? ' me' : '') + (p.present === false ? ' gone' : '') },
        el('b', { text: p.name }),
        el('span', { class: 'nh-hearts', text: p.present === false ? 'saiu' : p.bubble > 0 ? '🫧 voltando…' : Array.from({ length: p.max }, (_, n) => n < p.hp ? '♥' : '♡').join('') }),
        el('span', { class: 'nh-pw', style: p.pw ? `--c:${POWERS[p.pw].c}` : null, text: p.pw ? POWERS[p.pw].n : p.mouth ? '😋 boca cheia' : 'sem poder' }))),
        el('div', { class: 'nh-gems' }, el('span', { text: `★ ${G.gems}` }), G.fitas.length ? el('span', { text: `📼 ${G.fitas.length}` }) : null));
    }
    const b = G.boss; bossBar.hidden = !(b && b.active && G.phase !== 'win');
    if (!bossBar.hidden) bossBar.lastChild.style.setProperty('--hp', Math.max(0, b.hp / b.max));
    waitBox.hidden = !G.waiting; if (G.waiting) waitBox.textContent = 'Esperando a dupla chegar no portal…';
    if (G.phase === 'win' && !ended) { ended = true; setTimeout(() => playScene('end', showResult), 1400); }
  }
  function showResult() {
    audio.sfx('win'); audio.music(0);
    save = loadSave(); save.best = Math.max(save.best || 0, G.gems); storeSave(save);
    resultBox.replaceChildren(el('div', { class: 'nh-result-card' },
      el('p', { class: 'nh-kicker', text: 'Fim' }), el('h4', { text: 'A Lua cantou de novo' }),
      el('p', { text: G.players.length > 1 ? 'Vocês devolveram os sonhos do reino juntos.' : 'Você devolveu os sonhos do reino.' }),
      el('div', { class: 'nh-stats' }, el('span', { text: `★ ${G.gems} estrelas` }), el('span', { text: `📼 ${save.fitas.length}/${FITAS.length} fitas` })),
      save.fitas.length < FITAS.length ? el('p', { class: 'nh-hint', text: 'Ainda tem fitas escondidas pelo reino… a princesa gravou tudo.' }) : el('p', { class: 'nh-hint', text: 'Você achou todas as fitas da princesa!' }),
      el('div', { class: 'nh-actions' },
        mode === 'guest' ? null : el('button', { class: 'btn primary', type: 'button', text: 'Jogar de novo', onclick: () => { resultBox.hidden = true; ended = false; G = createGame({ level: 0, coop: G.coop, local: [...G.local], names: G.players.map(p => p.name) }); R.reset(); R.snapCamera(G, mine); curLevel = 0; levelIntro(); } }),
        el('button', { class: 'btn', type: 'button', text: 'Menu', onclick: () => exitGame() }))));
    resultBox.hidden = false;
  }

  // ---------- tela cheia ----------
  function toggleFull() {
    audio.unlock();
    if (stage.classList.contains('nh-full')) return exitFull();
    stage.classList.add('nh-full'); document.documentElement.classList.add('nh-full-lock');
    stage.requestFullscreen?.().catch(() => { });
    try { screen.orientation?.lock?.('landscape').catch(() => { }); } catch { }
    setTimeout(() => R?.resize(), 60);
  }
  function exitFull() {
    stage.classList.remove('nh-full'); document.documentElement.classList.remove('nh-full-lock');
    if (document.fullscreenElement === stage) document.exitFullscreen?.().catch(() => { });
    setTimeout(() => R?.resize(), 60);
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && stage.classList.contains('nh-full')) exitFull(); });

  // ---------- online ----------
  async function firebase() { fb ||= await import(FB_DB); return fb; }
  function netError(e) {
    const m = `${e?.code || ''} ${e?.message || e || ''}`;
    if (/permission/i.test(m)) return 'O servidor recusou. Recarregue o site e tente de novo.';
    return e?.message || String(e || 'Erro de conexão.');
  }
  const makeCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => CODE_CHARS[b % CODE_CHARS.length]).join('');
  async function inviteFriend(uid) {
    if (!invite) throw new Error('Convites só funcionam dentro do site.');
    if (!net) await createRoom();
    if (!net?.isHost) throw new Error('Só quem criou a sala pode convidar.');
    await invite(uid, net.code);
    roomSent.set(uid, 'ok');
    say('Convite enviado! Assim que sua dupla aceitar, a aventura começa.');
    renderRoom();
  }
  async function createRoom() {
    const me = player?.(); if (!me) throw new Error('Entre na sua conta para jogar online.');
    if (!db) throw new Error('O modo online só funciona dentro do site.');
    if (net?.isHost) return;
    leaveRoom();
    const { ref, get, set, onDisconnect } = await firebase();
    for (let k = 0; k < 5; k++) {
      const code = makeCode(), r = ref(db, `raceRooms/${code}`);
      if ((await get(r)).exists()) continue;
      await set(r, { code, host: me.id, hostName: me.name.slice(0, 40), status: 'lobby', kind: 'coop', game: 'nhac', level: startLevel, createdAt: Date.now(), players: { [me.id]: { name: me.name.slice(0, 40), model: 'nhac', joinedAt: Date.now() } } });
      onDisconnect(r).remove().catch(() => { });
      attach(code, me, true);
      return;
    }
    throw new Error('Não consegui criar a sala. Tente de novo.');
  }
  async function joinRoom(raw) {
    const me = player?.(); if (!me) throw new Error('Entre na sua conta para jogar online.');
    if (!db) throw new Error('O modo online só funciona dentro do site.');
    const code = String(raw || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(code)) throw new Error('O código tem 5 letras e números.');
    const { ref, get, set, onDisconnect } = await firebase();
    const sn = await get(ref(db, `raceRooms/${code}`));
    if (!sn.exists()) throw new Error('Sala não encontrada — talvez quem convidou já tenha saído.');
    const room = sn.val();
    if (room.kind !== 'coop' || room.game !== 'nhac') throw new Error('Esse código não é de uma sala do Nhac!.');
    if (room.host === me.id) throw new Error('Essa sala é sua.');
    if (Object.keys(room.players || {}).some(u => u !== room.host && u !== me.id)) throw new Error('Essa sala já está cheia.');
    leaveRoom();
    await set(ref(db, `raceRooms/${code}/players/${me.id}`), { name: me.name.slice(0, 40), model: 'nhac', joinedAt: Date.now() });
    onDisconnect(ref(db, `raceRooms/${code}/state/${me.id}`)).remove().catch(() => { });
    onDisconnect(ref(db, `raceRooms/${code}/players/${me.id}`)).remove().catch(() => { });
    attach(code, me, false);
    say('Entrou na sala! Esperando a partida começar…');
  }
  function attach(code, me, isHost) {
    const { ref, onValue } = fb;
    net = { code, me, isHost, guest: '', unsubs: [], started: false, lastGuestT: 0 };
    const session = net;
    const listen = (path, fn) => session.unsubs.push(onValue(ref(db, `raceRooms/${code}${path}`), sn => { if (net === session) fn(sn.val()); }, err => { if (net === session) { say(netError(err)); exitGame(); } }));
    if (isHost) {
      listen('/players', players => {
        const guest = Object.keys(players || {}).find(u => u !== me.id) || '';
        const had = session.guest; session.guest = guest;
        if (guest && guest !== had) {
          const name = players[guest]?.name || 'Dupla';
          session.guestName = name; audio.unlock();
          if (!session.started || !G) { session.started = true; mode = 'host'; begin({ level: startLevel, coop: true, local: [0], names: [me.name, name], mine: 0 }); G.fitas = save.fitas.slice(); }
          else { G.players[1].present = true; G.players[1].name = name; showToast(`${name} voltou!`); }
          session.unsubGuest?.(); session.unsubGuest = onValue(ref(db, `raceRooms/${code}/state/${guest}`), sn => {
            const v = sn.val(); if (net !== session || !G || !v?.p) return;
            if (v.t === session.lastGuestT) return; session.lastGuestT = v.t;
            try { applyGuest(G, 1, JSON.parse(v.p)); } catch { }
          });
          session.unsubs.push(() => session.unsubGuest?.());
        } else if (!guest && had && G) {
          G.players[1].present = false; showToast('Sua dupla saiu. Dá para continuar sozinho ou convidar de novo.', 4000);
          session.unsubGuest?.();
        }
        renderRoom();
      });
    } else {
      mode = 'guest';
      listen('/host', h => { if (!h) { say('Quem criou a sala saiu.'); exitGame(); } });
      listen('/w', w => {
        if (!w) return; let s; try { s = JSON.parse(w); } catch { return; }
        if (!G) { begin({ level: s.L, coop: true, local: [1], names: s.N || ['Anfitrião', me.name], mine: 1 }); lastEv = 0; }
        if (s.L !== G.L) { lastEv = 0; }
        applySnapshot(G, s, 1);
        const meP = G.players[1];
        for (const e of s.ev || []) {
          if (e.s <= lastEv) continue; lastEv = e.s;
          if (e.to === 1 && ['hurt', 'power', 'mouth', 'heal'].includes(e.k)) applyEvent(G, meP, e);
        }
        consumeEvents(s.ev || []);
      });
    }
    renderRoom();
  }
  function renderRoom() {
    if (!net?.isHost || (G && net.guest)) { roomBox.hidden = true; if (!G || !net) return; }
    if (!net) return;
    if (!G) {
      // ainda no menu: mostra que a sala existe
      say(net.guest ? '' : 'Sala criada. Quando sua dupla aceitar o convite, o jogo começa sozinho.');
      return;
    }
    roomBox.hidden = !!net.guest;
  }
  async function sendWorld() {
    if (!net?.isHost || !fb || !G || net.writing) return; net.writing = true;
    try { await fb.update(fb.ref(db, `raceRooms/${net.code}`), { w: JSON.stringify(pack(G)) }); } catch (e) { console.warn(e); } finally { if (net) net.writing = false; }
  }
  async function sendGuest() {
    if (!net || net.isHost || !fb || !G || net.writing) return; net.writing = true;
    const p = G.players[mine];
    try { await fb.set(fb.ref(db, `raceRooms/${net.code}/state/${net.me.id}`), { z: p.actSeq, x: G.L, t: Date.now(), p: JSON.stringify(guestPacket(p)) }); } catch (e) { console.warn(e); } finally { if (net) net.writing = false; }
  }
  function leaveRoom() {
    const session = net; if (!session) return; net = null;
    for (const u of session.unsubs) try { u(); } catch { }
    if (!fb) return; const { ref, remove, onDisconnect } = fb;
    if (session.isHost) { remove(ref(db, `raceRooms/${session.code}`)).catch(() => { }); onDisconnect(ref(db, `raceRooms/${session.code}`)).cancel().catch(() => { }); }
    else { remove(ref(db, `raceRooms/${session.code}/state/${session.me.id}`)).catch(() => { }); remove(ref(db, `raceRooms/${session.code}/players/${session.me.id}`)).catch(() => { }); }
  }

  renderMenu();
  return {
    show(v) {
      visible = v;
      if (!v) { audio.inhale(false); audio.flame(false); audio.hush(true); if (mode === 'solo' || mode === 'local2') setPause(true); }
      else { audio.hush(false); renderMenu(); if (G) { R?.resize(); last = performance.now(); } }
    },
    async invite(uid) { if (G && mode !== 'host') exitGame(); await inviteFriend(uid); },
    async join(code) { if (G) exitGame(); try { await joinRoom(code); } catch (e) { say(netError(e)); throw e; } },
    authChanged() { renderMenu(); },
    get state() { return { mode, G, net }; },
    stopSound() { audio.inhale(false); audio.flame(false); audio.hush(true); },
    _test: { scene: () => scene, next: () => nextLine(), skip: () => endScene(), begin: (o) => { mode = o.mode || 'solo'; begin(o); }, get G() { return G; }, keys, touch, cover(w, h) { R.renderer.setSize(w, h, false); R.draw(G, 1 / 60, performance.now(), mine); const url = canvas.toDataURL('image/webp', .8); R.resize(); return url; }, advance(sec) { let t = performance.now(); last = t; for (let n = 0; n < Math.round(sec * 30); n++) { t += 1000 / 30; frame(t); cancelAnimationFrame(raf); } raf = requestAnimationFrame(frame); last = performance.now(); } },
  };
}
