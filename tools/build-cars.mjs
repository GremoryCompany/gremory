// Prepara carros CC-BY para o jogo: orienta (frente = +X), escala em metros, separa as rodas,
// marca a pintura, simplifica e comprime. Uso (com @gltf-transform/*, meshoptimizer e sharp instalados):
//   node build-cars.mjs <pasta com os .glb originais> <saída>
import {NodeIO,Document} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplifyPrimitive,quantize,prune,dedup} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';import fs from 'fs';import path from 'path';
await MeshoptSimplifier.ready;
export const CARS={
  fusca:{src:'cb6e82e7',L:4.07,front:'-z',paint:'material',paintTex:true},
  rx7:{src:'d35ff630',L:4.28,front:'+z',paint:'Material.007'},
  silvia:{src:'f2a917a9',L:4.5,front:'+z',paint:'Material.003'},
  onevia:{src:'562b13e0',L:4.52,front:'+z',paint:'Material.001'},
  r34:{src:'ff8fb225',L:4.6,front:'+z',paint:'Material.001'},
  e30:{src:'8fa21fe9',L:4.35,front:'+z',paint:'Material.001'},
  p930:{src:'de1ffd34',L:4.29,front:'+z',paint:'Material.001'},
  testa:{src:'82b38bec',L:4.49,front:'+z',paint:'Material.001'},
  countach:{src:'d76b9488',L:4.87,front:'-z',paint:'Material.012'},
  impala:{src:'bce35ef0',L:5.41,front:'+z',paint:'UpCar_M1',dropTex:true},
  miata:{src:'d51fcd44',L:3.97,front:'+z',paint:'Material.002'}
};
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),BODY=34000,WHEEL=2200;
const [,,SRC,OUT,...only]=process.argv;
for(const [id,c] of Object.entries(CARS)){
  if(only.length&&!only.includes(id))continue;
  const d=await io.read(path.join(SRC,c.src+'.glb')),parts=[];
  for(const n of d.getRoot().listNodes()){const me=n.getMesh();if(!me)continue;const m=n.getWorldMatrix();
    const co=(a,b)=>m[a]*m[b]; // cofatores para as normais
    const N=[co(5,10)-co(6,9),co(6,8)-co(4,10),co(4,9)-co(5,8),co(2,9)-co(1,10),co(0,10)-co(2,8),co(1,8)-co(0,9),co(1,6)-co(2,5),co(2,4)-co(0,6),co(0,5)-co(1,4)],flip=m[0]*N[0]+m[1]*N[1]+m[2]*N[2]<0;
    for(const p of me.listPrimitives()){if(p.getMode()!==4)continue;const mt=p.getMaterial(),pa=p.getAttribute('POSITION'),na=p.getAttribute('NORMAL'),ua=p.getAttribute('TEXCOORD_0'),cnt=pa.getCount(),P=new Float32Array(cnt*3),Q=new Float32Array(cnt*3),U=ua&&mt?.getBaseColorTexture()&&!(c.dropTex&&mt.getName()===c.paint)?new Float32Array(cnt*2):null,e=[],s=c.front==='+z'?1:-1;
      for(let i=0;i<cnt;i++){pa.getElement(i,e);const X=m[0]*e[0]+m[4]*e[1]+m[8]*e[2]+m[12],Y=m[1]*e[0]+m[5]*e[1]+m[9]*e[2]+m[13],Z=m[2]*e[0]+m[6]*e[1]+m[10]*e[2]+m[14];P.set([Z*s,Y,-X*s],i*3);
        if(na){na.getElement(i,e);let a=N[0]*e[0]+N[3]*e[1]+N[6]*e[2],b=N[1]*e[0]+N[4]*e[1]+N[7]*e[2],f=N[2]*e[0]+N[5]*e[1]+N[8]*e[2];const l=(Math.hypot(a,b,f)||1)*(flip?-1:1);Q.set([f/l*s,b/l,-a/l*s],i*3)}
        if(U){ua.getElement(i,e);U[i*2]=e[0];U[i*2+1]=e[1]}}
      const I=p.getIndices()?Uint32Array.from(p.getIndices().getArray()):Uint32Array.from({length:cnt},(_,i)=>i);if(flip)for(let i=0;i<I.length;i+=3){const t=I[i];I[i]=I[i+1];I[i+1]=t}
      parts.push({mt,P,Q,U,I})}}
  // componentes soltos por posição, para achar as rodas
  const comps=[];
  for(const p of parts){const key=new Map(),par=[],rep=new Uint32Array(p.P.length/3),find=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x};
    for(let i=0;i<rep.length;i++){const k=p.P[i*3]+','+p.P[i*3+1]+','+p.P[i*3+2];let r=key.get(k);if(r==null){r=par.length;par.push(r);key.set(k,r)}rep[i]=r}
    for(let i=0;i<p.I.length;i+=3){const a=find(rep[p.I[i]]),b=find(rep[p.I[i+1]]),q=find(rep[p.I[i+2]]);par[b]=a;par[find(q)]=a}
    const g=new Map();for(let i=0;i<p.I.length;i+=3){const r=find(rep[p.I[i]]);let o=g.get(r);if(!o)g.set(r,o={p,I:[],lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9]});for(let j=0;j<3;j++){const v=p.I[i+j];o.I.push(v);for(let k=0;k<3;k++){const w=p.P[v*3+k];if(w<o.lo[k])o.lo[k]=w;if(w>o.hi[k])o.hi[k]=w}}}
    comps.push(...g.values())}
  const box=a=>a.reduce((b,o)=>({lo:b.lo.map((v,i)=>Math.min(v,o.lo[i])),hi:b.hi.map((v,i)=>Math.max(v,o.hi[i]))}),{lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9]});
  // a lataria define o comprimento (planos de sombra e chão ficam de fora)
  const pb=box(comps.filter(o=>o.p.mt?.getName()===c.paint)),k=c.L/(pb.hi[0]-pb.lo[0]),cx=(pb.lo[0]+pb.hi[0])/2,cz=(pb.lo[2]+pb.hi[2])/2;
  for(const o of comps){for(const v of ['lo','hi'])o[v]=[(o[v][0]-cx)*k,o[v][1]*k,(o[v][2]-cz)*k]}
  const W=(pb.hi[2]-pb.lo[2])*k,pl=pb.lo[1]*k,cand=comps.filter(o=>{const dx=o.hi[0]-o.lo[0],dy=o.hi[1]-o.lo[1],dz=o.hi[2]-o.lo[2];return dx>.45&&dx<.85&&Math.abs(dx-dy)<.05&&dz<.45&&Math.abs((o.lo[2]+o.hi[2])/2)>W*.3&&o.lo[1]<pl+.12});
  const cl=[[1,1],[1,-1],[-1,1],[-1,-1]].map(([sx,sz])=>cand.filter(o=>Math.sign(o.lo[0]+o.hi[0])===sx&&Math.sign(o.lo[2]+o.hi[2])===sz).sort((a,b)=>(b.hi[0]-b.lo[0])-(a.hi[0]-a.lo[0]))[0]);
  if(cl.some(x=>!x)){console.log(id,'SEM RODAS',cl.map(x=>!!x),'cand',cand.length,'W',W.toFixed(2));continue}
  const hub=cl.map(o=>({x:(o.lo[0]+o.hi[0])/2,y:(o.lo[1]+o.hi[1])/2,z:(o.lo[2]+o.hi[2])/2,R:(o.hi[0]-o.lo[0])/2,w:o.hi[2]-o.lo[2]})),ground=Math.min(...cl.map(o=>o.lo[1]));
  const inWheel=o=>hub.findIndex((h,i)=>{const r=Math.max(Math.hypot(o.lo[0]-h.x,(o.lo[1]+o.hi[1])/2-h.y),Math.hypot(o.hi[0]-h.x,(o.lo[1]+o.hi[1])/2-h.y),Math.hypot((o.lo[0]+o.hi[0])/2-h.x,o.hi[1]-h.y),Math.hypot((o.lo[0]+o.hi[0])/2-h.x,o.lo[1]-h.y));return r<=h.R*1.02&&Math.abs((o.lo[2]+o.hi[2])/2-h.z)<h.w*.75&&o.hi[2]-o.lo[2]<h.w*1.4&&o.hi[1]<h.y+h.R*1.03});
  const wheel=[[],[],[],[]],body=[];
  for(const o of comps){if(o.hi[1]-o.lo[1]<.004&&(o.hi[0]-o.lo[0])*(o.hi[2]-o.lo[2])>1.5)continue; // sombra desenhada no chão
    const i=inWheel(o);(i<0?body:wheel[i]).push(o)}
  // novo documento limpo
  const out=new Document(),buf=out.createBuffer(),scene=out.createScene(id),mats=new Map();
  const tex=new Map();
  async function mat(m){if(mats.has(m))return mats.get(m);
    if(typeof m==='string'){const o=out.createMaterial(m).setMetallicFactor(m==='metal'?1:0).setRoughnessFactor(m==='gloss'?.05:m==='metal'?.32:.6);mats.set(m,o);return o}
    const paint=m?.getName()===c.paint,f=m?.getBaseColorFactor()||[1,1,1,1],o=out.createMaterial(paint?'paint':(m?.getName()||'mat'));o.setDoubleSided(!!m?.getDoubleSided()).setMetallicFactor(paint?.45:m?.getMetallicTexture?.()?.5:m?.getMetallicFactor()??0).setRoughnessFactor(paint?.3:m?.getMetallicRoughnessTexture()?.4:m?.getRoughnessFactor()??.6);
    let blend=m?.getAlphaMode()||'OPAQUE';const t=m?.getBaseColorTexture();
    if(m?.getMetallicRoughnessTexture()&&!paint)o.setMetallicFactor(.35).setRoughnessFactor(.45);
    if(t&&!(paint&&c.dropTex)){let n=tex.get(t);if(!n){let im=sharp(t.getImage()).resize(512,512,{fit:'inside',withoutEnlargement:true});
        if(paint&&c.paintTex){const {data,info}=await im.ensureAlpha().raw().toBuffer({resolveWithObject:true});for(let i=0;i<data.length;i+=4){const l=Math.min(255,Math.max(data[i],data[i+1],data[i+2])*1.2);const sat=Math.max(data[i],data[i+1],data[i+2])-Math.min(data[i],data[i+1],data[i+2]);if(sat>28){data[i]=data[i+1]=data[i+2]=l}}im=sharp(data,{raw:info})}
        n=out.createTexture(t.getName()||'t'+tex.size).setMimeType('image/webp').setImage(await im.webp({quality:80,alphaQuality:80}).toBuffer());tex.set(t,n)}o.setBaseColorTexture(n)}
    if(blend==='BLEND'&&f[3]>.99&&!t)blend='OPAQUE';
    // vidro: tudo que era transparente ou preto liso vira vidro escuro com reflexo
    if(blend==='BLEND')o.setRoughnessFactor(Math.min(.12,o.getRoughnessFactor()));
    o.setBaseColorFactor(paint?[1,1,1,1]:f).setAlphaMode(blend);const em=m?.getEmissiveFactor();if(em)o.setEmissiveFactor(em.map(v=>Math.min(1,v)));mats.set(m,o);return o}
  async function mesh(list,name,target,off,maxErr){
    const by=new Map();for(const o of list){const a=by.get(o.p)||[];for(const v of o.I)a.push(v);by.set(o.p,a)}
    // materiais lisos viram 3 grupos com cor por vértice (vidro, metal e plástico): menos draw calls
    const flat=m=>{if(!m||m.getName()===c.paint||m.getBaseColorTexture()||(m.getAlphaMode()!=='OPAQUE'&&m.getBaseColorFactor()[3]<.99))return null;const f=m.getBaseColorFactor(),ro=m.getMetallicRoughnessTexture()?.45:m.getRoughnessFactor(),me=m.getMetallicFactor();return ro<.15&&Math.max(...f.slice(0,3))<.2?'gloss':me>.55?'metal':'matte'};
    const group=new Map();for(const [p,I] of by){const q=flat(p.mt)||p.mt,a=group.get(q)||[];a.push([p,I]);group.set(q,a)}
    const total=[...by.values()].reduce((s,a)=>s+a.length/3,0),me=out.createMesh(name);let tris=0;
    for(const [m,l] of group){const col=typeof m==='string'?[]:null,pos=[],nor=[],uv=[],idx=[],seen=new Map(),hasUV=l.some(([p])=>p.U);
      for(const [p,I] of l){const kc=col&&p.mt.getBaseColorFactor().slice(0,3).map(x=>Math.round(Math.min(1,x)*255));for(const v of I){const a=[(p.P[v*3]-cx)*k-off[0],p.P[v*3+1]*k-ground-off[1],(p.P[v*3+2]-cz)*k-off[2]],b=[p.Q[v*3],p.Q[v*3+1],p.Q[v*3+2]],t=p.U?[p.U[v*2],p.U[v*2+1]]:[0,0];
        const key=a.map(x=>x.toFixed(4)).join()+'|'+b.map(x=>x.toFixed(2)).join()+(kc?'|'+kc:'')+(hasUV?'|'+t.map(x=>x.toFixed(4)).join():'');let j=seen.get(key);if(j==null){j=pos.length/3;seen.set(key,j);pos.push(...a);nor.push(...b);if(hasUV)uv.push(...t);if(kc)col.push(...kc,255)}idx.push(j)}}
      const mk=(arr,type)=>out.createAccessor().setType(type).setArray(arr).setBuffer(buf),pr=out.createPrimitive().setMaterial(await mat(m)).setAttribute('POSITION',mk(new Float32Array(pos),'VEC3')).setAttribute('NORMAL',mk(new Float32Array(nor),'VEC3')).setIndices(mk(new Uint32Array(idx),'SCALAR'));
      if(hasUV)pr.setAttribute('TEXCOORD_0',mk(new Float32Array(uv),'VEC2'));
      if(col)pr.setAttribute('COLOR_0',mk(new Uint8Array(col),'VEC4').setNormalized(true));
      if(total>target)simplifyPrimitive(pr,{simplifier:MeshoptSimplifier,ratio:Math.min(1,Math.max(.02,target/total*(m?.getName?.()===c.paint?1.5:.9))),error:maxErr});
      tris+=pr.getIndices().getCount()/3;me.addPrimitive(pr)}
    return[me,tris|0]}
  const best=wheel.map((w,i)=>[w.reduce((s,o)=>s+o.I.length,0),i]).filter(([,i])=>hub[i].z>0).sort((a,b)=>b[0]-a[0])[0][1],h=hub[best];
  const [bm,bt]=await mesh(body,'body',BODY,[0,0,0],.004),[wm,wt]=await mesh(wheel[best],'wheel',WHEEL,[h.x,h.y-ground,h.z],.02);
  scene.addChild(out.createNode('body').setMesh(bm));
  hub.forEach((o,i)=>scene.addChild(out.createNode('wheel'+i).setMesh(wm).setTranslation([o.x,o.R,o.z]).setRotation(o.z>0?[0,0,0,1]:[0,1,0,0])));
  // perfil do teto/capô no meio do carro, para encaixar peças
  const prof=Array(41).fill(0),B=box(body);for(const o of body)for(const v of o.I){const x=(o.p.P[v*3]-cx)*k,z=(o.p.P[v*3+2]-cz)*k;if(Math.abs(z)>.22)continue;const q=Math.round((x/c.L+.5)*40);if(q>=0&&q<=40)prof[q]=Math.max(prof[q],+(o.p.P[v*3+1]*k-ground).toFixed(3))}
  for(let i=0;i<41;i++)if(!prof[i]){let a=i,b=i;while(a>0&&!prof[a])a--;while(b<40&&!prof[b])b++;prof[i]=prof[a]&&prof[b]?+((prof[a]*(b-i)+prof[b]*(i-a))/(b-a)).toFixed(3):prof[a]||prof[b]}
  const spec={L:c.L,W:+W.toFixed(3),H:+(B.hi[1]-ground).toFixed(3),R:+(hub.reduce((s,o)=>s+o.R,0)/4).toFixed(3),wb:+((hub[0].x+hub[1].x-hub[2].x-hub[3].x)/2).toFixed(3),ride:+(pl-ground).toFixed(3),prof};
  scene.setExtras({spec});
  await out.transform(dedup(),prune(),quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:12}));
  const file=path.join(OUT,id+'.glb');await io.write(file,out);
  console.log(id,'corpo',bt,'roda',wt,'mats',mats.size,(fs.statSync(file).size/1e6).toFixed(2)+'MB',JSON.stringify({...spec,prof:0}),'peças por roda',wheel.map(w=>w.length).join('/'));
}
