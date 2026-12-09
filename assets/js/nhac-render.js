// Lumi & Nox (nhac) — desenho 3D (Three.js) com cara de jogo antigo: baixa resolução, névoa roxa, céu com lua de rosto.
import * as T from '../vendor/three/three.module.js';
import { solids, ENEMY, POWERS } from './nhac-engine.js?v=20261211-01';

const SKIES = [
  { top: '#140f38', mid: '#5b2a66', low: '#e8744a', fog: '#5a3466', fogN: 18, fogF: 72, sun: 'fome', light: '#ffc89a', amb: '#8a6aa8' },
  { top: '#060b26', mid: '#16245c', low: '#3a5aa8', fog: '#1c2a5c', fogN: 16, fogF: 62, sun: 'luas', light: '#9fc4ff', amb: '#4d5c9a' },
  { top: '#07020f', mid: '#2a0c3a', low: '#7a2a5a', fog: '#2c1238', fogN: 14, fogF: 58, sun: 'fomeG', light: '#e8c2ff', amb: '#5a3a78' },
  { top: '#06101e', mid: '#163852', low: '#6aa8c8', fog: '#24445e', fogN: 16, fogF: 66, sun: 'choro', light: '#cfeaff', amb: '#5a7a9a' },
];
const PCOL = [{ body: '#b58cff', dark: '#5a3a9a', foot: '#ff5a8a', eye: '#ffe14a' }, { body: '#6fe0c8', dark: '#2a7a6a', foot: '#ffb03a', eye: '#fff2b0' }];

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
function noise(g, w, h, cols, n = 900, s = 2) { for (let k = 0; k < n; k++) { g.fillStyle = cols[k % cols.length]; g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, s, s); } }
function bricks(g, w, h, base, line, dots) {
  g.fillStyle = base; g.fillRect(0, 0, w, h); noise(g, w, h, dots, 500);
  g.fillStyle = line; for (let y = 0; y < h; y += 16) { g.fillRect(0, y, w, 2); for (let x = (y / 16) % 2 ? 0 : 16; x < w; x += 32) g.fillRect(x, y, 2, 16); }
}
const TEX = {};
function textures() {
  if (TEX.ok) return TEX;
  TEX.grama = canvasTex(32, 32, (g, w, h) => { g.fillStyle = '#2d5a55'; g.fillRect(0, 0, w, h); noise(g, w, h, ['#3d7a66', '#23463f', '#4e8f6a', '#5a3f7a'], 160, 2); });
  TEX.gramaLado = canvasTex(32, 32, (g, w, h) => { g.fillStyle = '#3a2836'; g.fillRect(0, 0, w, h); noise(g, w, h, ['#4a3344', '#2a1d28', '#55405a'], 120, 2); });
  TEX.pedra = canvasTex(64, 64, (g, w, h) => bricks(g, w, h, '#5e5874', '#38334a', ['#6c6684', '#4f4a66']));
  TEX.muro = canvasTex(64, 64, (g, w, h) => bricks(g, w, h, '#3a3450', '#221e33', ['#463f60', '#2e2944']));
  TEX.terra = canvasTex(32, 32, (g, w, h) => { g.fillStyle = '#3b2c33'; g.fillRect(0, 0, w, h); noise(g, w, h, ['#4a3640', '#2a1f26'], 140, 2); });
  TEX.madeira = canvasTex(32, 32, (g, w, h) => { g.fillStyle = '#7a4b2e'; g.fillRect(0, 0, w, h); g.fillStyle = '#4e2e1a'; for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 1); noise(g, w, h, ['#8a5a38', '#5e3820'], 80, 1); });
  TEX.piso = canvasTex(32, 32, (g, w, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? '#2a2140' : '#5a4a82'; g.fillRect(x * 16, y * 16, 16, 16); } noise(g, w, h, ['#00000022', '#ffffff10'], 60, 1); });
  TEX.rachado = canvasTex(64, 64, (g, w, h) => { bricks(g, w, h, '#6a6078', '#3a3348', ['#7a7088']); g.strokeStyle = '#120d18'; g.lineWidth = 3; g.beginPath(); g.moveTo(8, 6); g.lineTo(26, 30); g.lineTo(18, 44); g.lineTo(40, 60); g.moveTo(26, 30); g.lineTo(54, 22); g.stroke(); });
  TEX.gelo = canvasTex(32, 32, (g, w, h) => { g.fillStyle = '#9fd8ff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8f8ff'; g.fillRect(4, 4, 10, 2); g.fillRect(18, 20, 8, 2); });
  TEX.neve = canvasTex(32, 32, (g, w, h) => { g.fillStyle = '#d8e6f2'; g.fillRect(0, 0, w, h); noise(g, w, h, ['#eef6ff', '#b8cadc', '#c8d8ea'], 140, 2); });
  TEX.neveLado = canvasTex(32, 32, (g, w, h) => { g.fillStyle = '#3a4458'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8e6f2'; g.fillRect(0, 0, w, 6); noise(g, w, h, ['#4a5670', '#2c3446'], 120, 2); });
  TEX.teia = canvasTex(64, 64, (g, w, h) => { g.strokeStyle = '#f2ecff'; g.lineWidth = 1.5; for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + Math.cos(a) * 46, 32 + Math.sin(a) * 46); g.stroke(); } for (let r = 6; r < 46; r += 7) { g.beginPath(); for (let k = 0; k <= 9; k++) { const a = k / 9 * Math.PI * 2; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.stroke(); } });
  TEX.agua = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#16365a'; g.fillRect(0, 0, w, h); noise(g, w, h, ['#2a5a8a', '#0e2440', '#5a9ac8'], 220, 3); });
  TEX.ok = true; return TEX;
}
function faceTex(kind) {
  return canvasTex(256, 256, (g) => {
    if (kind === 'sol') {
      const rg = g.createRadialGradient(128, 128, 30, 128, 128, 128); rg.addColorStop(0, '#fff2a0'); rg.addColorStop(.55, '#ff9a3a'); rg.addColorStop(1, '#ff5a2a00'); g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#7a2a10'; g.beginPath(); g.ellipse(96, 112, 14, 9, -.2, 0, 7); g.ellipse(160, 108, 14, 9, .2, 0, 7); g.fill();
      g.strokeStyle = '#7a2a10'; g.lineWidth = 7; g.beginPath(); g.arc(128, 140, 40, .25, Math.PI - .25); g.stroke();
    } else {
      if (kind === 'fome' || kind === 'fomeG' || kind === 'choro') {
        const rg2 = g.createRadialGradient(118, 112, 20, 128, 128, 118); rg2.addColorStop(0, '#fffbe0'); rg2.addColorStop(.8, '#e6d394'); rg2.addColorStop(.98, '#c0a468'); rg2.addColorStop(1, '#c0a46800');
        g.fillStyle = rg2; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); noise(g, 256, 256, ['#cbb47a55', '#a8925866'], 220, 5);
        g.fillStyle = '#2a1a10';
        if (kind === 'choro') {
          g.lineWidth = 7; g.strokeStyle = '#2a1a10'; g.beginPath(); g.arc(92, 104, 18, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.beginPath(); g.arc(164, 104, 18, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
          g.fillStyle = '#7ad1ff'; for (const [x, y] of [[86, 130], [80, 160], [170, 128], [176, 170]]) { g.beginPath(); g.ellipse(x, y, 7, 11, 0, 0, 7); g.fill(); }
          g.lineWidth = 6; g.beginPath(); g.arc(128, 190, 26, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
        } else {
          g.beginPath(); g.ellipse(90, 96, 15, 20, -.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(166, 104, 12, 15, .2, 0, 7); g.fill();
          g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(92, 92, 5, 0, 7); g.arc(167, 101, 4, 0, 7); g.fill();
          g.fillStyle = '#1a0a08'; g.beginPath(); g.ellipse(128, 168, 46, kind === 'fomeG' ? 40 : 30, 0, 0, 7); g.fill();
          g.fillStyle = '#f4ecd0'; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(90 + k * 12, 140); g.lineTo(96 + k * 12, 156); g.lineTo(102 + k * 12, 140); g.fill(); g.beginPath(); g.moveTo(92 + k * 12, 196); g.lineTo(98 + k * 12, 182); g.lineTo(104 + k * 12, 196); g.fill(); }
        }
        return;
      }
      const rg = g.createRadialGradient(118, 112, 20, 128, 128, 118); rg.addColorStop(0, '#fffbe0'); rg.addColorStop(.8, '#e9d89a'); rg.addColorStop(.98, '#c9b070'); rg.addColorStop(1, '#c9b07000');
      g.fillStyle = rg; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill();
      noise(g, 256, 256, ['#cbb47a55', '#a8925866'], 220, 5);
      g.fillStyle = '#2a1a10'; g.beginPath(); g.ellipse(92, 100, 16, 22, -.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(166, 112, 11, 14, .2, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(96, 94, 5, 0, 7); g.arc(168, 108, 3, 0, 7); g.fill();
      g.strokeStyle = '#2a1a10'; g.lineWidth = 8; g.beginPath(); g.moveTo(70, 160); g.quadraticCurveTo(120, 205, 190, 150); g.stroke();
      g.fillStyle = '#2a1a10'; for (let k = 0; k < 5; k++) g.fillRect(86 + k * 18, 168 + Math.sin(k) * 6, 6, 12);
    }
  }, false);
}
function eyeTex(col) {
  return canvasTex(64, 64, (g) => { g.fillStyle = '#0d0716'; g.beginPath(); g.ellipse(32, 32, 14, 26, 0, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.ellipse(32, 24, 9, 13, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(28, 12, 5, 7); }, false);
}
function labelTex(text, col = '#ffe7a0') {
  return canvasTex(256, 64, (g) => { g.fillStyle = '#1a1024cc'; g.fillRect(0, 0, 256, 64); g.fillStyle = col; g.font = 'bold 30px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 34); }, false);
}

// caixa com textura repetindo pelo tamanho (1 ladrilho = 2 unidades)
function boxMesh(b, mats) {
  const w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0;
  const geo = new T.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const n = f * 4 + v; uv.setXY(n, uv.getX(n) * dims[f][0] / 2, uv.getY(n) * dims[f][1] / 2); }
  const m = new T.Mesh(geo, mats); m.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
  return m;
}

export function createNhacRenderer(canvas) {
  const mobile = matchMedia('(pointer: coarse)').matches;
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.setPixelRatio(1);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(50, 16 / 9, .1, 400);
  const hemi = new T.HemisphereLight('#a080d0', '#201028', 1.4); scene.add(hemi);
  const sun = new T.DirectionalLight('#ffd0a0', 1.6); sun.position.set(-20, 30, 18); scene.add(sun, sun.target);
  const tx = textures();
  const lam = (opts) => new T.MeshLambertMaterial({ flatShading: true, ...opts });
  const MATS = {
    grama: [lam({ map: tx.gramaLado }), lam({ map: tx.gramaLado }), lam({ map: tx.grama }), lam({ map: tx.terra }), lam({ map: tx.gramaLado }), lam({ map: tx.gramaLado })],
    pedra: lam({ map: tx.pedra }), muro: lam({ map: tx.muro }), terra: lam({ map: tx.terra }), madeira: lam({ map: tx.madeira }), piso: [lam({ map: tx.muro }), lam({ map: tx.muro }), lam({ map: tx.piso }), lam({ map: tx.muro }), lam({ map: tx.muro }), lam({ map: tx.muro })],
    rachado: lam({ map: tx.rachado }), gelo: new T.MeshLambertMaterial({ map: tx.gelo, transparent: true, opacity: .72, emissive: '#3a7aa8', emissiveIntensity: .4 }),
    portao: lam({ color: '#2a2433' }),
    neve: [lam({ map: tx.neveLado }), lam({ map: tx.neveLado }), lam({ map: tx.neve }), lam({ map: tx.terra }), lam({ map: tx.neveLado }), lam({ map: tx.neveLado })],
  };
  const basic = (color, extra = {}) => new T.MeshBasicMaterial({ color, ...extra });
  const level = new T.Group(); scene.add(level);
  const dyn = new T.Group(); scene.add(dyn);
  let built = -1, objMeshes = new Map(), skyGroup = null, skyIdx = -1, lights = [];
  const actors = new Map();  // id -> { group, parts, pos }
  const particles = [];
  const shake = { t: 0, a: 0 };

  // ---------- céu ----------
  function buildSky(i) {
    if (skyGroup) scene.remove(skyGroup);
    const S = SKIES[i]; skyIdx = i; skyGroup = new T.Group(); scene.add(skyGroup);
    const skyTex = canvasTex(4, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, S.top); gr.addColorStop(.55, S.mid); gr.addColorStop(.78, S.low); gr.addColorStop(1, S.fog); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); }, false);
    skyTex.magFilter = T.LinearFilter;
    const dome = new T.Mesh(new T.SphereGeometry(300, 24, 16), new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, fog: false, depthWrite: false }));
    skyGroup.add(dome);
    // estrelas
    const n = 900, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * 1.3 + .08, r = 280;
      pos.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], k * 3);
      const c = new T.Color().setHSL(.12 + Math.random() * .7, .7, .75 + Math.random() * .25); col.set([c.r, c.g, c.b], k * 3);
    }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pos, 3)); sg.setAttribute('color', new T.BufferAttribute(col, 3));
    skyGroup.add(new T.Points(sg, new T.PointsMaterial({ size: i === 0 ? 1.4 : 2.2, vertexColors: true, fog: false, sizeAttenuation: false, transparent: true, opacity: i === 0 ? .5 : 1 })));
    // sol / lua com rosto
    const addFace = (kind, x, y, z, s) => { const sp = new T.Sprite(new T.SpriteMaterial({ map: faceTex(kind), fog: false, transparent: true, depthWrite: false })); sp.position.set(x, y, z); sp.scale.set(s, s, 1); skyGroup.add(sp); return sp; };
    if (S.sun === 'fome') { addFace('fome', 50, 55, -210, 80); }
    else if (S.sun === 'fomeG') { addFace('fomeG', 30, 70, -200, 130); }
    else if (S.sun === 'choro') { addFace('choro', -20, 60, -210, 90); }
    else if (S.sun === 'sol') addFace('sol', -40, 40, -200, 70);
    else if (S.sun === 'luas') { addFace('lua', 60, 90, -220, 70); addFace('lua', -90, 60, -240, 30); addFace('lua', 140, 50, -230, 18); }
    else addFace('lua', 30, 70, -200, 120);
    // silhuetas: montanhas e castelo no horizonte
    const sil = new T.MeshBasicMaterial({ color: new T.Color(S.fog).multiplyScalar(.3), fog: false });
    for (let k = 0; k < 22; k++) { const h = 20 + Math.random() * 40, m = new T.Mesh(new T.ConeGeometry(18 + Math.random() * 20, h, 5), sil); const a = -Math.PI * .1 - k / 22 * Math.PI * .8; m.position.set(Math.cos(a) * 170 + 60, h / 2 - 12, Math.sin(a) * 170); skyGroup.add(m); }
    const castle = new T.Group(), cm = new T.MeshBasicMaterial({ color: new T.Color(S.fog).multiplyScalar(.32), fog: false });
    [[0, 30, 7], [-12, 22, 5], [12, 24, 5], [-22, 16, 4], [22, 18, 4], [5, 40, 3]].forEach(([x, h, w]) => { const t = new T.Mesh(new T.CylinderGeometry(w, w, h, 6), cm); t.position.set(x, h / 2, 0); castle.add(t); const roof = new T.Mesh(new T.ConeGeometry(w * 1.3, w * 2.2, 6), cm); roof.position.set(x, h + w * 1.1, 0); castle.add(roof); });
    const wall = new T.Mesh(new T.BoxGeometry(48, 12, 4), cm); wall.position.y = 6; castle.add(wall);
    castle.position.set(i === 2 ? 70 : 130, -6, -150); castle.scale.setScalar(1.2); skyGroup.add(castle);
    scene.fog = new T.Fog(S.fog, S.fogN, S.fogF);
    renderer.setClearColor(S.fog);
    hemi.color.set(S.amb); sun.color.set(S.light);
  }

  // ---------- cenário ----------
  function decorMesh(d) {
    let [k, x, z, y, s = 1, rot = 0] = d; const g = new T.Group();
    if (k === 'casa') {
      const body = new T.Mesh(new T.BoxGeometry(4, 3, 3.4), lam({ color: '#6a5a7a' })); body.position.y = 1.5; g.add(body);
      const roof = new T.Mesh(new T.ConeGeometry(3.3, 2.6, 4), lam({ color: '#3a2040' })); roof.position.y = 4.3; roof.rotation.y = Math.PI / 4; g.add(roof);
      const win = basic('#ffcf6a'); for (const wx of [-1, 1]) { const w = new T.Mesh(new T.PlaneGeometry(.7, .8), win); w.position.set(wx, 1.8, 1.71); g.add(w); }
      const door = new T.Mesh(new T.PlaneGeometry(.9, 1.5), basic('#241626')); door.position.set(0, .75, 1.72); g.add(door);
      const chim = new T.Mesh(new T.BoxGeometry(.6, 1.6, .6), lam({ color: '#4a3a50' })); chim.position.set(1.1, 4.6, 0); g.add(chim);
    } else if (k === 'arvore') {
      const trunk = new T.Mesh(new T.CylinderGeometry(.22, .42, 3.4, 5), lam({ color: '#3a2630' })); trunk.position.y = 1.7; trunk.rotation.z = .12; g.add(trunk);
      const cols = ['#5a3a8a', '#3a6a7a', '#7a3a6a'];
      for (let n = 0; n < 4; n++) { const l = new T.Mesh(new T.IcosahedronGeometry(1.1 + Math.random() * .5, 0), lam({ color: cols[n % 3] })); l.position.set((Math.random() - .5) * 1.6, 3.3 + Math.random() * 1.2, (Math.random() - .5) * 1.6); g.add(l); }
    } else if (k === 'poste') {
      const p = new T.Mesh(new T.CylinderGeometry(.07, .09, 2.6, 5), lam({ color: '#221a2a' })); p.position.y = 1.3; g.add(p);
      const lamp = new T.Mesh(new T.OctahedronGeometry(.28, 0), basic('#ffd27a')); lamp.position.y = 2.75; g.add(lamp); g.userData.glow = lamp;
    } else if (k === 'tumulo') {
      const t = new T.Mesh(new T.BoxGeometry(.8, 1.1, .25), lam({ color: '#5a566a' })); t.position.y = .55; t.rotation.z = (Math.random() - .5) * .3; g.add(t);
      const top = new T.Mesh(new T.CylinderGeometry(.4, .4, .25, 8, 1, false, 0, Math.PI), lam({ color: '#5a566a' })); top.rotation.set(Math.PI / 2, 0, Math.PI / 2); top.position.y = 1.1; g.add(top);
    } else if (k === 'cogumelo') {
      const st = new T.Mesh(new T.CylinderGeometry(.25, .35, 1.6, 6), lam({ color: '#e8dccc' })); st.position.y = .8; g.add(st);
      const cap = new T.Mesh(new T.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshLambertMaterial({ color: '#c04aa0', emissive: '#6a1a6a', emissiveIntensity: .7, flatShading: true })); cap.position.y = 1.5; g.add(cap);
      for (let n = 0; n < 5; n++) { const sp = new T.Mesh(new T.SphereGeometry(.12, 4, 3), basic('#ffe8ff')); const a = n * 1.3; sp.position.set(Math.cos(a) * .6, 2.15 + (n % 2) * .15, Math.sin(a) * .6); g.add(sp); }
    } else if (k === 'torre') {
      const t = new T.Mesh(new T.CylinderGeometry(2, 2.3, 12, 7), lam({ map: tx.muro })); t.position.y = 6; g.add(t);
      const r = new T.Mesh(new T.ConeGeometry(2.8, 4, 7), lam({ color: '#4a1a4a' })); r.position.y = 14; g.add(r);
      const w = new T.Mesh(new T.PlaneGeometry(.6, 1), basic('#ffcf6a')); w.position.set(0, 9, 2.25); g.add(w);
    } else if (k === 'vitral') {
      const vt = canvasTex(32, 64, (q) => { const cols = ['#ff4a6a', '#4a8aff', '#ffcf3a', '#7a3aff', '#3affb0']; for (let yy = 0; yy < 64; yy += 8) for (let xx = 0; xx < 32; xx += 8) { q.fillStyle = cols[((xx + yy) / 8 + yy) % 5]; q.fillRect(xx, yy, 8, 8); } q.fillStyle = '#120a1a'; for (let yy = 0; yy < 64; yy += 8) q.fillRect(0, yy, 32, 1); for (let xx = 0; xx < 32; xx += 8) q.fillRect(xx, 0, 1, 64); }, false);
      const v = new T.Mesh(new T.PlaneGeometry(2, 4), new T.MeshBasicMaterial({ map: vt })); v.position.y = 4; g.add(v);
      const arch = new T.Mesh(new T.CircleGeometry(1, 10, 0, Math.PI), new T.MeshBasicMaterial({ map: vt })); arch.position.y = 6; g.add(arch);
    } else if (k === 'dorminhoco') {
      const body = new T.Mesh(new T.BoxGeometry(4, 3, 3.4), lam({ color: '#5a4a6a' })); body.position.y = 1.5; g.add(body);
      const roof = new T.Mesh(new T.ConeGeometry(3.3, 2.6, 4), lam({ color: '#3a2040' })); roof.position.y = 4.3; roof.rotation.y = Math.PI / 4; g.add(roof);
      const chim = new T.Mesh(new T.BoxGeometry(.6, 1.6, .6), lam({ color: '#4a3a50' })); chim.position.set(1.1, 4.6, 0); g.add(chim);
      // janela com alguém dormindo: carinha de olhos fechados e "Z"
      const win = new T.Mesh(new T.PlaneGeometry(1.3, 1.1), new T.MeshBasicMaterial({ map: canvasTex(64, 64, q => { q.fillStyle = '#ffcf6a'; q.fillRect(0, 0, 64, 64); q.fillStyle = '#e8b0a0'; q.beginPath(); q.arc(32, 40, 18, 0, 7); q.fill(); q.fillStyle = '#5a3a8a'; q.beginPath(); q.arc(32, 30, 19, Math.PI, 0); q.fill(); q.beginPath(); q.moveTo(13, 30); q.lineTo(50, 30); q.lineTo(58, 12); q.fill(); q.strokeStyle = '#3a1a10'; q.lineWidth = 3; q.beginPath(); q.arc(25, 40, 4, .2, Math.PI - .2); q.stroke(); q.beginPath(); q.arc(39, 40, 4, .2, Math.PI - .2); q.stroke(); q.fillStyle = '#2a1a3a'; q.fillRect(0, 0, 64, 3); q.fillRect(0, 61, 64, 3); q.fillRect(30, 0, 3, 64); }, false) }));
      win.position.set(0, 1.9, 1.71); g.add(win);
      const z = new T.Sprite(new T.SpriteMaterial({ map: labelTex('z Z z', '#e8dcff'), transparent: true })); z.scale.set(1.6, .4, 1); z.position.set(.8, 3.2, 1.8); g.add(z); g.userData.zz = z;
      const door = new T.Mesh(new T.PlaneGeometry(.9, 1.5), basic('#241626')); door.position.set(-1.3, .75, 1.72); g.add(door);
    } else if (k === 'sonho') {
      // sonhos coloridos subindo da chaminé até o céu (a Lua está comendo)
      const cols = ['#ff9ad8', '#9ad8ff', '#ffe39a', '#b89aff', '#9affc8'];
      for (let n = 0; n < 9; n++) { const w = new T.Mesh(new T.IcosahedronGeometry(.22, 0), basic(cols[n % 5], { transparent: true, opacity: .85, fog: false })); w.userData.ph = n / 9; g.add(w); }
      g.userData.dream = true;
    } else if (k === 'gigante') {
      const skin = new T.MeshLambertMaterial({ color: '#8a6aa8', emissive: '#3a2a58', emissiveIntensity: .7, flatShading: true, fog: false }), moss = new T.MeshLambertMaterial({ color: '#4a8a6a', emissive: '#1a3a2a', emissiveIntensity: .7, flatShading: true, fog: false });
      const belly = new T.Mesh(new T.SphereGeometry(14, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), moss); g.add(belly); g.userData.belly = belly;
      const head = new T.Mesh(new T.SphereGeometry(8, 10, 8), skin); head.position.set(-20, 6, 2); g.add(head);
      const cap = new T.Mesh(new T.ConeGeometry(6.5, 12, 8), new T.MeshLambertMaterial({ color: '#c84a6a', emissive: '#5a1a2a', emissiveIntensity: .6, flatShading: true, fog: false })); cap.position.set(-21, 15.5, 2); cap.rotation.z = .5; g.add(cap);
      const pom = new T.Mesh(new T.SphereGeometry(1.6, 6, 5), new T.MeshBasicMaterial({ color: '#fff4e0', fog: false })); pom.position.set(-24, 21, 2); g.add(pom);
      const face = new T.Mesh(new T.PlaneGeometry(11, 7), new T.MeshBasicMaterial({ map: canvasTex(128, 80, q => { q.strokeStyle = '#1a0e24'; q.lineWidth = 6; q.beginPath(); q.arc(36, 34, 12, .2, Math.PI - .2); q.stroke(); q.beginPath(); q.arc(92, 34, 12, .2, Math.PI - .2); q.stroke(); q.fillStyle = '#1a0e24'; q.beginPath(); q.ellipse(64, 62, 10, 7, 0, 0, 7); q.fill(); q.fillStyle = '#c86a8a'; q.beginPath(); q.arc(22, 50, 7, 0, 7); q.arc(106, 50, 7, 0, 7); q.fill(); }, false), transparent: true, fog: false }));
      face.position.set(-20, 6.2, 10.1); g.add(face);
      for (const [x, z] of [[-6, -4], [4, 6], [10, -2], [-2, 9]]) { const tr = new T.Mesh(new T.ConeGeometry(1.8, 5, 5), moss); tr.position.set(x, 13, z); g.add(tr); }
      const zz = new T.Sprite(new T.SpriteMaterial({ map: labelTex('Z z z', '#e8dcff'), transparent: true, fog: false })); zz.scale.set(10, 2.5, 1); zz.position.set(-10, 17, 6); g.add(zz); g.userData.zz = zz;
    } else if (k === 'lagrima') {
      const m = new T.Mesh(new T.OctahedronGeometry(1.4, 0), new T.MeshLambertMaterial({ color: '#a8e4ff', emissive: '#2a6a9a', emissiveIntensity: .6, transparent: true, opacity: .8, flatShading: true }));
      m.scale.set(1, 2.2, 1); m.position.y = 3; g.add(m);
      const base = new T.Mesh(new T.ConeGeometry(1.6, 1.2, 6), lam({ color: '#c8dcea' })); base.position.y = .6; g.add(base);
    } else if (k === 'pinheiro') {
      const trunk = new T.Mesh(new T.CylinderGeometry(.2, .3, 1.6, 5), lam({ color: '#3a2630' })); trunk.position.y = .8; g.add(trunk);
      for (let n = 0; n < 3; n++) { const c = new T.Mesh(new T.ConeGeometry(1.7 - n * .4, 2, 7), lam({ color: n ? '#2a4a58' : '#234050' })); c.position.y = 2 + n * 1.2; g.add(c); const sn = new T.Mesh(new T.ConeGeometry(1.75 - n * .4, .5, 7), lam({ color: '#e2eef8' })); sn.position.y = 2.6 + n * 1.2; g.add(sn); }
    } else if (k === 'mural') {
      const n = rot | 0; rot = 0;
      const tex = canvasTex(96, 128, q => {
        q.fillStyle = '#3a1a2a'; q.fillRect(0, 0, 96, 128); q.fillStyle = '#e8d8b0'; q.fillRect(6, 6, 84, 104);
        q.fillStyle = '#c9a03a'; q.fillRect(0, 112, 96, 16); q.fillStyle = '#2a1a3a';
        const moon = (x, y, r) => { q.fillStyle = '#f2d870'; q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); q.fillStyle = '#2a1a3a'; };
        if (n === 0) { moon(48, 34, 16); q.font = 'bold 14px serif'; q.fillText('♪', 68, 24); q.fillText('♫', 22, 30); for (let k = 0; k < 4; k++) { q.fillRect(12 + k * 20, 80, 14, 18); q.beginPath(); q.moveTo(10 + k * 20, 80); q.lineTo(19 + k * 20, 70); q.lineTo(28 + k * 20, 80); q.fill(); } }
        else if (n === 1) { moon(70, 24, 11); q.fillRect(30, 50, 22, 44); q.fillStyle = '#c9a03a'; q.beginPath(); q.moveTo(28, 50); q.lineTo(32, 40); q.lineTo(38, 48); q.lineTo(41, 38); q.lineTo(45, 48); q.lineTo(50, 40); q.lineTo(54, 50); q.fill(); q.fillStyle = '#8a3a5a'; q.fillRect(54, 70, 18, 14); q.fillStyle = '#2a1a3a'; q.font = 'bold 12px serif'; q.fillText('♪', 60, 66); }
        else if (n === 2) { moon(48, 40, 22); q.beginPath(); q.ellipse(48, 48, 10, 8, 0, 0, 7); q.fill(); q.fillStyle = '#4a8ad8'; for (const [x, y] of [[38, 52], [58, 56], [40, 74], [60, 86]]) { q.beginPath(); q.ellipse(x, y, 3, 5, 0, 0, 7); q.fill(); } }
        else { moon(48, 26, 12); q.fillStyle = '#b58cff'; q.beginPath(); q.arc(34, 82, 12, 0, 7); q.fill(); q.fillStyle = '#6fe0c8'; q.beginPath(); q.arc(62, 82, 12, 0, 7); q.fill(); q.fillStyle = '#2a1a3a'; q.fillRect(30, 78, 3, 5); q.fillRect(38, 78, 3, 5); q.fillRect(58, 78, 3, 5); q.fillRect(66, 78, 3, 5); q.fillStyle = '#ffe14a'; q.font = 'bold 12px serif'; q.fillText('★', 44, 60); }
      }, false);
      const m = new T.Mesh(new T.PlaneGeometry(3.6, 4.8), new T.MeshLambertMaterial({ map: tex })); g.add(m);
      const fr = new T.Mesh(new T.BoxGeometry(3.9, 5.1, .12), lam({ color: '#5a3a1a' })); fr.position.z = -.08; g.add(fr);
    } else if (k === 'trono') {
      const seat = new T.Mesh(new T.BoxGeometry(3, 1.2, 2), lam({ color: '#5a1a3a' })); seat.position.y = .6; g.add(seat);
      const back = new T.Mesh(new T.BoxGeometry(3, 5, .6), lam({ color: '#5a1a3a' })); back.position.set(0, 3, -.8); g.add(back);
      const gold = lam({ color: '#c9a03a' }); for (const xx of [-1.2, 0, 1.2]) { const c = new T.Mesh(new T.ConeGeometry(.35, 1.2, 4), gold); c.position.set(xx, 6, -.8); g.add(c); }
    }
    else if (k === 'sinao') {
      const bronze = new T.MeshLambertMaterial({ color: '#c9902a', emissive: '#4a2a00', emissiveIntensity: .6, flatShading: true, side: T.DoubleSide });
      const bell = new T.Group(); bell.position.y = 6.4; g.add(bell);
      const body = new T.Mesh(new T.CylinderGeometry(.9, 1.8, 2.4, 12, 1, true), bronze); body.position.y = -1.2; bell.add(body);
      const crown = new T.Mesh(new T.SphereGeometry(.9, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), bronze); bell.add(crown);
      const lip = new T.Mesh(new T.TorusGeometry(1.8, .16, 5, 18), bronze); lip.rotation.x = Math.PI / 2; lip.position.y = -2.4; bell.add(lip);
      const clap = new T.Mesh(new T.SphereGeometry(.35, 6, 5), lam({ color: '#5a4020' })); clap.position.y = -2.2; bell.add(clap);
      const stone = lam({ map: tx.muro });
      for (const [px, pz] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) { const c = new T.Mesh(new T.BoxGeometry(.7, 8, .7), stone); c.position.set(px, 4, pz); g.add(c); }
      const beam = new T.Mesh(new T.BoxGeometry(7.6, .5, .5), lam({ color: '#3a2a20' })); beam.position.y = 7.2; g.add(beam);
      const roof = new T.Mesh(new T.ConeGeometry(5.6, 3.4, 4), lam({ color: '#4a1a4a' })); roof.position.y = 9.6; roof.rotation.y = Math.PI / 4; g.add(roof);
      const glow = new T.PointLight('#ffcf6a', 2, 14, 1.4); glow.position.y = 5; g.add(glow);
      g.userData.bigbell = bell;
    } else if (k === 'gaiola') {
      const moonM = new T.MeshLambertMaterial({ color: '#f0e2a8', emissive: '#a08a3a', emissiveIntensity: .7, fog: false, flatShading: true });
      for (let n = 0; n < 12; n++) { const a = n / 12 * Math.PI * 2, b = new T.Mesh(new T.CylinderGeometry(.06, .06, 3.2, 4), moonM); b.position.set(Math.cos(a) * 1.3, 1.6, Math.sin(a) * 1.3); g.add(b); }
      const dome = new T.Mesh(new T.SphereGeometry(1.35, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), moonM); dome.position.y = 3.2; g.add(dome);
      const base = new T.Mesh(new T.CylinderGeometry(1.45, 1.45, .25, 12), moonM); g.add(base);
      const chain = new T.Mesh(new T.CylinderGeometry(.05, .05, 30, 4), moonM); chain.position.y = 19; g.add(chain);
      const pr = makeNpcMesh('princesa'); pr.position.y = .1; g.add(pr);
      const li = new T.PointLight('#ffe8a0', 2.5, 12, 1.4); li.position.y = 2; g.add(li);
    } else if (k === 'nuvem') {
      const m = new T.MeshLambertMaterial({ color: '#4a3a6a', emissive: '#1a1030', flatShading: true, transparent: true, opacity: .85 });
      for (let n = 0; n < 5; n++) { const c = new T.Mesh(new T.IcosahedronGeometry(1 + (n % 3) * .4, 0), m); c.position.set((n - 2) * 1.2, Math.sin(n * 2) * .4, Math.cos(n * 3) * .8); c.scale.y = .6; g.add(c); }
    }
    g.position.set(x, y || 0, z); g.scale.setScalar(s); g.rotation.y = rot;
    return g;
  }

  // enfeites automáticos: cerquinha nas bordas, tufos de grama, flores, pedrinhas, fileiras de fundo e o abismo
  function dress(G) {
    const set = G.lv.set, vis = G.statics.filter(b => b.m !== 'inv');
    const top = (x, z) => { let best = null; for (const b of vis) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && (best == null || b.y1 > best)) best = b.y1; return best; };
    const rnd = (a => () => (a = (a * 9301 + 49297) % 233280) / 233280)(G.L * 77 + 13);
    const postM = lam({ color: set === 'castelo' ? '#3a3448' : set === 'lago' ? '#5a6a80' : '#3a2a24' });
    const postG = set === 'castelo' ? new T.BoxGeometry(.3, .7, .3) : new T.CylinderGeometry(.07, .09, .9, 4);
    const railM = lam({ color: set === 'lago' ? '#7a8aa0' : '#4a3428' });
    for (const [x0, x1, z0, z1] of G.lv.lane || []) {
      if (z1 - z0 > 12) continue;
      for (const zz of [z0 + .15, z1 - .15]) {
        let prev = null;
        for (let x = x0 + .6; x < x1; x += 1.6) {
          const y = top(x, zz); if (y == null || y < -1.5) { prev = null; continue; }
          const pm = new T.Mesh(postG, postM); pm.position.set(x, y + .45, zz); level.add(pm);
          if (prev && Math.abs(prev[1] - y) < .05 && set !== 'castelo') { const r = new T.Mesh(new T.BoxGeometry(1.6, .06, .06), railM); r.position.set(x - .8, y + .7, zz); level.add(r); }
          prev = [x, y];
        }
      }
    }
    // tufos e flores
    const tuftM = lam({ color: set === 'lago' ? '#cfe2f0' : '#3f7a5a' }), flowerCols = ['#ff7ab0', '#ffe14a', '#b58cff', '#7ad1ff'];
    const tuftG = new T.ConeGeometry(.12, .45, 3), flowerG = new T.OctahedronGeometry(.1, 0), pebG = new T.DodecahedronGeometry(.18, 0), pebM = lam({ color: '#5a5468' });
    for (const b of vis) {
      if (!['grama', 'neve'].includes(b.m)) continue;
      const n = Math.floor((b.x1 - b.x0) * (b.z1 - b.z0) * .35);
      for (let k = 0; k < n; k++) {
        const x = b.x0 + rnd() * (b.x1 - b.x0), z = b.z0 + rnd() * (b.z1 - b.z0); if (top(x, z) !== b.y1) continue;
        const r = rnd();
        const m = r < .65 ? new T.Mesh(tuftG, tuftM) : r < .85 && b.m === 'grama' ? new T.Mesh(flowerG, basic(flowerCols[k % 4])) : new T.Mesh(pebG, pebM);
        m.position.set(x, b.y1 + (r < .65 ? .2 : .12), z); m.rotation.y = rnd() * 6; level.add(m);
      }
    }
    // fases abertas (sem corredor): um anel de cenário em volta de tudo
    if (!G.lv.lane) {
      let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9;
      for (const b of vis) { bx0 = Math.min(bx0, b.x0); bx1 = Math.max(bx1, b.x1); bz0 = Math.min(bz0, b.z0); bz1 = Math.max(bz1, b.z1); }
      const mx = (bx0 + bx1) / 2, mz = (bz0 + bz1) / 2, R = Math.max(bx1 - bx0, bz1 - bz0) / 2;
      if (set === 'ceu') for (let n = 0; n < 46; n++) { const a = rnd() * 6.28, r = 8 + rnd() * R * 1.6; level.add(decorMesh(['nuvem', mx + Math.cos(a) * r, mz + Math.sin(a) * r, -5 - rnd() * 14, 1.4 + rnd() * 2.6, rnd() * 6])); }
      else for (const [rr, sc] of [[R + 9, 1.4], [R + 20, 2.1]]) for (let a = 0; a < 6.28; a += (5 + rnd() * 4) / rr) {
        const kind = set === 'torre' ? (rnd() < .75 ? 'pinheiro' : 'torre') : (rnd() < .55 ? 'arvore' : rnd() < .5 ? 'cogumelo' : 'torre');
        level.add(decorMesh([kind, mx + Math.cos(a) * rr, mz + Math.sin(a) * rr * .85, -1.5, sc * (.8 + rnd() * .4), rnd() * 6]));
      }
      if (set !== 'ceu') { const gr = new T.Mesh(new T.CircleGeometry(R + 30, 24), lam({ color: set === 'torre' ? '#1e2a24' : '#24362a' })); gr.rotation.x = -Math.PI / 2; gr.position.set(mx, -1.6, mz); level.add(gr); }
    }
    // fileiras de fundo (profundidade), conforme o lugar
    const L0 = G.lv.lane?.[0] || [-4, 120], xmax = Math.max(...(G.lv.lane || [[0, 120]]).map(l => l[1]));
    const bigs = (G.lv.decor || []).filter(d => d[0] === 'gigante').map(d => d[1]); // deixa o Gigante à vista
    if (G.lv.lane) for (let x = L0[0] - 10; x < xmax + 20; x += 5 + rnd() * 4) {
      if (bigs.some(gx => x > gx - 40 && x < gx + 18)) continue;
      for (const [zz, sc] of [[-18 - rnd() * 4, 1.4], [-30 - rnd() * 6, 2.1]]) {
        const kind = set === 'vila' ? (rnd() < .45 ? 'casa' : 'arvore') : set === 'bosque' ? (rnd() < .8 ? 'arvore' : 'cogumelo') : set === 'lago' ? (rnd() < .7 ? 'pinheiro' : 'lagrima') : (rnd() < .5 ? 'torre' : 'pinheiro');
        if (set === 'castelo' && zz > -20) continue;
        const d = decorMesh([kind, x, zz, -1.5, sc * (.8 + rnd() * .4), rnd() * 6]); level.add(d);
      }
    }
    // abismo: chão escuro bem lá embaixo para os buracos não parecerem vazios
    const abyss = new T.Mesh(new T.PlaneGeometry(600, 200), new T.MeshBasicMaterial({ color: new T.Color(SKIES[G.lv.sky].fog).multiplyScalar(.35) }));
    abyss.rotation.x = -Math.PI / 2; abyss.position.set(60, -9, -40); level.add(abyss);
  }
  function buildLevel(G) {
    level.clear(); dyn.clear(); actors.clear(); objMeshes.clear(); lights.forEach(l => scene.remove(l)); lights = [];
    built = G.L;
    if (skyIdx !== G.lv.sky) buildSky(G.lv.sky);
    for (const b of G.statics) if (b.m !== 'inv') level.add(boxMesh(b, MATS[b.m] || MATS.pedra));
    for (const d of G.lv.decor || []) if (d[2] < 0 || G.lv.decorAll) level.add(decorMesh(d)); // nada entre a câmera e o jogador
    dress(G);
    for (const o of G.obj) {
      let m = null;
      if (o.k === 'gate') {
        m = new T.Group(); const w = o.box.x1 - o.box.x0, h = o.box.y1 - o.box.y0, d = o.box.z1 - o.box.z0;
        const iron = lam({ color: '#2b2535' }), spike = lam({ color: '#6a6280' });
        for (let z = -d / 2 + .3; z <= d / 2; z += .55) { const bar = new T.Mesh(new T.BoxGeometry(.16, h, .16), iron); bar.position.set(0, 0, z); m.add(bar); const sp = new T.Mesh(new T.ConeGeometry(.14, .4, 4), spike); sp.position.set(0, -h / 2 - .1, z); sp.rotation.x = Math.PI; m.add(sp); }
        for (let y = -h / 2 + .6; y < h / 2; y += 1.2) { const bar = new T.Mesh(new T.BoxGeometry(.2, .14, d), iron); bar.position.set(0, y, 0); m.add(bar); }
        m.position.set((o.box.x0 + o.box.x1) / 2, (o.box.y0 + o.box.y1) / 2, (o.box.z0 + o.box.z1) / 2); m.userData.base = m.position.y; m.userData.h = h; m.scale.x = w;
      } else if (o.k === 'lift') {
        m = boxMesh({ x0: 0, x1: o.box.x1 - o.box.x0, y0: 0, y1: o.box.y1 - o.box.y0, z0: 0, z1: o.box.z1 - o.box.z0 }, MATS.madeira);
        const cm = lam({ color: '#6a6280' });
        const holder = new T.Group(); holder.add(m); m.position.set((o.box.x1 - o.box.x0) / 2, (o.box.y1 - o.box.y0) / 2, (o.box.z1 - o.box.z0) / 2);
        const rune = new T.Mesh(new T.RingGeometry(.4, .6, 6), basic('#b58cff', { side: T.DoubleSide })); rune.rotation.x = -Math.PI / 2; rune.position.set((o.box.x1 - o.box.x0) / 2, o.box.y1 - o.box.y0 + .02, (o.box.z1 - o.box.z0) / 2); holder.add(rune);
        if (o.when) for (const [cx, cz] of [[.2, .2], [o.box.x1 - o.box.x0 - .2, o.box.z1 - o.box.z0 - .2]]) { const ch = new T.Mesh(new T.CylinderGeometry(.05, .05, 14, 4), cm); ch.position.set(cx, 7, cz); holder.add(ch); }
        m = holder;
      } else if (o.k === 'wall') {
        m = wallMesh(o);
      } else if (o.k === 'water') {
        m = new T.Group(); const b = o.box, w = b.x1 - b.x0, d = b.z1 - b.z0;
        const wt = tx.agua.clone(); wt.needsUpdate = true; wt.repeat.set(w / 3, d / 3);
        const surf = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map: wt, transparent: true, opacity: .88, emissive: '#0a2a4a', emissiveIntensity: .5 }));
        surf.rotation.x = -Math.PI / 2; surf.position.set(b.x0 + w / 2, b.y1 - .12, b.z0 + d / 2); m.add(surf); m.userData.tex = wt;
        m.userData.cells = new Map(); m.userData.cellM = new T.MeshLambertMaterial({ color: '#cfefff', emissive: '#3a7aa8', emissiveIntensity: .35, flatShading: true });
      } else if (o.k === 'mill') {
        m = new T.Group(); const post = new T.Mesh(new T.CylinderGeometry(.1, .14, 3, 5), lam({ color: '#4a3428' })); post.position.y = 1.5; m.add(post);
        const rotor = new T.Group(); rotor.position.set(.2, 3, 0); m.add(rotor);
        const cols = ['#ff7ab0', '#7adf6a', '#ffe14a', '#7ad1ff'];
        for (let n = 0; n < 4; n++) { const bl = new T.Mesh(new T.BoxGeometry(.05, 1.1, .5), lam({ color: cols[n] })); bl.position.set(0, .55, 0); const arm = new T.Group(); arm.add(bl); arm.rotation.x = n * Math.PI / 2; rotor.add(arm); }
        m.userData.rotor = rotor; m.position.set(o.x, o.y, o.z);
      } else if (o.k === 'bridge' || o.k === 'stairs' || o.k === 'crack') {
        m = boxMesh(o.box, MATS[o.box.m] || MATS.madeira);
      } else if (o.k === 'crate') {
        m = boxMesh({ x0: -.5, x1: .5, y0: 0, y1: 1, z0: -.5, z1: .5 }, MATS.madeira); const wrap = new T.Group(); m.position.y = .5; wrap.add(m);
        const x = new T.Mesh(new T.BoxGeometry(1.02, .12, .12), lam({ color: '#3a2214' })); x.position.y = .5; x.rotation.z = .78; wrap.add(x); const x2 = x.clone(); x2.rotation.z = -.78; wrap.add(x2); m = wrap;
      } else if (o.k === 'plate') {
        m = new T.Group(); const base = new T.Mesh(new T.CylinderGeometry(1, 1.1, .16, 8), lam({ color: '#4a4060' })); base.position.y = .08; m.add(base);
        const glyph = new T.Mesh(new T.RingGeometry(.35, .7, 8), basic('#5a4a7a', { side: T.DoubleSide })); glyph.rotation.x = -Math.PI / 2; glyph.position.y = .17; m.add(glyph); m.userData.glyph = glyph;
        m.position.set(o.x, o.y, o.z);
      } else if (o.k === 'torch') {
        m = new T.Group(); const post = new T.Mesh(new T.CylinderGeometry(.12, .16, 1.4, 5), lam({ color: '#3a2a20' })); post.position.y = .7; m.add(post);
        const bowl = new T.Mesh(new T.CylinderGeometry(.35, .2, .3, 6), lam({ color: '#5a5068' })); bowl.position.y = 1.5; m.add(bowl);
        const flame = new T.Mesh(new T.ConeGeometry(.28, .7, 5), basic('#ffb03a')); flame.position.y = 1.95; flame.visible = false; m.add(flame); m.userData.flame = flame;
        const light = new T.PointLight('#ff9a3a', 0, 9, 1.6); light.position.set(o.x, 2.3, o.z); scene.add(light); lights.push(light); m.userData.light = light;
        m.position.set(o.x, o.y, o.z);
      } else if (o.k === 'crystal') {
        m = new T.Group(); const c = new T.Mesh(new T.OctahedronGeometry(.6, 0), new T.MeshLambertMaterial({ color: '#4a7aaa', emissive: '#1a3a6a', flatShading: true })); c.scale.y = 1.6; c.position.y = 1; m.add(c); m.userData.c = c;
        const ped = new T.Mesh(new T.CylinderGeometry(.5, .7, .5, 6), lam({ color: '#4a4060' })); ped.position.y = -.1; m.add(ped);
        m.position.set(o.x, o.y - .5, o.z);
      } else if (o.k === 'rope') {
        m = new T.Group(); const post = new T.Mesh(new T.CylinderGeometry(.18, .22, 2.6, 6), lam({ color: '#5a3a24' })); post.position.y = .3; m.add(post);
        const rope = new T.Mesh(new T.CylinderGeometry(.05, .05, 4, 4), lam({ color: '#c9a86a' })); rope.position.set(1.6, 1.2, 1.6); rope.rotation.set(.7, 0, -.7); m.add(rope); m.userData.rope = rope;
        m.position.set(o.x, o.y - 1, o.z);
      } else if (o.k === 'bell') {
        m = new T.Group(); const frame = lam({ color: '#3a2a20' });
        for (const sd of [-1, 1]) { const post = new T.Mesh(new T.BoxGeometry(.16, 2.3, .16), frame); post.position.set(0, 1.15, sd * .75); m.add(post); }
        const beam = new T.Mesh(new T.BoxGeometry(.22, .22, 1.7), frame); beam.position.y = 2.3; m.add(beam);
        const piv = new T.Group(); piv.position.y = 2.2; m.add(piv);
        const bronze = new T.MeshLambertMaterial({ color: '#c9902a', emissive: '#3a2000', flatShading: true, side: T.DoubleSide });
        const bb = new T.Mesh(new T.CylinderGeometry(.25, .58, .85, 10, 1, true), bronze); bb.position.y = -.55; piv.add(bb);
        const cap = new T.Mesh(new T.SphereGeometry(.25, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), bronze); cap.position.y = -.13; piv.add(cap);
        const clap = new T.Mesh(new T.SphereGeometry(.12, 5, 4), lam({ color: '#4a3020' })); clap.position.y = -.9; piv.add(clap);
        m.userData.piv = piv; m.userData.bronze = bronze; m.position.set(o.x, o.y || 0, o.z);
        const orb = G.lv.cams?.[0]?.orbit; if (orb) m.rotation.y = -Math.atan2(o.z - orb[1], o.x - orb[0]);
      } else if (o.k === 'ghost') {
        const mat = new T.MeshLambertMaterial({ color: '#d8c8ff', emissive: '#7a5aff', emissiveIntensity: .7, transparent: true, opacity: .1, depthWrite: false });
        m = boxMesh(o.box, mat); m.userData.mat = mat;
      } else if (o.k === 'receptor') {
        m = new T.Group(); const ped = new T.Mesh(new T.CylinderGeometry(.45, .6, 1, 6), lam({ color: '#4a4060' })); ped.position.y = .5; m.add(ped);
        const cm = new T.MeshLambertMaterial({ color: '#d8e8ff', emissive: '#2a3a6a', flatShading: true });
        const c = new T.Mesh(new T.IcosahedronGeometry(.55, 0), cm); c.position.y = 1.6; m.add(c); m.userData.c = c; m.userData.cm = cm;
        const ring = new T.Mesh(new T.TorusGeometry(.8, .06, 4, 18), basic('#8a7aa8')); ring.position.y = 1.6; m.add(ring); m.userData.ring = ring;
        m.position.set(o.x, o.y || 0, o.z);
      } else if (o.k === 'turret') {
        m = new T.Group(); const st = new T.Mesh(new T.CylinderGeometry(.6, .8, 1.6, 7), lam({ map: tx.muro })); st.position.y = .8; m.add(st);
        const head = new T.Mesh(new T.SphereGeometry(.55, 8, 6), lam({ color: '#3a3448' })); head.position.y = 1.7; m.add(head);
        const eye = new T.Mesh(new T.CircleGeometry(.24, 10), basic('#ffe8a0')); eye.position.set(.56, 1.75, 0); eye.rotation.y = Math.PI / 2; m.add(eye); m.userData.eye = eye;
        m.position.set(o.x, o.y || 0, o.z); m.rotation.y = -(o.yaw || 0);
      } else if (o.k === 'story' && o.npc) {
        m = makeNpcMesh(o.npc); m.position.set(o.x, o.y || 0, o.z); m.rotation.y = -Math.PI / 2; m.userData.npc = true;
      } else if (o.k === 'check') {
        m = new T.Group(); const post = new T.Mesh(new T.CylinderGeometry(.08, .1, 2.2, 5), lam({ color: '#221a2a' })); post.position.y = 1.1; m.add(post);
        const lan = new T.Mesh(new T.BoxGeometry(.5, .6, .5), basic('#5a4a6a')); lan.position.y = 2.4; m.add(lan); m.userData.lan = lan;
        m.position.set(o.x, o.y || 0, o.z);
      }
      if (m) { (['torch', 'plate', 'crystal', 'rope', 'check', 'mill', 'water', 'bell', 'receptor', 'turret', 'story'].includes(o.k) ? level : dyn).add(m); objMeshes.set(o.id, m); }
    }
    const goal = G.lv.ents.find(e => e.k === 'goal');
    if (goal) {
      const g = new T.Group(); const ring = new T.Mesh(new T.TorusGeometry(1.6, .22, 6, 18), new T.MeshLambertMaterial({ color: '#ffcf3a', emissive: '#a06a10', flatShading: true })); ring.position.y = 1.9; g.add(ring);
      const disc = new T.Mesh(new T.CircleGeometry(1.45, 18), new T.MeshBasicMaterial({ color: '#c08aff', transparent: true, opacity: .55, side: T.DoubleSide })); disc.position.y = 1.9; g.add(disc);
      g.position.set(goal.x, goal.y || 0, goal.z); g.rotation.y = Math.PI / 2; g.userData.disc = disc; level.add(g); objMeshes.set('goal', g);
      const pl = new T.PointLight('#c08aff', 2, 10, 1.5); pl.position.set(goal.x, (goal.y || 0) + 2, goal.z); scene.add(pl); lights.push(pl);
    }
  }

  function wallMesh(o) {
    const b = o.box, w = b.x1 - b.x0, h = b.y1 - b.y0, d = b.z1 - b.z0, g = new T.Group();
    g.position.set((b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2);
    if (o.t === 'teia') {
      const mt = new T.MeshBasicMaterial({ map: tx.teia, transparent: true, side: T.DoubleSide, opacity: .9 }); mt.map = tx.teia.clone(); mt.map.needsUpdate = true; mt.map.repeat.set(d / 3, h / 3);
      const pl = new T.Mesh(new T.PlaneGeometry(d, h), mt); pl.rotation.y = Math.PI / 2; pl.position.y = h / 2; g.add(pl);
      for (let n = 0; n < 5; n++) { const c = new T.Mesh(new T.SphereGeometry(.3, 6, 4), lam({ color: '#e8e0f0' })); c.scale.y = 1.6; c.position.set(.1, 1 + n * 1.2, -d / 2 + .6 + (n * 1.9) % (d - 1)); g.add(c); }
      const sp = new T.Group(); const sb = new T.Mesh(new T.SphereGeometry(.35, 7, 5), lam({ color: '#1a1222' })); sp.add(sb); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const l = new T.Mesh(new T.CylinderGeometry(.03, .03, .7, 3), lam({ color: '#1a1222' })); l.position.set(0, -.1, s * .35); l.rotation.x = s * (.8 + k * .3); sp.add(l); } const ey = new T.Mesh(new T.SphereGeometry(.06, 4, 3), basic('#ff3a5a')); ey.position.set(.3, .1, .1); sp.add(ey); sp.position.set(.25, h - 1.4, .8); g.add(sp);
    } else if (o.t === 'espinhos') {
      const vine = lam({ color: '#2a4a2a' }), thorn = lam({ color: '#8a6a7a' });
      for (let z = -d / 2 + .3; z < d / 2; z += .55) { const v = new T.Mesh(new T.CylinderGeometry(.12, .2, h, 5), vine); v.position.set(Math.sin(z * 3) * .15, h / 2, z); v.rotation.x = Math.sin(z * 5) * .12; g.add(v); for (let y = .4; y < h; y += .7) { const t = new T.Mesh(new T.ConeGeometry(.07, .35, 3), thorn); t.position.set(.2, y, z + Math.sin(y * 7) * .15); t.rotation.z = -Math.PI / 2; g.add(t); } }
      for (let n = 0; n < 4; n++) { const r = new T.Mesh(new T.SphereGeometry(.18, 6, 4), basic('#c82a5a')); r.position.set(.25, 1.5 + n * 1.4, -d / 2 + 1 + n * 2.1); g.add(r); }
    } else if (o.t === 'chama') {
      for (let n = 0; n < 18; n++) { const f = new T.Mesh(new T.ConeGeometry(.45 + (n % 3) * .15, 2 + (n % 4) * .9, 5), basic(n % 2 ? '#ff8a2a' : '#ffcf3a', { transparent: true, opacity: .9 })); f.position.set((n % 3 - 1) * .2, 1 + (n % 4) * .45, -d / 2 + .3 + (n / 18) * d); f.userData.ph = n; g.add(f); }
      const pl = new T.Mesh(new T.PlaneGeometry(d, h), basic('#ff5a1a', { transparent: true, opacity: .28, side: T.DoubleSide })); pl.rotation.y = Math.PI / 2; pl.position.y = h / 2; g.add(pl);
      const li = new T.PointLight('#ff7a2a', 4, 12, 1.4); li.position.set(-1, 2, 0); g.add(li); g.userData.flames = true;
    } else if (o.t === 'nevoa') {
      for (let n = 0; n < 22; n++) { const c = new T.Mesh(new T.SphereGeometry(.8 + (n % 3) * .35, 7, 5), basic(n % 2 ? '#7a3a9a' : '#5a2a7a', { transparent: true, opacity: .55, depthWrite: false })); c.position.set((n % 3 - 1) * .5, .6 + (n * 1.7) % h, -d / 2 + (n * 2.3) % d); c.userData.ph = n; g.add(c); }
      g.userData.fog = true;
    } else if (o.t === 'raiz') {
      const wood = lam({ color: '#4a2e20' });
      for (let z = -d / 2 + .25; z < d / 2; z += .7) { const r = new T.Mesh(new T.CylinderGeometry(.18, .32, h + 1, 5), wood); r.position.set(Math.sin(z * 2) * .2, h / 2, z); r.rotation.x = Math.sin(z * 4) * .15; r.rotation.z = Math.cos(z * 3) * .1; g.add(r); }
      const dirt = new T.Mesh(new T.BoxGeometry(1.6, .3, d), lam({ color: '#5a3a24' })); dirt.position.y = .1; g.add(dirt);
    } else if (o.t === 'tabua') {
      const wood = lam({ map: tx.madeira }), nail = lam({ color: '#8a8698' });
      for (let y = .3; y < h; y += .55) { const pl = new T.Mesh(new T.BoxGeometry(w * .9, .45, d * .96), wood); pl.position.set(0, y, 0); pl.rotation.x = Math.sin(y * 7) * .04; g.add(pl); }
      for (const sd of [-1, 1]) { const cr = new T.Mesh(new T.BoxGeometry(w + .1, .3, Math.hypot(d, h) * .9), lam({ color: '#5a3a24' })); cr.position.y = h / 2; cr.rotation.x = sd * Math.atan2(h, d); g.add(cr); const nl = new T.Mesh(new T.SphereGeometry(.07, 4, 3), nail); nl.position.set(w / 2 + .06, h / 2, 0); g.add(nl); }
    } else {
      const ice = boxMesh({ x0: -w / 2, x1: w / 2, y0: 0, y1: h, z0: -d / 2, z1: d / 2 }, MATS.gelo); ice.position.set(0, h / 2, 0); g.add(ice);
      for (let n = 0; n < 6; n++) { const sp = new T.Mesh(new T.ConeGeometry(.3, 1.4, 4), MATS.gelo); sp.position.set(0, h + .5, -d / 2 + .8 + n * (d - 1.6) / 5); g.add(sp); }
    }
    return g;
  }

  // ---------- personagens ----------
  function makePlayer(i) {
    const c = PCOL[i % 2], g = new T.Group(), inner = new T.Group(); g.add(inner);
    const body = new T.Mesh(new T.SphereGeometry(.45, 12, 9), new T.MeshLambertMaterial({ color: c.body, emissive: c.dark, emissiveIntensity: .35 })); body.position.y = .45; inner.add(body);
    const eyeM = new T.MeshBasicMaterial({ map: eyeTex(c.eye), transparent: true });
    const eyes = [];
    for (const s of [-1, 1]) { const e = new T.Mesh(new T.PlaneGeometry(.17, .26), eyeM); e.position.set(.4, .55, s * .13); e.rotation.y = Math.PI / 2; inner.add(e); eyes.push(e); }
    const cheekM = basic('#ff7ab0'); for (const s of [-1, 1]) { const ch = new T.Mesh(new T.CircleGeometry(.06, 6), cheekM); ch.position.set(.38, .42, s * .27); ch.rotation.y = Math.PI / 2 + s * .5; inner.add(ch); }
    const mouth = new T.Mesh(new T.CircleGeometry(.14, 10), basic('#2a0a18')); mouth.position.set(.45, .36, 0); mouth.rotation.y = Math.PI / 2; mouth.visible = false; inner.add(mouth);
    const footM = new T.MeshLambertMaterial({ color: c.foot, flatShading: true }), feet = [];
    for (const s of [-1, 1]) { const f = new T.Mesh(new T.SphereGeometry(.17, 7, 5), footM); f.scale.set(1.4, .7, 1); f.position.set(.05, .08, s * .2); inner.add(f); feet.push(f); }
    const armM = new T.MeshLambertMaterial({ color: c.body, flatShading: true }), arms = [];
    for (const s of [-1, 1]) { const a = new T.Mesh(new T.SphereGeometry(.12, 6, 4), armM); a.position.set(0, .45, s * .46); inner.add(a); arms.push(a); }
    // chapéus de poder
    const hats = {};
    hats.fogo = new T.Group(); for (let k = 0; k < 5; k++) { const f = new T.Mesh(new T.ConeGeometry(.1, .38, 4), basic(k % 2 ? '#ffd23a' : '#ff6a2a')); const a = k / 5 * Math.PI * 2; f.position.set(Math.cos(a) * .2, .95, Math.sin(a) * .2); hats.fogo.add(f); }
    hats.pedra = new T.Mesh(new T.SphereGeometry(.42, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2.4), lam({ color: '#8a8698' })); hats.pedra.position.y = .55;
    hats.espada = new T.Group(); const cap = new T.Mesh(new T.ConeGeometry(.32, .7, 6), lam({ color: '#3aa86a' })); cap.position.set(-.1, 1.05, 0); cap.rotation.z = .5; hats.espada.add(cap);
    const sword = new T.Group(); const blade = new T.Mesh(new T.BoxGeometry(.08, .75, .05), new T.MeshLambertMaterial({ color: '#dff4ff', emissive: '#4a8aff', emissiveIntensity: .4 })); blade.position.y = .45; sword.add(blade); const hilt = new T.Mesh(new T.BoxGeometry(.28, .06, .08), lam({ color: '#c9a03a' })); hilt.position.y = .08; sword.add(hilt);
    sword.position.set(.1, .45, .5); hats.espada.add(sword); hats.espada.userData.sword = sword;
    hats.faisca = new T.Group(); for (let k = 0; k < 6; k++) { const sp = new T.Mesh(new T.OctahedronGeometry(.1, 0), basic('#ffe14a')); const a = k / 6 * Math.PI * 2; sp.position.set(Math.cos(a) * .5, .95, Math.sin(a) * .5); hats.faisca.add(sp); }
    hats.gelo = new T.Group(); for (let k = 0; k < 6; k++) { const c = new T.Mesh(new T.ConeGeometry(.08, .42, 4), new T.MeshLambertMaterial({ color: '#cff4ff', emissive: '#4ab8e8', emissiveIntensity: .5, flatShading: true })); const a = k / 6 * Math.PI * 2; c.position.set(Math.cos(a) * .22, .95, Math.sin(a) * .22); c.rotation.set(Math.sin(a) * .3, 0, -Math.cos(a) * .3); hats.gelo.add(c); }
    hats.vento = new T.Group(); for (let k = 0; k < 3; k++) { const sw = new T.Mesh(new T.TorusGeometry(.34 - k * .08, .035, 4, 18, Math.PI * 1.5), basic('#e8f8ff', { transparent: true, opacity: .85 })); sw.rotation.x = Math.PI / 2; sw.rotation.z = k * 2; sw.position.y = .82 + k * .14; hats.vento.add(sw); } hats.vento.userData.spin = true;
    const glider = new T.Mesh(new T.ConeGeometry(.9, .3, 6, 1, true), new T.MeshLambertMaterial({ color: '#dff4ff', transparent: true, opacity: .75, side: T.DoubleSide, flatShading: true })); glider.position.y = 1.35; glider.visible = false; hats.vento.add(glider); hats.vento.userData.glider = glider;
    hats.terra = new T.Group(); const helm = new T.Mesh(new T.SphereGeometry(.4, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2.4), lam({ color: '#c08a4a' })); helm.position.y = .58; hats.terra.add(helm); const lampH = new T.Mesh(new T.CylinderGeometry(.09, .09, .1, 6), basic('#fff6b0')); lampH.rotation.z = Math.PI / 2; lampH.position.set(.38, .78, 0); hats.terra.add(lampH);
    hats.martelo = new T.Group(); const mcap = new T.Mesh(new T.CylinderGeometry(.22, .3, .3, 8), lam({ color: '#5a3a2a' })); mcap.position.y = .95; hats.martelo.add(mcap);
    const ham = new T.Group(); const mh = new T.Mesh(new T.CylinderGeometry(.04, .04, .7, 4), lam({ color: '#4a3020' })); mh.position.y = .35; ham.add(mh); const mb = new T.Mesh(new T.CylinderGeometry(.14, .26, .32, 8), new T.MeshLambertMaterial({ color: '#c9902a', emissive: '#3a2000', flatShading: true })); mb.position.y = .78; ham.add(mb);
    ham.position.set(0, .45, .5); hats.martelo.add(ham); hats.martelo.userData.ham = ham;
    hats.vela = new T.Group(); const vw = new T.Mesh(new T.CylinderGeometry(.12, .14, .35, 7), lam({ color: '#f4ead2' })); vw.position.y = 1; hats.vela.add(vw);
    const vf = new T.Mesh(new T.ConeGeometry(.12, .32, 6), basic('#ffb03a')); vf.position.y = 1.32; hats.vela.add(vf); hats.vela.userData.flame = vf;
    const vl = new T.PointLight('#ffb05a', 0, 9, 1.4); vl.position.y = 1.4; hats.vela.add(vl); hats.vela.userData.light = vl;
    const halo = new T.Mesh(new T.RingGeometry(6.2, 6.5, 40), basic('#ffcf6a', { transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false })); halo.rotation.x = -Math.PI / 2; halo.position.y = .05; halo.visible = false; g.add(halo);
    hats.espelho = new T.Group(); const circ = new T.Mesh(new T.TorusGeometry(.3, .05, 4, 14), lam({ color: '#c8d0e0' })); circ.rotation.x = Math.PI / 2; circ.position.y = .9; hats.espelho.add(circ);
    const gemE = new T.Mesh(new T.OctahedronGeometry(.09, 0), basic('#ff9ad8')); gemE.position.set(.3, .92, 0); hats.espelho.add(gemE);
    const shield = new T.Mesh(new T.CircleGeometry(.6, 16), new T.MeshLambertMaterial({ color: '#e8f4ff', emissive: '#6a8aff', emissiveIntensity: .8, transparent: true, opacity: .7, side: T.DoubleSide })); shield.position.set(.75, .5, 0); shield.rotation.y = Math.PI / 2; shield.visible = false; inner.add(shield);
    for (const h of Object.values(hats)) { h.visible = false; inner.add(h); }
    const mound = new T.Group(); const mm = new T.Mesh(new T.SphereGeometry(.55, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), lam({ color: '#6a4a2a' })); mound.add(mm); for (let k = 0; k < 5; k++) { const cl = new T.Mesh(new T.DodecahedronGeometry(.12, 0), lam({ color: '#4a3020' })); cl.position.set(Math.cos(k) * .5, .1, Math.sin(k * 2) * .5); mound.add(cl); } mound.visible = false; g.add(mound);
    const rock = new T.Mesh(new T.DodecahedronGeometry(.55, 0), lam({ color: '#7a7688' })); rock.position.y = .5; rock.visible = false; g.add(rock);
    const bubble = new T.Mesh(new T.SphereGeometry(.75, 12, 8), new T.MeshBasicMaterial({ color: '#c8e8ff', transparent: true, opacity: .3 })); bubble.position.y = .5; bubble.visible = false; g.add(bubble);
    const tag = new T.Sprite(new T.SpriteMaterial({ map: labelTex(i ? 'J2' : 'J1', c.body), transparent: true, depthTest: false })); tag.scale.set(.8, .2, 1); tag.position.y = 1.55; g.add(tag);
    const shadow = blob(); dyn.add(shadow);
    dyn.add(g);
    return { g, inner, body, eyes, mouth, feet, arms, hats, rock, bubble, tag, shadow, i, mound, halo, shield };
  }
  function blob() { const s = new T.Mesh(new T.CircleGeometry(.45, 12), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .38, depthWrite: false })); s.rotation.x = -Math.PI / 2; return s; }
  // personagens que conversam (não lutam)
  function makeNpcMesh(kind) {
    const g = new T.Group();
    const eye = (x, y, z, col = '#fff') => { const e = new T.Mesh(new T.SphereGeometry(.07, 5, 4), basic(col)); e.position.set(x, y, z); g.add(e); };
    if (kind === 'cavaleiro') {
      const steel = new T.MeshLambertMaterial({ color: '#7a86a8', emissive: '#1a2240', flatShading: true }), gold = lam({ color: '#c9a03a' });
      const torso = new T.Mesh(new T.BoxGeometry(.75, .9, .85), steel); torso.position.y = 1.15; g.add(torso);
      const belt = new T.Mesh(new T.BoxGeometry(.8, .12, .9), gold); belt.position.y = .75; g.add(belt);
      for (const sd of [-1, 1]) { const leg = new T.Mesh(new T.BoxGeometry(.28, .7, .28), steel); leg.position.set(0, .35, sd * .22); g.add(leg); const sh = new T.Mesh(new T.SphereGeometry(.26, 7, 5), steel); sh.position.set(0, 1.55, sd * .52); g.add(sh); const arm = new T.Mesh(new T.BoxGeometry(.22, .7, .22), steel); arm.position.set(0, 1.1, sd * .55); g.add(arm); }
      const helm = new T.Mesh(new T.CylinderGeometry(.34, .38, .6, 8), steel); helm.position.y = 1.9; g.add(helm);
      const slit = new T.Mesh(new T.BoxGeometry(.02, .07, .4), basic('#7ad1ff')); slit.position.set(.37, 1.95, 0); g.add(slit);
      const plume = new T.Mesh(new T.ConeGeometry(.12, .8, 5), lam({ color: '#3a6ad8' })); plume.position.set(-.1, 2.5, 0); plume.rotation.z = .5; g.add(plume);
      const cape = new T.Mesh(new T.PlaneGeometry(.9, 1.3), lam({ color: '#2a3a8a', side: T.DoubleSide })); cape.position.set(-.45, 1.05, 0); cape.rotation.y = Math.PI / 2; g.add(cape);
      const sw = new T.Mesh(new T.BoxGeometry(.08, 1.3, .1), lam({ color: '#dfe8f4' })); sw.position.set(.5, .7, .5); g.add(sw);
    } else if (kind === 'bruxa') {
      const robe = lam({ color: '#3a6a4a' });
      const body = new T.Mesh(new T.ConeGeometry(.65, 1.5, 8), robe); body.position.y = .75; g.add(body);
      const head = new T.Mesh(new T.SphereGeometry(.34, 9, 7), lam({ color: '#a8d8a0' })); head.position.y = 1.65; g.add(head);
      const nose = new T.Mesh(new T.ConeGeometry(.07, .3, 4), lam({ color: '#8ac080' })); nose.position.set(.38, 1.62, 0); nose.rotation.z = -Math.PI / 2; g.add(nose);
      eye(.3, 1.75, .12, '#ffe14a'); eye(.3, 1.75, -.12, '#ffe14a');
      const brim = new T.Mesh(new T.CylinderGeometry(.7, .7, .05, 12), lam({ color: '#1a2a2a' })); brim.position.y = 1.92; g.add(brim);
      const hat = new T.Mesh(new T.ConeGeometry(.38, 1.1, 8), lam({ color: '#1a2a2a' })); hat.position.set(-.08, 2.45, 0); hat.rotation.z = .25; g.add(hat);
      const lamp = new T.Mesh(new T.OctahedronGeometry(.16, 0), basic('#9affc8')); lamp.position.set(.45, 1, .45); g.add(lamp);
      const li = new T.PointLight('#9affc8', 1.5, 6, 1.5); li.position.set(.45, 1.2, .45); g.add(li);
    } else if (kind === 'princesa') {
      const dress = new T.Mesh(new T.ConeGeometry(.55, 1.1, 10), new T.MeshLambertMaterial({ color: '#ff9ad0', emissive: '#6a2a4a', fog: false, flatShading: true })); dress.position.y = .55; g.add(dress);
      const head = new T.Mesh(new T.SphereGeometry(.3, 9, 7), new T.MeshLambertMaterial({ color: '#ffe0c8', emissive: '#4a3020', fog: false })); head.position.y = 1.35; g.add(head);
      const hair = new T.Mesh(new T.SphereGeometry(.33, 9, 7, Math.PI * .6, Math.PI * 1.4), new T.MeshLambertMaterial({ color: '#f2d060', emissive: '#4a3a00', fog: false, side: T.DoubleSide })); hair.position.set(-.03, 1.4, 0); g.add(hair);
      const crown = new T.Mesh(new T.CylinderGeometry(.16, .2, .14, 5, 1, true), basic('#ffe14a', { fog: false })); crown.position.y = 1.68; g.add(crown);
      eye(.27, 1.38, .1, '#2a1a3a'); eye(.27, 1.38, -.1, '#2a1a3a');
    }
    return g;
  }
  const bangTex = canvasTex(64, 64, q => { q.fillStyle = '#ff3a3a'; q.beginPath(); q.arc(32, 32, 28, 0, 7); q.fill(); q.fillStyle = '#fff'; q.font = 'bold 44px sans-serif'; q.textAlign = 'center'; q.fillText('!', 32, 48); }, false);
  function makeEnemy(t) {
    const g = new T.Group(), inner = new T.Group(); g.add(inner); const d = ENEMY[t];
    const eyesW = (y, x, sep, col = '#fff') => { for (const s of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(.08, 5, 4), basic(col)); e.position.set(x, y, s * sep); inner.add(e); } };
    if (t === 'sombra') {
      const dark = new T.MeshLambertMaterial({ color: '#1a1222', emissive: '#2a1040', flatShading: true });
      const b = new T.Mesh(new T.SphereGeometry(.45, 9, 7), dark); b.position.y = .45; b.scale.y = .95; inner.add(b);
      for (let k = 0; k < 5; k++) { const dr = new T.Mesh(new T.ConeGeometry(.12, .3, 4), dark); const a = k / 5 * Math.PI * 2; dr.position.set(Math.cos(a) * .33, .08, Math.sin(a) * .33); dr.rotation.x = Math.PI; inner.add(dr); }
      const cap = new T.Mesh(new T.ConeGeometry(.3, .7, 6), lam({ color: '#4a3a8a' })); cap.position.set(-.08, .95, 0); cap.rotation.z = .7; inner.add(cap);
      const pom = new T.Mesh(new T.SphereGeometry(.09, 5, 4), basic('#f2ecff')); pom.position.set(-.4, 1.12, 0); inner.add(pom);
      const mouthE = new T.Mesh(new T.BoxGeometry(.02, .08, .22), basic('#ff4a6a')); mouthE.position.set(.43, .32, 0); inner.add(mouthE);
      eyesW(.55, .38, .14, '#ff4a6a');
    }
    else if (t === 'brasa') {
      const wax = new T.Mesh(new T.CylinderGeometry(.3, .34, .75, 8), lam({ color: '#f0e4cc' })); wax.position.y = .38; inner.add(wax);
      for (let k = 0; k < 4; k++) { const dr = new T.Mesh(new T.CapsuleGeometry(.05, .2, 2, 4), lam({ color: '#f8eedc' })); const a = k * 1.6; dr.position.set(Math.cos(a) * .3, .6 - (k % 2) * .15, Math.sin(a) * .3); inner.add(dr); }
      const wick = new T.Mesh(new T.CylinderGeometry(.02, .02, .14, 3), basic('#2a1a10')); wick.position.y = .82; inner.add(wick);
      const f = new T.Mesh(new T.ConeGeometry(.2, .5, 6), basic('#ffb03a')); f.position.y = 1.1; inner.add(f); inner.userData.flame = f;
      const core = new T.Mesh(new T.ConeGeometry(.1, .25, 5), basic('#fff6c0')); core.position.y = 1.02; inner.add(core);
      eyesW(.5, .3, .11, '#2a1a10');
    }
    else if (t === 'geada') {
      const b = new T.Mesh(new T.IcosahedronGeometry(.36, 0), new T.MeshLambertMaterial({ color: '#dff6ff', emissive: '#4a9ac8', emissiveIntensity: .45, flatShading: true })); b.position.y = .45; inner.add(b);
      for (let k = 0; k < 6; k++) { const sp = new T.Mesh(new T.BoxGeometry(.06, .5, .06), basic('#bfefff')); const a = k / 6 * Math.PI * 2; sp.position.set(0, .45 + Math.cos(a) * .42, Math.sin(a) * .42); sp.rotation.x = a; inner.add(sp); }
      const sc = new T.Mesh(new T.TorusGeometry(.32, .07, 4, 10), lam({ color: '#c83a5a' })); sc.position.y = .2; sc.rotation.x = Math.PI / 2; inner.add(sc);
      eyesW(.52, .32, .11, '#1a3a5a');
    }
    else if (t === 'broto') {
      const leafM = new T.MeshLambertMaterial({ color: '#cfeeff', transparent: true, opacity: .8, side: T.DoubleSide, flatShading: true });
      const body = new T.Mesh(new T.SphereGeometry(.28, 7, 5), lam({ color: '#eaf8ff' })); body.position.y = .35; inner.add(body);
      const wings = []; for (const s of [-1, 1]) { const w = new T.Mesh(new T.CircleGeometry(.45, 5), leafM); w.scale.set(.5, 1, 1); w.rotation.x = s * 1.1; w.position.set(0, .45, s * .4); inner.add(w); wings.push(w); }
      inner.userData.wings = wings; const sprout = new T.Mesh(new T.TorusGeometry(.16, .03, 4, 14, Math.PI * 1.4), basic('#ffffff')); sprout.rotation.x = Math.PI / 2; sprout.position.y = .7; inner.add(sprout);
      eyesW(.4, .24, .1, '#2a3a5a');
    }
    else if (t === 'toupeira') {
      const fur = lam({ color: '#5a3e30' });
      const b = new T.Mesh(new T.SphereGeometry(.42, 8, 6), fur); b.position.y = .4; b.scale.set(1.2, .9, 1); inner.add(b);
      const nose = new T.Mesh(new T.SphereGeometry(.1, 5, 4), basic('#ff8aa8')); nose.position.set(.5, .42, 0); inner.add(nose);
      for (const s of [-1, 1]) { const claw = new T.Mesh(new T.BoxGeometry(.2, .08, .2), lam({ color: '#e8d8c8' })); claw.position.set(.35, .15, s * .3); inner.add(claw); }
      const helmet = new T.Mesh(new T.SphereGeometry(.3, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2.4), lam({ color: '#e0b03a' })); helmet.position.y = .68; inner.add(helmet);
      const lampT = new T.Mesh(new T.SphereGeometry(.07, 4, 3), basic('#fff6b0')); lampT.position.set(.25, .8, 0); inner.add(lampT);
      eyesW(.55, .36, .12, '#1a1010');
      const mound = new T.Mesh(new T.SphereGeometry(.5, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), lam({ color: '#6a4a2a' })); mound.visible = false; g.add(mound); g.userData.mound = mound;
    }
    else if (t === 'rocha') { const b = new T.Mesh(new T.DodecahedronGeometry(.55, 0), lam({ color: '#7a7688' })); b.position.y = .5; inner.add(b); eyesW(.6, .45, .17, '#ffe14a'); }
    else if (t === 'cavaleiro') {
      const metal = lam({ color: '#3a3448' }); const torso = new T.Mesh(new T.BoxGeometry(.5, .6, .6), metal); torso.position.y = .7; inner.add(torso);
      const helm = new T.Mesh(new T.CylinderGeometry(.24, .28, .45, 6), metal); helm.position.y = 1.2; inner.add(helm); eyesW(1.22, .25, .09, '#7ad1ff');
      const plume = new T.Mesh(new T.ConeGeometry(.08, .5, 4), lam({ color: '#8a1a3a' })); plume.position.y = 1.6; inner.add(plume);
      for (const s of [-1, 1]) { const leg = new T.Mesh(new T.BoxGeometry(.18, .4, .18), metal); leg.position.set(0, .2, s * .15); inner.add(leg); }
      const sw = new T.Mesh(new T.BoxGeometry(.9, .06, .06), lam({ color: '#c8d0e0' })); sw.position.set(.5, .7, .38); inner.add(sw); inner.userData.sword = sw;
    } else if (t === 'faisca') { const b = new T.Mesh(new T.IcosahedronGeometry(.38, 0), new T.MeshLambertMaterial({ color: '#ffe14a', emissive: '#a08a00', flatShading: true })); b.position.y = .4; inner.add(b); for (let k = 0; k < 6; k++) { const sp = new T.Mesh(new T.ConeGeometry(.07, .3, 4), basic('#fff6b0')); const a = k / 6 * Math.PI * 2; sp.position.set(Math.cos(a) * .45, .4, Math.sin(a) * .45); sp.rotation.z = -Math.PI / 2; sp.rotation.y = -a; inner.add(sp); } eyesW(.45, .33, .12, '#2a1a00'); }
    else if (t === 'morcego') { const b = new T.Mesh(new T.SphereGeometry(.3, 7, 5), lam({ color: '#4a2a6a' })); b.position.y = .3; inner.add(b); const wings = []; for (const s of [-1, 1]) { const w = new T.Mesh(new T.ConeGeometry(.35, .9, 3), lam({ color: '#2a1840' })); w.rotation.x = s * Math.PI / 2; w.position.set(0, .35, s * .55); inner.add(w); wings.push(w); } inner.userData.wings = wings; eyesW(.38, .25, .1, '#ff4a4a'); }
    else if (t === 'lobo') {
      const wax = new T.MeshLambertMaterial({ color: '#eadcc0', emissive: '#3a2a10', emissiveIntensity: .3, flatShading: true });
      const body = new T.Mesh(new T.BoxGeometry(.95, .45, .45), wax); body.position.y = .55; inner.add(body);
      const chest = new T.Mesh(new T.SphereGeometry(.3, 7, 5), wax); chest.position.set(.35, .62, 0); inner.add(chest);
      const head = new T.Group(); head.position.set(.6, .85, 0); inner.add(head);
      const skull = new T.Mesh(new T.BoxGeometry(.38, .32, .34), wax); head.add(skull);
      const snout = new T.Mesh(new T.BoxGeometry(.3, .16, .2), wax); snout.position.set(.28, -.06, 0); head.add(snout);
      const nose = new T.Mesh(new T.BoxGeometry(.06, .07, .08), basic('#2a1a10')); nose.position.set(.44, -.02, 0); head.add(nose);
      for (const sd of [-1, 1]) { const ear = new T.Mesh(new T.ConeGeometry(.08, .22, 4), wax); ear.position.set(-.05, .24, sd * .11); head.add(ear); const ey = new T.Mesh(new T.SphereGeometry(.05, 4, 3), basic('#ff3a3a')); ey.position.set(.19, .06, sd * .1); head.add(ey); }
      const legs = []; for (const [lx, lz] of [[.32, .16], [.32, -.16], [-.32, .16], [-.32, -.16]]) { const l = new T.Mesh(new T.BoxGeometry(.12, .38, .12), wax); l.position.set(lx, .19, lz); inner.add(l); legs.push(l); }
      const tail = new T.Mesh(new T.ConeGeometry(.08, .45, 4), wax); tail.position.set(-.6, .7, 0); tail.rotation.z = 1.1; inner.add(tail);
      for (let k = 0; k < 4; k++) { const dr = new T.Mesh(new T.CapsuleGeometry(.04, .14, 2, 4), wax); dr.position.set(-.3 + k * .2, .3, (k % 2 ? 1 : -1) * .23); inner.add(dr); }
      const wick = new T.Mesh(new T.ConeGeometry(.07, .22, 5), basic('#ffb03a')); wick.position.set(-.15, .88, 0); inner.add(wick); inner.userData.flame = wick;
      inner.userData.legs = legs; inner.userData.head = head;
    } else if (t === 'sineiro') {
      const robe = lam({ color: '#5a3a2a' }), bronze = new T.MeshLambertMaterial({ color: '#c9902a', emissive: '#3a2000', flatShading: true });
      const body = new T.Mesh(new T.CylinderGeometry(.45, .6, 1, 8), robe); body.position.y = .5; inner.add(body);
      const belly = new T.Mesh(new T.SphereGeometry(.5, 8, 6), robe); belly.position.set(.05, .75, 0); belly.scale.set(1, .9, 1); inner.add(belly);
      const hood = new T.Mesh(new T.ConeGeometry(.42, .7, 8), lam({ color: '#3a2418' })); hood.position.y = 1.45; inner.add(hood);
      const face = new T.Mesh(new T.SphereGeometry(.26, 7, 5), lam({ color: '#1a1010' })); face.position.set(.18, 1.18, 0); inner.add(face);
      eyesW(1.2, .38, .09, '#ffcf3a');
      const arm = new T.Group(); arm.position.set(.1, 1, .5); inner.add(arm);
      const handle = new T.Mesh(new T.CylinderGeometry(.05, .05, 1.1, 4), lam({ color: '#4a3020' })); handle.position.y = .45; arm.add(handle);
      const hb = new T.Mesh(new T.CylinderGeometry(.18, .35, .45, 8), bronze); hb.position.y = 1.05; arm.add(hb);
      inner.userData.hammer = arm;
      for (const sd of [-1, 1]) { const ft = new T.Mesh(new T.BoxGeometry(.3, .14, .22), lam({ color: '#2a1a10' })); ft.position.set(.12, .07, sd * .22); inner.add(ft); }
    } else if (t === 'pavio') {
      const wax = lam({ color: '#f4ead2' });
      const c = new T.Mesh(new T.CylinderGeometry(.16, .2, .5, 7), wax); c.position.y = .25; inner.add(c);
      const f = new T.Mesh(new T.ConeGeometry(.22, .6, 6), basic('#ff8a2a')); f.position.y = .8; inner.add(f); inner.userData.flame = f;
      const core = new T.Mesh(new T.ConeGeometry(.1, .3, 5), basic('#fff2b0')); core.position.y = .66; inner.add(core);
      const wings = []; for (const sd of [-1, 1]) { const w = new T.Mesh(new T.CircleGeometry(.3, 5), new T.MeshLambertMaterial({ color: '#d8c8b0', transparent: true, opacity: .7, side: T.DoubleSide })); w.position.set(0, .35, sd * .3); w.rotation.x = sd * 1.2; inner.add(w); wings.push(w); }
      inner.userData.wings = wings; eyesW(.3, .19, .07, '#2a1a10');
      const li = new T.PointLight('#ff9a3a', 1.4, 5, 1.6); li.position.y = .8; inner.add(li);
    } else if (t === 'reflexo') {
      const frame = lam({ color: '#5a3a8a' }), glass = new T.MeshLambertMaterial({ color: '#dfe8ff', emissive: '#4a5a8a', emissiveIntensity: .6, flatShading: true });
      const mirror = new T.Mesh(new T.BoxGeometry(.1, 1.1, .75), glass); mirror.position.set(.05, .85, 0); inner.add(mirror);
      const fr = new T.Mesh(new T.BoxGeometry(.08, 1.25, .9), frame); fr.position.set(0, .85, 0); inner.add(fr);
      const top = new T.Mesh(new T.ConeGeometry(.3, .35, 4), frame); top.position.y = 1.6; inner.add(top);
      for (const sd of [-1, 1]) { const leg = new T.Mesh(new T.CylinderGeometry(.04, .05, .35, 4), frame); leg.position.set(0, .15, sd * .25); inner.add(leg); }
      eyesW(1.05, .12, .14, '#ff4ad8'); inner.userData.glass = glass;
    } else if (t === 'gosma' || t === 'gosminha') {
      const gm = new T.MeshLambertMaterial({ color: t === 'gosma' ? '#7a4ad8' : '#9a7aff', emissive: '#2a1060', emissiveIntensity: .5, transparent: true, opacity: .85, flatShading: true });
      const b = new T.Mesh(new T.SphereGeometry(.55, 10, 7, 0, Math.PI * 2, 0, Math.PI / 1.7), gm); inner.add(b);
      const core = new T.Mesh(new T.IcosahedronGeometry(.16, 0), basic('#ffe14a')); core.position.y = .2; inner.add(core);
      eyesW(.32, .4, .15, '#fff'); for (const sd of [-1, 1]) { const pu = new T.Mesh(new T.SphereGeometry(.04, 4, 3), basic('#1a0a2a')); pu.position.set(.47, .32, sd * .15); inner.add(pu); }
      inner.userData.slime = true;
    } else if (t === 'gatuno') {
      const cloak = lam({ color: '#2a1a3a' });
      const body = new T.Mesh(new T.ConeGeometry(.42, 1, 7), cloak); body.position.y = .5; inner.add(body);
      const head = new T.Mesh(new T.SphereGeometry(.3, 8, 6), cloak); head.position.y = 1.08; inner.add(head);
      const hoodT = new T.Mesh(new T.ConeGeometry(.2, .4, 5), cloak); hoodT.position.set(-.15, 1.35, 0); hoodT.rotation.z = .9; inner.add(hoodT);
      const mask = new T.Mesh(new T.BoxGeometry(.06, .12, .5), basic('#c82a5a')); mask.position.set(.27, 1.1, 0); inner.add(mask);
      eyesW(1.1, .31, .11, '#ffe14a');
      const sack = new T.Mesh(new T.SphereGeometry(.28, 7, 5), lam({ color: '#8a6a3a' })); sack.position.set(-.35, .75, 0); inner.add(sack);
      const loot = new T.Mesh(new T.OctahedronGeometry(.2, 0), basic('#fff')); loot.position.set(-.35, 1.15, 0); loot.visible = false; inner.add(loot); inner.userData.loot = loot;
    } else if (t === 'arqueiro') {
      const bone = lam({ color: '#d8d0c0' }), hoodM = lam({ color: '#2a4a2a' });
      const torso = new T.Mesh(new T.BoxGeometry(.38, .55, .45), hoodM); torso.position.y = .75; inner.add(torso);
      const skull = new T.Mesh(new T.SphereGeometry(.24, 7, 5), bone); skull.position.y = 1.25; inner.add(skull);
      const hood = new T.Mesh(new T.ConeGeometry(.32, .55, 6), hoodM); hood.position.set(-.05, 1.42, 0); inner.add(hood);
      eyesW(1.27, .2, .08, '#7affb0');
      for (const sd of [-1, 1]) { const leg = new T.Mesh(new T.BoxGeometry(.1, .5, .1), bone); leg.position.set(0, .25, sd * .13); inner.add(leg); }
      const bow = new T.Mesh(new T.TorusGeometry(.5, .04, 4, 14, Math.PI), lam({ color: '#6a4a2a' })); bow.position.set(.35, .85, 0); bow.rotation.set(Math.PI / 2, 0, -Math.PI / 2); inner.add(bow);
      const aim = new T.Mesh(new T.BoxGeometry(12, .04, .04), basic('#ff3a3a', { transparent: true, opacity: 0, depthWrite: false })); aim.position.set(6.4, .85, 0); inner.add(aim); inner.userData.aim = aim;
    }
    // avisos: "!" quando te vê, anel vermelho no chão antes de atacar, estrelinhas quando tonto
    const bang = new T.Sprite(new T.SpriteMaterial({ map: bangTex, transparent: true, depthTest: false })); bang.scale.set(.5, .5, 1); bang.position.y = (d?.h || 1) + 1; bang.visible = false; g.add(bang);
    const teleR = new T.Mesh(new T.RingGeometry(.55, .8, 18), basic('#ff3a3a', { transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })); teleR.rotation.x = -Math.PI / 2; teleR.position.y = .06; g.add(teleR);
    const stars = new T.Group(); for (let k = 0; k < 3; k++) { const st = new T.Mesh(new T.OctahedronGeometry(.09, 0), basic('#ffe14a')); const a = k / 3 * Math.PI * 2; st.position.set(Math.cos(a) * .35, 0, Math.sin(a) * .35); stars.add(st); }
    stars.position.y = (d?.h || 1) + .35; stars.visible = false; g.add(stars);
    const shadow = blob(); shadow.scale.setScalar(d.r * 2); dyn.add(shadow); dyn.add(g);
    return { g, inner, shadow, t, bang, teleR, stars };
  }
  function makeEclipse() {
    const g = new T.Group(), body = new T.Group(); g.add(body);
    const steel = new T.MeshLambertMaterial({ color: '#2a2838', emissive: '#0a0818', flatShading: true }), gold = new T.MeshLambertMaterial({ color: '#c9a03a', emissive: '#3a2a00', flatShading: true });
    const legs = []; for (const sd of [-1, 1]) { const l = new T.Group(); l.position.set(0, 1.3, sd * .55); body.add(l); const th = new T.Mesh(new T.BoxGeometry(.6, 1.3, .55), steel); th.position.y = -.65; l.add(th); const bt = new T.Mesh(new T.BoxGeometry(.9, .35, .65), steel); bt.position.set(.12, -1.15, 0); l.add(bt); legs.push(l); }
    const torso = new T.Mesh(new T.BoxGeometry(1.3, 1.6, 1.8), steel); torso.position.y = 2.2; body.add(torso);
    const plate = new T.Mesh(new T.BoxGeometry(.1, 1.2, 1.2), gold); plate.position.set(.66, 2.3, 0); body.add(plate);
    const moonE = new T.Mesh(new T.CircleGeometry(.4, 14, -Math.PI / 2, Math.PI), basic('#ffe39a')); moonE.position.set(.72, 2.4, 0); moonE.rotation.y = Math.PI / 2; body.add(moonE);
    const belt = new T.Mesh(new T.BoxGeometry(1.4, .22, 1.9), gold); belt.position.y = 1.45; body.add(belt);
    const arms = []; for (const sd of [-1, 1]) { const sh = new T.Group(); sh.position.set(0, 2.8, sd * 1.15); body.add(sh); const pa = new T.Mesh(new T.SphereGeometry(.55, 8, 6), steel); sh.add(pa); const sp = new T.Mesh(new T.ConeGeometry(.15, .5, 4), gold); sp.position.y = .55; sh.add(sp); const ar = new T.Mesh(new T.BoxGeometry(.42, 1.3, .42), steel); ar.position.y = -.85; sh.add(ar); const fist = new T.Mesh(new T.BoxGeometry(.6, .55, .6), gold); fist.position.y = -1.65; sh.add(fist); arms.push(sh); }
    const head = new T.Group(); head.position.y = 3.35; body.add(head);
    const helm = new T.Mesh(new T.CylinderGeometry(.55, .62, .95, 8), steel); helm.position.y = .4; head.add(helm);
    const eyeM = basic('#ff4a3a'); const slit = new T.Mesh(new T.BoxGeometry(.05, .12, .75), eyeM); slit.position.set(.6, .45, 0); head.add(slit);
    const crest = new T.Mesh(new T.TorusGeometry(.5, .1, 5, 14, Math.PI * 1.2), gold); crest.position.y = 1.1; crest.rotation.z = Math.PI * .9; head.add(crest);
    const cape = new T.Mesh(new T.PlaneGeometry(2, 3), lam({ color: '#3a1a5a', side: T.DoubleSide })); cape.position.set(-.75, 1.9, 0); cape.rotation.y = Math.PI / 2; cape.rotation.x = .05; body.add(cape);
    const zz = new T.Sprite(new T.SpriteMaterial({ map: labelTex('Z z z', '#bfd8ff'), transparent: true })); zz.scale.set(2.2, .55, 1); zz.position.y = 5; zz.visible = false; g.add(zz);
    const shadow = blob(); shadow.scale.setScalar(3.2); dyn.add(shadow); dyn.add(g);
    return { g, body, legs, arms, head, eyeM, steel, zz, shadow, eclipse: true };
  }
  function makeBoss() {
    const g = new T.Group();
    const moon = new T.Mesh(new T.SphereGeometry(2.4, 18, 14), new T.MeshLambertMaterial({ color: '#f0e2a8', emissive: '#7a6a3a', emissiveIntensity: .5, flatShading: true })); g.add(moon);
    const face = new T.Mesh(new T.SphereGeometry(2.43, 16, 12, Math.PI - .85, 1.7, Math.PI / 2 - .85, 1.7), new T.MeshBasicMaterial({ map: faceTex('fomeG'), transparent: true })); g.add(face);
    const crown = new T.Group(), gold = new T.MeshLambertMaterial({ color: '#e0b03a', emissive: '#6a4a00', flatShading: true });
    const band = new T.Mesh(new T.CylinderGeometry(1.3, 1.4, .5, 8, 1, true), gold); crown.add(band);
    for (let k = 0; k < 8; k++) { const c = new T.Mesh(new T.ConeGeometry(.25, .8, 4), gold); const a = k / 8 * Math.PI * 2; c.position.set(Math.cos(a) * 1.3, .6, Math.sin(a) * 1.3); crown.add(c); }
    crown.position.y = 2.3; crown.rotation.z = -.25; g.add(crown);
    const shadow = blob(); shadow.scale.setScalar(4.5); dyn.add(shadow); dyn.add(g);
    const light = new T.PointLight('#ffe8a0', 3, 16, 1.4); g.add(light);
    return { g, moon, face, shadow };
  }
  const itemGeo = { gem: new T.OctahedronGeometry(.28, 0), food: new T.SphereGeometry(.26, 8, 6), fita: new T.BoxGeometry(.6, .1, .38), pstar: new T.OctahedronGeometry(.42, 0) };
  function makeItem(it) {
    const g = new T.Group(); let m;
    if (it.k === 'gem') m = new T.Mesh(itemGeo.gem, new T.MeshLambertMaterial({ color: '#ffe14a', emissive: '#a07a00', flatShading: true }));
    else if (it.k === 'food') { m = new T.Mesh(itemGeo.food, new T.MeshLambertMaterial({ color: '#7a5aff', emissive: '#3a1a8a', flatShading: true })); const leaf = new T.Mesh(new T.ConeGeometry(.08, .2, 3), lam({ color: '#3aff9a' })); leaf.position.y = .3; m.add(leaf); }
    else if (it.k === 'fita') { m = new T.Mesh(itemGeo.fita, lam({ color: '#111' })); const lab = new T.Mesh(new T.PlaneGeometry(.4, .2), basic('#f2efe2')); lab.rotation.x = -Math.PI / 2; lab.position.y = .051; m.add(lab); m.rotation.x = .5; const glow = new T.PointLight('#ff3a3a', 1.2, 4); g.add(glow); }
    else { m = new T.Mesh(itemGeo.pstar, new T.MeshLambertMaterial({ color: POWERS[it.pw]?.c || '#fff', emissive: POWERS[it.pw]?.c || '#fff', emissiveIntensity: .6, flatShading: true })); }
    g.add(m); g.userData.m = m; const shadow = blob(); shadow.scale.setScalar(.6); dyn.add(shadow); dyn.add(g);
    return { g, shadow, k: it.k };
  }
  function makeProj(j) {
    let m;
    if (j.k === 'star') { m = new T.Group(); for (let k = 0; k < 5; k++) { const c = new T.Mesh(new T.ConeGeometry(.12, .4, 3), basic('#ffe14a')); const a = k / 5 * Math.PI * 2; c.position.set(0, Math.cos(a) * .2, Math.sin(a) * .2); c.rotation.x = a; m.add(c); } const core = new T.Mesh(new T.SphereGeometry(.16, 6, 4), basic('#fff6c0')); m.add(core); }
    else if (j.k === 'air') m = new T.Mesh(new T.SphereGeometry(.3, 6, 4), basic('#e8f4ff', { transparent: true, opacity: .6 }));
    else if (j.k === 'fire') m = new T.Mesh(new T.IcosahedronGeometry(.28, 0), basic('#ff8a2a'));
    else if (j.k === 'shard') { m = new T.Mesh(new T.OctahedronGeometry(.25, 0), basic('#bfefff')); m.scale.set(1.8, .6, .6); }
    else if (j.k === 'leaf' || j.k === 'leafe') { m = new T.Mesh(new T.TorusGeometry(.28, .05, 4, 16, Math.PI * 1.5), basic(j.k === 'leaf' ? '#eaf8ff' : '#9ab8d8', { transparent: true, opacity: .85 })); m.userData.spin = true; }
    else if (j.k === 'tear') { m = new T.Group(); const d = new T.Mesh(new T.SphereGeometry(.45, 7, 5), new T.MeshLambertMaterial({ color: '#6aa8ff', emissive: '#2a4a9a', flatShading: true })); d.scale.y = 1.4; m.add(d); const mark = new T.Mesh(new T.RingGeometry(.6, .85, 14), basic('#ff3a5a', { transparent: true, opacity: .8, side: T.DoubleSide })); mark.rotation.x = -Math.PI / 2; dyn.add(mark); m.userData.mark = mark; }
    else if (j.k === 'ring') { m = new T.Mesh(new T.TorusGeometry(1, .18, 4, 40), basic('#ffd27a', { transparent: true, opacity: .85 })); m.rotation.x = Math.PI / 2; }
    else if (j.k === 'note') { m = new T.Group(); const h = new T.Mesh(new T.SphereGeometry(.22, 8, 6), basic('#ff9ad8')); h.scale.set(1.3, 1, 1); m.add(h); const st = new T.Mesh(new T.BoxGeometry(.05, .55, .05), basic('#ff9ad8')); st.position.set(.2, .27, 0); m.add(st); const fl = new T.Mesh(new T.BoxGeometry(.2, .06, .05), basic('#ff9ad8')); fl.position.set(.3, .52, 0); m.add(fl); m.userData.face = true; }
    else if (j.k === 'arrow') { m = new T.Group(); const sh = new T.Mesh(new T.BoxGeometry(.8, .04, .04), lam({ color: '#6a4a2a' })); m.add(sh); const tip = new T.Mesh(new T.ConeGeometry(.07, .2, 4), basic('#c8d0e0')); tip.rotation.z = -Math.PI / 2; tip.position.x = .45; m.add(tip); m.userData.aim = true; }
    else if (j.k === 'beam') { m = new T.Group(); const c = new T.Mesh(new T.BoxGeometry(1.2, .14, .14), basic(j.o === -1 ? '#ffe8a0' : '#fff')); m.add(c); const halo = new T.Mesh(new T.BoxGeometry(1.3, .32, .32), basic('#ffcf3a', { transparent: true, opacity: .35, depthWrite: false })); m.add(halo); m.userData.aim = true; }
    else if (j.k === 'wax') { m = new T.Group(); const d = new T.Mesh(new T.SphereGeometry(.22, 6, 5), lam({ color: '#f8eedc' })); d.scale.y = 1.4; m.add(d); const mark = new T.Mesh(new T.RingGeometry(.35, .5, 12), basic('#ff8a3a', { transparent: true, opacity: .7, side: T.DoubleSide })); mark.rotation.x = -Math.PI / 2; dyn.add(mark); m.userData.mark = mark; }
    if (!m) m = new T.Mesh(new T.SphereGeometry(.2, 5, 4), basic('#fff'));
    dyn.add(m); return { g: m, k: j.k };
  }

  // ---------- partículas ----------
  const partGeo = new T.OctahedronGeometry(.12, 0);
  function burst(x, y, z, color, n = 10, speed = 3, life = .6, size = 1) {
    for (let k = 0; k < n; k++) {
      const m = new T.Mesh(partGeo, basic(color, { transparent: true })); m.position.set(x, y, z); m.scale.setScalar(size);
      const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2 - .2;
      particles.push({ m, vx: Math.cos(a) * Math.cos(e) * speed, vy: Math.sin(e) * speed + 1, vz: Math.sin(a) * Math.cos(e) * speed, life, max: life });
      scene.add(m);
    }
  }
  function stepParticles(dt) {
    for (const p of particles) { p.life -= dt; p.vy -= 6 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.material.opacity = Math.max(0, p.life / p.max); p.m.rotation.y += dt * 6; }
    for (let k = particles.length - 1; k >= 0; k--) if (particles[k].life <= 0) { scene.remove(particles[k].m); particles[k].m.material.dispose(); particles.splice(k, 1); }
  }
  function fx(e, G) {
    const y = e.y ?? (G.players[e.who]?.y ?? 0) + .5;
    const at = (c, n, s, l, sz) => burst(e.x ?? 0, y, e.z ?? 0, c, n, s, l, sz);
    switch (e.fx) {
      case 'poof': at('#e8d8ff', 14, 3.5, .5); at('#ffe14a', 6, 2, .7); break;
      case 'hit': at('#ffffff', 6, 3, .3); break;
      case 'copy': at(POWERS[e.v]?.c || '#fff', 20, 4, .8, 1.3); break;
      case 'gulp': at('#c8b8ff', 6, 1.5, .3); break;
      case 'gem': at('#ffe14a', 10, 3, .5); break;
      case 'heal': at('#7affb0', 12, 2.5, .7); break;
      case 'slam': case 'break': at('#9a90a8', 18, 5, .7, 1.4); shake.t = .35; shake.a = .35; break;
      case 'torch': at('#ff9a3a', 14, 3, .7); break;
      case 'melt': at('#bfe8ff', 14, 3, .6); break;
      case 'charge': at('#ffe14a', 16, 4, .5); break;
      case 'cut': at('#c9a86a', 10, 3, .5); break;
      case 'zap': at('#fff6b0', 18, 6, .3); break;
      case 'open': shake.t = .4; shake.a = .15; break;
      case 'hurt': at('#ff5a7a', 8, 3, .4); shake.t = .2; shake.a = .2; break;
      case 'boom': at('#6aa8ff', 14, 4, .5); shake.t = .2; shake.a = .25; break;
      case 'bosshit': burst(G.boss?.x ?? 0, (G.boss?.y ?? 4), G.boss?.z ?? 0, '#fff2a0', 12, 5, .5, 1.5); break;
      case 'bossdie': for (let k = 0; k < 4; k++) burst(G.boss?.x ?? 0, (G.boss?.y ?? 4), G.boss?.z ?? 0, ['#ffe14a', '#ff7ab0', '#b58cff', '#7ad1ff'][k], 20, 7, 1.4, 1.6); shake.t = 1.2; shake.a = .5; break;
      case 'clear': for (const p of G.players) burst(p.x, p.y + 1, p.z, '#ffe14a', 24, 5, 1, 1.2); break;
      case 'ring': shake.t = .3; shake.a = .3; break;
      case 'freeze': at('#e8faff', 4, 1.5, .4); break;
      case 'chip': at(e.v === 'chama' ? '#d8e8ff' : e.v === 'nevoa' ? '#b58cff' : e.v === 'espinhos' ? '#3a6a3a' : '#ffe8c8', 3, 2.5, .35); break;
      case 'steam': at('#e8eef8', 26, 3, 1.1, 1.6); shake.t = .3; shake.a = .15; break;
      case 'cutwall': at('#3a6a3a', 20, 4, .6, 1.2); break;
      case 'clearfog': at('#b58cff', 26, 5, .9, 1.4); break;
      case 'gust': at('#eaf8ff', 8, 5, .4); break;
      case 'dig': case 'pop': at('#6a4a2a', 14, 3.5, .5, 1.1); break;
      case 'splash': at('#5a9ac8', 16, 4, .6); break;
      case 'respawn': at('#e8d8ff', 12, 2, .6); break;
      case 'mill': at('#ffe14a', 8, 2, .5); break;
      case 'dash': at('#ffffff', 8, 3, .3); break;
      case 'pound': at('#c8b8ff', 10, 4, .4); break;
      case 'mantle': at('#e8d8ff', 5, 2, .3); break;
      case 'hammer': at('#c9902a', 8, 3, .4); break;
      case 'mirror': at('#e8f4ff', 10, 3, .4); break;
      case 'reflect': at('#fff6b0', 14, 5, .4); break;
      case 'steal': at('#b58cff', 14, 4, .6); break;
      case 'resist': at('#9a90a8', 6, 3, .3); break;
      case 'stun': at('#ffe14a', 8, 2, .5); break;
      case 'bell': at('#ffd27a', 14, 3, .9, 1.2); break;
      case 'bellslam': case 'stomp': at('#9a90a8', 20, 6, .7, 1.4); shake.t = .4; shake.a = .4; break;
      case 'lunge': case 'roll': case 'swoop': at('#d8c8b0', 6, 2, .3); break;
      case 'bonk': at('#ffffff', 6, 3, .3); shake.t = .12; shake.a = .12; break;
      case 'splinter': at('#8a5a30', 18, 5, .6, 1.2); break;
      case 'waxsplat': at('#f8eedc', 10, 3, .5); break;
      case 'notes': at('#ff9ad8', 10, 3, .6); break;
      case 'raise': at('#ff5a3a', 8, 2, .6); break;
      case 'spawn': at('#5a2a7a', 16, 3, .7, 1.2); break;
    }
  }

  // ---------- chão abaixo (para sombras) ----------
  function floorBelow(list, x, z, y) {
    let best = -50;
    for (const s of list) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.y1 <= y + .05 && s.y1 > best) best = s.y1;
    return best;
  }
  const smooth = (obj, key, target, k) => { obj[key] = obj[key] == null || Math.abs(obj[key] - target) > 6 ? target : obj[key] + (target - obj[key]) * k; return obj[key]; };
  const angLerp = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

  const camPos = new T.Vector3(0, 8, 12), camLook = new T.Vector3();
  let cine = null;
  // câmera em órbita: yaw 0 = olhando de frente (+z para -z). Zonas da fase (lv.cams) viram a câmera
  // nas curvas; girar à mão (Q/E, mouse, analógico) vale por alguns segundos e depois ela volta a ajudar.
  let camYaw = 0, camYawT = 0, manualT = 0, camDist = 0;
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  function zoneAt(G, x, y, z) {
    for (const c of G.lv.cams || []) if (x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1 && (c.y0 == null || (y >= c.y0 && y <= c.y1))) return c;
    return null;
  }
  function draw(G, dt, now, mine = 0, remoteSmooth = false) {
    if (built !== G.L) buildLevel(G);
    const list = solids(G), t = now / 1000, k = 1 - Math.exp(-dt * 14);
    // objetos
    for (const o of G.obj) {
      const m = objMeshes.get(o.id); if (!m) continue;
      if (o.k === 'gate') { m.position.y = m.userData.base - o.o * m.userData.h * .98; }
      else if (o.k === 'lift' && o.cur) m.position.set(o.cur.x0, o.cur.y0, o.cur.z0);
      else if (o.k === 'bridge' || o.k === 'stairs') { m.visible = o.on || !!o.fall; if (o.on && !m.userData.shown) { m.userData.shown = now; } if (m.userData.shown) { const a = Math.min(1, (now - m.userData.shown) / 500); m.scale.y = a; } }
      else if (o.k === 'crack') m.visible = !o.gone;
      else if (o.k === 'wall') {
        const hp = Math.max(0, o.hp); m.visible = hp > 0;
        if (m.visible) m.scale.set(1, .35 + .65 * hp, .9 + .1 * hp);
        if (m.userData.flames) m.children.forEach(c => { if (c.userData.ph != null) { c.scale.y = 1 + Math.sin(t * 9 + c.userData.ph) * .25; c.position.x = (c.userData.ph % 3 - 1) * .2 + Math.sin(t * 6 + c.userData.ph) * .1; } });
        if (m.userData.fog) m.children.forEach(c => { c.position.x = (c.userData.ph % 3 - 1) * .5 + Math.sin(t * .8 + c.userData.ph) * .4; c.rotation.y = t * .2 + c.userData.ph; });
      }
      else if (o.k === 'water') {
        m.userData.tex.offset.set(t * .03, Math.sin(t * .4) * .05);
        for (const c of o.fz || []) if (!m.userData.cells.has(c)) {
          const bx = o.box.x0 + Math.floor(c / 100) * 1.5, bz = o.box.z0 + (c % 100) * 1.5;
          const tile = new T.Mesh(new T.BoxGeometry(1.48, .5, 1.48), m.userData.cellM); tile.position.set(bx + .75, o.box.y1 - .25, bz + .75); tile.rotation.y = (c % 7) * .02; m.add(tile); m.userData.cells.set(c, tile);
        }
      }
      else if (o.k === 'mill') m.userData.rotor.rotation.x += dt * (o.sp > 0 ? 12 : .4);
      else if (o.k === 'crate') m.position.set(smooth(m.userData, 'x', o.x, k), smooth(m.userData, 'y', o.y, k), smooth(m.userData, 'z', o.z, k));
      else if (o.k === 'plate') { m.userData.glyph.material.color.set(o.on ? '#ffe14a' : '#5a4a7a'); m.children[0].position.y = o.on ? .02 : .08; }
      else if (o.k === 'torch') { const lit = o.lit > 0; m.userData.flame.visible = lit; m.userData.flame.scale.set(1 + Math.sin(t * 17) * .15, 1 + Math.sin(t * 13) * .2, 1); m.userData.light.intensity = lit ? 3 + Math.sin(t * 20) * .4 : 0; if (lit && Math.random() < dt * 8) burst(o.x, o.y + 2.2, o.z, '#ffb03a', 1, .8, .5, .7); }
      else if (o.k === 'crystal') { const on = o.ch > 0; m.userData.c.material.emissive.set(on ? '#ffe14a' : '#1a3a6a'); m.userData.c.rotation.y = t * (on ? 3 : .6); m.userData.c.position.y = 1 + Math.sin(t * 2) * .1; }
      else if (o.k === 'rope') m.userData.rope.visible = !o.cut;
      else if (o.k === 'check') m.userData.lan.material.color.set(o.on ? '#ffcf6a' : '#5a4a6a');
      else if (o.k === 'bell') { const r = Math.min(1, o.rung || 0); m.userData.piv.rotation.x = r > 0 ? Math.sin(t * 13) * .55 * r : m.userData.piv.rotation.x * .9; m.userData.bronze.emissive.set(r > 0 ? '#a06a10' : '#3a2000'); }
      else if (o.k === 'ghost') { const v = Math.min(1, o.vis || 0); m.userData.mat.opacity = .07 + v * .6 + Math.sin(t * 2) * .03; m.userData.mat.emissiveIntensity = .4 + v * .8; }
      else if (o.k === 'receptor') { const on = o.ch > 0; m.userData.cm.emissive.set(on ? '#ffcf3a' : '#2a3a6a'); m.userData.c.rotation.y = t * (on ? 4 : .5); m.userData.ring.rotation.x = t * (on ? 3 : .3); }
      else if (o.k === 'turret') { const warn = (o.tm ?? 9) < .6; m.userData.eye.material.color.set(warn ? '#ff4a3a' : '#ffe8a0'); m.userData.eye.scale.setScalar(warn ? 1.2 + Math.sin(t * 30) * .2 : 1); }
      else if (o.k === 'story' && m.userData.npc) m.position.y = (o.y || 0) + Math.abs(Math.sin(t * 2 + o.x)) * .04;
    }
    const goal = objMeshes.get('goal'); if (goal) { goal.userData.disc.rotation.z = t; goal.userData.disc.material.opacity = .4 + Math.sin(t * 3) * .15; }
    // jogadores
    G.players.forEach((p, i) => {
      const key = 'p' + i; let a = actors.get(key); if (!a) { a = makePlayer(i); actors.set(key, a); }
      a.g.visible = p.present !== false;
      const sm = remoteSmooth && i !== mine;
      const x = sm ? smooth(a, 'x', p.x, k) : p.x, y = sm ? smooth(a, 'y', p.y, k) : p.y, z = sm ? smooth(a, 'z', p.z, k) : p.z;
      a.g.position.set(x, y, z); a.yaw = angLerp(a.yaw ?? p.yaw, p.yaw, 1 - Math.exp(-dt * 18)); a.g.rotation.y = -a.yaw;
      const bub = p.bubble > 0; a.bubble.visible = bub; a.inner.visible = !p.stone && !p.dig; a.rock.visible = !!p.stone && !bub; a.mound.visible = !!p.dig && !bub;
      a.hats.vento.userData.glider.visible = !!p.glide; a.hats.vento.rotation.y += .25;
      const puff = p.puff ? 1.32 : 1, full = p.mouth ? 1.18 : 1;
      const squash = p.ground || p.onGround ? 1 + Math.sin((p.walk || 0)) * .04 : (p.vy > 0 ? 1.08 : .95);
      a.body.scale.set(puff * full, puff * squash, puff * full);
      a.mouth.visible = !!p.inh || p.puff; a.mouth.scale.setScalar(p.inh ? 1.4 + Math.sin(t * 30) * .2 : .6);
      for (const e of a.eyes) e.scale.y = p.inh ? .4 : (Math.sin(t * 2.3 + i) > .97 ? .15 : 1);
      a.feet.forEach((f, n) => { f.position.x = .05 + Math.sin((p.walk || 0) + n * Math.PI) * .12 * (p.ground || p.onGround ? 1 : 0); });
      a.arms.forEach((ar, n) => { ar.position.y = .45 + (p.puff ? Math.sin(t * 20 + n) * .15 : 0); });
      for (const [kk, h] of Object.entries(a.hats)) h.visible = p.pw === kk && !p.stone;
      if (p.pw === 'espada') { const sw = a.hats.espada.userData.sword; sw.rotation.z = p.atkT > 0 ? -2.2 + (p.atkT / .28) * 3 : -.4; }
      if (p.pw === 'faisca') a.hats.faisca.rotation.y = t * 4;
      if (p.pw === 'martelo') a.hats.martelo.userData.ham.rotation.z = p.atkT > 0 ? -2.4 + (p.atkT / .42) * 3.2 : p.pound ? -2.6 : .3;
      const lit = p.pw === 'vela' && p.use; a.hats.vela.userData.light.intensity = p.pw === 'vela' ? (lit ? 3.2 : .8) : 0; a.hats.vela.userData.flame.scale.setScalar(lit ? 1.6 + Math.sin(t * 20) * .2 : 1);
      a.halo.visible = lit; if (lit) a.halo.material.opacity = .22 + Math.sin(t * 4) * .08;
      a.shield.visible = !!p.shield; if (p.shield) a.shield.material.opacity = .5 + Math.sin(t * 30) * .2;
      a.inner.rotation.z = p.dashing ? -.35 : 0;
      if (p.dashing && Math.random() < .6) burst(x - Math.cos(p.yaw) * .4, y + .4, z - Math.sin(p.yaw) * .4, '#ffffff', 1, 1, .25, .8);
      if (p.pw === 'fogo') a.hats.fogo.children.forEach((f, n) => { f.scale.y = 1 + Math.sin(t * 18 + n) * .3; });
      a.g.visible = !(p.inv > 0 && !bub && Math.floor(t * 14) % 2 && p.hp > 0);
      // fogo, sugar, faísca
      const fxv = Math.cos(p.yaw), fzv = Math.sin(p.yaw);
      if (p.use && (p.pw === 'fogo' || p.pw === 'gelo') && Math.random() < .9) { const ice = p.pw === 'gelo'; burst(x + fxv * .7, y + .45, z + fzv * .7, ice ? (Math.random() < .5 ? '#e8faff' : '#8fe3ff') : (Math.random() < .5 ? '#ffb03a' : '#ff5a2a'), 2, 0, .35, 1.4); particles.slice(-2).forEach(q => { q.vx = fxv * 7 + (Math.random() - .5); q.vz = fzv * 7 + (Math.random() - .5); q.vy = ice ? -.5 : Math.random() - .3; }); }
      if (p.dig && Math.random() < .3 && (Math.abs(p.vx) + Math.abs(p.vz)) > .5) burst(x, y + .2, z, '#6a4a2a', 1, 2, .4);
      if (p.inh && Math.random() < .7) { const d = 3 + Math.random(); burst(x + fxv * d + (Math.random() - .5), y + .5 + (Math.random() - .5), z + fzv * d + (Math.random() - .5), '#e8f0ff', 1, 0, .3, .6); const q = particles[particles.length - 1]; q.vx = -fxv * 10; q.vz = -fzv * 10; q.vy = 6 * .3; }
      if (p.pw === 'faisca' && p.atkT > .3 && Math.random() < .9) burst(x, y + .5, z, '#fff6b0', 5, 14, .28);
      const fl = floorBelow(list, x, z, y); a.shadow.visible = fl > -40 && !bub; a.shadow.position.set(x, fl + .02, z); a.shadow.scale.setScalar(Math.max(.3, 1 - (y - fl) * .08));
    });
    // inimigos
    const seen = new Set();
    for (const e of G.enemies) {
      const key = 'e' + e.id; seen.add(key); let a = actors.get(key); if (!a) { a = makeEnemy(e.t); actors.set(key, a); }
      const sm = remoteSmooth, x = sm ? smooth(a, 'x', e.x, k) : e.x, y = sm ? smooth(a, 'y', e.y, k) : e.y, z = sm ? smooth(a, 'z', e.z, k) : e.z;
      a.g.position.set(x, y, z); a.g.rotation.y = -(a.yaw = angLerp(a.yaw ?? e.yaw, e.yaw, .2));
      const wob = 1 + Math.sin(t * 8 + e.id) * .05; a.inner.scale.set(wob, 2 - wob, wob);
      if (e.pulled) { a.inner.scale.set(.8, .8, .8); a.inner.rotation.z = Math.sin(t * 40) * .3; } else a.inner.rotation.z = 0;
      if (e.hurt > 0) a.inner.rotation.x = Math.sin(t * 50) * .3; else a.inner.rotation.x = 0;
      if (a.inner.userData.wings) a.inner.userData.wings.forEach((w, n) => { w.rotation.y = Math.sin(t * 18) * .6 * (n ? 1 : -1); });
      if (a.inner.userData.flame) a.inner.userData.flame.scale.y = 1 + Math.sin(t * 15) * .25;
      if (a.inner.userData.sword) a.inner.userData.sword.rotation.y = e.st === 'wind' ? 1.2 : e.st === 'atk' ? -1.2 : 0;
      if (e.t === 'faisca') a.inner.scale.setScalar(e.st === 'charge' ? 1 + Math.sin(t * 40) * .2 : 1);
      if (e.t === 'toupeira') { const u = e.st === 'under'; a.inner.visible = !u; a.g.userData.mound.visible = u; if (u && Math.random() < .3) burst(x, y + .2, z, '#6a4a2a', 1, 2, .4); }
      if (e.t === 'geada') a.inner.rotation.y = t * 2;
      const ud = a.inner.userData;
      if (ud.legs) ud.legs.forEach((l, n) => { l.rotation.z = e.mv || e.st === 'lunge' ? Math.sin(t * 16 + (n === 0 || n === 3 ? 0 : Math.PI)) * .6 : 0; });
      if (ud.head) ud.head.rotation.z = e.st === 'wind' ? -.4 : e.st === 'lunge' ? .25 : Math.sin(t * 3 + e.id) * .08;
      if (ud.hammer) ud.hammer.rotation.z = e.st === 'wind' ? .9 + (e.tele || 0) * .9 : e.st === 'slam' || e.st === 'atk' ? -1.6 : .3;
      if (ud.slime) { const air = e.y > (a.lastY ?? e.y) + .01 || e.st === 'hop'; const sq = air ? [.85, 1.3] : [1.15, .8 + Math.sin(t * 6 + e.id) * .08]; const sc = e.t === 'gosminha' ? .6 : 1; a.inner.scale.set(sq[0] * sc, sq[1] * sc, sq[0] * sc); }
      if (ud.loot) { ud.loot.visible = !!e.stolen; if (e.stolen) { ud.loot.material.color.set(POWERS[e.stolen]?.c || '#fff'); ud.loot.rotation.y = t * 4; } }
      if (ud.aim) ud.aim.material.opacity = e.st === 'wind' ? .15 + (e.tele || 0) * .6 : 0;
      if (ud.glass) ud.glass.emissive.set(e.st === 'wind' ? '#ff4ad8' : '#4a5a8a');
      a.lastY = e.y;
      a.bang.visible = (e.alertT || 0) > 0; if (a.bang.visible) a.bang.position.y = (ENEMY[e.t]?.h || 1) + 1 + Math.abs(Math.sin(t * 10)) * .15;
      const tl = e.st === 'wind' ? (e.tele || .5) : 0; a.teleR.material.opacity = tl * .8; a.teleR.scale.setScalar(.8 + tl * 1.4);
      if (tl > 0) a.inner.scale.multiplyScalar(1 + Math.sin(t * 30) * .04 * tl);
      a.stars.visible = (e.stun || 0) > 0; if (a.stars.visible) a.stars.rotation.y = t * 5;
      if (e.stun > 0) a.inner.rotation.z = Math.sin(t * 6) * .2;
      const fl = floorBelow(list, x, z, y + .1); a.shadow.visible = fl > -40; a.shadow.position.set(x, fl + .02, z);
    }
    // itens
    for (const it of G.items) {
      const key = 'i' + it.id; seen.add(key); let a = actors.get(key); if (!a) { a = makeItem(it); actors.set(key, a); }
      const bob = it.k === 'pstar' ? 0 : Math.sin(t * 3 + it.id) * .12;
      a.g.position.set(remoteSmooth ? smooth(a, 'x', it.x, k) : it.x, (remoteSmooth ? smooth(a, 'y', it.y, k) : it.y) + bob, remoteSmooth ? smooth(a, 'z', it.z, k) : it.z);
      a.g.userData.m.rotation.y = t * 2.4;
      const fl = floorBelow(list, it.x, it.z, it.y); a.shadow.position.set(it.x, fl + .02, it.z); a.shadow.visible = fl > -40;
    }
    // projéteis
    for (const j of G.proj) {
      const key = 'j' + j.id; seen.add(key); let a = actors.get(key); if (!a) { a = makeProj(j); actors.set(key, a); }
      if (j.k === 'ring') { a.g.position.set(j.x, .25, j.z); const r = Math.max(.01, j.rad); a.g.scale.set(r, r, 1); }
      else {
        if (remoteSmooth) { a.x = (a.x ?? j.x) + (j.vx || 0) * dt; a.z = (a.z ?? j.z) + (j.vz || 0) * dt; a.x += (j.x - a.x) * .3; a.z += (j.z - a.z) * .3; a.g.position.set(a.x, j.y, a.z); } else a.g.position.set(j.x, j.y, j.z);
        if (a.g.userData.aim) a.g.rotation.y = -Math.atan2(j.vz || 0, j.vx || 0);
        else if (a.g.userData.face) { a.g.lookAt(camera.position); a.g.position.y += Math.sin(t * 8 + j.id) * .15; }
        else a.g.rotation.x += dt * 10;
        if (a.g.userData.mark) { const fl = floorBelow(list, j.x, j.z, j.y); a.g.userData.mark.position.set(j.x, fl + .04, j.z); }
      }
    }
    for (const [key, a] of actors) if (key[0] !== 'p' && key !== 'boss' && !seen.has(key)) {
      dyn.remove(a.g); if (a.shadow) dyn.remove(a.shadow); if (a.g.userData?.mark) dyn.remove(a.g.userData.mark); actors.delete(key);
    }
    // chefe
    if (G.boss) {
      const b = G.boss;
      let a = actors.get('boss'); if (!a) { a = b.kind === 'eclipse' ? makeEclipse() : makeBoss(); actors.set('boss', a); }
      if (a.eclipse) {
        a.g.position.set(remoteSmooth ? smooth(a, 'x', b.x, k) : b.x, b.y, remoteSmooth ? smooth(a, 'z', b.z, k) : b.z);
        a.g.rotation.y = -(a.yaw = angLerp(a.yaw ?? b.yaw, b.yaw, .12));
        const walking = b.st === 'walk' && b.active;
        a.legs.forEach((l, n) => { l.rotation.z = walking ? Math.sin(t * 5 + n * Math.PI) * .35 : 0; });
        const up = b.st === 'wind' ? -2.6 : b.st === 'cast' ? -1.4 : 0;
        a.arms.forEach((ar, n) => { ar.rotation.z = up + (walking ? (n ? 1 : -1) * Math.sin(t * 5) * .3 : 0); });
        a.body.position.y = walking ? Math.abs(Math.sin(t * 5)) * .15 : 0;
        a.head.rotation.z = b.st === 'yawn' ? .5 : 0; a.head.rotation.x = b.st === 'yawn' ? Math.sin(t * 2) * .15 : 0;
        a.eyeM.color.set(b.flash > 0 ? '#ffffff' : b.st === 'yawn' ? '#3a5aa8' : b.hp < b.max / 2 ? '#ff2a7a' : '#ff4a3a');
        a.steel.emissive.set(b.flash > 0 ? '#8a1a1a' : '#0a0818');
        a.zz.visible = b.st === 'yawn'; if (a.zz.visible) a.zz.material.opacity = .5 + Math.sin(t * 3) * .4;
        if (b.st === 'dead') { a.body.rotation.x = Math.min(1.5, a.body.rotation.x + dt); a.g.position.y = -Math.min(2, Math.max(0, 3.5 - b.stT) * .5); }
        a.shadow.position.set(b.x, floorBelow(list, b.x, b.z, b.y + .5) + .03, b.z);
      } else {
      a.g.visible = b.st !== 'dead' || b.y > -3;
      a.g.position.set(remoteSmooth ? smooth(a, 'x', b.x, k) : b.x, (remoteSmooth ? smooth(a, 'y', b.y, k) : b.y) + (b.active ? 0 : Math.sin(t) * .3), remoteSmooth ? smooth(a, 'z', b.z, k) : b.z);
      a.g.rotation.y = -(a.yaw = angLerp(a.yaw ?? b.yaw, b.active ? angLerp(b.yaw, Math.PI / 2, .55) : Math.PI / 2, .08));
      a.moon.material.emissive.set(b.flash > 0 ? '#ff2a2a' : b.st === 'tired' ? '#3a3aa8' : '#7a6a3a');
      a.g.rotation.z = b.st === 'tired' ? Math.sin(t * 3) * .25 : 0;
      const fl = floorBelow(list, b.x, b.z, b.y); a.shadow.position.set(b.x, fl + .03, b.z);
      }
    }
    stepParticles(dt);
    // câmera: segue a dupla (se separar muito, segue você)
    const me = G.players[mine] || G.players[0];
    const vis = G.players.filter(p => p.present !== false && !(p.bubble > 0));
    let cx = me.x, cy = me.y, cz = me.z;
    const pa = actors.get('p' + mine);
    if (pa) { cx = pa.g.position.x; cy = pa.g.position.y; cz = pa.g.position.z; }
    if (vis.length === 2 && Math.hypot(vis[0].x - vis[1].x, vis[0].z - vis[1].z) < 13) { const o = vis.find(p => p !== me) || vis[1]; cx = (cx + o.x) / 2; cz = (cz + o.z) / 2; cy = (cy + o.y) / 2; }
    const boss = G.boss?.active && G.boss.st !== 'dead';
    const spread = vis.length === 2 ? Math.min(6, Math.hypot(vis[0].x - vis[1].x, vis[0].z - vis[1].z) * .35) : 0;
    const narrow = camera.aspect < 1 ? 3.5 : 0;
    const zone = zoneAt(G, me.x, me.y, me.z);
    manualT = Math.max(0, manualT - dt);
    if (!manualT) camYawT = zone ? (zone.orbit ? Math.atan2(me.x - zone.orbit[0], me.z - zone.orbit[1]) : zone.yaw) : (G.lv.camYaw || 0);
    camYaw += wrapA(camYawT - camYaw) * (1 - Math.exp(-dt * (manualT ? 12 : 2.2)));
    const zd = zone?.dist || 0; camDist += (zd - camDist) * (1 - Math.exp(-dt * 2));
    const back = (boss ? 15 : 10.5) + spread + narrow + camDist, up = (boss ? 8.5 : 4.6) + spread * .45 + narrow * .4 + (zone?.up || 0);
    const sy = Math.sin(camYaw), cyw = Math.cos(camYaw), ahead = zone?.ahead === false || zone?.orbit ? 0 : 1;
    const want = new T.Vector3(cx + sy * back + cyw * (narrow ? 0 : 1.2) * ahead, cy + up, cz + cyw * back - sy * (narrow ? 0 : 1.2) * ahead);
    if (cine) {
      const f = Math.min(1, (now - cine.t0) / cine.dur), e = f * f * (3 - 2 * f);
      camPos.set(...cine.from.map((v, n) => v + (cine.to[n] - v) * e)); camLook.set(...cine.look);
    } else {
      camPos.lerp(want, 1 - Math.exp(-dt * 4));
      const la = (narrow ? .6 : 2.6) * ahead; camLook.lerp(new T.Vector3(cx + cyw * la - sy * 2, cy + (boss ? 2.6 : 1.5), cz - sy * la - cyw * 2), 1 - Math.exp(-dt * 6));
    }
    camera.position.copy(camPos);
    if (shake.t > 0) { shake.t -= dt; camera.position.x += (Math.random() - .5) * shake.a; camera.position.y += (Math.random() - .5) * shake.a; }
    camera.lookAt(camLook);
    sun.position.set(camLook.x - 20, 30, camLook.z + 18); sun.target.position.copy(camLook);
    if (skyGroup) skyGroup.position.set(camera.position.x, 0, camera.position.z);
    level.children.forEach(c => {
      const u = c.userData; if (!u) return;
      if (u.glow) u.glow.scale.setScalar(1 + Math.sin(t * 3 + c.position.x) * .15);
      if (u.zz) u.zz.material.opacity = .5 + Math.sin(t * 1.2 + c.position.x) * .4;
      if (u.belly) u.belly.scale.y = 1 + Math.sin(t * .7) * .04;
      if (u.bigbell) u.bigbell.rotation.x = Math.sin(t * .9) * .06;
      if (u.dream) c.children.forEach(w => { const f = (t * .05 + w.userData.ph) % 1; w.position.set(Math.sin(f * 9 + w.userData.ph * 6) * (1 + f * 3), 5 + f * 60, -f * 8); w.material.opacity = .9 * (1 - f); w.rotation.y = t * 2; });
    });
    renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth || 640, h = canvas.clientHeight || 360;
    const target = mobile ? 300 : 380, s = Math.min(1, target / h);
    renderer.setSize(Math.max(160, Math.round(w * s)), Math.max(90, Math.round(h * s)), false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function snapCamera(G, mine = 0) { const p = G.players[mine] || G.players[0]; const z = zoneAt(G, p.x, p.y, p.z); camYaw = camYawT = z ? (z.orbit ? Math.atan2(p.x - z.orbit[0], p.z - z.orbit[1]) : z.yaw) : (G.lv.camYaw || 0); manualT = 0; const s = Math.sin(camYaw), c = Math.cos(camYaw); camPos.set(p.x + s * 10.5 + c * 1.2, p.y + 4.6, p.z + c * 10.5 - s * 1.2); camLook.set(p.x + c * 2.6 - s * 2, p.y + 1.5, p.z - s * 2.6 - c * 2); }
  return { draw, resize, fx, snapCamera, camYaw: () => camYaw, turnCam(d) { camYawT = (manualT ? camYawT : camYaw) + d; manualT = 3.5; }, centerCam() { manualT = 0; }, setCine(c) { cine = c ? { ...c, t0: performance.now(), dur: c.dur || 9000 } : null; }, dispose() { renderer.dispose(); }, reset() { built = -1; }, renderer };
}
