const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'assets/models/cars');
const mod=import('data:text/javascript;base64,'+fs.readFileSync(path.join(root,'assets/js/car-catalog.js')).toString('base64'));
test('todo carro detalhado tem arquivo leve, rodas, pintura, som e crédito',async()=>{
  const {DETAILED_CARS,ENGINE_PROFILES}=await mod,lic=fs.readFileSync(path.join(dir,'LICENCAS.md'),'utf8'),audio=fs.readFileSync(path.join(root,'assets/js/race-audio.js'),'utf8');
  for(const [id,c] of Object.entries(DETAILED_CARS)){
    const b=fs.readFileSync(path.join(dir,id+'.glb'));assert.ok(b.length<1.3e6,id+' pesado');
    const g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString()),names=g.nodes.map(n=>n.name);
    for(const n of ['body','wheel0','wheel1','wheel2','wheel3'])assert.ok(names.includes(n),id+' '+n);
    assert.ok(g.materials.some(m=>m.name==='paint'),id);assert.ok(g.scenes[0].extras.spec.wb>2,id);
    assert.ok(ENGINE_PROFILES[id],id);assert.match(audio,new RegExp(`\\n  ${id}\\s*:`));assert.ok(lic.includes(c.url)&&lic.includes(c.by),id);
  }
});
