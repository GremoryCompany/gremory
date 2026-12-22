const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'assets/models/race/kit'),js=fs.readFileSync(path.join(root,'assets/js/race-kit.js'),'utf8');
const read=n=>{const b=fs.readFileSync(path.join(dir,n+'.glb'));return{size:b.length,g:JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString())}};
const names=n=>read(n).g.nodes.map(x=>x.name);
test('cenário de cada tema é leve e não repete modelo entre arquivos',()=>{
  const common=names('comum');for(const t of ['serra','orla','neon']){const k=read(t);assert.ok(k.size<1.6e6,t+' pesado: '+k.size);for(const n of names(t))assert.ok(!common.includes(n),n)}
  assert.ok(read('comum').size<8e5);
});
test('todo modelo citado no código existe nos arquivos',()=>{
  const all=new Set(['comum','serra','orla','neon'].flatMap(names));
  const used=new Set([...js.matchAll(/'((?:predio|pinheiro|telao)\d|pinheiro_longe|seta_[ab]|poste|portico|arquibancada|barreira|ponto|maquina|arvore_rua|hidrante|lixeira|capim(?:_o)?|arbusto(?:_o)?|paredao|salva|pranchas|barco|quiosque|montanhas|ilhas)'/g)].map(m=>m[1]));
  assert.ok(used.size>25);for(const n of used)assert.ok(all.has(n),'falta '+n);
  for(const n of ['rocha1','rocha4','palmeira1','palmeira3','orla1','orla3','guardasol1','guardasol2'])assert.ok(all.has(n),n);
});
test('texturas do chão e do céu existem',()=>{for(const f of ['ceu-serra','ceu-orla','grama','mato','rocha','areia','grama-n','areia-n'])assert.ok(fs.existsSync(path.join(dir,f+'.webp')),f)});
