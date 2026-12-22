// Gremory Racing — corrida pseudo-3D com garagem, bots e salas online.
// Física e renderização rodam no navegador. O Firebase só guarda a garagem
// (raceGarage/{uid}), as salas (raceRooms/{code}) e os convites (raceInvites).
import {getApps,getApp,initializeApp} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,get,set,update,remove,onDisconnect} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';

const FB_CFG={apiKey:'AIzaSyAs0NwqCy8sDpzICUasrRGyh--PNq-RO84',authDomain:'gremory-e4313.firebaseapp.com',databaseURL:'https://gremory-e4313-default-rtdb.firebaseio.com',projectId:'gremory-e4313',storageBucket:'gremory-e4313.firebasestorage.app',messagingSenderId:'33477938304',appId:'1:33477938304:web:83f29ce0e35dc79ff06a65',measurementId:'G-6Q9KFT1CC5'};

import {STREET_CARS,DETAILED_CARS,ENGINE_PROFILES} from './car-catalog.js?v=20261222-01';
import {friendInviteList} from './friend-invite-ui.js?v=20261209-01';
const RACE_ADMINS=['losermodder@gmail.com'],ADMIN_CREDIT_CAP=10_000_000; // teto das regras do Firebase
const isRaceAdmin=()=>RACE_ADMINS.includes(S.email);
import {Sound} from './race-audio.js?v=20261222-01';
import {reportWin} from './site-ranking.js?v=20261206-r1';
import {stepNitro} from './racing-nitro.js';
import {createRemoteMotion,pushPacket,advance} from './net-smooth.js?v=20261222-01';

/* ───────────────────────── utilidades ───────────────────────── */
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const easeIn=(a,b,p)=>a+(b-a)*p*p;
const easeInOut=(a,b,p)=>a+(b-a)*((-Math.cos(p*Math.PI)/2)+0.5);
const overlap=(x1,w1,x2,w2,pct=1)=>{const h=pct/2;return!((x1+w1*h)<(x2-w2*h)||(x1-w1*h)>(x2+w2*h))};
const money=n=>new Intl.NumberFormat('pt-BR').format(Math.round(Number(n||0)));
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hashStr(s){let h=2166136261;for(const ch of String(s)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function fmtTime(sec){if(!Number.isFinite(sec)||sec<0)sec=0;const m=Math.floor(sec/60),s=Math.floor(sec%60),c=Math.floor((sec*100)%100);return`${m}:${String(s).padStart(2,'0')}.${String(c).padStart(2,'0')}`}
function shade(hex,pct){const n=parseInt(String(hex).replace('#',''),16);if(!Number.isFinite(n))return hex;let r=n>>16&255,g=n>>8&255,b=n&255;const f=pct/100;const t=f<0?0:255,p=Math.abs(f);r=Math.round((t-r)*p+r);g=Math.round((t-g)*p+g);b=Math.round((t-b)*p+b);return`rgb(${r},${g},${b})`}
function rgba(hex,a){const n=parseInt(String(hex).replace('#',''),16);return`rgba(${n>>16&255},${n>>8&255},${n&255},${a})`}
function toast(msg){const root=$('toastRoot');if(!root)return;const el=document.createElement('div');el.className='toast';el.textContent=String(msg||'');root.appendChild(el);setTimeout(()=>el.remove(),3600)}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const isTouch=()=>matchMedia('(pointer:coarse)').matches||'ontouchstart'in window;

/* ───────────────────────── constantes do motor ───────────────────────── */
const SEG=200,RUMBLE=3,ROAD_W=2000,LANES=3,CAM_H=1000,FOV=100;
const CAM_DEPTH=1/Math.tan((FOV/2)*Math.PI/180),PLAYER_Z=CAM_H*CAM_DEPTH;
const MAX_SPEED=SEG*60,CAR_W=540,CENTRIFUGAL=0.3,STEP=1/60,FOG_DENSITY=5;
const CAR_NW=CAR_W/ROAD_W;
// Física em metros (mesma escala do 3D): 1 unidade de z = .0074 m; meia pista = 6 m.
const M_PER_Z=.0074,HALF_ROAD_M=ROAD_W*.003,CURVE_YAW=.003/(SEG*.0074)*2.2,WHEELBASE=2.6,STEER_ASSIST=.6; // largura do carro em unidades normalizadas da pista

/* ───────────────────────── catálogo ───────────────────────── */
const MODELS={
  kei:{name:'Kei Gremory',tag:'Compacto',price:0,top:.80,accel:.82,grip:.96,nitro:1,shape:'hatch'},
  sedan:{name:'Noturno 4P',tag:'Sedã',price:2500,top:.85,accel:.84,grip:.92,nitro:1,shape:'sedan'},
  kitsune:{name:'Kitsune GT',tag:'JDM',price:6000,top:.90,accel:.90,grip:1.02,nitro:1.1,shape:'jdm'},
  bravo:{name:'Bravo V8',tag:'Muscle',price:9500,top:.95,accel:.97,grip:.86,nitro:1.15,shape:'muscle'},
  dragao:{name:'Dragão RS',tag:'Supercarro',price:16000,top:1,accel:1,grip:1,nitro:1.2,shape:'super'},
  // Kenney Car Kit (CC0) — modelos 3D prontos
  k_taxi:{paint:'#ffb347',name:'Táxi Gremory',tag:'Clássico da cidade',price:2000,top:.83,accel:.84,grip:.97,nitro:1,shape:'sedan'},
  k_faisca:{paint:'#3fa87a',name:'Faísca Hatch',tag:'Hot hatch',price:3200,top:.86,accel:.92,grip:1.03,nitro:1.05,shape:'hatch'},
  k_esporte:{paint:'#ec6345',name:'Raio Esporte',tag:'Sedã esportivo',price:5200,top:.90,accel:.89,grip:.99,nitro:1.08,shape:'jdm'},
  k_viatura:{paint:'#d0d0e1',name:'Viatura',tag:'Perseguição',price:7000,top:.92,accel:.90,grip:.95,nitro:1.12,shape:'sedan'},
  k_tita:{paint:'#ffb84c',name:'Titã SUV',tag:'SUV de luxo',price:8500,top:.91,accel:.93,grip:.9,nitro:1.1,shape:'muscle'},
  k_formula:{paint:'#e55f48',name:'Fórmula G',tag:'Monoposto',price:13500,top:.98,accel:.98,grip:1.08,nitro:1.15,shape:'super'},
  k_futuro:{paint:'#5e71c9',name:'Neon Futuro',tag:'Protótipo',price:21000,top:1.02,accel:1.01,grip:1.05,nitro:1.25,shape:'super'}
};
Object.assign(MODELS,STREET_CARS,DETAILED_CARS);
const UPGRADES={
  engine:{name:'Motor',desc:'Velocidade máxima',prices:[800,1600,3200,5200,8200]},
  turbo:{name:'Turbo',desc:'Aceleração',prices:[700,1400,2800,4600,7400]},
  tires:{name:'Pneus',desc:'Aderência nas curvas',prices:[500,1000,2000,3400,5600]},
  nitro:{name:'Nitro',desc:'Carga e duração do nitro',prices:[600,1200,2400,4000,6400]},
  brakes:{name:'Freios',desc:'Para antes e segura melhor o drift',prices:[400,900,1800,3000,4800]},
  weight:{name:'Alívio de peso',desc:'Arranca e muda de direção mais rápido',prices:[900,1800,3400,5400,8600]}
};
const MAX_LEVEL=5,freshUpgrades=()=>Object.fromEntries(Object.keys(UPGRADES).map(k=>[k,0]));
// os níveis 4 e 5 rendem um pouco menos, para carro barato não passar supercarro com folga
const gain=(lv,k)=>k*(Math.min(lv||0,3)+Math.max(0,Math.min(lv||0,MAX_LEVEL)-3)*.6);
const PARTS={
  wheels:{label:'Rodas',options:[['stock','Originais',0],['spoke','Raiadas',400],['deep','Tala larga',700],['mesh','Colmeia',900],['turbine','Turbina',1100],['star','Estrela',1300],['drag','Arrancada',1500],['gold','Raiada dourada',2200]]},
  height:{label:'Suspensão',options:[['stock','Original',0],['sport','Esportiva',500],['low','Rebaixada',900],['slammed','No chão',1500]]},
  spoiler:{label:'Aerofólio',options:[['none','Sem aerofólio',0],['lip','Lip',400],['duck','Ducktail',700],['gt','Asa GT',1300],['twin','Asa dupla',2000],['swan','Pescoço de cisne',2600]]},
  neon:{label:'Neon',options:[['none','Sem neon',0],['on','Neon embaixo',900],['pulse','Neon pulsando',1600],['rainbow','Neon arco-íris',2800]]},
  stripes:{label:'Faixas',options:[['none','Sem faixas',0],['racing','Faixa dupla',350],['side','Lateral',350]]},
  kit:{label:'Kit de carroceria',options:[['stock','Original',0],['street','Rua: saias e lip',1200],['race','Pista: splitter e canards',2400],['wide','Widebody',4200]]},
  hood:{label:'Capô',options:[['stock','Original',0],['vents','Saídas de ar',500],['scoop','Tomada de ar',900],['blower','Blower exposto',2600]]},
  exhaust:{label:'Escape',options:[['stock','Original',0],['dual','Duplo',400],['quad','Quádruplo',900],['titan','Titânio queimado',1500]]},
  lights:{label:'Faróis',options:[['stock','Originais',0],['xenon','Xenon azulado',300],['yellow','Amarelo corrida',300],['red','Vermelho demônio',700],['violet','Violeta Gremory',700]]},
  tint:{label:'Vidros',options:[['clear','Transparente',0],['smoke','Fumê',200],['dark','Insulfilm 5%',350]]}
};
const PAINTS=['#d5455f','#111216','#f4f4f6','#1d5bd8','#13a36b','#f2c230','#ff7a1a','#7b3df0','#00c2d1','#8a8f99','#ff4fa3','#5a1220'];
const DEFAULT_LOOK={paint:'#d5455f',wheels:'stock',rim:'#c8ccd6',height:'stock',spoiler:'none',neon:'none',neonColor:'#ff2d75',stripes:'none',stripeColor:'#ffffff',tint:'clear',kit:'stock',hood:'stock',exhaust:'stock',lights:'stock'};
const DIFFICULTY={easy:{label:'Fácil',top:.72},normal:{label:'Normal',top:.81},hard:{label:'Difícil',top:.9}};
const BOT_NAMES=['Akira','Valentina','Bruxo','Nyx','Kaiser','Luma','Zé Turbo','Raposa'];
const REWARDS=[2200,1600,1250,950,750,600,500,420];
const START_CREDITS=6000,GIFT_CREDITS=8000; // presente único para quem já tinha garagem
const DAILY_BONUS=2500;                     // primeira corrida do dia

/* ───────────────────────── pistas ───────────────────────── */
const THEMES={
  neon:{fog:'#1a0b2e',light:{road:'#2b2a35',grass:'#15111c',rumble:'#ff2d75',lane:'#d8d8ea'},dark:{road:'#27262f',grass:'#191420',rumble:'#f3f3f7'},sky:['#04020a','#140a26','#3a0f3a']},
  serra:{fog:'#6b3a4a',light:{road:'#55555b',grass:'#2f4a24',rumble:'#c62828',lane:'#eeeeee'},dark:{road:'#4f4f55',grass:'#29421f',rumble:'#efefef'},sky:['#1b1030','#a8402f','#f39a4a']},
  orla:{fog:'#e48b7c',light:{road:'#4d4d56',grass:'#dcb97c',rumble:'#e2453c',lane:'#ffffff'},dark:{road:'#47474f',grass:'#d3af71',rumble:'#ffffff'},sky:['#26154a','#d9566b','#ffb45a']}
};
const TRACKS={
  neon:{name:'Avenida Neon',desc:'Cidade à noite • curvas médias',theme:'neon',build:b=>{b.straight(50);b.curve(60,1,3);b.straight(30);b.curve(50,-1,4,20);b.sCurves();b.straight(60);b.curve(90,1,2,-20);b.bumps();b.curve(60,-1,5);b.straight(50);b.curve(80,1,4,10);b.straight(40);b.curve(50,-1,3,-10);b.straight(70)}},
  serra:{name:'Serra do Dragão',desc:'Subidas, descidas e curvas fechadas',theme:'serra',build:b=>{b.straight(40);b.hill(50,40);b.curve(50,1,6,20);b.curve(50,-1,6,-30);b.straight(30);b.hill(60,-40);b.curve(70,1,5,30);b.sCurves();b.curve(60,-1,6,40);b.bumps();b.curve(80,1,4,-60);b.straight(40);b.curve(40,-1,6);b.hill(50,20);b.straight(50)}},
  orla:{name:'Orla ao Pôr do Sol',desc:'Curvas longas e muita velocidade',theme:'orla',build:b=>{b.straight(80);b.curve(120,1,2);b.straight(60);b.curve(100,-1,3,15);b.straight(50);b.curve(140,1,2,-15);b.straight(70);b.sCurves();b.curve(110,-1,2);b.straight(90);b.curve(90,1,3,10);b.straight(60)}},
  centro:{name:'Centro Proibido',desc:'Cidade à noite • curvas fechadas e grampos',theme:'neon',build:b=>{b.straight(40);b.curve(40,1,7);b.straight(25);b.curve(40,-1,7,10);b.sCurves();b.straight(45);b.curve(55,1,8,-10);b.curve(45,-1,6);b.bumps();b.straight(35);b.curve(35,1,8,15);b.sCurves();b.curve(50,-1,7,-15);b.straight(60)}},
  costa:{name:'Costa das Ondas',desc:'Pôr do sol • subidas, saltos e retas longas',theme:'orla',build:b=>{b.straight(70);b.hill(50,35);b.hill(40,-35);b.curve(90,-1,3,20);b.straight(60);b.bumps();b.curve(70,1,4,-25);b.hill(60,30);b.sCurves();b.straight(80);b.curve(100,-1,3,-30);b.hill(50,-20);b.straight(60)}}
};

function buildTrack(id){
  const def=TRACKS[id]||TRACKS.neon,theme=THEMES[def.theme],segs=[];
  const lastY=()=>segs.length?segs[segs.length-1].p2.world.y:0;
  const addSeg=(curve,y)=>{const n=segs.length;segs.push({index:n,p1:{world:{y:lastY(),z:n*SEG},camera:{},screen:{}},p2:{world:{y,z:(n+1)*SEG},camera:{},screen:{}},curve,sprites:[],cars:[],dark:Math.floor(n/RUMBLE)%2===1})};
  const addRoad=(enter,hold,leave,curve,hill)=>{enter=Math.round(enter);hold=Math.round(hold);leave=Math.round(leave);const sy=lastY(),ey=sy+hill*SEG,total=enter+hold+leave;for(let n=0;n<enter;n++)addSeg(easeIn(0,curve,n/enter),easeInOut(sy,ey,n/total));for(let n=0;n<hold;n++)addSeg(curve,easeInOut(sy,ey,(enter+n)/total));for(let n=0;n<leave;n++)addSeg(easeInOut(curve,0,n/leave),easeInOut(sy,ey,(enter+hold+n)/total))};
  const b={
    straight:(len=50)=>addRoad(len*.25,len*.5,len*.25,0,0),
    curve:(len=50,dir=1,str=4,hill=0)=>addRoad(len*.25,len*.5,len*.25,dir*str,hill),
    hill:(len=50,h=20)=>addRoad(len*.25,len*.5,len*.25,0,h),
    sCurves:()=>{addRoad(25,25,25,-2,0);addRoad(25,25,25,4,20);addRoad(25,25,25,2,-10);addRoad(25,25,25,-4,0);addRoad(25,25,25,-2,-10)},
    bumps:()=>{for(const h of [5,-2,-5,8,5,-7,5,-2])addRoad(10,10,10,0,h)}
  };
  def.build(b);
  // Fecha o circuito voltando à altura zero.
  addRoad(40,40,40,0,-lastY()/SEG);
  segs[0].start=segs[1].start=true;
  decorate(segs,def.theme);
  // placas de turbo: nas retas, em faixas variadas (pegar exige escolher a linha)
  {const r=rng(hashStr(id+'pads'));let run=0,last=-99;for(let i=40;i<segs.length-12;i++){run=Math.abs(segs[i].curve)<.4?run+1:0;if(run>14&&i-last>55&&r()<.5){const x=[-.55,0,.55][Math.floor(r()*3)];for(let k=0;k<3;k++)if(segs[i+k])segs[i+k].pad={x};last=i;run=0}}}
  return{id,def,theme,themeId:def.theme,segments:segs,length:segs.length*SEG};
}

/* ───────────────────────── sprites gerados ───────────────────────── */
const SPR={};
function makeSprites(){
  if(SPR.ready)return;
  const lamp=(warm)=>{const c=canvas(70,340),x=c.getContext('2d');x.fillStyle='#22222a';x.fillRect(31,40,8,300);x.fillRect(16,330,38,10);x.fillStyle='#2c2c36';x.fillRect(12,36,46,10);const g=x.createRadialGradient(35,52,2,35,52,34);g.addColorStop(0,warm?'rgba(255,220,150,.95)':'rgba(190,230,255,.95)');g.addColorStop(1,'rgba(255,200,120,0)');x.fillStyle=g;x.beginPath();x.arc(35,52,34,0,Math.PI*2);x.fill();x.fillStyle=warm?'#ffe7b0':'#e6f6ff';x.fillRect(18,44,34,6);return c};
  const billboard=(t1,t2,c1,c2)=>{const c=canvas(460,300),x=c.getContext('2d');x.fillStyle='#1b1b22';x.fillRect(80,180,16,120);x.fillRect(364,180,16,120);const g=x.createLinearGradient(0,0,460,0);g.addColorStop(0,c1);g.addColorStop(1,c2);x.fillStyle='#0b0b10';x.fillRect(10,10,440,180);x.fillStyle=g;x.fillRect(18,18,424,164);x.strokeStyle='rgba(255,255,255,.85)';x.lineWidth=5;x.shadowColor=c2;x.shadowBlur=24;x.strokeRect(14,14,432,172);x.shadowBlur=0;x.fillStyle='#fff';x.textAlign='center';x.font='900 64px system-ui,sans-serif';x.fillText(t1,230,104);x.font='700 28px system-ui,sans-serif';x.fillStyle='rgba(255,255,255,.88)';x.fillText(t2,230,150);return c};
  const building=(seed)=>{const r=rng(seed),w=320,h=560+Math.floor(r()*300),c=canvas(w,h),x=c.getContext('2d');const base=['#14101c','#110d18','#18121f'][Math.floor(r()*3)];x.fillStyle=base;x.fillRect(0,20,w,h-20);x.fillStyle='#0c0910';x.fillRect(0,0,w,26);for(let yy=50;yy<h-30;yy+=34)for(let xx=18;xx<w-18;xx+=30){if(r()<.42){x.fillStyle=r()<.2?'#ff7ab0':r()<.5?'#ffd98a':'#8fd8ff';x.globalAlpha=.55+r()*.45;x.fillRect(xx,yy,16,20)}}x.globalAlpha=1;x.fillStyle=r()<.5?'#ff2d75':'#29d3ff';x.shadowColor=x.fillStyle;x.shadowBlur=18;x.fillRect(0,22,w,4);x.shadowBlur=0;return c};
  const palm=()=>{const c=canvas(300,420),x=c.getContext('2d');x.strokeStyle='#5a3b22';x.lineWidth=18;x.lineCap='round';x.beginPath();x.moveTo(150,415);x.quadraticCurveTo(120,250,165,90);x.stroke();x.strokeStyle='#6d4a2c';x.lineWidth=4;for(let i=0;i<14;i++){const y=400-i*22;x.beginPath();x.moveTo(140+i*.9,y);x.lineTo(160+i*.9,y-4);x.stroke()}x.fillStyle='#1f6b3a';for(let i=0;i<8;i++){const a=i/8*Math.PI*2;x.save();x.translate(165,92);x.rotate(a);x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(70,-30,130,20);x.quadraticCurveTo(70,0,0,8);x.fill();x.restore()}x.fillStyle='#4a2f17';x.beginPath();x.arc(160,98,12,0,7);x.fill();return c};
  const pine=(seed)=>{const r=rng(seed),c=canvas(240,380),x=c.getContext('2d');x.fillStyle='#3b2816';x.fillRect(110,300,20,80);const tones=['#183a22','#1d4428','#14321d'];for(let i=0;i<5;i++){x.fillStyle=tones[i%3];const y=40+i*55,w=50+i*24+r()*10;x.beginPath();x.moveTo(120,y-30);x.lineTo(120+w,y+70);x.lineTo(120-w,y+70);x.fill()}return c};
  const rock=(seed)=>{const r=rng(seed),c=canvas(220,150),x=c.getContext('2d');x.fillStyle='#5e5b63';x.beginPath();x.moveTo(10,148);x.lineTo(30+r()*20,60);x.lineTo(90,20+r()*20);x.lineTo(160,40);x.lineTo(210,148);x.fill();x.fillStyle='rgba(255,255,255,.12)';x.beginPath();x.moveTo(90,24);x.lineTo(160,42);x.lineTo(120,90);x.fill();return c};
  const chevron=(dir)=>{const c=canvas(150,200),x=c.getContext('2d');x.fillStyle='#2a2a30';x.fillRect(70,110,10,90);x.fillStyle='#ffcf2e';x.fillRect(5,10,140,100);x.fillStyle='#111';x.lineWidth=0;for(let i=0;i<2;i++){const ox=30+i*45;x.beginPath();if(dir>0){x.moveTo(ox,25);x.lineTo(ox+30,60);x.lineTo(ox,95);x.lineTo(ox+14,95);x.lineTo(ox+44,60);x.lineTo(ox+14,25)}else{x.moveTo(ox+44,25);x.lineTo(ox+14,60);x.lineTo(ox+44,95);x.lineTo(ox+30,95);x.lineTo(ox,60);x.lineTo(ox+30,25)}x.fill()}return c};
  const gantry=()=>{const c=canvas(1200,380),x=c.getContext('2d');x.fillStyle='#1c1c24';x.fillRect(30,60,44,320);x.fillRect(1126,60,44,320);x.fillStyle='#0d0d12';x.fillRect(20,40,1160,110);for(let i=0;i<29;i++)for(let j=0;j<2;j++){x.fillStyle=(i+j)%2?'#f5f5f5':'#111';x.fillRect(30+i*40,48+j*22,40,22)}const g=x.createLinearGradient(0,0,1200,0);g.addColorStop(0,'#b9334c');g.addColorStop(1,'#ff6b82');x.fillStyle=g;x.fillRect(30,94,1140,50);x.fillStyle='#fff';x.font='900 40px system-ui,sans-serif';x.textAlign='center';x.fillText('GREMORY RACING',600,133);return c};
  const cone=()=>{const c=canvas(70,90),x=c.getContext('2d');x.fillStyle='#ff6a13';x.beginPath();x.moveTo(35,4);x.lineTo(58,80);x.lineTo(12,80);x.fill();x.fillStyle='#fff';x.fillRect(22,40,26,9);x.fillStyle='#2a2a2a';x.fillRect(4,80,62,10);return c};
  const hut=()=>{const c=canvas(320,240),x=c.getContext('2d');x.fillStyle='#7a4b2a';x.fillRect(40,110,240,130);x.fillStyle='#c98b4e';x.beginPath();x.moveTo(10,120);x.lineTo(160,20);x.lineTo(310,120);x.fill();x.fillStyle='#2a1a10';x.fillRect(130,160,60,80);x.fillStyle='#ffd27a';x.fillRect(60,140,40,30);x.fillRect(220,140,40,30);return c};
  Object.assign(SPR,{lampWarm:lamp(true),lampCold:lamp(false),bbGremory:billboard('GREMORY','o site da galera','#3b0b1c','#ff2d75'),bbCharlotte:billboard('CHARLOTTE','bot no WhatsApp','#08203b','#29d3ff'),bbRupias:billboard('₹ RÚPIAS','ganhe jogando','#3a2a05','#efc982'),bbNitro:billboard('NITRO','Shift para acelerar','#1b0c3a','#9f6bff'),buildings:[1,2,3,4,5,6].map(building),palm:palm(),pines:[11,12,13].map(pine),rocks:[21,22].map(rock),chevL:chevron(-1),chevR:chevron(1),gantry:gantry(),cone:cone(),hut:hut(),ready:true});
}
function decorate(segs,theme){
  makeSprites();
  const add=(i,img,offset,worldW,noCollide=false)=>{if(segs[i])segs[i].sprites.push({img,offset,w:worldW,cw:worldW/ROAD_W*.7,noCollide})};
  const r=rng(hashStr(theme));
  add(4,SPR.gantry,0,ROAD_W*2.5,true);
  for(let i=10;i<segs.length;i++){
    const prev=segs[i-1].curve,c=segs[i].curve;
    if(Math.abs(c)>=3.5&&Math.abs(prev)<3.5)for(let k=0;k<5;k++)add(i+k*6,c>0?SPR.chevR:SPR.chevL,c>0?-1.25:1.25,380);
  }
  if(theme==='neon'){
    for(let i=12;i<segs.length;i+=10){add(i,SPR.lampWarm,-1.18,260);add(i+5,SPR.lampWarm,1.18,260)}
    const bbs=[SPR.bbGremory,SPR.bbCharlotte,SPR.bbRupias,SPR.bbNitro];
    for(let i=40,k=0;i<segs.length;i+=70,k++)add(i,bbs[k%bbs.length],k%2?1.75:-1.75,1500);
    for(let i=20;i<segs.length;i+=8){const b=SPR.buildings[Math.floor(r()*SPR.buildings.length)];add(i,b,-(3.0+r()*1.2),2400+r()*800);const b2=SPR.buildings[Math.floor(r()*SPR.buildings.length)];add(i+4,b2,3.0+r()*1.2,2400+r()*800)}
    for(let i=30;i<segs.length;i+=55)for(let k=0;k<4;k++)add(i+k*2,SPR.cone,(k%2?1:-1)*1.05,150);
  }else if(theme==='serra'){
    for(let i=10;i<segs.length;i+=3){if(r()<.75)add(i,SPR.pines[Math.floor(r()*3)],-(1.4+r()*3),900+r()*500);if(r()<.75)add(i,SPR.pines[Math.floor(r()*3)],1.4+r()*3,900+r()*500)}
    for(let i=25;i<segs.length;i+=17)add(i,SPR.rocks[Math.floor(r()*2)],(r()<.5?-1:1)*(1.3+r()*.8),600);
    for(let i=60,k=0;i<segs.length;i+=150,k++)add(i,k%2?SPR.bbRupias:SPR.bbGremory,k%2?1.8:-1.8,1500);
  }else{
    for(let i=12;i<segs.length;i+=9){add(i,SPR.palm,-(1.35+r()*.6),1000);if(r()<.6)add(i+4,SPR.palm,1.4+r()*1.4,1000)}
    for(let i=16;i<segs.length;i+=12)add(i,SPR.lampCold,1.18,260);
    for(let i=50;i<segs.length;i+=90)add(i,SPR.hut,-(2.6+r()),1400);
    for(let i=80,k=0;i<segs.length;i+=130,k++)add(i,[SPR.bbCharlotte,SPR.bbNitro,SPR.bbGremory][k%3],1.9,1500);
  }
}

/* ───────────────────────── fundo (camadas com paralaxe) ───────────────────────── */
const LAYERS={};
function makeLayers(themeId){
  if(LAYERS[themeId])return LAYERS[themeId];
  const W=1600,H=420,r=rng(hashStr('bg'+themeId)),far=canvas(W,H),near=canvas(W,H),f=far.getContext('2d'),n=near.getContext('2d');
  if(themeId==='neon'){
    f.fillStyle='rgba(255,255,255,.8)';for(let i=0;i<120;i++){f.globalAlpha=.2+r()*.7;f.fillRect(r()*W,r()*H*.45,1.6,1.6)}f.globalAlpha=1;
    f.fillStyle='#f6e8ff';f.shadowColor='#c39bff';f.shadowBlur=40;f.beginPath();f.arc(1180,90,38,0,7);f.fill();f.shadowBlur=0;
    for(let x=0;x<W;){const w=40+r()*80,h=90+r()*190;f.fillStyle='#1d0f33';f.fillRect(x,H-h,w,h);f.fillStyle='rgba(255,170,220,.35)';for(let y=H-h+10;y<H-8;y+=14)for(let xx=x+6;xx<x+w-6;xx+=12)if(r()<.25)f.fillRect(xx,y,5,6);x+=w+2}
    for(let x=0;x<W;){const w=60+r()*110,h=50+r()*120;n.fillStyle='#0d0716';n.fillRect(x,H-h,w,h);if(r()<.4){n.fillStyle=r()<.5?'#ff2d75':'#29d3ff';n.shadowColor=n.fillStyle;n.shadowBlur=14;n.fillRect(x,H-h,w,3);n.shadowBlur=0}x+=w+1}
  }else if(themeId==='serra'){
    f.fillStyle='rgba(255,230,180,.95)';f.shadowColor='#ffcf7a';f.shadowBlur=60;f.beginPath();f.arc(420,H-90,60,0,7);f.fill();f.shadowBlur=0;
    const ridge=(ctx,col,base,amp,step)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,H);let y=base;for(let x=0;x<=W;x+=step){y=clamp(y+(r()-.5)*amp,base-amp*2.2,H-10);ctx.lineTo(x,y)}ctx.lineTo(W,H);ctx.closePath();ctx.fill()};
    ridge(f,'#5b2e4b',200,70,40);ridge(f,'#43203f',260,50,30);ridge(n,'#24142a',310,40,22);
    n.fillStyle='#160c18';for(let x=0;x<W;x+=14){const h=20+r()*40;n.beginPath();n.moveTo(x,H);n.lineTo(x+7,H-h);n.lineTo(x+14,H);n.fill()}
  }else{
    f.fillStyle='rgba(255,215,140,.98)';f.shadowColor='#ffb45a';f.shadowBlur=80;f.beginPath();f.arc(800,H-40,95,0,7);f.fill();f.shadowBlur=0;
    const sea=f.createLinearGradient(0,H-60,0,H);sea.addColorStop(0,'#c0566b');sea.addColorStop(1,'#5a2d5c');f.fillStyle=sea;f.fillRect(0,H-60,W,60);
    f.fillStyle='rgba(255,220,160,.55)';for(let i=0;i<70;i++)f.fillRect(700+r()*200-((i%7)*12),H-56+r()*52,10+r()*30,2);
    f.fillStyle='#3a1d3f';for(const [x,w,h] of [[180,220,40],[1220,300,55],[560,120,22]]){f.beginPath();f.ellipse(x,H-60,w/2,h,0,Math.PI,0);f.fill()}
    n.fillStyle='rgba(40,18,40,.0)';
  }
  return LAYERS[themeId]={far,near,W,H};
}
function skyCanvas(themeId,h){const t=THEMES[themeId],c=canvas(4,256),x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,t.sky[0]);g.addColorStop(.6,t.sky[1]);g.addColorStop(1,t.sky[2]);x.fillStyle=g;x.fillRect(0,0,4,256);return c}

/* ───────────────────────── desenho dos carros ───────────────────────── */
const SHAPES={
  hatch:{bw:.84,bh:.35,cw:.66,ch:.31,light:'round',exh:[[.30,1]]},
  sedan:{bw:.9,bh:.32,cw:.62,ch:.27,light:'bar',exh:[[.28,1],[.72,1]]},
  jdm:{bw:.93,bh:.30,cw:.6,ch:.25,light:'quad',exh:[[.5,1.5]]},
  muscle:{bw:.95,bh:.34,cw:.6,ch:.25,light:'full',exh:[[.25,1.2],[.75,1.2]]},
  super:{bw:.98,bh:.27,cw:.54,ch:.21,light:'led',exh:[[.42,1],[.47,1],[.53,1],[.58,1]]}
};
const RIDE={stock:.085,sport:.06,low:.035,slammed:.012};
const TINT={clear:['#a9bccf','#4a5868'],smoke:['#4f5869','#161b23'],dark:['#1a1c22','#050507']};
function roundRectPath(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function drawCarRear(cv,modelId,look,brake=false){
  const W=cv.width,H=cv.height,c=cv.getContext('2d'),m=MODELS[modelId]||MODELS.kei,s=SHAPES[m.shape],L={...DEFAULT_LOOK,...look};
  c.clearRect(0,0,W,H);
  const ground=H*.97,lift=(RIDE[L.height]??RIDE.stock)*H,bw=W*s.bw,bx=(W-bw)/2,bodyBottom=ground-lift,bodyTop=bodyBottom-H*s.bh,cw=W*s.cw,cx=(W-cw)/2,cabTop=bodyTop-H*s.ch;
  // sombra e neon
  c.fillStyle='rgba(0,0,0,.6)';c.beginPath();c.ellipse(W/2,ground-2,bw*.56,H*.05,0,0,7);c.fill();
  if(L.neon==='on'){const g=c.createRadialGradient(W/2,ground,4,W/2,ground,bw*.7);g.addColorStop(0,rgba(L.neonColor,.95));g.addColorStop(.5,rgba(L.neonColor,.35));g.addColorStop(1,rgba(L.neonColor,0));c.save();c.scale(1,.28);c.fillStyle=g;c.beginPath();c.arc(W/2,ground/.28,bw*.7,0,7);c.fill();c.restore()}
  // pneus
  const tw=W*.135,ty=bodyBottom-H*.13,th=ground-ty;
  for(const tx of [bx+bw*.035,bx+bw*.965-tw]){c.fillStyle='#09090c';roundRectPath(c,tx,ty,tw,th,tw*.22);c.fill();c.fillStyle='#1c1c22';for(let k=1;k<4;k++)c.fillRect(tx+3,ty+th*k/4,tw-6,2);c.fillStyle=L.rim;const inner=tx<W/2?tx+tw*.72:tx+tw*.1;c.fillRect(inner,ty+th*.18,tw*.18,th*.55)}
  // carroceria
  const g=c.createLinearGradient(0,cabTop,0,bodyBottom);g.addColorStop(0,shade(L.paint,.28));g.addColorStop(.5,L.paint);g.addColorStop(1,shade(L.paint,-.5));
  const body=()=>{c.beginPath();c.moveTo(bx+bw*.03,bodyBottom);c.lineTo(bx,bodyBottom-H*.07);c.quadraticCurveTo(bx-bw*.005,bodyTop+H*.03,bx+bw*.07,bodyTop);c.lineTo(bx+bw*.93,bodyTop);c.quadraticCurveTo(bx+bw*1.005,bodyTop+H*.03,bx+bw,bodyBottom-H*.07);c.lineTo(bx+bw*.97,bodyBottom);c.closePath()};
  const cab=()=>{c.beginPath();c.moveTo(cx,bodyTop+2);c.lineTo(cx+cw*.1,cabTop+H*.02);c.quadraticCurveTo(cx+cw*.12,cabTop,cx+cw*.2,cabTop);c.lineTo(cx+cw*.8,cabTop);c.quadraticCurveTo(cx+cw*.88,cabTop,cx+cw*.9,cabTop+H*.02);c.lineTo(cx+cw,bodyTop+2);c.closePath()};
  c.fillStyle=g;cab();c.fill();body();c.fill();
  // vidro traseiro
  const tint=TINT[L.tint]||TINT.clear,wg=c.createLinearGradient(0,cabTop,0,bodyTop);wg.addColorStop(0,tint[0]);wg.addColorStop(1,tint[1]);
  c.fillStyle=wg;c.beginPath();c.moveTo(cx+cw*.09,bodyTop-H*.015);c.lineTo(cx+cw*.17,cabTop+H*.035);c.lineTo(cx+cw*.83,cabTop+H*.035);c.lineTo(cx+cw*.91,bodyTop-H*.015);c.closePath();c.fill();
  c.fillStyle='rgba(255,255,255,.14)';c.beginPath();c.moveTo(cx+cw*.25,cabTop+H*.04);c.lineTo(cx+cw*.4,cabTop+H*.04);c.lineTo(cx+cw*.28,bodyTop-H*.02);c.lineTo(cx+cw*.14,bodyTop-H*.02);c.fill();
  // faixas
  if(L.stripes!=='none'){c.save();body();c.clip();c.fillStyle=L.stripeColor;if(L.stripes==='racing'){c.fillRect(W/2-W*.075,cabTop,W*.05,H);c.fillRect(W/2+W*.025,cabTop,W*.05,H)}else{c.fillRect(0,bodyTop+H*.2,W,H*.035)}c.restore();if(L.stripes==='racing'){c.save();cab();c.clip();c.fillStyle=L.stripeColor;c.fillRect(W/2-W*.075,cabTop,W*.05,H*.035);c.fillRect(W/2+W*.025,cabTop,W*.05,H*.035);c.restore()}}
  // brilho superior
  c.strokeStyle='rgba(255,255,255,.28)';c.lineWidth=2;c.beginPath();c.moveTo(bx+bw*.08,bodyTop+1.5);c.lineTo(bx+bw*.92,bodyTop+1.5);c.stroke();
  // para-choque e placa
  const bumperY=bodyBottom-H*.085;c.fillStyle='#121217';roundRectPath(c,bx+bw*.06,bumperY,bw*.88,H*.07,6);c.fill();
  if(m.shape==='super'||m.shape==='jdm'){c.fillStyle='#050507';for(let k=0;k<6;k++)c.fillRect(W/2-bw*.2+k*bw*.08,bumperY+H*.02,3,H*.05)}
  c.fillStyle='#e9e9ee';roundRectPath(c,W/2-W*.09,bodyTop+H*.12,W*.18,H*.075,3);c.fill();c.fillStyle='#1a1a22';c.font=`800 ${Math.round(H*.055)}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText('GRMY',W/2,bodyTop+H*.158);
  // lanternas
  const lc=brake?'#ff3b3b':'#a2172a',ly=bodyTop+H*.045,lh=H*.065;c.save();c.fillStyle=lc;if(brake){c.shadowColor='#ff2020';c.shadowBlur=H*.18}
  const L1=bx+bw*.05,R1=bx+bw*.95;
  if(s.light==='round'){for(const x of [L1+bw*.07,R1-bw*.07]){c.beginPath();c.arc(x,ly+lh/2,lh*.62,0,7);c.fill()}}
  else if(s.light==='bar'){roundRectPath(c,L1,ly,bw*.22,lh,5);c.fill();roundRectPath(c,R1-bw*.22,ly,bw*.22,lh,5);c.fill()}
  else if(s.light==='quad'){for(const x of [L1+bw*.05,L1+bw*.15,R1-bw*.15,R1-bw*.05]){c.beginPath();c.arc(x,ly+lh/2,lh*.55,0,7);c.fill()}}
  else if(s.light==='full'){roundRectPath(c,L1,ly,bw*.9,lh*.8,4);c.fill()}
  else{c.fillRect(L1,ly+lh*.25,bw*.9,lh*.3)}
  c.restore();
  // escapamentos
  cv.exh=[];for(const [px,size] of s.exh){const ex=bx+bw*px,ey=bodyBottom-H*.035,er=H*.022*size;c.fillStyle='#2b2b31';c.beginPath();c.arc(ex,ey,er*1.25,0,7);c.fill();c.fillStyle='#050505';c.beginPath();c.arc(ex,ey,er*.8,0,7);c.fill();cv.exh.push([ex/W,ey/H,er/H])}
  // aerofólio
  if(L.spoiler==='lip'){c.fillStyle='#0d0d11';roundRectPath(c,bx+bw*.12,bodyTop-H*.018,bw*.76,H*.022,3);c.fill()}
  else if(L.spoiler==='duck'){c.fillStyle=shade(L.paint,.1);c.beginPath();c.moveTo(bx+bw*.1,bodyTop+1);c.lineTo(bx+bw*.14,bodyTop-H*.045);c.lineTo(bx+bw*.86,bodyTop-H*.045);c.lineTo(bx+bw*.9,bodyTop+1);c.fill()}
  else if(L.spoiler==='gt'){const wy=cabTop+H*.06;c.fillStyle='#16161b';c.fillRect(W/2-bw*.28,wy,7,bodyTop-wy);c.fillRect(W/2+bw*.28-7,wy,7,bodyTop-wy);c.fillStyle='#101014';roundRectPath(c,bx-bw*.01,wy-H*.04,bw*1.02,H*.05,4);c.fill();c.fillStyle=L.paint;c.fillRect(bx-bw*.01,wy-H*.045,bw*.03,H*.07);c.fillRect(bx+bw*.98,wy-H*.045,bw*.03,H*.07)}
  return cv;
}
const PROFILES={
  hatch:{body:[[.03,.80],[.03,.55],[.07,.34],[.16,.17],[.54,.15],[.70,.39],[.92,.46],[.98,.58],[.97,.80]],win:[[.10,.40],[.18,.22],[.52,.20],[.64,.41]],wr:.22,wf:.80,r:.135,sp:[.10,.19],gtLift:.45,head:[.93,.52],tail:[.035,.48]},
  sedan:{body:[[.02,.78],[.02,.56],[.15,.46],[.29,.24],[.58,.21],[.73,.43],[.95,.48],[.99,.62],[.98,.80]],win:[[.21,.45],[.31,.27],[.57,.25],[.67,.44]],wr:.2,wf:.81,r:.125,sp:[.05,.47],head:[.95,.53],tail:[.025,.52]},
  jdm:{body:[[.02,.76],[.02,.53],[.14,.47],[.31,.28],[.58,.27],[.74,.46],[.96,.53],[.995,.66],[.985,.80]],win:[[.21,.47],[.33,.31],[.57,.30],[.68,.47]],wr:.19,wf:.815,r:.125,sp:[.05,.48],head:[.96,.58],tail:[.025,.55]},
  muscle:{body:[[.015,.77],[.015,.50],[.19,.46],[.30,.29],[.52,.28],[.62,.45],[.97,.48],[.995,.60],[.985,.80]],win:[[.22,.46],[.31,.32],[.51,.31],[.585,.46]],wr:.19,wf:.80,r:.135,sp:[.04,.47],head:[.97,.53],tail:[.02,.53]},
  super:{body:[[.01,.73],[.02,.55],[.20,.50],[.37,.33],[.55,.31],[.80,.52],[.995,.62],[.99,.79]],win:[[.35,.49],[.41,.36],[.55,.345],[.71,.51]],wr:.20,wf:.82,r:.12,sp:[.04,.50],head:[.985,.65],tail:[.02,.6]}
};
const RIDE_SIDE={stock:.035,sport:.018,low:0,slammed:-.025};
function drawWheel(c,x,y,R,style,rim,ang){
  c.fillStyle='#0b0b0e';c.beginPath();c.arc(x,y,R,0,7);c.fill();c.strokeStyle='#1f1f25';c.lineWidth=R*.09;c.beginPath();c.arc(x,y,R*.9,0,7);c.stroke();
  const rr=R*(style==='deep'?.72:.66);
  c.fillStyle='#0e0e12';c.beginPath();c.arc(x,y,rr,0,7);c.fill();
  c.fillStyle='#d1263b';c.beginPath();c.arc(x,y,rr*.82,-2.4,-1.4);c.lineTo(x,y);c.fill();
  const mg=c.createRadialGradient(x-rr*.3,y-rr*.3,rr*.1,x,y,rr);mg.addColorStop(0,shade(rim,.45));mg.addColorStop(1,shade(rim,-.25));
  c.strokeStyle=mg;c.fillStyle=mg;c.lineCap='round';
  const spokes=(n,w,len=1)=>{c.lineWidth=w;for(let i=0;i<n;i++){const a=ang+i/n*Math.PI*2;c.beginPath();c.moveTo(x+Math.cos(a)*rr*.18,y+Math.sin(a)*rr*.18);c.lineTo(x+Math.cos(a)*rr*.95*len,y+Math.sin(a)*rr*.95*len);c.stroke()}};
  if(style==='spoke')spokes(10,rr*.1);
  else if(style==='deep'){c.lineWidth=rr*.26;c.beginPath();c.arc(x,y,rr*.86,0,7);c.stroke();spokes(5,rr*.2,.75)}
  else if(style==='mesh'){c.lineWidth=rr*.07;for(let i=0;i<10;i++){const a=ang+i/10*Math.PI*2,b=a+Math.PI*2/10*2.5;c.beginPath();c.moveTo(x+Math.cos(a)*rr*.95,y+Math.sin(a)*rr*.95);c.lineTo(x+Math.cos(b)*rr*.25,y+Math.sin(b)*rr*.25);c.stroke();c.beginPath();c.moveTo(x+Math.cos(a)*rr*.95,y+Math.sin(a)*rr*.95);c.lineTo(x+Math.cos(a-Math.PI*2/10*2.5)*rr*.25,y+Math.sin(a-Math.PI*2/10*2.5)*rr*.25);c.stroke()}}
  else if(style==='turbine'){c.lineWidth=rr*.12;for(let i=0;i<8;i++){const a=ang+i/8*Math.PI*2;c.beginPath();c.moveTo(x+Math.cos(a)*rr*.2,y+Math.sin(a)*rr*.2);c.quadraticCurveTo(x+Math.cos(a+.7)*rr*.7,y+Math.sin(a+.7)*rr*.7,x+Math.cos(a+.35)*rr*.95,y+Math.sin(a+.35)*rr*.95);c.stroke()}}
  else spokes(5,rr*.3);
  c.lineWidth=rr*.08;c.beginPath();c.arc(x,y,rr*.97,0,7);c.stroke();
  c.fillStyle='#2a2a31';c.beginPath();c.arc(x,y,rr*.2,0,7);c.fill();c.fillStyle='#ff6b82';c.beginPath();c.arc(x,y,rr*.07,0,7);c.fill();
}
function smoothPoly(c,pts){c.beginPath();const n=pts.length;const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];let m=mid(pts[n-1],pts[0]);c.moveTo(m[0],m[1]);for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n],mm=mid(p,q);c.quadraticCurveTo(p[0],p[1],mm[0],mm[1])}c.closePath()}
function drawCarSide(cv,modelId,look,t=0){
  const W=cv.width,H=cv.height,c=cv.getContext('2d'),m=MODELS[modelId]||MODELS.kei,P=PROFILES[m.shape],L={...DEFAULT_LOOK,...look};
  c.clearRect(0,0,W,H);
  const len=W*.84,ox=(W-len)/2,carH=len*.42,ground=H*.86,ride=RIDE_SIDE[L.height]??RIDE_SIDE.stock;
  const pt=([x,y])=>[ox+x*len,ground-(1-y+ride)*carH];
  // reflexo no chão e neon
  const fl=c.createLinearGradient(0,ground,0,H);fl.addColorStop(0,'rgba(255,255,255,.07)');fl.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=fl;c.fillRect(ox-20,ground,len+40,H-ground);
  if(L.neon==='on'){const pulse=.75+Math.sin(t*3)*.2;const g=c.createRadialGradient(W/2,ground,4,W/2,ground,len*.55);g.addColorStop(0,rgba(L.neonColor,.9*pulse));g.addColorStop(1,rgba(L.neonColor,0));c.save();c.translate(0,ground);c.scale(1,.18);c.fillStyle=g;c.beginPath();c.arc(W/2,0,len*.55,0,7);c.fill();c.restore()}
  c.fillStyle='rgba(0,0,0,.55)';c.beginPath();c.ellipse(W/2,ground,len*.47,carH*.05,0,0,7);c.fill();
  const body=P.body.map(pt),g=c.createLinearGradient(0,pt([0,.15])[1],0,pt([0,.8])[1]);g.addColorStop(0,shade(L.paint,.35));g.addColorStop(.42,L.paint);g.addColorStop(1,shade(L.paint,-.55));
  c.fillStyle=g;smoothPoly(c,body);c.fill();
  // faixas
  if(L.stripes!=='none'){c.save();smoothPoly(c,body);c.clip();c.fillStyle=L.stripeColor;if(L.stripes==='side'){const y=pt([0,.6])[1];c.fillRect(0,y,W,carH*.05);c.globalAlpha=.6;c.fillRect(0,y+carH*.07,W,carH*.015)}else{const y=pt([0,.47])[1];c.fillRect(0,y-carH*.018,W,carH*.03);c.fillRect(0,y+carH*.03,W,carH*.03)}c.restore()}
  // vidros
  const tint=TINT[L.tint]||TINT.clear,win=P.win.map(pt),wg=c.createLinearGradient(0,win[1][1],0,win[0][1]);wg.addColorStop(0,tint[0]);wg.addColorStop(1,tint[1]);c.fillStyle=wg;smoothPoly(c,win);c.fill();
  c.fillStyle='rgba(255,255,255,.13)';c.beginPath();const a=pt([P.win[1][0]+.06,P.win[1][1]+.02]),b=pt([P.win[1][0]+.14,P.win[1][1]+.02]),d=pt([P.win[0][0]+.12,P.win[0][1]-.02]),e=pt([P.win[0][0]+.04,P.win[0][1]-.02]);c.moveTo(...a);c.lineTo(...b);c.lineTo(...d);c.lineTo(...e);c.fill();
  // linha da porta e maçaneta
  c.strokeStyle='rgba(0,0,0,.35)';c.lineWidth=2;const dx=(P.win[0][0]+P.win[3][0])/2;c.beginPath();c.moveTo(...pt([dx,P.win[0][1]+.02]));c.lineTo(...pt([dx-.01,.74]));c.stroke();
  c.fillStyle='rgba(0,0,0,.4)';const hd=pt([dx+.04,P.win[0][1]+.07]);c.fillRect(hd[0],hd[1],len*.035,3);
  // brilho
  c.strokeStyle='rgba(255,255,255,.3)';c.lineWidth=2;c.beginPath();c.moveTo(...pt([P.win[0][0]-.08,P.win[0][1]+.035]));c.lineTo(...pt([P.win[3][0]+.2,P.win[3][1]+.045]));c.stroke();
  // faróis
  const hl=pt(P.head);c.fillStyle='#fff6d8';c.shadowColor='#ffeeb0';c.shadowBlur=14;c.beginPath();c.ellipse(hl[0],hl[1],len*.018,carH*.035,0,0,7);c.fill();c.shadowBlur=0;
  const tl=pt(P.tail);c.fillStyle='#ff3046';c.beginPath();c.ellipse(tl[0],tl[1],len*.012,carH*.04,0,0,7);c.fill();
  // rodas
  const R=P.r*carH;for(const wx of [P.wr,P.wf]){const cx=ox+wx*len,cy=ground-R;c.fillStyle='#07070a';c.beginPath();c.arc(cx,cy-ride*carH*.2,R*1.13,Math.PI,0);c.lineTo(cx+R*1.13,cy+R*.2);c.lineTo(cx-R*1.13,cy+R*.2);c.fill();drawWheel(c,cx,cy,R,L.wheels,L.rim,t*4)}
  // aerofólio
  const sp=pt(P.sp);
  if(L.spoiler==='lip'){c.fillStyle='#0d0d11';c.beginPath();c.moveTo(sp[0],sp[1]);c.lineTo(sp[0]+len*.05,sp[1]);c.lineTo(sp[0]-len*.005,sp[1]-carH*.04);c.fill()}
  else if(L.spoiler==='duck'){c.fillStyle=shade(L.paint,-.1);c.beginPath();c.moveTo(sp[0]-len*.01,sp[1]+2);c.quadraticCurveTo(sp[0],sp[1]-carH*.08,sp[0]+len*.07,sp[1]);c.fill()}
  else if(L.spoiler==='gt'){const k=P.gtLift||1,hgt=carH*.15*k;c.fillStyle='#141418';c.fillRect(sp[0]+len*.03,sp[1]-hgt,len*.012,hgt);c.beginPath();c.moveTo(sp[0]-len*.03,sp[1]-hgt-carH*.02);c.lineTo(sp[0]+len*.09,sp[1]-hgt-carH*.04);c.lineTo(sp[0]+len*.09,sp[1]-hgt);c.lineTo(sp[0]-len*.03,sp[1]-hgt+carH*.01);c.fill();c.fillStyle=L.paint;c.fillRect(sp[0]-len*.035,sp[1]-hgt-carH*.06,len*.01,carH*.09)}
}
const carCache=new Map();
let C3=null; // módulo 3D (car3d.js), carregado sob demanda
function carSprite(modelId,look,brake,yaw=0){if(C3){try{return C3.rearSprite(modelId,look,brake,yaw)}catch(e){console.warn('[racing] 3D',e);C3=null}}const key=modelId+'|'+JSON.stringify(look||{})+'|'+(brake?1:0);let cv=carCache.get(key);if(!cv){cv=drawCarRear(canvas(360,230),modelId,look,brake);carCache.set(key,cv);if(carCache.size>60)carCache.delete(carCache.keys().next().value)}return cv}

/* som: motor sintetizado por rotação + efeitos do pacote de sons → race-audio.js */

/* ───────────────────────── entrada ───────────────────────── */
const input={left:false,right:false,up:false,down:false,nitro:false};
const KEYMAP={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',ShiftLeft:'nitro',ShiftRight:'nitro',Space:'nitro'};
function readGamepad(){const pads=navigator.getGamepads?.()||[];for(const p of pads){if(!p)continue;const ax=p.axes[0]||0;return{left:ax<-.3||p.buttons[14]?.pressed,right:ax>.3||p.buttons[15]?.pressed,up:p.buttons[7]?.value>.2||p.buttons[0]?.pressed,down:p.buttons[6]?.value>.2||p.buttons[1]?.pressed,nitro:p.buttons[2]?.pressed||p.buttons[5]?.pressed}}return null}

/* ───────────────────────── estado global ───────────────────────── */
const S={fb:null,uid:'',name:'Piloto',garage:null,view:'home',garageTab:'paint',garageModel:null,friends:{},friendNames:{},invites:{},room:null,roomCode:'',roomUnsub:null,race:null,serverOffset:0,solo:{track:'neon',laps:3,diff:'normal'},saveTimer:0,previewRaf:0,unsubs:[]};
function fb(){if(S.fb)return S.fb;const app=getApps().length?getApp():initializeApp(FB_CFG);S.fb={app,auth:getAuth(app),db:getDatabase(app)};return S.fb}
const serverNow=()=>Date.now()+S.serverOffset;

/* ───────────────────────── garagem ───────────────────────── */
function defaultGarage(){return{v:2,credits:START_CREDITS,selected:'kei',owned:{kei:true},cars:{kei:{...DEFAULT_LOOK}},parts:{},upgrades:{kei:freshUpgrades()},stats:{races:0,wins:0,podiums:0},best:{},claimed:{}}}
function normalizeGarage(g){const d=defaultGarage();g=g&&typeof g==='object'?g:{};const out={...d,...g,owned:{...d.owned,...(g.owned||{})},cars:{...d.cars,...(g.cars||{})},parts:{...(g.parts||{})},upgrades:{...d.upgrades,...(g.upgrades||{})},stats:{...d.stats,...(g.stats||{})},best:{...(g.best||{})},claimed:{...(g.claimed||{})}};out.credits=Math.max(0,Math.floor(Number(out.credits)||0));for(const id of Object.keys(out.owned)){if(!MODELS[id]){delete out.owned[id];continue}out.cars[id]={...DEFAULT_LOOK,...(out.cars[id]||{})};out.upgrades[id]={...freshUpgrades(),...(out.upgrades[id]||{})}}if(!out.owned[out.selected])out.selected='kei';if(Number(g.v||0)<2&&g.owned){out.credits=Math.min(ADMIN_CREDIT_CAP,out.credits+GIFT_CREDITS);out.gift=GIFT_CREDITS}out.v=2;return out}
const look=(id=S.garage.selected)=>S.garage.cars[id]||{...DEFAULT_LOOK};
const partOwned=(cat,id)=>{const o=PARTS[cat].options.find(x=>x[0]===id);return !o||o[2]===0||!!S.garage.parts[cat+'_'+id]};
function carStats(id,up){const m=MODELS[id]||MODELS.kei,u=up||S.garage?.upgrades?.[id]||{};return{top:MAX_SPEED*m.top*(1+gain(u.engine,.045)),accel:MAX_SPEED/5*m.accel*(1+gain(u.turbo,.09))*(1+gain(u.weight,.03)),grip:m.grip*(1+gain(u.tires,.07))*(1+gain(u.weight,.012)),nitroCap:m.nitro*(1+gain(u.nitro,.3)),brake:1+gain(u.brakes,.14)}}
async function loadGarage(){
  let g=null;
  if(S.uid){try{const sn=await get(ref(fb().db,`raceGarage/${S.uid}`));if(sn.exists())g=sn.val()}catch(e){console.warn('[racing] garagem',e.message)}}
  if(!g){try{g=JSON.parse(localStorage.getItem('grGarage:'+(S.uid||'guest'))||'null')}catch{}}
  S.garage=normalizeGarage(g);
  if(S.garage.gift){toast(`Presente da nova temporada: +${money(S.garage.gift)} créditos de corrida!`);delete S.garage.gift;saveGarage()}
}
function saveGarage(){clearTimeout(S.saveTimer);S.saveTimer=setTimeout(async()=>{const keys=Object.keys(S.garage.claimed);if(keys.length>30)for(const k of keys.slice(0,keys.length-30))delete S.garage.claimed[k];const data=JSON.parse(JSON.stringify(S.garage));localStorage.setItem('grGarage:'+(S.uid||'guest'),JSON.stringify(data));if(S.uid){try{await set(ref(fb().db,`raceGarage/${S.uid}`),data)}catch(e){console.warn('[racing] salvar',e.message);toast('Não consegui salvar a garagem online. Ela ficou salva neste aparelho.')}}},500)}
function spend(price){if(S.garage.credits<price){toast('Créditos insuficientes. Corra para ganhar mais!');return false}S.garage.credits-=price;return true}

/* ───────────────────────── a corrida ───────────────────────── */
class Race{
  constructor(o){
    this.o=o;this.mode=o.mode;this.laps=o.laps;this.track=buildTrack(o.track);this.segs=this.track.segments;this.L=this.track.length;
    this.layers=makeLayers(this.track.themeId);this.sky=skyCanvas(this.track.themeId);
    this.stats=carStats(o.me.model,o.me.upgrades);this.me=o.me;
    // No solo o jogador larga atrás dos bots; online, os humanos largam na frente.
    const solo=o.mode==='solo',slot=solo?o.bots:Math.max(0,o.grid.indexOf(o.me.id));const g=this.gridPos(slot);
    this.p={z:g.z,x:g.x,speed:0,nitro:1,lap:0,lapStart:0,lastLap:0,bestLap:0,finished:false,finishTime:0,steer:0,yaw:0,brake:false,boost:false,offroad:false,bump:0,drift:0};
    const r=rng(hashStr(o.seed));this.bots=[];const names=[...BOT_NAMES].sort(()=>r()-.5);
    for(let i=0;i<o.bots;i++){const slotB=solo?i:o.grid.length+i,gp=this.gridPos(slotB),ids=Object.keys(MODELS),model=ids[Math.floor(r()*ids.length)],paint=PAINTS[Math.floor(r()*PAINTS.length)];
      const diff=DIFFICULTY[o.diff]||DIFFICULTY.normal,skill=.94+r()*.1;
      this.bots.push({id:'bot'+i,name:names[i%names.length],model,look:{...DEFAULT_LOOK,paint,wheels:['stock','spoke','deep','mesh','turbine'][Math.floor(r()*5)],spoiler:['none','lip','duck','gt'][Math.floor(r()*4)],height:['stock','sport','low'][Math.floor(r()*3)],neon:r()<.4?'on':'none',neonColor:PAINTS[Math.floor(r()*PAINTS.length)],stripes:['none','racing','side'][Math.floor(r()*3)]},z:gp.z,x:gp.x,speed:0,lap:0,finished:false,finishTime:0,top:MAX_SPEED*diff.top*skill,accel:MAX_SPEED/5*(.8+r()*.2),lane:gp.x,laneT:1+r()*3,rnd:rng(hashStr(o.seed+':'+i)),brake:false})}
    this.botT=0;this.t=o.mode==='solo'?-3.6:(serverNow()-o.startAt)/1000;
    this.remote={};this.skyOffset=0;this.nearOffset=0;this.paused=false;this.acc=0;this.last=0;this.sendT=0;this.hudT=0;this.lastCount=99;this.results=null;this.finishWait=0;this.bumpCool=0;
    this.drawDistance=isTouch()?190:300;
  }
  // Grid de até 10 carros, sempre depois da linha de largada (z > 0).
  gridPos(slot){const row=Math.floor(slot/2),col=slot%2;return{z:(22-row*3.5)*SEG,x:col?.45:-.45}}
  segAt(z){return this.segs[Math.floor(z/SEG)%this.segs.length]}
  stepBot(b,dt){
    const seg=this.segAt(b.z);let look=0;for(let k=0;k<40;k+=4)look=Math.max(look,Math.abs(this.segAt(b.z+k*SEG).curve));
    let rub=1;if(this.mode==='solo'&&!b.finished&&this.p){let gap=(b.lap*this.L+b.z)-(this.p.lap*this.L+this.p.z);rub=gap>this.L*.08?.93:gap<-this.L*.05?1.07:1}
    const target=(b.finished?b.top*.55:b.top*rub)*(1-Math.min(.32,look*.045));
    b.brake=b.speed>target+MAX_SPEED*.03;
    if(b.speed<target)b.speed=Math.min(target,b.speed+b.accel*dt);else b.speed=Math.max(target,b.speed-MAX_SPEED*.6*dt);
    b.laneT-=dt;if(b.laneT<=0){b.lane=[-.62,0,.62][Math.floor(b.rnd()*3)];b.laneT=2+b.rnd()*4}
    b.x+=clamp(b.lane-b.x-seg.curve*.01,-dt*.9,dt*.9);
    b.z+=b.speed*dt;if(b.z>=this.L){b.z-=this.L;b.lap++;if(b.lap>=this.laps&&!b.finished){b.finished=true;b.finishTime=this.botT}}
  }
  simBots(t){if(t<0)return;let n=0;while(this.botT+STEP<=t&&n<600){this.botT+=STEP;for(const b of this.bots)this.stepBot(b,STEP);n++}}
  opponents(){const out=[];const now=serverNow();for(const b of this.bots)out.push({id:b.id,name:b.name,model:b.model,look:b.look,z:b.z,x:b.x,speed:b.speed,lap:b.lap,finished:b.finished,finishTime:b.finishTime,brake:b.brake,bot:true});
    for(const [id,r] of Object.entries(this.remote)){if(id===this.me.id)continue;let st=r.state;
      if(!st){const k=(this.o.grid||[]).indexOf(id);if(k<0||this.t>8)continue;const g=this.gridPos(k);st={z:g.z,x:g.x,s:0,l:0,t:1}} // ainda no grid, esperando o 1º pacote
      // o pacote só orienta: quem anda na tela é o movimento suavizado (net-smooth.js)
      r.motion??=createRemoteMotion(this.L,MAX_SPEED);pushPacket(r.motion,st);const m=advance(r.motion,now);if(!m)continue;
      out.push({id,name:r.name||'Amigo',model:r.model||'kei',look:r.look||DEFAULT_LOOK,z:m.z,x:m.x,speed:m.speed,lap:m.lap,finished:!!st.f,finishTime:Number(st.ft||0),brake:!!st.b,boost:!!st.n,remote:true,gone:r.gone})}
    return out}
  standings(){const rows=[{id:this.me.id,name:this.me.name,me:true,model:this.me.model,look:this.me.look,lap:this.p.lap,z:this.p.z,finished:this.p.finished,finishTime:this.p.finishTime},...this.opponents()];for(const r of rows)r.progress=r.lap*this.L+r.z;rows.sort((a,b)=>a.finished&&b.finished?a.finishTime-b.finishTime:a.finished?-1:b.finished?1:b.progress-a.progress);return rows}
  update(dt){
    if(this.mode==='solo'){if(!this.paused)this.t+=dt}else this.t=(serverNow()-this.o.startAt)/1000;
    this.simBots(this.t);
    const p=this.p,st=this.stats,pad=readGamepad(),inp=pad?{left:input.left||pad.left,right:input.right||pad.right,up:input.up||pad.up,down:input.down||pad.down,nitro:input.nitro||pad.nitro}:input;
    const count=Math.ceil(-this.t);if(this.t<0){if(count!==this.lastCount&&count<=3){this.lastCount=count;Sound.count(count);this.banner(String(count),700)}Sound.engine(inp.up?.35:.05,inp.up,false,false,this.me.model);return}
    if(this.lastCount!==0){this.lastCount=0;Sound.count(0);Sound.music(true);this.p.lapStart=0;this.pos=99;this.posT=0}
    const auto=p.finished,seg=this.segAt(p.z),pct=p.speed/MAX_SPEED,dx=dt*2*pct;
    let left=inp.left,right=inp.right,up=inp.up,down=inp.down,nitro=inp.nitro;
    if(auto){left=p.x>.1;right=p.x<-.1;up=p.speed<st.top*.5;down=false;nitro=false}
    // Drift: freio + direção em alta velocidade. Escorrega, perde pouca velocidade e enche o nitro.
    const drifting=!auto&&down&&(left||right)&&pct>.38&&!p.offroad;
    p.drift=lerp(p.drift||0,drifting?(left?-1:1):0,drifting?.14:.08);
    // Direção de verdade: o carro tem um ângulo (yaw) em relação à pista e anda para onde aponta.
    // Antes o A/D só empurrava o carro de lado e a câmera girava sozinha com a pista.
    const steerIn=(left?-1:0)+(right?1:0);
    {const rate=steerIn?(steerIn*p.steer<0?6:2.4):5;p.steer+=clamp(steerIn-p.steer,-rate*dt,rate*dt)}
    const vM=p.speed*M_PER_Z;                                   // m/s
    const sp=clamp(p.speed/MAX_SPEED,0,1.3),maxYaw=Math.min(1.6,vM/WHEELBASE*Math.tan(.5))*(1-.4*Math.min(1,sp))*clamp(st.grip,.8,1.25)*(drifting?1.4:1);
    const trackYaw=seg.curve*CURVE_YAW*p.speed/SEG;             // quanto a pista gira debaixo do carro
    p.yaw+=(p.steer*maxYaw-trackYaw*(1-STEER_ASSIST)/clamp(st.grip,.8,1.25))*dt;
    p.yaw-=p.yaw*Math.min(1,(steerIn?(drifting?.4:1.4):3)*dt); // volante volta ao centro
    {const cap=drifting?.55:lerp(.38,.16,Math.min(1,sp));p.yaw=clamp(p.yaw,-cap,cap)}
    p.x+=vM*Math.sin(p.yaw)*dt/HALF_ROAD_M;
    p.speed-=p.speed*Math.abs(Math.sin(p.yaw))*(drifting?.15:.35)*dt; // pneu "arrastando" ao virar muito
    stepNitro(p,nitro,dt,{capacity:st.nitroCap,speedRatio:p.speed/MAX_SPEED,drifting,throttle:up,braking:down});
    p.padT=Math.max(0,(p.padT||0)-dt);
    if(seg.pad&&Math.abs(p.x-seg.pad.x)<.34&&p.padT<.9&&!auto){if(p.padT<=0)Sound.pad();p.padT=1.3;p.speed=Math.max(p.speed,st.top*1.05)}
    const top=st.top*(p.boost?1.22:1)*(p.padT>0?1.2:1),acc=st.accel*(p.boost?1.9:1)*(p.padT>0?1.6:1);
    p.brake=down;
    if(drifting){p.speed-=MAX_SPEED*.14*dt;if(up)p.speed+=acc*.45*dt}
    else if(up)p.speed+=acc*dt;else if(down)p.speed-=MAX_SPEED*st.brake*dt;else p.speed-=MAX_SPEED/5*dt;
    if(p.speed>top)p.speed=Math.max(top,p.speed-MAX_SPEED*.5*dt);
    p.offroad=Math.abs(p.x)>1;
    if(p.offroad){if(p.speed>MAX_SPEED/4)p.speed-=MAX_SPEED/2*dt*(1.05-st.grip*.35);
      for(const s of seg.sprites){if(s.noCollide)continue;if(overlap(p.x,CAR_NW,s.offset,s.cw)){if(this.bumpCool<=0){Sound.crash();this.bumpCool=.4;p.bump=1;p.yaw*=-.3}p.speed=Math.min(p.speed,MAX_SPEED/5);p.z=Math.max(0,p.z-SEG*.5);break}}}
    this.bumpCool-=dt;p.bump=Math.max(0,p.bump-dt*3);
    for(const o of this.opponents()){if(o.gone)continue;let gap=o.z-p.z;if(gap<-this.L/2)gap+=this.L;if(gap>0&&gap<SEG*1.2&&p.speed>o.speed&&overlap(p.x,CAR_NW,o.x,CAR_NW,.85)){p.speed=o.speed*(o.speed/Math.max(1,p.speed))*.95;if(o.remote){p.x+=(p.x>=o.x?1:-1)*.05}else p.z=(o.z-SEG*.6+this.L)%this.L;if(this.bumpCool<=0){Sound.crash();this.bumpCool=.5;p.bump=.8}break}}
    p.x=clamp(p.x,-2.4,2.4);p.speed=clamp(p.speed,0,top);
    p.z+=p.speed*dt;
    if(p.z>=this.L){p.z-=this.L;p.lap++;const lt=this.t-p.lapStart;p.lastLap=lt;if(!p.bestLap||lt<p.bestLap)p.bestLap=lt;p.lapStart=this.t;
      if(p.lap>=this.laps&&!p.finished){p.finished=true;p.finishTime=this.t;Sound.music(false);Sound.fanfare(this.standings().findIndex(r=>r.me)+1);this.o.onFinish?.(this);this.banner('CHEGADA!',2600)}
      else if(!p.finished){this.banner(p.lap===this.laps-1?'ÚLTIMA VOLTA':`VOLTA ${p.lap+1}`,1600);Sound.lap(p.lap===this.laps-1)}}
    if(p.finished)this.finishWait+=dt;
    // posição: avisa ultrapassagem; carro passando ao lado faz "vuuum"
    this.posT=(this.posT||0)-dt;
    if(this.posT<=0&&!p.finished){this.posT=.35;const rows=this.standings(),pos=rows.findIndex(r=>r.me)+1;
      if(this.pos!==99&&pos<this.pos){this.overtakes=(this.overtakes||0)+(this.pos-pos);Sound.overtake();this.banner(pos+'º LUGAR',900)}else if(this.pos!==99&&pos>this.pos)Sound.lost();this.pos=pos}
    for(const o of this.opponents()){let gap=o.z-p.z;if(gap<-this.L/2)gap+=this.L;if(gap>this.L/2)gap-=this.L;const k='w'+o.id;const was=this[k];this[k]=gap;
      if(was!=null&&Math.sign(was)!==Math.sign(gap)&&Math.abs(gap)<SEG*3&&Math.abs(o.x-p.x)<1.2)Sound.whoosh(Math.min(1,Math.abs(p.speed-o.speed)/MAX_SPEED*3+.4))}
    // drift longo: bônus com som
    if(drifting){this.driftT=(this.driftT||0)+dt}else if(this.driftT){if(this.driftT>.6)this.driftSum=(this.driftSum||0)+this.driftT;if(this.driftT>1.1){Sound.driftBonus(this.driftT);this.banner(this.driftT>2.5?'SUPER DRIFT!':'DRIFT!',700);p.nitro=Math.min(1,p.nitro+Math.min(.25,this.driftT*.06))}this.driftT=0}
    const segP=seg;this.skyOffset+=.0008*segP.curve*p.speed*dt/SEG;this.nearOffset+=.0016*segP.curve*p.speed*dt/SEG;
    Sound.engine(clamp(p.speed/st.top,0,1),up,p.boost,p.offroad,this.me.model);
    Sound.tires(p.finished?0:drifting?.55+pct*.45:(down&&pct>.3&&!p.offroad)?.35*pct:Math.max(0,Math.abs(p.yaw)-.22)*3*pct);
  }
  banner(text,ms){const el=$('grBanner');if(!el)return;el.textContent=text;el.classList.remove('show');void el.offsetWidth;el.classList.add('show');clearTimeout(this.bannerT);this.bannerT=setTimeout(()=>el.classList.remove('show'),ms)}
  project(p,cx,cy,cz,w,h){p.camera.x=(p.world.x||0)-cx;p.camera.y=p.world.y-cy;p.camera.z=p.world.z-cz;p.screen.scale=CAM_DEPTH/p.camera.z;p.screen.x=Math.round(w/2+p.screen.scale*p.camera.x*w/2);p.screen.y=Math.round(h/2-p.screen.scale*p.camera.y*h/2);p.screen.w=Math.round(p.screen.scale*ROAD_W*w/2)}
  render(c,w,h){
    const p=this.p,th=this.track.theme,segs=this.segs,N=segs.length;
    const camZ=(p.z-PLAYER_Z+this.L)%this.L,base=this.segAt(camZ),basePct=(camZ%SEG)/SEG,pSeg=this.segAt(p.z),pPct=(p.z%SEG)/SEG,pY=lerp(pSeg.p1.world.y,pSeg.p2.world.y,pPct);
    c.drawImage(this.sky,0,0,w,h*.62);c.fillStyle=th.dark.grass;c.fillRect(0,h*.5,w,h*.5);
    const layer=(img,off,k)=>{const lh=h*.36,lw=lh*(img.width/img.height),y=h*.52-lh+clamp(pY*.00002*k,-.2,.25)*h;let x=-(((off%1)+1)%1)*lw;for(;x<w;x+=lw)c.drawImage(img,Math.floor(x),y,Math.ceil(lw)+1,lh)};
    layer(this.layers.far,this.skyOffset,.5);layer(this.layers.near,this.nearOffset,1);
    let maxy=h,x=0,dx=-(base.curve*basePct);
    const shake=p.bump*6*(Math.random()-.5);
    for(let n=0;n<this.drawDistance;n++){
      const seg=segs[(base.index+n)%N];seg.looped=seg.index<base.index;seg.fog=1/Math.pow(Math.E,(n/this.drawDistance)**2*FOG_DENSITY);seg.clip=maxy;
      const cz=camZ-(seg.looped?this.L:0);
      this.project(seg.p1,p.x*ROAD_W-x,pY+CAM_H,cz,w,h);this.project(seg.p2,p.x*ROAD_W-x-dx,pY+CAM_H,cz,w,h);
      x+=dx;dx+=seg.curve;
      if(seg.p1.camera.z<=CAM_DEPTH||seg.p2.screen.y>=seg.p1.screen.y||seg.p2.screen.y>=maxy)continue;
      this.drawSegment(c,w,seg,th);maxy=seg.p1.screen.y;
    }
    for(const s of segs)if(s.cars.length)s.cars.length=0;
    const opp=this.opponents();for(const o of opp){if(o.gone)continue;const s=this.segAt(o.z);s.cars.push(o)}
    for(let n=this.drawDistance-1;n>0;n--){
      const seg=segs[(base.index+n)%N];
      for(const o of seg.cars){const pct=(o.z%SEG)/SEG,sc=lerp(seg.p1.screen.scale,seg.p2.screen.scale,pct),sx=lerp(seg.p1.screen.x,seg.p2.screen.x,pct)+sc*o.x*ROAD_W*w/2,sy=lerp(seg.p1.screen.y,seg.p2.screen.y,pct);const yaw=Math.max(-2,Math.min(2,Math.round((sx-w/2)/(w*.22))));const img=carSprite(o.model,o.look,o.brake,yaw);this.drawSprite(c,w,img,CAR_W*(img.k||1),sc,sx,sy,-.5,-1,seg.clip);
        if((o.remote||o.bot)&&sc*w>.6){const dw=CAR_W*sc*w/2;if(dw>28&&sy<seg.clip){c.font=`700 ${clamp(dw*.12,10,18)}px system-ui,sans-serif`;c.textAlign='center';c.fillStyle=o.remote?'#ffd1da':'rgba(255,255,255,.7)';c.fillText(o.name,sx,sy-dw*.75)}}}
      for(const s of seg.sprites){const sc=seg.p1.screen.scale,sx=seg.p1.screen.x+sc*s.offset*ROAD_W*w/2,sy=seg.p1.screen.y;this.drawSprite(c,w,s.img,s.w,sc,sx,sy,-.5,-1,seg.clip)}
      if(seg===pSeg){const sc=CAM_DEPTH/PLAYER_Z,img=carSprite(this.me.model,this.me.look,p.brake,Math.round(p.steer*1.4)),dw=CAR_W*(img.k||1)*sc*w/2,dh=dw*img.height/img.width,bounce=(p.speed>0?(Math.random()-.5)*(p.offroad?4:1.2)*(p.speed/MAX_SPEED):0)+shake;
        const py=h/2-sc*lerp(pSeg.p1.camera.y,pSeg.p2.camera.y,pPct)*h/2-h*.025;
        c.save();c.translate(w/2,py+bounce);c.rotate(p.steer*.035);c.drawImage(img,-dw/2,-dh,dw,dh);
        if(p.boost&&img.exh){for(const [ex,ey,er] of img.exh){const fx=-dw/2+ex*dw,fy=-dh+ey*dh,fr=er*dh*2.2,len=fr*(3+Math.random()*2);const g=c.createRadialGradient(fx,fy,0,fx,fy+len*.3,len);g.addColorStop(0,'rgba(220,245,255,.95)');g.addColorStop(.35,'rgba(80,160,255,.7)');g.addColorStop(1,'rgba(40,60,255,0)');c.fillStyle=g;c.beginPath();c.ellipse(fx,fy+len*.35,fr,len*.5,0,0,7);c.fill()}}
        c.restore()}
    }
    if(p.boost){c.save();c.globalAlpha=.18;c.strokeStyle='#bfe3ff';c.lineWidth=2;for(let i=0;i<14;i++){const a=Math.random()*Math.PI*2,r1=w*.25+Math.random()*w*.1,r2=r1+w*.2;c.beginPath();c.moveTo(w/2+Math.cos(a)*r1,h*.45+Math.sin(a)*r1*.6);c.lineTo(w/2+Math.cos(a)*r2,h*.45+Math.sin(a)*r2*.6);c.stroke()}c.restore()}
    const vg=c.createRadialGradient(w/2,h*.55,h*.3,w/2,h*.55,h*.95);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.45)');c.fillStyle=vg;c.fillRect(0,0,w,h);
  }
  drawSegment(c,w,seg,th){
    const col=seg.dark?th.dark:th.light,x1=seg.p1.screen.x,y1=seg.p1.screen.y,w1=seg.p1.screen.w,x2=seg.p2.screen.x,y2=seg.p2.screen.y,w2=seg.p2.screen.w;
    c.fillStyle=col.grass;c.fillRect(0,y2,w,y1-y2+1);
    const poly=(a,b,cc,d,e,f,g,hh,fill)=>{c.fillStyle=fill;c.beginPath();c.moveTo(a,b);c.lineTo(cc,d);c.lineTo(e,f);c.lineTo(g,hh);c.closePath();c.fill()};
    const r1=w1/6,r2=w2/6;
    poly(x1-w1-r1,y1,x1-w1,y1,x2-w2,y2,x2-w2-r2,y2,col.rumble);poly(x1+w1+r1,y1,x1+w1,y1,x2+w2,y2,x2+w2+r2,y2,col.rumble);
    poly(x1-w1,y1,x1+w1,y1,x2+w2,y2,x2-w2,y2,col.road);
    if(seg.start){const cols=10;for(let i=0;i<cols;i++){if((i+seg.index)%2)continue;const a=i/cols,b=(i+1)/cols;poly(x1-w1+2*w1*a,y1,x1-w1+2*w1*b,y1,x2-w2+2*w2*b,y2,x2-w2+2*w2*a,y2,'#f4f4f4')}}
    else if(col.lane){const l1=w1/32,l2=w2/32,lw1=w1*2/LANES,lw2=w2*2/LANES;let lx1=x1-w1+lw1,lx2=x2-w2+lw2;for(let i=1;i<LANES;i++){poly(lx1-l1/2,y1,lx1+l1/2,y1,lx2+l2/2,y2,lx2-l2/2,y2,col.lane);lx1+=lw1;lx2+=lw2}}
    if(seg.pad){const a1=x1+seg.pad.x*w1,a2=x2+seg.pad.x*w2,h1=w1*.16,h2=w2*.16;poly(a1-h1,y1,a1+h1,y1,a2+h2,y2,a2-h2,y2,seg.index%2?'#29d3ff':'#7af0ff')}
    if(seg.fog<1){c.globalAlpha=1-seg.fog;c.fillStyle=th.fog;c.fillRect(0,y2,w,y1-y2+1);c.globalAlpha=1}
  }
  drawSprite(c,w,img,worldW,scale,x,y,ox,oy,clipY){
    const dw=worldW*scale*w/2,dh=dw*img.height/img.width;if(dw<1||dw>w*6)return;
    const dx=x+dw*ox,dy=y+dh*oy,clipH=clipY?Math.max(0,dy+dh-clipY):0;if(clipH>=dh)return;
    c.drawImage(img,0,0,img.width,img.height-img.height*clipH/dh,dx,dy,dw,dh-clipH);
  }
}

/* ───────────────────────── palco (canvas + HUD) ───────────────────────── */
function stageEl(){
  let el=$('grStage');if(el)return el;
  el=document.createElement('div');el.id='grStage';el.className='gr-stage';el.hidden=true;
  el.innerHTML=`<canvas id="grCanvas"></canvas>
  <div class="gr-hud">
    <div class="gr-hud-left"><div class="gr-pos"><b id="grPos">1</b><small id="grPosOf">/1</small></div><div class="gr-lap"><span>VOLTA</span><b id="grLap">1/3</b></div><div class="gr-time"><span id="grTime">0:00.00</span><small id="grBest">Melhor —</small></div></div>
    <div class="gr-hud-right"><div class="gr-speed"><b id="grSpeed">0</b><small>km/h</small></div><div class="gr-nitro"><span id="grNitroStatus">NITRO</span><i><em id="grNitro"></em></i></div></div>
    <div class="gr-progress" id="grProgress"></div>
    <div class="gr-top-actions"><button type="button" class="gr-icon-btn" id="grMuteBtn" aria-label="Som">🔊</button><button type="button" class="gr-icon-btn" id="grFsBtn" aria-label="Tela cheia">⛶</button><button type="button" class="gr-icon-btn" id="grPauseBtn" aria-label="Pausar">❚❚</button></div>
  </div>
  <div class="gr-countdown" id="grCountdown"></div>
  <div class="gr-banner" id="grBanner"></div>
  <div class="gr-touch" id="grTouch">
    <div class="gr-touch-left"><button type="button" data-k="left" aria-label="Esquerda">◀</button><button type="button" data-k="right" aria-label="Direita">▶</button></div>
    <div class="gr-touch-right"><button type="button" data-k="nitro" class="gr-t-nitro" aria-label="Nitro">N₂O</button><button type="button" data-k="down" class="gr-t-brake" aria-label="Freio">FREIO</button><button type="button" data-k="up" class="gr-t-gas" aria-label="Acelerar">ACELERAR</button></div>
  </div>
  <div class="gr-rotate" id="grRotate">↻ Gire o celular para jogar na horizontal</div>
  <div class="gr-overlay" id="grOverlay" hidden></div>`;
  document.body.appendChild(el);
  for(const b of el.querySelectorAll('[data-k]')){const k=b.dataset.k,on=e=>{e.preventDefault();input[k]=true;b.classList.add('on')},off=e=>{e.preventDefault();input[k]=false;b.classList.remove('on')};b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('pointerleave',off);b.addEventListener('contextmenu',e=>e.preventDefault())}
  $('grMuteBtn').onclick=()=>{$('grMuteBtn').textContent=Sound.toggle()?'🔇':'🔊'};$('grMuteBtn').textContent=Sound.muted?'🔇':'🔊';
  $('grFsBtn').onclick=()=>toggleFullscreen();
  $('grPauseBtn').onclick=()=>pauseMenu();
  return el;
}
function toggleFullscreen(force){const el=$('grStage');const fsEl=document.fullscreenElement||document.webkitFullscreenElement;if(fsEl&&force!==true){(document.exitFullscreen||document.webkitExitFullscreen)?.call(document)?.catch?.(()=>{});return}if(!fsEl){const req=el.requestFullscreen||el.webkitRequestFullscreen;if(req){try{const r=req.call(el,{navigationUI:'hide'});r?.then?.(()=>screen.orientation?.lock?.('landscape').catch(()=>{})).catch?.(()=>{})}catch{}}}}
function onKey(e){if(!S.race||$('grStage')?.hidden)return;if(e.code==='Escape'){pauseMenu();return}if(e.code==='KeyH'){if(e.type==='keydown'&&!e.repeat)Sound.play('horn',.6);e.preventDefault();return}const k=KEYMAP[e.code];if(!k)return;e.preventDefault();input[k]=e.type==='keydown'}
window.addEventListener('keydown',onKey);window.addEventListener('keyup',onKey);
window.addEventListener('blur',()=>{for(const k in input)input[k]=false});

let loopRaf=0;
function make3d(race){
  if(!race||race.r3d||!C3||!R3D||/[?&]gr2d/.test(location.search))return;
  try{
    let gl=$('grGl');if(!gl){gl=document.createElement('canvas');gl.id='grGl';gl.className='gr-gl';$('grCanvas').before(gl)}
    race.r3d=R3D.createRace3D({race,C3,SPR,SEG,ROAD_W,MAX_SPEED,RUMBLE,touch:isTouch(),canvas:gl,layers:race.layers});
    $('grStage').classList.add('gr-3d');
  }catch(e){console.warn('[racing] 3D indisponível na corrida',e);race.r3d=null;$('grGl')?.remove();$('grStage')?.classList.remove('gr-3d')}
}
// Camada 2D por cima do 3D: linhas de velocidade, vinheta e aviso de drift.
function overlay3d(c,w,h,info,race){
  c.clearRect(0,0,w,h);
  if(info.boost||info.pct>.85){const k=info.boost?1:Math.min(1,(info.pct-.85)/.3);c.save();c.globalAlpha=.22*k;c.strokeStyle='#e4f3ff';c.lineWidth=Math.max(1.5,w/700);for(let i=0;i<(info.boost?26:12);i++){const a=Math.random()*Math.PI*2,m=Math.min(w,h),r1=m*(.32+Math.random()*.15),r2=r1+m*(.25+Math.random()*.3);c.beginPath();c.moveTo(w/2+Math.cos(a)*r1*1.4,h*.46+Math.sin(a)*r1);c.lineTo(w/2+Math.cos(a)*r2*1.4,h*.46+Math.sin(a)*r2);c.stroke()}c.restore()}
  const vg=c.createRadialGradient(w/2,h*.5,Math.min(w,h)*.35,w/2,h*.5,Math.max(w,h)*.75);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,info.boost?'rgba(10,30,80,.45)':'rgba(0,0,0,.38)');c.fillStyle=vg;c.fillRect(0,0,w,h);
  if(info.drift>.05){const m=Math.min(w,h);c.save();c.globalAlpha=info.drift;c.font=`900 ${Math.round(m*.06)}px system-ui,sans-serif`;c.textAlign='center';c.fillStyle='#efc982';c.shadowColor='#ff6b82';c.shadowBlur=18;c.fillText('DRIFT',w/2,h*.22);c.font=`800 ${Math.round(m*.03)}px system-ui,sans-serif`;c.fillStyle='#bfe3ff';c.shadowBlur=8;c.fillText('+ NITRO',w/2,h*.22+m*.05);c.restore()}
}
function startLoop(){
  const cv=$('grCanvas'),c=cv.getContext('2d');let last=performance.now(),acc=0;
  make3d(S.race);
  const resize=()=>{S.race?.r3d?.resize();const dpr=Math.min(window.devicePixelRatio||1,isTouch()?1.5:2),r=cv.getBoundingClientRect();cv.width=Math.max(320,Math.round(r.width*dpr));cv.height=Math.max(200,Math.round(r.height*dpr));c.imageSmoothingEnabled=true;$('grRotate')?.classList.toggle('show',isTouch()&&r.height>r.width)};
  resize();window.addEventListener('resize',resize);S.stageResize=resize;
  const frame=now=>{const race=S.race;if(!race){loopRaf=0;return}let dt=Math.min(.1,(now-last)/1000);last=now;acc+=dt;let n=0;while(acc>=STEP&&n<8){race.update(STEP);acc-=STEP;n++}if(n>=8)acc=0;
    if(race.r3d){let info=null;try{info=race.r3d.render(dt)}catch(e){console.warn('[racing] 3D falhou, voltando ao 2D',e);try{race.r3d.dispose()}catch{}race.r3d=null;$('grGl')?.remove();$('grStage')?.classList.remove('gr-3d')}if(info)overlay3d(c,cv.width,cv.height,info,race);else race.render(c,cv.width,cv.height)}
    else race.render(c,cv.width,cv.height);
    race.hudT-=dt;if(race.hudT<=0){race.hudT=.08;updateHud(race)}
    if(race.mode==='online'){race.sendT-=dt;if(race.sendT<=0){race.sendT=.1;sendState(race)}}
    if(race.p.finished&&!race.results){const humans=race.opponents().filter(o=>o.remote&&!o.gone);if(race.finishWait>(humans.every(o=>o.finished)?2.2:22))showResults(race)}
    loopRaf=requestAnimationFrame(frame)};
  cancelAnimationFrame(loopRaf);loopRaf=requestAnimationFrame(frame);
}
function updateHud(race){
  const p=race.p,rows=race.standings(),pos=rows.findIndex(r=>r.me)+1;
  $('grPos').textContent=pos;$('grPosOf').textContent='/'+rows.length;$('grLap').textContent=`${Math.min(race.laps,p.lap+1)}/${race.laps}`;
  $('grTime').textContent=race.t<0?'0:00.00':fmtTime(p.finished?p.finishTime:race.t);$('grBest').textContent='Melhor '+(p.bestLap?fmtTime(p.bestLap):'—');
  $('grSpeed').textContent=Math.round(p.speed/MAX_SPEED*320);$('grNitro').style.width=Math.round(p.nitro*100)+'%';$('grNitro').parentElement.classList.toggle('on',p.boost);
  $('grNitroStatus').textContent=p.nitroCooldown>0?'RECUPERANDO':p.nitroNeedsRelease?'SOLTE N₂O':p.nitro<.25?'RECARREGANDO':'NITRO';
  const cd=$('grCountdown');if(race.t<0){const n=Math.ceil(-race.t);cd.textContent=n>3?'PREPARAR':String(n);cd.className='gr-countdown show'+(n<=3?' num':'')}else if(race.t<1){cd.textContent='VAI!';cd.className='gr-countdown show go'}else cd.className='gr-countdown';
  const total=race.laps*race.L,bar=$('grProgress');bar.innerHTML=rows.map(r=>`<i class="${r.me?'me':''}" style="left:${clamp((r.finished?1:(r.progress/total)),0,1)*100}%;background:${esc((r.look||{}).paint||'#fff')}" title="${esc(r.name)}"></i>`).join('');
}
function pauseMenu(){
  const race=S.race;if(!race||race.results)return;const ov=$('grOverlay');
  if(race.mode==='solo')race.paused=true;
  ov.hidden=false;ov.innerHTML=`<div class="gr-card"><h3>${race.mode==='solo'?'Pausado':'Menu'}</h3>${race.mode==='online'?'<p class="muted">A corrida online continua rodando.</p>':''}<div class="gr-card-actions"><button class="btn primary" id="grResume">Continuar</button>${race.mode==='solo'?'<button class="btn" id="grRestart">Reiniciar</button>':''}<button class="btn danger-ghost" id="grQuit">Sair da corrida</button></div><p class="muted gr-keys">PC: W/A/S/D ou setas • Shift ou Espaço = nitro • Esc = menu</p></div>`;
  $('grResume').onclick=()=>{ov.hidden=true;race.paused=false};
  if($('grRestart'))$('grRestart').onclick=()=>{ov.hidden=true;const o=race.o;closeRace(false);startRace({...o,seed:'solo'+Date.now()})};
  $('grQuit').onclick=()=>{ov.hidden=true;closeRace(true)};
}
function showResults(race){
  if(race.results)return;const rows=race.standings();race.results=rows;const pos=rows.findIndex(r=>r.me)+1;
  const key=race.o.raceId||('solo_'+race.o.seed);let reward=0;const extras=[];
  if(!S.garage.claimed[key]&&race.p.finished){const factor=(race.mode==='online'?1:.75)*(race.laps/3)*clamp(rows.length/4,.5,1.5);reward=Math.max(100,Math.round((REWARDS[pos-1]||300)*factor/10)*10);extras.push([`${pos}º lugar`,reward]);
    const add=(label,v)=>{v=Math.round(v/10)*10;if(v>0){extras.push([label,v]);reward+=v}},rec=S.garage.best[race.track.id],day=new Date().toLocaleDateString('sv');
    add('Drift',Math.min(700,(race.driftSum||0)*45));add('Ultrapassagens',Math.min(800,(race.overtakes||0)*100));
    if(race.p.bestLap&&rec&&race.p.bestLap<rec)add('Recorde pessoal',600);
    if(S.garage.daily!==day){S.garage.daily=day;add('Primeira do dia',DAILY_BONUS)}
    S.garage.credits=Math.min(ADMIN_CREDIT_CAP,S.garage.credits+reward);S.garage.claimed[key]=Date.now();S.garage.stats.races++;if(pos===1){S.garage.stats.wins++;if(rows.length>=2)reportWin('corrida',{detail:`1º lugar em ${race.track.name||race.track.id}${race.mode==='online'?' (online)':''}`,matchKey:race.mode==='online'?String(key):''})}if(pos<=3)S.garage.stats.podiums++;const bk=race.track.id;if(race.p.bestLap&&(!S.garage.best[bk]||race.p.bestLap<S.garage.best[bk]))S.garage.best[bk]=Math.round(race.p.bestLap*1000)/1000;saveGarage()}
  const ov=$('grOverlay');ov.hidden=false;
  ov.innerHTML=`<div class="gr-card gr-results"><span class="tag">${esc(race.track.def.name)}</span><h3>${pos===1?'🏆 Vitória!':pos<=3?`${pos}º lugar — pódio!`:`${pos}º lugar`}</h3>
   <ol class="gr-standings">${rows.map((r,i)=>`<li class="${r.me?'me':''}"><b>${i+1}</b><span class="gr-dot" style="background:${esc(r.look?.paint||'#fff')}"></span><span>${esc(r.name)}${r.bot?' <small>bot</small>':''}</span><em>${r.finished?fmtTime(r.finishTime):'—'}</em></li>`).join('')}</ol>
   <div class="gr-reward">${reward?`+ ${money(reward)} créditos`:'Corrida já recompensada'}<small>${extras.length>1?extras.map(([l,v])=>`${l} +${money(v)}`).join(' · ')+' · ':''}Melhor volta ${race.p.bestLap?fmtTime(race.p.bestLap):'—'}</small></div>
   <div class="gr-card-actions">${race.mode==='solo'?'<button class="btn primary" id="grAgain">Correr de novo</button>':(S.room?.host===S.uid?'<button class="btn primary" id="grLobby">Voltar ao lobby</button>':'<button class="btn primary" id="grLobby">Voltar à sala</button>')}<button class="btn" id="grGarageBtn">Garagem</button><button class="btn danger-ghost" id="grExit">Sair</button></div></div>`;
  if($('grAgain'))$('grAgain').onclick=()=>{const o=race.o;closeRace(false);startRace({...o,seed:'solo'+Date.now()})};
  if($('grLobby'))$('grLobby').onclick=async()=>{closeRace(false);if(S.room?.host===S.uid)await update(ref(fb().db,`raceRooms/${S.roomCode}`),{status:'lobby',state:null,results:null}).catch(e=>toast(e.message));else if(S.roomCode)await update(ref(fb().db,`raceRooms/${S.roomCode}/players/${S.uid}`),{ready:false}).catch(()=>{});S.view='lobby';renderHub()};
  $('grGarageBtn').onclick=()=>{closeRace(true);S.view='garage';renderHub()};
  $('grExit').onclick=()=>closeRace(true);
}
const preloadTrack=id=>R3D?.preloadTrack?.((TRACKS[id]||TRACKS.neon).theme);
function startRace(o){
  Sound.init();Sound.ctx?.resume?.();setTimeout(()=>Sound.play('ignition',.8),350);
  const stage=stageEl();stage.hidden=false;document.body.classList.add('gr-playing');$('grOverlay').hidden=true;
  for(const k in input)input[k]=false;
  S.race=new Race(o);
  if(C3?.loadCar)for(const m of new Set([o.me.model,...S.race.bots.map(b=>b.model),...Object.values(S.room?.players||{}).map(p=>p.model)]))C3.loadCar(m);
  $('grTouch').hidden=!isTouch();
  if(o.mode==='online')$('grPauseBtn').textContent='☰';else $('grPauseBtn').textContent='❚❚';
  toggleFullscreen(true);
  startLoop();
}
function closeRace(toHub){
  const race=S.race;S.race=null;try{Sound.music(false)}catch{}
  // corrida online que o jogador fechou não pode reabrir sozinha quando a sala mudar
  if(race?.mode==='online'&&race.o?.raceId)S.closedRaceId=race.o.raceId;Sound.silence();cancelAnimationFrame(loopRaf);loopRaf=0;
  if(race?.r3d){try{race.r3d.dispose()}catch{}race.r3d=null}$('grGl')?.remove();$('grStage')?.classList.remove('gr-3d');
  if(S.stageResize)window.removeEventListener('resize',S.stageResize);
  const stage=$('grStage');if(stage)stage.hidden=true;document.body.classList.remove('gr-playing');
  const fsEl=document.fullscreenElement||document.webkitFullscreenElement;if(fsEl)(document.exitFullscreen||document.webkitExitFullscreen)?.call(document)?.catch?.(()=>{});
  if(race?.mode==='online'&&S.uid&&S.roomCode)remove(ref(fb().db,`raceRooms/${S.roomCode}/state/${S.uid}`)).catch(()=>{});
  if(toHub){if(race?.mode==='online'&&S.roomCode)S.view='lobby';renderHub()}
}

/* ───────────────────────── online ───────────────────────── */
function myPlayerEntry(ready){const g=S.garage;return{name:S.name.slice(0,40),model:g.selected,look:{...look()},ready:!!ready,joinedAt:Date.now()}}
function randCode(){const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='';const b=crypto.getRandomValues(new Uint8Array(5));for(const x of b)s+=a[x%a.length];return s}
function requireLogin(){if(!S.uid){toast('Entre na sua conta para jogar online.');return false}return true}
async function createRoom(){
  if(!requireLogin())return;const db=fb().db;
  for(let i=0;i<4;i++){const code=randCode(),r=ref(db,`raceRooms/${code}`);const ex=await get(r);if(ex.exists())continue;
    await set(r,{code,host:S.uid,hostName:S.name.slice(0,40),track:S.solo.track,laps:S.solo.laps,bots:2,diff:'normal',status:'lobby',createdAt:Date.now(),players:{[S.uid]:myPlayerEntry(true)}});
    onDisconnect(r).remove();listenRoom(code);return}
  toast('Não consegui criar a sala. Tente de novo.');
}
async function joinRoom(code){
  if(!requireLogin())return;code=String(code||'').trim().toUpperCase();if(!/^[A-Z0-9]{5}$/.test(code))return toast('Código inválido. Ele tem 5 letras/números.');
  const db=fb().db,sn=await get(ref(db,`raceRooms/${code}`)).catch(e=>{toast(e.message);return null});if(!sn)return;
  if(!sn.exists())return toast('Sala não encontrada.');const room=sn.val();if(room.kind==='board')return toast('Esse código é de uma sala de jogo de tabuleiro (Minigames).');if(room.kind)return toast('Esse código é de uma sala de outro jogo.');
  if(room.players?.[S.uid]){listenRoom(code);return}
  if(room.status!=='lobby')return toast('Essa corrida já começou. Espere terminar.');
  if(Object.keys(room.players||{}).length>=6)return toast('Sala cheia (6 pilotos).');
  const pr=ref(db,`raceRooms/${code}/players/${S.uid}`);await set(pr,myPlayerEntry(false));onDisconnect(pr).remove();onDisconnect(ref(db,`raceRooms/${code}/state/${S.uid}`)).remove();
  remove(ref(db,`raceInvites/${S.uid}/${code}`)).catch(()=>{});
  listenRoom(code);
}
function listenRoom(code){
  S.roomUnsub?.();S.roomCode=code;S.view='lobby';
  S.roomUnsub=onValue(ref(fb().db,`raceRooms/${code}`),sn=>{
    const room=sn.val();
    if(!room||!room.players?.[S.uid]){const wasIn=!!S.room;S.room=null;S.roomCode='';S.roomUnsub?.();S.roomUnsub=null;if(S.race?.mode==='online'){closeRace(false)}if(wasIn)toast(room?'Você saiu da sala.':'A sala foi encerrada.');S.view='home';renderHub();return}
    S.room=room;
    if(room.status==='countdown'&&room.raceId&&room.raceId!==S.closedRaceId&&(!S.race||S.race.o.raceId!==room.raceId)){
      const grid=Array.isArray(room.grid)?room.grid:Object.keys(room.players);
      if(grid.includes(S.uid)){closeRace(false);startRace({mode:'online',track:room.track,laps:room.laps,bots:room.bots||0,diff:room.diff||'normal',seed:room.raceId,raceId:room.raceId,startAt:room.startAt,grid,me:{id:S.uid,name:S.name,model:S.garage.selected,look:{...look()},upgrades:S.garage.upgrades[S.garage.selected]}});}
    }
    if(room.status==='lobby'&&S.race?.mode==='online'&&!S.race.results){closeRace(false);toast('O anfitrião voltou para o lobby.')}
    if(S.race?.mode==='online'){const players=room.players||{},state=room.state||{};for(const id of Object.keys(S.race.remote))if(!players[id])S.race.remote[id].gone=true;for(const [id,pl] of Object.entries(players)){if(id===S.uid)continue;S.race.remote[id]={...(S.race.remote[id]||{}),name:pl.name,model:pl.model,look:pl.look,state:state[id]||S.race.remote[id]?.state||null,gone:false}}}
    if(!S.race)renderHub();
  },err=>{toast('Sala indisponível: '+err.message);S.view='home';renderHub()});
}
async function leaveRoom(){
  const code=S.roomCode,room=S.room,db=fb().db;S.roomUnsub?.();S.roomUnsub=null;S.room=null;S.roomCode='';S.view='home';
  if(code){if(room?.host===S.uid){await remove(ref(db,`raceRooms/${code}`)).catch(()=>{});onDisconnect(ref(db,`raceRooms/${code}`)).cancel().catch(()=>{})}else{await remove(ref(db,`raceRooms/${code}/players/${S.uid}`)).catch(()=>{});await remove(ref(db,`raceRooms/${code}/state/${S.uid}`)).catch(()=>{})}}
  renderHub();
}
async function hostStart(){
  const room=S.room;if(!room||room.host!==S.uid)return;const players=Object.entries(room.players||{});
  const notReady=players.filter(([id,p])=>id!==S.uid&&!p.ready);if(notReady.length)return toast(`Esperando: ${notReady.map(([,p])=>p.name).join(', ')}`);
  const grid=players.sort((a,b)=>(a[1].joinedAt||0)-(b[1].joinedAt||0)).map(([id])=>id);
  await update(ref(fb().db,`raceRooms/${S.roomCode}`),{status:'countdown',startAt:serverNow()+5500,raceId:'r'+Date.now().toString(36)+randCode(),grid,state:null,results:null}).catch(e=>toast(e.message));
}
function sendState(race){if(!S.uid||!S.roomCode)return;const p=race.p;set(ref(fb().db,`raceRooms/${S.roomCode}/state/${S.uid}`),{z:Math.round(p.z),x:Math.round(p.x*1000)/1000,s:Math.round(p.speed),l:p.lap,f:p.finished?1:0,ft:Math.round(p.finishTime*1000)/1000,b:p.brake?1:0,n:p.boost?1:0,t:serverNow()}).catch(()=>{})}
async function sendInvite(friendUid){if(!S.roomCode||!friendUid)return;try{await set(ref(fb().db,`raceInvites/${friendUid}/${S.roomCode}`),{code:S.roomCode,game:'racing',fromUid:S.uid,fromName:S.name.slice(0,40),createdAt:Date.now()});toast('Convite enviado! Seu amigo recebe um aviso no site.')}catch(e){toast('Não foi possível convidar: '+e.message);throw e}}
const grFriends=()=>(window.gremoryGameFriends?.()||Object.keys(S.friends||{}).map(uid=>({uid,name:S.friendNames[uid]||'Amigo'}))).filter(f=>!S.room?.players?.[f.uid]);
let grLobbyFi=null,grLobbyFiCode='';
async function inviteFromHub(uid){if(!S.roomCode){await createRoom();if(!S.roomCode)throw new Error('Não consegui criar a sala.')}await sendInvite(uid)}

/* ───────────────────────── interface (hub) ───────────────────────── */
function trackCard(id,sel){const t=TRACKS[id],th=THEMES[t.theme];return`<button type="button" class="gr-track ${sel?'sel':''}" data-track="${id}" style="--a:${th.sky[1]};--b:${th.sky[2]};--c:${th.light.rumble}"><strong>${esc(t.name)}</strong><small>${esc(t.desc)}</small></button>`}
function renderHub(){
  const root=$('grHub');if(!root)return;if(!S.garage){root.innerHTML='<div class="panel gr-loading">Carregando garagem…</div>';return}
  cancelAnimationFrame(S.previewRaf);
  const g=S.garage,tabs=`<nav class="gr-tabs"><button type="button" data-view="home" class="${S.view!=='garage'?'on':''}">🏁 Correr</button><button type="button" data-view="garage" class="${S.view==='garage'?'on':''}">🔧 Garagem</button></nav>`;
  let body='';
  if(S.view==='garage')body=garageHtml();
  else if(S.view==='lobby'&&S.room)body=lobbyHtml();
  else body=homeHtml();
  root.innerHTML=`<div class="panel gr-panel"><header class="gr-head"><div class="gr-brand"><span class="gr-logo">GR</span><div><strong>Gremory Racing</strong><small>Corridas online com seus amigos</small></div></div><div class="gr-credits" title="Créditos de corrida"><span>CR</span><b>${money(g.credits)}</b></div>${tabs}</header><div class="gr-body">${body}</div></div>`;
  bindHub(root);
}
function homeHtml(){
  const g=S.garage,m=MODELS[g.selected],inv=Object.values(S.invites||{}).sort((a,b)=>b.createdAt-a.createdAt);
  return`<div class="gr-home">
   <section class="gr-showcase">${C3?'<div id="grPreview3d" class="gr-preview3d"></div>':'<canvas id="grPreview" width="720" height="330"></canvas>'}<div class="gr-showcase-info"><span class="tag">${esc(m.tag)}</span><h3>${esc(m.name)}</h3><div class="gr-mini-stats"><span>🏁 ${g.stats.races} corridas</span><span>🏆 ${g.stats.wins} vitórias</span><span>🥉 ${g.stats.podiums} pódios</span></div><button class="btn" type="button" data-view="garage">Personalizar carro</button></div></section>
   <section class="gr-modes">
    <article class="gr-mode"><div class="gr-mode-head"><span class="tag">SOLO</span><h3>Corrida rápida</h3><small class="muted">Contra pilotos bots. Ganha 60% dos créditos.</small></div>
      <div class="gr-tracks">${Object.keys(TRACKS).map(id=>trackCard(id,S.solo.track===id)).join('')}</div>
      <div class="gr-row"><label>Voltas<select id="grSoloLaps">${[1,2,3,5].map(n=>`<option value="${n}" ${S.solo.laps===n?'selected':''}>${n}</option>`).join('')}</select></label><label>Dificuldade<select id="grSoloDiff">${Object.entries(DIFFICULTY).map(([k,v])=>`<option value="${k}" ${S.solo.diff===k?'selected':''}>${v.label}</option>`).join('')}</select></label></div>
      <button class="btn primary full gr-go" type="button" id="grSoloStart">▶ Correr agora</button></article>
    <article class="gr-mode"><div class="gr-mode-head"><span class="tag">ONLINE</span><h3>Correr com amigos</h3><small class="muted">Crie uma sala, convide até 5 amigos e larguem juntos.</small></div>
      ${S.uid?`<p class="muted gr-fi-hint">Escolha um amigo e clique em <b>Convidar</b>: a sala é criada e ele recebe um aviso no site.</p><div id="grFriendsHome"></div>
      <details class="gr-more"><summary>Criar sala vazia ou entrar com código</summary><button class="btn full" type="button" id="grCreateRoom">+ Criar sala</button>
      <form class="gr-join" id="grJoinForm"><input id="grJoinCode" maxlength="5" autocomplete="off" placeholder="CÓDIGO" aria-label="Código da sala"><button class="btn" type="submit">Entrar</button></form></details>
      <div class="gr-invites">${inv.length?inv.map(i=>`<div class="gr-invite"><span>🏎️ <b>${esc(i.fromName)}</b> te chamou para correr</span><div><button class="btn primary" type="button" data-join="${esc(i.code)}">Entrar</button><button class="btn" type="button" data-decline="${esc(i.code)}">Recusar</button></div></div>`).join(''):'<p class="muted">Nenhum convite agora.</p>'}</div>`:'<p class="muted gr-login-hint">Entre na sua conta para criar ou entrar em salas. A corrida solo funciona sem login.</p>'}
    </article>
   </section>
   <p class="muted gr-controls-hint">${isTouch()?'No celular: botões na tela. Gire para a horizontal.':'PC: W/A/S/D ou setas para pilotar • Shift ou Espaço = nitro • Esc = menu • controle de videogame também funciona'}</p>
  </div>`;
}
function lobbyHtml(){
  const room=S.room,isHost=room.host===S.uid,players=Object.entries(room.players||{}).sort((a,b)=>(a[1].joinedAt||0)-(b[1].joinedAt||0)),me=room.players[S.uid];
  return`<div class="gr-lobby">
   <section class="gr-lobby-head"><div><span class="tag">SALA ONLINE</span><h3>Sala de ${esc(room.hostName)}</h3><small class="muted">${room.status==='lobby'?'Aguardando pilotos':'Corrida em andamento'}</small></div><button class="gr-code" type="button" id="grCopyCode" title="Copiar código"><small>CÓDIGO</small><b>${esc(S.roomCode)}</b></button></section>
   <div class="gr-lobby-grid">
    <section class="gr-lobby-settings"><h4>Pista</h4><div class="gr-tracks">${Object.keys(TRACKS).map(id=>trackCard(id,room.track===id)).join('')}</div>
     <div class="gr-row"><label>Voltas<select id="grRoomLaps" ${isHost?'':'disabled'}>${[1,2,3,5].map(n=>`<option value="${n}" ${room.laps===n?'selected':''}>${n}</option>`).join('')}</select></label><label>Bots<select id="grRoomBots" ${isHost?'':'disabled'}>${[0,1,2,3,4].map(n=>`<option value="${n}" ${Number(room.bots||0)===n?'selected':''}>${n}</option>`).join('')}</select></label><label>Nível dos bots<select id="grRoomDiff" ${isHost?'':'disabled'}>${Object.entries(DIFFICULTY).map(([k,v])=>`<option value="${k}" ${(room.diff||'normal')===k?'selected':''}>${v.label}</option>`).join('')}</select></label></div>
     <h4>Convidar amigo</h4><div id="grFriendsLobby"></div>
    </section>
    <section class="gr-lobby-players"><h4>Pilotos (${players.length}/6)</h4><ul class="gr-players">${players.map(([id,p])=>`<li><canvas data-car="${esc(id)}" width="180" height="115"></canvas><div><b>${esc(p.name)}${id===room.host?' 👑':''}</b><small>${esc(MODELS[p.model]?.name||'Carro')}</small></div><span class="gr-ready ${id===room.host||p.ready?'ok':''}">${id===room.host?'Anfitrião':p.ready?'Pronto':'Esperando'}</span></li>`).join('')}</ul></section>
   </div>
   <div class="gr-lobby-actions">${isHost?`<button class="btn primary gr-go" type="button" id="grHostStart">▶ Iniciar corrida</button>`:`<button class="btn ${me?.ready?'':'primary'} gr-go" type="button" id="grReadyBtn">${me?.ready?'✓ Pronto (cancelar)':'Estou pronto'}</button>`}<button class="btn" type="button" id="grSyncCar">Atualizar meu carro</button><button class="btn danger-ghost" type="button" id="grLeaveRoom">${isHost?'Encerrar sala':'Sair da sala'}</button></div>
  </div>`;
}
function garageHtml(){
  const g=S.garage,id=S.garageModel||g.selected,m=MODELS[id],owned=!!g.owned[id],up=g.upgrades[id]||freshUpgrades(),st=carStats(id,up),L=g.cars[id]||{...DEFAULT_LOOK,paint:m.paint||DEFAULT_LOOK.paint};
  const bar=(label,v)=>`<div class="gr-stat"><span>${label}</span><i><em style="width:${Math.round(clamp(v,0,1)*100)}%"></em></i></div>`;
  const tabs=[['paint','Pintura'],...Object.entries(PARTS).map(([k,v])=>[k,v.label]),['perf','Desempenho']];
  let pane='';
  if(!owned)pane=`<div class="gr-locked"><p>Compre este carro para personalizar.</p><button class="btn primary" type="button" id="grBuyCar" ${g.credits<m.price?'disabled':''}>Comprar por ${money(m.price)} CR</button></div>`;
  else if(S.garageTab==='paint')pane=`<div class="gr-swatches">${PAINTS.map(c=>`<button type="button" class="gr-swatch ${L.paint===c?'sel':''}" data-paint="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}<label class="gr-swatch gr-custom" title="Cor personalizada"><input type="color" id="grPaintCustom" value="${esc(L.paint)}">＋</label></div>
     <div class="gr-color-rows"><label>Cor das rodas<input type="color" id="grRimColor" value="${esc(L.rim)}"></label>${L.neon!=='none'?`<label>Cor do neon<input type="color" id="grNeonColor" value="${esc(L.neonColor)}"></label>`:''}${L.stripes!=='none'?`<label>Cor das faixas<input type="color" id="grStripeColor" value="${esc(L.stripeColor)}"></label>`:''}</div><p class="muted">Pintura e cores são grátis.</p>`;
  else if(S.garageTab==='perf')pane=`<div class="gr-upgrades">${Object.entries(UPGRADES).map(([k,u])=>{const lv=up[k]||0,price=u.prices[lv];return`<div class="gr-upgrade"><div><b>${u.name}</b><small>${u.desc}</small><span class="gr-levels">${UPGRADES[k].prices.map((_,i)=>`<i class="${i<lv?'on':''}"></i>`).join('')}</span></div>${lv>=MAX_LEVEL?'<span class="pill">Máximo</span>':`<button class="btn" type="button" data-up="${k}" ${g.credits<price?'disabled':''}>Nível ${lv+1} • ${money(price)} CR</button>`}</div>`}).join('')}</div>`;
  else{const cat=PARTS[S.garageTab];pane=`<div class="gr-parts">${cat.options.map(([pid,name,price])=>{const own=partOwned(S.garageTab,pid),sel=L[S.garageTab]===pid;return`<button type="button" class="gr-part ${sel?'sel':''}" data-part="${S.garageTab}" data-pid="${pid}"><b>${esc(name)}</b><small>${sel?'Equipado':own?'Comprado':price?money(price)+' CR':'Grátis'}</small></button>`}).join('')}</div><p class="muted">Peças compradas ficam liberadas para todos os seus carros.</p>`}
  return`<div class="gr-garage">
   <section class="gr-garage-stage"><div class="gr-car-nav"><button type="button" class="gr-arrow" id="grPrevCar" aria-label="Carro anterior">‹</button><div><span class="tag">${esc(m.tag)}</span><h3>${esc(m.name)}</h3><small class="muted">${owned?(g.selected===id?'Selecionado para correr':'Na sua garagem'):money(m.price)+' CR'}</small></div><button type="button" class="gr-arrow" id="grNextCar" aria-label="Próximo carro">›</button></div>
    ${C3?'<div id="grPreview3d" class="gr-preview3d"><span class="gr-drag-hint">⟲ arraste para girar</span></div>':'<canvas id="grPreview" width="760" height="350"></canvas>'}
    <div class="gr-stats">${bar('Velocidade',st.top/MAX_SPEED/1.24)}${bar('Aceleração',st.accel/(MAX_SPEED/5)/1.6)}${bar('Aderência',st.grip/1.45)}${bar('Nitro',st.nitroCap/2.9)}${bar('Freio',st.brake/1.6)}</div>
    <div class="gr-sound-row"><button class="btn" type="button" id="grRevDemo">🔊 Ouvir motor</button><button class="btn" type="button" id="grHornDemo">📯 Buzina</button><small class="muted">${esc(ENGINE_PROFILES[id]?.label||'')}</small></div>${m.by?`<small class="muted gr-model-by">Modelo 3D: <a href="${m.url}" target="_blank" rel="noopener">${esc(m.by)}</a> · CC BY 4.0</small>`:''}
    ${owned&&g.selected!==id?'<button class="btn primary" type="button" id="grSelectCar">Usar este carro</button>':''}
    ${isRaceAdmin()?`<div class="gr-admin-row"><span class="tag">ADM</span><button class="btn" type="button" data-admcr="1000000">+1 milhão CR</button><button class="btn" type="button" data-admcr="max">Saldo máximo</button><button class="btn" type="button" id="grAdmUnlock">Liberar todos os carros</button></div>`:''}
   </section>
   <section class="gr-garage-shop"><nav class="gr-subtabs">${tabs.map(([k,l])=>`<button type="button" data-gtab="${k}" class="${S.garageTab===k?'on':''}">${l}</button>`).join('')}</nav>${pane}</section>
  </div>`;
}
function animatePreview(modelId,lk){const box=$('grPreview3d');if(box&&C3){try{const hint=box.querySelector('.gr-drag-hint');C3.showGarage(box,modelId,lk);if(hint)box.append(hint);return}catch(e){console.warn('[racing] garagem 3D',e)}}const cv=$('grPreview');if(!cv)return;const t0=performance.now();const tick=now=>{if(!document.body.contains(cv))return;drawCarSide(cv,modelId,lk,(now-t0)/1000);S.previewRaf=requestAnimationFrame(tick)};S.previewRaf=requestAnimationFrame(tick)}
function bindHub(root){
  root.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{S.view=b.dataset.view==='home'&&S.room?'lobby':b.dataset.view;if(S.view==='garage')S.garageModel=S.garage.selected;renderHub()});
  const g=S.garage;
  if(S.view==='garage'){
    const id=S.garageModel||g.selected,ids=Object.keys(MODELS),L=g.cars[id]||{...DEFAULT_LOOK,paint:MODELS[id].paint||DEFAULT_LOOK.paint};animatePreview(id,L);
    $('grPrevCar').onclick=()=>{S.garageModel=ids[(ids.indexOf(id)-1+ids.length)%ids.length];renderHub()};
    $('grNextCar').onclick=()=>{S.garageModel=ids[(ids.indexOf(id)+1)%ids.length];renderHub()};
    root.querySelectorAll('[data-gtab]').forEach(b=>b.onclick=()=>{S.garageTab=b.dataset.gtab;renderHub()});
    if($('grBuyCar'))$('grBuyCar').onclick=()=>{const m=MODELS[id];if(!confirm(`Comprar ${m.name} por ${money(m.price)} créditos?`))return;if(!spend(m.price))return;g.owned[id]=true;g.cars[id]={...DEFAULT_LOOK,paint:m.paint||PAINTS[ids.indexOf(id)%PAINTS.length]};g.upgrades[id]=freshUpgrades();g.selected=id;saveGarage();toast(`${m.name} é seu!`);renderHub()};
    if($('grSelectCar'))$('grSelectCar').onclick=()=>{g.selected=id;saveGarage();Sound.init();Sound.play('door',.7);renderHub()};
    if($('grRevDemo'))$('grRevDemo').onclick=()=>{Sound.init();Sound.ctx?.resume?.();Sound.demo(id)};
    if($('grHornDemo'))$('grHornDemo').onclick=()=>{Sound.init();Sound.ctx?.resume?.();setTimeout(()=>Sound.play('horn',.7),Sound.bufs.horn?0:400)};
    root.querySelectorAll('[data-admcr]').forEach(b=>b.onclick=()=>{if(!isRaceAdmin())return;const v=b.dataset.admcr;g.credits=v==='max'?ADMIN_CREDIT_CAP:Math.min(ADMIN_CREDIT_CAP,g.credits+Number(v));saveGarage();toast(`Saldo: ${money(g.credits)} CR`);renderHub()});
    if($('grAdmUnlock'))$('grAdmUnlock').onclick=()=>{if(!isRaceAdmin())return;for(const k of ids){if(!g.owned[k]){g.owned[k]=true;g.cars[k]={...DEFAULT_LOOK,paint:MODELS[k].paint||PAINTS[ids.indexOf(k)%PAINTS.length]};g.upgrades[k]=freshUpgrades()}}saveGarage();toast('Todos os carros liberados.');renderHub()};
    const setLook=(k,v)=>{g.cars[id]={...L,[k]:v};saveGarage();renderHub()};
    root.querySelectorAll('[data-paint]').forEach(b=>b.onclick=()=>setLook('paint',b.dataset.paint));
    const live=(elId,k)=>{const el=$(elId);if(!el)return;el.oninput=()=>{g.cars[id]={...g.cars[id],[k]:el.value};cancelAnimationFrame(S.previewRaf);animatePreview(id,g.cars[id])};el.onchange=()=>{saveGarage();renderHub()}};
    live('grPaintCustom','paint');live('grRimColor','rim');live('grNeonColor','neonColor');live('grStripeColor','stripeColor');
    root.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>{const cat=b.dataset.part,pid=b.dataset.pid,opt=PARTS[cat].options.find(o=>o[0]===pid);if(!partOwned(cat,pid)){if(!confirm(`Comprar ${opt[1]} por ${money(opt[2])} créditos?`))return;if(!spend(opt[2]))return;g.parts[cat+'_'+pid]=true;toast(`${opt[1]} comprado!`)}setLook(cat,pid)});
    root.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const k=b.dataset.up,up=g.upgrades[id]||(g.upgrades[id]=freshUpgrades()),lv=up[k]||0,price=UPGRADES[k].prices[lv];if(lv>=MAX_LEVEL||!spend(price))return;up[k]=lv+1;saveGarage();toast(`${UPGRADES[k].name} nível ${lv+1}!`);renderHub()});
    return;
  }
  animatePreview(g.selected,look());
  root.querySelectorAll('[data-track]').forEach(b=>b.onclick=()=>{const t=b.dataset.track;preloadTrack(t);if(S.view==='lobby'&&S.room){if(S.room.host!==S.uid)return toast('Só o anfitrião escolhe a pista.');update(ref(fb().db,`raceRooms/${S.roomCode}`),{track:t}).catch(e=>toast(e.message))}else{S.solo.track=t;renderHub()}});
  if(S.view==='lobby'&&S.room){
    const db=fb().db,rr=ref(db,`raceRooms/${S.roomCode}`);
    root.querySelectorAll('canvas[data-car]').forEach(cv=>{const p=S.room.players[cv.dataset.car];if(!p)return;if(C3){const img=carSprite(p.model,p.look||DEFAULT_LOOK,false,1);const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);x.drawImage(img,0,0,cv.width,cv.width*img.height/img.width)}else drawCarRear(cv,p.model,p.look||DEFAULT_LOOK,false)});
    $('grCopyCode').onclick=async()=>{try{await navigator.clipboard.writeText(S.roomCode);toast('Código copiado!')}catch{toast('Código: '+S.roomCode)}};
    for(const [elId,key] of [['grRoomLaps','laps'],['grRoomBots','bots'],['grRoomDiff','diff']]){const el=$(elId);if(el)el.onchange=()=>update(rr,{[key]:key==='diff'?el.value:Number(el.value)}).catch(e=>toast(e.message))}
    if(grLobbyFiCode!==S.roomCode){grLobbyFi=friendInviteList({friends:grFriends,onInvite:uid=>sendInvite(uid)});grLobbyFiCode=S.roomCode}grLobbyFi.render();$('grFriendsLobby')?.append(grLobbyFi.el);
    if($('grHostStart'))$('grHostStart').onclick=hostStart;
    if($('grReadyBtn'))$('grReadyBtn').onclick=()=>{const me=S.room.players[S.uid];update(ref(db,`raceRooms/${S.roomCode}/players/${S.uid}`),{ready:!me?.ready}).catch(e=>toast(e.message))};
    $('grSyncCar').onclick=()=>update(ref(db,`raceRooms/${S.roomCode}/players/${S.uid}`),{model:S.garage.selected,look:{...look()}}).then(()=>toast('Carro atualizado na sala.')).catch(e=>toast(e.message));
    $('grLeaveRoom').onclick=()=>{if(S.room.host===S.uid&&!confirm('Encerrar a sala para todos?'))return;leaveRoom()};
    return;
  }
  $('grSoloLaps').onchange=e=>{S.solo.laps=Number(e.target.value)};$('grSoloDiff').onchange=e=>{S.solo.diff=e.target.value};
  $('grSoloStart').onpointerenter=()=>preloadTrack(S.solo.track);
  $('grSoloStart').onclick=()=>startRace({mode:'solo',track:S.solo.track,laps:S.solo.laps,bots:5,diff:S.solo.diff,seed:'solo'+Date.now(),grid:[S.uid||'me'],me:{id:S.uid||'me',name:S.name,model:g.selected,look:{...look()},upgrades:g.upgrades[g.selected]}});
  if($('grFriendsHome')){const fi=friendInviteList({friends:grFriends,onInvite:inviteFromHub});$('grFriendsHome').append(fi.el)}
  if($('grCreateRoom'))$('grCreateRoom').onclick=()=>createRoom().catch(e=>toast('Erro ao criar sala: '+e.message));
  if($('grJoinForm'))$('grJoinForm').onsubmit=e=>{e.preventDefault();joinRoom($('grJoinCode').value).catch(er=>toast(er.message))};
  root.querySelectorAll('[data-join]').forEach(b=>b.onclick=()=>joinRoom(b.dataset.join).catch(e=>toast(e.message)));
  root.querySelectorAll('[data-decline]').forEach(b=>b.onclick=()=>remove(ref(fb().db,`raceInvites/${S.uid}/${b.dataset.decline}`)).catch(e=>toast(e.message)));
}

/* ───────────────────────── inicialização ───────────────────────── */
function clearSubs(){for(const u of S.unsubs.splice(0))try{u()}catch{}}
async function onUser(user){
  clearSubs();if(S.room)await leaveRoom().catch(()=>{});
  S.uid=user?.uid||'';S.email=(user?.email||'').toLowerCase();S.name=user?.displayName||'Piloto';S.friends={};S.invites={};
  await loadGarage();renderHub();
  if(!user)return;const db=fb().db;
  get(ref(db,`directory/${S.uid}`)).then(sn=>{const d=sn.val();if(d?.nome){S.name=String(d.nome).slice(0,40);renderHub()}}).catch(()=>{});
  S.unsubs.push(onValue(ref(db,'.info/serverTimeOffset'),sn=>{S.serverOffset=Number(sn.val()||0)}));
  S.unsubs.push(onValue(ref(db,`friends/${S.uid}`),sn=>{S.friends=sn.val()||{};for(const f of Object.keys(S.friends))if(!S.friendNames[f])get(ref(db,`directory/${f}`)).then(d=>{S.friendNames[f]=d.val()?.nome||d.val()?.username||'Amigo';if(!S.race&&S.view!=='garage'){clearTimeout(S.fnT);S.fnT=setTimeout(renderHub,120)}}).catch(()=>{})},()=>{}));
  let first=true;
  S.unsubs.push(onValue(ref(db,`raceInvites/${S.uid}`),sn=>{const v=sn.val()||{};const fresh=Object.values(v).filter(i=>(!i.game||i.game==='racing')&&Date.now()-Number(i.createdAt||0)<3600e3);first=false;S.invites=Object.fromEntries(fresh.map(i=>[i.code,i]));if(S.view==='home'&&!S.race)renderHub()},()=>{}));
}
const CAR3D_VER='20261222-01',RACE3D_VER='20261222-03';let R3D=null;
function load3d(){const dbg=/[?&]grdebug/.test(location.search);import('./car3d.js?v='+(dbg?Date.now():CAR3D_VER)).then(m=>{if(!m.supported())return;C3=m;carCache.clear();if(!S.race)renderHub();return import('./race3d.js?v='+(dbg?Date.now():RACE3D_VER)).then(r=>{R3D=r;if(S.race&&!S.race.r3d)make3d(S.race)})}).catch(e=>console.warn('[racing] 3D indisponível',e))}
function boot(){
  if(!$('grHub'))return;renderHub();load3d();
  try{onAuthStateChanged(fb().auth,u=>onUser(u).catch(e=>console.warn('[racing]',e)))}catch(e){console.warn('[racing] firebase',e);onUser(null)}
}
// Espera o app principal inicializar o Firebase para reaproveitar a mesma instância.
if(document.readyState==='complete')setTimeout(boot,300);else window.addEventListener('load',()=>setTimeout(boot,300));
if(/[?&]grdebug\b/.test(location.search))window.__gr={S,Race,input,startRace,createRoom,joinRoom,hostStart};
window.addEventListener('gremory:race-invite',e=>{const uid=e.detail?.uid;if(!uid)return;if(S.race)return toast('Termine a corrida antes de convidar.');S.view=S.room?'lobby':'home';inviteFromHub(uid).then(()=>{if(S.room)renderHub()}).catch(er=>toast(er.message))});
window.addEventListener('gremory:race-join',e=>{const code=e.detail?.code;if(code)joinRoom(code).catch(er=>toast(er.message))});
export {buildTrack,carStats,MODELS,normalizeGarage,drawCarRear,drawCarSide};
