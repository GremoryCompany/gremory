// Sanatório São Lázaro — visão em primeira pessoa (Three.js)
import * as T from '../vendor/three/three.module.js';
import { W, H, FLOOR, ROOM_AT, ROOMS, SOLIDS, SPOTS, GENERATORS, LEVER, CHAIN, POWER, EXIT_CELLS, NOTES, wallAt } from './sanatorio-engine.js';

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
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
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
  const ceilTex = canvasTexture(256, (g, s) => { g.fillStyle = '#4a4a44'; g.fillRect(0, 0, s, s); speckle(g, s, 4000, .05, .15); grime(g, s, 30, 'rgba(40,30,10,.5)', 70); }, [W / 2, 31 / 2]);
  const ceiling = new T.Mesh(new T.PlaneGeometry(W * S, 31 * S), material(0xffffff, 1, 0, { map: ceilTex }));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(W * S / 2, WALL_H, 31 * S / 2); scene.add(ceiling);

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
      case 'esconderijo': box(w, 2.15, d, material(0x3b2c22, .85), 0, 1.07, 0, g); box(w * .02, 1.9, d * .9, M.dark, 0, 1.05, 0, g);
        for (let i = 0; i < 5; i++) box(w * .9, .02, .02, M.dark, 0, 1.6 + i * .05, d / 2 + .01, g);
        break;
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(g); props.set(s.id, g);
  }
  for (const s of SOLIDS) build(s);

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
  function floorDecal(x, y, r, paint, rot = RAND() * 6) {
    const tex = decalTexture(paint, 256, 256);
    const m = new T.Mesh(new T.PlaneGeometry(r, r), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x * S, .006, y * S); m.receiveShadow = true; scene.add(m);
  }
  const blood = (g, w) => {
    for (let i = 0; i < 9; i++) { const x = w / 2 + (RAND() - .5) * w * .5, y = w / 2 + (RAND() - .5) * w * .5, r = 15 + RAND() * 45; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(70,4,2,.95)'); gr.addColorStop(.7, 'rgba(50,3,2,.75)'); gr.addColorStop(1, 'rgba(40,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  };
  const drag = (g, w) => { g.strokeStyle = 'rgba(60,4,2,.7)'; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.lineWidth = 10 + RAND() * 14; g.beginPath(); g.moveTo(10, w / 2 + i * 12 - 12); g.bezierCurveTo(w * .3, w * .4 + RAND() * 40, w * .6, w * .6 - RAND() * 40, w - 10, w / 2 + i * 10); g.stroke(); } };
  for (const [x, y, r] of [[8.5, 9.5, 1.6], [6.8, 24.5, 2], [19.8, 16.6, 1.4], [30.5, 27.5, 1.8], [40.5, 26.5, 1.3], [13.5, 26.5, 1.5]]) floorDecal(x, y, r, blood);
  for (const [x, y, r] of [[21, 16.3, 3], [23.5, 20.5, 3.2], [9, 21.5, 2.6]]) floorDecal(x, y, r, drag, x === 23.5 ? Math.PI / 2 : 0);
  const paperMat = new T.MeshStandardMaterial({ color: 0xd9d3c0, roughness: 1 });
  for (let i = 0; i < 70; i++) {
    const room = ROOMS[Math.floor(RAND() * (ROOMS.length - 1))];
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
  wheelchair(27, 16.9, .7); wheelchair(10.5, 8, -1.2); wheelchair(23.6, 28, 2.4);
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
    light.position.set((room.x + room.w / 2) * S, WALL_H - .4, (room.y + room.h / 2) * S); light.visible = false; scene.add(light);
    roomLights.push({ room, light, fixtures, on: false, flicker: RAND() * 10 });
  }
  // luzes de emergência vermelhas antes do circuito
  const emergency = [[12, 16], [33, 16], [23, 9], [31, 26]].map(([x, y]) => {
    const l = new T.PointLight(0xff2a1a, 3, 10, 1.8); l.position.set(x * S, WALL_H - .3, y * S); scene.add(l);
    const bulb = new T.Mesh(new T.BoxGeometry(.25, .12, .12), new T.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2010, emissiveIntensity: 2 }));
    bulb.position.copy(l.position).setY(WALL_H - .08); scene.add(bulb); return { l, bulb, seed: RAND() * 50 };
  });

  // lanterna local
  const flashlight = new T.SpotLight(0xfff1d6, 26, 26, .46, .5, 1.25);
  flashlight.castShadow = true; flashlight.shadow.mapSize.set(mobile ? 512 : 1024, mobile ? 512 : 1024); flashlight.shadow.bias = -.0006;
  flashlight.shadow.camera.near = .2; flashlight.shadow.camera.far = 26;
  camera.add(flashlight); flashlight.position.set(.18, -.2, 0); flashlight.target.position.set(0, -.1, -5); camera.add(flashlight.target);
  const glow = new T.PointLight(0xc8d4d0, .5, 3.2, 2); camera.add(glow);
  // mão com lanterna (viewmodel)
  const hand = new T.Group(); camera.add(hand); hand.position.set(.24, -.24, -.62); hand.scale.setScalar(.62); hand.rotation.y = .08;
  cyl(.035, .26, material(0x2b2b2b, .4, .6), 0, 0, 0, hand).rotation.x = Math.PI / 2;
  const lens = new T.Mesh(new T.CircleGeometry(.04, 16), new T.MeshBasicMaterial({ color: 0xfff6dc })); lens.position.set(0, 0, -.131); lens.rotation.y = Math.PI; hand.add(lens);
  box(.09, .07, .16, material(0x2a2420, .9), .02, -.04, .1, hand);
  const heldItem = new T.Group(); camera.add(heldItem); heldItem.position.set(-.3, -.32, -.55);

  // ---------- jogadores remotos e monstro ----------
  const avatars = new Map();
  function avatar(p) {
    const g = new T.Group();
    const color = new T.Color(p.color);
    const body = new T.Mesh(new T.CapsuleGeometry(.24, .9, 4, 10), material(color.clone().multiplyScalar(.55), .85)); body.position.y = .95; g.add(body);
    const head = new T.Mesh(new T.SphereGeometry(.17, 14, 10), M.skin); head.position.y = 1.62; g.add(head);
    const light = new T.SpotLight(0xfff0d0, 0, 18, .42, .5, 1.3); light.position.set(.2, 1.35, 0); light.target.position.set(4, 1, 0); g.add(light, light.target);
    const torch = box(.06, .06, .25, M.dark, .25, 1.3, 0, g); torch.rotation.y = Math.PI / 2;
    const tagCanvas = document.createElement('canvas'); tagCanvas.width = 256; tagCanvas.height = 64;
    const tg = tagCanvas.getContext('2d'); tg.font = 'bold 30px system-ui'; tg.textAlign = 'center'; tg.fillStyle = p.color; tg.fillText(p.name.slice(0, 16), 128, 42);
    const tag = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(tagCanvas), depthTest: false, transparent: true, opacity: .8 }));
    tag.scale.set(1.1, .28, 1); tag.position.y = 2.05; g.add(tag);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    scene.add(g);
    return { g, light, body, x: p.x, y: p.y, a: p.a };
  }
  const monster = new T.Group(); scene.add(monster);
  const mParts = {};
  {
    const torso = new T.Mesh(new T.CapsuleGeometry(.22, .8, 4, 10), M.gown); torso.position.y = 1.45; torso.scale.set(1, 1, .7); monster.add(torso);
    const head = new T.Mesh(new T.SphereGeometry(.16, 14, 10), M.skin); head.position.set(0, 2.08, .05); head.scale.set(.9, 1.15, 1); monster.add(head);
    const band = new T.Mesh(new T.CylinderGeometry(.165, .165, .12, 16, 1, true), M.bandage); band.position.set(0, 2.1, .05); monster.add(band);
    const jaw = new T.Mesh(new T.SphereGeometry(.06, 12, 8), new T.MeshBasicMaterial({ color: 0x0a0202 })); jaw.scale.set(1, 1.7, .45); jaw.position.set(0, 1.96, .185); monster.add(jaw);
    for (const sx of [-.05, .05]) { const tooth = new T.Mesh(new T.BoxGeometry(.012, .03, .01), M.bandage); tooth.position.set(sx * .5, 2.0, .205); monster.add(tooth); }
    const limb = (len, r) => { const pivot = new T.Group(); const m = new T.Mesh(new T.CapsuleGeometry(r, len, 4, 8), M.skin); m.position.y = -len / 2 - r; pivot.add(m); return pivot; };
    mParts.armL = limb(.95, .055); mParts.armL.position.set(-.3, 1.78, 0); mParts.armR = limb(.95, .055); mParts.armR.position.set(.3, 1.78, 0);
    mParts.legL = limb(.75, .075); mParts.legL.position.set(-.12, .95, 0); mParts.legR = limb(.75, .075); mParts.legR.position.set(.12, .95, 0);
    monster.add(mParts.armL, mParts.armR, mParts.legL, mParts.legR); mParts.head = head; mParts.torso = torso;
    monster.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
  const mView = { x: 41, y: 25.5, a: Math.PI, phase: 0 };
  // A Enfermeira
  const nurse = new T.Group(); nurse.visible = false; scene.add(nurse);
  const nurseParts = {};
  {
    const dress = new T.Mesh(new T.CylinderGeometry(.16, .34, 1.15, 14), material(0xbfc0b4, .95)); dress.position.y = .62; nurse.add(dress);
    const chest = new T.Mesh(new T.CapsuleGeometry(.15, .35, 4, 10), material(0xbfc0b4, .95)); chest.position.y = 1.38; nurse.add(chest);
    const head = new T.Group(); head.position.y = 1.78; nurse.add(head);
    const face = new T.Mesh(new T.SphereGeometry(.12, 14, 10), material(0xcfc8b8, .8)); face.scale.set(.9, 1.15, .95); head.add(face);
    const hair = box(.27, .55, .1, material(0x0a0908, 1), 0, -.12, -.06, head); hair.castShadow = true;
    box(.26, .2, .05, material(0x0a0908, 1), 0, -.02, .1, head); // cabelo cobrindo o rosto
    box(.2, .06, .14, material(0xe8e6dc, .8), 0, .14, 0, head);
    for (const sx of [-.17, .17]) { const arm = new T.Mesh(new T.CapsuleGeometry(.035, .6, 4, 8), material(0xcfc8b8, .8)); arm.position.set(sx, 1.08, .02); nurse.add(arm); }
    nurseParts.head = head;
    nurse.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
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
    const sw = Math.sin(mView.phase) * (ms.moving ? .6 : .05);
    monster.position.set(mView.x * S, 0, mView.y * S); monster.rotation.y = -mView.a + Math.PI / 2;
    mParts.legL.rotation.x = sw; mParts.legR.rotation.x = -sw;
    const hunt = ms.mode === 'hunt';
    mParts.armL.rotation.x = hunt ? -1.3 + sw * .3 : -sw * .4 + .1; mParts.armR.rotation.x = hunt ? -1.3 - sw * .3 : sw * .4 + .1;
    mParts.torso.rotation.x = hunt ? .35 : .12; mParts.head.position.z = hunt ? .25 : .05;
    mParts.head.rotation.z = Math.sin(now / 1000 * (hunt ? 9 : 1.3)) * (hunt ? .15 : .3);
    monster.visible = ms.mode !== 'dormant' || true;
    if (ms.mode === 'dormant') { monster.position.y = -.25; mParts.torso.rotation.x = 1.0; }

    // A Enfermeira e o vulto
    nurse.visible = !!snap.nurse;
    if (snap.nurse) {
      const n = snap.nurse;
      nurse.position.set(n.x * S + (n.phase === 'here' ? (Math.random() - .5) * .02 : 0), n.phase === 'warn' ? -.05 : 0, n.y * S);
      nurse.rotation.y = -n.a + Math.PI / 2;
      nurseParts.head.rotation.z = n.phase === 'here' ? .55 + Math.sin(tNow * 13) * .05 : .25;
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
      av.g.position.set(av.x * S, p.status === 'down' ? -.6 : 0, av.y * S);
      av.g.rotation.set(p.status === 'down' ? 1.3 : 0, -av.a, 0, 'YXZ');
      av.light.intensity = p.light && p.status === 'alive' && !p.hide ? 16 : 0;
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
      monster.position.set(camera.position.x + fwd.x * .8, camera.position.y - 2.05, camera.position.z + fwd.z * .8);
      monster.rotation.y = Math.atan2(-fwd.x, -fwd.z);
      mParts.armL.rotation.x = mParts.armR.rotation.x = -1.9; mParts.torso.rotation.x = .2; mParts.head.position.z = .12;
      mParts.head.rotation.z = Math.sin(tNow * 40) * .25;
      camera.rotateZ((Math.random() - .5) * .08); camera.rotateX((Math.random() - .5) * .05);
    }

    // lanterna: treme perto do monstro
    const near = Math.hypot(ms.x - (me?.x ?? cx), ms.y - (me?.y ?? cy));
    const lit = view.light && me?.status === 'alive' && !me?.hide;
    let intensity = lit ? 26 : 0;
    if (lit && near < 7 && ms.mode !== 'dormant') intensity *= Math.random() < (7 - near) / 18 ? .1 : 1;
    if (jump > 0) intensity = 30;
    flashlight.intensity = intensity; lens.material.color.set(lit ? 0xfff6dc : 0x333333);
    dust.visible = intensity > 5;
    const dp = dustGeo.attributes.position;
    for (let i = 0; i < dustCount; i++) { dp.array[i * 3] += Math.sin(tNow * .5 + dustSeed[i]) * .0006; dp.array[i * 3 + 1] += Math.cos(tNow * .4 + dustSeed[i] * 2) * .0005; }
    dp.needsUpdate = true;
    hand.visible = me?.status === 'alive' && !me?.hide;
    hand.position.y = -.24 + (view.bob || 0) * .5; hand.rotation.z = (view.sway || 0) * .5;
    if ((me?.item || '') !== heldKind) { heldKind = me?.item || ''; heldItem.clear(); if (heldKind) heldItem.add(itemMesh(heldKind)); }
    heldItem.visible = hand.visible;

    // relâmpago (pelas janelas do pátio / clima)
    lightningAt -= dt;
    if (lightningAt <= 0) { flash = 1; lightningAt = 10 + Math.random() * 18; draw.onThunder?.(); }
    flash = Math.max(0, flash - dt * 3.5);
    sky.intensity = flash > .6 || (flash > .2 && flash < .35) ? flash * .9 : 0;
    ambient.intensity = me?.status === 'alive' ? .08 : .14;
    renderer.render(scene, camera);
  }

  function dispose() { renderer.dispose(); }
  return { draw, resize, dispose };
}
