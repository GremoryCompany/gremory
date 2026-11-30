const ROOT = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
const cache = new Map();
const listeners = new Set();

export function spriteUrls(dex, { shiny = false, back = false } = {}) {
  const variant = (back ? 'back/' : '') + (shiny ? 'shiny/' : '');
  const path = 'versions/generation-iii/firered-leafgreen/' + variant + dex + '.png';
  return [
    ROOT + '/' + path,
    ROOT + '/' + variant + dex + '.png',
    'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/' + variant + dex + '.png'
  ];
}

export function onSpritesReady(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function spriteImage(species, options) {
  const urls = spriteUrls(species.dex, options);
  const key = urls[0];
  if (cache.has(key)) return cache.get(key);
  const entry = { image: new Image(), ready: false, failed: false, attempt: 0 };
  cache.set(key, entry);
  entry.image.decoding = 'async';
  entry.image.onload = () => {
    entry.ready = true;
    for (const listener of listeners) listener();
  };
  entry.image.onerror = () => {
    entry.attempt++;
    if (entry.attempt < urls.length) entry.image.src = urls[entry.attempt];
    else {
      entry.failed = true;
      for (const listener of listeners) listener();
    }
  };
  entry.image.src = urls[0];
  return entry;
}

export function preloadSprites(species) {
  for (const pokemon of species) spriteImage(pokemon, {});
}

function drawPlaceholder(context, x, y, size, dex, failed) {
  context.fillStyle = '#e1e8d9';
  context.beginPath();
  context.arc(x, y, size * .2, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#6b8060';
  context.fillRect(x - size * .2, y - 1, size * .4, 3);
  context.font = 'bold 11px monospace';
  context.textAlign = 'center';
  context.fillText('#' + String(dex).padStart(3, '0'), x, y + size * .4);
  if (failed) context.fillText('sem imagem', x, y + size * .55);
}

export function drawPokemon(context, species, x, y, scale, time, shiny = false, back = false) {
  if (!species) return;
  const sprite = spriteImage(species, { shiny, back });
  const size = 80 * scale;
  const bob = Math.sin(time * 3) * 1.5;
  context.save();
  context.imageSmoothingEnabled = false;
  context.fillStyle = 'rgba(0,0,0,.22)';
  context.beginPath();
  context.ellipse(x, y + size * .32, size * .25, size * .065, 0, 0, Math.PI * 2);
  context.fill();
  if (sprite.ready) {
    context.drawImage(sprite.image, Math.round(x - size / 2), Math.round(y - size * .6 + bob), size, size);
  } else drawPlaceholder(context, x, y, size, species.dex, sprite.failed);
  if (shiny) {
    context.fillStyle = '#ffe780';
    context.font = 'bold ' + Math.round(16 * scale) + 'px monospace';
    context.fillText('✦', x + Math.cos(time * 2) * size * .35, y - size * .4);
  }
  context.restore();
}

