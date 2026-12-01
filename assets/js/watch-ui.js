// Watch Party em clima de cinema: moldura com cortinas, plateia com os participantes,
// reações que sobem pela tela (para todos), modo "apagar as luzes" e chat por cima do vídeo.
import {getApps,getApp} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js';
import {getAuth} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js';
import {getDatabase,ref,push,query,limitToLast,onChildAdded} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';

const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const EMOJIS=['😂','❤️','😮','🔥','👏','😱','😭','💀'];
let code=null,unsub=null,readyAt=0,lastChat='';

function fb(){try{if(!getApps().length)return null;const app=getApp();return{db:getDatabase(app),auth:getAuth(app)}}catch{return null}}

function build(){
  const room=$('watchRoom'),shell=$('watchPlayerShell');if(!room||!shell||shell.dataset.cinema)return;shell.dataset.cinema='1';
  const frame=document.createElement('div');frame.className='wc-frame';
  frame.innerHTML=`<div class="wc-marquee"><span class="wc-bulbs"></span><b>GREMORY CINEMA</b><span class="wc-bulbs"></span></div>
    <div class="wc-curtain l"></div><div class="wc-curtain r"></div>`;
  shell.before(frame);frame.appendChild(shell);
  const fx=document.createElement('div');fx.className='wc-fx';fx.innerHTML='<div class="wc-float"></div><div class="wc-chatline"></div>';shell.appendChild(fx);
  const bar=document.createElement('div');bar.className='wc-bar';
  bar.innerHTML=`<div class="wc-reacts">${EMOJIS.map(e=>`<button type="button" data-react="${e}" aria-label="Reagir ${e}">${e}</button>`).join('')}</div>
    <div class="wc-tools"><button type="button" class="wc-tool" data-wc="lights" aria-pressed="false">🌙 Apagar luzes</button><button type="button" class="wc-tool" data-wc="full">⛶ Tela cheia</button></div>`;
  frame.after(bar);
  const seats=document.createElement('div');seats.className='wc-audience';seats.innerHTML='<div class="wc-row"></div>';bar.after(seats);
  bar.addEventListener('click',e=>{
    const r=e.target.closest('[data-react]');if(r){sendReaction(r.dataset.react);r.classList.remove('pop');void r.offsetWidth;r.classList.add('pop');return}
    const t=e.target.closest('[data-wc]');if(!t)return;
    if(t.dataset.wc==='lights'){const on=!document.body.classList.contains('wc-lights-off');document.body.classList.toggle('wc-lights-off',on);t.setAttribute('aria-pressed',String(on));t.textContent=on?'💡 Acender luzes':'🌙 Apagar luzes'}
    if(t.dataset.wc==='full'){const el=frame;const fs=document.fullscreenElement||document.webkitFullscreenElement;if(fs)(document.exitFullscreen||document.webkitExitFullscreen)?.call(document);else(el.requestFullscreen||el.webkitRequestFullscreen)?.call(el)?.catch?.(()=>{})}
  });
}

function seatsSync(){
  const row=document.querySelector('.wc-audience .wc-row'),list=$('watchMemberList');if(!row||!list)return;
  const people=[...list.querySelectorAll('.watch-member-item')].map(it=>({uid:it.dataset.watchMemberUid||'',img:it.querySelector('img')?.src||'',name:it.querySelector('strong')?.textContent||'',status:it.querySelector('small')?.textContent||''}));
  const key=JSON.stringify(people);if(row.dataset.key===key)return;row.dataset.key=key;
  const total=Math.max(people.length,6);
  row.innerHTML=Array.from({length:total},(_,i)=>{const p=people[i];if(!p)return'<div class="wc-seat empty"><i class="wc-chair"></i></div>';
    const voice=/voz|chamada/i.test(p.status),muted=/silenciado/i.test(p.status),live=/Transmitindo/i.test(p.status);
    return`<div class="wc-seat${voice?' voice':''}${muted?' muted':''}${live?' live':''}" data-uid="${esc(p.uid)}" style="--d:${(i%5)*.4}s"><div class="wc-head"><img src="${esc(p.img)}" alt="" loading="lazy"></div><i class="wc-chair"></i><small>${esc(p.name)}</small>${voice?'<b class="wc-mic">'+(muted?'🔇':'🎙')+'</b>':''}</div>`}).join('');
}

function sendReaction(e){
  const f=fb();if(!f||!code)return;const uid=f.auth.currentUser?.uid;if(!uid)return;
  showReaction({e,uid});
  push(ref(f.db,`watchRooms/${code}/reactions`),{uid,e,at:Date.now()}).catch(()=>{});
}
function showReaction(r){
  if(r.at&&r.uid===fb()?.auth.currentUser?.uid)return; // a minha já apareceu na hora
  const layer=document.querySelector('.wc-float');if(!layer)return;
  for(let i=0;i<3;i++){const s=document.createElement('span');s.className='wc-emoji';s.textContent=r.e;s.style.left=(8+Math.random()*84)+'%';s.style.setProperty('--x',(Math.random()*80-40)+'px');s.style.setProperty('--s',(.8+Math.random()*.7).toFixed(2));s.style.animationDelay=(i*.12)+'s';layer.appendChild(s);setTimeout(()=>s.remove(),3200)}
  const seat=document.querySelector(`.wc-seat[data-uid="${CSS.escape(r.uid)}"]`);
  if(seat){const b=document.createElement('span');b.className='wc-seat-react';b.textContent=r.e;seat.appendChild(b);setTimeout(()=>b.remove(),1600);seat.classList.remove('jump');void seat.offsetWidth;seat.classList.add('jump')}
}

function watchCode(next){
  if(next===code)return;code=next;if(unsub){try{unsub()}catch{}unsub=null}
  const f=fb();if(!code||!f)return;readyAt=Date.now()+1200;
  unsub=onChildAdded(query(ref(f.db,`watchRooms/${code}/reactions`),limitToLast(12)),s=>{const v=s.val();if(!v||Date.now()<readyAt||Date.now()-Number(v.at||0)>15000)return;showReaction(v)});
}

function chatOverlay(){
  const box=$('watchChatList'),line=document.querySelector('.wc-chatline');if(!box||!line)return;
  const lastMsg=box.querySelector('.watch-chat-message:last-of-type');if(!lastMsg)return;
  const txt=lastMsg.textContent;if(txt===lastChat)return;const first=!lastChat;lastChat=txt;if(first)return;
  const name=lastMsg.querySelector('strong')?.textContent||'',msg=lastMsg.querySelector('span')?.textContent||'';
  const b=document.createElement('div');b.className='wc-chatmsg';b.innerHTML=`<b>${esc(name)}</b> ${esc(msg)}`;line.appendChild(b);
  while(line.children.length>3)line.firstChild.remove();setTimeout(()=>{b.classList.add('out');setTimeout(()=>b.remove(),400)},5200);
}

function tick(){
  const room=$('watchRoom');const open=room&&!room.hidden;
  document.body.classList.toggle('wc-in-room',!!open);
  if(!open){document.body.classList.remove('wc-lights-off');watchCode(null);return}
  build();seatsSync();chatOverlay();
  const c=String($('watchCode')?.textContent||'').trim();watchCode(/^[A-Z0-9]{4,10}$/.test(c)?c:null);
}
function boot(){
  const room=$('watchRoom');if(!room)return;
  const mo=new MutationObserver(()=>{clearTimeout(boot.t);boot.t=setTimeout(tick,60)});
  mo.observe(room,{attributes:true,attributeFilter:['hidden']});
  for(const id of ['watchMemberList','watchChatList','watchCode'])if($(id))mo.observe($(id),{childList:true,subtree:true,characterData:true});
  tick();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
