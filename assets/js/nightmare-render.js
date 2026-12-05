import { WIDTH, HEIGHT, OBSTACLES, RESCUE, MONSTERS } from './nightmare-engine.js';

const LIGHTS = [[124, 335, 100], [642, 262, 132], [1160, 316, 106], [RESCUE.x, RESCUE.y, 149], [319, 816, 80]];
const ITEM = { ammo: ['#f6c47e', '●'], syringe: ['#8ae1ce', '+'], medkit: ['#f78386', '+'], badge: ['#c8d8fb', '◇'] };
const WALL = { depot: '#4b5a54', garage: '#495458', office: '#565248', cargo: '#694f49', car: '#517476', barrier: '#706351' };
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

function prepareStreet() {
  const layer = document.createElement('canvas'); layer.width = WIDTH; layer.height = HEIGHT;
  const ctx = layer.getContext('2d');
  let seed = 4923;
  function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  ctx.fillStyle = '#283332'; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#333b39'; ctx.fillRect(14, 323, WIDTH - 28, 218); ctx.fillRect(569, 14, 184, HEIGHT - 28);
  ctx.strokeStyle = '#49514a'; ctx.lineWidth = 6; ctx.strokeRect(16, 16, WIDTH - 32, HEIGHT - 32);
  ctx.strokeStyle = '#615e49'; ctx.lineWidth = 2; ctx.setLineDash([27, 24]);
  ctx.beginPath(); ctx.moveTo(18, 417); ctx.lineTo(WIDTH - 18, 417); ctx.moveTo(659, 18); ctx.lineTo(659, 323); ctx.moveTo(659, 541); ctx.lineTo(659, 822); ctx.stroke(); ctx.setLineDash([]);
  for (let i = 0; i < 4500; i++) {
    const x = random() * WIDTH, y = random() * HEIGHT;
    ctx.fillStyle = i % 3 ? '#0b151325' : '#c7d7c11c'; ctx.fillRect(x, y, 1 + random() * 4, 1 + random() * 2);
  }
  for (let i = 0; i < 27; i++) {
    const x = random() * WIDTH, y = random() * HEIGHT;
    const shade = ctx.createLinearGradient(x - 32, y, x + 36, y + 6);
    shade.addColorStop(0, '#2c48432a'); shade.addColorStop(.7, '#6b8b7c55'); shade.addColorStop(1, '#0f26263a');
    ctx.fillStyle = shade; ctx.beginPath(); ctx.ellipse(x, y, 17 + random() * 35, 3 + random() * 9, -.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#171c1c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + 11); ctx.lineTo(x + 8, y + 16); ctx.lineTo(x + 25, y + 12); ctx.stroke();
  }
  ctx.save(); ctx.translate(RESCUE.x, RESCUE.y); ctx.fillStyle = '#6d6543';
  ctx.fillRect(-87, -56, 174, 113); ctx.strokeStyle = '#e3c26f'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]); ctx.strokeRect(-82, -51, 164, 103); ctx.setLineDash([]);
  ctx.fillStyle = '#1f2524'; ctx.fillRect(-48, -16, 99, 52); ctx.fillStyle = '#d6c894'; ctx.fillRect(-50, -24, 96, 51);
  ctx.fillStyle = '#9aa4a0'; ctx.fillRect(27, -19, 12, 36); ctx.fillStyle = '#aa5951'; ctx.fillRect(-45, -16, 59, 6);
  ctx.fillStyle = '#68c8cb'; ctx.fillRect(-45, -23, 6, 12); ctx.fillStyle = '#f18762'; ctx.fillRect(-45, 16, 6, 10);
  ctx.fillStyle = '#fff0b3'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('VAN DE RESGATE', 0, 51); ctx.restore();

  for (const b of OBSTACLES) {
    ctx.fillStyle = '#101716'; ctx.fillRect(b.x + 9, b.y + 12, b.w, b.h);
    ctx.fillStyle = WALL[b.kind]; ctx.fillRect(b.x, b.y, b.w, b.h - 7);
    ctx.fillStyle = '#202826'; ctx.fillRect(b.x, b.y + b.h - 10, b.w, 10);
    ctx.strokeStyle = '#808975'; ctx.lineWidth = 2; ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 13);
    ctx.strokeStyle = '#1d252441';
    for (let offset = 11; offset < b.w - 7; offset += b.kind === 'cargo' ? 8 : 16) {
      ctx.beginPath(); ctx.moveTo(b.x + offset, b.y + 4); ctx.lineTo(b.x + offset, b.y + b.h - 13); ctx.stroke();
    }
    if (b.w > 200) {
      for (let vent = 0; vent < 4; vent++) {
        const x = b.x + 19 + vent * 21;
        ctx.fillStyle = '#242d29'; ctx.fillRect(x, b.y + 23, 14, 23);
        ctx.fillStyle = '#687775'; ctx.fillRect(x + 2, b.y + 25, 10, 2);
      }
      ctx.fillStyle = '#95896b'; ctx.fillRect(b.x + b.w * .61, b.y + b.h - 18, b.w * .26, 8);
      ctx.fillStyle = '#bec1a8'; ctx.textAlign = 'left'; ctx.font = 'bold 13px system-ui';
      ctx.fillText(b.kind === 'depot' ? 'DEPÓSITO 04' : b.kind === 'office' ? 'PORTARIA' : 'OFICINA', b.x + 20, b.y + b.h - 27);
    }
    if (b.kind === 'car') {
      ctx.fillStyle = '#253f40'; ctx.fillRect(b.x + 22, b.y + 6, 15, b.h - 17); ctx.fillRect(b.x + 72, b.y + 6, 16, b.h - 17);
      ctx.fillStyle = '#edb37b'; ctx.fillRect(b.x + b.w - 10, b.y + 6, 6, 11); ctx.fillRect(b.x + b.w - 10, b.y + b.h - 22, 6, 11);
    }
  }
  for (const [x, y] of LIGHTS) {
    ctx.fillStyle = '#172522'; ctx.fillRect(x - 4, y - 4, 9, 15);
    ctx.fillStyle = '#ecb179'; ctx.fillRect(x - 5, y - 5, 11, 6);
  }
  return layer;
}

function drawPlayer(ctx, player, mine) {
  if (player.status === 'dead') return;
  const down = player.status === 'down';
  ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(down ? .65 : player.angle);
  ctx.fillStyle = '#091412bb'; ctx.beginPath(); ctx.ellipse(-2, 4, down ? 19 : 16, down ? 8 : 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = down ? '#6a423e' : player.color; ctx.fillRect(-10, -8, down ? 26 : 17, 16);
  ctx.fillStyle = '#233637'; ctx.fillRect(-10, -7, 8, 14); ctx.fillStyle = '#d6b89a';
  ctx.beginPath(); ctx.arc(6, 0, 6, 0, Math.PI * 2); ctx.fill();
  if (!down) { ctx.fillStyle = '#172221'; ctx.fillRect(7, -2, 17, 4); }
  ctx.restore();
  ctx.strokeStyle = mine ? '#fff3bd' : player.color;
  ctx.lineWidth = mine ? 2 : 1; ctx.beginPath(); ctx.arc(player.x, player.y, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = down ? '#ffaba2' : '#f1f4e9';
  ctx.fillText(down ? `${player.name} · ${Math.ceil(player.bleed)}s` : player.name, player.x, player.y - 23);
}

function drawMonster(ctx, enemy, time) {
  const kind = MONSTERS[enemy.kind]; if (!kind) return;
  ctx.save(); ctx.translate(enemy.x, enemy.y);
  const swing = Math.sin(time / 92 + enemy.id) * 4;
  ctx.fillStyle = '#0d1010c9'; ctx.beginPath(); ctx.ellipse(3, 5, kind.radius * 1.15, kind.radius * .7, .4, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = enemy.kind === 'bruto' ? 8 : 4; ctx.strokeStyle = enemy.hit > 0 ? '#ffebca' : '#343534';
  ctx.beginPath(); ctx.moveTo(-kind.radius * .6, -3); ctx.lineTo(-kind.radius - 5, 10 + swing); ctx.moveTo(kind.radius * .6, -3); ctx.lineTo(kind.radius + 5, 10 - swing); ctx.stroke();
  ctx.fillStyle = enemy.hit > 0 ? '#ffe1af' : kind.color;
  ctx.beginPath(); ctx.ellipse(0, -4, kind.radius * .74, kind.radius * .79, .22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#232829'; ctx.fillRect(-kind.radius * .45, -kind.radius * .3, kind.radius * .9, 6);
  ctx.fillStyle = enemy.kind === 'vulto' ? '#d1f2ff' : '#fcac76'; ctx.fillRect(-5, -kind.radius * .22, 2, 2); ctx.fillRect(3, -kind.radius * .22, 2, 2);
  ctx.restore();
}

function glow(ctx, x, y, radius, strength) {
  const light = ctx.createRadialGradient(x, y, 5, x, y, radius);
  light.addColorStop(0, `rgba(0,0,0,${strength})`); light.addColorStop(.45, `rgba(0,0,0,${strength * .72})`); light.addColorStop(1, 'transparent');
  ctx.fillStyle = light; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function createNightmareRenderer(canvas) {
  const ctx = canvas.getContext('2d'), street = prepareStreet();
  const darkness = document.createElement('canvas'), shade = darkness.getContext('2d');
  const camera = { x: 0, y: 0, scale: 1 };
  const eased = new Map();
  function interpolate(entity) {
    const previous = eased.get(entity.id);
    const pos = previous && Math.hypot(previous.x - entity.x, previous.y - entity.y) < 140 ?
      { x: previous.x + (entity.x - previous.x) * .38, y: previous.y + (entity.y - previous.y) * .38 } : entity;
    eased.set(entity.id, { x: pos.x, y: pos.y });
    return { ...entity, x: pos.x, y: pos.y };
  }
  function draw(state, mine, now, pointer) {
    if (!state || !canvas.clientWidth || !canvas.clientHeight) return;
    const w = canvas.clientWidth, h = canvas.clientHeight, pixel = Math.min(devicePixelRatio || 1, 1.65);
    const bufferW = Math.round(w * pixel), bufferH = Math.round(h * pixel);
    if (canvas.width !== bufferW || canvas.height !== bufferH) {
      canvas.width = darkness.width = bufferW; canvas.height = darkness.height = bufferH;
    }
    const players = state.players.map(interpolate), enemies = state.enemies.map(interpolate);
    const remaining = new Set([...players, ...enemies].map(e => e.id));
    for (const id of eased.keys()) if (!remaining.has(id)) eased.delete(id);
    const local = players.find(p => p.id === mine);
    const focus = (local?.status !== 'dead' && local) || players.find(p => p.status === 'alive') || RESCUE;
    const scale = Math.max(w / 1090, h / 760, .58);
    camera.scale = scale;
    camera.x = clamp(focus.x - w / scale / 2, 0, Math.max(0, WIDTH - w / scale));
    camera.y = clamp(focus.y - h / scale / 2, 0, Math.max(0, HEIGHT - h / scale));
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0); ctx.fillStyle = '#0a1513'; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.scale(scale, scale); ctx.translate(-camera.x, -camera.y); ctx.drawImage(street, 0, 0);
    for (const item of state.loot) {
      const [color, mark] = ITEM[item.kind] || ITEM.ammo;
      ctx.fillStyle = '#0e1716'; ctx.fillRect(item.x - 9, item.y - 8, 18, 16); ctx.strokeStyle = color; ctx.lineWidth = 1.7; ctx.strokeRect(item.x - 9, item.y - 8, 18, 16);
      ctx.fillStyle = color; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(mark, item.x, item.y + 4);
    }
    enemies.forEach(enemy => drawMonster(ctx, enemy, now)); players.forEach(player => drawPlayer(ctx, player, player.id === mine));
    for (const shot of state.shots) {
      ctx.strokeStyle = '#ffe4a8'; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(shot.x + Math.cos(shot.angle) * 18, shot.y + Math.sin(shot.angle) * 18);
      ctx.lineTo(shot.x + Math.cos(shot.angle) * shot.length, shot.y + Math.sin(shot.angle) * shot.length); ctx.stroke();
    }
    ctx.restore();

    shade.setTransform(pixel, 0, 0, pixel, 0, 0); shade.clearRect(0, 0, w, h);
    shade.globalCompositeOperation = 'source-over'; shade.fillStyle = 'rgba(1,9,12,.79)'; shade.fillRect(0, 0, w, h);
    shade.save(); shade.scale(scale, scale); shade.translate(-camera.x, -camera.y);
    shade.globalCompositeOperation = 'destination-out';
    for (const [x, y, radius] of LIGHTS) glow(shade, x, y, radius, .76 + .08 * Math.sin(now / 280 + x));
    for (const p of players) {
      if (p.status === 'dead') continue;
      glow(shade, p.x, p.y, p.id === mine ? 122 : 64, .88);
      if (!p.light || p.status !== 'alive') continue;
      const angle = p.id === mine && pointer ? Math.atan2(pointer.y - p.y, pointer.x - p.x) : p.angle;
      shade.save(); shade.beginPath(); shade.moveTo(p.x, p.y); shade.arc(p.x, p.y, 275, angle - .46, angle + .46); shade.closePath(); shade.clip();
      glow(shade, p.x, p.y, 275, .98); shade.restore();
    }
    shade.restore(); ctx.drawImage(darkness, 0, 0, w, h);
    ctx.strokeStyle = '#b4e0db29'; ctx.lineWidth = .8; ctx.beginPath();
    for (let i = 0; i < 95; i++) {
      const x = ((i * 91.7 + now * .099) % (w + 50)) - 25, y = (i * 131.3 + now * .49) % (h + 14);
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 13);
    }
    ctx.stroke();
  }
  function position(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: camera.x + (event.clientX - bounds.left) / camera.scale, y: camera.y + (event.clientY - bounds.top) / camera.scale };
  }
  return { draw, position };
}
