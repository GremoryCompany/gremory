// Caçada Gremory — jogo original de exploração e captura (criaturas, nomes e arte próprios).
// Tela cheia, WASD/setas + mouse no PC, joystick por arrasto no celular.
import {getApps,getApp} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js';
import {getDatabase,ref,get,set} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';

const TILE=48;
const TYPES={brasa:{name:'Brasa',color:'#ff7a45'},mare:{name:'Maré',color:'#4aa8ff'},folha:{name:'Folha',color:'#5fd17a'},faisca:{name:'Faísca',color:'#ffd84a'},sombra:{name:'Sombra',color:'#a77cff'},cristal:{name:'Cristal',color:'#7ff3ff'},gremory:{name:'Gremory',color:'#ff4d6d'}};
const RARITY={comum:{name:'Comum',w:60,catch:.7,color:'#c9c4c8'},incomum:{name:'Incomum',w:26,catch:.5,color:'#6fe0a0'},raro:{name:'Raro',w:10,catch:.32,color:'#6fb6ff'},epico:{name:'Épico',w:3.4,catch:.18,color:'#c68cff'},lendario:{name:'Lendário',w:.6,catch:.07,color:'#efc982'}};
const SPECIES=[
 {id:'brasilho',name:'Brasilho',type:'brasa',rarity:'comum',shape:'fox',c1:'#ff8a3d',c2:'#ffd27a',habitat:'sand',desc:'Raposinha com a cauda em brasa. Esquenta as mãos de quem faz carinho.'},
 {id:'fornalha',name:'Fornalha',type:'brasa',rarity:'raro',shape:'golem',c1:'#c4352b',c2:'#ffb347',habitat:'sand',desc:'Carrega uma fornalha no peito e ronca como lareira.'},
 {id:'gotinho',name:'Gotinho',type:'mare',rarity:'comum',shape:'blob',c1:'#4aa8ff',c2:'#bfe6ff',habitat:'shore',desc:'Uma gota curiosa que pula de poça em poça.'},
 {id:'marujo',name:'Marujo',type:'mare',rarity:'incomum',shape:'seal',c1:'#2f8f9d',c2:'#bdf1ef',habitat:'shore',desc:'Nada de costas e assobia canções de navegação.'},
 {id:'brotim',name:'Brotim',type:'folha',rarity:'comum',shape:'blob',c1:'#5fd17a',c2:'#e6ffb8',habitat:'grass',sprout:true,desc:'Pãozinho verde com um broto na cabeça. Cresce quando toma sol.'},
 {id:'musgoso',name:'Musgoso',type:'folha',rarity:'incomum',shape:'bear',c1:'#3f7d4a',c2:'#a6d68a',habitat:'forest',desc:'Urso de musgo que dorme abraçado às árvores.'},
 {id:'faiscara',name:'Faíscara',type:'faisca',rarity:'incomum',shape:'moth',c1:'#ffd84a',c2:'#fff4b8',habitat:'grass',desc:'Mariposa elétrica atraída por telas acesas.'},
 {id:'zunido',name:'Zunido',type:'faisca',rarity:'raro',shape:'beetle',c1:'#e0b400',c2:'#3a3320',habitat:'forest',desc:'Besouro com casco que acumula raios de tempestade.'},
 {id:'sombrio',name:'Sombrio',type:'sombra',rarity:'incomum',shape:'wisp',c1:'#7d5cff',c2:'#e3d8ff',habitat:'night',desc:'Brilha fraquinho no escuro e some quando é encarado.'},
 {id:'lumimor',name:'Lumimor',type:'sombra',rarity:'epico',shape:'batcat',c1:'#3b2a6b',c2:'#ffcf5c',habitat:'night',desc:'Metade gato, metade morcego. Só aparece de madrugada.'},
 {id:'quartzo',name:'Quartzo',type:'cristal',rarity:'epico',shape:'crystal',c1:'#6ff0ff',c2:'#ffffff',habitat:'any',desc:'Pequeno guardião de cristal que reflete o céu.'},
 {id:'gremorinho',name:'Gremorinho',type:'gremory',rarity:'lendario',shape:'imp',c1:'#d5455f',c2:'#1a0f16',habitat:'any',desc:'Pequeno demônio da Gremory. Dizem que traz sorte a quem o captura.'}
];
const SP=Object.fromEntries(SPECIES.map(s=>[s.id,s]));

// ---------- ruído / mundo ----------
const hash=(x,y,s=0)=>{let h=(x*374761393+y*668265263+s*982451653)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967296};
const lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
function noise(x,y,s){const xi=Math.floor(x),yi=Math.floor(y),xf=smooth(x-xi),yf=smooth(y-yi);return lerp(lerp(hash(xi,yi,s),hash(xi+1,yi,s),xf),lerp(hash(xi,yi+1,s),hash(xi+1,yi+1,s),xf),yf)}
const fbm=(x,y,s)=>noise(x,y,s)*.6+noise(x*2.1,y*2.1,s+7)*.3+noise(x*4.3,y*4.3,s+13)*.1;
const tileCache=new Map();
function tileAt(tx,ty){const k=tx+','+ty;let t=tileCache.get(k);if(t)return t;
 const h=fbm(tx*.045,ty*.045,1),m=fbm(tx*.06,ty*.06,2),f=fbm(tx*.08,ty*.08,3),r=hash(tx,ty,9);
 if(Math.abs(tx)<3&&Math.abs(ty)<3)t='grass';
 else if(h<.32)t='water';else if(h<.355)t='sand';
 else if(f>.6&&r>.35)t='tree';
 else if(m>.53)t='tall';else if(r<.05)t='flower';else if(h>.72&&r<.15)t='rock';else t='grass';
 if(tileCache.size>40000)tileCache.clear();tileCache.set(k,t);return t}
const solid=t=>t==='water'||t==='tree'||t==='rock';
function habitatOf(tx,ty,night){const here=tileAt(tx,ty);let shore=false,forest=false;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const t=tileAt(tx+dx,ty+dy);if(t==='water')shore=true;if(t==='tree')forest=true}
 return{here,shore,forest,night,sand:here==='sand'}}
function pickSpecies(hb,rand){const pool=SPECIES.filter(s=>s.habitat==='any'||(s.habitat==='shore'&&hb.shore)||(s.habitat==='forest'&&hb.forest)||(s.habitat==='sand'&&(hb.sand||hb.shore))||(s.habitat==='grass'&&!hb.sand)||(s.habitat==='night'&&hb.night));
 const tot=pool.reduce((a,s)=>a+RARITY[s.rarity].w*(s.habitat==='night'&&hb.night?2:1),0);let r=rand*tot;for(const s of pool){r-=RARITY[s.rarity].w*(s.habitat==='night'&&hb.night?2:1);if(r<=0)return s}return pool[0]}

// ---------- desenho das criaturas ----------
function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;r=Math.max(0,Math.min(255,r+amt));g=Math.max(0,Math.min(255,g+amt));b=Math.max(0,Math.min(255,b+amt));return'#'+((1<<24)|(r<<16)|(g<<8)|b).toString(16).slice(1)}
function drawCreature(c,sp,x,y,s,t,shiny=false,blink=false){c.save();c.translate(x,y);c.scale(s,s);const bob=Math.sin(t*3)*2;c.translate(0,bob);
 const c1=shiny?shade(sp.c1,60):sp.c1,c2=sp.c2;
 c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(0,26-bob,22,6,0,0,7);c.fill();
 const eye=(ex,ey,r=4)=>{c.fillStyle='#fff';c.beginPath();c.ellipse(ex,ey,r,blink?.6:r*1.15,0,0,7);c.fill();if(!blink){c.fillStyle='#1a1420';c.beginPath();c.arc(ex+1,ey+1,r*.6,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(ex+2,ey-1,r*.22,0,7);c.fill()}};
 const body=(rx,ry,cy=6,col=c1)=>{const g=c.createRadialGradient(-rx*.3,cy-ry*.4,2,0,cy,Math.max(rx,ry));g.addColorStop(0,shade(col,40));g.addColorStop(1,col);c.fillStyle=g;c.beginPath();c.ellipse(0,cy,rx,ry,0,0,7);c.fill()};
 const cheeks=()=>{c.fillStyle='rgba(255,120,140,.45)';c.beginPath();c.ellipse(-12,10,4,2.5,0,0,7);c.ellipse(12,10,4,2.5,0,0,7);c.fill()};
 switch(sp.shape){
  case'fox':{c.fillStyle=c1;c.save();c.rotate(Math.sin(t*4)*.2);c.beginPath();c.moveTo(14,12);c.quadraticCurveTo(40,4,34,-16);c.quadraticCurveTo(26,6,12,4);c.fill();c.fillStyle='#ffd27a';c.beginPath();c.moveTo(34,-16);c.quadraticCurveTo(30,-4,26,-2);c.quadraticCurveTo(36,-6,38,-22);c.fill();c.restore();body(18,16,8);c.fillStyle=c1;c.beginPath();c.moveTo(-14,-2);c.lineTo(-18,-22);c.lineTo(-4,-8);c.moveTo(14,-2);c.lineTo(18,-22);c.lineTo(4,-8);c.fill();c.fillStyle=c2;c.beginPath();c.ellipse(0,14,10,7,0,0,7);c.fill();eye(-7,2);eye(7,2);cheeks();break}
  case'golem':{body(22,20,6);c.fillStyle='#2a1410';c.beginPath();c.ellipse(0,10,9,8,0,0,7);c.fill();c.fillStyle=`rgba(255,${150+Math.sin(t*6)*60|0},60,.95)`;c.beginPath();c.ellipse(0,10,6,5,0,0,7);c.fill();c.fillStyle=shade(c1,-30);c.fillRect(-28,0,8,16);c.fillRect(20,0,8,16);eye(-8,-6,3.5);eye(8,-6,3.5);break}
  case'blob':{body(20,17,8);c.fillStyle='rgba(255,255,255,.35)';c.beginPath();c.ellipse(-8,-2,5,3,-.5,0,7);c.fill();if(sp.sprout){c.strokeStyle='#3c8c4a';c.lineWidth=3;c.beginPath();c.moveTo(0,-8);c.lineTo(0,-18);c.stroke();c.fillStyle='#8be07a';c.save();c.rotate(Math.sin(t*2)*.15);c.beginPath();c.ellipse(-6,-20,7,4,-.5,0,7);c.ellipse(6,-20,7,4,.5,0,7);c.fill();c.restore()}else{c.fillStyle=c1;c.beginPath();c.moveTo(-6,-8);c.quadraticCurveTo(0,-26,6,-8);c.fill()}eye(-7,4);eye(7,4);cheeks();break}
  case'seal':{body(24,14,10);c.fillStyle=shade(c1,-20);c.beginPath();c.ellipse(-20,18,8,4,.6,0,7);c.ellipse(20,18,8,4,-.6,0,7);c.fill();c.fillStyle=c2;c.beginPath();c.ellipse(0,14,12,6,0,0,7);c.fill();c.fillStyle=c1;c.beginPath();c.moveTo(-12,-2);c.lineTo(-16,-12);c.lineTo(-6,-4);c.moveTo(12,-2);c.lineTo(16,-12);c.lineTo(6,-4);c.fill();eye(-8,4);eye(8,4);c.fillStyle='#1a1420';c.beginPath();c.arc(0,10,2,0,7);c.fill();break}
  case'bear':{c.fillStyle=c1;c.beginPath();c.arc(-14,-10,7,0,7);c.arc(14,-10,7,0,7);c.fill();body(22,20,6);c.fillStyle=c2;c.beginPath();c.ellipse(0,12,10,8,0,0,7);c.fill();for(let i=0;i<5;i++){c.fillStyle='rgba(166,214,138,.6)';c.beginPath();c.arc(-16+i*8,-12+Math.sin(i)*3,3,0,7);c.fill()}eye(-8,0);eye(8,0);c.fillStyle='#1a1420';c.beginPath();c.ellipse(0,8,3,2,0,0,7);c.fill();break}
  case'moth':{const fl=Math.sin(t*12)*.35;c.save();c.fillStyle='rgba(255,240,170,.85)';for(const sd of[-1,1]){c.save();c.scale(sd,1);c.rotate(fl);c.beginPath();c.ellipse(18,-4,18,12,-.4,0,7);c.fill();c.fillStyle=c1;c.beginPath();c.arc(20,-6,5,0,7);c.fill();c.fillStyle='rgba(255,240,170,.85)';c.restore()}c.restore();body(10,16,6);c.strokeStyle='#5a4a10';c.lineWidth=2;c.beginPath();c.moveTo(-4,-8);c.quadraticCurveTo(-10,-22,-14,-20);c.moveTo(4,-8);c.quadraticCurveTo(10,-22,14,-20);c.stroke();eye(-4,0,3.2);eye(4,0,3.2);if(Math.random()<.3){c.strokeStyle='#fff6a0';c.lineWidth=1.5;c.beginPath();const a=Math.random()*7;c.moveTo(Math.cos(a)*22,Math.sin(a)*22);c.lineTo(Math.cos(a)*30,Math.sin(a)*30);c.stroke()}break}
  case'beetle':{c.fillStyle='#2a2414';for(let i=-1;i<=1;i++){c.fillRect(-26,6+i*7,10,2.5);c.fillRect(16,6+i*7,10,2.5)}body(20,18,6,c1);c.strokeStyle='#3a3320';c.lineWidth=2;c.beginPath();c.moveTo(0,-12);c.lineTo(0,24);c.stroke();c.fillStyle='#fff8';c.beginPath();c.moveTo(-6,-4);c.lineTo(2,4);c.lineTo(-2,6);c.lineTo(6,16);c.lineTo(-4,6);c.lineTo(0,4);c.fill();c.fillStyle='#2a2414';c.beginPath();c.ellipse(0,-12,10,7,0,0,7);c.fill();eye(-5,-13,3);eye(5,-13,3);break}
  case'wisp':{c.globalAlpha=.75+Math.sin(t*3)*.2;const g=c.createRadialGradient(0,0,2,0,0,30);g.addColorStop(0,c2);g.addColorStop(.5,c1);g.addColorStop(1,'rgba(125,92,255,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,30,0,7);c.fill();c.fillStyle=c1;c.beginPath();c.moveTo(-14,4);c.quadraticCurveTo(-14,-18,0,-18);c.quadraticCurveTo(14,-18,14,4);for(let i=0;i<4;i++)c.quadraticCurveTo(10-i*7,14+Math.sin(t*5+i)*3,7-i*7,6);c.fill();c.globalAlpha=1;eye(-5,-4,3.2);eye(5,-4,3.2);break}
  case'batcat':{const fl=Math.sin(t*9)*.25;c.fillStyle=shade(c1,-15);for(const sd of[-1,1]){c.save();c.scale(sd,1);c.rotate(fl);c.beginPath();c.moveTo(10,0);c.lineTo(34,-14);c.lineTo(30,-2);c.lineTo(36,4);c.lineTo(26,6);c.lineTo(28,12);c.closePath();c.fill();c.restore()}body(16,16,6);c.fillStyle=c1;c.beginPath();c.moveTo(-12,-4);c.lineTo(-14,-20);c.lineTo(-4,-10);c.moveTo(12,-4);c.lineTo(14,-20);c.lineTo(4,-10);c.fill();c.fillStyle=c2;c.beginPath();c.ellipse(-6,2,3.5,4.5,0,0,7);c.ellipse(6,2,3.5,4.5,0,0,7);c.fill();c.fillStyle='#1a1420';c.fillRect(-7,-1,2,6);c.fillRect(5,-1,2,6);break}
  case'crystal':{const g=c.createLinearGradient(-20,-20,20,20);g.addColorStop(0,'#fff');g.addColorStop(.4,c1);g.addColorStop(1,shade(c1,-70));c.fillStyle=g;c.beginPath();c.moveTo(0,-26);c.lineTo(18,-4);c.lineTo(12,24);c.lineTo(-12,24);c.lineTo(-18,-4);c.closePath();c.fill();c.strokeStyle='rgba(255,255,255,.7)';c.lineWidth=1.5;c.beginPath();c.moveTo(0,-26);c.lineTo(0,24);c.moveTo(-18,-4);c.lineTo(18,-4);c.stroke();c.fillStyle=c1;c.beginPath();c.moveTo(-18,6);c.lineTo(-28,0);c.lineTo(-22,14);c.moveTo(18,6);c.lineTo(28,0);c.lineTo(22,14);c.fill();eye(-6,4,3);eye(6,4,3);if(Math.sin(t*2)>.9){c.fillStyle='#fff';c.beginPath();c.arc(10,-12,2.5,0,7);c.fill()}break}
  case'imp':{const fl=Math.sin(t*7)*.3;c.fillStyle='#2a0f18';for(const sd of[-1,1]){c.save();c.scale(sd,1);c.rotate(fl);c.beginPath();c.moveTo(12,-2);c.quadraticCurveTo(30,-26,40,-8);c.quadraticCurveTo(30,-8,34,4);c.quadraticCurveTo(24,0,14,8);c.fill();c.restore()}c.strokeStyle=c1;c.lineWidth=3;c.beginPath();c.moveTo(10,18);c.quadraticCurveTo(30,26,26,8);c.stroke();c.fillStyle=c1;c.beginPath();c.moveTo(26,8);c.lineTo(32,4);c.lineTo(28,12);c.fill();body(17,17,6);c.fillStyle='#efc982';c.beginPath();c.moveTo(-10,-6);c.quadraticCurveTo(-18,-16,-12,-26);c.quadraticCurveTo(-10,-14,-4,-10);c.moveTo(10,-6);c.quadraticCurveTo(18,-16,12,-26);c.quadraticCurveTo(10,-14,4,-10);c.fill();eye(-6,2);eye(6,2);c.fillStyle='#fff';c.beginPath();c.moveTo(-3,11);c.lineTo(-1,14);c.lineTo(1,11);c.fill();break}
 }
 if(shiny){c.fillStyle='#fff';for(let i=0;i<3;i++){const a=t*2+i*2.1;c.save();c.translate(Math.cos(a)*30,Math.sin(a)*22);c.rotate(a);c.fillRect(-1,-5,2,10);c.fillRect(-5,-1,10,2);c.restore()}}
 c.restore()}

// ---------- som ----------
let actx=null,muted=localStorage.getItem('gremory:captureMute')==='1';
function tone(f,d,{type='sine',g=.06,at=0,slide=0}={}){if(muted)return;if(!actx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;actx=new C()}if(actx.state==='suspended')actx.resume();const t=actx.currentTime+at,o=actx.createOscillator(),gn=actx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(f*slide,t+d);gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(g,t+.01);gn.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(gn).connect(actx.destination);o.start(t);o.stop(t+d+.05)}
const SFX={step:()=>tone(180+Math.random()*40,.05,{type:'triangle',g:.015}),appear:()=>{tone(660,.12,{g:.05});tone(990,.18,{g:.04,at:.1})},encounter:()=>[392,523,659,784].forEach((f,i)=>tone(f,.14,{type:'square',g:.035,at:i*.07})),throw:()=>tone(300,.4,{type:'triangle',g:.05,slide:2.6}),shake:()=>tone(140,.12,{type:'square',g:.04}),caught:()=>[523,659,784,1046,1318].forEach((f,i)=>tone(f,.22,{type:'triangle',g:.06,at:i*.08})),fail:()=>tone(330,.35,{type:'sawtooth',g:.04,slide:.5}),flee:()=>tone(500,.3,{type:'sine',g:.04,slide:.4})};

// ---------- estado ----------
const G={open:false,root:null,cv:null,ctx:null,dpr:1,w:0,h:0,last:0,raf:0,t:0,px:0,py:0,vx:0,vy:0,face:1,walk:0,stepAcc:0,target:null,keys:new Set(),joy:null,spawns:[],nextId:1,enc:null,dex:{},uid:'',save:0,toast:null,lastSpawn:0};
const DEX_KEY=()=>'gremory:captureDex:'+(G.uid||'anon');
function loadLocal(){try{G.dex=JSON.parse(localStorage.getItem(DEX_KEY())||'{}')||{}}catch{G.dex={}}}
function fbdb(){try{const app=getApps().length?getApp():null;return app?getDatabase(app):null}catch{return null}}
async function loadRemote(){const db=fbdb();if(!db||!G.uid)return;try{const sn=await get(ref(db,`captureDex/${G.uid}/species`));const remote=sn.val()||{};for(const [id,v] of Object.entries(remote)){if(!SP[id])continue;const l=G.dex[id]||{};G.dex[id]={count:Math.max(l.count||0,v.count||0),shiny:Math.max(l.shiny||0,v.shiny||0),seen:Math.max(l.seen||0,v.seen||0),firstAt:Math.min(l.firstAt||Infinity,v.firstAt||Infinity)}}saveLocal();renderPanel()}catch(e){console.info('[CAÇADA] coleção só local:',e?.code||e?.message)}}
function saveLocal(){try{localStorage.setItem(DEX_KEY(),JSON.stringify(G.dex))}catch{}}
function persist(){saveLocal();clearTimeout(G.save);G.save=setTimeout(async()=>{const db=fbdb();if(!db||!G.uid)return;const species={};for(const [id,v] of Object.entries(G.dex))species[id]={count:Math.min(99999,v.count||0),shiny:Math.min(99999,v.shiny||0),seen:Math.min(99999,v.seen||0),firstAt:Number.isFinite(v.firstAt)?v.firstAt:Date.now()};try{await set(ref(db,`captureDex/${G.uid}`),{species,total:Object.values(species).reduce((a,v)=>a+v.count,0),updatedAt:Date.now()})}catch(e){console.info('[CAÇADA] salvo só neste aparelho:',e?.code||e?.message)}},1200)}
const caughtTotal=()=>Object.values(G.dex).reduce((a,v)=>a+(v.count||0),0);
const speciesCaught=()=>SPECIES.filter(s=>G.dex[s.id]?.count).length;
const isNight=()=>{const h=new Date().getHours();return h>=19||h<6};

// ---------- UI ----------
function el(tag,cls,html){const n=document.createElement(tag);if(cls)n.className=cls;if(html!=null)n.innerHTML=html;return n}
function build(){if(G.root)return;
 const root=el('div','cg-root');root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-label','Caçada Gremory');
 root.innerHTML=`<canvas class="cg-canvas"></canvas>
 <div class="cg-hud"><div class="cg-title"><b>Caçada Gremory</b><small id="cgCount">0 capturas</small></div><div class="cg-actions"><button type="button" class="cg-btn" id="cgDexBtn" aria-label="Coleção">▦ <span>Coleção</span></button><button type="button" class="cg-btn" id="cgMuteBtn" aria-label="Som">${muted?'🔇':'🔊'}</button><button type="button" class="cg-btn" id="cgCloseBtn" aria-label="Sair">✕</button></div></div>
 <div class="cg-hint" id="cgHint">WASD ou setas para andar · clique no chão para ir até lá · encoste nas criaturas</div>
 <div class="cg-toast" id="cgToast" hidden></div>
 <div class="cg-enc" id="cgEnc" hidden><canvas class="cg-enc-canvas" id="cgEncCanvas"></canvas><div class="cg-enc-info" id="cgEncInfo"></div><div class="cg-enc-msg" id="cgEncMsg"></div><div class="cg-enc-actions"><button type="button" class="cg-btn big primary" id="cgThrowBtn">◓ Lançar orbe <small>(espaço / clique)</small></button><button type="button" class="cg-btn big" id="cgRunBtn">Fugir</button></div></div>
 <div class="cg-panel" id="cgPanel" hidden><div class="cg-panel-card"><div class="cg-panel-head"><b>Coleção</b><span id="cgPanelStats"></span><button type="button" class="cg-btn" id="cgPanelClose">✕</button></div><div class="cg-dex" id="cgDex"></div></div></div>`;
 document.body.append(root);G.root=root;G.cv=root.querySelector('.cg-canvas');G.ctx=G.cv.getContext('2d');
 const $=id=>root.querySelector('#'+id);
 $('cgCloseBtn').onclick=close;$('cgDexBtn').onclick=()=>{renderPanel();$('cgPanel').hidden=false};$('cgPanelClose').onclick=()=>$('cgPanel').hidden=true;
 $('cgPanel').onclick=e=>{if(e.target.id==='cgPanel')$('cgPanel').hidden=true};
 $('cgMuteBtn').onclick=()=>{muted=!muted;localStorage.setItem('gremory:captureMute',muted?'1':'0');$('cgMuteBtn').textContent=muted?'🔇':'🔊'};
 $('cgThrowBtn').onclick=throwOrb;$('cgRunBtn').onclick=()=>endEncounter('run');
 $('cgEncCanvas').addEventListener('pointerdown',e=>{e.preventDefault();throwOrb()});
 // entrada
 addEventListener('keydown',e=>{if(!G.open)return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift',' '].includes(k)){e.preventDefault()}if(k==='escape'){if(!root.querySelector('#cgPanel').hidden)root.querySelector('#cgPanel').hidden=true;else if(G.enc)endEncounter('run');else close();return}if(k===' '&&G.enc){throwOrb();return}if(k==='c'||k==='tab'){e.preventDefault();$('cgDexBtn').click();return}G.keys.add(k);G.target=null});
 addEventListener('keyup',e=>G.keys.delete(e.key.toLowerCase()));
 addEventListener('blur',()=>G.keys.clear());
 const cv=G.cv;
 cv.addEventListener('pointerdown',e=>{if(G.enc)return;cv.setPointerCapture(e.pointerId);const touch=e.pointerType!=='mouse';if(touch){G.joy={id:e.pointerId,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY}}else{const w=screenToWorld(e.clientX,e.clientY);G.target=w;G.clickFx={x:w.x,y:w.y,t:0}}});
 cv.addEventListener('pointermove',e=>{if(G.joy&&G.joy.id===e.pointerId){G.joy.x=e.clientX;G.joy.y=e.clientY}else if(e.buttons&1&&e.pointerType==='mouse'&&!G.enc){G.target=screenToWorld(e.clientX,e.clientY)}});
 const up=e=>{if(G.joy&&G.joy.id===e.pointerId){const moved=Math.hypot(G.joy.x-G.joy.x0,G.joy.y-G.joy.y0);if(moved<8){const w=screenToWorld(e.clientX,e.clientY);G.target=w;G.clickFx={x:w.x,y:w.y,t:0}}G.joy=null}};
 cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
 addEventListener('resize',resize);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)G.keys.clear()});
}
function resize(){if(!G.cv)return;G.dpr=Math.min(2,devicePixelRatio||1);G.w=innerWidth;G.h=innerHeight;G.cv.width=G.w*G.dpr;G.cv.height=G.h*G.dpr;const ec=G.root.querySelector('#cgEncCanvas');const r=ec.getBoundingClientRect();ec.width=Math.max(1,r.width*G.dpr);ec.height=Math.max(1,r.height*G.dpr)}
const screenToWorld=(sx,sy)=>({x:G.px+(sx-G.w/2),y:G.py+(sy-G.h/2)});
function showToast(text){const t=G.root.querySelector('#cgToast');t.textContent=text;t.hidden=false;t.classList.remove('show');void t.offsetWidth;t.classList.add('show');clearTimeout(G.toast);G.toast=setTimeout(()=>t.hidden=true,2600)}
function renderHud(){G.root.querySelector('#cgCount').textContent=`${caughtTotal()} capturas · ${speciesCaught()}/${SPECIES.length} espécies`}
function renderPanel(){if(!G.root)return;const box=G.root.querySelector('#cgDex');box.innerHTML='';G.root.querySelector('#cgPanelStats').textContent=`${speciesCaught()}/${SPECIES.length} espécies · ${caughtTotal()} capturas`;
 for(const s of SPECIES){const d=G.dex[s.id]||{};const known=d.count>0,seen=d.seen>0;const card=el('div','cg-dex-card'+(known?' known':''));const cv=el('canvas');cv.width=120;cv.height=110;const c=cv.getContext('2d');c.scale(1,1);if(known||seen){drawCreature(c,s,60,52,1.25,performance.now()/1000,false)}if(!known){c.globalCompositeOperation='source-atop';c.fillStyle=seen?'rgba(10,8,14,.75)':'#16131b';c.fillRect(0,0,120,110)}
  card.append(cv);card.append(el('b',null,known?s.name:seen?s.name:'???'));card.append(el('small',null,known?`${TYPES[s.type].name} · <i style="color:${RARITY[s.rarity].color}">${RARITY[s.rarity].name}</i>`:seen?'Visto, não capturado':'Não encontrado'));
  if(known)card.append(el('span','cg-dex-count',`×${d.count}${d.shiny?` · ✦${d.shiny}`:''}`));if(known)card.title=s.desc;box.append(card)}}

// ---------- spawns ----------
function spawnAround(){const now=G.t;if(now-G.lastSpawn<1.2)return;G.lastSpawn=now;
 G.spawns=G.spawns.filter(s=>Math.hypot(s.x-G.px,s.y-G.py)<1400&&now-s.born<180);
 if(G.spawns.length>=7)return;
 for(let tries=0;tries<12;tries++){const a=Math.random()*Math.PI*2,d=360+Math.random()*700,x=G.px+Math.cos(a)*d,y=G.py+Math.sin(a)*d,tx=Math.floor(x/TILE),ty=Math.floor(y/TILE),t=tileAt(tx,ty);if(solid(t))continue;if(t!=='tall'&&t!=='flower'&&t!=='sand'&&Math.random()<.6)continue;
  const hb=habitatOf(tx,ty,isNight());const sp=pickSpecies(hb,Math.random());const shiny=Math.random()<1/96;G.spawns.push({id:G.nextId++,sp,x:tx*TILE+TILE/2,y:ty*TILE+TILE/2,born:now,shiny,level:1+Math.floor(Math.random()*(sp.rarity==='lendario'?10:20))+((sp.rarity==='epico')?10:0),wander:Math.random()*7});break}}

// ---------- encontro / captura ----------
function startEncounter(s){G.enc={s,ring:1,phase:'idle',tries:0,orb:null,shakes:0,time:0,msg:''};G.target=null;G.keys.clear();G.joy=null;const d=G.dex[s.sp.id]||(G.dex[s.sp.id]={count:0,shiny:0,seen:0});d.seen=(d.seen||0)+1;persist();
 const enc=G.root.querySelector('#cgEnc');enc.hidden=false;enc.classList.remove('in');void enc.offsetWidth;enc.classList.add('in');resize();
 G.root.querySelector('#cgEncInfo').innerHTML=`<b>${s.shiny?'✦ ':''}${s.sp.name}</b><span class="cg-type" style="--tc:${TYPES[s.sp.type].color}">${TYPES[s.sp.type].name}</span><span class="cg-rar" style="color:${RARITY[s.sp.rarity].color}">${RARITY[s.sp.rarity].name}</span><small>Nv. ${s.level}</small>`;
 setMsg(s.shiny?'Uma criatura brilhante apareceu!':'Lance quando o anel estiver pequeno!');SFX.encounter();toggleButtons(true)}
function setMsg(m){G.root.querySelector('#cgEncMsg').textContent=m}
function toggleButtons(on){G.root.querySelector('#cgThrowBtn').disabled=!on;G.root.querySelector('#cgRunBtn').disabled=!on}
function throwOrb(){const e=G.enc;if(!e||e.phase!=='idle')return;e.phase='throw';e.tries++;e.throwRing=e.ring;e.orb={t:0};toggleButtons(false);SFX.throw()}
function resolveThrow(){const e=G.enc,r=e.throwRing,base=RARITY[e.s.sp.rarity].catch;const mult=r<.38?1.9:r<.6?1.35:r<.8?1:.7;const chance=Math.min(.97,base*mult*(e.s.shiny?.8:1)+Math.min(.15,(e.tries-1)*.04));
 const ok=Math.random()<chance;e.success=ok;e.shakes=ok?3:Math.floor(Math.random()*3);e.phase='shake';e.shakeT=0;e.shakeN=0;setMsg(r<.38?'Arremesso perfeito!':r<.6?'Ótimo arremesso!':'Arremesso…')}
function endEncounter(kind){const e=G.enc;if(!e)return;G.spawns=G.spawns.filter(x=>x!==e.s);G.enc=null;const enc=G.root.querySelector('#cgEnc');enc.hidden=true;
 if(kind==='caught'){const d=G.dex[e.s.sp.id];d.count=(d.count||0)+1;if(e.s.shiny)d.shiny=(d.shiny||0)+1;if(!d.firstAt)d.firstAt=Date.now();persist();renderHud();showToast(`${e.s.shiny?'✦ ':''}${e.s.sp.name} capturado!${d.count===1?' Nova espécie na coleção!':''}`)}
 else if(kind==='flee')showToast(`${e.s.sp.name} fugiu…`);else if(kind==='run')showToast('Você fugiu.')}
function updateEncounter(dt){const e=G.enc;if(!e)return;e.time+=dt;if(e.phase==='idle'){e.ring=.25+.75*(.5+.5*Math.cos(e.time*2.6))}
 if(e.phase==='throw'){e.orb.t+=dt/.7;if(e.orb.t>=1){e.phase='absorb';e.absorb=0}}
 else if(e.phase==='absorb'){e.absorb+=dt/.35;if(e.absorb>=1)resolveThrow()}
 else if(e.phase==='shake'){e.shakeT+=dt;if(e.shakeT>.85){e.shakeT=0;if(e.shakeN<e.shakes){e.shakeN++;SFX.shake()}else if(e.success){e.phase='done';e.doneT=0;SFX.caught();setMsg(`Capturado! ${e.s.sp.name} entrou para a coleção.`)}else{e.phase='break';e.breakT=0;SFX.fail();setMsg('Escapou da orbe!')}}}
 else if(e.phase==='done'){e.doneT+=dt;if(e.doneT>1.6)endEncounter('caught')}
 else if(e.phase==='break'){e.breakT+=dt;if(e.breakT>.9){const fleeChance=e.tries>=3?.5:.12;if(Math.random()<fleeChance){SFX.flee();endEncounter('flee')}else{e.phase='idle';setMsg('Tente de novo!');toggleButtons(true)}}}}
function drawEncounter(){const e=G.enc;if(!e)return;const cv=G.root.querySelector('#cgEncCanvas'),c=cv.getContext('2d'),W=cv.width,H=cv.height,d=G.dpr;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);c.scale(d,d);const w=W/d,h=H/d;
 const g=c.createRadialGradient(w/2,h*.62,10,w/2,h*.62,w*.6);g.addColorStop(0,'rgba(255,255,255,.08)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,w,h);
 c.fillStyle='rgba(90,160,90,.35)';c.beginPath();c.ellipse(w/2,h*.72,Math.min(160,w*.35),30,0,0,7);c.fill();
 const cx=w/2,cy=h*.55,sc=Math.min(3.2,Math.min(w,h)/110);const hidden=e.phase==='shake'||e.phase==='done'||(e.phase==='absorb'&&e.absorb>.5);
 if(!hidden){c.save();if(e.phase==='absorb'){c.globalAlpha=1-e.absorb*2;c.translate(cx,cy);c.scale(1-e.absorb,1-e.absorb);c.translate(-cx,-cy)}if(e.phase==='break'){const k=Math.min(1,e.breakT*3);c.globalAlpha=k;c.translate(cx,cy);c.scale(.4+.6*k,.4+.6*k);c.translate(-cx,-cy)}drawCreature(c,e.s.sp,cx,cy,sc,G.t,e.s.shiny,Math.sin(G.t*1.3)>.97);c.restore()}
 if(e.phase==='idle'){const R=40*sc*e.ring+10;const col=e.ring<.38?'#6fe0a0':e.ring<.6?'#efc982':'#ff6b82';c.strokeStyle=col;c.lineWidth=4;c.beginPath();c.arc(cx,cy,R,0,7);c.stroke();c.strokeStyle='rgba(255,255,255,.25)';c.lineWidth=2;c.beginPath();c.arc(cx,cy,40*sc+10,0,7);c.stroke()}
 const orbAt=(x,y,r,rot=0)=>{c.save();c.translate(x,y);c.rotate(rot);c.fillStyle='#d5455f';c.beginPath();c.arc(0,0,r,Math.PI,0);c.fill();c.fillStyle='#f3eef1';c.beginPath();c.arc(0,0,r,0,Math.PI);c.fill();c.fillStyle='#1a0f16';c.fillRect(-r,-r*.12,r*2,r*.24);c.beginPath();c.arc(0,0,r*.32,0,7);c.fill();c.fillStyle='#efc982';c.beginPath();c.arc(0,0,r*.18,0,7);c.fill();c.restore()};
 if(e.phase==='throw'){const t=e.orb.t,sx=w/2,sy=h+20,ex=cx,ey=cy;const x=lerp(sx,ex,t),y=lerp(sy,ey,t)-Math.sin(t*Math.PI)*h*.35;orbAt(x,y,16-6*t,t*12)}
 if(e.phase==='absorb'){orbAt(cx,cy,10,0);c.fillStyle=`rgba(255,255,255,${.6*(1-e.absorb)})`;c.beginPath();c.arc(cx,cy,60*e.absorb+10,0,7);c.fill()}
 if(e.phase==='shake'){const wob=Math.sin(e.shakeT*18)*Math.max(0,.5-Math.abs(e.shakeT-.25))*1.2;orbAt(cx,cy+30,12,wob);for(let i=0;i<3;i++){c.fillStyle=i<e.shakeN?'#efc982':'rgba(255,255,255,.2)';c.beginPath();c.arc(cx-16+i*16,cy+62,4,0,7);c.fill()}}
 if(e.phase==='done'){orbAt(cx,cy+30,12,0);for(let i=0;i<12;i++){const a=i/12*Math.PI*2+e.doneT,r=30+e.doneT*70;c.fillStyle=i%2?'#efc982':'#ff6b82';c.globalAlpha=Math.max(0,1-e.doneT/1.4);c.fillText('✦',cx+Math.cos(a)*r,cy+30+Math.sin(a)*r)}c.globalAlpha=1}
 if(e.phase==='break'){orbAt(cx-30-e.breakT*60,cy+40,10,e.breakT*10);orbAt(cx+30+e.breakT*60,cy+40,10,-e.breakT*10)}}

// ---------- mundo ----------
const mix=(a,b,k)=>{const p=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)],A=p(a),B=p(b);return`rgb(${A.map((v,i)=>Math.round(v+(B[i]-v)*k)).join(',')})`};
const TCOL={grass:['#2f6b3a','#2c6637','#33713d'],tall:['#24592d'],sand:['#c8b27a','#c2ab72'],water:['#1d4f86','#1b4a80'],tree:['#2f6b3a'],flower:['#2f6b3a'],rock:['#2f6b3a']};
function drawWorld(){const c=G.ctx,d=G.dpr;c.setTransform(d,0,0,d,0,0);const ox=G.px-G.w/2,oy=G.py-G.h/2;const tx0=Math.floor(ox/TILE)-1,ty0=Math.floor(oy/TILE)-1,tx1=Math.ceil((ox+G.w)/TILE)+1,ty1=Math.ceil((oy+G.h)/TILE)+1;
 const tall=[],trees=[];
 for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++){const t=tileAt(tx,ty),x=tx*TILE-ox,y=ty*TILE-oy,r=hash(tx,ty,5);const v=fbm(tx*.11,ty*.11,4);c.fillStyle=t==='water'?mix('#16467a','#2160a0',fbm(tx*.2,ty*.2,8)):t==='sand'?mix('#bfa76c','#d6c189',v):t==='tall'?mix('#22552b','#2d6a35',v):mix('#2a6133','#3d7f41',v);c.fillRect(x,y,TILE+1,TILE+1);if(t==='tall'){c.fillStyle='rgba(10,40,15,.25)';c.fillRect(x,y+TILE*.55,TILE+1,TILE*.45)}
  if(t==='water'){c.fillStyle='rgba(255,255,255,.08)';const w=Math.sin(G.t*1.5+tx*.7+ty*.4)*6;c.fillRect(x+8+w,y+14+(r*20|0),14,2);if(tileAt(tx,ty-1)!=='water'){c.fillStyle='rgba(255,255,255,.18)';c.fillRect(x,y,TILE,3)}}
  else if(t==='sand'){c.fillStyle='rgba(0,0,0,.06)';c.fillRect(x+(r*30|0),y+(hash(tx,ty,6)*30|0),3,3)}
  else if(t==='grass'&&r<.3){c.fillStyle='rgba(120,200,110,.25)';c.fillRect(x+(r*90|0)%40,y+(hash(tx,ty,7)*40|0),2,6)}
  if(t==='tall')tall.push([x,y,tx,ty]);if(t==='tree'||t==='rock')trees.push([x,y,t,r]);
  if(t==='flower'){const cols=['#ff8fb6','#ffd84a','#c68cff','#fff'];for(let i=0;i<3;i++){c.fillStyle=cols[(hash(tx,ty,i)*4)|0];c.beginPath();c.arc(x+8+hash(tx,ty,i+10)*32,y+8+hash(tx,ty,i+20)*32,3,0,7);c.fill()}}}
 for(const [x,y,tx,ty] of tall){for(let i=0;i<9;i++){const bx=x+4+hash(tx,ty,i+30)*40,by=y+12+hash(tx,ty,i+40)*34,sw=Math.sin(G.t*2+tx*.5+i)*3+(Math.hypot(x+24-G.w/2,y+24-G.h/2)<40?Math.sin(G.t*14)*4:0);c.strokeStyle=i%2?'#3f8a45':'#4f9c52';c.lineWidth=3;c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(bx+sw*.5,by-10,bx+sw,by-18);c.stroke()}}
 if(G.clickFx){G.clickFx.t+=1/60;const k=G.clickFx.t;if(k>.6)G.clickFx=null;else{c.strokeStyle=`rgba(255,255,255,${.8-k})`;c.lineWidth=2;c.beginPath();c.ellipse(G.clickFx.x-ox,G.clickFx.y-oy,8+k*30,4+k*14,0,0,7);c.stroke()}}
 // criaturas
 const ents=[...G.spawns.map(s=>({y:s.y,draw:()=>{const sx=s.x-ox,sy=s.y-oy;if(sx<-60||sy<-60||sx>G.w+60||sy>G.h+60)return;const inTall=tileAt(Math.floor(s.x/TILE),Math.floor(s.y/TILE))==='tall';c.save();if(inTall){c.beginPath();c.rect(sx-50,sy-80,100,96);c.clip()}drawCreature(c,s.sp,sx,sy-14,.9,G.t+s.wander,s.shiny);c.restore();c.fillStyle=RARITY[s.sp.rarity].color;c.globalAlpha=.8+.2*Math.sin(G.t*4);c.beginPath();c.moveTo(sx,sy-58);c.lineTo(sx-6,sy-68);c.lineTo(sx+6,sy-68);c.fill();c.globalAlpha=1}})),{y:G.py,draw:drawPlayer},...trees.map(([x,y,t,r])=>({y:y+oy+TILE,draw:()=>t==='tree'?drawTree(c,x,y,r):drawRock(c,x,y,r)}))].sort((a,b)=>a.y-b.y);
 for(const e of ents)e.draw();
 // noite
 if(isNight()){c.fillStyle='rgba(8,10,40,.42)';c.fillRect(0,0,G.w,G.h);const g=c.createRadialGradient(G.w/2,G.h/2,30,G.w/2,G.h/2,260);g.addColorStop(0,'rgba(255,220,160,.18)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,G.w,G.h)}
 // radar
 for(const s of G.spawns){const dx=s.x-G.px,dy=s.y-G.py,sx=dx+G.w/2,sy=dy+G.h/2;if(sx>20&&sy>70&&sx<G.w-20&&sy<G.h-20)continue;const a=Math.atan2(dy,dx),m=Math.min((G.w/2-30)/Math.abs(Math.cos(a)||1e-6),(G.h/2-50)/Math.abs(Math.sin(a)||1e-6));const ax=G.w/2+Math.cos(a)*m,ay=G.h/2+Math.sin(a)*m+20;c.save();c.translate(ax,ay);c.rotate(a);c.fillStyle=RARITY[s.sp.rarity].color;c.globalAlpha=.85;c.beginPath();c.moveTo(12,0);c.lineTo(-6,-8);c.lineTo(-6,8);c.fill();c.restore()}
 // joystick
 if(G.joy){const {x0,y0,x,y}=G.joy,dx=x-x0,dy=y-y0,m=Math.min(54,Math.hypot(dx,dy)),a=Math.atan2(dy,dx);c.fillStyle='rgba(255,255,255,.12)';c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=2;c.beginPath();c.arc(x0,y0,58,0,7);c.fill();c.stroke();c.fillStyle='rgba(255,107,130,.85)';c.beginPath();c.arc(x0+Math.cos(a)*m,y0+Math.sin(a)*m,24,0,7);c.fill()}}
function drawTree(c,x,y,r){c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(x+24,y+42,20,7,0,0,7);c.fill();c.fillStyle='#5a3a24';c.fillRect(x+19,y+18,10,26);const g=c.createRadialGradient(x+18,y-2,4,x+24,y+6,30);g.addColorStop(0,r>.5?'#4fa65a':'#5bb06a');g.addColorStop(1,r>.5?'#1f5428':'#25602f');c.fillStyle=g;c.beginPath();c.arc(x+24,y+6,24,0,7);c.arc(x+12,y+16,15,0,7);c.arc(x+36,y+16,15,0,7);c.fill()}
function drawRock(c,x,y,r){c.fillStyle='rgba(0,0,0,.2)';c.beginPath();c.ellipse(x+24,y+40,18,6,0,0,7);c.fill();c.fillStyle='#7b7f8c';c.beginPath();c.moveTo(x+8,y+40);c.lineTo(x+12,y+18);c.lineTo(x+26,y+10);c.lineTo(x+40,y+20);c.lineTo(x+42,y+40);c.fill();c.fillStyle='#a2a6b3';c.beginPath();c.moveTo(x+14,y+20);c.lineTo(x+26,y+12);c.lineTo(x+30,y+22);c.fill()}
function drawPlayer(){const c=G.ctx,x=G.w/2,y=G.h/2,step=Math.sin(G.walk*10),moving=Math.hypot(G.vx,G.vy)>10;c.save();c.translate(x,y);c.fillStyle='rgba(0,0,0,.3)';c.beginPath();c.ellipse(0,4,13,5,0,0,7);c.fill();
 const by=moving?Math.abs(step)*-3:0;c.fillStyle='#24202c';c.fillRect(-8,-12+by,6,14-(moving?step*3:0));c.fillRect(2,-12+by,6,14+(moving?step*3:0));
 c.fillStyle='#d5455f';c.beginPath();c.roundRect(-12,-34+by,24,24,7);c.fill();c.fillStyle='#efc982';c.fillRect(-12,-18+by,24,3);
 c.fillStyle='#f5cfb0';c.beginPath();c.arc(0,-44+by,11,0,7);c.fill();c.fillStyle='#2a1a22';c.beginPath();c.arc(0,-47+by,11.5,Math.PI,0);c.fill();c.fillRect(-11.5,-47+by,4,6);
 c.fillStyle='#1a1420';const fx=G.face*3;c.fillRect(fx-4,-45+by,2.5,3);c.fillRect(fx+2,-45+by,2.5,3);
 c.fillStyle='#d5455f';c.beginPath();c.arc(-G.face*13,-24+by,5,0,7);c.fill();c.fillStyle='#f3eef1';c.beginPath();c.arc(-G.face*13,-22+by,5,0,Math.PI);c.fill();c.restore()}

function update(dt){G.t+=dt;if(G.enc){updateEncounter(dt);return}
 let ix=0,iy=0;const k=G.keys;if(k.has('a')||k.has('arrowleft'))ix--;if(k.has('d')||k.has('arrowright'))ix++;if(k.has('w')||k.has('arrowup'))iy--;if(k.has('s')||k.has('arrowdown'))iy++;
 if(G.joy){const dx=G.joy.x-G.joy.x0,dy=G.joy.y-G.joy.y0,m=Math.hypot(dx,dy);if(m>8){ix=dx/Math.max(54,m)*Math.min(1,m/54)*1.0;iy=dy/Math.max(54,m)*Math.min(1,m/54);const n=Math.hypot(ix,iy);if(n>0){ix/=Math.max(1,n);iy/=Math.max(1,n)}}}
 if(!ix&&!iy&&G.target){const dx=G.target.x-G.px,dy=G.target.y-G.py,m=Math.hypot(dx,dy);if(m<6)G.target=null;else{ix=dx/m;iy=dy/m}}
 const n=Math.hypot(ix,iy);if(n>1){ix/=n;iy/=n}const run=k.has('shift')?1.6:1,speed=210*run;
 G.vx=ix*speed;G.vy=iy*speed;if(ix)G.face=ix>0?1:-1;
 const nx=G.px+G.vx*dt,ny=G.py+G.vy*dt,free=(x,y)=>!solid(tileAt(Math.floor(x/TILE),Math.floor(y/TILE)));
 if(free(nx,G.py)&&free(nx+(ix>0?10:-10),G.py))G.px=nx;else G.target=null;if(free(G.px,ny)&&free(G.px,ny+(iy>0?6:-6)))G.py=ny;else G.target=null;
 if(n){G.walk+=dt*run;G.stepAcc+=dt*run;if(G.stepAcc>.32){G.stepAcc=0;SFX.step()}}
 spawnAround();
 for(const s of G.spawns){s.x+=Math.cos(G.t*.7+s.wander)*.15;if(Math.hypot(s.x-G.px,s.y-G.py)<34){startEncounter(s);break}
  if(!s.announced&&Math.hypot(s.x-G.px,s.y-G.py)<420){s.announced=true;if(s.sp.rarity!=='comum'){SFX.appear();showToast(`${s.shiny?'✦ ':''}${RARITY[s.sp.rarity].name} por perto!`)}}}}
function frame(now){if(!G.open)return;const dt=Math.min(.05,(now-(G.last||now))/1000);G.last=now;update(dt);drawWorld();drawEncounter();G.raf=requestAnimationFrame(frame)}

function open(){build();G.open=true;G.root.hidden=false;document.body.classList.add('cg-lock');resize();renderHud();G.last=0;cancelAnimationFrame(G.raf);G.raf=requestAnimationFrame(frame);
 const fs=G.root.requestFullscreen||G.root.webkitRequestFullscreen;if(fs&&matchMedia('(pointer:coarse)').matches)try{fs.call(G.root).catch?.(()=>{})}catch{}
 if(!G.spawns.length)G.lastSpawn=-9;setTimeout(()=>{const h=G.root.querySelector('#cgHint');h.classList.add('fade')},6000);
 if(matchMedia('(pointer:coarse)').matches)G.root.querySelector('#cgHint').textContent='Arraste o dedo para andar · toque para ir até um lugar · encoste nas criaturas'}
function close(){G.open=false;cancelAnimationFrame(G.raf);if(G.enc){G.enc=null;G.root.querySelector('#cgEnc').hidden=true}G.root.hidden=true;document.body.classList.remove('cg-lock');G.keys.clear();if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});renderCard()}

// ---------- cartão na aba ----------
function renderCard(){const box=document.getElementById('cgCard');if(!box)return;const prev=box.querySelector('.cg-card-preview');const total=caughtTotal(),sp=speciesCaught();box.querySelector('#cgCardStats').textContent=total?`${total} capturas · ${sp}/${SPECIES.length} espécies`:'Nenhuma captura ainda';
 if(prev&&!prev.dataset.drawn){prev.dataset.drawn='1';const cv=prev.querySelector('canvas'),c=cv.getContext('2d');let t=0;const showcase=['brasilho','gotinho','brotim','sombrio','faiscara','gremorinho'].map(id=>SP[id]);const loop=()=>{if(!cv.isConnected)return;t+=1/60;c.clearRect(0,0,cv.width,cv.height);showcase.forEach((s,i)=>{const x=40+i*((cv.width-80)/(showcase.length-1));drawCreature(c,s,x,cv.height/2+6,.95,t+i,false)});if(document.querySelector('[data-view="pokemon"].active')&&!G.open)requestAnimationFrame(loop);else setTimeout(()=>requestAnimationFrame(loop),400)};loop()}}
function mountCard(){const view=document.querySelector('[data-view="pokemon"]');if(!view||document.getElementById('cgCard'))return;const head=view.querySelector('.section-head');const card=el('article','panel cg-card');card.id='cgCard';
 card.innerHTML=`<div class="cg-card-copy"><span class="tag">NOVO · JOGO ORIGINAL</span><h3>Caçada Gremory</h3><p class="muted">Explore um mundo aberto em tela cheia, encontre criaturas originais e capture com a orbe. WASD e mouse no PC, joystick no celular.</p><small id="cgCardStats" class="cg-card-stats"></small><div class="cg-card-actions"><button type="button" class="btn primary" id="cgPlayBtn">▶ Jogar em tela cheia</button><button type="button" class="btn" id="cgCardDex">Coleção</button></div></div><div class="cg-card-preview"><canvas width="520" height="120" aria-hidden="true"></canvas></div>`;
 head.after(card);card.querySelector('#cgPlayBtn').onclick=open;card.querySelector('#cgCardDex').onclick=()=>{open();setTimeout(()=>{renderPanel();G.root.querySelector('#cgPanel').hidden=false},50)};renderCard()}

function init(){mountCard();loadLocal();renderCard();let tries=0;const hook=()=>{try{if(getApps().length){onAuthStateChanged(getAuth(getApp()),u=>{G.uid=u?.uid||'';loadLocal();renderCard();loadRemote().then(renderCard)});return}}catch{}if(++tries<40)setTimeout(hook,500)};hook()
 if(/[?&]cgdebug/.test(location.search))window.__cg={G,open,SPECIES,startEncounter}}
if(document.readyState==='loading')addEventListener('DOMContentLoaded',()=>setTimeout(init,400));else setTimeout(init,400);
export {SPECIES,drawCreature,open};
