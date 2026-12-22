const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const mod=import('data:text/javascript;base64,'+fs.readFileSync(path.join(__dirname,'../assets/js/net-smooth.js')).toString('base64'));
const L=400000,MAX=12000;
// Piloto de verdade: acelera, freia, troca de faixa e cruza a linha de chegada.
function driver(){const f=[];let p=L-90000,x=0,v=3000;for(let i=0;i<60*40;i++){const t=i/60,target=t%9<6?11500:5000;v+=Math.max(-MAX*.9/60,Math.min(5000/60,target-v));x+=((Math.sin(t*.8)*.7)-x)*.05;p+=v/60;f.push({p,x,v})}return f}
function run({advance,pushPacket,createRemoteMotion},{lat,jit,loss,seed=7}){
  let r=seed;const rnd=()=>(r=(r*16807)%2147483647)/2147483647,truth=driver(),net=[],m=createRemoteMotion(L,MAX);
  for(let i=0;i<truth.length;i+=6)if(rnd()>loss){const q=truth[i];net.push({at:i/60*1000+lat+rnd()*jit,st:{z:Math.round(q.p%L),l:Math.floor(q.p/L),x:q.x,s:q.v,t:1e6+i/60*1000}})}
  net.sort((a,b)=>a.at-b.at);let prev=null,maxStep=0,back=0,err=0,maxX=0,k=0;
  for(let i=0;i<truth.length;i++){const now=i/60*1000;while(k<net.length&&net[k].at<=now)pushPacket(m,net[k++].st);const o=advance(m,1e6+now);advance(m,1e6+now);if(!o)continue;const p=o.lap*L+o.z;
    if(prev){const st=(p-prev.p)*60;maxStep=Math.max(maxStep,st);if(st<0)back++;maxX=Math.max(maxX,Math.abs(o.x-prev.x)*60)}
    prev={p,x:o.x};if(i>300)err=Math.max(err,Math.abs(p-truth[i].p))}
  return{maxStep,back,err,maxX}}
for(const [name,o] of Object.entries({boa:{lat:60,jit:30,loss:0},celular:{lat:180,jit:160,loss:.05},ruim:{lat:300,jit:350,loss:.2}}))
  test(`adversário não teleporta em rede ${name}`,async()=>{const q=run(await mod,o);
    assert.equal(q.back,0,'andou para trás');assert.ok(q.maxStep<MAX*1.45,'pulo de '+q.maxStep);assert.ok(q.maxX<3,'lateral '+q.maxX);
    assert.ok(q.err<MAX*(name==='ruim'?.75:.4),'erro '+q.err)});
test('pacote velho não puxa o carro para trás e queda de rede para o carro sem pular',async()=>{
  const {advance,pushPacket,createRemoteMotion}=await mod,m=createRemoteMotion(L,MAX);
  pushPacket(m,{z:1000,l:0,x:0,s:9000,t:1000});advance(m,1000);assert.equal(pushPacket(m,{z:10,l:0,x:0,s:9000,t:900}),false);
  let last=advance(m,1000).z;for(let t=1016;t<8000;t+=16){const z=advance(m,t).z;assert.ok(z>=last&&z-last<MAX*.03);last=z}assert.ok(advance(m,8100).speed<50)});
