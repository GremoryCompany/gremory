const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), data = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/cine.json'), 'utf8'));
const mod = import('data:text/javascript;base64,' + fs.readFileSync(path.join(root, 'assets/js/cine.js')).toString('base64'));
test('catálogo tem títulos únicos com vídeos válidos', () => {
  assert.ok(data.items.length > 200); const ids = new Set();
  for (const i of data.items) { assert.ok(!ids.has(i.id), i.id); ids.add(i.id); assert.ok(i.t.length > 2 && i.eps.length, i.id); for (const [v, s] of i.eps) { assert.match(v, /^[\w-]{11}$/); assert.ok(s > 60); } }
});
test('categorias de assistir oferecem vídeos e Séries inclui as séries já cadastradas',async()=>{
  const {belongsToCategory}=await mod;
  for(const category of ['filme','serie','anime']){
    const items=data.items.filter(item=>belongsToCategory(item,category));
    assert.ok(items.length>0,category);assert.ok(items.every(item=>item.eps.length>0));
  }
  assert.equal(belongsToCategory({k:'filme'},'serie'),false);
  assert.equal(belongsToCategory({k:'dorama'},'serie'),true);
});
test('a grade da TV é a mesma para todos e emenda um programa no outro', async () => {
  const {buildChannels, onAir} = await mod, chans = buildChannels(data.items); assert.ok(chans.length >= 7);
  for (const c of chans) for (const now of [1.8e12, 1.8e12 + 7654321]) {
    const {offset, list} = onAir(c, now, 5); assert.ok(offset >= 0 && offset < list[0].s); assert.ok(list[0].start <= now && list[0].end > now - 1000);
    for (let k = 1; k < list.length; k++) assert.equal(list[k].start, list[k - 1].end);
    assert.equal(onAir(c, list[0].end + 500, 1).list[0].id, list[1].id);
  }
});

