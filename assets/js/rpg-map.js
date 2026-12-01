// Mesa de RPG: mapa em grade com fichas arrastáveis, marcação (ping) e dados animados.
import {getApps,getApp} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,onChildAdded,set,update,remove,query,limitToLast} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';

const COLORS=['#d5455f','#efc982','#66e8e0','#8fd16a','#b363ff','#ff8a3c','#6ea6ff','#f2f2f2'];
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

let db=null,auth=null,uid=null,code=null,room=null,unsubs=[],els=null,mapData={settings:{},tokens:{},ping:{}},selected=null,drag=null,rollsReadyAt=0;

function firebase(){
  if(db)return true;
  try{if(!getApps().length)return false;const app=getApp();db=getDatabase(app);auth=getAuth(app);onAuthStateChanged(auth,u=>{uid=u?.uid||null});uid=auth.currentUser?.uid||null;return true}catch{return false}
}
const isMaster=()=>!!uid&&room?.meta?.ownerUid===uid;
const isMember=()=>!!uid&&!!room?.members?.[uid];
const settings=()=>({cols:16,rows:10,grid:true,bg:'',...(mapData.settings||{})});
const canMove=t=>isMaster()||(t&&t.owner===uid);

function build(){
  const center=document.querySelector('#rpgTable .table-center');
  if(!center||center.querySelector('.rm-tabs'))return;
  const tabs=document.createElement('div');tabs.className='rm-tabs';
  tabs.innerHTML='<button type="button" class="rm-tab active" data-rm="scene">✦ Cena</button><button type="button" class="rm-tab" data-rm="map">▦ Mapa</button>';
  const wrap=document.createElement('div');wrap.className='rm-map-wrap';wrap.hidden=true;
  wrap.innerHTML=`
    <div class="rm-toolbar">
      <button type="button" class="mini-btn" data-rm-act="me">Colocar minha ficha</button>
      <button type="button" class="mini-btn rm-master" data-rm-act="npc">+ Criatura</button>
      <button type="button" class="mini-btn rm-master" data-rm-act="bg">Fundo</button>
      <button type="button" class="mini-btn rm-master" data-rm-act="grid">Grade</button>
      <button type="button" class="mini-btn rm-master" data-rm-act="size">Tamanho</button>
      <button type="button" class="mini-btn rm-master danger-text" data-rm-act="clear">Limpar</button>
      <small class="rm-hint">Arraste as fichas • toque duplo marca um ponto</small>
    </div>
    <div class="rm-board" tabindex="0"><div class="rm-bg"></div><div class="rm-grid"></div><div class="rm-layer"></div></div>
    <div class="rm-pop" hidden></div>`;
  const scene=center.querySelector('.scene-card');
  center.insertBefore(tabs,center.querySelector('.scene-toolbar')||scene);
  scene.after(wrap);
  els={center,tabs,wrap,board:wrap.querySelector('.rm-board'),bg:wrap.querySelector('.rm-bg'),grid:wrap.querySelector('.rm-grid'),layer:wrap.querySelector('.rm-layer'),pop:wrap.querySelector('.rm-pop')};
  tabs.addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(b)showTab(b.dataset.rm)});
  wrap.querySelector('.rm-toolbar').addEventListener('click',onTool);
  els.board.addEventListener('pointerdown',onDown);
  els.board.addEventListener('dblclick',onPing);
  let lastTap=0;els.board.addEventListener('pointerup',e=>{if(e.pointerType!=='touch')return;const n=Date.now();if(n-lastTap<300&&!drag)onPing(e);lastTap=n});
  document.addEventListener('pointerdown',e=>{if(els.pop.hidden)return;if(!e.target.closest('.rm-pop')&&!e.target.closest('.rm-token'))closePop()});
  new ResizeObserver(()=>render()).observe(els.board);
}
function showTab(which){
  if(!els)return;
  els.tabs.querySelectorAll('.rm-tab').forEach(b=>b.classList.toggle('active',b.dataset.rm===which));
  const map=which==='map';
  els.wrap.hidden=!map;
  els.center.querySelector('.scene-card').hidden=map;
  els.center.querySelector('.scene-toolbar')?.toggleAttribute('hidden',map);
  els.center.classList.toggle('rm-map-mode',map);
  if(map)render();
}

function watchRoom(next){
  if(next===code)return;
  unsubs.forEach(f=>{try{f()}catch{}});unsubs=[];code=next;room=null;mapData={settings:{},tokens:{},ping:{}};closePop();
  if(!code||!firebase())return;
  build();showTab('scene');
  unsubs.push(onValue(ref(db,`rpgRooms/${code}/meta`),s=>{room={...(room||{}),meta:s.val()||{}};render()}));
  unsubs.push(onValue(ref(db,`rpgRooms/${code}/members`),s=>{room={...(room||{}),members:s.val()||{}};render()}));
  unsubs.push(onValue(ref(db,`rpgRooms/${code}/characters`),s=>{room={...(room||{}),characters:s.val()||{}}}));
  unsubs.push(onValue(ref(db,`rpgRooms/${code}/scene`),s=>{room={...(room||{}),scene:s.val()||{}};render()}));
  unsubs.push(onValue(ref(db,`rpgRooms/${code}/map`),s=>{const v=s.val()||{};const prevPing=mapData.ping||{};mapData={settings:v.settings||{},tokens:v.tokens||{},ping:v.ping||{}};render();showPings(prevPing)}));
  rollsReadyAt=Date.now()+1500;
  unsubs.push(onChildAdded(query(ref(db,`rpgRooms/${code}/rolls`),limitToLast(1)),s=>{if(Date.now()>rollsReadyAt)animateRoll(s.val()||{})}));
}

function render(){
  if(!els||els.wrap.hidden)return;
  const st=settings();
  els.wrap.classList.toggle('is-master',isMaster());
  els.board.style.aspectRatio=`${st.cols} / ${st.rows}`;
  const bg=st.bg||room?.scene?.image||'';
  els.bg.style.backgroundImage=bg?`url("${String(bg).replace(/"/g,'%22')}")`:'';
  els.bg.classList.toggle('empty',!bg);
  els.grid.hidden=st.grid===false;
  els.grid.style.backgroundSize=`${100/st.cols}% ${100/st.rows}%`;
  const seen=new Set();
  for(const [id,t] of Object.entries(mapData.tokens||{})){
    seen.add(id);
    let n=els.layer.querySelector(`[data-tid="${CSS.escape(id)}"]`);
    if(!n){n=document.createElement('div');n.className='rm-token rm-enter';n.dataset.tid=id;els.layer.appendChild(n);setTimeout(()=>n.classList.remove('rm-enter'),400)}
    const size=clamp(Number(t.size)||1,1,4);
    if(!(drag&&drag.id===id)){n.style.left=`${(Number(t.x)||0)/st.cols*100}%`;n.style.top=`${(Number(t.y)||0)/st.rows*100}%`}
    n.style.width=`${size/st.cols*100}%`;n.style.height=`${size/st.rows*100}%`;
    n.style.setProperty('--tc',t.color||COLORS[0]);
    const hp=Number(t.maxHp)>0?clamp(Number(t.hp)/Number(t.maxHp),0,1):null;
    const key=[t.img,t.label,t.hp,t.maxHp,t.owner].join('|');
    if(n.dataset.key!==key){
      n.dataset.key=key;
      n.innerHTML=`<div class="rm-disc">${t.img?`<img src="${esc(t.img)}" alt="" draggable="false">`:`<b>${esc(String(t.label||'?').trim().slice(0,2).toUpperCase())}</b>`}</div>${hp!==null?`<i class="rm-hp" style="--hp:${hp}" data-low="${hp<=.3}"></i>`:''}<span class="rm-name">${esc(t.label||'Ficha')}</span>`;
    }
    n.classList.toggle('mine',t.owner===uid);
    n.classList.toggle('movable',canMove(t));
    n.classList.toggle('selected',selected===id);
    n.classList.toggle('down',hp===0);
  }
  els.layer.querySelectorAll('.rm-token').forEach(n=>{if(!seen.has(n.dataset.tid)){n.classList.add('rm-leave');setTimeout(()=>n.remove(),250)}});
  if(selected&&!mapData.tokens?.[selected])closePop();
}

function cellFromEvent(e){
  const r=els.board.getBoundingClientRect(),st=settings();
  return{x:clamp((e.clientX-r.left)/r.width*st.cols,0,st.cols),y:clamp((e.clientY-r.top)/r.height*st.rows,0,st.rows),r};
}
function onDown(e){
  const n=e.target.closest('.rm-token');if(!n)return;
  const id=n.dataset.tid,t=mapData.tokens?.[id];if(!t)return;
  e.preventDefault();
  if(!canMove(t)){openPop(id,n);return}
  const st=settings(),c=cellFromEvent(e);
  drag={id,n,ox:c.x-(Number(t.x)||0),oy:c.y-(Number(t.y)||0),moved:false,sx:e.clientX,sy:e.clientY};
  n.setPointerCapture(e.pointerId);n.classList.add('dragging');
  const move=ev=>{
    if(!drag)return;
    if(Math.hypot(ev.clientX-drag.sx,ev.clientY-drag.sy)>6)drag.moved=true;
    if(!drag.moved)return;
    const p=cellFromEvent(ev),size=clamp(Number(t.size)||1,1,4);
    n.style.left=`${clamp(p.x-drag.ox,0,st.cols-size)/st.cols*100}%`;
    n.style.top=`${clamp(p.y-drag.oy,0,st.rows-size)/st.rows*100}%`;
  };
  const up=ev=>{
    n.removeEventListener('pointermove',move);n.removeEventListener('pointerup',up);n.removeEventListener('pointercancel',up);
    n.classList.remove('dragging');
    const d=drag;drag=null;if(!d)return;
    if(!d.moved){openPop(id,n);return}
    const p=cellFromEvent(ev),size=clamp(Number(t.size)||1,1,4);
    const x=Math.round(clamp(p.x-d.ox,0,st.cols-size)),y=Math.round(clamp(p.y-d.oy,0,st.rows-size));
    n.style.left=`${x/st.cols*100}%`;n.style.top=`${y/st.rows*100}%`;
    n.classList.add('rm-land');setTimeout(()=>n.classList.remove('rm-land'),300);
    navigator.vibrate?.(8);window.GremoryApp?.vibrate?.(12);
    update(ref(db,`rpgRooms/${code}/map/tokens/${id}`),{x,y,movedAt:Date.now()}).catch(err=>{toast(err);render()});
  };
  n.addEventListener('pointermove',move);n.addEventListener('pointerup',up);n.addEventListener('pointercancel',up);
}

function openPop(id,n){
  const t=mapData.tokens?.[id];if(!t)return;selected=id;render();
  const edit=canMove(t);
  els.pop.innerHTML=`<header><b>${esc(t.label||'Ficha')}</b>${Number(t.maxHp)>0?`<small>PV ${Number(t.hp)||0}/${Number(t.maxHp)}</small>`:''}</header>
    ${edit&&Number(t.maxHp)>0?`<div class="rm-pop-row"><button type="button" data-hp="-5">−5</button><button type="button" data-hp="-1">−1</button><button type="button" data-hp="1">+1</button><button type="button" data-hp="5">+5</button></div>`:''}
    ${edit?`<div class="rm-pop-row colors">${COLORS.map(c=>`<button type="button" data-color="${c}" style="--c:${c}" aria-label="Cor"></button>`).join('')}</div>
    <div class="rm-pop-row"><button type="button" data-pop="rename">Renomear</button><button type="button" data-pop="grow">Tamanho ${clamp(Number(t.size)||1,1,4)}</button>${isMaster()||t.owner===uid?'<button type="button" data-pop="del" class="danger">Remover</button>':''}</div>`:'<small class="muted">Só o mestre ou o dono move esta ficha.</small>'}`;
  els.pop.hidden=false;
  const br=els.board.getBoundingClientRect(),nr=n.getBoundingClientRect(),wr=els.wrap.getBoundingClientRect();
  const left=clamp(nr.left-wr.left+nr.width/2-110,4,wr.width-224),top=nr.bottom-wr.top+8;
  els.pop.style.left=`${left}px`;els.pop.style.top=`${Math.min(top,br.bottom-wr.top-10)}px`;
  els.pop.onclick=async e=>{
    const b=e.target.closest('button');if(!b)return;const path=`rpgRooms/${code}/map/tokens/${id}`;const cur=mapData.tokens?.[id]||{};
    try{
      if(b.dataset.hp){const hp=clamp((Number(cur.hp)||0)+Number(b.dataset.hp),0,Number(cur.maxHp)||999);await update(ref(db,path),{hp});openPop(id,n)}
      else if(b.dataset.color){await update(ref(db,path),{color:b.dataset.color})}
      else if(b.dataset.pop==='rename'){const v=prompt('Nome da ficha',cur.label||'');if(v!==null)await update(ref(db,path),{label:v.trim().slice(0,24)||'Ficha'});closePop()}
      else if(b.dataset.pop==='grow'){const s=(clamp(Number(cur.size)||1,1,4)%3)+1;await update(ref(db,path),{size:s});openPop(id,n)}
      else if(b.dataset.pop==='del'){if(confirm(`Remover "${cur.label||'Ficha'}" do mapa?`)){await remove(ref(db,path));closePop()}}
    }catch(err){toast(err)}
  };
}
function closePop(){if(!els)return;els.pop.hidden=true;els.pop.onclick=null;if(selected){selected=null;render()}}

function freeCell(){
  const st=settings(),used=new Set(Object.values(mapData.tokens||{}).map(t=>`${t.x},${t.y}`));
  for(let y=Math.floor(st.rows/2);y<st.rows;y++)for(let x=1;x<st.cols-1;x++)if(!used.has(`${x},${y}`))return{x,y};
  return{x:0,y:0};
}
async function onTool(e){
  const b=e.target.closest('[data-rm-act]');if(!b||!code||!db)return;
  const act=b.dataset.rm_act||b.dataset.rmAct,base=`rpgRooms/${code}/map`,st=settings();
  try{
    if(act==='me'){
      if(!isMember())return toast('Entre na mesa primeiro.');
      const ch=room?.characters?.[uid]||{},m=room?.members?.[uid]||{},cur=mapData.tokens?.[uid];
      const pos=cur?{x:cur.x,y:cur.y}:freeCell();
      await set(ref(db,`${base}/tokens/${uid}`),{owner:uid,label:String(ch.name||ch.playerName||m.name||'Herói').slice(0,24),img:String(ch.playerAvatar||m.avatar||'').slice(0,2000),color:cur?.color||COLORS[Object.keys(mapData.tokens||{}).length%COLORS.length],hp:Number(ch.hp??10),maxHp:Number(ch.maxHp??10),size:cur?.size||1,x:pos.x,y:pos.y,movedAt:Date.now()});
      showTab('map');toast(cur?'Sua ficha foi atualizada.':'Sua ficha entrou no mapa.');
    }else if(act==='npc'){
      if(!isMaster())return;
      const label=prompt('Nome da criatura','Goblin');if(label===null)return;
      const maxHp=Number(prompt('Pontos de vida (0 = sem barra)','7'))||0;
      const id='npc_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),pos=freeCell();
      await set(ref(db,`${base}/tokens/${id}`),{owner:uid,npc:true,label:label.trim().slice(0,24)||'Criatura',img:'',color:'#d5455f',hp:maxHp,maxHp,size:1,x:pos.x,y:pos.y,movedAt:Date.now()});
    }else if(act==='bg'){
      if(!isMaster())return;
      const v=prompt('Link da imagem do mapa (vazio = usar a imagem da cena)',st.bg||'');if(v===null)return;
      const url=v.trim();if(url&&!/^https:\/\//i.test(url))return toast('Use um link que comece com https://');
      await update(ref(db,`${base}/settings`),{bg:url.slice(0,2000)});
    }else if(act==='grid'){
      if(!isMaster())return;await update(ref(db,`${base}/settings`),{grid:st.grid===false});
    }else if(act==='size'){
      if(!isMaster())return;
      const v=prompt('Tamanho da grade (colunas x linhas)',`${st.cols}x${st.rows}`);if(!v)return;
      const m=v.toLowerCase().match(/(\d+)\s*[x×*]\s*(\d+)/);if(!m)return toast('Use algo como 16x10.');
      await update(ref(db,`${base}/settings`),{cols:clamp(Number(m[1]),4,40),rows:clamp(Number(m[2]),4,30)});
    }else if(act==='clear'){
      if(!isMaster())return;if(!confirm('Tirar todas as fichas do mapa?'))return;await remove(ref(db,`${base}/tokens`));
    }
  }catch(err){toast(err)}
}

function onPing(e){
  if(!code||!db||!isMember()||e.target.closest('.rm-token'))return;
  const c=cellFromEvent(e),me=mapData.tokens?.[uid];
  set(ref(db,`rpgRooms/${code}/map/ping/${uid}`),{x:Math.round(c.x*100)/100,y:Math.round(c.y*100)/100,at:Date.now(),color:me?.color||'#efc982'}).catch(()=>{});
}
function showPings(prev){
  if(!els)return;const st=settings();
  for(const [who,p] of Object.entries(mapData.ping||{})){
    if(!p||prev?.[who]?.at===p.at||Date.now()-Number(p.at)>6000)continue;
    const d=document.createElement('div');d.className='rm-ping';d.style.left=`${p.x/st.cols*100}%`;d.style.top=`${p.y/st.rows*100}%`;d.style.setProperty('--pc',p.color||'#efc982');
    els.layer.appendChild(d);setTimeout(()=>d.remove(),1600);
  }
}

// Dado animado para cada rolagem nova da mesa.
let rollQueue=Promise.resolve();
function animateRoll(r){
  if(!r||r.total===undefined)return;
  rollQueue=rollQueue.then(()=>new Promise(done=>{
    const host=document.querySelector('#rpgTable');if(!host||host.hidden)return done();
    const sides=Number(String(r.formula||'').match(/d(\d+)/)?.[1])||20;
    const nat=Array.isArray(r.rolls)&&r.rolls.length===1&&sides===20?r.rolls[0]:(/d20/.test(r.formula||'')?Number(String(r.detail||'').match(/d20\s+(\d+)/)?.[1]):null);
    const crit=nat===20,fumble=nat===1;
    const o=document.createElement('div');o.className='rm-roll'+(crit?' crit':'')+(fumble?' fumble':'');
    o.innerHTML=`<div class="rm-die" data-sides="${sides}"><span>${sides}</span></div><div class="rm-roll-info"><b class="rm-total">?</b><small>${esc(r.name||'Jogador')} • ${esc(r.label||r.formula||'')}</small>${crit?'<em>CRÍTICO!</em>':fumble?'<em>FALHA CRÍTICA</em>':''}</div>`;
    document.body.appendChild(o);
    const tot=o.querySelector('.rm-total'),die=o.querySelector('.rm-die span');
    let i=0;const spin=setInterval(()=>{const v=1+Math.floor(Math.random()*sides);die.textContent=v;tot.textContent=v;if(++i>9){clearInterval(spin);die.textContent=nat||r.total;tot.textContent=r.total;o.classList.add('done');if(crit||fumble)window.GremoryApp?.vibrate?.(crit?120:60)}},70);
    setTimeout(()=>{o.classList.add('out');setTimeout(()=>{o.remove();done()},300)},2300);
  }));
}

function toast(err){
  const msg=typeof err==='string'?err:/permission/i.test(String(err?.message||err))?'Sem permissão. O dono do site precisa publicar as regras novas do Firebase.':'Não deu certo agora. Tente de novo.';
  const t=document.createElement('div');t.className='rm-toast';t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),3200);
}

function tick(){
  const table=$('rpgTable');
  const c=table&&!table.hidden?String($('tableCode')?.textContent||'').trim():'';
  watchRoom(/^[A-Z0-9]{4,10}$/.test(c)?c:null);
}
function boot(){
  const table=$('rpgTable');if(!table)return;
  new MutationObserver(tick).observe(table,{attributes:true,attributeFilter:['hidden']});
  const codeEl=$('tableCode');if(codeEl)new MutationObserver(tick).observe(codeEl,{childList:true,characterData:true,subtree:true});
  tick();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
