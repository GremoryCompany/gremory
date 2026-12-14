// Sanatório São Lázaro — visão em primeira pessoa (Three.js)
import * as T from '../vendor/three/three.module.js';
import { W, H, FLOOR, ROOM_AT, ROOMS, SOLIDS, SPOTS, GENERATORS, LEVER, CHAIN, POWER, EXIT_CELLS, NOTES, DOORS, wallAt } from './sanatorio-engine.js?v=20261214-01';

const S = 2;            // metros por ladrilho
const WALL_H = 3.1;
const EYE = 1.62;
const RAND = (() => { let s = 91731; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; })();
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- texturas procedurais ----------
function canvasTexture(size, paint, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); paint(g, size);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 4;
  return t;
}
function grime(g, s, n, color, max = 40) {
  for (let i = 0; i < n; i++) {
    const x = RAND() * s, y = RAND() * s, r = 4 + RAND() * max;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
function speckle(g, s, n, light = .06, dark = .1) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = RAND() < .5 ? `rgba(255,255,255,${RAND() * light})` : `rgba(0,0,0,${RAND() * dark})`;
    g.fillRect(RAND() * s, RAND() * s, 1 + RAND() * 2, 1 + RAND() * 2);
  }
}
const FLOORS = {
  ladrilho: g => (g2, s) => {
    const n = 8, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 150 + RAND() * 20; g2.fillStyle = `rgb(${v},${v - 6},${v - 16})`; g2.fillRect(x * c, y * c, c, c); }
    g2.strokeStyle = 'rgba(40,36,30,.6)'; g2.lineWidth = 2;
    for (let i = 0; i <= n; i++) { g2.beginPath(); g2.moveTo(i * c, 0); g2.lineTo(i * c, s); g2.moveTo(0, i * c); g2.lineTo(s, i * c); g2.stroke(); }
    grime(g2, s, 26, 'rgba(60,45,25,.35)'); speckle(g2, s, 1500);
  },
  granilite: g => (g2, s) => {
    g2.fillStyle = '#7b786f'; g2.fillRect(0, 0, s, s);
    for (let i = 0; i < 5000; i++) { const v = 90 + RAND() * 120; g2.fillStyle = `rgba(${v},${v},${v - 10},.5)`; g2.fillRect(RAND() * s, RAND() * s, 1 + RAND() * 3, 1 + RAND() * 3); }
    g2.strokeStyle = 'rgba(30,30,25,.5)'; g2.lineWidth = 3; g2.strokeRect(0, 0, s, s);
    grime(g2, s, 18, 'rgba(30,25,15,.35)', 60);
  },
  xadrez: g => (g2, s) => {
    const n = 4, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g2.fillStyle = (x + y) % 2 ? '#2b2826' : '#b9b2a2'; g2.fillRect(x * c, y * c, c, c); }
    grime(g2, s, 30, 'rgba(40,30,15,.4)'); speckle(g2, s, 2500, .05, .15);
  },
  azulejo: g => (g2, s) => { FLOORS.ladrilho()(g2, s); g2.fillStyle = 'rgba(160,200,200,.12)'; g2.fillRect(0, 0, s, s); grime(g2, s, 10, 'rgba(70,10,10,.25)', 30); },
  molhado: g => (g2, s) => { FLOORS.ladrilho()(g2, s); grime(g2, s, 14, 'rgba(20,40,50,.45)', 80); },
  concreto: g => (g2, s) => { g2.fillStyle = '#5c5a55'; g2.fillRect(0, 0, s, s); speckle(g2, s, 6000, .08, .14); grime(g2, s, 30, 'rgba(15,12,8,.5)', 70); },
  terra: g => (g2, s) => { g2.fillStyle = '#3a3226'; g2.fillRect(0, 0, s, s); speckle(g2, s, 7000, .07, .2); grime(g2, s, 20, 'rgba(10,15,8,.5)', 60); },
};
const WALLS = {
  verde: (g, s) => {
    g.fillStyle = '#c9c2a8'; g.fillRect(0, 0, s, s); g.fillStyle = '#3f5a4b'; g.fillRect(0, s * .58, s, s * .42);
    g.fillStyle = '#2b3b32'; g.fillRect(0, s * .57, s, 5); grime(g, s, 30, 'rgba(70,55,30,.33)', 50);
    for (let i = 0; i < 6; i++) { const x = RAND() * s; const grad = g.createLinearGradient(0, 0, 0, s); grad.addColorStop(0, 'rgba(60,45,20,.4)'); grad.addColorStop(1, 'rgba(60,45,20,0)'); g.fillStyle = grad; g.fillRect(x, 0, 3 + RAND() * 6, s * (.3 + RAND() * .6)); }
    speckle(g, s, 2500);
  },
  azulejo: (g, s) => {
    const n = 10, c = s / n; g.fillStyle = '#d8dcd3'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(60,70,60,.55)'; g.lineWidth = 2;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * c, s * .25); g.lineTo(i * c, s); g.moveTo(0, i * c); g.lineTo(s, i * c); g.stroke(); }
    g.fillStyle = '#a9a798'; g.fillRect(0, 0, s, s * .25); grime(g, s, 34, 'rgba(60,60,30,.3)', 40); speckle(g, s, 1500);
  },
  concreto: (g, s) => { g.fillStyle = '#6a6862'; g.fillRect(0, 0, s, s); speckle(g, s, 6000, .08, .14); grime(g, s, 40, 'rgba(20,15,10,.45)', 70); },
  acolchoado: (g, s) => {
    g.fillStyle = '#bdb5a0'; g.fillRect(0, 0, s, s);
    const n = 4, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const gr = g.createRadialGradient(x * c + c / 2, y * c + c / 2, 2, x * c + c / 2, y * c + c / 2, c * .7);
      gr.addColorStop(0, 'rgba(255,250,235,.25)'); gr.addColorStop(1, 'rgba(40,30,20,.45)'); g.fillStyle = gr; g.fillRect(x * c, y * c, c, c);
      g.fillStyle = 'rgba(30,20,10,.6)'; g.beginPath(); g.arc(x * c, y * c, 3, 0, 7); g.fill();
    }
    grime(g, s, 40, 'rgba(70,50,20,.35)', 50);
    g.strokeStyle = 'rgba(60,8,4,.55)'; g.lineWidth = 3;
    for (let i = 0; i < 9; i++) { const x = RAND() * s, y = s * (.3 + RAND() * .5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (RAND() - .5) * 30, y + 40 + RAND() * 50); g.stroke(); }
    speckle(g, s, 2000);
  },
  lambri: (g, s) => {
    g.fillStyle = '#6d5a4c'; g.fillRect(0, 0, s, s * .55);
    for (let x = 0; x < s; x += 22) { g.fillStyle = 'rgba(255,230,190,.05)'; g.fillRect(x, 0, 1, s * .55); for (let y = 6; y < s * .55; y += 18) { g.fillStyle = 'rgba(80,40,20,.25)'; g.fillRect(x + 4, y, 10, 2); } }
    g.fillStyle = '#4a3324'; g.fillRect(0, s * .55, s, s * .45);
    for (let x = 0; x < s; x += 32) { g.strokeStyle = 'rgba(0,0,0,.4)'; g.strokeRect(x + 3, s * .6, 26, s * .36); }
    grime(g, s, 24, 'rgba(25,15,5,.4)', 50);
  },
};

function material(color, rough = .85, metal = 0, extra = {}) { return new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }); }
function box(w, h, d, mat, x = 0, y = 0, z = 0, parent) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  parent?.add(m); return m;
}
function cyl(r, h, mat, x = 0, y = 0, z = 0, parent, seg = 18) {
  const m = new T.Mesh(new T.CylinderGeometry(r, r, h, seg), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  parent?.add(m); return m;
}

export function createSanatorioRenderer(canvas) {
  const mobile = matchMedia('(pointer: coarse)').matches;
  const renderer = new T.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1 : 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = mobile ? T.PCFShadowMap : T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color(0x030405);
  scene.fog = new T.FogExp2(0x030405, .085);
  const camera = new T.PerspectiveCamera(72, 1, .05, 80);
  scene.add(camera);
  const ambient = new T.AmbientLight(0x8fa3a0, .05); scene.add(ambient);
  const sky = new T.HemisphereLight(0x8aa0c0, 0x101010, 0); scene.add(sky);

  const M = {
    metal: material(0x7d817c, .55, .6), rust: material(0x6b4a33, .9, .3), white: material(0xcfcbbf, .8),
    sheet: material(0xb8b6a8, .95), wood: material(0x5a4130, .8), dark: material(0x1c1d1c, .7),
    green: material(0x2f4a3c, .7, .3), locker: material(0x56625f, .6, .5), red: material(0x7a1d18, .7),
    gown: material(0x93a7a3, .95), skin: material(0xb9b3a2, .9), bandage: material(0xd7cfb6, 1),
  };

  // ---------- planta ----------
  const floorGroup = new T.Group(); scene.add(floorGroup);
  const floorTex = {};
  for (const room of ROOMS) {
    floorTex[room.floor] ||= canvasTexture(256, FLOORS[room.floor]());
    const tex = floorTex[room.floor].clone(); tex.needsUpdate = true; tex.repeat.set(room.w * S / 2, room.h * S / 2);
    const mesh = new T.Mesh(new T.PlaneGeometry(room.w * S, room.h * S), material(0xffffff, room.floor === 'molhado' ? .35 : .9, 0, { map: tex }));
    mesh.rotation.x = -Math.PI / 2; mesh.position.set((room.x + room.w / 2) * S, 0, (room.y + room.h / 2) * S); mesh.receiveShadow = true;
    floorGroup.add(mesh);
  }
  // portas/vãos: chão de granilite
  const gapMat = material(0xffffff, .9, 0, { map: floorTex.granilite || canvasTexture(256, FLOORS.granilite()) });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!FLOOR[y * W + x]) continue;
    const inside = ROOMS.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    if (inside) continue;
    const mesh = new T.Mesh(new T.PlaneGeometry(S, S), gapMat); mesh.rotation.x = -Math.PI / 2; mesh.position.set((x + .5) * S, .002, (y + .5) * S); mesh.receiveShadow = true; floorGroup.add(mesh);
  }
  // teto (sem teto no pátio)
  const ceilTex = canvasTexture(256, (g, s) => {
    g.fillStyle = '#4a4a44'; g.fillRect(0, 0, s, s); speckle(g, s, 4000, .05, .15); grime(g, s, 30, 'rgba(40,30,10,.5)', 70);
    g.strokeStyle = 'rgba(20,18,14,.55)'; g.lineWidth = 2; g.strokeRect(1, 1, s - 2, s - 2); // placas de forro
    grime(g, s, 6, 'rgba(60,40,15,.55)', 45); // infiltração
  });
  const ceilMat = material(0xffffff, 1, 0, { map: ceilTex, side: T.DoubleSide });
  for (const room of ROOMS) {
    if (room.outside) continue;
    const tex = ceilTex.clone(); tex.needsUpdate = true; tex.repeat.set(room.w, room.h);
    const c = new T.Mesh(new T.PlaneGeometry(room.w * S, room.h * S), ceilMat.clone()); c.material.map = tex;
    c.rotation.x = Math.PI / 2; c.position.set((room.x + room.w / 2) * S, WALL_H, (room.y + room.h / 2) * S); scene.add(c);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!FLOOR[y * W + x] || ROOMS.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)) continue;
    const c = new T.Mesh(new T.PlaneGeometry(S, S), ceilMat); c.rotation.x = Math.PI / 2; c.position.set((x + .5) * S, WALL_H, (y + .5) * S); scene.add(c);
  }

  // paredes: faces viradas para dentro de cada célula de chão, agrupadas por estilo do cômodo
  const faces = {};
  const roomOf = (x, y) => { const i = ROOM_AT[y * W + x]; return i >= 0 ? ROOMS[i] : ROOMS.find(r => r.id === 'corredor'); };
  const isExit = (x, y) => EXIT_CELLS.some(([ex, ey]) => ex === x && ey === y);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!FLOOR[y * W + x]) continue;
    const style = roomOf(x, y).wall;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!wallAt(nx, ny, true) || isExit(nx, ny)) continue;
      (faces[style] ||= []).push([x, y, dx, dy]);
    }
  }
  for (const [style, list] of Object.entries(faces)) {
    const pos = [], uv = [], norm = [];
    for (const [x, y, dx, dy] of list) {
      const cx = (x + .5) * S + dx * S / 2, cz = (y + .5) * S + dy * S / 2;
      const tx = -dy, tz = dx; // tangente
      const ax = cx - tx * S / 2, az = cz - tz * S / 2, bx = cx + tx * S / 2, bz = cz + tz * S / 2;
      pos.push(ax, 0, az, bx, 0, bz, bx, WALL_H, bz, ax, 0, az, bx, WALL_H, bz, ax, WALL_H, az);
      uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
      for (let i = 0; i < 6; i++) norm.push(-dx, 0, -dy);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const tex = canvasTexture(256, WALLS[style]);
    const mesh = new T.Mesh(geo, material(0xffffff, .92, 0, { map: tex, side: T.DoubleSide }));
    mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  }
  // rodapé escuro
  // ---------- porta principal ----------
  const door = new T.Group(); scene.add(door);
  const doorMat = material(0x3b2a1f, .75);
  const leafL = new T.Group(), leafR = new T.Group();
  leafL.position.set(30 * S, 0, 31 * S); leafR.position.set(32 * S, 0, 31 * S);
  box(S, 2.6, .12, doorMat, S / 2, 1.3, 0, leafL); box(S, 2.6, .12, doorMat, -S / 2, 1.3, 0, leafR);
  box(S * 2, .5, .2, M.dark, 0, 2.85, 0, door).position.set(31 * S, 2.85, 31 * S);
  door.add(leafL, leafR);
  const chainMesh = new T.Group(); door.add(chainMesh);
  for (let i = 0; i < 9; i++) { const link = new T.Mesh(new T.TorusGeometry(.07, .018, 6, 12), M.metal); link.position.set(31 * S - .55 + i * .14, 1.25 + Math.sin(i * .9) * .05, 31 * S - .1); link.rotation.y = i % 2 ? Math.PI / 2 : 0; chainMesh.add(link); }
  box(.18, .24, .1, M.rust, 31 * S, 1.2, 31 * S - .14, chainMesh);
  const exitSign = new T.Mesh(new T.PlaneGeometry(.9, .28), new T.MeshBasicMaterial({ color: 0x3aff7a }));
  exitSign.position.set(31 * S, 2.95, 31 * S - .2); exitSign.rotation.y = Math.PI; scene.add(exitSign);

  // ---------- portas internas ----------
  const doorTex = canvasTexture(256, (g, s) => {
    g.fillStyle = '#3d4f44'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(15,20,16,.6)'; g.lineWidth = 4; g.strokeRect(s * .12, s * .55, s * .76, s * .38);
    g.fillStyle = '#121513'; g.fillRect(s * .3, s * .1, s * .4, s * .3); // visor
    g.strokeStyle = '#6d6a5e'; g.lineWidth = 3; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(s * .3 + i * s * .1, s * .1); g.lineTo(s * .3 + i * s * .1, s * .4); g.stroke(); }
    g.fillStyle = '#8a7a58'; g.fillRect(s * .82, s * .5, s * .08, s * .04);
    grime(g, s, 40, 'rgba(60,45,20,.45)', 40); speckle(g, s, 2500, .07, .2);
    g.fillStyle = 'rgba(120,80,40,.35)'; for (let i = 0; i < 30; i++) g.fillRect(RAND() * s, RAND() * s, 2 + RAND() * 6, 2 + RAND() * 6); // ferrugem/tinta descascada
    g.strokeStyle = 'rgba(60,6,4,.6)'; g.lineWidth = 6; g.lineCap = 'round';
    if (RAND() < .9) for (let i = 0; i < 4; i++) { const x = s * (.2 + i * .12); g.beginPath(); g.moveTo(x, s * .45); g.lineTo(x + 8, s * .75); g.stroke(); } // arranhões de mão
  });
  const doorLeafMat = material(0xffffff, .7, .25, { map: doorTex });
  const frameMat = material(0x2a2a26, .6, .4);
  const innerDoors = [];
  for (const d of DOORS) {
    const len = d.len * S, horizontal = d.axis === 'h';
    const base = horizontal ? 0 : -Math.PI / 2;
    const origin = new T.Vector3(d.x * S, 0, d.y * S);
    // batente e verga (preenche o vão acima da porta)
    const frame = new T.Group(); frame.position.copy(origin); frame.rotation.y = base; scene.add(frame);
    box(len, WALL_H - 2.3, .3, frameMat, len / 2, 2.3 + (WALL_H - 2.3) / 2, 0, frame).material = material(0x55534c, .9);
    box(.08, 2.3, .32, frameMat, .04, 1.15, 0, frame); box(.08, 2.3, .32, frameMat, len - .04, 1.15, 0, frame); box(len, .08, .32, frameMat, len / 2, 2.3, 0, frame);
    const leaves = [];
    const pieces = d.len >= 2 ? [[0, len / 2, 1], [len, len / 2, -1]] : [[0, len, 1]];
    for (const [at, w, dir] of pieces) {
      const pivot = new T.Group(); pivot.position.set(at, 0, 0); frame.add(pivot);
      const leaf = box(w - .1, 2.22, .06, doorLeafMat, dir * (w / 2), 1.12, 0, pivot);
      box(.04, .04, .14, M.metal, dir * (w - .22), 1.05, 0, pivot); // maçaneta
      box(w - .14, .25, .065, material(0x6f6d64, .4, .7), dir * (w / 2), .14, 0, pivot); // chapa de chute
      leaf.castShadow = true; leaves.push({ pivot, dir, angle: 0 });
    }
    // abre para dentro do cômodo (nunca para o corredor)
    const hall = id => !id || /^corredor|^galeria/.test(id);
    const roomIdAt = (x, y) => { const i = ROOM_AT[Math.floor(y) * W + Math.floor(x)]; return i >= 0 ? ROOMS[i].id : ''; };
    const swing = horizontal ? (hall(roomIdAt(d.x + d.len / 2, d.y - .7)) ? -1 : 1) : (hall(roomIdAt(d.x + .7, d.y + d.len / 2)) ? -1 : 1);
    innerDoors.push({ d, leaves, open: !d.closed, swing });
  }
  // portas de escada (fixas na parede) com placas
  function sign(text, color = '#e8e2cf', bg = '#1f3a2c', w = .9, h = .3) {
    const tex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 86; const g = c.getContext('2d');
      g.fillStyle = bg; g.fillRect(0, 0, 256, 86); g.fillStyle = color; g.font = 'bold 40px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 45);
      grime(g, 256, 8, 'rgba(0,0,0,.4)', 30); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex, roughness: .7 }));
  }
  function stairDoor(x, y, face, text) {
    const g = new T.Group(); g.position.set(x * S, 0, y * S); g.rotation.y = FACING_[face]; scene.add(g);
    box(1.5, 2.3, .06, doorLeafMat, 0, 1.15, .03, g); box(1.66, .1, .1, frameMat, 0, 2.33, .05, g);
    box(.08, 2.3, .1, frameMat, -.79, 1.15, .05, g); box(.08, 2.3, .1, frameMat, .79, 1.15, .05, g);
    box(.5, .05, .08, M.metal, 0, 1.05, .1, g); // barra antipânico
    const sg = sign(text); sg.position.set(0, 2.62, .04); g.add(sg);
    const arrow = new T.Mesh(new T.PlaneGeometry(.25, .25), new T.MeshStandardMaterial({ color: 0x182018, emissive: 0x2aff60, emissiveIntensity: .5 })); arrow.position.set(.6, 2.62, .05); g.add(arrow);
  }
  const FACING_ = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };
  stairDoor(23.5, 3, 's', 'SUBSOLO ↓');
  stairDoor(23.5, 31, 'n', '2º ANDAR ↑');
  stairDoor(51.5, 33, 'n', 'TÉRREO ↓');
  // ---------- móveis ----------
  const props = new Map();
  const centerOf = s => [(s.x + s.w / 2) * S, (s.y + s.h / 2) * S];
  function build(s) {
    const g = new T.Group(); const [cx, cz] = centerOf(s); g.position.set(cx, 0, cz);
    const w = s.w * S, d = s.h * S;
    switch (s.kind) {
      case 'cama': {
        box(w * .96, .08, d * .97, M.metal, 0, .45, 0, g);
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(.05, .45, .05, M.metal, x * w * .45, .22, z * d * .46, g);
        box(w * .9, .16, d * .92, M.sheet, 0, .57, 0, g);
        box(w * .7, .1, .35, M.white, 0, .7, (s.flip ? 1 : -1) * d * .36, g);
        box(w * .96, .7, .05, M.metal, 0, .8, (s.flip ? 1 : -1) * d * .49, g);
        if (RAND() < .4) box(w * .8, .05, d * .4, M.red, 0, .66, RAND() * .5, g).material = material(0x4a1814, .9);
        break;
      }
      case 'balcao': box(w, 1.05, d, M.wood, 0, .52, 0, g); box(w + .1, .05, d + .1, material(0x2e241c, .5), 0, 1.07, 0, g);
        for (let i = 0; i < 4; i++) box(.25, .02, .32, M.white, (RAND() - .5) * w * .8, 1.1, (RAND() - .5) * d * .5, g);
        break;
      case 'lavadora': box(w, 1.05, d, material(0xb9bcb2, .45, .3), 0, .52, 0, g);
        { const port = cyl(.3, .06, M.dark, 0, .55, d / 2 + .02, g, 24); port.rotation.x = Math.PI / 2; const ring = new T.Mesh(new T.TorusGeometry(.32, .04, 8, 24), M.metal); ring.position.set(0, .55, d / 2 + .04); g.add(ring); }
        break;
      case 'gerador': {
        box(w, 1.2, d, M.green, 0, .6, 0, g); box(w * .5, .5, d * .6, M.dark, -w * .15, 1.45, 0, g);
        const wheel = cyl(.5, .14, M.metal, w / 2 + .1, .75, 0, g, 24); wheel.rotation.z = Math.PI / 2;
        const lamp = new T.Mesh(new T.SphereGeometry(.08, 12, 8), new T.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2010, emissiveIntensity: 1.2 }));
        lamp.position.set(0, 1.25, d / 2 + .02); g.add(lamp);
        g.userData = { wheel, lamp };
        break;
      }
      case 'mesa': box(w, .06, d, M.wood, 0, .8, 0, g); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(.06, .8, .06, M.metal, x * w * .45, .4, z * d * .42, g);
        box(.5, .2, .4, M.sheet, -.4, .93, 0, g); break;
      case 'armario': {
        box(w, 1.95, d, M.locker, 0, .97, 0, g);
        const leaf = new T.Group(); leaf.position.set(-w / 2, 0, d / 2 + .01);
        box(w * .96, 1.85, .03, material(0x66726f, .55, .5), w * .48, .97, 0, leaf);
        for (let i = 0; i < 4; i++) box(w * .5, .02, .01, M.dark, w * .48, 1.6 + i * .06, .02, leaf);
        g.add(leaf); g.userData = { leaf };
        break;
      }
      case 'banco': box(w, .08, d, M.wood, 0, .45, 0, g); box(.06, .45, d * .8, M.metal, -w * .4, .22, 0, g); box(.06, .45, d * .8, M.metal, w * .4, .22, 0, g); break;
      case 'gavetas': {
        box(w, 2.1, d, M.metal, 0, 1.05, 0, g);
        const rows = 3, cols = Math.round(d / 1.1);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          box(.04, .55, d / cols * .86, material(0x9a9d97, .4, .7), w / 2 + .02, .4 + r * .65, -d / 2 + (c + .5) * d / cols, g);
          box(.06, .05, .2, M.dark, w / 2 + .06, .4 + r * .65, -d / 2 + (c + .5) * d / cols, g);
        }
        break;
      }
      case 'maca': box(w * .9, .06, d, M.metal, 0, .82, 0, g); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(.04, .82, .04, M.metal, x * w * .4, .41, z * d * .45, g);
        if (s.id !== 'maca2') { const body = box(w * .55, .22, d * .8, M.sheet, 0, .96, 0, g); body.geometry = new T.CapsuleGeometry(w * .25, d * .6, 4, 10); body.rotation.x = Math.PI / 2; }
        break;
      case 'caldeira': { const c = cyl(w / 2, 2.4, M.rust, 0, 1.2, 0, g, 22); c.castShadow = true; cyl(.1, 1.2, M.metal, w * .3, 2.8, 0, g); box(.4, .4, .1, M.dark, 0, 1, w / 2, g); break; }
      case 'barricada': {
        const planks = [];
        for (let i = 0; i < 5; i++) { const p = box(w * (.85 + RAND() * .2), .16, .06, M.wood, (RAND() - .5) * .3, .5 + i * .42, d / 2 - .1 + RAND() * .1, g); p.rotation.z = (RAND() - .5) * .5; planks.push(p); }
        const cabinet = box(w * .45, 1.8, d * .5, material(0x3a2b20, .8), -w * .2, .9, -d * .1, g);
        const chair = box(.5, .5, .5, M.metal, w * .3, .25, 0, g);
        g.userData = { planks, cabinet, chair };
        break;
      }
      case 'compressor': { const t = cyl(d * .35, w * .9, M.rust, 0, .55, 0, g); t.rotation.z = Math.PI / 2; box(.3, .3, .3, M.dark, 0, 1.05, 0, g); break; }
      case 'bancada': box(w, .08, d, M.wood, 0, .9, 0, g); box(w * .95, .85, .05, M.dark, 0, .45, -d * .45, g);
        for (let i = 0; i < 5; i++) box(.15 + RAND() * .2, .05, .06, M.metal, (RAND() - .5) * w * .8, .97, (RAND() - .5) * d * .5, g);
        break;
      case 'degraus': {
        const n = 8, mat = material(0x5d5b55, .95);
        for (let i = 0; i < n; i++) { const h = (i + 1) * .36; box(w, h, d / n, mat, 0, h / 2, d / 2 - (i + .5) * d / n, g); box(w, .03, .04, M.metal, 0, h + .01, d / 2 - i * d / n - .02, g); }
        const rail = box(.05, .05, d * 1.25, M.rust, w / 2 - .05, 1.9, 0, g); rail.rotation.x = .9;
        const sg = sign('TÉRREO ↑'); sg.position.set(0, 2.75, d / 2 + .02); g.add(sg);
        break;
      }
      case 'estante': {
        const along = w >= d, L = along ? w : d, D = along ? d : w;
        const frameM = material(0x4d4f4a, .6, .5);
        for (let i = 0; i < 5; i++) { const sh = box(along ? L : D, .04, along ? D : L, frameM, 0, .1 + i * .5, 0, g); sh.receiveShadow = true;
          for (let j = 0; j < 4; j++) if (RAND() < .8) { const bx = box(.3 + RAND() * .2, .28, .3, material([0x8a7a5a, 0x6e6250, 0x9a8f78][j % 3], 1), 0, .26 + i * .5, 0, g);
            const off = (j / 3 - .5) * (L - .4); if (along) bx.position.x = off; else bx.position.z = off; bx.rotation.y = (RAND() - .5) * .3; } }
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(.04, 2.2, .04, frameM, sx * (along ? L : D) / 2, 1.1, sz * (along ? D : L) / 2, g);
        break;
      }
      case 'eletrochoque': {
        const wood = material(0x3e2a1c, .7), leather = material(0x2a1a10, .9);
        const chair = new T.Group(); chair.rotation.y = Math.PI; g.add(chair); // virada para a porta
        box(.7, .1, .65, wood, 0, .5, 0, chair); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(.07, .5, .07, wood, x * .3, .25, z * .28, chair);
        box(.7, 1.25, .1, wood, 0, 1.15, -.3, chair); box(.16, .2, .1, wood, 0, 1.85, -.3, chair); // encosto alto com apoio de cabeça
        for (const sx of [-1, 1]) { box(.08, .06, .6, wood, sx * .36, .78, 0, chair); box(.06, .28, .06, wood, sx * .36, .63, .25, chair);
          for (let k = 0; k < 2; k++) box(.12, .035, .1, leather, sx * .36, .82, -.12 + k * .26, chair); }
        box(.5, .035, .1, leather, 0, .98, -.24, chair); box(.5, .035, .1, leather, 0, .35, .3, chair); // cintas no peito e tornozelos
        const helmet = new T.Mesh(new T.SphereGeometry(.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.metal); helmet.position.set(0, 1.78, -.16); chair.add(helmet);
        for (let k = 0; k < 4; k++) { const wire = cyl(.01, 1.1, M.dark, -.1 + k * .07, 2.25, -.25, chair, 5); wire.rotation.x = .5 + k * .08; }
        box(.6, .02, .55, material(0x3a0806, .6), 0, .56, 0, chair); // mancha no assento
        // carrinho com o transformador
        const cart = new T.Group(); cart.position.set(.95, 0, .35); g.add(cart);
        box(.45, .05, .35, M.metal, 0, .75, 0, cart); box(.45, .05, .35, M.metal, 0, .25, 0, cart); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(.03, .75, .03, M.metal, x * .2, .38, z * .15, cart);
        box(.3, .22, .22, material(0x2c3430, .5, .5), 0, .89, 0, cart); cyl(.03, .03, M.red, .08, 1.01, 0, cart, 10);
        break;
      }
      case 'console': {
        box(w, 1.1, d, material(0x4d5450, .5, .5), 0, .55, 0, g); box(w * .9, .5, d * .9, material(0x3e4541, .5, .5), 0, 1.3, 0, g).rotation.z = .25;
        for (let k = 0; k < 6; k++) { const knob = cyl(.035, .04, M.dark, -w / 2 - .02, 1.0, -d * .35 + k * d * .14, g, 10); knob.rotation.z = Math.PI / 2; }
        const dial = new T.Mesh(new T.CircleGeometry(.11, 20), new T.MeshStandardMaterial({ color: 0xd8d0b0, emissive: 0x302000, emissiveIntensity: .3 })); dial.position.set(-w / 2 - .01, 1.35, 0); dial.rotation.y = -Math.PI / 2; g.add(dial);
        g.userData = { lamp: (() => { const l = new T.Mesh(new T.SphereGeometry(.03, 8, 6), new T.MeshStandardMaterial({ color: 0x300000, emissive: 0xff3010, emissiveIntensity: 1.4 })); l.position.set(-w / 2 - .02, 1.15, d * .3); g.add(l); return l; })() };
        break;
      }
      case 'tanque': {
        const t = cyl(Math.min(w, d) / 2, 2.5, material(0x5f6a66, .6, .5), 0, 1.25, 0, g, 28);
        for (let k = 0; k < 4; k++) { const ring = new T.Mesh(new T.TorusGeometry(Math.min(w, d) / 2 + .01, .03, 6, 32), M.rust); ring.rotation.x = Math.PI / 2; ring.position.y = .3 + k * .65; g.add(ring); }
        const pipe = cyl(.1, 3, M.rust, Math.min(w, d) / 2 + .2, 1.5, 0, g, 10); pipe.rotation.z = .1;
        const wheel = new T.Mesh(new T.TorusGeometry(.2, .03, 6, 18), M.red); wheel.position.set(Math.min(w, d) / 2 + .35, 1.3, 0); wheel.rotation.y = Math.PI / 2; g.add(wheel);
        const puddle = new T.Mesh(new T.CircleGeometry(1.6, 24), new T.MeshStandardMaterial({ color: 0x0c1418, roughness: .05, metalness: .3, transparent: true, opacity: .8 })); puddle.rotation.x = -Math.PI / 2; puddle.position.set(-.4, .008, .8); g.add(puddle);
        t.castShadow = true; break;
      }
      case 'mesaDiretor': {
        box(w, .08, d, material(0x3b2414, .5), 0, .8, 0, g); box(w * .3, .76, d * .9, material(0x2e1c10, .6), -w * .33, .38, 0, g); box(w * .3, .76, d * .9, material(0x2e1c10, .6), w * .33, .38, 0, g);
        box(.3, .03, .4, M.sheet, -.3, .855, .1, g); box(.2, .25, .2, M.dark, .5, .96, -.1, g);
        const lampShade = cyl(.12, .14, material(0x2a4a2a, .5, .3), .9, 1.25, -.2, g, 12); lampShade.rotation.x = .3; cyl(.015, .4, M.metal, .9, 1.02, -.2, g, 6);
        break;
      }
      case 'altar': {
        box(w, 1, d, material(0x4a3a2c, .7), 0, .5, 0, g); box(w * 1.05, .06, d * 1.1, material(0xd8d0bc, 1), 0, 1.03, 0, g);
        for (const sx of [-.9, .9]) { cyl(.04, .3, material(0xe8e0c8, .9), sx, 1.21, 0, g, 8); }
        const cross = new T.Group(); cross.position.set(0, 2.1, -d / 2 + .05); box(.08, 1, .06, M.wood, 0, 0, 0, cross); box(.55, .08, .06, M.wood, 0, .22, 0, cross); cross.rotation.z = Math.PI; g.add(cross);
        break;
      }
      case 'bancoIgreja': box(w, .07, d, M.wood, 0, .45, 0, g); box(w, .55, .06, M.wood, 0, .75, d / 2, g); box(.06, .45, d, M.wood, -w / 2 + .05, .22, 0, g); box(.06, .45, d, M.wood, w / 2 - .05, .22, 0, g); break;
      case 'esconderijo': box(w, 2.15, d, material(0x3b2c22, .85), 0, 1.07, 0, g); box(w * .02, 1.9, d * .9, M.dark, 0, 1.05, 0, g);
        for (let i = 0; i < 5; i++) box(w * .9, .02, .02, M.dark, 0, 1.6 + i * .05, d / 2 + .01, g);
        break;
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(g); props.set(s.id, g);
  }
  for (const s of SOLIDS) build(s);

  // ---------- modelos 3D reais (Poly Haven, CC0 — ver assets/models/sanatorio/LICENCA.md) ----------
  // Carregados depois da cena: o jogo abre na hora e os móveis aparecem em seguida.
  // Cada um cabe no espaço do SOLID (a colisão é a mesma do motor); decorativos têm posição própria.
  const DECOR = [
    { model: 'vintage_crutches_01', x: 13.8, y: 8.6, h: 0, rot: -Math.PI / 2 },
    { model: 'medical_box', x: 17.2, y: 6.55, h: 1.08, rot: .3 },
    { model: 'old_gas_mask', x: 43.4, y: 28.05, h: .94, rot: 2.2 },
    { model: 'old_gas_mask', x: 70.6, y: 20.5, h: .78, rot: -.6 },
    { model: 'wall_clock', x: 31, y: 20.04, h: 2.3, rot: 0 },
    { model: 'metal_stool_01', x: 38.3, y: 27.7, h: 0, rot: .5 },
    { model: 'metal_stool_01', x: 63.3, y: 10.6, h: 0, rot: 1.1 },
    { model: 'medical_box', x: 9.4, y: 23.1, h: .88, rot: -.4 },
  ];
  const HEAVY = new Set(['wheelchair_01', 'old_gas_mask']);
  (async () => {
    try {
      const { GLTFLoader } = await import('../vendor/three/GLTFLoader.js');
      const loader = new GLTFLoader(), cache = new Map(), box3 = new T.Box3(), v3 = new T.Vector3();
      const want = (m) => !mobile || !HEAVY.has(m) || m === 'wheelchair_01';
      const get = (m) => { if (!cache.has(m)) cache.set(m, loader.loadAsync(`/assets/models/sanatorio/${m}.glb?v=20261214-01`).then(g => g.scene)); return cache.get(m); };
      const prep = (src, rot) => {
        const o = src.clone(true); o.rotation.y = rot || 0;
        o.traverse(c => { if (c.isMesh) { c.castShadow = !mobile; c.receiveShadow = true; if (c.material) c.material.envMapIntensity = .4; } });
        const holder = new T.Group(); holder.add(o); holder.updateMatrixWorld(true); box3.setFromObject(o); return { holder, o };
      };
      for (const s of SOLIDS) {
        if (s.kind !== 'modelo' || !want(s.model)) continue;
        if (mobile && s.id === 'mCadeira2') continue;
        const src = await get(s.model); const { holder, o } = prep(src, s.rot);
        box3.getSize(v3); const k = Math.min(1, (s.w * S) / Math.max(.01, v3.x), (s.h * S) / Math.max(.01, v3.z)) * .98;
        o.scale.multiplyScalar(k); holder.updateMatrixWorld(true); box3.setFromObject(o); box3.getCenter(v3);
        const [cx, cz] = centerOf(s); o.position.x -= v3.x; o.position.z -= v3.z; o.position.y -= box3.min.y;
        holder.position.set(cx, 0, cz); holder.updateMatrixWorld(true); scene.add(holder);
      }
      for (const d of DECOR) {
        if (!want(d.model)) continue;
        const src = await get(d.model); const { holder, o } = prep(src, d.rot);
        box3.getCenter(v3); o.position.x -= v3.x; o.position.z -= v3.z; o.position.y -= box3.min.y;
        holder.position.set(d.x * S, d.h, d.y * S); scene.add(holder);
      }
    } catch (e) { console.warn('[sanatorio] modelos 3D indisponíveis', e); }
  })();

  // ---------- detalhes: escritas, sangue, papéis, objetos soltos ----------
  function decalTexture(paint, w = 512, h = 256) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); paint(g, w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  const FACING = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }; // para onde a face olha
  function writing(text, x, y, face, { size = 1.8, h = 1.7, color = '#5a0d08', font = 'bold 96px "Courier New", monospace' } = {}) {
    const tex = decalTexture((g, w, hh) => {
      g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
      const fit = Math.min(1, w * .9 / g.measureText(text).width);
      g.font = font.replace(/(\d+)px/, (_, n) => `${Math.floor(n * fit)}px`);
      for (let i = 0; i < 3; i++) { g.fillStyle = color; g.globalAlpha = .55 + i * .15; g.fillText(text, w / 2 + (RAND() - .5) * 4, hh / 2 + (RAND() - .5) * 4); }
      g.globalAlpha = .8; g.fillStyle = color;
      for (let i = 0; i < 10; i++) { const x = w * .1 + RAND() * w * .8; g.fillRect(x, hh / 2 + 18, 1 + RAND() * 2, 10 + RAND() * 50); }
    });
    const m = new T.Mesh(new T.PlaneGeometry(size, size / 2), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const off = { s: [0, .012], n: [0, -.012], e: [.012, 0], w: [-.012, 0] }[face];
    m.position.set(x * S + off[0], h, y * S + off[1]); m.rotation.y = FACING[face]; scene.add(m);
  }
  writing('ELE OUVE VOCÊ', 12, 15, 's');
  writing('NÃO CORRA', 22, 26.5, 'e', { size: 1.6 });
  writing('NINGUÉM SAI', 26, 28.6, 'e', { size: 1.7 });
  writing('IIII IIII IIII II', 13, 3, 's', { size: 1.3, h: 1.4, color: '#2a2018', font: 'bold 70px monospace' });
  writing('APAGUE A LUZ', 25, 12, 'w', { size: 1.5, color: '#3a0a06' });
  writing('31', 41.5, 20, 's', { size: 1, h: 2.2, color: '#1e1a14' });
  writing('ELE DESCE', 50, 5.6, 'e', { size: 1.4 });
  writing('NÃO OLHE PRO TANQUE', 66, 11, 'e', { size: 1.5, color: '#2a1810' });
  writing('ME DEIXA SAIR', 54, 21.5, 'e', { size: 1.3, h: 1.3 });
  writing('ME DEIXA SAIR', 59, 20.5, 'e', { size: 1.1, h: .9, color: '#3a0a06' });
  writing('ELE ESTÁ AQUI', 64, 22, 'e', { size: 1.3, h: 1.5 });
  writing('PERDOAI-NOS', 63.5, 29, 's', { size: 1.6, h: 2.3, color: '#2a0606' });
  writing('IIII IIII IIII IIII IIII', 57.98, 22, 'w', { size: 1.4, h: 1.2, color: '#2a2018', font: 'bold 70px monospace' });
  writing('12 VOLTS', 58, 10, 'e', { size: 1.1, h: 1.9, color: '#1e1a14' });
  function floorDecal(x, y, r, paint, rot = RAND() * 6) {
    const tex = decalTexture(paint, 256, 256);
    const m = new T.Mesh(new T.PlaneGeometry(r, r), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x * S, .006, y * S); m.receiveShadow = true; scene.add(m);
  }
  const blood = (g, w) => {
    for (let i = 0; i < 9; i++) { const x = w / 2 + (RAND() - .5) * w * .5, y = w / 2 + (RAND() - .5) * w * .5, r = 15 + RAND() * 45; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(70,4,2,.95)'); gr.addColorStop(.7, 'rgba(50,3,2,.75)'); gr.addColorStop(1, 'rgba(40,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  };
  const drag = (g, w) => { g.strokeStyle = 'rgba(60,4,2,.7)'; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.lineWidth = 10 + RAND() * 14; g.beginPath(); g.moveTo(10, w / 2 + i * 12 - 12); g.bezierCurveTo(w * .3, w * .4 + RAND() * 40, w * .6, w * .6 - RAND() * 40, w - 10, w / 2 + i * 10); g.stroke(); } };
  for (const [x, y, r] of [[56, 21.5, 1.6], [61, 26.8, 1.8], [61, 12.4, 1.5], [70, 22.6, 1.3], [53.5, 5.8, 1.6], [60.5, 30.2, 1.2], [8.5, 9.5, 1.6], [6.8, 24.5, 2], [19.8, 16.6, 1.4], [30.5, 27.5, 1.8], [40.5, 26.5, 1.3], [13.5, 26.5, 1.5]]) floorDecal(x, y, r, blood);
  for (const [x, y, r] of [[21, 16.3, 3], [23.5, 20.5, 3.2], [9, 21.5, 2.6], [63, 26.9, 3.2], [57, 6, 3]]) floorDecal(x, y, r, drag, x === 23.5 ? Math.PI / 2 : 0);
  // camisas de força e correias penduradas nas celas, cadeira de rodas no corredor de cima
  for (const [x, y] of [[57.4, 20.2], [62.4, 22.6], [67.4, 20.6]]) {
    const g = new T.Group(); g.position.set(x * S, 0, y * S); scene.add(g);
    const jacket = box(.5, .65, .25, material(0xb5ad96, 1), 0, .2, 0, g); jacket.rotation.set(-1.4, RAND() * 3, 0);
    for (let k = 0; k < 3; k++) { const st = box(.6, .02, .05, material(0x3a2a18, .9), (RAND() - .5) * .3, .06, (RAND() - .5) * .5, g); st.rotation.y = RAND() * 3; }
  }
  // tubos no teto do subsolo e pingos
  for (const z of [5.3, 6.7]) { const pipe = cyl(.07, 22 * S, M.rust, 61.5 * S, WALL_H - .2, z * S, scene, 10); pipe.rotation.z = Math.PI / 2; }
  { const pipe = cyl(.1, 22 * S, M.rust, 61.5 * S, WALL_H - .25, 27.3 * S, scene, 10); pipe.rotation.z = Math.PI / 2; }
  const paperMat = new T.MeshStandardMaterial({ color: 0xd9d3c0, roughness: 1 });
  const indoor = ROOMS.filter(r => !r.outside && !r.stair);
  for (let i = 0; i < 110; i++) {
    const room = indoor[Math.floor(RAND() * indoor.length)];
    const m = new T.Mesh(new T.PlaneGeometry(.22, .3), paperMat); m.rotation.x = -Math.PI / 2; m.rotation.z = RAND() * 6;
    m.position.set((room.x + .3 + RAND() * (room.w - .6)) * S, .004 + RAND() * .004, (room.y + .3 + RAND() * (room.h - .6)) * S); m.receiveShadow = true; scene.add(m);
  }
  // bilhetes (brilho fraco para serem achados)
  for (const n of NOTES) {
    const m = new T.Mesh(new T.PlaneGeometry(.3, .4), new T.MeshStandardMaterial({ color: 0xf2e7c8, emissive: 0x6b5a30, emissiveIntensity: .35, roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = RAND() * .6; m.position.set(n.x * S, .012, n.y * S); scene.add(m);
  }
  // cadeira de rodas, suportes de soro, canos, entulho, relógio
  function wheelchair(x, y, rot) {
    const g = new T.Group(); g.position.set(x * S, 0, y * S); g.rotation.y = rot;
    box(.5, .05, .45, M.dark, 0, .5, 0, g); box(.5, .5, .05, M.dark, 0, .75, -.22, g);
    for (const sx of [-.28, .28]) { const w = new T.Mesh(new T.TorusGeometry(.28, .025, 6, 20), M.metal); w.position.set(sx, .3, 0); w.rotation.y = Math.PI / 2; g.add(w); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g);
  }
  wheelchair(27, 16.9, .7); wheelchair(10.5, 8, -1.2); wheelchair(23.6, 28, 2.4); wheelchair(68.5, 26.6, 1.9); wheelchair(52.2, 6.3, -.6);
  for (const [x, y] of [[6.6, 5.6], [10.6, 9.6], [16.5, 10.5]]) {
    const g = new T.Group(); g.position.set(x * S, 0, y * S);
    cyl(.02, 1.9, M.metal, 0, .95, 0, g, 8); box(.16, .24, .06, material(0xa0b8a8, .3, 0, { transparent: true, opacity: .7 }), .1, 1.7, 0, g);
    box(.5, .03, .5, M.metal, 0, .02, 0, g); scene.add(g);
  }
  for (const z of [15.25, 17.75]) { const pipe = cyl(.06, 41 * S, M.rust, 24 * S, WALL_H - .18, z * S, scene, 10); pipe.rotation.z = Math.PI / 2; }
  { const pipe = cyl(.07, 27 * S, M.rust, 22.25 * S, WALL_H - .2, 17 * S, scene, 10); pipe.rotation.x = Math.PI / 2; }
  for (let i = 0; i < 6; i++) { const b = box(.55, .03, .55, material(0x8f8b80, 1), (22.4 + RAND() * 2.2) * S, .02 + RAND() * .1, (10 + RAND() * 2.5) * S, scene); b.rotation.set(RAND() * .4, RAND() * 3, RAND() * .4); }
  { const hole = new T.Mesh(new T.PlaneGeometry(1.4, 1.4), new T.MeshBasicMaterial({ color: 0x000000 })); hole.rotation.x = Math.PI / 2; hole.position.set(23.4 * S, WALL_H - .01, 11 * S); scene.add(hole); }
  { const clock = cyl(.2, .05, material(0xd8d2c0, .6), 18 * S, 2.2, 6.04 * S, scene, 24); clock.rotation.x = Math.PI / 2; box(.015, .14, .01, M.dark, 18 * S + .03, 2.24, 6.08 * S, scene).rotation.z = .9; }
  { const cross = new T.Group(); cross.position.set(35.98 * S, 2.1, 25 * S); box(.04, .6, .06, M.wood, 0, 0, 0, cross); box(.04, .06, .34, M.wood, 0, .12, 0, cross); cross.rotation.x = Math.PI; scene.add(cross); }
  // ---------- janelas com grade, chuva escorrendo e relâmpago ----------
  const rainTex = canvasTexture(128, (g, s) => {
    g.fillStyle = '#0b1220'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) { const x = RAND() * s, y = RAND() * s, l = 6 + RAND() * 22; g.strokeStyle = `rgba(170,190,220,${.15 + RAND() * .35})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (RAND() - .5) * 2, y + l); g.stroke(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(200,215,235,${.2 + RAND() * .3})`; g.beginPath(); g.arc(RAND() * s, RAND() * s, .8 + RAND() * 1.6, 0, 7); g.fill(); }
  }, [1, 1]);
  const patchTex = decalTexture((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(180,200,255,.9)'); gr.addColorStop(1, 'rgba(180,200,255,0)'); g.fillStyle = gr; g.fillRect(w * .15, 0, w * .7, h);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (let i = 1; i < 5; i++) g.fillRect(w * .15 + i * w * .14 - 4, 0, 8, h); g.fillRect(0, h * .45, w, 10);
  }, 256, 256);
  const windows = [];
  function windowAt(x, y, face, { w = 1.15, h = 1.25, bottom = 1.3, bars = 4 } = {}) {
    const g = new T.Group(); const off = { s: [0, .02], n: [0, -.02], e: [.02, 0], w: [-.02, 0] }[face];
    g.position.set(x * S + off[0], 0, y * S + off[1]); g.rotation.y = FACING[face]; scene.add(g);
    const tex = rainTex.clone(); tex.needsUpdate = true; tex.repeat.set(w / .6, h / .6);
    const glass = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex, color: 0x6a7890, emissive: 0x9fb4d8, emissiveMap: tex, emissiveIntensity: .08, roughness: .2 }));
    glass.position.set(0, bottom + h / 2, .005); g.add(glass);
    const frame = material(0x2c2620, .8);
    box(w + .12, .07, .08, frame, 0, bottom - .02, .03, g); box(w + .12, .07, .08, frame, 0, bottom + h + .02, .03, g);
    box(.07, h, .08, frame, -w / 2 - .02, bottom + h / 2, .03, g); box(.07, h, .08, frame, w / 2 + .02, bottom + h / 2, .03, g);
    box(w + .2, .05, .18, material(0x55524a, .9), 0, bottom - .06, .08, g); // peitoril
    for (let i = 1; i <= bars; i++) cyl(.015, h + .05, M.rust, -w / 2 + i * w / (bars + 1), bottom + h / 2, .08, g, 6);
    box(w, .03, .03, M.rust, 0, bottom + h * .5, .08, g);
    // mancha de luz no chão que aparece com o relâmpago
    const patch = new T.Mesh(new T.PlaneGeometry(w * 1.3, 2.2), new T.MeshBasicMaterial({ map: patchTex, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
    patch.rotation.x = -Math.PI / 2; patch.position.set(0, .012, 1.25); g.add(patch);
    windows.push({ glass, tex, patch });
  }
  for (const x of [4.6, 8.6, 12.4]) windowAt(x, 3, 's');
  windowAt(3, 7.4, 'e');
  for (const x of [28, 32.4]) windowAt(x, 3, 's');
  windowAt(45, 6.4, 'w');
  for (const x of [57.6, 64.4]) windowAt(x, 33, 'n', { bottom: 1.6, h: 1.2 });
  windowAt(73, 20.2, 'w');
  for (const x of [56.6, 61.6, 66.6]) windowAt(x, 19, 's', { w: .55, h: .4, bottom: 2.2, bars: 3 });
  for (const x of [27.6, 34.4]) windowAt(x, 31, 'n', { bottom: 1.4 });

  // ---------- mais detalhes ----------
  // cortinas hospitalares entre os leitos da enfermaria
  const curtainTex = canvasTexture(128, (g, s) => { g.fillStyle = '#9fb0a2'; g.fillRect(0, 0, s, s); for (let x = 0; x < s; x += 8) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, 0, 3, s); } grime(g, s, 16, 'rgba(70,50,20,.5)', 30); grime(g, s, 5, 'rgba(90,10,5,.6)', 18); });
  for (const [x, pulled] of [[5.1, 1], [7.1, .55], [9.1, 1], [11.1, .3]]) {
    const len = 3.6 * pulled, geo = new T.PlaneGeometry(len, 2.1, 24, 1);
    const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 9) * .06);
    geo.computeVertexNormals();
    const c = new T.Mesh(geo, new T.MeshStandardMaterial({ map: curtainTex, side: T.DoubleSide, roughness: 1, transparent: true, opacity: .93 }));
    c.rotation.y = Math.PI / 2; c.position.set(x * S, 1.5, 3 * S + len / 2); c.castShadow = true; scene.add(c);
    const rail = cyl(.015, 3.8, M.metal, x * S, 2.6, 3 * S + 1.9, scene, 6); rail.rotation.x = Math.PI / 2;
  }
  // criados-mudos com frascos
  for (const x of [4.85, 8.85]) { const g = new T.Group(); g.position.set(x * S, 0, 3.35 * S); scene.add(g); box(.45, .62, .42, material(0x7b7f74, .6, .3), 0, .31, 0, g);
    for (let k = 0; k < 3; k++) cyl(.03, .12 + RAND() * .06, material([0x4a2a10, 0x24402a, 0x8a8f90][k], .2, 0, { transparent: true, opacity: .85 }), -.12 + k * .11, .7, (RAND() - .5) * .2, g, 10); }
  // armário de remédios no posto
  { const g = new T.Group(); g.position.set(19.2 * S, 1.55, 12.97 * S); g.rotation.y = Math.PI; scene.add(g);
    box(1.3, 1.3, .3, material(0xbdbcb0, .5, .3), 0, 0, -.15, g);
    for (let r = 0; r < 3; r++) { box(1.2, .02, .26, M.metal, 0, -.4 + r * .42, -.15, g); for (let k = 0; k < 6; k++) if (RAND() < .75) cyl(.035, .14 + RAND() * .08, material([0x5a3410, 0x2a4a30, 0x9a9a92, 0x6a1a10][k % 4], .25), -.5 + k * .2, -.3 + r * .42, -.15, g, 8); }
    const door = new T.Mesh(new T.PlaneGeometry(.62, 1.24), new T.MeshStandardMaterial({ color: 0x9fb8b0, transparent: true, opacity: .22, roughness: .05 })); door.position.set(-.32, 0, .01); door.rotation.y = -.9; door.position.x = -.62; g.add(door); }
  // lâmpadas penduradas que balançam e um tubo quebrado faiscando
  const swingers = [];
  for (const [x, y] of [[16, 16.5], [28.5, 16.4], [61, 6], [60.5, 27]]) {
    const pivot = new T.Group(); pivot.position.set(x * S, WALL_H, y * S); scene.add(pivot);
    cyl(.006, .7, M.dark, 0, -.35, 0, pivot, 4);
    const shade = new T.Mesh(new T.ConeGeometry(.2, .18, 16, 1, true), material(0x2f3a33, .6, .4, { side: T.DoubleSide })); shade.position.y = -.78; pivot.add(shade);
    const bulb = new T.Mesh(new T.SphereGeometry(.05, 10, 8), new T.MeshStandardMaterial({ color: 0x302010, emissive: 0xffd8a0, emissiveIntensity: .2 })); bulb.position.y = -.84; pivot.add(bulb);
    swingers.push({ pivot, bulb, seed: RAND() * 10 });
  }
  const brokenTube = new T.Mesh(new T.BoxGeometry(1.2, .06, .14), new T.MeshStandardMaterial({ color: 0x222222, emissive: 0xe8f0ff, emissiveIntensity: 0 }));
  brokenTube.position.set(37 * S, WALL_H - .45, 16.2 * S); brokenTube.rotation.z = .6; scene.add(brokenTube);
  // correntes penduradas na casa de caldeiras
  for (const [x, y] of [[15.6, 25.2], [16.8, 27.4]]) for (let i = 0; i < 12; i++) { const l = new T.Mesh(new T.TorusGeometry(.05, .014, 6, 10), M.rust); l.position.set(x * S, WALL_H - .06 - i * .085, y * S); l.rotation.y = i % 2 ? Math.PI / 2 : 0; scene.add(l); }
  // marcas de mão ensanguentadas nas paredes
  function handprint(x, y, face, h = 1.2, size = .32, rot = 0) {
    const tex = decalTexture((g, w, hh) => {
      g.fillStyle = 'rgba(80,4,2,.85)'; g.translate(w / 2, hh / 2); g.rotate(rot);
      g.beginPath(); g.ellipse(0, 18, 34, 40, 0, 0, 7); g.fill();
      for (const [fx, len, a] of [[-30, 40, -.5], [-14, 58, -.12], [2, 64, 0], [18, 56, .1], [32, 44, .3]]) { g.save(); g.translate(fx, -14); g.rotate(a); g.fillRect(-6, -len, 12, len); g.beginPath(); g.arc(0, -len, 6, 0, 7); g.fill(); g.restore(); }
      g.fillRect(-26, 52, 10, 40 + RAND() * 40); g.fillRect(6, 54, 8, 30 + RAND() * 50);
    }, 256, 256);
    const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const off = { s: [0, .013], n: [0, -.013], e: [.013, 0], w: [-.013, 0] }[face];
    m.position.set(x * S + off[0], h, y * S + off[1]); m.rotation.y = FACING[face]; scene.add(m);
  }
  for (const [x, y, f, h, r] of [[6.5, 18, 'n', 1.3, .2], [6.8, 18, 'n', 1.05, -.3], [12, 20, 's', 1.4, .1], [44.98, 26, 'w', 1.2, .5], [26, 24.5, 'e', 1.5, -.2],
    [57.98, 22.5, 'w', .9, .4], [62.98, 21, 'w', 1.6, 0], [72.98, 5.6, 'w', 1.1, .3], [50, 13, 'e', 1.3, -.4], [64.5, 26, 's', 1.4, .2], [22, 12, 'e', 1.2, 0]]) handprint(x, y, f, h, .3, r);

  // armários de busca A1..A5 = arm0..arm4
  const lockerOf = { A1: 'arm0', A2: 'arm1', A3: 'arm2', A4: 'arm3', A5: 'arm4' };

  // quadro de emergência (parede oeste da recepção)
  const board = new T.Group(); board.position.set(26 * S + .05, 1.5, LEVER.y * S); scene.add(board);
  box(.1, .9, .7, M.dark, 0, 0, 0, board);
  const lamps = [0, 1, 2].map(i => { const l = new T.Mesh(new T.SphereGeometry(.05, 10, 8), new T.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2010, emissiveIntensity: 1 })); l.position.set(.07, .25, -.2 + i * .2); board.add(l); return l; });
  const lever = new T.Group(); lever.position.set(.08, -.15, 0); box(.05, .35, .05, M.red, 0, .15, 0, lever); board.add(lever);

  // luminárias por cômodo
  const roomLights = [];
  for (const room of ROOMS) {
    if (room.outside) continue;
    const fixtures = [];
    const count = Math.max(1, Math.round(room.w * room.h / 30));
    for (let i = 0; i < count; i++) {
      const fx = room.x + room.w * ((i + .5) / count) * (room.w >= room.h ? 1 : 0) + (room.w >= room.h ? 0 : room.w / 2);
      const fz = room.y + (room.w >= room.h ? room.h / 2 : room.h * ((i + .5) / count));
      const tube = new T.Mesh(new T.BoxGeometry(1.2, .06, .18), new T.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff2d0, emissiveIntensity: 0 }));
      tube.position.set(fx * S, WALL_H - .05, fz * S); scene.add(tube); fixtures.push(tube);
    }
    const light = new T.PointLight(0xffe8c0, 0, Math.max(room.w, room.h) * S * .9, 1.6);
    light.position.set((room.x + room.w / 2) * S, WALL_H - .4, (room.y + room.h / 2) * S); light.visible = false; // dado: a luz real vem do pool
    roomLights.push({ room, light, fixtures, on: false, flicker: RAND() * 10 });
  }
  // luzes de emergência vermelhas antes do circuito
  const emergency = [[12, 16], [33, 16], [23, 9], [31, 26], [60, 6], [61, 27], [51.5, 3], [51.5, 31]].map(([x, y]) => {
    const l = new T.PointLight(0xff2a1a, 3, 10, 1.8); l.position.set(x * S, WALL_H - .3, y * S);
    const bulb = new T.Mesh(new T.BoxGeometry(.25, .12, .12), new T.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2010, emissiveIntensity: 2 }));
    bulb.position.copy(l.position).setY(WALL_H - .08); scene.add(bulb); return { l, bulb, seed: RAND() * 50 };
  });

  // Pool fixo de luzes: só as N mais próximas da câmera acendem de verdade. Número de luzes
  // constante = shader não recompila ao ligar geradores, e o celular calcula poucas luzes por pixel.
  const pool = Array.from({ length: mobile ? 3 : 7 }, () => { const l = new T.PointLight(0xffffff, 0, 10, 1.6); scene.add(l); return l; });
  const lightCands = [];
  function assignPool() {
    lightCands.length = 0; const c = camera.position;
    for (const r of roomLights) if (r.light.visible && r.light.intensity > 0) lightCands.push(r.light);
    for (const e of emergency) if (e.l.visible && e.l.intensity > 0) lightCands.push(e.l);
    for (const l of lightCands) l.userData.d = l.position.distanceToSquared(c) - l.distance * l.distance * .25;
    lightCands.sort((a, b) => a.userData.d - b.userData.d);
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i], src = lightCands[i];
      if (!src) { p.intensity = 0; continue; }
      p.position.copy(src.position); p.color.copy(src.color); p.distance = src.distance; p.decay = src.decay; p.intensity = src.intensity;
    }
  }
  // lanterna local
  const flashlight = new T.SpotLight(0xfff1d6, 26, 26, .46, .5, 1.25);
  flashlight.castShadow = true; flashlight.shadow.mapSize.set(mobile ? 512 : 1024, mobile ? 512 : 1024); flashlight.shadow.bias = -.0006;
  flashlight.shadow.camera.near = .2; flashlight.shadow.camera.far = 26;
  const glow = new T.PointLight(0xc8d4d0, .5, 3.2, 2); camera.add(glow); glow.position.set(0, .2, -1.4);
  // braço + mão segurando a lanterna, perto da câmera (viewmodel)
  const hand = new T.Group(); camera.add(hand); hand.position.set(.17, -.17, -.3); hand.rotation.set(.06, .1, 0); hand.scale.setScalar(.9);
  {
    const sleeve = material(0x2e3a40, .95), glove = material(0x3a2d24, .85), body = material(0x3d4247, .45, .5), knurl = material(0x1e2124, .7, .4);
    const arm = new T.Mesh(new T.CapsuleGeometry(.045, .3, 4, 10), sleeve); arm.rotation.x = Math.PI / 2 - .25; arm.position.set(.04, -.06, .2); hand.add(arm);
    const cuff = cyl(.05, .04, material(0x1d262a, 1), .03, -.035, .07, hand, 14); cuff.rotation.x = Math.PI / 2 - .25;
    const palm = box(.075, .06, .1, glove, .008, -.012, 0, hand); palm.rotation.x = -.05;
    for (let i = 0; i < 4; i++) { const f = new T.Mesh(new T.CapsuleGeometry(.0125, .04, 3, 6), glove); f.position.set(-.028, -.003 + (i - 1.5) * .0008, -.034 + i * .022); f.rotation.z = Math.PI / 2; hand.add(f); }
    const thumb = new T.Mesh(new T.CapsuleGeometry(.013, .045, 3, 6), glove); thumb.position.set(.02, .03, -.03); thumb.rotation.set(.6, 0, .4); hand.add(thumb);
    // lanterna: corpo, grip serrilhado, cabeça mais larga, lente
    const tube = cyl(.019, .19, body, -.005, .02, -.03, hand, 16); tube.rotation.x = Math.PI / 2;
    const grip = cyl(.0205, .07, knurl, -.005, .02, 0, hand, 16); grip.rotation.x = Math.PI / 2;
    const headT = new T.Mesh(new T.CylinderGeometry(.03, .02, .05, 18), body); headT.rotation.x = -Math.PI / 2; headT.position.set(-.005, .02, -.145); hand.add(headT);
    const bezel = new T.Mesh(new T.TorusGeometry(.029, .005, 6, 20), material(0x6a6e72, .45, .6)); bezel.position.set(-.005, .02, -.171); hand.add(bezel);
    const button = box(.012, .006, .016, material(0x6a1010, .5), -.005, .041, -.02, hand);
    hand.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    button.visible = true;
    // luz curtinha só para a mão e a lanterna não sumirem no escuro
    const handLight = new T.PointLight(0xffe2c0, .035, .45, 2); handLight.position.set(-.06, .1, -.05); hand.add(handLight);
  }
  const lens = new T.Mesh(new T.CircleGeometry(.028, 18), new T.MeshBasicMaterial({ color: 0xfff6dc })); lens.position.set(-.005, .02, -.1735); lens.rotation.y = Math.PI; hand.add(lens);
  // o facho sai da lente e acompanha o balanço da mão
  // a luz fica na câmera (não some quando a mão esconde) e segue a lente da mão a cada quadro
  camera.add(flashlight); camera.add(flashlight.target);
  const lensWorld = new T.Vector3(), aimWorld = new T.Vector3();
  const faceLight = new T.PointLight(0xffd8c0, 0, 2.2, 2); camera.add(faceLight); faceLight.position.set(0, -.25, -.3);
  const heldItem = new T.Group(); camera.add(heldItem); heldItem.position.set(-.2, -.2, -.36); heldItem.scale.setScalar(.8);

  // ---------- jogadores remotos e monstro ----------
  const avatars = new Map();
  // sobrevivente: frente = +x local, direita = +z
  const SURV = { skin: material(0xc99b7c, .8), pants: material(0x262a31, .95), shoe: material(0x15130f, .7), hair: material(0x1d1712, 1), pack: material(0x3a3a2c, .95), strap: material(0x22201a, .9) };
  function limb(parent, x, y, z, upper, lower, w, matA, matB) {
    const top = new T.Group(); top.position.set(x, y, z); parent.add(top);
    box(w, upper, w, matA, 0, -upper / 2, 0, top);
    const knee = new T.Group(); knee.position.y = -upper; top.add(knee);
    box(w * .9, lower, w * .9, matB, 0, -lower / 2, 0, knee);
    return { top, knee, end: lower };
  }
  function avatar(p) {
    const g = new T.Group();
    const color = new T.Color(p.color);
    const jacket = material(color.clone().multiplyScalar(.42), .9), jacketDark = material(color.clone().multiplyScalar(.28), .9);
    const body = new T.Group(); g.add(body);
    // pernas
    const legs = [-.1, .1].map(z => {
      const l = limb(body, 0, .94, z, .46, .44, .14, SURV.pants, SURV.pants);
      box(.26, .08, .13, SURV.shoe, .05, -.44 - .04, 0, l.knee); return l;
    });
    box(.2, .14, .34, SURV.pants, 0, .96, 0, body); // quadril
    // tronco com jaqueta, gola e zíper
    const torso = new T.Group(); torso.position.y = 1.02; body.add(torso);
    box(.24, .5, .4, jacket, 0, .25, 0, torso);
    box(.25, .06, .41, jacketDark, 0, .02, 0, torso);
    box(.2, .08, .3, jacketDark, 0, .52, 0, torso);
    box(.01, .44, .02, SURV.strap, .125, .26, 0, torso);
    // mochila
    box(.14, .36, .3, SURV.pack, -.19, .28, 0, torso); box(.06, .14, .26, SURV.strap, -.28, .2, 0, torso);
    for (const z of [-.13, .13]) box(.26, .04, .04, SURV.strap, -.02, .4, z, torso);
    // cabeça
    box(.08, .08, .08, SURV.skin, 0, .6, 0, torso);
    const head = new T.Mesh(new T.SphereGeometry(.115, 16, 12), SURV.skin); head.scale.set(1, 1.12, .95); head.position.y = .72; torso.add(head);
    const hair = new T.Mesh(new T.SphereGeometry(.122, 16, 10, 0, Math.PI * 2, 0, Math.PI * .55), SURV.hair); hair.position.set(-.015, .735, 0); hair.rotation.z = .25; torso.add(hair);
    for (const z of [-.04, .04]) box(.01, .018, .025, SURV.hair, .108, .74, z, torso);
    // braços: direito segura a lanterna à frente, esquerdo balança
    const right = limb(torso, 0, .47, .25, .3, .28, .1, jacket, jacket);
    right.top.rotation.z = 1.25; right.knee.rotation.z = .2;
    box(.09, .09, .08, SURV.skin, 0, -.32, 0, right.knee);
    const torch = new T.Group(); torch.position.set(0, -.33, 0); torch.rotation.z = -3.02; right.knee.add(torch);
    box(.05, .2, .05, M.dark, 0, .02, 0, torch);
    const lensMat = new T.MeshStandardMaterial({ color: 0x332f28, emissive: 0xfff2cf, emissiveIntensity: 0 });
    const lens = new T.Mesh(new T.CylinderGeometry(.035, .035, .02, 12), lensMat); lens.position.y = .13; torch.add(lens);
    const left = limb(torso, 0, .47, -.25, .3, .28, .1, jacket, jacket);
    box(.09, .09, .08, SURV.skin, 0, -.32, 0, left.knee); left.knee.rotation.z = .25;
    const light = new T.SpotLight(0xfff0d0, 0, 18, .42, .5, 1.3); light.position.set(.5, 1.32, .25); light.target.position.set(4, 1, .25); g.add(light, light.target);
    const tagCanvas = document.createElement('canvas'); tagCanvas.width = 256; tagCanvas.height = 64;
    const tg = tagCanvas.getContext('2d'); tg.font = 'bold 30px system-ui'; tg.textAlign = 'center'; tg.fillStyle = p.color; tg.fillText(p.name.slice(0, 16), 128, 42);
    const tag = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(tagCanvas), depthTest: false, transparent: true, opacity: .8 }));
    tag.scale.set(1.1, .28, 1); tag.position.y = 2.05; g.add(tag);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    scene.add(g);
    return { g, light, body, torso, legs, left, right, lensMat, phase: 0, x: p.x, y: p.y, a: p.a };
  }
  function animateAvatar(av, p, dt) {
    const walking = p.status === 'alive' && p.moving, run = walking && p.run;
    if (walking) av.phase += dt * (run ? 11 : 7);
    const amp = walking ? (run ? .75 : .45) : 0, sw = Math.sin(av.phase);
    av.swing = (av.swing || 0) + (amp - (av.swing || 0)) * Math.min(1, dt * 8);
    const a = av.swing;
    av.legs[0].top.rotation.z = sw * a; av.legs[1].top.rotation.z = -sw * a;
    av.legs[0].knee.rotation.z = -Math.max(0, -sw) * a * 1.2; av.legs[1].knee.rotation.z = -Math.max(0, sw) * a * 1.2;
    av.left.top.rotation.z = -sw * a * .8;
    av.right.top.rotation.z = 1.25 + Math.sin(av.phase * 2) * .04 * a;
    av.body.position.y = walking ? Math.abs(Math.cos(av.phase)) * (run ? .05 : .03) : 0;
    av.torso.rotation.z = run ? -.22 : (p.status === 'alive' && !walking ? Math.sin(performance.now() / 900) * .015 : -.05 * a);
  }
  // ---------- formas orgânicas ----------
  // desloca vértices ao longo da normal com um ruído barato: nada fica liso como primitiva
  function lumpy(geo, amp, f = 9, seed = 1) {
    const p = geo.attributes.position, v = new T.Vector3(); geo.computeVertexNormals(); const n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const d = (Math.sin(v.x * f + seed) * Math.sin(v.y * f * 1.3 + seed * 2) * Math.sin(v.z * f * .9 + seed * 3) + Math.sin(v.y * f * 2.7 + seed) * .35) * amp;
      p.setXYZ(i, v.x + n.getX(i) * d, v.y + n.getY(i) * d, v.z + n.getZ(i) * d);
    }
    geo.computeVertexNormals(); return geo;
  }
  // osso fino com junta saliente na ponta de cima, crescendo para -y
  function boneLimb(r0, r1, len, mat, knob = 1.35, seed = 1) {
    const pts = [new T.Vector2(.001, -len)];
    for (let i = 10; i >= 0; i--) { const t = i / 10; let r = lerp(r0, r1, t) * (1 - .22 * Math.sin(t * Math.PI)); if (t < .14) r *= lerp(knob, 1, t / .14); if (t > .9) r *= lerp(1, knob * .85, (t - .9) / .1); pts.push(new T.Vector2(Math.max(.003, r), -t * len)); }
    pts.push(new T.Vector2(.001, 0));
    const m = new T.Mesh(lumpy(new T.LatheGeometry(pts, 12), r0 * .09, 40, seed), mat); m.castShadow = true; return m;
  }
  const lathe = (pts, mat, seg = 18, amp = 0, seed = 1) => { const g = new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg); if (amp) lumpy(g, amp, 14, seed); const m = new T.Mesh(g, mat); m.castShadow = true; return m; };
  // dedo em 3 falanges (grupos encadeados) — guardados para fechar/abrir a mão
  function finger(len, r, mat, nailMat, parent) {
    let at = parent; const joints = [];
    for (let k = 0; k < 3; k++) {
      const j = new T.Group(); j.position.y = k ? -len * (1 - k * .18) : 0; at.add(j); joints.push(j);
      const seg = new T.Mesh(new T.CapsuleGeometry(r * (1 - k * .15), len * (1 - (k + 1) * .18), 3, 6), mat); seg.position.y = -len * (1 - (k + 1) * .18) / 2; j.add(seg); at = j;
    }
    const claw = new T.Mesh(new T.ConeGeometry(r * .9, len * .7, 6), nailMat); claw.rotation.x = Math.PI; claw.position.y = -len * .62; at.add(claw);
    return joints;
  }

  const monster = new T.Group(); scene.add(monster);
  const mParts = {};
  {
    // pele: cinza-esverdeada, veias roxas, hematomas, cicatrizes; o mesmo desenho vira relevo (bump)
    const skinTex = canvasTexture(512, (g, s) => {
      g.fillStyle = '#9a9585'; g.fillRect(0, 0, s, s); speckle(g, s, 14000, .07, .14);
      grime(g, s, 40, 'rgba(70,60,95,.45)', 60); grime(g, s, 26, 'rgba(95,25,18,.45)', 40); grime(g, s, 30, 'rgba(60,70,40,.35)', 50);
      g.strokeStyle = 'rgba(50,45,90,.6)'; g.lineWidth = 2;
      for (let i = 0; i < 60; i++) { let x = RAND() * s, y = RAND() * s; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (RAND() - .5) * 36; y += 8 + RAND() * 16; g.lineTo(x, y); } g.stroke(); }
      g.strokeStyle = 'rgba(40,10,8,.75)'; g.lineWidth = 3;
      for (let i = 0; i < 9; i++) { const x = RAND() * s, y = RAND() * s, l = 30 + RAND() * 70, a = RAND() * Math.PI; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); for (let k = 0; k < l; k += 7) { const px = x + Math.cos(a) * k, py = y + Math.sin(a) * k; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px - Math.sin(a) * 5, py + Math.cos(a) * 5); g.lineTo(px + Math.sin(a) * 5, py - Math.cos(a) * 5); g.stroke(); g.lineWidth = 3; } }
    }, [1, 2]);
    const gownTex = canvasTexture(512, (g, s) => {
      g.fillStyle = '#a49e88'; g.fillRect(0, 0, s, s);
      g.strokeStyle = 'rgba(50,45,35,.3)'; g.lineWidth = 1; for (let i = 0; i < 90; i++) { g.beginPath(); g.moveTo(0, i * 6 + RAND() * 2); g.lineTo(s, i * 6 + RAND() * 4); g.stroke(); }
      grime(g, s, 90, 'rgba(60,50,25,.5)', 70); grime(g, s, 30, 'rgba(80,6,4,.85)', 50);
      g.fillStyle = 'rgba(70,5,3,.75)'; for (let i = 0; i < 22; i++) { const x = RAND() * s; g.fillRect(x, s * .2 + RAND() * s * .3, 2 + RAND() * 4, 40 + RAND() * 140); }
      g.fillStyle = '#2b2620'; g.font = 'bold 64px monospace'; g.fillText('31', s * .58, s * .3);
    });
    const bandTex = canvasTexture(256, (g, s) => {
      g.fillStyle = '#cfc6a8'; g.fillRect(0, 0, s, s); g.strokeStyle = 'rgba(90,80,50,.5)'; for (let i = 0; i < 20; i++) { g.beginPath(); g.moveTo(0, i * 13); g.lineTo(s, i * 13 + 6); g.stroke(); }
      grime(g, s, 16, 'rgba(90,70,30,.35)', 40);
      for (const x of [s * .09, s * .91]) { const gr = g.createRadialGradient(x, s * .5, 2, x, s * .5, 52); gr.addColorStop(0, 'rgba(60,0,0,1)'); gr.addColorStop(1, 'rgba(90,10,5,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(60,0,0,.9)'; g.fillRect(x - 3, s * .5, 6, s * .5); }
    });
    const SKIN = material(0x6c7066, .5, 0, { map: skinTex, bumpMap: skinTex, bumpScale: 1.4 });
    const GOWN = material(0x76715f, .95, 0, { map: gownTex, bumpMap: gownTex, bumpScale: .6, side: T.DoubleSide });
    const BAND = material(0x9c947c, 1, 0, { map: bandTex, bumpMap: bandTex, bumpScale: .8 }), STRAP = material(0x3a2c1c, .8), BUCKLE = material(0x8d8a7c, .35, .8);
    const MOUTH = new T.MeshBasicMaterial({ color: 0x120101 }), TOOTH = material(0x8f8160, .45), CLAW = material(0x1d1610, .35, .1);
    const WET = material(0x4a0705, .18, 0, { emissive: 0x1a0000 }), BONE = material(0xbdb49a, .6), STITCH = material(0x15100c, .9);
    const cap = (r, len, mat) => new T.Mesh(new T.CapsuleGeometry(r, len, 4, 10), mat);

    // tronco esquelético: caixa torácica estreita, barriga funda, coluna e clavículas saltadas
    const torso = new T.Group(); torso.position.y = 1.02; monster.add(torso);
    const chest = lathe([[.001, -.02], [.1, 0], [.115, .12], [.13, .3], [.19, .5], [.205, .66], [.2, .78], [.15, .88], [.06, .94], [.001, .95]], SKIN, 20, .006, 3);
    chest.scale.set(1, 1, .6); torso.add(chest);
    for (let i = 0; i < 7; i++) for (const sd of [-1, 1]) {
      const rib = new T.Mesh(new T.TorusGeometry(.15 - i * .008, .009, 5, 12, Math.PI * .42), BONE);
      rib.position.set(sd * .01, .74 - i * .055, .02); rib.rotation.set(Math.PI / 2 + .25, 0, sd > 0 ? -.15 : Math.PI + .15); rib.scale.set(1, .62, 1); torso.add(rib);
    }
    for (let i = 0; i < 11; i++) { const v = new T.Mesh(new T.SphereGeometry(.022, 8, 6), SKIN); v.position.set(0, .1 + i * .075, -.115 + Math.sin(i / 10 * Math.PI) * -.02); v.scale.set(1, .7, .8); torso.add(v); }
    for (const sd of [-1, 1]) { const cl = cap(.014, .17, BONE); cl.rotation.z = sd * (Math.PI / 2 - .25); cl.position.set(sd * .1, .86, .07); torso.add(cl); }
    // ferida aberta costurada no peito
    const wound = new T.Mesh(new T.SphereGeometry(.05, 12, 8), WET); wound.scale.set(1.6, .3, .35); wound.rotation.z = -.6; wound.position.set(.04, .5, .115); torso.add(wound);
    for (let i = 0; i < 7; i++) { const st = box(.004, .045, .004, STITCH, -.04 + i * .025, .45 + i * .015, .125, torso); st.rotation.z = .9; }
    // camisa de força rasgada: aberta na frente, pendurada nos ombros
    const jacket = new T.Mesh(new T.CylinderGeometry(.235, .2, .66, 18, 4, true, .75, Math.PI * 2 - 1.5), GOWN);
    lumpy(jacket.geometry, .012, 18, 5); jacket.position.y = .48; jacket.scale.z = .68; jacket.castShadow = true; torso.add(jacket);
    for (let i = 0; i < 3; i++) { box(.47, .04, .02, STRAP, 0, .2 + i * .19, -.14, torso); box(.05, .06, .02, BUCKLE, .21, .2 + i * .19, -.05, torso); }
    for (let i = 0; i < 4; i++) { const hang = box(.035, .45 + RAND() * .35, .01, STRAP, -.19 + i * .13, -.12, .1 - (i % 2) * .2, torso); hang.rotation.z = (RAND() - .5) * .4; hang.userData.sway = RAND() * 6; (mParts.straps ||= []).push(hang); }
    const neck = boneLimb(.05, .042, .24, SKIN, 1.1, 7); neck.rotation.x = Math.PI - .5; neck.position.set(0, .82, .02); torso.add(neck);
    // cabeça alongada e deformada, vendada; boca rasgada até as bochechas
    const head = new T.Group(); head.position.set(0, 1.02, .16); torso.add(head);
    const skull = new T.Mesh(lumpy(new T.SphereGeometry(.14, 28, 22), .012, 22, 9), SKIN); skull.scale.set(.82, 1.3, .98); head.add(skull);
    for (const sd of [-1, 1]) {
      const cheek = new T.Mesh(new T.SphereGeometry(.04, 10, 8), SKIN); cheek.position.set(sd * .075, -.03, .09); cheek.scale.set(.8, 1.2, .6); head.add(cheek);
      const ear = new T.Mesh(lumpy(new T.SphereGeometry(.03, 8, 6), .006, 40), SKIN); ear.position.set(sd * .118, .0, -.01); ear.scale.set(.4, 1, .8); head.add(ear);
      const nost = new T.Mesh(new T.SphereGeometry(.009, 6, 5), MOUTH); nost.position.set(sd * .012, -.035, .135); head.add(nost);
      // corte do sorriso rasgado
      const cut = box(.05, .006, .006, WET, sd * .07, -.085 + .012, .105, head); cut.rotation.z = sd * .35; cut.rotation.y = -sd * .5;
    }
    const band = new T.Mesh(new T.CylinderGeometry(.126, .131, .095, 22, 1, true), BAND); band.position.set(0, .035, .005); band.scale.z = 1.13; head.add(band);
    const band2 = band.clone(); band2.position.y = .07; band2.rotation.z = .18; band2.scale.set(1.02, .6, 1.15); head.add(band2);
    for (const sx of [-.045, .045]) for (let k = 0; k < 3; k++) { const drip = box(.008, .05 + RAND() * .1, .006, material(0x3a0302, .2), sx + (k - 1) * .011, -.04 - k * .012, .13, head); drip.rotation.z = (RAND() - .5) * .2; }
    const brow = new T.Mesh(new T.SphereGeometry(.05, 10, 8), SKIN); brow.position.set(0, .11, .1); brow.scale.set(2, .5, .8); head.add(brow);
    const jaw = new T.Group(); jaw.position.set(0, -.08, .02); head.add(jaw);
    const jawBone = new T.Mesh(lumpy(new T.SphereGeometry(.09, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), .006, 30, 4), SKIN); jawBone.scale.set(1, 1.7, 1.15); jawBone.position.set(0, -.02, .02); jaw.add(jawBone);
    const mouth = new T.Mesh(new T.SphereGeometry(.056, 12, 10), MOUTH); mouth.scale.set(1.05, 1.7, .4); mouth.position.set(0, -.1, .1); head.add(mouth);
    const tongue = new T.Mesh(new T.CapsuleGeometry(.018, .06, 3, 6), WET); tongue.rotation.x = 1.3; tongue.position.set(0, -.07, .07); jaw.add(tongue);
    for (let i = 0; i < 11; i++) {
      const a = -.7 + i * .14, l = .03 + RAND() * .03;
      const up = new T.Mesh(new T.ConeGeometry(.007, l, 4), TOOTH); up.rotation.x = Math.PI; up.rotation.z = (RAND() - .5) * .5; up.position.set(Math.sin(a) * .07, -.072 - l / 2, .1 + Math.cos(a) * .015); head.add(up);
      const low = new T.Mesh(new T.ConeGeometry(.006, l * .9, 4), TOOTH); low.rotation.z = (RAND() - .5) * .6; low.position.set(Math.sin(a) * .065, -.03 + l / 2 - .02, .095 + Math.cos(a) * .015); jaw.add(low);
    }
    for (let i = 0; i < 16; i++) { const hair = box(.004, .2 + RAND() * .26, .004, material(0x14110e, 1), (RAND() - .5) * .22, -.06, -.02 - RAND() * .1, head); hair.rotation.set((RAND() - .5) * .7, 0, (RAND() - .5) * .6); }
    // membros: ossudos, juntas saltadas, dedos de 3 falanges com garras
    const fingers = [];
    const limb = (r, upper, lower, hand, seed) => {
      const root = new T.Group();
      root.add(boneLimb(r * 1.05, r * .8, upper + r * 1.6, SKIN, 1.3, seed));
      const joint = new T.Group(); joint.position.y = -upper - r * 1.6; root.add(joint);
      const knob = new T.Mesh(lumpy(new T.SphereGeometry(r * 1.05, 10, 8), r * .1, 50), SKIN); joint.add(knob);
      joint.add(boneLimb(r * .9, r * .55, lower + r * 1.8, SKIN, 1.15, seed + 3));
      const end = new T.Group(); end.position.y = -lower - r * 1.8; joint.add(end);
      if (hand) {
        const palm = new T.Mesh(lumpy(new T.BoxGeometry(.075, .095, .03, 3, 3, 2), .004, 60), SKIN); palm.position.y = -.035; end.add(palm);
        for (let f = 0; f < 4; f++) { const base = new T.Group(); base.position.set(-.028 + f * .019, -.08, .006); base.rotation.x = -.2; end.add(base); fingers.push(finger(.07 + (f === 1 || f === 2 ? .02 : 0), .0085, SKIN, CLAW, base)); }
        const th = new T.Group(); th.position.set(.04, -.03, .015); th.rotation.z = -.7; end.add(th); fingers.push(finger(.05, .009, SKIN, CLAW, th));
      } else {
        const foot = new T.Mesh(lumpy(new T.BoxGeometry(.085, .045, .2, 3, 2, 4), .006, 40), SKIN); foot.position.set(0, -.02, .06); end.add(foot);
        for (let t = 0; t < 4; t++) { const toe = new T.Mesh(new T.CapsuleGeometry(.009, .03, 3, 6), SKIN); toe.rotation.x = Math.PI / 2; toe.position.set(-.03 + t * .02, -.03, .17); end.add(toe); }
      }
      return { root, joint };
    };
    const armL = limb(.04, .5, .52, true, 11), armR = limb(.04, .5, .52, true, 17);
    armL.root.position.set(-.25, .8, -.01); armR.root.position.set(.25, .8, -.01); torso.add(armL.root, armR.root);
    for (const sd of [-1, 1]) { const sh = new T.Mesh(lumpy(new T.SphereGeometry(.06, 12, 10), .006, 40), SKIN); sh.position.set(sd * .23, .8, -.01); torso.add(sh); }
    const legL = limb(.06, .44, .46, false, 23), legR = limb(.06, .44, .46, false, 29);
    legL.root.position.set(-.1, 1.02, 0); legR.root.position.set(.1, 1.02, 0);
    for (const l of [legL, legR]) { const shorts = new T.Mesh(lumpy(new T.CylinderGeometry(.09, .1, .3, 12, 3, true), .01, 30), GOWN); shorts.position.y = -.12; l.root.add(shorts); }
    monster.add(legL.root, legR.root);
    Object.assign(mParts, { armL: armL.root, armR: armR.root, elbowL: armL.joint, elbowR: armR.joint, legL: legL.root, legR: legR.root, kneeL: legL.joint, kneeR: legR.joint, head, torso, jaw, chest, fingers, twitch: 0, twitchAt: 0, spasm: 0, spasmAt: 0 });
    monster.scale.setScalar(1.14);
    monster.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
  const mView = { x: 41, y: 25.5, a: Math.PI, phase: 0 };
  // A Enfermeira: alta, magra, pescoço comprido, rosto enfaixado; segura a caixinha de música
  const nurse = new T.Group(); nurse.visible = false; scene.add(nurse);
  const nurseParts = {};
  {
    const uniTex = canvasTexture(512, (g, s) => {
      g.fillStyle = '#c9c7b8'; g.fillRect(0, 0, s, s); speckle(g, s, 9000, .05, .1);
      grime(g, s, 50, 'rgba(90,80,50,.4)', 70);
      const lg = g.createLinearGradient(0, s * .6, 0, s); lg.addColorStop(0, 'rgba(60,50,30,0)'); lg.addColorStop(1, 'rgba(55,40,20,.8)'); g.fillStyle = lg; g.fillRect(0, 0, s, s);
      grime(g, s, 26, 'rgba(110,8,5,.85)', 45);
      g.fillStyle = 'rgba(95,6,4,.8)'; for (let i = 0; i < 26; i++) { const x = RAND() * s; g.fillRect(x, RAND() * s * .5, 2 + RAND() * 3, 30 + RAND() * 150); }
      g.fillStyle = '#e8e4d4'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(s * .5, s * .08 + i * 34, 5, 0, 7); g.fill(); }
    });
    const wrapTex = canvasTexture(256, (g, s) => {
      g.fillStyle = '#d8d0b6'; g.fillRect(0, 0, s, s);
      g.strokeStyle = 'rgba(110,95,60,.55)'; g.lineWidth = 2; for (let i = 0; i < 22; i++) { g.beginPath(); g.moveTo(0, i * 12); g.lineTo(s, i * 12 + 18); g.stroke(); }
      grime(g, s, 20, 'rgba(100,80,40,.4)', 30);
      const gr = g.createRadialGradient(s * .5, s * .62, 4, s * .5, s * .62, 70); gr.addColorStop(0, 'rgba(70,0,0,1)'); gr.addColorStop(1, 'rgba(90,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s);
      g.fillStyle = 'rgba(60,0,0,.9)'; for (let i = 0; i < 5; i++) g.fillRect(s * .42 + i * 9, s * .62, 3, 40 + RAND() * 60);
    });
    const capTex = canvasTexture(128, (g, s) => { g.fillStyle = '#e4e0d2'; g.fillRect(0, 0, s, s); grime(g, s, 8, 'rgba(90,80,50,.4)', 30); g.fillStyle = '#8e1410'; g.fillRect(s * .42, s * .2, s * .16, s * .6); g.fillRect(s * .22, s * .42, s * .56, s * .16); });
    const UNI = material(0xd0cec0, .9, 0, { map: uniTex, bumpMap: uniTex, bumpScale: .5, side: T.DoubleSide });
    const PALE = material(0xb4ad9c, .55, 0, { bumpMap: uniTex, bumpScale: .4 }), WRAP = material(0xcfc7ad, 1, 0, { map: wrapTex, bumpMap: wrapTex, bumpScale: 1 });
    const STOCK = material(0x6f6c62, .8), SHOE = material(0x141210, .4), HAIR = material(0x070605, .9), CAP = material(0xe0dccd, .85, 0, { map: capTex });
    const WOOD = material(0x4a2c1a, .5), BRASS = material(0x9b7a3a, .3, .9), VOID = new T.MeshBasicMaterial({ color: 0x050101 });
    // pernas finas de meia, sapatos
    const legs = [];
    for (const sd of [-1, 1]) {
      const lg = new T.Group(); lg.position.set(sd * .08, .86, 0); nurse.add(lg); legs.push(lg);
      lg.add(boneLimb(.05, .035, .86, STOCK, 1.1, 3 + sd));
      const shoe = new T.Mesh(lumpy(new T.BoxGeometry(.075, .06, .2, 2, 2, 3), .004, 40), SHOE); shoe.position.set(0, -.84, .04); lg.add(shoe);
    }
    // uniforme: cintura apertada, saia rasgada na barra
    const dress = lathe([[.001, .5], [.28, .52], [.25, .7], [.17, .95], [.13, 1.1], [.15, 1.22], [.17, 1.34], [.18, 1.44], [.1, 1.53], [.05, 1.56]], UNI, 24, .01, 4);
    { const p = dress.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < .56) p.setY(i, p.getY(i) + (Math.sin(i * 1.7) * .5 + .5) * .06); p.needsUpdate = true; dress.geometry.computeVertexNormals(); }
    dress.scale.z = .72; nurse.add(dress);
    const apron = new T.Mesh(new T.CylinderGeometry(.19, .27, .55, 12, 2, true, -.75, 1.5), UNI); apron.position.set(0, .82, .01); apron.scale.z = .78; nurse.add(apron);
    box(.3, .04, .22, material(0x2a1d14, .6), 0, 1.1, 0, nurse).scale.z = .9;
    // pescoço longo demais
    const neck = new T.Group(); neck.position.set(0, 1.52, .0); nurse.add(neck);
    const neckM = boneLimb(.04, .035, .24, PALE, 1, 9); neckM.rotation.x = Math.PI; neck.add(neckM);
    const head = new T.Group(); head.position.set(0, .28, .02); neck.add(head);
    const skull = new T.Mesh(lumpy(new T.SphereGeometry(.115, 24, 18), .006, 25, 2), WRAP); skull.scale.set(.88, 1.18, .95); head.add(skull);
    // camadas de faixa tortas, uma fresta de olho e a boca costurada
    for (let i = 0; i < 4; i++) { const w = new T.Mesh(new T.CylinderGeometry(.106, .108, .045, 20, 1, true), WRAP); w.position.y = -.07 + i * .045; w.rotation.z = (RAND() - .5) * .3; w.rotation.x = (RAND() - .5) * .2; w.scale.set(1, 1, 1.08); head.add(w); }
    const eye = new T.Mesh(new T.SphereGeometry(.016, 8, 6), VOID); eye.scale.set(1.6, .6, .5); eye.position.set(-.035, .025, .1); head.add(eye);
    const glint = new T.Mesh(new T.SphereGeometry(.004, 6, 4), new T.MeshBasicMaterial({ color: 0xd8d2b0 })); glint.position.set(-.035, .026, .108); head.add(glint);
    const slit = box(.07, .012, .01, VOID, 0, -.06, .102, head); slit.rotation.z = .08;
    for (let i = 0; i < 6; i++) box(.003, .028, .004, material(0x1a0a06, .9), -.03 + i * .012, -.06, .107, head);
    const nCap = new T.Mesh(new T.BoxGeometry(.19, .07, .13), CAP); nCap.position.set(0, .14, -.01); nCap.rotation.x = -.25; head.add(nCap);
    // cabelo preto comprido caindo pela frente e pelas costas
    const hair = [];
    for (let i = 0; i < 26; i++) {
      const a = RAND() * Math.PI * 2, back = Math.cos(a) < .3, len = back ? .45 + RAND() * .35 : .25 + RAND() * .3;
      const h = new T.Group(); h.position.set(Math.sin(a) * .1, .07, Math.cos(a) * .09); head.add(h);
      const strand = box(.012 + RAND() * .012, len, .004, HAIR, 0, -len / 2, 0, h); strand.castShadow = true; h.rotation.set(Math.cos(a) * .25, 0, -Math.sin(a) * .2); h.userData.s = RAND() * 6; h.userData.bx = h.rotation.x; hair.push(h);
    }
    // braços finos, cotovelos dobrados, segurando a caixinha de música na frente do peito
    const arms = [];
    for (const sd of [-1, 1]) {
      const sh = new T.Group(); sh.position.set(sd * .17, 1.42, 0); nurse.add(sh);
      sh.add(boneLimb(.032, .026, .3, PALE, 1.2, 13 + sd)); sh.rotation.set(-.35, 0, sd * .12);
      const el = new T.Group(); el.position.y = -.3; sh.add(el); el.rotation.x = -1.25;
      el.add(boneLimb(.027, .02, .27, PALE, 1.15, 19 + sd));
      const hd = new T.Group(); hd.position.y = -.27; el.add(hd);
      const palm = new T.Mesh(lumpy(new T.BoxGeometry(.05, .07, .018, 2, 2, 1), .003, 70), PALE); palm.position.y = -.03; hd.add(palm);
      for (let f = 0; f < 4; f++) { const b = new T.Group(); b.position.set(-.018 + f * .012, -.065, 0); b.rotation.x = .5; hd.add(b); finger(.045, .006, PALE, material(0x3b2a20, .4), b); }
      arms.push({ sh, el });
    }
    const musicBox = new T.Group(); musicBox.position.set(0, 1.1, .3); nurse.add(musicBox);
    box(.17, .09, .12, WOOD, 0, 0, 0, musicBox); box(.18, .015, .13, BRASS, 0, .052, 0, musicBox);
    const lid = new T.Group(); lid.position.set(0, .055, -.06); musicBox.add(lid); box(.17, .02, .12, WOOD, 0, .01, .06, lid); lid.rotation.x = -1.2;
    const dancer = new T.Mesh(new T.ConeGeometry(.012, .05, 8), material(0xd9c9b4, .5)); dancer.position.set(0, .085, 0); musicBox.add(dancer);
    const crank = new T.Group(); crank.position.set(.09, 0, 0); musicBox.add(crank); box(.01, .005, .005, BRASS, .005, 0, 0, crank); box(.004, .035, .004, BRASS, .012, .015, 0, crank);
    Object.assign(nurseParts, { head, neck, legs, arms, hair, crank, dancer, musicBox, body: dress });
    nurse.scale.setScalar(1.06);
    nurse.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
  if (/[?&]sndebug/.test(location.search)) window.__snScene = { scene, camera, monster, nurse, mParts, nurseParts, T };
  // vulto que atravessa o corredor
  const phantom = new T.Group(); phantom.visible = false; scene.add(phantom);
  { const shade = new T.MeshBasicMaterial({ color: 0x020202 });
    const b = new T.Mesh(new T.CapsuleGeometry(.22, 1.1, 4, 8), shade); b.position.y = 1.05; phantom.add(b);
    const h = new T.Mesh(new T.SphereGeometry(.16, 10, 8), shade); h.position.y = 1.85; phantom.add(h); }
  let phantomRun = null, blackout = { room: '', until: 0 }, jump = 0, fxSeen = -1;
  // poeira no facho
  const dustCount = 110, dustPos = new Float32Array(dustCount * 3), dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) { const z = -.8 - RAND() * 4, spread = -z * .55; dustPos.set([(RAND() - .5) * spread, (RAND() - .5) * spread, z], i * 3); dustSeed[i] = RAND() * 10; }
  const dustGeo = new T.BufferGeometry(); dustGeo.setAttribute('position', new T.BufferAttribute(dustPos, 3));
  const dust = new T.Points(dustGeo, new T.PointsMaterial({ color: 0xd9cfb8, size: .007, transparent: true, opacity: .22, depthWrite: false, blending: T.AdditiveBlending }));
  camera.add(dust);
  const groundItems = new Map();

  let width = 0, height = 0, flash = 0, lastNow = 0, lightningAt = 8 + RAND() * 12;
  function resize() {
    const w = canvas.clientWidth || 800, h = canvas.clientHeight || 450;
    if (w === width && h === height) return;
    width = w; height = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  function itemMesh(kind) {
    const g = new T.Group();
    if (kind === 'fusivel') { cyl(.03, .14, material(0xd8c9a0, .5), 0, 0, 0, g).rotation.z = Math.PI / 2; cyl(.033, .03, M.metal, .07, 0, 0, g).rotation.z = Math.PI / 2; cyl(.033, .03, M.metal, -.07, 0, 0, g).rotation.z = Math.PI / 2; }
    if (kind === 'correia') { const t = new T.Mesh(new T.TorusGeometry(.12, .015, 6, 24), M.dark); t.scale.set(1, .5, 1); g.add(t); }
    if (kind === 'volante') { const t = new T.Mesh(new T.TorusGeometry(.13, .018, 8, 24), M.red); g.add(t); box(.26, .02, .02, M.red, 0, 0, 0, g); box(.02, .26, .02, M.red, 0, 0, 0, g); }
    if (kind === 'alicate') { box(.18, .025, .025, material(0xa02020, .6), -.05, .02, 0, g).rotation.z = .2; box(.18, .025, .025, material(0xa02020, .6), -.05, -.02, 0, g).rotation.z = -.2; box(.08, .03, .03, M.metal, .09, 0, 0, g); }
    return g;
  }
  let heldKind = '';

  function draw(snap, localId, view, now) {
    resize();
    const dt = Math.min(.1, (now - (lastNow || now)) / 1000); lastNow = now;
    const k = 1 - Math.exp(-dt * 12);
    const me = snap.players.find(p => p.id === localId) || snap.players[0];
    const tNow = now / 1000;
    if (fxSeen < 0) fxSeen = snap.fx.reduce((a, f) => Math.max(a, f.id), 0);
    for (const f of snap.fx) {
      if (f.id <= fxSeen) continue; fxSeen = f.id;
      if (f.type === 'scare' && f.kind === 'run') phantomRun = { x: f.x, y: f.y, a: f.a, t: 0 };
      if (f.type === 'scare' && f.kind === 'blackout') blackout = { room: f.room, until: tNow + 3.8 };
      if (f.type === 'caught' && f.who === localId) jump = 1.1;
    }
    const nurseNear = snap.nurse ? Math.hypot(snap.nurse.x - view.x, snap.nurse.y - view.y) : 99;
    const powered = new Set();
    for (const [id, rooms] of Object.entries(POWER)) if (snap.gens[id] >= GENERATORS[id].steps.length) rooms.forEach(r => powered.add(r));
    if (snap.circuit) ROOMS.forEach(r => powered.add(r.id));
    // luzes de cômodo
    for (const r of roomLights) {
      const on = powered.has(r.room.id);
      if (on !== r.on) { r.on = on; r.light.visible = on; }
      if (on) {
        r.flicker += dt;
        let f = Math.sin(r.flicker * 37) > .985 ? .25 : 1;
        if (blackout.room === r.room.id && tNow < blackout.until) f = Math.random() < .08 ? .6 : 0;
        if (nurseNear < 9) f *= Math.random() < .25 ? .05 : .7;
        r.light.intensity = (snap.circuit ? 5.5 : 7) * f;
        r.fixtures.forEach(t => { t.material.emissiveIntensity = 1.4 * f; });
      } else r.fixtures.forEach(t => { t.material.emissiveIntensity = 0; });
    }
    for (const e of emergency) {
      e.l.visible = !snap.circuit;
      const blink = (Math.sin(now / 1000 * 2.2 + e.seed) + 1) / 2;
      let ef = 1;
      if (nurseNear < 9) ef = Math.random() < .3 ? 0 : 1.4;
      e.l.intensity = (1.2 + blink * 2.4) * ef; e.bulb.material.emissiveIntensity = (.5 + blink * 2) * ef;
    }
    // geradores, armários, quadro, porta
    for (const id of Object.keys(GENERATORS)) {
      const done = snap.gens[id] >= GENERATORS[id].steps.length;
      const g = props.get(id)?.userData;
      if (g) { g.lamp.material.emissive.set(done ? 0x30ff60 : snap.gens[id] ? 0xffa020 : 0xff2010); if (done) g.wheel.rotation.x += dt * 14; }
    }
    lamps.forEach((l, i) => l.material.emissive.set(snap.gens[`g${i + 1}`] >= GENERATORS[`g${i + 1}`].steps.length ? 0x30ff60 : 0xff2010));
    lever.rotation.z = lerp(lever.rotation.z, snap.circuit ? -1.2 : 0, k);
    for (const [spot, prop] of Object.entries(lockerOf)) {
      const leaf = props.get(prop)?.userData.leaf;
      if (leaf) leaf.rotation.y = lerp(leaf.rotation.y, snap.searched[spot] ? -1.9 : 0, k);
    }
    chainMesh.visible = !snap.chain;
    const bar = props.get('barricada')?.userData;
    if (bar) {
      const p = snap.barricade;
      bar.planks.forEach((pl, i) => { pl.visible = p < (i + 1) / 7; });
      bar.chair.visible = p < .75; bar.cabinet.position.x = lerp(bar.cabinet.position.x, -SOLIDS.find(s => s.id === 'barricada').w * S * .2 - p * 2.2, k);
      bar.cabinet.visible = p < 1;
    }
    leafL.rotation.y = lerp(leafL.rotation.y, snap.doorOpen ? 1.6 : 0, k * .6);
    leafR.rotation.y = lerp(leafR.rotation.y, snap.doorOpen ? -1.6 : 0, k * .6);
    exitSign.material.color.set(snap.doorOpen ? 0x3aff7a : 0x0e4020);
    for (const door of innerDoors) {
      const open = snap.doors ? snap.doors[door.d.id] !== false : !door.d.closed;
      const kd = 1 - Math.exp(-dt * (open ? 7 : 11));
      for (const l of door.leaves) { l.angle = lerp(l.angle, open ? 1.5 : 0, kd); l.pivot.rotation.y = l.angle * l.dir * door.swing; }
    }
    const consoleLamp = props.get('console')?.userData.lamp;
    if (consoleLamp) consoleLamp.material.emissiveIntensity = Math.sin(tNow * 6) > 0 ? 1.6 : .1;

    // itens no chão
    const seenItems = new Set();
    for (const it of snap.ground) {
      seenItems.add(it.id);
      if (!groundItems.has(it.id)) { const m = itemMesh(it.item); m.position.set(it.x * S, .08, it.y * S); m.rotation.x = Math.PI / 2; scene.add(m); groundItems.set(it.id, m); }
      groundItems.get(it.id).rotation.z += dt;
    }
    for (const [id, m] of groundItems) if (!seenItems.has(id)) { scene.remove(m); groundItems.delete(id); }

    // monstro
    const ms = snap.monster;
    mView.x = lerp(mView.x, ms.x, k); mView.y = lerp(mView.y, ms.y, k);
    let da = ms.a - mView.a; da = Math.atan2(Math.sin(da), Math.cos(da)); mView.a += da * k;
    const speed = { patrol: 4, investigate: 6, hunt: 9, retreat: 6, dormant: 0 }[ms.mode] || 4;
    if (ms.moving) mView.phase += dt * speed;
    const sw = Math.sin(mView.phase) * (ms.moving ? .55 : .04);
    monster.position.set(mView.x * S, ms.moving ? Math.abs(Math.sin(mView.phase)) * .05 : 0, mView.y * S); monster.rotation.y = -mView.a + Math.PI / 2;
    const hunt = ms.mode === 'hunt';
    // andar manco: perna direita arrasta
    mParts.legL.rotation.x = sw; mParts.legR.rotation.x = -sw * .6;
    mParts.kneeL.rotation.x = Math.max(0, -Math.sin(mView.phase)) * .9 + .15; mParts.kneeR.rotation.x = Math.max(0, Math.sin(mView.phase)) * .5 + .1;
    const reach = hunt ? -1.45 : -.15;
    mParts.armL.rotation.x = reach + (hunt ? sw * .25 : -sw * .35); mParts.armR.rotation.x = reach * (hunt ? .92 : 1) - (hunt ? sw * .25 : -sw * .35);
    mParts.armL.rotation.z = hunt ? .1 : .18; mParts.armR.rotation.z = hunt ? -.1 : -.12;
    mParts.elbowL.rotation.x = hunt ? -.25 : -.35 - Math.max(0, sw) * .3; mParts.elbowR.rotation.x = hunt ? -.4 : -.2;
    mParts.torso.rotation.x = hunt ? .5 : .32; mParts.torso.rotation.z = Math.sin(mView.phase * .5) * .06;
    // tiques na cabeça (puxões bruscos) e mandíbula que abre ao caçar
    if (tNow > mParts.twitchAt) { mParts.twitch = (Math.random() - .5) * (hunt ? 1.4 : .9); mParts.twitchAt = tNow + .25 + Math.random() * (hunt ? .6 : 1.8); }
    mParts.head.rotation.z = lerp(mParts.head.rotation.z, mParts.twitch, Math.min(1, dt * 25));
    mParts.head.rotation.x = hunt ? -.55 : -.25 + Math.sin(tNow * .7) * .1; mParts.head.rotation.y = Math.sin(tNow * 1.7) * .2;
    mParts.jaw.rotation.x = hunt ? .55 + Math.sin(tNow * 18) * .08 : .18 + Math.sin(tNow * 2.3) * .05;
    (mParts.straps || []).forEach(st => { st.rotation.x = Math.sin(tNow * 3 + st.userData.sway) * .25 + (ms.moving ? sw * .3 : 0); });
    // respiração funda e espasmos: um braço dá um tranco, dedos abrem e fecham
    const breath = 1 + Math.sin(tNow * (hunt ? 5 : 1.6)) * (hunt ? .045 : .03);
    mParts.chest.scale.set(breath, 1, .6 * (1 + (breath - 1) * 1.6));
    if (tNow > mParts.spasmAt) { mParts.spasm = 1; mParts.spasmSide = Math.random() < .5 ? 'armL' : 'armR'; mParts.spasmAt = tNow + 1.2 + Math.random() * (hunt ? 1.5 : 4); }
    mParts.spasm = Math.max(0, mParts.spasm - dt * 6);
    if (mParts.spasm > 0) { mParts[mParts.spasmSide].rotation.z += (mParts.spasmSide === 'armL' ? 1 : -1) * mParts.spasm * .5; mParts.torso.rotation.z += (Math.random() - .5) * mParts.spasm * .2; }
    const curl = hunt ? .35 + Math.sin(tNow * 9) * .25 : .55 + Math.sin(tNow * 1.3) * .2;
    mParts.fingers.forEach((f, i) => f.forEach((j, k) => { j.rotation.x = -(curl + Math.sin(tNow * 3 + i) * .08) * (k ? 1 : .6); }));
    // às vezes, parado, a cabeça tomba de lado quase 90°
    if (!ms.moving && !hunt) mParts.head.rotation.z += Math.max(0, Math.sin(tNow * .35)) * .9;
    if (ms.mode === 'dormant') { monster.position.y = -.35; mParts.torso.rotation.x = 1.1; mParts.head.rotation.x = .5; }

    // A Enfermeira e o vulto
    nurse.visible = !!snap.nurse;
    if (snap.nurse) {
      const n = snap.nurse;
      nurse.position.set(n.x * S + (n.phase === 'here' ? (Math.random() - .5) * .02 : 0), n.phase === 'warn' ? -.05 : 0, n.y * S);
      nurse.rotation.y = -n.a + Math.PI / 2;
      // aviso: surge curvada com a cabeça caída e vai se erguendo; depois encara tremendo
      const rise = n.phase === 'warn' ? Math.min(1, Math.max(0, 1 - (n.t ?? 1) / 2.2)) : 1, here = n.phase === 'here';
      nurse.position.y = (rise - 1) * .25;
      nurseParts.neck.rotation.x = (1 - rise) * 1.1 + (here ? Math.sin(tNow * 2) * .04 : 0);
      nurseParts.head.rotation.z = here ? .55 + Math.sin(tNow * 23) * .06 + (Math.random() < .04 ? (Math.random() - .5) * .5 : 0) : .25 + (1 - rise) * .3;
      nurseParts.head.rotation.x = here ? -.1 + Math.sin(tNow * 31) * .02 : .3;
      nurseParts.body.rotation.z = Math.sin(tNow * .9) * .025;
      nurseParts.crank.rotation.x -= dt * (here ? 3 : 5); nurseParts.dancer.rotation.y += dt * (here ? 2 : 3);
      nurseParts.hair.forEach(h => { h.rotation.x = h.userData.bx + Math.sin(tNow * 1.4 + h.userData.s) * .05; });
      nurseParts.arms.forEach((a, i) => { a.el.rotation.x = -1.25 + Math.sin(tNow * 3 + i) * .03; });
    }
    if (phantomRun) {
      phantomRun.t += dt;
      const off = -2.2 + phantomRun.t * 6.5;
      phantom.visible = phantomRun.t < .7;
      phantom.position.set((phantomRun.x + Math.cos(phantomRun.a) * off) * S, 0, (phantomRun.y + Math.sin(phantomRun.a) * off) * S);
      phantom.rotation.y = -phantomRun.a;
      if (phantomRun.t > .8) phantomRun = null;
    } else phantom.visible = false;

    // jogadores remotos
    const seen = new Set();
    for (const p of snap.players) {
      if (p.id === localId) continue;
      seen.add(p.id);
      let av = avatars.get(p.id); if (!av) { av = avatar(p); avatars.set(p.id, av); }
      av.x = lerp(av.x, p.x, k); av.y = lerp(av.y, p.y, k);
      let d = p.a - av.a; d = Math.atan2(Math.sin(d), Math.cos(d)); av.a += d * k;
      av.g.visible = p.status !== 'escaped' && p.status !== 'dead' && !p.hide;
      av.g.position.set(av.x * S, p.status === 'down' ? .14 : 0, av.y * S);
      animateAvatar(av, p, dt);
      av.g.rotation.set(p.status === 'down' ? 1.3 : 0, -av.a, 0, 'YXZ');
      av.light.intensity = p.light && p.status === 'alive' && !p.hide ? 16 : 0;
      av.lensMat.emissiveIntensity = av.light.intensity ? 2.2 : 0;
    }
    for (const [id, av] of avatars) if (!seen.has(id)) { scene.remove(av.g); avatars.delete(id); }

    // câmera
    let cx = view.x, cy = view.y, eye = EYE + (view.bob || 0), yaw = view.yaw, pitch = view.pitch;
    if (me?.status === 'down') eye = .45;
    if (me && (me.status === 'dead' || me.status === 'escaped')) {
      const alive = snap.players.find(p => p.status === 'alive' || p.status === 'down');
      if (alive) {
        const av = avatars.get(alive.id) || alive;
        cx = av.x - Math.cos(av.a) * 1.6; cy = av.y - Math.sin(av.a) * 1.6; eye = 2.3; yaw = av.a; pitch = -.35;
      } else { cx = 30.9; cy = 33; eye = 2.2; yaw = -Math.PI / 2; pitch = .1; }
    }
    camera.position.set(cx * S, eye, cy * S);
    const dir = new T.Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
    camera.up.set(0, 1, 0);
    camera.lookAt(camera.position.clone().add(dir));
    if (me?.status === 'down') camera.rotateZ(.35);
    if (jump > 0) {
      jump -= dt;
      const fwd = new T.Vector3(); camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      monster.position.set(camera.position.x + fwd.x * .8, camera.position.y - 2.2, camera.position.z + fwd.z * .75);
      monster.rotation.y = Math.atan2(-fwd.x, -fwd.z);
      mParts.armL.rotation.x = mParts.armR.rotation.x = -1.7; mParts.armL.rotation.z = .5; mParts.armR.rotation.z = -.5;
      mParts.torso.rotation.x = .25; mParts.head.rotation.x = -.15; mParts.jaw.rotation.x = 1.05;
      mParts.head.rotation.z = Math.sin(tNow * 40) * .3;
      // encaixa o ROSTO bem na frente da câmera
      monster.updateMatrixWorld(true);
      const hp = mParts.head.getWorldPosition(new T.Vector3());
      const want = camera.position.clone().addScaledVector(fwd, .5 + Math.max(0, jump - .9) * 1.5); want.y -= .04;
      monster.position.add(want.sub(hp));
      camera.rotateZ((Math.random() - .5) * .08); camera.rotateX((Math.random() - .5) * .05);
    }

    // lanterna: treme perto do monstro
    const near = Math.hypot(ms.x - (me?.x ?? cx), ms.y - (me?.y ?? cy));
    const lit = view.light && me?.status === 'alive' && !me?.hide;
    let intensity = lit ? 26 : 0;
    if (lit && near < 7 && ms.mode !== 'dormant') intensity *= Math.random() < (7 - near) / 18 ? .1 : 1;
    if (jump > 0) intensity = 5 + Math.random() * 4; // perto do rosto: luz forte demais estoura
    flashlight.intensity = intensity; lens.material.color.set(lit ? 0xfff6dc : 0x333333);
    dust.visible = intensity > 5;
    const dp = dustGeo.attributes.position;
    for (let i = 0; i < dustCount; i++) { dp.array[i * 3] += Math.sin(tNow * .5 + dustSeed[i]) * .0006; dp.array[i * 3 + 1] += Math.cos(tNow * .4 + dustSeed[i] * 2) * .0005; }
    dp.needsUpdate = true;
    hand.visible = me?.status === 'alive' && !me?.hide;
    hand.position.y = -.17 + (view.bob || 0) * .35; hand.position.x = Math.min(.17, .2 * camera.aspect * .62) + (view.sway || 0) * .04;
    hand.rotation.z = (view.sway || 0) * .4; hand.rotation.x = .06 + (view.bob || 0) * .3 + (near < 5 && ms.mode === 'hunt' ? (Math.random() - .5) * .03 : 0);
    if ((me?.item || '') !== heldKind) { heldKind = me?.item || ''; heldItem.clear(); if (heldKind) heldItem.add(itemMesh(heldKind)); }
    heldItem.visible = hand.visible;
    // posiciona o facho na lente da mão (ou no peito, se a mão está escondida)
    if (hand.visible) {
      hand.updateMatrix(); lensWorld.set(-.005, .02, -.18).applyMatrix4(hand.matrix); aimWorld.set(-.01, 0, -6).applyMatrix4(hand.matrix);
      flashlight.position.copy(lensWorld); flashlight.target.position.copy(aimWorld);
    } else { flashlight.position.set(.1, -.2, 0); flashlight.target.position.set(0, -.05, -5); }
    faceLight.intensity = jump > 0 ? .35 + Math.random() * .3 : 0;

    // relâmpago (pelas janelas do pátio / clima)
    lightningAt -= dt;
    if (lightningAt <= 0) { flash = 1; lightningAt = 10 + Math.random() * 18; draw.onThunder?.(); }
    flash = Math.max(0, flash - dt * 3.5);
    sky.intensity = flash > .6 || (flash > .2 && flash < .35) ? flash * .9 : 0;
    const strike = flash > .6 || (flash > .2 && flash < .35) ? flash : 0;
    for (const w of windows) { w.tex.offset.y += dt * .35; w.glass.material.emissiveIntensity = .06 + strike * 3.5; w.patch.material.opacity = strike * .55; }
    for (const sw of swingers) { sw.pivot.rotation.z = Math.sin(tNow * .9 + sw.seed) * .12; sw.pivot.rotation.x = Math.cos(tNow * .7 + sw.seed) * .06; sw.bulb.material.emissiveIntensity = Math.random() < .02 ? 1.2 : .2; }
    brokenTube.material.emissiveIntensity = Math.random() < .035 ? 2 + Math.random() * 2 : 0;
    ambient.intensity = me?.status === 'alive' ? .08 : .14;
    camera.updateMatrixWorld(); assignPool();
    renderer.render(scene, camera);
  }

  function dispose() { renderer.dispose(); }
  return { draw, resize, dispose };
}
