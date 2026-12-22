// Gremory Racing — carros 3D (Three.js). Gera os modelos a partir de medidas
// aproximadas, renderiza os sprites da corrida (vista traseira) e a garagem giratória.
import * as T from '../vendor/three/three.module.js';
import {RoomEnvironment} from '../vendor/three/RoomEnvironment.js';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {STREET_SPECS,DETAILED_CARS} from './car-catalog.js?v=20261222-01';
import {addCarDetails} from './car-details.js';
import {addMods,animateNeon,LIGHTS} from './car-mods.js?v=20261222-01';
export {animateNeon};

const SPECS={
  kei:{L:3.7,W:1.68,R:.30,wb:2.38,ride:.15,hood:.80,cowl:.80,rf:.40,rr:-1.48,roof:1.46,deck:-1.80,trunk:1.02,nose:.70,cab:.88,light:'round',exh:[[-.42,1]],hatch:true},
  sedan:{L:4.6,W:1.80,R:.32,wb:2.75,ride:.16,hood:.86,cowl:.72,rf:.12,rr:-1.0,roof:1.42,deck:-1.58,trunk:.98,nose:.74,cab:.84,light:'bar',exh:[[-.55,1],[.55,1]]},
  kitsune:{L:4.45,W:1.78,R:.32,wb:2.6,ride:.13,hood:.80,cowl:.80,rf:.18,rr:-.86,roof:1.30,deck:-1.56,trunk:.93,nose:.66,cab:.82,light:'quad',exh:[[0,1.5]]},
  bravo:{L:4.75,W:1.90,R:.34,wb:2.8,ride:.15,hood:.94,cowl:.40,rf:-.06,rr:-.98,roof:1.36,deck:-1.80,trunk:1.0,nose:.82,cab:.80,light:'full',exh:[[-.62,1.25],[.62,1.25]]},
  dragao:{L:4.5,W:1.95,R:.33,wb:2.7,ride:.11,hood:.70,cowl:1.02,rf:.26,rr:-.52,roof:1.14,deck:-1.82,trunk:.92,nose:.58,cab:.74,light:'led',exh:[[-.2,1],[-.07,1],[.07,1],[.2,1]]}
};
Object.assign(SPECS,STREET_SPECS);
const RIDE={stock:0,sport:-.03,low:-.065,slammed:-.105};
const TINT={clear:[0x9fb3c6,.35],smoke:[0x3b4552,.2],dark:[0x07080a,.08]};
const LOOK0={paint:'#d5455f',wheels:'stock',rim:'#c8ccd6',height:'stock',spoiler:'none',neon:'none',neonColor:'#ff2d75',stripes:'none',stripeColor:'#ffffff',tint:'clear',kit:'stock',hood:'stock',exhaust:'stock',lights:'stock'};

let R3=null; // renderer compartilhado para os sprites
let ENV=null;
export function supported(){try{const c=document.createElement('canvas');return!!(c.getContext('webgl2')||c.getContext('webgl'))}catch{return false}}

function radialTexture(inner,outer){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,inner);g.addColorStop(1,outer);x.fillStyle=g;x.fillRect(0,0,128,128);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
function plateTexture(){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.fillStyle='#f1f1f4';x.fillRect(0,0,256,64);x.fillStyle='#1e4fd1';x.fillRect(0,0,256,12);x.fillStyle='#16161c';x.font='800 40px system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('GRMY·26',128,40);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
let SHADOW_TEX,GLOW_TEX,PLATE_TEX;

/* ───────────── geometria ───────────── */
function archTop(s,x){let y=-1;for(const cx of [-s.wb/2,s.wb/2]){const ra=s.R*1.22,ay=s.R+.03,d=x-cx;if(Math.abs(d)<ra)y=Math.max(y,ay+Math.sqrt(ra*ra-d*d))}return y}
function lowerShape(s){
  const {L,R,wb,ride:b,hood,cowl,deck,trunk,nose}=s,ra=R*1.22,ay=R+.03,xr=-wb/2,xf=wb/2,h=L/2,p=new T.Shape();
  p.moveTo(-h+.16,b);
  p.lineTo(xr-ra,b);p.lineTo(xr-ra,ay);p.absarc(xr,ay,ra,Math.PI,0,true);p.lineTo(xr+ra,b);
  p.lineTo(xf-ra,b);p.lineTo(xf-ra,ay);p.absarc(xf,ay,ra,Math.PI,0,true);p.lineTo(xf+ra,b);
  p.lineTo(h-.2,b);p.quadraticCurveTo(h,b,h,b+.2);
  p.lineTo(h,nose-.07);p.quadraticCurveTo(h,nose+.02,h-.18,nose+.045);
  p.quadraticCurveTo((h+cowl)/2,hood+.03,cowl,hood);
  p.lineTo(deck,trunk);
  p.lineTo(-h+.12,trunk-.02);p.quadraticCurveTo(-h,trunk-.035,-h,trunk-.17);
  p.lineTo(-h,b+.18);p.quadraticCurveTo(-h,b,-h+.16,b);
  return p;
}
function cabinPts(s){const {cowl,hood,rf,rr,roof,deck,trunk}=s;return{a:[cowl,hood],b:[rf-.12,roof],c:[rr+.12,roof],d:[deck,trunk]}}
function cabinShape(s){
  const {cowl,hood,rf,rr,roof,deck,trunk}=s,p=new T.Shape();
  p.moveTo(cowl+.04,hood-.1);p.lineTo(cowl,hood);
  p.quadraticCurveTo(rf+.08,roof-.03,rf-.12,roof);
  p.lineTo(rr+.12,roof);p.quadraticCurveTo(rr-.03,roof-.005,rr-.1,roof-.08);
  p.lineTo(deck,trunk);p.lineTo(deck+.04,trunk-.1);p.closePath();
  return p;
}
function sideWindowShape(s){
  const {cowl,hood,rf,rr,roof,deck,trunk}=s,p=new T.Shape(),top=roof-.07;
  const x0=cowl-.14,y0=hood+.06,x3=s.hatch?deck+.12:deck+.32,y3=s.hatch?trunk+.06:trunk+.07;
  p.moveTo(x0,y0);p.quadraticCurveTo(rf+.02,top-.02,rf-.16,top);p.lineTo(rr+.1,top);p.quadraticCurveTo(rr-.08,top-.01,x3+.05,y3+.04);p.lineTo(x3,y3);p.closePath();
  return p;
}
/* ───────────── carroceria arredondada ─────────────
   O perfil lateral extrudado sai "de caixa". Aqui a malha é subdividida e deformada:
   cantos da planta arredondados, laterais que recolhem no ombro e na soleira (tumblehome),
   capô/porta-malas/teto abaulados. Tudo que está colado na carroceria recebe a mesma
   deformação, então lanternas, frisos e vidros continuam no lugar. */
const sstep=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
function bodyWarp(s){
  const h=s.L/2,half=s.W/2,belt=s.hood-.1,top=Math.max(s.roof,s.hood)+.05,sill=s.ride;
  const boxy=s.face==='monza'||s.face==='uno'||s.face==='gol'; // carros dos anos 80/90: linhas retas, só quinas suavizadas
  const taperF=s.taperF??(boxy?.035:.06),taperR=s.taperR??(boxy?.03:.045),shoulder=s.shoulder??(boxy?.055:.075),tuck=s.tuck??.045,crown=s.crown??(boxy?.02:.03),
    corner=boxy?.02:.035,dropK=boxy?.012:.025;
  return(v)=>{
    const u=v.x/h,au=Math.abs(u),zn=Math.max(-1.2,Math.min(1.2,v.z/half)),z2=Math.min(1,zn*zn);
    const endT=sstep(.55,1.03,au),tp=u>0?taperF:taperR;
    let k=1-tp*endT*endT;                                   // planta afinando nas pontas
    k*=1-shoulder*sstep(belt-.02,belt+.16,v.y);            // ombro recolhendo
    k*=1-tuck*(1-sstep(sill,sill+.3,v.y));                  // soleira recolhida
    const lift=crown*(1-z2)*sstep(belt-.06,belt+.06,v.y)*(1-.5*endT); // abaulado
    const drop=dropK*endT*endT*z2*sstep(belt-.1,belt+.05,v.y);         // pontas dos para-lamas caem
    v.z*=k;v.y+=lift-drop;
    v.x-=Math.sign(u)*corner*Math.pow(Math.min(1,Math.abs(zn)),4)*endT;  // quinas da frente/traseira arredondadas
    void top;
  };
}
const _key=(x,y,z)=>`${Math.round(x*1e4)},${Math.round(y*1e4)},${Math.round(z*1e4)}`;
// Normais suaves, mas preservando quinas vivas (ângulo > crease).
function creasedNormals(g,crease=.6){
  const P=g.attributes.position.array,nT=P.length/9,FN=new Float32Array(nT*3),map=new Map(),cos=Math.cos(crease);
  for(let t=0;t<nT;t++){const i=t*9,ax=P[i+3]-P[i],ay=P[i+4]-P[i+1],az=P[i+5]-P[i+2],bx=P[i+6]-P[i],by=P[i+7]-P[i+1],bz=P[i+8]-P[i+2];FN[t*3]=ay*bz-az*by;FN[t*3+1]=az*bx-ax*bz;FN[t*3+2]=ax*by-ay*bx;
    for(let c=0;c<3;c++){const k=_key(P[i+c*3],P[i+c*3+1],P[i+c*3+2]);let l=map.get(k);if(!l)map.set(k,l=[]);l.push(t)}}
  const N=new Float32Array(P.length),un=t=>{const x=FN[t*3],y=FN[t*3+1],z=FN[t*3+2],l=Math.hypot(x,y,z)||1;return[x/l,y/l,z/l]};
  const U=[];for(let t=0;t<nT;t++)U.push(un(t));
  for(let t=0;t<nT;t++){const me=U[t];for(let c=0;c<3;c++){const i=t*9+c*3,l=map.get(_key(P[i],P[i+1],P[i+2]));let x=0,y=0,z=0;for(const o of l){const u=U[o];if(u[0]*me[0]+u[1]*me[1]+u[2]*me[2]>=cos){x+=FN[o*3];y+=FN[o*3+1];z+=FN[o*3+2]}}const L=Math.hypot(x,y,z)||1;N[i]=x/L;N[i+1]=y/L;N[i+2]=z/L}}
  g.setAttribute('normal',new T.BufferAttribute(N,3));return g;
}
function shapeBody(body,s,bigMats){
  const warp=bodyWarp(s),v=new T.Vector3(),inv=new T.Matrix4();
  body.updateMatrixWorld(true);const bodyInv=inv.copy(body.matrixWorld).invert();
  const meshes=[];body.traverse(o=>{if(o.isMesh)meshes.push(o)});
  for(const m of meshes){
    const rel=new T.Matrix4().multiplyMatrices(bodyInv,m.matrixWorld),back=rel.clone().invert();
    let g=m.geometry.clone();g.applyMatrix4(rel);
    g.computeBoundingBox();const bb=g.boundingBox,size=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z);
    // aerofólios ficam rígidos (largos e acima da tampa traseira)
    if(bb.max.z-bb.min.z>s.W*.9&&bb.min.y>Math.min(s.trunk,s.hood)+.02){g.dispose();continue}
    const big=bigMats.has(m.material)&&size>.45&&bb.max.z-bb.min.z>.3; // só painéis largos precisam de malha mais densa
    if(big&&g.index){const t=g.toNonIndexed();g.dispose();g=t}
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);warp(v);pos.setXYZ(i,v.x,v.y,v.z)}
    if(big)creasedNormals(g);
    g.applyMatrix4(back);m.geometry.dispose();m.geometry=g;
  }
}
// Reamostra o contorno: nenhum trecho maior que `step`, para a deformação ter onde agir.
function densify(shape,step=.14){const src=shape.getPoints(10),out=[];for(let i=0;i<src.length;i++){const a=src[i],b=src[(i+1)%src.length],n=Math.max(1,Math.ceil(a.distanceTo(b)/step));if(i===src.length-1&&a.distanceTo(b)<1e-6)break;for(let k=0;k<n;k++)out.push(new T.Vector2(a.x+(b.x-a.x)*k/n,a.y+(b.y-a.y)*k/n))}return new T.Shape(out)}
function extrude(shape,depth,bevel,mat,size=bevel*.8,dense=false){if(dense)shape=densify(shape);const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:size,bevelSegments:bevel>0?5:0,curveSegments:28,steps:dense?7:1});g.translate(0,0,-depth/2);const m=new T.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;return m}
function glassPanel(p,q,width,mat,lift=.012){
  const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy),ang=Math.atan2(dy,dx);
  const g=new T.PlaneGeometry(len*.94,width,6,8);g.rotateX(-Math.PI/2);const m=new T.Mesh(g,mat);
  m.rotation.z=ang;let nx=-Math.sin(ang),ny=Math.cos(ang);if(ny<0){nx=-nx;ny=-ny}
  m.position.set((p[0]+q[0])/2+nx*lift,(p[1]+q[1])/2+ny*lift,0);return m;
}

function buildWheel(s,look,mats,side){
  const g=new T.Group(),R=s.R,tw=R*.78,hw=tw/2,ri=R*.7;
  const pts=[[ri,-hw],[R-.035,-hw],[R,-hw+.04],[R,hw-.04],[R-.035,hw],[ri,hw]].map(([a,b])=>new T.Vector2(a,b));
  const tire=new T.Mesh(new T.LatheGeometry(pts,44),mats.rubber);tire.castShadow=true;g.add(tire);
  const barrel=new T.Mesh(new T.CylinderGeometry(ri*.99,ri*.99,tw*.92,36,1,true),mats.dark);g.add(barrel);
  const face=hw*.62,rimR=ri*.98;
  const back=new T.Mesh(new T.CylinderGeometry(rimR*.95,rimR*.95,.01,36),mats.dark);back.position.y=face-.05;g.add(back);
  const caliper=new T.Mesh(new T.BoxGeometry(.09,.06,rimR*.55),mats.caliper);caliper.position.set(rimR*.5,face-.035,0);caliper.rotation.y=.6;g.add(caliper);
  const disc=new T.Mesh(new T.CylinderGeometry(rimR*.72,rimR*.72,.012,32),mats.disc);disc.position.y=face-.045;g.add(disc);
  const spoke=(n,w,from,to,y=face,tilt=0,offset=0)=>{for(let i=0;i<n;i++){const a=i/n*Math.PI*2+offset,len=(to-from)*rimR,b=new T.Mesh(new T.BoxGeometry(len,.028,w),mats.rim);const mid=(from+to)/2*rimR;b.position.set(Math.cos(a)*mid,y,Math.sin(a)*mid);b.rotation.y=-a+tilt;b.castShadow=true;g.add(b)}};
  const style=look.wheels;
  if(style==='spoke')spoke(10,.024,.18,.96);
  else if(style==='deep'){const dish=new T.Mesh(new T.RingGeometry(rimR*.55,rimR*.99,40),mats.rim);dish.rotation.x=-Math.PI/2;dish.position.y=face-.01;g.add(dish);spoke(5,.07,.16,.58,face+.005)}
  else if(style==='mesh'){spoke(10,.02,.2,.97,face,.45);spoke(10,.02,.2,.97,face+.004,-.45)}
  else if(style==='turbine'){for(let i=0;i<9;i++){const a=i/9*Math.PI*2,b=new T.Mesh(new T.BoxGeometry(rimR*.72,.03,.07),mats.rim);b.position.set(Math.cos(a)*rimR*.55,face,Math.sin(a)*rimR*.55);b.rotation.y=-a+.7;b.rotation.x=.35;g.add(b)}}
  else if(style==='star'){spoke(5,.05,.16,.96,face,.13);spoke(5,.05,.16,.96,face,-.13)}
  else if(style==='drag'){const plate=new T.Mesh(new T.CylinderGeometry(rimR*.9,rimR*.82,.02,40),mats.rim);plate.position.y=face-.012;g.add(plate);for(let i=0;i<8;i++){const a=i/8*Math.PI*2,h=new T.Mesh(new T.CylinderGeometry(rimR*.1,rimR*.1,.012,14),mats.dark);h.position.set(Math.cos(a)*rimR*.6,face+.002,Math.sin(a)*rimR*.6);g.add(h)}}
  else if(style==='gold')spoke(14,.018,.18,.97);
  else spoke(5,.1,.16,.95);
  const lip=new T.Mesh(new T.TorusGeometry(rimR*.97,style==='deep'?.032:.016,10,48),mats.rim);lip.rotation.x=Math.PI/2;lip.position.y=face+.004;g.add(lip);
  const cap=new T.Mesh(new T.CylinderGeometry(rimR*.17,rimR*.17,.03,20),mats.rim);cap.position.y=face+.012;g.add(cap);
  const logo=new T.Mesh(new T.CylinderGeometry(rimR*.07,rimR*.07,.034,16),mats.caliper);logo.position.y=face+.014;g.add(logo);
  g.rotation.x=side>0?Math.PI/2:-Math.PI/2;
  return g;
}

function materials(look){
  const L={...LOOK0,...look},tint=TINT[L.tint]||TINT.clear;
  return{
    paint:new T.MeshPhysicalMaterial({color:L.paint,metalness:.45,roughness:.3,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.15}),
    stripe:new T.MeshPhysicalMaterial({color:L.stripeColor,metalness:.3,roughness:.32,clearcoat:1,clearcoatRoughness:.08}),
    glass:new T.MeshPhysicalMaterial({color:tint[0],metalness:.1,roughness:.04,clearcoat:1,envMapIntensity:1.6+tint[1],side:T.DoubleSide}),
    rubber:new T.MeshStandardMaterial({color:0x141416,roughness:.86,metalness:0}),
    dark:new T.MeshStandardMaterial({color:0x0b0b0e,roughness:.6,metalness:.3}),
    trim:new T.MeshStandardMaterial({color:0x111114,roughness:.42,metalness:.4}),
    carbon:new T.MeshPhysicalMaterial({color:0x17171b,roughness:.32,metalness:.5,clearcoat:.8}),
    chrome:new T.MeshStandardMaterial({color:0xd9dde4,roughness:.12,metalness:1}),
    rim:new T.MeshStandardMaterial({color:L.wheels==='gold'?0xd6a63c:L.rim,roughness:.22,metalness:1}),
    disc:new T.MeshStandardMaterial({color:0x6c6f75,roughness:.45,metalness:.9}),
    caliper:new T.MeshStandardMaterial({color:0xd42a3d,roughness:.35,metalness:.3}),
    tail:new T.MeshStandardMaterial({color:0x5a0710,emissive:0xff1a2e,emissiveIntensity:.55,roughness:.25,metalness:.2}),
    head:new T.MeshStandardMaterial({color:0xf2f4ff,emissive:LIGHTS[L.lights]??LIGHTS.stock,emissiveIntensity:L.lights&&L.lights!=='stock'?2.4:1.2,roughness:.1,metalness:.2}),
    plate:new T.MeshStandardMaterial({map:PLATE_TEX,roughness:.5}),
    shadow:new T.MeshBasicMaterial({map:SHADOW_TEX,transparent:true,depthWrite:false,opacity:.85}),
    glow:new T.MeshBasicMaterial({map:GLOW_TEX,color:L.neonColor,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  };
}


/* ───────────── carros do Kenney Car Kit (CC0) ───────────── */
// Modelos prontos convertidos de GLB (assets/models/race/kenney-cars.json). Cada grupo é uma
// célula da paleta: linha 1 = pintura (aceita a cor do jogador), 5,3 = lanterna, 3,3 = farol, 1,3 = vidro.
const KITS={
  k_esporte:{src:'sedan-sports',exh:[[-.32,1],[.32,1]]},
  k_faisca:{src:'hatchback-sports',exh:[[0,1.3]]},
  k_formula:{src:'race',exh:[[0,1.5]]},
  k_futuro:{src:'race-future',exh:[[-.2,1],[.2,1]]},
  k_tita:{src:'suv-luxury',exh:[[-.4,1]]},
  k_viatura:{src:'police',exh:[[-.42,1]],fixed:true},
  k_taxi:{src:'taxi',exh:[[-.42,1]],fixed:true}
};
const KIT_K=1.4;
let KIT=null;
try{KIT=await (await fetch('/assets/models/race/kenney-cars.json?v=20261214-01')).json()}catch(e){console.warn('[car3d] kit indisponível',e)}
for(const [id,c] of Object.entries(KITS)){const d=KIT?.[c.src];if(!d)continue;const b=d.box,k=KIT_K,w=d.wheels[0];
  SPECS[id]={L:(b[1]-b[0])*k,W:(b[5]-b[4])*k,R:w.t[1]*k,wb:Math.abs(d.wheels.reduce((m,x)=>Math.max(m,x.t[0]),-9)-d.wheels.reduce((m,x)=>Math.min(m,x.t[0]),9))*k,ride:b[2]*k,exh:c.exh,kit:c.src,fixed:!!c.fixed,cx:(b[0]+b[1])/2}}
export function hasKit(id){return!!SPECS[id]?.kit}
const lin=v=>Math.pow(v/255,2.2);
function kitGeo(gr,dx,paint){
  const g=new T.BufferGeometry(),k=KIT_K,p=new Float32Array(gr.p.length),c=new Float32Array(gr.c.length);
  for(let i=0;i<p.length;i+=3){p[i]=(gr.p[i]-dx)*k;p[i+1]=gr.p[i+1]*k;p[i+2]=gr.p[i+2]*k}
  const la=paint?(lin(gr.a[0])*.3+lin(gr.a[1])*.59+lin(gr.a[2])*.11)||1:1;
  for(let i=0;i<c.length;i+=3){if(paint){const l=Math.min(1.25,(lin(gr.c[i])*.3+lin(gr.c[i+1])*.59+lin(gr.c[i+2])*.11)/la);c[i]=c[i+1]=c[i+2]=l}else{c[i]=lin(gr.c[i]);c[i+1]=lin(gr.c[i+1]);c[i+2]=lin(gr.c[i+2])}}
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(gr.n,3));g.setAttribute('color',new T.BufferAttribute(c,3));g.setIndex(gr.i);return g}
function buildKit(s,L){
  const d=KIT[s.kit],M=materials(L),root=new T.Group(),body=new T.Group(),tails=[];
  const std=o=>new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.1,...o});
  Object.assign(M,{kBase:std({}),kPaint:std({color:L.paint,roughness:.32,metalness:.4}),kTail:std({emissive:0xff1a1a,emissiveIntensity:.55}),kHead:std({emissive:0xfff0b0,emissiveIntensity:.9}),kGlass:std({roughness:.06,metalness:.7})});
  for(const gr of d.body){const row=gr.cell.split(',')[1],paint=row==='1'&&!s.fixed;
    const mat=paint?M.kPaint:gr.cell==='5,3'?M.kTail:gr.cell==='3,3'?M.kHead:gr.cell==='1,3'?M.kGlass:M.kBase;
    const m=new T.Mesh(kitGeo(gr,s.cx,paint),mat);m.castShadow=true;body.add(m);if(mat===M.kTail&&!tails.includes(m))tails.push(m)}
  const sh=new T.Mesh(new T.PlaneGeometry(s.L*1.12,s.W*1.4),M.shadow);sh.rotation.x=-Math.PI/2;sh.position.y=.004;root.add(sh);
  let glow=null;if(L.neon!=='none'){glow=new T.Mesh(new T.PlaneGeometry(s.L*1.3,s.W*1.9),M.glow);glow.rotation.x=-Math.PI/2;glow.position.y=.008;root.add(glow)}
  body.position.y=RIDE[L.height]??0;
  const wheels=[],steer=[];
  for(const wd of d.wheels){const piv=new T.Group(),w=new T.Group(),rx=wd.t[2]>0?Math.PI/2:-Math.PI/2;piv.position.set((wd.t[0]-s.cx)*KIT_K,wd.t[1]*KIT_K,wd.t[2]*KIT_K);w.rotation.x=rx;
    for(const gr of wd.g){const g=kitGeo(gr,0,false);g.rotateX(-rx);const m=new T.Mesh(g,M.kBase);m.castShadow=true;w.add(m)}
    piv.add(w);root.add(piv);wheels.push(w);if(wd.t[0]>s.cx)steer.push(piv)}
  root.add(body);
  M.paint=M.kPaint;const mouths=addMods(body,{...s,cowl:s.L*.16,hood:.8,noHood:true},L,M,{hx:s.L/2});
  const hx=-s.L/2,exhaust=mouths||s.exh.map(([z])=>new T.Vector3(hx-.05,s.ride+.12+(RIDE[L.height]??0),z));
  return{root,body,wheels,steer,tails,M,spec:s,exhaust,glow};
}

/* ───────────── carros detalhados (GLB, CC BY) ───────────── */
// Baixados só quando aparecem. Até chegar, o carro usa um modelo simples; glbVersion() muda quando
// o detalhado fica pronto e quem guarda carros em cache monta de novo.
const GLB=new Map();let glbLoader=null;
export const onCarReady=new Set();
export const glbVersion=id=>GLB.get(id)?.scene?1:0;
export function loadCar(id){
  if(!DETAILED_CARS[id])return Promise.resolve(false);let g=GLB.get(id);if(g)return g.promise;
  g={scene:null};GLB.set(id,g);glbLoader??=new GLTFLoader();
  g.promise=glbLoader.loadAsync(`/assets/models/cars/${id}.glb?v=20261222-01`).then(r=>{
    r.scene.traverse(o=>{if(!o.isMesh)return;o.geometry.userData.shared=true;for(const k of ['map','normalMap','roughnessMap','metalnessMap'])if(o.material[k])o.material[k].userData.shared=true});
    r.scene.updateMatrixWorld(true);g.scene=r.scene;g.spec=r.scene.userData.spec;for(const f of onCarReady)try{f(id)}catch(e){console.warn(e)}return true
  }).catch(e=>{console.warn('[car3d] '+id,e);GLB.delete(id);return false});
  return g.promise;
}
function lamp(color,z,y,x,back,size,k){
  const m=new T.MeshStandardMaterial({color:0,emissive:color,emissiveMap:GLOW_TEX,emissiveIntensity:k,transparent:true,depthWrite:false,blending:T.AdditiveBlending,roughness:1});
  const o=new T.Mesh(new T.PlaneGeometry(size*1.5,size),m);o.rotation.y=back?-Math.PI/2:Math.PI/2;o.position.set(x,y,z);return o}
function buildGlb(id,L){
  const {scene,spec}=GLB.get(id),M=materials(L),root=new T.Group(),body=new T.Group(),wheels=[],steer=[],tails=[],hx=spec.L/2,cl=new Map();
  const s={...spec,glb:true,exh:[[-.3*spec.W,1]],cowl:spec.L*.17};
  const mat=m=>{if(m.name==='paint'){if(m.map)M.paint.map=m.map;return M.paint}let c=cl.get(m);if(!c){c=m.clone();c.envMapIntensity=1.1;
    if(c.transparent){c.depthWrite=false;if(L.tint==='smoke')c.opacity=Math.max(.72,c.opacity);if(L.tint==='dark')c.opacity=.96;if(L.tint!=='clear')c.color.multiplyScalar(.25)}
    cl.set(m,c);M['glb'+cl.size]=c}return c};
  const copy=o=>{const c=new T.Group();o.traverse(n=>{if(!n.isMesh)return;const k=new T.Mesh(n.geometry,mat(n.material));k.applyMatrix4(new T.Matrix4().copy(o.matrixWorld).invert().multiply(n.matrixWorld));k.castShadow=true;k.receiveShadow=false;c.add(k)});return c};
  for(const o of scene.children){
    if(!o.name.startsWith('wheel')){const b=copy(o);b.applyMatrix4(o.matrixWorld);body.add(b);continue}
    const p=new T.Vector3(),q=new T.Quaternion(),z=new T.Vector3();o.matrixWorld.decompose(p,q,z);
    const piv=new T.Group();piv.position.copy(p);let w;
    if(L.wheels==='stock'&&id!=='fusca'){const rx=p.z>0?Math.PI/2:-Math.PI/2,inner=copy(o);inner.quaternion.copy(q);inner.scale.copy(z);const un=new T.Group();un.rotation.x=-rx;un.add(inner);w=new T.Group();w.rotation.x=rx;w.add(un)}
    else w=buildWheel({R:s.R},L.wheels==='stock'?{...L,wheels:'deep'}:L,M,p.z);
    piv.add(w);root.add(piv);wheels.push(w);if(p.x>0)steer.push(piv);
  }
  const at=x=>{const f=Math.max(0,Math.min(39.99,(x/spec.L+.5)*40)),i=Math.floor(f);return spec.prof[i]+(spec.prof[i+1]-spec.prof[i])*(f-i)};
  // superfície real da lataria na frente e atrás, medida uma vez por modelo
  const cast=(x,y,z,d)=>{const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(d,0,0));return ray.intersectObject(body,true)[0]?.point.x};
  if(!spec.front){body.updateMatrixWorld(true);const y=spec.ride+.12,m=(k,d)=>[cast(d*(hx+1),y,k*spec.W*.05,-d),cast(d*(hx+1),y,k*spec.W*.36,-d)].map(v=>Math.abs(v??hx*.96));const f=m(1,1),b=m(1,-1);spec.front=(f[0]+f[1])/2;spec.back=(b[0]+b[1])/2}
  const mouths=addMods(body,s,L,M,{hx,top:at,front:spec.front,back:spec.back,fw:.86}),ty=Math.min(at(-hx*.93),spec.H*.62)-.14+({r34:.14,rx7:.04}[id]||0);
  // onde a lataria realmente está na altura das lanternas (medido uma vez por modelo)
  const hy=Math.min(at(hx*.9),spec.H*.55)-.08;
  if(!spec.lampX)spec.lampX=[(cast(-hx-1,ty,spec.W*.35,1)??-hx)-.025,(cast(hx+1,hy,spec.W*.35,-1)??hx)+.025];
  for(const z of [-1,1]){const t=lamp(0xff1a2e,z*spec.W*.35,ty,spec.lampX[0],true,.17,.35);body.add(t);tails.push(t);
    if(L.lights!=='stock'){body.add(lamp(LIGHTS[L.lights]||LIGHTS.stock,z*spec.W*.36,hy,spec.lampX[1],false,.24,1.6))}}
  if(L.stripes!=='none'){ // faixa acompanhando capô, teto e tampa
    const n=60,z0=L.stripes==='racing'?[-.17,.17]:[0],w=L.stripes==='racing'?.09:.05;
    if(L.stripes==='racing')for(const zc of z0){const P=[],I=[];for(let i=0;i<=n;i++){const x=-hx*.93+i/n*hx*1.84,y=at(x)+.014;P.push(x,y,zc-w,x,y,zc+w);if(i<n){const a=i*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const m=new T.Mesh(g,M.stripe);M.stripe.side=T.DoubleSide;M.stripe.polygonOffset=true;M.stripe.polygonOffsetFactor=-2;body.add(m)}
    else for(const z of [-1,1]){const m=new T.Mesh(new T.BoxGeometry(spec.wb-spec.R*2.4,.07,.012),M.stripe);m.position.set(0,spec.ride+.2,z*(spec.W/2-.015));body.add(m)}
  }
  const ride=(RIDE[L.height]??0)*.8;body.position.y=ride;
  const sh=new T.Mesh(new T.PlaneGeometry(s.L*1.16,s.W*1.4),M.shadow);sh.rotation.x=-Math.PI/2;sh.position.y=.004;root.add(sh);
  let glow=null;if(L.neon!=='none'){glow=new T.Mesh(new T.PlaneGeometry(s.L*1.3,s.W*1.9),M.glow);glow.rotation.x=-Math.PI/2;glow.position.y=.008;root.add(glow)}
  root.add(body);
  return{root,body,wheels,steer,tails,M,spec:s,exhaust:(mouths||[new T.Vector3(-hx-.08,spec.ride+.05,-spec.W*.28),new T.Vector3(-hx-.08,spec.ride+.05,spec.W*.28)]).map(v=>v.clone().add(new T.Vector3(0,ride,0))),glow};
}

export function buildCar(modelId,look){
  if(DETAILED_CARS[modelId]){if(glbVersion(modelId)){SHADOW_TEX??=radialTexture('rgba(0,0,0,.85)','rgba(0,0,0,0)');GLOW_TEX??=radialTexture('rgba(255,255,255,1)','rgba(255,255,255,0)');PLATE_TEX??=plateTexture();return buildGlb(modelId,{...LOOK0,...look})}loadCar(modelId);modelId='kitsune'}
  if(SPECS[modelId]?.kit&&KIT){SHADOW_TEX??=radialTexture('rgba(0,0,0,.85)','rgba(0,0,0,0)');GLOW_TEX??=radialTexture('rgba(255,255,255,1)','rgba(255,255,255,0)');PLATE_TEX??=plateTexture();return buildKit(SPECS[modelId],{...LOOK0,...look})}
  SHADOW_TEX??=radialTexture('rgba(0,0,0,.85)','rgba(0,0,0,0)');GLOW_TEX??=radialTexture('rgba(255,255,255,1)','rgba(255,255,255,0)');PLATE_TEX??=plateTexture();
  const s0=SPECS[modelId]||SPECS.kei,s={...s0,bevel:Math.max(.06,s0.bevel??.09)},L={...LOOK0,...look},M=materials(L),root=new T.Group(),body=new T.Group();
  // hx: face real da frente/traseira (o chanfro da carroceria avança bev*.8 além do perfil).
  const W=s.W,bev=s.bevel??.09,h=s.L/2,bs=bev*.8,hx=h+bs,tk=s.trunk+bs;
  body.add(extrude(lowerShape(s),W-bev*2,bev,M.paint,bev*.8,true));
  const Wc=W*s.cab,P=cabinPts(s);
  if(s.face){
    // Laterais vazadas e teto separado: o vidro não cobre um bloco opaco.
    const frame=cabinShape(s);
    frame.holes.push(new T.Path(sideWindowShape(s).getPoints()));
    for(const side of [-1,1]){
      const sideFrame=extrude(frame,.025,.012,M.paint);
      sideFrame.position.z=side*(Wc/2-.025);body.add(sideFrame);
      const window=new T.Mesh(new T.ShapeGeometry(sideWindowShape(s),24),M.glass);
      window.position.z=side*(Wc/2+.002);body.add(window);
    }
    const roof=new T.Mesh(new T.BoxGeometry(Math.abs(P.b[0]-P.c[0]),.045,Wc-.035,10,1,8),M.paint);
    roof.position.set((P.b[0]+P.c[0])/2,s.roof-.015,0);body.add(roof);
    M.glass.color.set(0x41596a);M.glass.transparent=true;M.glass.opacity=L.tint==='dark' ? .93 : L.tint==='smoke' ? .70 : .46;
    M.glass.depthWrite=false;M.glass.envMapIntensity=.65;M.glass.roughness=.14;
    for(const side of [-1,1]){
      const seat=new T.Mesh(new T.BoxGeometry(.32,.25,.34),M.dark);
      seat.position.set(-.35,s.hood+.06,side*Wc*.24);body.add(seat);
      const headrest=new T.Mesh(new T.BoxGeometry(.14,.13,.21),M.trim);
      headrest.position.set(-.48,s.hood+.23,side*Wc*.24);body.add(headrest);
    }
    const dash=new T.Mesh(new T.BoxGeometry(.20,.12,Wc*.85),M.dark);
    dash.position.set(s.cowl-.15,s.hood+.025,0);body.add(dash);
    const steering=new T.Mesh(new T.TorusGeometry(.105,.014,6,20),M.trim);
    steering.rotation.y=Math.PI/2;steering.position.set(s.cowl-.31,s.hood+.14,Wc*.25);body.add(steering);
  }else{
    body.add(extrude(cabinShape(s),Wc-.16,.08,M.paint));
    body.add(extrude(sideWindowShape(s),Wc+.005,0,M.glass));
  }
  {const gl=s.face?0:.07; // nos modelos antigos a cabine tem chanfro grosso: o vidro precisa ficar por fora dele
  body.add(glassPanel(P.a,P.b,Wc*.84,M.glass,.012+gl));body.add(glassPanel(P.d,s.face?[P.c[0]-.04,P.c[1]-.05]:[s.rr-.1,s.roof-.08],Wc*.82,M.glass,.014+gl))}
  const bp=new T.Mesh(new T.BoxGeometry(.07,s.roof-s.hood-.12,Wc+.02),M.trim);bp.position.set((s.rf+s.rr)/2-.12,(s.roof+s.hood)/2,0);body.add(bp);
  // faixas
  if(L.stripes==='racing'){for(const z of [-.13,.13]){const st=extrude(lowerShape(s),.11,.006,M.stripe,bev*.8+.006,true);st.position.z=z;body.add(st);const roofShape=new T.Shape();roofShape.moveTo(s.rf-.12,s.roof-.05);roofShape.lineTo(s.rf-.12,s.roof+.071);roofShape.lineTo(s.rr+.12,s.roof+.071);roofShape.lineTo(s.rr+.12,s.roof-.05);roofShape.closePath();const rs=extrude(roofShape,.12,0,M.stripe);rs.position.z=z;body.add(rs)}}
  else if(L.stripes==='side'){const sh=new T.Shape(),y1=s.hood-.2,y2=s.hood-.12,n=60;const xs=[];for(let i=0;i<=n;i++)xs.push(-h+.05+(s.L-.1)*i/n);sh.moveTo(xs[0],Math.max(y1,archTop(s,xs[0])+.03));for(const x of xs)sh.lineTo(x,Math.max(y1,archTop(s,x)+.03));for(const x of [...xs].reverse())sh.lineTo(x,Math.max(y2,archTop(s,x)+.06));sh.closePath();body.add(extrude(sh,W+.012,0,M.stripe))}
  // traseira: para-choque, difusor, lanternas, placa e escapes
  const rb=new T.Mesh(new T.BoxGeometry(.16,.17,W*.84),M.trim);rb.position.set(-hx+.05,s.ride+.1,0);body.add(rb);
  if(s.light==='led'||s.light==='quad'){for(let i=-3;i<=3;i++){const fin=new T.Mesh(new T.BoxGeometry(.24,.12,.012),M.trim);fin.position.set(-hx+.03,s.ride+.08,i*.12);body.add(fin)}}
  const ty=tk-.15,tl=[];
  const addTail=(geo,z,y=ty)=>{const m=new T.Mesh(geo,M.tail);m.position.set(-hx-.006,y,z);body.add(m);tl.push(m)};
  if(s.light==='round'){for(const z of [-W/2+.2,W/2-.2]){const g=new T.CylinderGeometry(.075,.075,.04,24);g.rotateZ(Math.PI/2);addTail(g,z)}}
  else if(s.light==='quad'){for(const z of [-W/2+.17,-W/2+.36,W/2-.36,W/2-.17]){const g=new T.CylinderGeometry(.068,.068,.04,24);g.rotateZ(Math.PI/2);addTail(g,z)}}
  else if(s.light==='vertical'){for(const z of [-W/2+.17,W/2-.17])addTail(new T.BoxGeometry(.05,.2,.13),z,ty-.02)}
  else if(s.light==='bar'){for(const z of [-W/2+.27,W/2-.27])addTail(new T.BoxGeometry(.04,.1,.42),z)}
  else if(s.light==='full')addTail(new T.BoxGeometry(.04,.09,W*.86),0);
  else{addTail(new T.BoxGeometry(.04,.035,W*.9),0,ty+.04)}
  const plate=new T.Mesh(new T.PlaneGeometry(.46,.115),M.plate);plate.rotation.y=-Math.PI/2;plate.position.set(-hx-.012,s.ride+(s.face ? .43 : .3),0);body.add(plate);
  const exhaust=[];
  for(const [z,k] of s.exh){const r=.04*k,g=new T.CylinderGeometry(r,r,.16,20,1,true);g.rotateZ(Math.PI/2);const pipe=new T.Mesh(g,M.chrome);pipe.position.set(-hx-.02,s.ride+.08,z);body.add(pipe);const cap=new T.Mesh(new T.CircleGeometry(r*.8,20),M.dark);cap.rotation.y=-Math.PI/2;cap.position.set(-hx-.09,s.ride+.08,z);body.add(cap);exhaust.push(new T.Vector3(-hx-.1,s.ride+.08,z))}
  // frente: grade, faróis e retrovisores
  const grille=new T.Mesh(new T.BoxGeometry(.05,.13,W*.5),M.trim);grille.position.set(hx+.005,s.ride+.26,0);body.add(grille);
  if(!s.face)for(const z of [-W/2+.28,W/2-.28]){const hl=new T.Mesh(new T.BoxGeometry(.05,.07,.32),M.head);hl.position.set(hx-.045,s.nose-.06,z);body.add(hl)}
  for(const sd of [-1,1]){const mir=new T.Mesh(new T.BoxGeometry(.16,.09,.13),M.paint);mir.position.set(s.cowl-.12,s.hood+.13,sd*(Wc/2+.1));body.add(mir)}
  // aerofólios
  if(L.spoiler==='lip'){const lp=new T.Mesh(new T.BoxGeometry(.14,.035,W*.84),M.carbon);lp.position.set(s.hatch?s.rr-.06:-hx+.14,s.hatch?s.roof+.075:tk+.015,0);body.add(lp)}
  else if(L.spoiler==='duck'){const sh=new T.Shape();sh.moveTo(-hx+.04,tk-.03);sh.lineTo(-hx+.45,tk-.005);sh.lineTo(-hx+.02,tk+.09);sh.closePath();body.add(extrude(sh,W*.86,.015,M.paint))}
  else if(L.spoiler==='gt'){const x=s.hatch?s.rr-.12:-hx+.36,base=s.hatch?s.roof+.07:tk,hgt=s.hatch?.1:.26,wing=new T.Mesh(new T.BoxGeometry(.34,.035,W*1.02),M.carbon);wing.position.set(x,base+hgt,0);wing.rotation.z=.12;body.add(wing);for(const z of [-W*.3,W*.3]){const st=new T.Mesh(new T.BoxGeometry(.06,hgt,.035),M.carbon);st.position.set(x+.04,base+hgt/2,z);body.add(st)}for(const z of [-W*.51,W*.51]){const ep=new T.Mesh(new T.BoxGeometry(.38,.16,.018),M.paint);ep.position.set(x,base+hgt+.01,z);body.add(ep)}}
  if(s.face)addCarDetails(body,s,L,M);
  shapeBody(body,s,new Set([M.paint,M.stripe,M.glass]));
  {const m=addMods(body,s,L,M,{hx});if(m){exhaust.length=0;exhaust.push(...m)}}
  // sombra de contato e neon
  const sh=new T.Mesh(new T.PlaneGeometry(s.L*1.18,W*1.45),M.shadow);sh.rotation.x=-Math.PI/2;sh.position.y=.004;root.add(sh);
  let glow=null;if(L.neon!=='none'){glow=new T.Mesh(new T.PlaneGeometry(s.L*1.3,W*1.9),M.glow);glow.rotation.x=-Math.PI/2;glow.position.y=.008;root.add(glow)}
  // rodas (fixas no chão; a carroceria sobe e desce com a suspensão)
  const ride=RIDE[L.height]??0;body.position.y=ride;
  const zW=W/2-s.R*.39-.03,wheels=[],steer=[];
  // cada roda fica num pivô: as da frente esterçam (rotation.y) sem atrapalhar o giro da roda
  for(const x of [-s.wb/2,s.wb/2])for(const sd of [-1,1]){const w=buildWheel(s,L,M,sd),piv=new T.Group();piv.position.set(x,s.R,sd*zW);piv.add(w);root.add(piv);wheels.push(w);if(x>0)steer.push(piv)}
  root.add(body);
  root.traverse(o=>{if(o.isMesh&&o.material!==M.shadow&&o.material!==M.glow){o.castShadow=true}});
  return{root,body,wheels,steer,tails:tl,M,spec:s,exhaust:exhaust.map(v=>v.clone().add(new T.Vector3(0,ride,0))),glow};
}
export function disposeCar(car){
  const geometries=new Set(),maps=new Set();
  const mats=new Set(Object.values(car.M));car.root.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);mats.add(o.material)}});
  for(const geometry of geometries)if(!geometry.userData.shared)geometry.dispose();
  for(const material of mats){
    if(material.map&&!material.map.userData.shared&&![SHADOW_TEX,GLOW_TEX,PLATE_TEX].includes(material.map))maps.add(material.map);
    material.dispose();
  }
  for(const map of maps)map.dispose();
}

function makeEnv(renderer){const pm=new T.PMREMGenerator(renderer);const tex=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();return tex}
function lightRig(scene,night=false){scene.add(new T.HemisphereLight(0xdfe6ff,0x1a1216,night?.7:1.0));const key=new T.DirectionalLight(0xffffff,night?1.6:2.4);key.position.set(-4,6,-3);scene.add(key);const rim=new T.DirectionalLight(0xff8fa3,.9);rim.position.set(5,3,4);scene.add(rim);return key}

/* ───────────── sprites da corrida (vista traseira) ───────────── */
export const SPRITE_W=520,SPRITE_H=390,SPAN_W=2.5;
export const SPRITE_K=SPAN_W/1.95*.92; // largura do sprite em relação ao carro mais largo
const carCache=new Map(),spriteCache=new Map();
let SPR=null;
function spriteRig(){
  if(SPR)return SPR;
  if(!R3){R3=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});R3.setPixelRatio(1);R3.toneMapping=T.ACESFilmicToneMapping;R3.toneMappingExposure=1.05}
  ENV??=makeEnv(R3);
  const scene=new T.Scene();scene.environment=ENV;lightRig(scene);
  const a=7*Math.PI/180,spanH=SPAN_W*SPRITE_H/SPRITE_W,bottom=-.26,cam=new T.OrthographicCamera(-SPAN_W/2,SPAN_W/2,bottom+spanH,bottom,.1,60);
  cam.position.set(0,Math.sin(a)*20,-Math.cos(a)*20);cam.up.set(0,1,0);cam.lookAt(0,0,0);
  return SPR={scene,cam,spanH};
}
function getCar(modelId,look){const key=modelId+glbVersion(modelId)+'|'+JSON.stringify(look||{});let c=carCache.get(key);if(!c){c=buildCar(modelId,look);carCache.set(key,c);if(carCache.size>14){const [k,old]=carCache.entries().next().value;carCache.delete(k);disposeCar(old)}}return c}
// yaw em passos de -2..2: o carro aparece levemente de lado (curvas / carros fora do centro).
export function rearSprite(modelId,look,brake=false,yawStep=0){
  const key=modelId+glbVersion(modelId)+'|'+JSON.stringify(look||{})+'|'+(brake?1:0)+'|'+yawStep;let cv=spriteCache.get(key);if(cv)return cv;
  const rig=spriteRig(),car=getCar(modelId,look);
  for(const m of car.tails)m.material.emissiveIntensity=brake?3.2:.55;
  car.root.rotation.y=-Math.PI/2+yawStep*.11;
  rig.scene.add(car.root);R3.setSize(SPRITE_W,SPRITE_H,false);R3.setClearColor(0x000000,0);R3.render(rig.scene,rig.cam);rig.scene.remove(car.root);
  cv=document.createElement('canvas');cv.width=SPRITE_W;cv.height=SPRITE_H;cv.getContext('2d').drawImage(R3.domElement,0,0);
  car.root.updateMatrixWorld(true);cv.exh=car.exhaust.map(v=>{const p=v.clone().applyMatrix4(car.root.matrixWorld).project(rig.cam);return[(p.x+1)/2,(1-p.y)/2,.045/rig.spanH]});
  cv.k=SPRITE_K;
  spriteCache.set(key,cv);if(spriteCache.size>160)spriteCache.delete(spriteCache.keys().next().value);
  return cv;
}

/* ───────────── garagem giratória ───────────── */
let GAR=null;
export function showGarage(container,modelId,look,{interactive=true,height=null}={}){
  if(!GAR){
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene();scene.environment=makeEnv(renderer);
    scene.add(new T.HemisphereLight(0xe8ecff,0x140c10,.55));
    const key=new T.DirectionalLight(0xffffff,2.6);key.position.set(3,7,4);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-4;key.shadow.camera.right=4;key.shadow.camera.top=4;key.shadow.camera.bottom=-4;key.shadow.radius=6;key.shadow.bias=-.0006;scene.add(key);
    const rim=new T.DirectionalLight(0xff6b82,1.4);rim.position.set(-5,2.5,-4);scene.add(rim);
    const floorTex=radialTexture('rgba(255,107,130,.28)','rgba(10,11,16,0)');
    const floor=new T.Mesh(new T.CircleGeometry(6,64),new T.MeshStandardMaterial({color:0x0c0d12,roughness:.42,metalness:.35}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
    const spot=new T.Mesh(new T.CircleGeometry(4.2,64),new T.MeshBasicMaterial({map:floorTex,transparent:true,depthWrite:false}));spot.rotation.x=-Math.PI/2;spot.position.y=.002;scene.add(spot);
    const ring=new T.Mesh(new T.RingGeometry(3.15,3.2,96),new T.MeshBasicMaterial({color:0xff6b82,transparent:true,opacity:.45}));ring.rotation.x=-Math.PI/2;ring.position.y=.003;scene.add(ring);
    const neonLight=new T.PointLight(0xff2d75,0,4,1.6);neonLight.position.set(0,.18,0);scene.add(neonLight);
    const cam=new T.PerspectiveCamera(30,2,.1,60);
    GAR={renderer,scene,cam,car:null,key:'',yaw:-.75,auto:true,drag:null,idleT:0,last:performance.now(),neonLight,raf:0,height};
    const el=renderer.domElement;el.className='gr-3d';el.style.touchAction='pan-y';
    el.addEventListener('pointerdown',e=>{if(!GAR.interactive)return;GAR.drag={x:e.clientX,yaw:GAR.yaw};GAR.auto=false;el.setPointerCapture?.(e.pointerId)});
    el.addEventListener('pointermove',e=>{if(!GAR.drag)return;GAR.yaw=GAR.drag.yaw+(e.clientX-GAR.drag.x)*.012});
    const up=()=>{GAR.drag=null;GAR.idleT=0};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
    const loop=now=>{const dt=Math.min(.05,(now-GAR.last)/1000);GAR.last=now;if(!GAR.renderer.domElement.isConnected){GAR.raf=0;return}
      if(!GAR.drag){GAR.idleT+=dt;if(GAR.idleT>2.5)GAR.auto=true;if(GAR.auto)GAR.yaw+=dt*.32}
      if(GAR.car){GAR.car.root.rotation.y=GAR.yaw;const nc=animateNeon(GAR.car,GAR.look||{},now/1000);if(nc)GAR.neonLight.color.copy(nc)}
      const box=GAR.renderer.domElement.parentElement;if(box){const w=box.clientWidth,h=GAR.height||Math.round(w*.5);if(w&&(GAR.w!==w||GAR.h!==h)){GAR.w=w;GAR.h=h;GAR.renderer.setSize(w,h,false);GAR.renderer.domElement.style.width='100%';GAR.renderer.domElement.style.height=h+'px';GAR.cam.aspect=w/h;const fit=w/h<1.3?9.6:5.7;GAR.cam.position.set(0,1.85,fit);GAR.cam.lookAt(0,.5,0);GAR.cam.updateProjectionMatrix()}}
      GAR.renderer.render(GAR.scene,GAR.cam);GAR.raf=requestAnimationFrame(loop)};
    GAR.loop=loop;
  }
  GAR.interactive=interactive;GAR.height=height;GAR.w=0;GAR.want=[container,modelId,look,{interactive,height}];
  const key=modelId+glbVersion(modelId)+'|'+JSON.stringify(look||{});
  if(GAR.key!==key){if(GAR.car){GAR.scene.remove(GAR.car.root);disposeCar(GAR.car)}GAR.car=buildCar(modelId,look);GAR.car.root.traverse(o=>{if(o.isMesh)o.castShadow=true});GAR.scene.add(GAR.car.root);GAR.key=key;
    const L={...LOOK0,...look};GAR.neonLight.color.set(L.neonColor);GAR.neonLight.intensity=L.neon!=='none'?6:0;GAR.look=L}
  container.replaceChildren(GAR.renderer.domElement);
  if(!GAR.raf){GAR.last=performance.now();GAR.raf=requestAnimationFrame(GAR.loop)}
}
// o carro detalhado chegou enquanto a garagem mostrava o provisório
onCarReady.add(id=>{if(GAR?.want&&GAR.want[1]===id&&GAR.renderer.domElement.isConnected)showGarage(...GAR.want)});
