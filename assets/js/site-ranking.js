// Ranking dos jogadores do site (06/12).
// As vitórias ficam salvas no perfil pela Charlotte (bot), que também posta o
// TOP no grupo de ranking do WhatsApp. Jogos que rodam no navegador
// (Street Chaves, Corrida, Sanatório) avisam a vitória por aqui; Jogo da Velha,
// 21, Forca e Duelo Pokémon já são conferidos direto pelo bot.
import {getApps,getApp,initializeApp} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,set,push} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';

const cfg={apiKey:'AIzaSyAs0NwqCy8sDpzICUasrRGyh--PNq-RO84',authDomain:'gremory-e4313.firebaseapp.com',databaseURL:'https://gremory-e4313-default-rtdb.firebaseio.com',projectId:'gremory-e4313',storageBucket:'gremory-e4313.firebasestorage.app'};
const app=getApps().length?getApp():initializeApp(cfg),auth=getAuth(app),db=getDatabase(app);

export const GAME_LABELS={street_chaves:'🥊 Street Chaves',corrida:'🏎️ Gremory Racing',sanatorio:'🏥 Sanatório',velha:'⭕ Jogo da Velha',blackjack:'🃏 21',forca:'🔤 Forca',pokemon:'⚔️ Duelo Pokémon'};

function bridge(type,data={},timeout=25000){
  return new Promise(async(resolve,reject)=>{
    const u=auth.currentUser?.uid;if(!u)return reject(new Error('Entre na sua conta para pontuar no ranking.'));
    const jr=push(ref(db,`siteBridgeJobs/${u}`)),rr=ref(db,`siteBridgeResults/${u}/${jr.key}`);
    let done=false,off=null;
    const finish=(err,val)=>{if(done)return;done=true;clearTimeout(timer);try{off?.()}catch{}err?reject(err):resolve(val)};
    const timer=setTimeout(()=>finish(new Error('A Charlotte está fora do ar agora; a vitória fica na fila e conta quando ela voltar.')),timeout);
    off=onValue(rr,s=>{if(!s.exists())return;const v=s.val();finish(v.ok===false?new Error(v.error||'Falha no servidor.'):null,v)});
    try{await set(jr,{type,...data,createdAt:Date.now()})}catch(e){finish(e)}
  });
}

function toast(msg){const root=document.getElementById('toastRoot');if(!root)return;const el=document.createElement('div');el.className='toast';el.textContent=String(msg||'');root.appendChild(el);setTimeout(()=>el.remove(),4200)}

// Avisa uma vitória. Não trava o jogo: roda em segundo plano e mostra um aviso.
export function reportWin(game,{detail='',matchKey=''}={}){
  if(!GAME_LABELS[game])return Promise.resolve(null);
  if(!auth.currentUser){toast('Entre na sua conta para suas vitórias contarem no ranking.');return Promise.resolve(null)}
  return bridge('game_win',{game,detail:String(detail).slice(0,80),...(matchKey?{matchKey:String(matchKey).replace(/[^A-Za-z0-9_-]/g,'').slice(0,60)}:{})})
    .then(r=>{if(r?.counted){const pos=r.ranking?.me?.position;toast(`🏆 Vitória salva no seu perfil! ${r.wins} no total${pos?` • #${pos} no ranking`:''}`)}return r})
    .catch(e=>{console.warn('[RANKING]',e?.message||e);return null});
}

export function getRanking(uid='',limit=10){return bridge('game_ranking',{...(uid?{uid}:{}),limit})}

function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const medal=i=>['🥇','🥈','🥉'][i]||`#${i+1}`;

// Caixa "Ranking dos jogos" (perfil e aba Jogos).
export async function renderRankingBox(box,{uid='',limit=10}={}){
  if(!box)return;
  box.innerHTML='<div class="sr-loading">Carregando ranking…</div>';
  try{
    const r=await getRanking(uid,limit),me=r.me||{},games=Object.entries(me.games||{}).sort((a,b)=>b[1]-a[1]);
    const mine=uid&&uid!==auth.currentUser?.uid?'Vitórias':'Suas vitórias';
    box.innerHTML=`
      <div class="sr-me"><div><small>${mine}</small><strong>${Number(me.wins||0)}</strong></div><div><small>Posição</small><strong>${me.position?`#${me.position}`:'—'}</strong></div><div><small>Jogadores</small><strong>${Number(r.players||0)}</strong></div></div>
      ${games.length?`<div class="sr-games">${games.map(([g,n])=>`<span>${esc(GAME_LABELS[g]||g)} <b>${n}</b></span>`).join('')}</div>`:'<p class="sr-empty">Ainda sem vitórias. Ganhe uma partida para entrar no ranking!</p>'}
      <ol class="sr-top">${(r.top||[]).map((u,i)=>`<li class="${u.uid===auth.currentUser?.uid?'me':''}"><span class="sr-pos">${medal(i)}</span><span class="sr-name">${esc(u.name)}</span><span class="sr-wins">${u.wins} ${u.wins===1?'vitória':'vitórias'}</span></li>`).join('')||'<li class="sr-empty">Ninguém pontuou ainda.</li>'}</ol>`;
  }catch(e){box.innerHTML=`<p class="sr-empty">${esc(e?.message||'Não deu para carregar o ranking agora.')}</p>`}
}

// Atualiza as caixas quando a pessoa abre a aba Jogos ou o próprio perfil.
const lastLoad={};
function refresh(id,opts,force=false){
  const box=document.getElementById(id);if(!box)return;
  if(!auth.currentUser){box.innerHTML='<p class="sr-empty">Entre na sua conta para ver o ranking e salvar suas vitórias.</p>';return}
  if(!force&&Date.now()-(lastLoad[id]||0)<20000)return;
  lastLoad[id]=Date.now();renderRankingBox(box,opts);
}
const refreshGames=(force)=>refresh('gameRankingBox',{limit:10},force);
const refreshProfile=(force)=>refresh('profileRankingBox',{uid:auth.currentUser?.uid,limit:3},force);
document.addEventListener('click',e=>{
  const t=e.target instanceof Element?e.target:null;if(!t)return;
  if(t.closest('#gameRankingRefresh'))return refreshGames(true);
  if(t.closest('[data-route="games"]'))setTimeout(()=>refreshGames(),60);
  if(t.closest('#sideAccountBtn,[data-drawer-pane="profile"],[data-pane-btn="profile"]'))setTimeout(()=>refreshProfile(),60);
});
addEventListener('hashchange',()=>{if(location.hash.startsWith('#games'))refreshGames()});
onAuthStateChanged(auth,()=>{lastLoad.gameRankingBox=lastLoad.profileRankingBox=0;refreshGames(true);refreshProfile(true)});

window.gremoryReportWin=reportWin;
window.gremoryRenderGameRanking=renderRankingBox;
