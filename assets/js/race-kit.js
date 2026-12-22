// Cenário da corrida modelado no Blender (assets/models/race/kit, gerado por tools/race-kit).
// Os modelos são instanciados em trechos de pista: só desenha o que está perto da câmera.
import * as T from '../vendor/three/three.module.js';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';

const DIR='/assets/models/race/kit/',VER='?v=20261222-03';
const files=new Map(),mats=new Map();let loader=null,texLoader=null;

function loadFile(name){
  let f=files.get(name);if(f)return f;loader??=new GLTFLoader();
  f=loader.loadAsync(DIR+name+'.glb'+VER).then(g=>{
    const models=new Map();g.scene.updateMatrixWorld(true);
    for(const o of g.scene.children){const parts=[];
      o.traverse(m=>{if(!m.isMesh)return;const geo=m.geometry;geo.applyMatrix4(m.matrixWorld);geo.userData.shared=true;
        const key=m.material.name.replace(/\.\d+$/,'')+(geo.attributes.color?'c':'');if(!mats.has(key))mats.set(key,m.material);
        parts.push({geo,mat:mats.get(key),key:key.replace(/c$/,''),name:m.material.name.replace(/\.\d+$/,'')})});
      models.set(o.name,parts)}
    return models}).catch(e=>{files.delete(name);throw e});
  files.set(name,f);return f}
function loadTex(name,{srgb=true,repeat=true}={}){texLoader??=new T.TextureLoader();return texLoader.loadAsync(DIR+name+'.webp'+VER).then(t=>{if(srgb)t.colorSpace=T.SRGBColorSpace;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t})}
/** Baixa o cenário antes da corrida, para a pista já começar pronta. */
export const preloadKit=theme=>Promise.all([loadFile('comum'),loadFile(theme)]).catch(e=>console.warn('[cenário]',e));

// Direção do sol e cores tiradas das fotos de céu. sunU = posição do sol na foto.
const SKY={serra:{file:'ceu-serra',sunU:.6426,fog:0xd0a98c,sun:0xffc07a,power:4.2,ground:'#5d5748',tint:0xffffff},orla:{file:'ceu-orla',sunU:.79,fog:0xd9a48c,sun:0xffb070,power:4.2,ground:'#8a7660',tint:0xffffff}};

export async function buildKit(o){
  const {scene,themeId,segs,N,PRE,POST,TOT,SEGM,HW,BW,H,pt,surf,items,low,night,keep,SPR,rnd,aniso,alive}=o;
  const wide=low?430:620;const [common,local]=await Promise.all([loadFile('comum'),loadFile(themeId)]);if(!alive())return null;
  const models=new Map([...common,...local]),mine=new Map();
  // Materiais próprios desta corrida (as texturas são compartilhadas).
  const matOf=p=>{let m=mine.get(p.key);if(m)return m;m=keep(p.mat.clone());mine.set(p.key,m);
    for(const k of ['map','emissiveMap','normalMap'])if(m[k]){m[k].anisotropy=aniso;m[k].userData.shared=true}
    if(low)m.normalMap=null;
    if(m.alphaTest>0){m.side=T.DoubleSide;m.alphaTest=.36;m.roughness=1;m.envMapIntensity=.8;
      // folhas: a normal não vira no verso, senão metade da copa fica preta contra o sol
      m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing\s*\?\s*1\.0\s*:\s*-\s*1\.0/,'1.0'))}}
    if(p.name==='cidade'){m.emissive.setHex(0xffffff);m.emissiveIntensity=night?1.25:.3;m.envMapIntensity=night?.3:.9;if(night)m.color.setHex(0x8a86a6)}
    if(p.name==='letreiros'){m.emissive.setHex(0xffffff);m.emissiveIntensity=night?1.45:.55;if(night)m.color.setHex(0x3a3a44)}
    if(p.name==='luz'){m.emissive.setHex(night||themeId==='orla'?0xffe0a6:0x332a1c);m.emissiveIntensity=night?4:1.6}
    if(p.name==='torcida'){m.emissive.setHex(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=night?.22:0}
    return m};
  const CH=80,chunks=new Map(),M4=new T.Matrix4(),Q=new T.Quaternion(),V=new T.Vector3(),S=new T.Vector3(),E=new T.Euler(0,0,0,'YXZ');
  const lists=new Map();
  /** Põe um modelo na pista. lat em metros; far = até onde aparece; near = só até aqui (troca por outro). */
  const put=(name,j,lat,{rot=0,s=1,sy=1,sz=1,lift=0,far=260,near=0,shadow=false,face=true,flat=false,tint=1}={})=>{
    if(j<1||j>TOT-1||!models.has(name))return;const key=[name,Math.floor(j/CH),far,near,shadow].join('|');let l=lists.get(key);if(!l)lists.set(key,l={name,c:Math.floor(j/CH),far,near,shadow,it:[]});
    const p=pt(j,lat,0),y=(flat?p[1]:surf(j,lat))+lift;E.set(0,-H[Math.round(j)]+(face&&lat>0?Math.PI:0)+rot,0);Q.setFromEuler(E);V.set(p[0],y,p[2]);S.set(s,s*sy,s*sz);l.it.push({m:new T.Matrix4().compose(V,Q,S),t:tint})};
  const per=m=>Math.max(1,Math.round(m/SEGM)),seg=i=>segs[((i%N)+N)%N];

  // ── postes, árvores, pedras e prédios seguem as posições da simulação (as batidas continuam iguais)
  for(const it of items.lamp)put('poste',it.j,it.x*HW,{far:300,shadow:!low});
  const T3=['pinheiro1','pinheiro2','pinheiro3'],nearT=low?62:125;
  const tree=(j,lat,s,k)=>{const t=.82+((k*31)%10)/28;put(T3[k%3],j,lat,{rot:k*1.7,s,far:nearT,shadow:!low,tint:t});put('pinheiro_longe',j,lat,{rot:k,s:s*(1+((k%3)-1)*.09),far:low?420:640,near:nearT,tint:t*.86})};
  items.pine.forEach((it,k)=>tree(it.j,it.x*HW,Math.max(.62,Math.min(1.15,it.w*3e-3/4.2)),k));
  items.rock.forEach((it,k)=>{if(themeId==='serra')put('rocha'+(1+k%4),it.j,it.x*HW,{rot:k*2.1,s:.9+((k*7)%5)/7,far:150,shadow:!low})});
  items.palm.forEach((it,k)=>{put('palmeira'+(1+k%3),it.j,it.x*HW,{rot:k*2.3,s:.92+((k*7)%6)/20,far:low?260:460,shadow:!low})});
  let bk=0;const order=['predio1','predio4','predio2','predio5','predio6','predio1','predio3','predio2','predio4'];
  for(const [,list] of items.bld)for(const it of list)it.k=bk++;
  const blds=[...items.bld.values()].flat().sort((a,b)=>a.j-b.j);blds.forEach((it,k)=>{const sd=it.x>0?1:-1,w=it.w*3e-3*1.1;
    put(order[(k*5+(k>>3))%order.length],it.j,sd*(Math.abs(it.x)*HW-w*.5),{far:wide,sz:1.02,lift:-.02,flat:true})});
  // Painéis: o desenho antigo vira telão com estrutura
  const TEL=new Map([[SPR.bbGremory,'telao1'],[SPR.bbCharlotte,'telao2'],[SPR.bbRupias,'telao3'],[SPR.bbNitro,'telao4']]);
  for(const [img,list] of items.plane){const t=TEL.get(img);
    for(const it of list){if(t)put(t,it.j,it.x*HW,{rot:-Math.sign(it.x)*-.95,far:380,shadow:!low});
      else if(img===SPR.chevR||img===SPR.chevL)put(img===SPR.chevR?'seta_b':'seta_a',it.j,it.x*HW,{rot:-Math.PI/2,face:false,s:1.15,far:240,flat:true});
      else if(img===SPR.hut)put('quiosque',it.j,it.x*HW,{far:260,shadow:!low})}}
  // ── largada e retas
  for(const j0 of [PRE,PRE+N]){put('portico',j0+4,0,{rot:Math.PI/2+Math.PI,face:false,far:420,shadow:!low,sz:(HW+2.6)/8.7,flat:true});
    for(let m=-32;m<=64;m+=10.6)for(const sd of [-1,1])put('arquibancada',j0+Math.round(m/SEGM),sd*(BW+1.2),{far:340,shadow:!low,flat:true})}
  {let run=0,last=0,k=0;for(let i=per(120);i<N-per(40);i++){const c=segs[i].curve,pc=segs[i-1].curve;run=Math.abs(c)<.4?run+1:0;
    if(Math.abs(c)>=3.5&&Math.abs(pc)<3.5)for(let q=0;q<9;q++)put('barreira',PRE+i+q*2+2,(c>0?-1:1)*(BW-.55),{far:170,face:true,rot:Math.PI/2,s:1.35,flat:true});
    if(run===per(60)&&i-last>per(380)){last=i;const sd=k++%2?1:-1;if(themeId!=='neon')for(let q=0;q<3;q++)put('arquibancada',PRE+i-per(38)+q*per(10.6),sd*(BW+1.2),{far:320,shadow:!low,flat:true})}}}
  const every=(step,fn,p=1)=>{for(let j=6;j<TOT-4;j+=step)if(rnd()<p)fn(j+Math.floor(rnd()*step*.6))};
  if(themeId==='neon'){
    const sw=HW*1.22+1.4;let k=0;
    every(34,j=>{const sd=k++%2?1:-1;put('ponto',j,sd*(BW-1.6),{far:210})},.6);
    every(9,j=>put('maquina',j,(rnd()<.5?-1:1)*(BW+1.1+rnd()*.5),{far:150,tint:.7+rnd()*.5}),.45);
    every(13,j=>put('arvore_rua',j,(rnd()<.5?-1:1)*(BW+1.6),{far:220,rot:rnd()*6,s:.9+rnd()*.3}),.8);
    every(23,j=>put('hidrante',j,(rnd()<.5?-1:1)*(sw+.2),{far:90}),.5);every(19,j=>put('lixeira',j,(rnd()<.5?-1:1)*(BW-.8),{far:100,rot:rnd()*.4}),.6)}
  if(themeId==='serra'){
    let k=0;every(2,j=>{const sd=rnd()<.5?-1:1;put('capim',j,sd*(HW*1.24+rnd()*rnd()*18),{rot:rnd()*6,s:.8+rnd()*.9,far:low?45:85,tint:.75+rnd()*.5})},low?.55:1);
    if(!low)every(1,j=>put('capim',j,(rnd()<.5?-1:1)*(HW*1.24+rnd()*9),{rot:rnd()*6,s:.6+rnd()*.8,far:70,tint:.75+rnd()*.5}));
    every(3,j=>put('arbusto',j,(rnd()<.5?-1:1)*(HW*1.45+rnd()*16),{rot:rnd()*6,s:.6+rnd()*1,far:130,tint:.7+rnd()*.5}),.9);
    every(15,j=>put('paredao',j,(rnd()<.5?-1:1)*(BW+8+rnd()*8),{rot:(rnd()-.5)*.6,s:.75+rnd()*.7,far:460,lift:-1,shadow:!low}),.55);
    // floresta morro acima
    every(2,j=>{const lat=(rnd()<.5?-1:1)*(28+rnd()*44);k++;put('pinheiro_longe',j,lat,{rot:rnd()*6,s:.8+rnd()*.5,far:low?380:640,tint:.6+rnd()*.35})},low?.6:1)}
  if(themeId==='orla'){
    every(9,j=>put('guardasol'+(rnd()<.5?1:2),j,-(BW+2+rnd()*15),{rot:rnd()*6,far:170,shadow:!low}),.8);
    every(120,j=>put('salva',j,-(BW+9),{far:320,shadow:!low,rot:Math.PI}));every(55,j=>put('pranchas',j,-(BW+1.6),{far:150,shadow:!low}),.8);
    every(4,j=>put('capim_o',j,(BW+.8+rnd()*13),{rot:rnd()*6,s:.7+rnd()*.7,far:low?50:90}),.8);every(9,j=>put('arbusto_o',j,BW+3+rnd()*9,{rot:rnd()*6,s:.8+rnd()*.7,far:150}),.8);
    let k=0;const cor=[1,.86,1.06,.94,.8,1.02];for(let j=8;j<TOT-6;j+=per(15.4)){k++;if(k%7===3||k%7===4)continue;put('orla'+(1+(k*2+(k>>2))%3),j,BW+25+(k%3)*2.5,{far:wide,sz:1.02,sy:.72+((k*13)%7)/14,flat:true,lift:-.7,tint:cor[k%6]})}
    every(90,j=>put('barco',j,-(150+rnd()*160),{rot:rnd()*6,s:1.1+rnd()*.5,far:900,flat:true,lift:o.seaY!=null?-999:0}),.8)}

  // ── monta os trechos
  const col=new T.Color();
  for(const l of lists.values()){let ch=chunks.get(l.c);if(!ch)chunks.set(l.c,ch=[]);const g=new T.Group();
    for(const p of models.get(l.name)){const m=new T.InstancedMesh(p.geo,matOf(p),l.it.length);l.it.forEach((it,k)=>{const x=it.m;if(l.name==='barco'){x.elements[13]=o.seaY+.05}m.setMatrixAt(k,x);if(it.t!==1){m.setColorAt(k,col.setScalar(it.t))}else if(m.instanceColor)m.setColorAt(k,col.setScalar(1))});
      m.castShadow=l.shadow;m.receiveShadow=!low&&p.mat.alphaTest===0;m.computeBoundingSphere();m.matrixAutoUpdate=false;g.add(m)}
    g.visible=false;scene.add(g);ch.push({g,far:l.far,near:l.near})}

  // ── montanhas / ilhas no horizonte, com névoa própria
  const ringName=themeId==='serra'?'montanhas':'ilhas';let ring=null;
  if(models.has(ringName)){const p=models.get(ringName)[0],m=keep(p.mat.clone()),f=new T.Color(SKY[themeId].fog);m.fog=false;m.roughness=1;m.color.setHex(themeId==='serra'?0x8fa3a0:0x8f9c8c);m.envMapIntensity=.6;
    // névoa por altura e distância: base some no horizonte
    m.onBeforeCompile=s=>{s.uniforms.uF={value:f.clone().convertLinearToSRGB()};s.vertexShader='varying float vH;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvH=position.y;');
      s.fragmentShader='varying float vH;uniform vec3 uF;\n'+s.fragmentShader.replace('#include <fog_fragment>','gl_FragColor.rgb=mix(gl_FragColor.rgb,uF,clamp(.9-vH*5.,.42,.96));')};
    ring=new T.Mesh(p.geo,m);ring.scale.setScalar(themeId==='serra'?1250:1300);ring.frustumCulled=false;ring.renderOrder=-8;scene.add(ring)}

  const list=[...chunks].map(([c,gs])=>({a:c*CH,b:(c+1)*CH,gs}));
  return{sky:SKY[themeId]||null,ring,
    update(j,cam){for(const c of list){const d=(j<c.a?c.a-j:j>c.b?j-c.b:0)*SEGM,back=j>c.b;for(const g of c.gs)g.g.visible=d<=g.far&&(!g.near||d>g.near)&&!(back&&d>45)}
      if(ring)ring.position.set(cam.x,(themeId==='serra'?-34:o.seaY),cam.z)},
    dispose(){for(const c of list)for(const g of c.gs)for(const m of g.g.children)m.dispose()}};
}

/** Céu fotográfico + luz ambiente coerente com ele. */
export async function buildSky(themeId,{renderer,sunDir,keep}){
  const K=SKY[themeId];if(!K)return null;const t=keep(await loadTex(K.file,{srgb:false}));t.wrapT=T.ClampToEdgeWrapping;t.generateMipmaps=false;t.minFilter=T.LinearFilter;
  const az=Math.atan2(sunDir.z,sunDir.x)/(2*Math.PI),fog=new T.Color(K.fog),fs=fog.clone().convertLinearToSRGB();
  const mat=keep(new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{m:{value:t},off:{value:K.sunU-az},f:{value:fs}},
    vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // dFdx quebra na emenda do atan: usa textureLod
    fragmentShader:'uniform sampler2D m;uniform float off;uniform vec3 f;varying vec3 vP;void main(){vec3 d=normalize(vP);float e=asin(clamp(d.y,-1.,1.))/3.14159265;vec2 uv=vec2(fract(atan(d.z,d.x)/6.2831853+off),1.-clamp((.5-e)*1024./546.,0.,1.));vec3 c=textureLod(m,uv,0.).rgb;gl_FragColor=vec4(mix(c,f,smoothstep(.022,-.004,e)*.9),1.);}'}));
  // mapa de ambiente: mesma foto, já girada para o sol bater com a luz direcional
  const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle=K.ground;x.fillRect(0,0,512,256);const h=256*546/1024,sh=(((K.sunU-az-.5)%1)+1)%1*512;for(const k of [0,1])x.drawImage(t.image,k*512-sh,0,512,h);x.fillStyle=K.ground;x.fillRect(0,130,512,126);
  const et=new T.CanvasTexture(c);et.mapping=T.EquirectangularReflectionMapping;et.colorSpace=T.SRGBColorSpace;const pm=new T.PMREMGenerator(renderer),env=pm.fromEquirectangular(et).texture;pm.dispose();et.dispose();
  return{mat,env,fog,sun:K.sun,power:K.power}
}
export const groundTextures=async(themeId,low)=>{const n=themeId==='serra'?['grama','mato','rocha']:themeId==='orla'?['areia','grama']:null;if(!n)return null;
  const [a,b,c]=await Promise.all(n.map(x=>loadTex(x)));const nor=low?null:await loadTex(themeId==='serra'?'grama-n':'areia-n',{srgb:false});return{a,b,c,nor}};
