import { deadline } from './upload-flow.js';
import { saveDatabaseImage, mediaError, installImageResolver, mediaPath } from './database-media.js';
import { createScreenAwake, setAudioMode, replaceMicrophone } from './watch-device.js';
import { mountCine, mountHomeCine } from './cine.js?v=20261222-01';
import { bindRedeflixSearch, redeflixPlayerUrl, parseVidSrcPlayer, readVidSrcEvent, VIDSRC_ORIGIN } from './watch-redeflix.js?v=20261204-nome';
import { profileDetails, safeProfileUrl } from './profile-details.js';
import { initCommunity } from './community.js?v=20261129-mo-01';
import { NEW_CATALOG, ambientKind, ambientLayer, decorateProfile, bubbleClass, initLoja } from './loja.js?v=20261222-01';
import { initShop } from './shop.js?v=20261204-s01';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js';
import {
  getAuth, onAuthStateChanged, setPersistence, browserLocalPersistence, inMemoryPersistence,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail,
  signOut, updateProfile, sendEmailVerification
} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js';
import {
  getDatabase, ref, get, set, update, push, onValue, remove, onDisconnect, query, orderByChild, limitToLast, runTransaction
} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';

const firebaseConfig = {
  apiKey: 'AIzaSyAs0NwqCy8sDpzICUasrRGyh--PNq-RO84',
  authDomain: 'gremory-e4313.firebaseapp.com',
  databaseURL: 'https://gremory-e4313-default-rtdb.firebaseio.com',
  projectId: 'gremory-e4313',
  storageBucket: 'gremory-e4313.firebasestorage.app',
  messagingSenderId: '33477938304',
  appId: '1:33477938304:web:83f29ce0e35dc79ff06a65',
  measurementId: 'G-6Q9KFT1CC5'
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const $ = (id) => document.getElementById(id);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const DEFAULT_AVATAR = '/assets/img/profile.jpg';
const WHATSAPP_NUMBER = '5521979325525';
const ADMIN_EMAIL = 'losermodder@gmail.com';
const USERNAME_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const CHARLOTTE_MUSIC_AVATAR = '/assets/img/profile.jpg';
let RTC_CONFIG={iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]};

const state = {
  user:null, profile:null, privateData:null, route:'home', gameId:'',
  webTeam:{}, charlottePublic:null, charlottePublicState:'loading', charlottePublicError:'', charlotteSync:null, siteWallet:null, siteProgress:null,
  friends:{}, requests:{}, directory:{},
  downloadService:'tiktok', lastDownloadInput:'',
  roomCode:null, room:null, roomUnsubs:[],
  userUnsubs:[], duel:null, duelUnsub:null,
  bridgeResults:{}, siteInventory:{}, siteCustomization:{}, storeCatalog:{},
  teamDraft:[], pokemonEncounter:null, pokemonHealing:{}, pokemonAudio:{encounterId:'',resultId:''}, siteRaid:null, siteRaidConfig:{},
  ttt:{game:null,unsub:null,index:{},lastResultId:'',seenActiveIds:new Set()},
  blackjack:{game:null,private:null,unsub:null,privateUnsub:null,index:{},seenActiveIds:new Set()},
  hangman:{game:null,unsub:null,index:{},seenActiveIds:new Set()},
  siteGameChallenges:{},siteGameChallengeSeen:new Set(),
  duelSeenActiveIds:new Set(),
  notificationFilter:'team',
  browserNotificationLastAt:0,
  admin:{reports:{},updates:{},directory:{},bans:{},selectedUid:'',supportChats:{},supportSelectedUid:'',supportUnsub:null,backupStatus:{}},
  tinder:{current:null,seen:[]},updates:{},notifications:{},notificationDismissed:{},ban:null,supportChat:{messages:{}},
  watchCode:null,watchRoom:null,watchUnsubs:[],watchApplying:false,
  watchRtc:{joined:false,audioJoined:false,localStream:null,screenStream:null,screenSource:'',localFileVideo:null,localFileUrl:'',localFileName:'',localFileAudioCtx:null,localFileAudioSource:null,localFileAudioDest:null,localFileAudioGain:null,localFileAudioLimiter:null,screenVolume:Number(localStorage.getItem('gremory:watchScreenVolume')||150),localFileTransmitGainPct:Number(localStorage.getItem('gremory:watchTransmitGain')||150),fullscreenUiTimer:null,peers:new Map(),remoteStreams:new Map(),remoteVoiceStreams:new Map(),remoteScreenStreams:new Map(),screenOutPeers:new Map(),screenInPeers:new Map(),screenOutCandidates:new Map(),screenInCandidates:new Map(),screenOfferAt:new Map(),screenOfferLocks:new Set(),processed:new Set(),pendingCandidates:new Map(),presenceUnsub:null,inboxUnsub:null,disconnectRef:null,micEnabled:true,activeScreenUid:null,screenSharers:new Set(),presence:{},screenRetry:new Map(),makingOffer:new Set(),screenSoundMuted:false,mutedPeers:new Set(),peerVolumes:new Map(),autoVoiceCode:'',autoVoicePending:false},
  watchYoutube:{lastTime:0,lastState:-1,lastPublishAt:0},
  watchMusic:{currentId:'',volume:Number(localStorage.getItem('gremory:watchMusicVolume')||65),muted:localStorage.getItem('gremory:watchMusicMuted')==='1',engineReady:false,lastAdvanceId:'',adding:false,currentTime:0,lastClockSync:0,endedId:''},
  rtc:{joined:false,localStream:null,screenStream:null,peers:new Map(),remoteStreams:new Map(),processed:new Set(),presenceUnsub:null,inboxUnsub:null,disconnectRef:null,micEnabled:true},premiumPoll:null,
  gameRealtimePoll:null,gameRealtimeSyncing:false
};

const imageResolver=installImageResolver({read:async path=>(await get(ref(db,path))).val(),isSignedIn:()=>!!state.user});

function toast(message, ms=3300){
  const root=$('toastRoot'); if(!root) return;
  const el=document.createElement('div'); el.className='toast'; el.textContent=String(message||''); root.appendChild(el);
  setTimeout(()=>el.remove(),ms);
}
function openModal(id){const m=$(id);if(!m)return;m.classList.add('open');m.setAttribute('aria-hidden','false')}
function closeModal(id){const m=$(id);if(!m)return;m.classList.remove('open');m.setAttribute('aria-hidden','true')}
function setDrawerPane(pane='profile'){document.querySelectorAll('[data-drawer-pane]').forEach(b=>{const on=b.dataset.drawerPane===pane;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on))});document.querySelectorAll('#profileForm [data-pane]').forEach(el=>{el.hidden=el.dataset.pane!==pane});const card=$('accountDrawerCard');if(card)card.dataset.pane=pane;if($('drawerTitle'))$('drawerTitle').textContent=pane==='settings'?'Configurações':'Meu perfil'}
function safeBannerUrl(v){const s=String(v||'').trim();if(mediaPath(s))return s;try{const u=new URL(s);return u.protocol==='https:'?u.href:''}catch{return''}}
function showBannerPreview(url){const img=$('profileBannerPreview');if(!img)return;const u=safeBannerUrl(url);img.hidden=!u;if(u)img.src=u;else img.removeAttribute('src');$('profileOwnCover')?.classList.toggle('has-banner',!!u)}
function setDrawer(open){const d=$('accountDrawer');if(!d)return;d.classList.toggle('open',!!open);d.setAttribute('aria-hidden',open?'false':'true')}
function escText(v){return String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))}
function formatNumber(v){return new Intl.NumberFormat('pt-BR').format(Number(v||0))}
function displayName(){return state.profile?.nome||state.user?.displayName||state.user?.email?.split('@')[0]||'Usuário'}
function isSiteAdmin(){return String(state.user?.email||'').trim().toLowerCase()===ADMIN_EMAIL}
function normalizeUsername(v=''){return String(v||'').trim().toLowerCase().replace(/^@+/,'')}
function validUsername(v=''){return /^[a-z][a-z0-9_]{2,19}$/.test(normalizeUsername(v))}
function usernameLabel(p=state.profile){const u=normalizeUsername(p?.username||'');return u?`@${u}`:'@sem_usuario'}
function usernameCooldownRemaining(p=state.profile){
  const at=Number(p?.usernameChangedAt||0);if(!at)return 0;
  return Math.max(0,USERNAME_COOLDOWN_MS-(Date.now()-at));
}
if('serviceWorker' in navigator){const hadSw=!!navigator.serviceWorker.controller;let swReloaded=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadSw&&!swReloaded){swReloaded=true;location.reload()}});window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').then(reg=>reg.update().catch(()=>{})).catch(()=>{}),{once:true})}

function formatCooldown(ms){
  if(ms<=0)return'Você pode alterar agora.';
  const d=Math.ceil(ms/86400000);return `Você poderá trocar novamente em ${d} dia${d===1?'':'s'}.`;
}
function renderAdminAccess(){
  const ok=isSiteAdmin();
  if($('adminNavBtn'))$('adminNavBtn').hidden=!ok;
  if($('adminDrawerBtn'))$('adminDrawerBtn').hidden=!ok;
  if($('mobileAdminBtn'))$('mobileAdminBtn').hidden=!ok;
  if($('siteRaidAdmin'))$('siteRaidAdmin').hidden=!ok;
}

function avatarFor(p=state.profile){return p?.avatar||state.user?.photoURL||DEFAULT_AVATAR}
function nowIso(){return new Date().toISOString()}
function shortDate(v){try{return new Date(v).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit'})}catch{return'—'}}
function shortDateTime(v){try{return new Date(v).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}catch{return'—'}}
function randomCode(len=6){const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const a=new Uint8Array(len);crypto.getRandomValues(a);return [...a].map(x=>alphabet[x%alphabet.length]).join('')}
function wa(command){window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(command)}`,'_blank','noopener,noreferrer')}
function clearUnsubs(list){list.splice(0).forEach(fn=>{try{fn()}catch{}})}
function permissionMessage(err, fallback='Não foi possível concluir essa ação.'){
  const txt=String(err?.code||err?.message||err||'').toLowerCase();
  if(txt.includes('permission_denied')||txt.includes('permission denied')) return 'Não foi possível concluir essa ação agora.';
  return fallback;
}

function withTimeout(promise, ms=15000, code='TIMEOUT'){
  let timer;
  return Promise.race([
    Promise.resolve(promise).finally(()=>clearTimeout(timer)),
    new Promise((_,reject)=>{timer=setTimeout(()=>{const e=new Error(code);e.code=code;reject(e)},ms)})
  ]);
}
function authFlowError(err){
  const code=String(err?.code||err?.message||'');
  if(code==='AUTH_TIMEOUT'||code==='DB_TIMEOUT'||code==='PERSISTENCE_TIMEOUT')return 'A conexão demorou mais que o esperado. Tente novamente.';
  return authError(err);
}

let shopUi=null;
let nightmareUi=null,nightmareLoading=null,sanatorioUi=null,sanatorioLoading=null;
let streetChavesUi=null,streetChavesLoading=null,nhacUi=null,nhacLoading=null;
const gameCategories=new Set(['games','minigames']);
const gamePages=new Map($$('[data-game-page]').map(page=>[page.dataset.gamePage,page]));
// Minigames em tela cheia: a página do jogo cobre a tela e o navegador entra em tela cheia
// (na página inteira, para avisos, convites e janelas do site continuarem aparecendo por cima).
let mgFullPage=null;
function setMinigameFull(page){
  if(mgFullPage&&mgFullPage!==page)mgFullPage.classList.remove('mg-full');
  mgFullPage=page||null;
  document.documentElement.classList.toggle('mg-full-lock',!!page);
  gamePages.forEach(p=>{const b=p.querySelector(':scope > .mg-full-btn');if(b){b.textContent=p===page?'✕ Sair da tela cheia':'⛶ Tela cheia';b.setAttribute('aria-pressed',String(p===page))}});
  const fsEl=document.fullscreenElement||document.webkitFullscreenElement;
  if(page){page.classList.add('mg-full');page.scrollTop=0;const de=document.documentElement,req=de.requestFullscreen||de.webkitRequestFullscreen;if(!fsEl&&req){try{const r=req.call(de,{navigationUI:'hide'});r?.catch?.(()=>{})}catch{}}}
  else if(fsEl===document.documentElement)(document.exitFullscreen||document.webkitExitFullscreen)?.call(document)?.catch?.(()=>{});
}
gamePages.forEach(page=>{
  if(page.dataset.gameCategory!=='minigames')return;
  const b=document.createElement('button');b.type='button';b.className='btn mg-full-btn';b.textContent='⛶ Tela cheia';b.setAttribute('aria-pressed','false');
  b.addEventListener('click',()=>setMinigameFull(mgFullPage===page?null:page));
  page.prepend(b);
});
document.addEventListener('fullscreenchange',()=>{if(mgFullPage&&!document.fullscreenElement&&!document.webkitFullscreenElement)setMinigameFull(null)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mgFullPage&&!document.querySelector('.modal.open'))setMinigameFull(null)});
const routeMeta={
  feed:['COMUNIDADE','Momentos'],home:['GREMORY','Início'],charlotte:['CHARLOTTE','Charlotte'],pokemon:['POKÉMON','Centro Pokémon'],friends:['AMIGOS','Pessoas'],tinder:['TINDER','Descobrir pessoas'],updates:['ATUALIZAÇÕES','Novidades'],downloads:['DOWNLOADS','Downloads'],studio:['STUDIO','Ferramentas'],games:['ENTRETENIMENTO','Jogos'],minigames:['ENTRETENIMENTO','Minigames'],cine:['CATÁLOGO LIVRE','Assistir'],watch:['WATCH PARTY','Assistir com amigos'],rpg:['RPG','Mesas'],premium:['PREMIUM','Gremory Premium'],giftshop:['LOJA','Gift Cards'],shop:['LOJA','Seguidores e curtidas'],personalize:['PERSONALIZAR','Loja de rúpias'],support:['SUPORTE','Gremory oficial'],admin:['ADMINISTRAÇÃO','Painel do host']
};
let cineUi=null;
function showCine(active){
  if(active){cineUi??=mountCine($('cineRoot'),{together:watchTogether});cineUi?.open()}
  else cineUi?.leave();
}
mountHomeCine($('homeCine'),$('homeWall'),id=>{navigate('cine');cineUi?.openId(id)}).catch(()=>{});
// "Assistir com amigos": cria (ou reaproveita) a sala e já deixa o título carregado.
async function watchTogether({id,title}){
  if(!/^[\w-]{11}$/.test(id||''))return;
  if(!state.user)return toast('Entre na sua conta para abrir uma sala.');
  const url=`https://www.youtube.com/watch?v=${id}`;
  if(!(state.watchCode&&isWatchHost())){
    $('watchNameInput').value=String(title||'Sessão').slice(0,Number($('watchNameInput').maxLength)>0?$('watchNameInput').maxLength:60);
    if(state.watchCode)await closeWatchRoom(false);
    await createWatchRoom({preventDefault(){}});
    if(!state.watchCode)return;
  }
  await set(ref(db,`watchRooms/${state.watchCode}/media`),{url,type:'youtube',playing:false,position:0,updatedAt:Date.now()}).catch(e=>toast(permissionMessage(e)));
  navigate('watch');toast('Sala pronta. Convide pelo botão Convite e aperte Reproduzir.',6000);
}
function navigate(route,{gameId='',replace=false}={}){
  if(route==='admin'&&!isSiteAdmin()){toast('Acesso restrito ao host.');route='home'}
  if(route==='tinder')route='feed';
  if(!Object.hasOwn(routeMeta,route)) route='home';
  const inLibrary=gameCategories.has(route),wasInLibrary=gameCategories.has(state.route);
  const requestedPage=gamePages.get(gameId);
  const gamePage=inLibrary&&requestedPage?.dataset.gameCategory===route?requestedPage:null;
  const viewName=inLibrary?'games':route;
  state.route=route;state.gameId=gamePage?.dataset.gamePage||'';
  if(mgFullPage&&mgFullPage.dataset.gamePage!==state.gameId)setMinigameFull(null);
  document.body.classList.toggle('watch-performance',route==='watch');
  $$('[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===viewName));
  $$('[data-route]').forEach(el=>el.classList.toggle('active',el.dataset.route===route));
  const [eye,title]=routeMeta[route]; $('pageEyebrow').textContent=eye; $('pageTitle').textContent=title;
  const hash=state.gameId?`#${route}/${state.gameId}`:`#${route}`;
  if(!replace&&(inLibrary||wasInLibrary)&&location.hash!==hash)history.pushState(null,'',hash);
  else history.replaceState(null,'',hash);
  window.scrollTo({top:0,behavior:'auto'});
  if(route==='pokemon') {loadPokemonSources(); renderDuelFriendSelect();}
  if(route==='friends') loadDirectory();
  if(route==='tinder'){loadOwnTinderProfile();loadTinderProfile();}
  if(route==='updates') renderUpdates();
  if(inLibrary){renderGameLibrary(route,gamePage);renderGameFriendSelects()}
  showNightmareGame(state.gameId==='entre-pesadelos');
  showSanatorioGame(state.gameId==='sanatorio');
  showStreetChavesGame(state.gameId==='street-chaves');
  showNhacGame(state.gameId==='nhac');
  showCine(route==='cine');
  showBoardGames();
  if(state.gameId==='racing')setTimeout(flushAutoInvite,400);
  beatPresence();
  if(route==='studio') initGremoryDesignStudio().catch(e=>toast(e.message||'Não foi possível abrir o Design Studio.'));
  if(route==='watch'&&state.user&&!state.watchCode) loadWatchRooms();
  if(route==='rpg'&&state.user&&!state.roomCode) loadMyRooms();
  if(route==='premium'&&state.user&&state.charlottePublic?.status==='linked') requestAccountSync().catch(()=>{});
  if(route==='personalize') renderStore();
  if(route==='shop') shopUi?.open();
  if(route==='support') renderSupportChat();
  if(route==='admin'){loadAdminDashboard();shopUi?.loadAdmin();}
}
$$('[data-route]').forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.route)));
function renderGameLibrary(category,activePage){
  $('gameLibraryCatalog').hidden=Boolean(activePage);
  $('gameLibraryPlayer').hidden=!activePage;
  $$('[data-game-gallery]').forEach(gallery=>{gallery.hidden=gallery.dataset.gameGallery!==category});
  $$('.game-library-tabs [data-route]').forEach(tab=>{
    if(tab.dataset.route===category)tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
  });
  gamePages.forEach(page=>{page.hidden=page!==activePage});
  if(activePage){
    $('gameLibraryBackLabel').textContent=category==='games'?'Voltar aos jogos':'Voltar aos minigames';
    $(activePage.getAttribute('aria-labelledby'))?.focus({preventScroll:true});
  }
}
function openLibraryGame(gameId){
  const page=gamePages.get(gameId);
  if(page)navigate(page.dataset.gameCategory,{gameId});
}
function showSanatorioGame(visible){
  if(sanatorioUi){sanatorioUi.show(visible);return}
  if(!visible||sanatorioLoading)return;
  sanatorioLoading=import('./sanatorio-game.js?v=20261214-03').then(({mountSanatorio})=>{
    sanatorioUi=mountSanatorio(gamePages.get('sanatorio'),{
      db,player:()=>state.user?{id:state.user.uid,name:displayName().trim().slice(0,32)||'Jogador'}:null
    });
    sanatorioUi.show(state.gameId==='sanatorio');
  }).catch(e=>{console.error(e);sanatorioLoading=null;toast('Não foi possível carregar o Sanatório. Abra o jogo novamente.')});
}
// convite do Street Chaves (link ?sc=CÓDIGO ou notificação): abre o jogo e entra na sala
let pendingScJoin='';
function flushStreetChavesJoin(){if(streetChavesUi&&pendingScJoin&&state.gameId==='street-chaves'&&state.user){const code=pendingScJoin;pendingScJoin='';streetChavesUi.join(code)}}
function openStreetChavesInvite(code){code=String(code||'').trim().toUpperCase();if(!/^SC[23456789A-HJ-NP-Z]{10}$/.test(code))return toast('Convite do Street Chaves inválido.');pendingScJoin=code;if(state.gameId==='street-chaves')flushStreetChavesJoin();else openLibraryGame('street-chaves')}
// Convites para jogos online: o amigo recebe um aviso no site (Entrar / Recusar) e entra com um clique.
// Usa raceInvites/{amigo}/{código} (regra já publicada para a Corrida), com o campo "game".
const GAME_INVITES={nhac:{label:'Lumi & Nox (dupla)',icon:'🌙',verb:'jogar Lumi & Nox em dupla'},racing:{label:'Gremory Racing',icon:'🏎️',verb:'correr'},'street-chaves':{label:'Street Chaves',icon:'🥊',verb:'lutar no Street Chaves'},xadrez:{label:'Xadrez',icon:'♟️',verb:'jogar Xadrez'},damas:{label:'Damas',icon:'⛀',verb:'jogar Damas'},lig4:{label:'Lig 4',icon:'🔴',verb:'jogar Lig 4'},reversi:{label:'Reversi',icon:'⚫',verb:'jogar Reversi'}};
// "Online agora": cada um grava directory/{uid}/seen (e o jogo aberto) a cada 90 s com o site aberto.
let presenceAt=0;
function beatPresence(force=false){
  if(!state.user||document.hidden)return;const now=Date.now();if(!force&&now-presenceAt<15000)return;presenceAt=now;
  const playing=gameCategories.has(state.route)&&state.gameId?state.gameId:null;
  update(ref(db,`directory/${state.user.uid}`),{seen:now,playing}).catch(()=>{});
}
setInterval(()=>beatPresence(true),90000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)beatPresence(true)});
// "🎮 Jogar" na aba Amigos: escolhe o jogo, abre e convida o amigo na hora.
let pendingAutoInvite=null;
function flushAutoInvite(){
  const p=pendingAutoInvite;if(!p||state.gameId!==p.game||!state.user)return;
  if(p.game==='racing'){pendingAutoInvite=null;window.dispatchEvent(new CustomEvent('gremory:race-invite',{detail:{uid:p.uid}}));return}
  const ui=p.game==='street-chaves'?streetChavesUi:p.game==='nhac'?nhacUi:boardUis[p.game];if(!ui?.invite)return;
  pendingAutoInvite=null;
  ui.invite(p.uid).then(()=>toast(`Convite enviado para ${p.name}! Assim que aceitar, a partida começa.`)).catch(e=>toast(e?.message||'Não foi possível convidar.'));
}
function inviteFriendToGame(game,uid,name){pendingAutoInvite={game,uid,name:name||'seu amigo'};if(state.gameId===game&&gameCategories.has(state.route))flushAutoInvite();else openLibraryGame(game)}
function openPlayMenu(p,anchor){
  document.querySelector('.play-menu')?.remove();
  const menu=document.createElement('div');menu.className='play-menu';menu.setAttribute('role','menu');
  const title=document.createElement('strong');title.textContent=`Jogar com ${p.nome||'seu amigo'}`;menu.append(title);
  for(const [game,info] of Object.entries(GAME_INVITES)){const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=`${info.icon} ${info.label}`;b.onclick=e=>{e.stopPropagation();menu.remove();inviteFriendToGame(game,p.uid,p.nome)};menu.append(b)}
  document.body.append(menu);
  const r=anchor.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight;
  menu.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';menu.style.top=(r.bottom+h+8<innerHeight?r.bottom+6:Math.max(8,r.top-h-6))+'px';
  setTimeout(()=>document.addEventListener('click',function off(e){if(!menu.contains(e.target)){menu.remove();document.removeEventListener('click',off,true)}},true),0);
}
async function sendGameInvite(game,uid,code){
  if(!state.user)throw new Error('Entre na sua conta para convidar.');
  if(!state.friends?.[uid])throw new Error('Só dá para convidar amigos do site.');
  const fromName=displayName().trim().slice(0,40)||'Um amigo';
  await set(ref(db,`raceInvites/${uid}/${code}`),{code,game,fromUid:state.user.uid,fromName,createdAt:Date.now()});
  if(game==='street-chaves')set(ref(db,`siteNotifications/${uid}/sc_${code}`),{id:`sc_${code}`,type:'sc_invite',actorUid:state.user.uid,title:'Convite para o Street Chaves',text:`${fromName} te chamou para lutar no Street Chaves.`,link:'#games/street-chaves',roomCode:code,createdAt:Date.now()}).catch(()=>{});
}
const inviteStreetChaves=(uid,code)=>sendGameInvite('street-chaves',uid,code);
const gameInviteSeen=new Set();let gameInviteStack=null;
function acceptGameInvite(inv){
  remove(ref(db,`raceInvites/${state.user?.uid}/${inv.code}`)).catch(()=>{});
  const game=inv.game||'racing';
  if(game==='racing'){openLibraryGame('racing');setTimeout(()=>window.dispatchEvent(new CustomEvent('gremory:race-join',{detail:{code:inv.code}})),150);return}
  if(game==='street-chaves'){openStreetChavesInvite(inv.code);return}
  if(game==='nhac'){openNhacInvite(inv.code);return}
  if(GAME_INVITES[game])openBoardInvite(game,inv.code);
}
function showGameInvite(inv){
  const info=GAME_INVITES[inv.game||'racing'];if(!info)return;
  if(!gameInviteStack){gameInviteStack=document.createElement('div');gameInviteStack.className='gi-stack';gameInviteStack.setAttribute('aria-live','polite')}
  (document.fullscreenElement||document.body).append(gameInviteStack);
  gameInviteStack.querySelector(`[data-gi="${CSS.escape(inv.code)}"]`)?.remove();
  const card=document.createElement('div');card.className='gi-card';card.dataset.gi=inv.code;
  const ico=document.createElement('span');ico.className='gi-ico';ico.textContent=info.icon;
  const title=document.createElement('strong');title.textContent=`${inv.fromName||'Um amigo'} te chamou!`;
  const text=document.createElement('small');text.textContent=`Convite para ${info.verb}.`;
  const actions=document.createElement('div');actions.className='gi-actions';
  const yes=document.createElement('button');yes.type='button';yes.className='btn primary';yes.textContent='Entrar';
  const no=document.createElement('button');no.type='button';no.className='btn';no.textContent='Recusar';
  const close=()=>{clearTimeout(card._t);card.remove()};
  yes.onclick=()=>{close();acceptGameInvite(inv)};
  no.onclick=()=>{close();remove(ref(db,`raceInvites/${state.user?.uid}/${inv.code}`)).catch(()=>{})};
  actions.append(yes,no);card.append(ico,title,text,actions);gameInviteStack.append(card);
  card._t=setTimeout(close,60000);
  try{playGameSfx('turn')}catch{}
}
function watchGameInvites(uid){
  let first=true;
  return onValue(ref(db,`raceInvites/${uid}`),sn=>{
    if(state.user?.uid!==uid)return;const v=sn.val()||{};
    for(const inv of Object.values(v)){
      if(!inv?.code||gameInviteSeen.has(inv.code))continue;gameInviteSeen.add(inv.code);
      const fresh=Date.now()-Number(inv.createdAt||0)<(first?10*60e3:3600e3);
      if(fresh)showGameInvite(inv);
    }
    first=false;
  },()=>{});
}
// Xadrez, Damas, Lig 4 e Reversi (Minigames): carregados só quando a página abre.
const BOARD_GAMES=['xadrez','damas','lig4','reversi'],boardUis={};let boardLoading=null,pendingBoardJoin=null;
const gameFriendList=()=>Object.values(state.friends||{}).map(enrichPerson).map(p=>({uid:p.uid,name:p.nome||(p.username?'@'+p.username:'Amigo'),avatar:p.avatar||'',seen:Number(p.seen||0),playing:p.playing||''}));
window.gremoryGameFriends=gameFriendList;
function flushBoardJoin(){if(pendingBoardJoin&&boardUis[pendingBoardJoin.game]&&state.gameId===pendingBoardJoin.game&&state.user){const {game,code}=pendingBoardJoin;pendingBoardJoin=null;boardUis[game].join(code)}}
function openBoardInvite(game,code){pendingBoardJoin={game,code:String(code||'').toUpperCase()};if(state.gameId===game)flushBoardJoin();else openLibraryGame(game)}
function showBoardGames(){
  const id=state.gameId;for(const [g,ui] of Object.entries(boardUis))ui.show(g===id);
  if(!BOARD_GAMES.includes(id))return;
  if(boardUis[id]){flushBoardJoin();flushAutoInvite();return}
  boardLoading||=import('./board-games.js?v=20261210-01');
  boardLoading.then(({mountBoardGame})=>{
    if(!boardUis[id])boardUis[id]=mountBoardGame(gamePages.get(id).querySelector('[data-bg-root]'),{game:id,db,player:()=>state.user?{id:state.user.uid,name:displayName().trim().slice(0,32)||'Jogador'}:null,friends:gameFriendList,invite:(uid,code)=>sendGameInvite(id,uid,code)});
    boardUis[id].show(state.gameId===id);flushBoardJoin();flushAutoInvite();
  }).catch(e=>{console.error(e);boardLoading=null;toast('Não foi possível carregar o jogo. Abra de novo.')});
}
function showStreetChavesGame(visible){
  if(streetChavesUi){streetChavesUi.show(visible);if(visible){flushStreetChavesJoin();flushAutoInvite()}return}
  if(!visible||streetChavesLoading)return;
  streetChavesLoading=import('./street-chaves-game.js?v=20261210-04').then(({mountStreetChaves})=>{
    streetChavesUi=mountStreetChaves(gamePages.get('street-chaves').querySelector('[data-sc-root]'),{
      db,player:()=>state.user?{id:state.user.uid,name:displayName().trim().slice(0,32)||'Jogador'}:null,
      friends:gameFriendList,
      invite:inviteStreetChaves
    });
    streetChavesUi.show(state.gameId==='street-chaves');
    flushStreetChavesJoin();flushAutoInvite();
  }).catch(e=>{console.error(e);streetChavesLoading=null;toast('Não foi possível carregar o Street Chaves. Abra o jogo novamente.')});
}
// Nhac! (aventura em dupla): carrega só quando a página abre
let pendingNhacJoin='';
function flushNhacJoin(){if(nhacUi&&pendingNhacJoin&&state.gameId==='nhac'&&state.user){const code=pendingNhacJoin;pendingNhacJoin='';nhacUi.join(code).catch(()=>{})}}
function openNhacInvite(code){pendingNhacJoin=String(code||'').toUpperCase();if(state.gameId==='nhac')flushNhacJoin();else openLibraryGame('nhac')}
function showNhacGame(visible){
  if(nhacUi){nhacUi.show(visible);if(visible){flushNhacJoin();flushAutoInvite()}return}
  if(!visible||nhacLoading)return;
  nhacLoading=import('./nhac-game.js?v=20261211-01').then(({mountNhac})=>{
    nhacUi=mountNhac(gamePages.get('nhac').querySelector('[data-nh-root]'),{
      db,player:()=>state.user?{id:state.user.uid,name:displayName().trim().slice(0,32)||'Jogador'}:null,
      friends:gameFriendList,invite:(uid,code)=>sendGameInvite('nhac',uid,code)
    });
    nhacUi.show(state.gameId==='nhac');flushNhacJoin();flushAutoInvite();
  }).catch(e=>{console.error(e);nhacLoading=null;toast('Não foi possível carregar Lumi & Nox. Abra o jogo novamente.')});
}
function showNightmareGame(visible){
  if(nightmareUi){nightmareUi.show(visible);return}
  if(!visible||nightmareLoading)return;
  nightmareLoading=import('./nightmare-game.js').then(({mountNightmare})=>{
    nightmareUi=mountNightmare(gamePages.get('entre-pesadelos'),{
      db,player:()=>state.user?{id:state.user.uid,name:displayName().trim().slice(0,32)||'Jogador'}:null
    });
    nightmareUi.show(state.gameId==='entre-pesadelos');
  }).catch(()=>{nightmareLoading=null;toast('Não foi possível carregar Entre Pesadelos. Abra o jogo novamente.')});
}
const gameCards=$$('[data-open-game]');
gameCards.forEach(button=>button.addEventListener('click',()=>openLibraryGame(button.dataset.openGame)));
$('gameLibraryBack')?.addEventListener('click',()=>{
  const card=gameCards.find(button=>button.dataset.openGame===state.gameId);
  navigate(state.route);
  card?.focus({preventScroll:true});
});
function setMobileMore(open){const sh=$('mobileMoreSheet');if(!sh)return;sh.classList.toggle('open',!!open);sh.setAttribute('aria-hidden',open?'false':'true')}
$('mobileMoreBtn')?.addEventListener('click',()=>setMobileMore(true));
$('mobileMoreBackdrop')?.addEventListener('click',()=>setMobileMore(false));
$('mobileMoreClose')?.addEventListener('click',()=>setMobileMore(false));
$('mobileMoreSheet')?.querySelectorAll('[data-route]')?.forEach(b=>b.addEventListener('click',()=>setMobileMore(false)));
$('mobileMoreSheet')?.querySelector('#mobileAccountBtn')?.addEventListener('click',()=>{setMobileMore(false);setDrawer(true)});

['topAccountBtn','mobileAccountBtn','homeProfileBtn','sideAccountBtn'].forEach(id=>$(id)?.addEventListener('click',()=>{setDrawer(true);setDrawerPane('profile')}));
window.addEventListener('gremory:open-profile',e=>{setDrawer(true);setDrawerPane(e.detail?.pane||'profile')});
$('accountDrawerBackdrop')?.addEventListener('click',()=>setDrawer(false));
$('accountDrawerClose')?.addEventListener('click',()=>setDrawer(false));
document.querySelectorAll('[data-drawer-pane]').forEach(b=>b.addEventListener('click',()=>setDrawerPane(b.dataset.drawerPane)));
$('adminDrawerBtn')?.addEventListener('click',()=>{setDrawer(false);navigate('admin')});
$$('[data-close-modal]').forEach(el=>el.addEventListener('click',()=>closeModal(el.dataset.closeModal)));

// Auth: sem "manter conectado", recarregar a página exige login novamente.
function authTab(mode){
  $$('[data-auth-tab]').forEach(b=>b.classList.toggle('active',b.dataset.authTab===mode));
  $$('[data-auth-form]').forEach(f=>f.classList.toggle('active',f.dataset.authForm===mode));
  $('authHeading').textContent=mode==='login'?'Bem-vindo':'Criar conta'; $('authStatus').textContent='';
}
$$('[data-auth-tab]').forEach(b=>{
  b.addEventListener('click',()=>authTab(b.dataset.authTab));
  b.addEventListener('pointerup',ev=>{
    if(ev.pointerType==='touch')authTab(b.dataset.authTab)
  });
});
function authError(err){
  const code=String(err?.code||err?.message||'');
  const map={
    'auth/email-already-in-use':'Esse e-mail já está em uso.',
    'auth/invalid-email':'E-mail inválido.',
    'auth/weak-password':'Use uma senha com pelo menos 6 caracteres.',
    'auth/invalid-credential':'E-mail ou senha incorretos.',
    'auth/too-many-requests':'Muitas tentativas. Tente novamente mais tarde.',
    'auth/network-request-failed':'Falha de conexão com o Firebase. Verifique sua internet e tente novamente.',
    'auth/unauthorized-domain':'Este endereço do site ainda não está autorizado no Firebase Authentication.',
    'auth/operation-not-allowed':'O cadastro por e-mail/senha está desativado no Firebase Authentication.',
    'auth/web-storage-unsupported':'O navegador bloqueou o armazenamento local. O cadastro continuará sem manter a sessão salva.',
    'auth/configuration-not-found':'A configuração de autenticação do Firebase não foi encontrada.'
  };
  if(map[code])return map[code];
  console.warn('[GREMORY AUTH]',code,err);
  return code&&code.startsWith('auth/')?`Não foi possível concluir agora. (${code})`:'Não foi possível concluir agora.';
}
async function configurePersistence(remember){
  // Persistência do navegador é conveniência, não pode impedir login/cadastro.
  // Alguns WebViews/iOS/abas privadas bloqueiam IndexedDB/localStorage.
  try{
    await withTimeout(setPersistence(auth,remember?browserLocalPersistence:inMemoryPersistence),8000,'PERSISTENCE_TIMEOUT');
    try{if(remember)localStorage.setItem('gremory:remember','1');else localStorage.removeItem('gremory:remember')}catch{}
    return true;
  }catch(e){
    console.warn('[GREMORY AUTH] Persistência indisponível; continuando com sessão temporária.',e);
    try{await setPersistence(auth,inMemoryPersistence)}catch{}
    try{localStorage.removeItem('gremory:remember')}catch{}
    return false;
  }
}
async function initialAuthPolicy(){
  let remember=false;try{remember=localStorage.getItem('gremory:remember')==='1'}catch{}
  const initialUser=auth.currentUser;
  try{await setPersistence(auth,remember?browserLocalPersistence:inMemoryPersistence)}catch{}
  // Não derrubar login feito enquanto o browser ainda definia a persistência.
  if(!remember&&initialUser&&auth.currentUser===initialUser)await signOut(auth).catch(()=>{});
}
$('loginForm').addEventListener('submit',async ev=>{
  ev.preventDefault();
  const form=ev.currentTarget,button=form.querySelector('button[type="submit"]');
  if(button?.disabled)return;
  if(button)button.disabled=true;
  $('authStatus').textContent='Entrando...';
  try{
    await configurePersistence($('loginRemember').checked);
    await withTimeout(signInWithEmailAndPassword(auth,$('loginEmail').value.trim(),$('loginPassword').value),20000,'AUTH_TIMEOUT');
    $('authStatus').textContent='Entrando na Gremory...';
  }catch(e){
    $('authStatus').textContent=authFlowError(e);
  }finally{
    if(button)button.disabled=false;
  }
});
$('registerForm').addEventListener('submit',async ev=>{
  ev.preventDefault();
  const registerButton=ev.currentTarget.querySelector('button[type="submit"]');
  if(registerButton?.disabled)return;
  if(registerButton)registerButton.disabled=true;

  const name=$('registerName').value.trim();
  const username=normalizeUsername($('registerUsername').value);
  const email=$('registerEmail').value.trim();
  const pass=$('registerPassword').value;
  const pass2=$('registerPassword2').value;

  if(!name){if(registerButton)registerButton.disabled=false;return $('authStatus').textContent='Digite seu nome.';}
  if(!validUsername(username)){if(registerButton)registerButton.disabled=false;return $('authStatus').textContent='Nome de usuário inválido. Use 3–20 caracteres, começando por letra.';}
  if(pass.length<6){if(registerButton)registerButton.disabled=false;return $('authStatus').textContent='A senha precisa ter pelo menos 6 caracteres.';}
  if(pass!==pass2){if(registerButton)registerButton.disabled=false;return $('authStatus').textContent='As senhas não coincidem.';}

  $('authStatus').textContent='Criando conta...';
  try{
    await configurePersistence(Boolean($('registerRemember')?.checked));

    // O Firebase Auth é a etapa que cria a conta. Depois disso o usuário já pode
    // entrar no site, mesmo que o Realtime Database esteja momentaneamente lento.
    const cred=await withTimeout(createUserWithEmailAndPassword(auth,email,pass),20000,'AUTH_TIMEOUT');
    const stamp=Date.now();

    await updateProfile(cred.user,{displayName:name}).catch(()=>{});

    // A reserva do @ precisa ser feita depois do Auth, pois /usernames exige usuário autenticado.
    let usernameOk=true;
    try{
      const taken=await withTimeout(get(ref(db,`usernames/${username}`)),8000,'DB_TIMEOUT');
      if(taken?.exists()&&taken.val()?.uid!==cred.user.uid){
        usernameOk=false;
      }else{
        const claim=await withTimeout(runTransaction(ref(db,`usernames/${username}`),existing=>existing&&existing.uid!==cred.user.uid?undefined:{uid:cred.user.uid,username,updatedAt:stamp},{applyLocally:false}),8000,'DB_TIMEOUT');
        if(!claim.committed)usernameOk=false;
      }
    }catch(e){
      usernameOk=false;
      if(String(e?.code||e?.message)==='DB_TIMEOUT'){
        console.warn('[GREMORY AUTH] Banco demorou ao reservar username. O perfil poderá ser concluído depois.');
      }else{
        console.warn('[GREMORY AUTH] Não foi possível reservar username:',e);
      }
    }

    const p={
      uid:cred.user.uid,
      nome:name,
      ...(usernameOk?{username,usernameChangedAt:stamp}:{}),
      avatar:'',bio:'',favoriteAnime:'',email:cred.user.email||email,
      whatsappSiteNotify:true,raidWhatsappNotify:true,profileSongTitle:'',profileSongUrl:'',profilePlaylistUrl:'',createdAt:nowIso(),updatedAt:nowIso()
    };

    // Não bloqueia a entrada no site indefinidamente por causa do RTDB.
    Promise.allSettled([
      withTimeout(set(ref(db,`profiles/${cred.user.uid}`),p),10000,'DB_TIMEOUT'),
      usernameOk?withTimeout(set(ref(db,`directory/${cred.user.uid}`),publicProfile(p)),10000,'DB_TIMEOUT'):Promise.resolve()
    ]).then(results=>{
      if(results.some(r=>r.status==='rejected'))console.warn('[GREMORY AUTH] Perfil será sincronizado novamente após entrar.');
    });

    state.profileRevision=(state.profileRevision||0)+1;state.profile=p;
    $('authStatus').textContent=usernameOk?'Conta criada. Entrando...':'Conta criada. Escolha outro @ no seu perfil.';

    // onAuthStateChanged abre o app; este fallback impede a tela de cadastro de ficar presa.
    setTimeout(()=>{
      if(auth.currentUser){
        document.body.classList.remove('auth-loading');
        document.body.classList.add('authenticated');
        $('appShell')?.setAttribute('aria-hidden','false');
        if(!usernameOk)setTimeout(()=>setDrawer(true),300);
      }
    },250);

  }catch(e){
    $('authStatus').textContent=authFlowError(e);
  }finally{
    if(registerButton)registerButton.disabled=false;
  }
});
$('resetPasswordBtn').addEventListener('click',async()=>{const email=$('loginEmail').value.trim();if(!email)return $('authStatus').textContent='Digite seu e-mail primeiro.';try{await sendPasswordResetEmail(auth,email);$('authStatus').textContent='E-mail de recuperação enviado.'}catch(e){$('authStatus').textContent=authError(e)}});
$('logoutBtn').addEventListener('click',async()=>{localStorage.removeItem('gremory:remember');clearUserSubscriptions();await signOut(auth);setDrawer(false)});

let profileFormDirty=false;
$('profileForm')?.addEventListener('input',()=>{profileFormDirty=true});
const profileDetailInputs={pronouns:'profilePronouns',favoriteGame:'profileFavoriteGame',interests:'profileInterests',lookingFor:'profileLookingFor',website:'profileWebsite',accent:'profileAccent'};
function readProfileDetailsForm(){return profileDetails(Object.fromEntries(Object.entries(profileDetailInputs).map(([k,id])=>[k,$(id)?.value||''])))}
function renderProfileDetails(p){const details=profileDetails(p.details);if(!profileFormDirty)for(const [key,id]of Object.entries(profileDetailInputs))if($(id))$(id).value=details[key];const card=$('accountDrawerCard');if(card)card.dataset.profileAccent=details.accent;if($('profileBioPreview'))$('profileBioPreview').textContent=p.bio||'Seu próximo grupo de amigos começa aqui.';if($('profileGamePreview'))$('profileGamePreview').textContent=details.favoriteGame||'Escolha seu jogo favorito';}
function renderPublicDetails(p){const d=profileDetails(p.details),box=$('publicProfileExtra');if(!box)return;box.replaceChildren();box.closest('.public-profile-card')?.setAttribute('data-profile-accent',d.accent);for(const [key,label]of [['pronouns','Pronomes'],['favoriteGame','Jogo favorito'],['interests','Interesses'],['lookingFor','Bora jogar?']]){if(!d[key])continue;const row=document.createElement('div'),title=document.createElement('span'),text=document.createElement('strong');title.textContent=label;text.textContent=d[key];row.append(title,text);box.appendChild(row)}if(d.website){const a=document.createElement('a');a.href=d.website;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Meu link ↗';a.className='mini-btn';box.appendChild(a)}box.hidden=!box.children.length;}

function publicCustomizationIds(){
  try{return equippedCustomizationIds().map(String).filter(id=>/^[a-z0-9_-]{2,64}$/i.test(id)).slice(0,12)}catch{return[]}
}
function publicProfile(p,styleOverride=null){
  const style=Array.isArray(styleOverride)?styleOverride:publicCustomizationIds();
  return{uid:p.uid,nome:p.nome||'Usuário',...(validUsername(p.username)?{username:normalizeUsername(p.username)}:{}),avatar:p.avatar||'',banner:p.banner||'',bio:p.bio||'',favoriteAnime:p.favoriteAnime||'',details:profileDetails(p.details),profileSongTitle:p.profileSongTitle||'',profileSongUrl:p.profileSongUrl||'',profilePlaylistUrl:p.profilePlaylistUrl||'',style:style.map(String).filter(id=>/^[a-z0-9_-]{2,64}$/i.test(id)).slice(0,12),createdAt:p.createdAt||nowIso(),updatedAt:p.updatedAt||nowIso()}
}
async function syncPublicCustomization(){
  if(!state.user)return;
  try{await update(ref(db,`directory/${state.user.uid}`),{style:publicCustomizationIds(),updatedAt:nowIso()})}catch{}
}
function profileDataError(error){
  const code=String(error?.code||error?.message||'').toLowerCase();
  if(/permission[-_ ]denied/.test(code))return 'O Firebase negou acesso aos dados desta conta. Confira as regras do Realtime Database.';
  if(code==='db_timeout')return 'O banco demorou para responder. Confira a conexão e use Tentar novamente.';
  return 'O login funcionou, mas os dados da conta não carregaram. Confira a conexão e use Tentar novamente.';
}
function profileLoadStatus(text,retry=false){
  if($('accountDataStatus'))$('accountDataStatus').textContent=text;
  if($('retryProfileLoadBtn'))$('retryProfileLoadBtn').hidden=!retry;
}
async function readUserData(user){
  const uid=user.uid,revision=state.profileRevision||0;
  profileLoadStatus('Carregando os dados da conta…');
  // A failed read is not evidence that a profile is missing. Never overwrite
  // an existing account with Auth defaults after a permission/network failure.
  const ps=await withTimeout(get(ref(db,`profiles/${uid}`)),10000,'DB_TIMEOUT');
  if(state.user?.uid!==uid)return;
  const p=ps.exists()?ps.val():{};
  const old=ps.exists()?null:await withTimeout(get(ref(db,`users/${uid}`)),3000,'DB_TIMEOUT').catch(()=>null);
  if(state.user?.uid!==uid||(state.profileRevision||0)!==revision)return;
  const o=old?.exists()?old.val():{};
  const merged={details:profileDetails(p.details),uid,nome:p.nome||o.nome||user.displayName||'Usuário',username:normalizeUsername(p.username||o.username||''),usernameChangedAt:Number(p.usernameChangedAt||o.usernameChangedAt||0),avatar:p.avatar||o.avatar||user.photoURL||'',bio:p.bio||o.bio||'',favoriteAnime:p.favoriteAnime||o.favoriteAnime||o.animeFavorito||'',email:p.email||user.email||'',whatsappSiteNotify:p.whatsappSiteNotify!==false,raidWhatsappNotify:p.raidWhatsappNotify!==false,profileSongTitle:String(p.profileSongTitle||''),profileSongUrl:String(p.profileSongUrl||''),profilePlaylistUrl:String(p.profilePlaylistUrl||''),createdAt:p.createdAt||o.createdAt||user.metadata?.creationTime||nowIso()};
  state.profile=merged;state.privateData=o;renderAccount();
  profileLoadStatus('Dados da conta carregados.');
  if(ps.exists())withTimeout(get(ref(db,`users/${uid}`)),3000,'DB_TIMEOUT').then(legacy=>{if(state.user?.uid===uid&&legacy.exists()){state.privateData=legacy.val();renderAccount()}}).catch(()=>{});
  // Mirror only safe public fields, without waiting on optional writes to open
  // the account. Keep an existing public style until its source is available.
  const writes=[];
  if(!ps.exists()){
    const payload={...merged,updatedAt:nowIso()};
    if(!validUsername(payload.username)){delete payload.username;delete payload.usernameChangedAt;}
    writes.push(withTimeout(runTransaction(ref(db,`profiles/${uid}`),current=>current==null?payload:undefined,{applyLocally:false}),10000,'DB_TIMEOUT'));
  }else if((!p.email&&user.email)||p.raidWhatsappNotify==null||p.whatsappSiteNotify==null){
    writes.push(withTimeout(update(ref(db,`profiles/${uid}`),{email:user.email||p.email||'',whatsappSiteNotify:p.whatsappSiteNotify!==false,raidWhatsappNotify:p.raidWhatsappNotify!==false,updatedAt:nowIso()}),10000,'DB_TIMEOUT'));
  }
  const publicData=publicProfile(merged);
  if(!publicCustomizationIds().length)delete publicData.style;
  writes.push(withTimeout(update(ref(db,`directory/${uid}`),publicData),10000,'DB_TIMEOUT'));
  Promise.allSettled(writes).then(results=>{
    if(state.user?.uid!==uid)return;
    if(results.some(r=>r.status==='rejected'))profileLoadStatus('Seu perfil foi lido, mas há atualizações pendentes no banco. Confira a conexão e as regras.',true);
  });
}
$('retryProfileLoadBtn')?.addEventListener('click',async()=>{
  const user=state.user;if(!user)return;
  try{await readUserData(user)}catch(e){if(state.user?.uid===user.uid)profileLoadStatus(profileDataError(e),true)}
});

function accountSnapshot(){
  const synced=state.charlotteSync?.account||{};
  const legacy=state.privateData||{};
  return{
    premium:synced.premiumExpiresAt!=null?Number(synced.premiumExpiresAt)>Date.now():Boolean(synced.premium ?? legacy.premium ?? false),
    premiumExpiresAt:Number(synced.premiumExpiresAt)||0,
    level:Number(synced.level ?? legacy.nivel ?? legacy.level ?? legacy.total ?? 0),
    xp:Number(synced.xp ?? legacy.xp ?? 0),
    balance:Number(state.siteWallet?.balance ?? synced.balance ?? legacy.saldo ?? legacy.dinero ?? 0),
    registered:synced.registered
  };
}
function renderAccount(){
  const p=state.profile||{};const avatar=avatarFor(p);const name=p.nome||'Usuário';const acc=accountSnapshot();const premium=acc.premium;const level=acc.level;const balance=acc.balance;
  (profileFormDirty?['sideAvatar','topAvatar']:['sideAvatar','topAvatar','profileAvatarPreview']).forEach(id=>{if($(id))$(id).src=avatar});$('sideName').textContent=name;$('sideStatus').textContent=premium?'Premium':usernameLabel(p);$('profileNameView').textContent=name;if($('profileUsernameView'))$('profileUsernameView').textContent=usernameLabel(p);$('profilePlanView').textContent=premium?'Premium':'Padrão';if(!profileFormDirty){$('profileName').value=name;if($('profileUsername'))$('profileUsername').value=normalizeUsername(p.username||'');if($('profileUsernameHint'))$('profileUsernameHint').textContent=formatCooldown(usernameCooldownRemaining(p));$('profileAvatar').value=p.avatar||'';if($('profileBanner'))$('profileBanner').value=p.banner||'';showBannerPreview(p.banner);$('profileBio').value=p.bio||'';$('profileFavoriteAnime').value=p.favoriteAnime||'';if($('profileSongTitle'))$('profileSongTitle').value=p.profileSongTitle||'';if($('profileSongUrl'))$('profileSongUrl').value=p.profileSongUrl||'';if($('profilePlaylistUrl'))$('profilePlaylistUrl').value=p.profilePlaylistUrl||'';if($('profileWhatsappSiteNotify'))$('profileWhatsappSiteNotify').checked=p.whatsappSiteNotify!==false;if($('profileRaidWhatsapp'))$('profileRaidWhatsapp').checked=p.raidWhatsappNotify!==false;if($('profileBrowserNotify'))$('profileBrowserNotify').checked=browserNotificationsEnabled();if($('raidWhatsappNotify'))$('raidWhatsappNotify').checked=Boolean(p.raidWhatsappNotify);}renderAdminAccess();$('profileLevel').textContent=formatNumber(level);$('profileBalance').textContent=`₹ ${formatNumber(balance)}`;$('homePlan').textContent=premium?'Premium':'Padrão';$('homeLevel').textContent=formatNumber(level);$('homeBalance').textContent=`₹ ${formatNumber(balance)}`;$('homeGreeting').textContent=`Olá, ${name}.`;
  if($('storeBalance'))$('storeBalance').textContent=`₹ ${formatNumber(balance)}`;
  if($('slotsBalance'))$('slotsBalance').textContent=`₹ ${formatNumber(balance)}`;
  if($('premiumStatusPill'))$('premiumStatusPill').textContent=premium?'Premium':'Padrão';
  if($('premiumStatusTitle'))$('premiumStatusTitle').textContent=premium?'Premium ativo':'Plano padrão';
  if($('premiumStatusText'))$('premiumStatusText').textContent=state.charlottePublic?.status==='linked'?(premium?'Seu Premium está sincronizado com a Charlotte.':'Escolha um plano abaixo. O pagamento é criado pelo bot com Mercado Pago.'):'Vincule a Charlotte para comprar e sincronizar o Premium pelo site.';
  if(premium&&acc.premiumExpiresAt){
    const duration='Até '+new Date(acc.premiumExpiresAt).toLocaleDateString('pt-BR')+' · '+Math.max(0,Math.ceil((acc.premiumExpiresAt-Date.now())/86400000))+' dias restantes';
    if($('premiumStatusText'))$('premiumStatusText').textContent=duration;
    if($('profilePlanView'))$('profilePlanView').textContent='Premium · '+duration;
  }
  renderProfileDetails(p);applyOwnProfileCustomization();renderPokemonInventory();
}
$('profileAvatar').addEventListener('input',()=>{$('profileAvatarPreview').src=$('profileAvatar').value.trim()||DEFAULT_AVATAR});
$('profileBanner')?.addEventListener('input',()=>showBannerPreview($('profileBanner').value));
$('profileBannerRemove')?.addEventListener('click',()=>{profileFormDirty=true;if($('profileBanner'))$('profileBanner').value='';showBannerPreview('');toast('Banner removido. Clique em Salvar.')});
$('profileBannerFile')?.addEventListener('change',async ev=>{
  const file=ev.target.files?.[0],status=$('profileAvatarUploadStatus');if(!file||!state.user)return;
  if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type)||file.size>10*1024*1024){toast('Banner deve ser JPG, PNG, WebP ou GIF com até 10 MB.');ev.target.value='';return;}
  const uploadUid=state.user.uid;ev.target.disabled=true;if(status)status.textContent='Enviando banner…';
  try{
    const result=await saveDatabaseImage(file,{kind:'community',uid:uploadUid,id:`banner_${Date.now()}_${crypto.randomUUID().replace(/-/g,'').slice(0,12)}`,write:(path,value)=>set(ref(db,path),value),onStage:message=>{if(status&&state.user?.uid===uploadUid)status.textContent=message}});
    if(state.user?.uid!==uploadUid)return;
    profileFormDirty=true;if($('profileBanner'))$('profileBanner').value=result.reference;showBannerPreview(result.reference);
    if(status)status.textContent='Banner enviado. Clique em Salvar para confirmar.';toast('Banner enviado! Salve o perfil para aplicar.');
  }catch(error){if(status)status.textContent=mediaError(error);toast(mediaError(error))}
  finally{ev.target.disabled=false;ev.target.value='';}
});
let profileAvatarUpload=null;
$('profileAvatarFile')?.addEventListener('change',async ev=>{
  const file=ev.target.files?.[0],status=$('profileAvatarUploadStatus');if(!file||!state.user)return;
  if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type)||file.size>5*1024*1024){toast('Foto deve ser JPG, PNG, WebP ou GIF com até 5 MB.');ev.target.value='';return;}
  const uploadUid=state.user.uid;
  if(status)status.textContent='Enviando foto...';ev.target.disabled=true;
  try{
    const controller=new AbortController();profileAvatarUpload={cancel:()=>controller.abort()};
    const result=await saveDatabaseImage(file,{kind:'avatars',uid:uploadUid,id:`profile_${Date.now()}_${crypto.randomUUID().replace(/-/g,'')}`,signal:controller.signal,write:(path,value)=>set(ref(db,path),value),onStage:message=>{if(status&&state.user?.uid===uploadUid)status.textContent=message}});
    const url=result.reference;
    if(state.user?.uid!==uploadUid)return;
    profileFormDirty=true;$('profileAvatar').value=url;$('profileAvatarPreview').src=url;
    if(status)status.textContent='Foto enviada. Clique em Salvar perfil para confirmar.';
    toast('Foto enviada! Salve o perfil para aplicar.');
  }catch(error){if(state.user?.uid===uploadUid){if(status)status.textContent=mediaError(error);toast(mediaError(error));}}
  finally{profileAvatarUpload=null;ev.target.disabled=false;ev.target.value='';}
});
$('profileForm').addEventListener('submit',async ev=>{
  ev.preventDefault();if(!state.user)return;
  const oldProfile=state.profile||{},oldUsername=normalizeUsername(oldProfile.username||''),username=normalizeUsername($('profileUsername')?.value||'');
  if(!validUsername(username))return toast('Use um nome de usuário com 3–20 caracteres, começando por letra.');
  const changing=username!==oldUsername;
  if(changing&&oldUsername){
    const remaining=usernameCooldownRemaining(oldProfile);
    if(remaining>0)return toast(`Seu @usuário só pode mudar a cada 7 dias. ${formatCooldown(remaining)}`,5000);
  }
  let reservedNew=false;
  try{
    if(changing){
      const claim=await runTransaction(ref(db,`usernames/${username}`),previous=>{
        if(previous&&previous.uid!==state.user.uid)return;
        return {uid:state.user.uid,username,updatedAt:Date.now()};
      },{applyLocally:false});
      if(!claim.committed)throw new Error('Esse nome de usuário já está em uso.');
      reservedNew=true;
    }
    const payload={details:readProfileDetailsForm(),uid:state.user.uid,nome:$('profileName').value.trim().slice(0,40)||'Usuário',username,usernameChangedAt:changing?Date.now():Number(oldProfile.usernameChangedAt||Date.now()),avatar:$('profileAvatar').value.trim(),banner:safeBannerUrl($('profileBanner')?.value),bio:$('profileBio').value.trim().slice(0,500),favoriteAnime:$('profileFavoriteAnime').value.trim().slice(0,80),profileSongTitle:String($('profileSongTitle')?.value||'').trim().slice(0,80),profileSongUrl:String($('profileSongUrl')?.value||'').trim().slice(0,500),profilePlaylistUrl:String($('profilePlaylistUrl')?.value||'').trim().slice(0,500),email:state.user.email||oldProfile.email||'',whatsappSiteNotify:Boolean($('profileWhatsappSiteNotify')?.checked),raidWhatsappNotify:Boolean($('profileRaidWhatsapp')?.checked),createdAt:oldProfile.createdAt||nowIso(),updatedAt:nowIso()};
    await update(ref(db),{[`profiles/${state.user.uid}`]:payload,[`directory/${state.user.uid}`]:publicProfile(payload)});
    if(changing&&oldUsername)await runTransaction(ref(db,`usernames/${oldUsername}`),old=>old?.uid===state.user.uid?null:undefined,{applyLocally:false}).catch(()=>{});
    if(state.user.displayName!==payload.nome)await updateProfile(state.user,{displayName:payload.nome}).catch(e=>console.warn('[GREMORY PERFIL] Auth displayName:',e));
    state.profileRevision=(state.profileRevision||0)+1;state.profile=payload;profileFormDirty=false;renderAccount();
    // O saldo continua preso à conta vinculada (UID <-> WhatsApp), não ao texto do @.
    // Sincronizamos a identidade no bridge para que backup, Tinder e saldo usem o novo nome imediatamente.
    if(linkedCharlotte()){
      bridgeRequest('sync_identity',{name:payload.nome,username:payload.username},20000).catch(()=>{});
      requestAccountSync().catch(()=>{});
    }
    toast('Perfil salvo. Seu saldo continua vinculado à mesma conta.');
  }catch(e){
    if(reservedNew&&changing)await runTransaction(ref(db,`usernames/${username}`),old=>old?.uid===state.user.uid?null:undefined,{applyLocally:false}).catch(()=>{});
    toast(permissionMessage(e,e.message||'Não foi possível salvar o perfil.'))
  }
});

function clearUserSubscriptions(){profileAvatarUpload?.cancel();if(slotSettlementTimer)clearTimeout(slotSettlementTimer);try{slotSettlementUnsub?.()}catch{}slotSettlementUnsub=null;activeSlotJob='';slotBusy=false;try{state.admin.supportUnsub?.()}catch{}state.admin.supportUnsub=null;if(state.premiumPoll){clearInterval(state.premiumPoll);state.premiumPoll=null}if(state.gameRealtimePoll){clearInterval(state.gameRealtimePoll);state.gameRealtimePoll=null}state.gameRealtimeSyncing=false;clearUnsubs(state.userUnsubs);if(state.duelUnsub){try{state.duelUnsub()}catch{}state.duelUnsub=null}if(state.ttt.unsub){try{state.ttt.unsub()}catch{}state.ttt.unsub=null}if(state.blackjack.unsub){try{state.blackjack.unsub()}catch{}state.blackjack.unsub=null}if(state.blackjack.privateUnsub){try{state.blackjack.privateUnsub()}catch{}state.blackjack.privateUnsub=null}if(state.hangman.unsub){try{state.hangman.unsub()}catch{}state.hangman.unsub=null}leaveVoice(true).catch(()=>{});leaveWatchVoice(true).catch(()=>{});clearRoomSubscriptions();clearUnsubs(state.watchUnsubs);state.friends={};state.requests={};state.directory={};state.charlottePublic=null;state.charlottePublicState='loading';state.charlottePublicError='';state.charlotteSync=null;state.siteWallet=null;state.siteProgress=null;state.bridgeResults={};state.siteInventory={};state.siteCustomization={};state.storeCatalog={};state.duel=null;state.teamDraft=[];state.pokemonEncounter=null;state.pokemonAudio={encounterId:'',resultId:''};state.pokemonHealing={};state.siteRaid=null;state.siteRaidConfig={};state.ttt.game=null;state.ttt.index={};state.ttt.lastResultId='';state.ttt.seenActiveIds=new Set();state.blackjack.game=null;state.blackjack.private=null;state.blackjack.index={};state.blackjack.seenActiveIds=new Set();state.hangman.game=null;state.hangman.index={};state.hangman.seenActiveIds=new Set();state.siteGameChallenges={};state.siteGameChallengeSeen=new Set();state.duelSeenActiveIds=new Set();state.tinder={current:null,seen:[]};state.updates={};state.notifications={};state.notificationDismissed={};state.ban=null;state.supportChat={messages:{}};state.watchCode=null;state.watchRoom=null;state.watchRtc.peerVolumes.clear()}
async function syncSiteGameRealtimeState(){
  if(!state.user||state.gameRealtimeSyncing)return;
  const uid=state.user.uid;
  state.gameRealtimeSyncing=true;
  try{
    const [challengeSn,tttSn,blackjackSn,hangmanSn]=await Promise.all([
      get(ref(db,`siteGameChallenges/${uid}`)),
      get(ref(db,`ticTacToeIndex/${uid}`)),
      get(ref(db,`blackjackIndex/${uid}`)),
      get(ref(db,`hangmanIndex/${uid}`))
    ]);
    if(!state.user||state.user.uid!==uid)return;
    state.siteGameChallenges=challengeSn.exists()?challengeSn.val():{};
    renderSiteGameChallenges();
    state.ttt.index=tttSn.exists()?tttSn.val():{};handleTttIndex(state.ttt.index);
    state.blackjack.index=blackjackSn.exists()?blackjackSn.val():{};handleBlackjackIndex(state.blackjack.index);
    state.hangman.index=hangmanSn.exists()?hangmanSn.val():{};handleHangmanIndex(state.hangman.index);
  }catch(e){
    console.warn('[GAMES REALTIME] ressincronização falhou:',e?.code||e?.message||e);
  }finally{
    state.gameRealtimeSyncing=false;
  }
}
function scheduleGameRealtimeSync(delay=250){
  if(!state.user)return;
  setTimeout(()=>syncSiteGameRealtimeState().catch(()=>{}),Math.max(0,Number(delay)||0));
}
function gameRealtimeListenerError(label,e){
  console.warn(`[GAMES REALTIME] listener ${label} interrompido:`,e?.code||e?.message||e);
  scheduleGameRealtimeSync(500);
}
function startUserSubscriptions(){
  clearUserSubscriptions();const uid=state.user.uid;
  state.userUnsubs.push(onValue(ref(db,'directory'),snapshot=>{if(state.user?.uid!==uid)return;state.directory=snapshot.val()||{};renderPeople($('friendSearchInput')?.value||'');renderFriends()},error=>{if(state.user?.uid!==uid)return;const box=$('peopleSearchResults');if(box)box.textContent=profileDataError(error)}));
  state.userUnsubs.push(onValue(ref(db,`friends/${uid}`),s=>{state.friends=s.exists()?s.val():{};renderFriends();renderDuelFriendSelect();$('homeFriendsText').textContent=`${Object.keys(state.friends).length} amigo${Object.keys(state.friends).length===1?'':'s'}`}));
  state.userUnsubs.push(watchGameInvites(uid));
  presenceAt=0;setTimeout(()=>beatPresence(true),1500);
  state.userUnsubs.push(onValue(ref(db,`friendRequests/${uid}`),s=>{state.requests=s.exists()?s.val():{};renderFriendRequests()}));
  if($('discordGeneratedCode')){$('discordGeneratedCode').hidden=true;$('discordGeneratedCode').textContent='';$('copyDiscordLinkCodeBtn').hidden=true;}
  state.userUnsubs.push(onValue(ref(db,`discordLinksByUid/${uid}`),sn=>{if(state.user?.uid!==uid)return;const link=sn.val();if(link?.discordId&&!link.reservation){$('discordLinkStatus').textContent=`✅ Discord vinculado: ${link.discordId}.`;if($('discordGeneratedCode'))$('discordGeneratedCode').hidden=true;$('copyDiscordLinkCodeBtn').hidden=true;}},error=>{if(state.user?.uid===uid)$('discordLinkStatus').textContent=profileDataError(error)}));
  renderCharlotteStatus();
  state.userUnsubs.push(onValue(ref(db,`charlottePublic/${uid}`),s=>{if(state.user?.uid!==uid)return;state.charlottePublic=s.exists()?s.val():null;state.charlottePublicState='ready';state.charlottePublicError='';renderCharlotteStatus()},error=>{if(state.user?.uid!==uid)return;state.charlottePublicState='error';state.charlottePublicError=profileDataError(error);renderCharlotteStatus()}));
  state.userUnsubs.push(onValue(ref(db,`charlotteSync/${uid}`),s=>{state.charlotteSync=s.exists()?s.val():null;renderCharlotteSync();renderAccount();loadPokemonSources();renderCollection();renderStore();renderPokemonInventory()}));
  state.userUnsubs.push(onValue(ref(db,`siteProgress/${uid}`),snapshot=>{state.siteProgress=snapshot.val()||null;renderSiteProgress()},error=>console.warn('[SITE XP]',error?.code||error?.message||error)));
  state.userUnsubs.push(onValue(ref(db,`siteWallets/${uid}`),s=>{state.siteWallet=s.exists()?s.val():null;renderAccount()},e=>console.warn('[SITE WALLET] Firebase não autorizou leitura da carteira:',e?.code||e?.message||e)));
  state.userUnsubs.push(onValue(ref(db,`siteBridgeResults/${uid}`),s=>{state.bridgeResults=s.exists()?s.val():{}}));
  state.userUnsubs.push(onValue(ref(db,`siteSlotsPending/${uid}`),sn=>{
    if(!sn.exists()||!state.user||state.user.uid!==uid)return;
    const spin=sn.val();if(spin?.jobId)watchSlotSettlement(spin.jobId,spin.bet,spin.payout);
  },e=>console.warn('[SLOTS] Reserva indisponível:',e?.message||e)));
  state.userUnsubs.push(onValue(ref(db,`siteInventory/${uid}`),s=>{state.siteInventory=s.exists()?s.val():{};renderStore()}));
  state.userUnsubs.push(onValue(ref(db,`siteCustomization/${uid}`),s=>{state.siteCustomization=s.exists()?s.val():{};applyCustomization();renderStore();syncPublicCustomization().catch(()=>{})}));
  state.userUnsubs.push(onValue(ref(db,'siteStoreCatalog'),sn=>{state.storeCatalog=sn.exists()?sn.val():{};mergeRemoteStoreCatalog(state.storeCatalog);renderStore();applyCustomization();}));
  state.userUnsubs.push(onValue(query(ref(db,`supportChats/${uid}/messages`),orderByChild('createdAt'),limitToLast(120)),sn=>{state.supportChat.messages=sn.exists()?sn.val():{};renderSupportChat()}));
  state.userUnsubs.push(onValue(ref(db,`pokemonSiteChallenges/${uid}`),s=>renderDuelInbox(s.exists()?s.val():{})));
  state.userUnsubs.push(onValue(ref(db,`pokemonSiteDuelIndex/${uid}`),s=>handleDuelIndex(s.exists()?s.val():{})));
  state.userUnsubs.push(onValue(ref(db,`pokemonSiteEncounter/${uid}`),s=>{state.pokemonEncounter=s.exists()?s.val():null;renderWildEncounter()}));
  state.userUnsubs.push(onValue(ref(db,`pokemonHealing/${uid}`),s=>{state.pokemonHealing=s.exists()?s.val():{};renderHealingList();renderCollection()}));
  state.userUnsubs.push(onValue(ref(db,'pokemonSiteRaid/current'),s=>{state.siteRaid=s.exists()?s.val():null;renderSiteRaid()}));
  state.userUnsubs.push(onValue(ref(db,'pokemonSiteRaidConfig'),s=>{state.siteRaidConfig=s.exists()?s.val():{};renderSiteRaid()}));

  state.userUnsubs.push(onValue(ref(db,`ticTacToeIndex/${uid}`),s=>{state.ttt.index=s.exists()?s.val():{};handleTttIndex(state.ttt.index)},e=>gameRealtimeListenerError('ticTacToeIndex',e)));
  state.userUnsubs.push(onValue(ref(db,`blackjackIndex/${uid}`),s=>{state.blackjack.index=s.exists()?s.val():{};handleBlackjackIndex(state.blackjack.index)},e=>gameRealtimeListenerError('blackjackIndex',e)));
  state.userUnsubs.push(onValue(ref(db,`hangmanIndex/${uid}`),s=>{state.hangman.index=s.exists()?s.val():{};handleHangmanIndex(state.hangman.index)},e=>gameRealtimeListenerError('hangmanIndex',e)));
  state.userUnsubs.push(onValue(ref(db,`siteGameChallenges/${uid}`),s=>{state.siteGameChallenges=s.exists()?s.val():{};renderSiteGameChallenges();renderNotifications()},e=>gameRealtimeListenerError('siteGameChallenges',e)));
  state.userUnsubs.push(onValue(query(ref(db,'siteUpdates'),orderByChild('createdAt'),limitToLast(60)),s=>{state.updates=s.exists()?s.val():{};renderUpdates()}));
  state.userUnsubs.push(onValue(ref(db,`siteNotificationDismissed/${uid}`),s=>{state.notificationDismissed=s.exists()?s.val():{};renderNotifications()}));
  let notificationBoot=true,notificationNewestAt=0;
  state.userUnsubs.push(onValue(query(ref(db,`siteNotifications/${uid}`),orderByChild('createdAt'),limitToLast(100)),s=>{
    const previousNewest=notificationNewestAt;
    state.notifications=s.exists()?s.val():{};
    const rows=uniqueNotificationRows(state.notifications);
    notificationNewestAt=rows.reduce((m,n)=>Math.max(m,Number(n.createdAt||0)),0);
    renderNotifications();
    if(!notificationBoot){const fresh=rows.filter(n=>Number(n.createdAt||0)>previousNewest).sort((a,b)=>Number(a.createdAt||0)-Number(b.createdAt||0));if(fresh.length){playNotificationTone();showBrowserNotification(fresh.at(-1))}}
    notificationBoot=false;
  }));
  state.userUnsubs.push(onValue(ref(db,`siteBans/${uid}`),s=>{state.ban=s.exists()?s.val():null;applySiteBan()}));
  // Fallback leve: se um listener do Firebase for cancelado (ex.: regras foram publicadas com o site aberto),
  // convites e partidas continuam aparecendo sem precisar recarregar a página.
  scheduleGameRealtimeSync(350);
  // Listeners são a via principal; uma revisão lenta recupera estados perdidos sem
  // quatro novas leituras do Firebase a cada 1,2 segundo por jogador.
  state.gameRealtimePoll=setInterval(()=>{if(!document.hidden)syncSiteGameRealtimeState().catch(()=>{});},45000);
}

function generatedTone(freq=720,duration=.12){
  try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;const ctx=new Ctx(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=freq;gain.gain.value=.035;osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration);setTimeout(()=>ctx.close().catch(()=>{}),Math.ceil((duration+.15)*1000))}catch{}
}
function playSiteSound(name,fallbackFreq=720){
  try{const audio=new Audio(`/assets/audio/${name}.mp3`);audio.volume=.35;audio.play().catch(()=>generatedTone(fallbackFreq))}catch{generatedTone(fallbackFreq)}
}

// Sons personalizados: os MP3 em /assets/audio/custom/ são carregados uma vez
// e ficam prontos no AudioContext depois da primeira interação. Isso evita o bloqueio
// de autoplay do mobile em sons disparados depois de Firebase/bridge (turno, Pokémon etc.).
const GAME_AUDIO_VERSION='20261022-v13-audio';
const CUSTOM_GAME_SOUND_FILES=Object.freeze({
  notification:['notification.mp3'],victory:['victory.mp3'],defeat:['defeat.mp3'],select:['select.mp3'],move:['move.mp3'],turn:['turn.mp3'],start:['start.mp3'],
  accept:['accept.mp3'],reject:['reject.mp3'],card:['select.mp3'],stand:['turn.mp3'],correct:['correct.mp3'],wrong:['wrong.mp3'],draw:['draw.mp3'],switch:['move.mp3'],
  reelStop:['select.mp3'],coins:['money-win.mp3'],debit:['wrong.mp3'],jackpot:['money-win.mp3'],purchase:['purchase-customization.mp3'],
  slotSpin:['slot-spin.mp3'],pokemonEncounter:['pokemon-encounter (2).mp3','pokemon-encounter.mp3'],pokemonHit:['pokemon-hit.mp3'],pokemonBall:['move.mp3'],pokemonCapture:['correct.mp3']
});
function customGameSoundUrls(kind){
  const files=CUSTOM_GAME_SOUND_FILES[kind]||[];
  return files.map(file=>`${['notification','victory'].includes(kind)?'/assets/audio/':'/assets/audio/custom/'}${encodeURIComponent(file)}?v=${GAME_AUDIO_VERSION}`);
}
function customGameSoundPath(kind){return customGameSoundUrls(kind)[0]||''}

let gameSfxCtx=null;
const customGameSoundBuffers=new Map();
const customGameSoundLoads=new Map();
function gameSfxContext(){
  try{
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx)return null;
    if(!gameSfxCtx||gameSfxCtx.state==='closed')gameSfxCtx=new Ctx();
    if(gameSfxCtx.state==='suspended')gameSfxCtx.resume().catch(()=>{});
    return gameSfxCtx;
  }catch{return null}
}
async function preloadCustomGameSound(kind){
  if(customGameSoundBuffers.has(kind))return customGameSoundBuffers.get(kind);
  if(customGameSoundLoads.has(kind))return customGameSoundLoads.get(kind);
  const task=(async()=>{
    const ctx=gameSfxContext();if(!ctx)return null;
    for(const src of customGameSoundUrls(kind)){
      try{
        const response=await fetch(src,{cache:'no-store'});
        if(!response.ok)continue;
        const bytes=await response.arrayBuffer();
        const buffer=await ctx.decodeAudioData(bytes.slice(0));
        if(buffer){customGameSoundBuffers.set(kind,buffer);return buffer}
      }catch{}
    }
    return null;
  })().finally(()=>customGameSoundLoads.delete(kind));
  customGameSoundLoads.set(kind,task);return task;
}
function playDecodedGameSound(buffer,{volume=.38,loop=false}={}){
  try{
    const ctx=gameSfxContext();if(!ctx||!buffer)return null;
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=buffer;source.loop=!!loop;gain.gain.value=Math.max(0,Math.min(1,Number(volume)||.38));
    source.connect(gain);gain.connect(ctx.destination);source.start(0);
    let stopped=false;
    return{stop(){if(stopped)return;stopped=true;try{source.stop()}catch{}},pause(){this.stop()}};
  }catch{return null}
}
function tryCustomGameSound(kind,{volume=.38,loop=false,fallback=null}={}){
  let failed=false,controller=null,audio=null,stopped=false;
  const useFallback=()=>{if(failed||stopped)return;failed=true;if(typeof fallback==='function')fallback()};
  const cached=customGameSoundBuffers.get(kind);
  if(cached){controller=playDecodedGameSound(cached,{volume,loop});if(controller)return controller}

  // Prepara o buffer para sons assíncronos futuros e tenta tocar imediatamente em cliques diretos.
  preloadCustomGameSound(kind).catch(()=>{});
  const src=customGameSoundPath(kind);if(!src){useFallback();return null}
  try{
    audio=new Audio(src);audio.volume=Math.max(0,Math.min(1,Number(volume)||.38));audio.loop=!!loop;audio.preload='auto';
    audio.addEventListener('error',useFallback,{once:true});
    const promise=audio.play();
    if(promise?.catch)promise.catch(()=>{
      const ready=customGameSoundBuffers.get(kind);
      if(ready&&!stopped){controller=playDecodedGameSound(ready,{volume,loop});if(controller)return}
      useFallback();
    });
    return{
      pause(){stopped=true;try{audio?.pause?.()}catch{};try{controller?.stop?.()}catch{}},
      stop(){this.pause()}
    };
  }catch{useFallback();return null}
}
function playNotificationTone(){tryCustomGameSound('notification',{fallback:()=>playSiteSound('notification',720)})}
function playVictoryTone(){tryCustomGameSound('victory',{volume:.45,fallback:()=>playSiteSound('victory',920)})}
function playDefeatTone(){tryCustomGameSound('defeat',{volume:.45,fallback:()=>playSiteSound('defeat',190)})}

function gameSfxTone(freq,delay=0,duration=.07,volume=.028,type='sine'){
  try{
    const ctx=gameSfxContext();if(!ctx)return;
    const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+Math.max(0,delay);
    osc.type=type;osc.frequency.setValueAtTime(Math.max(40,Number(freq||440)),t);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(Math.max(.001,volume),t+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,t+Math.max(.025,duration));
    osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+Math.max(.03,duration)+.02);
  }catch{}
}
function playGameSfx(kind){
  const patterns={
    select:[[520,0,.045,.018,'square'],[690,.045,.05,.016,'sine']],
    move:[[330,0,.05,.024,'square'],[470,.045,.065,.02,'triangle']],
    turn:[[620,0,.06,.022,'sine'],[820,.075,.08,.025,'sine']],
    start:[[430,0,.05,.02,'triangle'],[620,.07,.06,.024,'triangle'],[840,.145,.09,.026,'sine']],
    accept:[[560,0,.05,.02,'sine'],[760,.06,.08,.024,'sine']],
    reject:[[350,0,.055,.018,'square'],[240,.055,.08,.018,'triangle']],
    card:[[420,0,.04,.018,'triangle'],[540,.035,.045,.018,'triangle']],
    stand:[[520,0,.045,.018,'sine'],[390,.055,.08,.018,'sine']],
    correct:[[650,0,.05,.02,'sine'],[880,.055,.075,.025,'sine']],
    wrong:[[250,0,.07,.022,'sawtooth'],[180,.07,.09,.018,'triangle']],
    draw:[[440,0,.07,.018,'sine'],[440,.09,.07,.018,'sine']],
    switch:[[360,0,.045,.02,'triangle'],[610,.055,.075,.022,'triangle']],
    reelStop:[[300,0,.035,.025,'square'],[220,.035,.055,.018,'triangle']],
    coins:[[880,0,.045,.024,'sine'],[1080,.05,.045,.025,'sine'],[1320,.10,.055,.027,'sine'],[1640,.16,.08,.03,'sine']],
    debit:[[320,0,.05,.02,'square'],[230,.055,.075,.022,'triangle']],
    jackpot:[[740,0,.05,.026,'sine'],[980,.06,.05,.028,'sine'],[1240,.12,.06,.03,'sine'],[1560,.19,.09,.032,'sine']],
    purchase:[[520,0,.045,.02,'triangle'],[760,.055,.06,.024,'sine'],[1040,.12,.085,.028,'sine']]
  };
  if(kind==='victory'){playVictoryTone();return}
  if(kind==='defeat'){playDefeatTone();return}
  const fallback=()=>{(patterns[kind]||patterns.select).forEach(([f,d,du,v,t])=>gameSfxTone(f,d,du,v,t))};
  tryCustomGameSound(kind,{volume:['coins','jackpot','purchase'].includes(kind)?.44:.34,fallback});
}

let gameAudioPrimed=false;
function primeGameAudio(){
  try{gameSfxContext()?.resume?.().catch(()=>{})}catch{}
  if(gameAudioPrimed)return;gameAudioPrimed=true;
  // Estes são os MP3 que já existem na pasta custom enviada pelo usuário.
  ['select','move','turn','start','accept','reject','correct','wrong','draw','coins','purchase','slotSpin','pokemonEncounter','pokemonHit','defeat','notification','victory'].forEach(kind=>preloadCustomGameSound(kind).catch(()=>{}));
}
document.addEventListener('pointerdown',primeGameAudio,{capture:true,passive:true,once:true});
document.addEventListener('touchstart',primeGameAudio,{capture:true,passive:true,once:true});
document.addEventListener('keydown',primeGameAudio,{capture:true,once:true});

function startGeneratedSlotSpinSound(){
  let timer=null,step=0,stopped=false;
  const ctx=gameSfxContext();if(!ctx)return()=>{};
  const tick=()=>{
    if(stopped)return;
    try{
      const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;
      osc.type='square';osc.frequency.value=190+(step%6)*34;
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.022,t+.006);gain.gain.exponentialRampToValueAtTime(.0001,t+.055);
      osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.06);step++;
    }catch{}
  };
  tick();timer=setInterval(tick,82);
  return()=>{if(stopped)return;stopped=true;if(timer)clearInterval(timer)};
}
function startSlotSpinSound(){
  let stopped=false,fallbackStop=null,fallbackStarted=false;
  const startFallback=()=>{if(stopped||fallbackStarted)return;fallbackStarted=true;fallbackStop=startGeneratedSlotSpinSound()};
  const custom=tryCustomGameSound('slotSpin',{volume:.38,loop:true,fallback:startFallback});
  if(!custom)startFallback();
  return()=>{if(stopped)return;stopped=true;try{custom?.pause?.()}catch{};fallbackStop?.()};
}
function playPokemonSound(kind){
  const map={
    encounter:['pokemonEncounter','pokemon-encounter',620],
    hit:['pokemonHit','pokemon-hit',180],
    ball:['pokemonBall','pokemon-ball',520],
    capture:['pokemonCapture','pokemon-capture',920]
  };
  const row=map[kind];if(!row)return;
  tryCustomGameSound(row[0],{fallback:()=>playSiteSound(row[1],row[2])});
}

// SLOTS GREMORY: sorteio e carteira no servidor Charlotte/Highway, via Firebase.
// A Vercel NÃO tem acesso Firebase Admin; recibo idempotente impede giros duplicados.
const SLOT_SYMBOLS=['♛','✦','◆','♥','☾','⚡','7'];
let slotBusy=false;
const slotWait=ms=>new Promise(r=>setTimeout(r,ms));
let activeSlotJob='',slotSettlementUnsub=null,slotSettlementTimer=null;
async function querySlotStatus(spinId=''){
  if(!state.user)throw new Error('Entre na sua conta.');
  const uid=state.user.uid;
  const id=String(spinId||'');
  if(id&&!/^spin_[a-f0-9]{32}$/.test(id))throw new Error('Identificador de giro inválido.');
  const [walletSnap,legacySnap,jobSnap,resultSnap]=await Promise.all([
    get(ref(db,`siteWallets/${uid}`)),get(ref(db,`siteSlotsPending/${uid}`)),
    id?get(ref(db,`siteBridgeJobs/${uid}/${id}`)):Promise.resolve(null),
    id?get(ref(db,`siteBridgeResults/${uid}/${id}`)):Promise.resolve(null)
  ]);
  const wallet=walletSnap.val()||{},receipt=id?(wallet.receipts?.[id]||null):null;
  const legacy=legacySnap.val()||null;
  if(receipt?.kind==='slot')return{ok:true,status:'done',spinId:id,bet:receipt.bet,balance:receipt.balance,spin:receipt.spin};
  const result=resultSnap?.val?.()||null;
  if(result?.ok===false)return{status:'error',error:result.error||'Giro não concluído.',pending:!!legacy};
  if(legacy)return{status:'legacy_pending',pending:true,spinId:id,balance:wallet.balance};
  if(jobSnap?.exists())return{status:'processing',pending:true,spinId:id,balance:wallet.balance};
  return{status:'none',pending:false,spinId:id,balance:wallet.balance};
}
function showSpinResult(spin,balance){
  const syms=Array.isArray(spin.symbols)?spin.symbols:[];
  const reels=[$('slotReel1'),$('slotReel2'),$('slotReel3')];
  syms.forEach((v,i)=>{if(reels[i])reels[i].textContent=v});
  if(Number.isSafeInteger(Number(balance))){state.siteWallet={...(state.siteWallet||{}),balance:Number(balance)};renderAccount()}
  const payout=Number(spin.payout||0),jackpot=!!spin.jackpot;
  if($('slotsStatus'))$('slotsStatus').textContent=jackpot?'JACKPOT!':payout>0?'Você ganhou!':'Sem prêmio';
  if($('slotsLastWin'))$('slotsLastWin').textContent=`${syms.join(' ')} • ${payout?'prêmio ₹'+formatNumber(payout):'sem prêmio'} • saldo ₹${formatNumber(balance)}`;
  if(jackpot){playGameSfx('jackpot');showGameResult({title:'JACKPOT!',text:`Prêmio ₹${formatNumber(payout)}.`,win:true,icon:'7'});}
  else if(payout>0)playGameSfx('coins');else playGameSfx('debit');
}
async function runSlotsSpin(){
  if(slotBusy)return;
  if(!state.user)return toast('Entre na sua conta para jogar.');
  if(!linkedCharlotte())return toast('Vincule a Charlotte para usar rúpias.');
  const bet=Number($('slotsBetInput')?.value||0);
  if(!Number.isSafeInteger(bet)||bet<10||bet>1000000000)return toast('A aposta deve ficar entre ₹10 e ₹1.000.000.000.');
  const key=`gremory_site_spin_${state.user.uid}`;
  const oldId=(()=>{try{return sessionStorage.getItem(key)||''}catch{return''}})();
  if(oldId){
    try{
      const status=await querySlotStatus(oldId);
      if(status.status==='done'){try{sessionStorage.removeItem(key)}catch{}showSpinResult(status.spin,status.balance);return toast('Giro anterior recuperado. Clique novamente para fazer outro.');}
      if(status.status==='none'||status.status==='error'&&!status.pending){try{sessionStorage.removeItem(key)}catch{}return toast('Giro anterior não concluído. Confira o saldo antes de girar novamente.');}
      return toast('O giro anterior ainda está em análise; nenhuma aposta nova foi cobrada.',6500);
    }catch(e){return toast('Não foi possível verificar a aposta anterior. Não faça outra até reconectar.',6500)}
  }
  const balance=Number(accountSnapshot().balance||0);
  if((state.siteWallet||state.charlotteSync?.account)&&balance<bet)return toast(`Saldo insuficiente: ₹${formatNumber(balance)}.`);
  const requestId='spin_'+crypto.randomUUID().replace(/-/g,'');
  slotBusy=true;
  const btn=$('slotsSpinBtn'),reels=[$('slotReel1'),$('slotReel2'),$('slotReel3')];
  if(btn)btn.disabled=true;
  reels.forEach(e=>e?.classList.add('spinning'));
  if($('slotsStatus'))$('slotsStatus').textContent='Girando...';
  const began=Date.now(),stopSound=startSlotSpinSound();
  let timer=setInterval(()=>reels.forEach(e=>{if(e)e.textContent=SLOT_SYMBOLS[Math.floor(Math.random()*SLOT_SYMBOLS.length)]}),80);
  const stop=()=>{if(timer){clearInterval(timer);timer=null}try{stopSound()}catch{}reels.forEach(e=>e?.classList.remove('spinning'))};
  try{
    try{sessionStorage.setItem(key,requestId)}catch{}
    const r=await bridgeRequest('slots_spin',{bet,requestId},35000,true,requestId);
    await slotWait(Math.max(0,1200-(Date.now()-began)));
    stop();
    showSpinResult(r.spin||r,r.balance);
    try{sessionStorage.removeItem(key)}catch{}
  }catch(e){
    stop();
    const status=await querySlotStatus(requestId).catch(()=>null);
    if(status?.status==='done'){showSpinResult(status.spin,status.balance);try{sessionStorage.removeItem(key)}catch{};toast('Giro recuperado com segurança.');}
    else if(status?.status==='none'||(status?.status==='error'&&!status.pending)){
      try{sessionStorage.removeItem(key)}catch{}
      if($('slotsStatus'))$('slotsStatus').textContent='Giro não realizado';
      toast(e.message||'Não foi possível girar.',6000);
    }else{
      if($('slotsStatus'))$('slotsStatus').textContent='Giro aguardando confirmação';
      if($('slotsLastWin'))$('slotsLastWin').textContent='Operação pendente. O mesmo giro será verificado antes de uma nova aposta.';
      toast('O servidor ainda não confirmou a aposta; não será feita cobrança duplicada.',6500);
    }
  }finally{slotBusy=false;if(btn)btn.disabled=false}
}
// Delegação também funciona no mobile.
document.addEventListener('click',ev=>{
  const target=ev.target instanceof Element?ev.target:null;if(!target)return;
  const betBtn=target.closest('[data-slot-bet]');
  if(betBtn){playGameSfx('select');if($('slotsBetInput'))$('slotsBetInput').value=betBtn.dataset.slotBet||'50';return;}
  if(target.closest('#slotsSpinBtn')){ev.preventDefault();runSlotsSpin().catch(e=>toast(e?.message||'Erro no Slots.'));}
},{passive:false});

function notificationStorageKey(suffix='seen'){
  return `gremory:notif:${suffix}:${state.user?.uid||'guest'}`
}
function notificationLastSeen(){return Number(localStorage.getItem(notificationStorageKey('seen'))||0)}
function notificationReadIds(){try{return new Set(JSON.parse(localStorage.getItem(notificationStorageKey('read'))||'[]'))}catch{return new Set()}}
function saveNotificationReadIds(set){localStorage.setItem(notificationStorageKey('read'),JSON.stringify([...set].slice(-300)))}
function notificationDismissedKeys(){try{return new Set(JSON.parse(localStorage.getItem(notificationStorageKey('dismissed'))||'[]'))}catch{return new Set()}}
function saveNotificationDismissedKeys(set){localStorage.setItem(notificationStorageKey('dismissed'),JSON.stringify([...set].slice(-500)))}
function notificationSignature(n){return [String(n?.type||''),String(n?.title||''),String(n?.text||''),String(n?.link||''),String(n?.imageUrl||'')].join('\u241f')}
function notificationPersistentKey(n){
  const type=String(n?.type||'');
  const source=type==='game_challenge'?`game:${n?.challengeId||n?.id||''}`:notificationSignature(n);
  let h=2166136261;
  for(let i=0;i<source.length;i++){h^=source.charCodeAt(i);h=Math.imul(h,16777619)}
  return `n_${(h>>>0).toString(16)}`
}
function notificationWasDismissed(n){
  if(!n)return false;
  const key=notificationPersistentKey(n);
  return Boolean(state.notificationDismissed?.[key])||notificationDismissedKeys().has(key)
}
function findNotificationById(id){
  if(!id)return null;
  const raw=state.notifications?.[id];
  if(raw)return{id,...raw};
  return siteGameChallengeNotificationRows().find(n=>String(n.id)===String(id))||null
}
async function persistNotificationDismissed(n){
  if(!state.user||!n)return;
  const key=notificationPersistentKey(n),local=notificationDismissedKeys();
  local.add(key);saveNotificationDismissedKeys(local);
  state.notificationDismissed={...(state.notificationDismissed||{}),[key]:{seenAt:Date.now(),notificationId:String(n.id||''),type:String(n.type||'')}};
  try{await set(ref(db,`siteNotificationDismissed/${state.user.uid}/${key}`),{seenAt:Date.now(),notificationId:String(n.id||''),type:String(n.type||'')})}catch{}
}
function markNotificationRead(target){
  const n=typeof target==='object'&&target?target:findNotificationById(target);
  const id=String(n?.id||target||'');if(!id)return;
  const setIds=notificationReadIds();setIds.add(id);saveNotificationReadIds(setIds);
  // Convites de jogo continuam visíveis até Aceitar/Recusar; só avisos comuns somem após abrir.
  if(n&&n.type!=='game_challenge')persistNotificationDismissed(n).finally(()=>renderNotifications());else renderNotifications()
}
function markAllNotificationsSeen(){localStorage.setItem(notificationStorageKey('seen'),String(Date.now()));localStorage.removeItem(notificationStorageKey('read'));renderNotifications()}
function isNotificationUnread(n){return !notificationWasDismissed(n)&&Number(n?.createdAt||0)>notificationLastSeen()&&!notificationReadIds().has(String(n?.id||''))}
function notificationCategory(n){
  const type=String(n?.type||'').toLowerCase();
  if(['friend_request','pokemon_duel','ttt','blackjack','hangman','game_challenge','watch_invite','sc_invite','tinder_match','friend','social'].includes(type))return'social';
  return'team';
}
function notificationCategoryLabel(n){return notificationCategory(n)==='social'?'Amigos':'Equipe'}
function browserNotificationsEnabled(){return typeof Notification!=='undefined'&&Notification.permission==='granted'&&localStorage.getItem('gremory:browserNotifications')==='1'}
async function setBrowserNotifications(enabled){
  if(!enabled){localStorage.setItem('gremory:browserNotifications','0');renderAccount();return false}
  if(typeof Notification==='undefined'){toast('Este navegador não oferece notificações do sistema.');renderAccount();return false}
  let permission=Notification.permission;
  if(permission!=='granted')permission=await Notification.requestPermission();
  const ok=permission==='granted';localStorage.setItem('gremory:browserNotifications',ok?'1':'0');renderAccount();
  toast(ok?'Notificações ativadas.':'As notificações não foram liberadas pelo navegador.');return ok
}
function showBrowserNotification(n){
  if(!browserNotificationsEnabled()||!n)return;
  try{
    const notice=new Notification(n.title||'Gremory',{body:String(n.text||'').slice(0,180),icon:'/assets/icons/icon-192.png',badge:'/assets/icons/icon-192.png',tag:`gremory-${n.id||n.createdAt||Date.now()}`,renotify:false});
    notice.onclick=()=>{window.focus();markNotificationRead(n);if(n.type==='game_challenge'){state.notificationFilter='social';renderNotifications();openModal('notificationModal')}else if(n.link?.startsWith('#'))navigate(n.link.slice(1));notice.close()}
  }catch{}
}
function siteGameChallengeNotificationRows(){
  return Object.entries(state.siteGameChallenges||{}).map(([challengeId,ch])=>{
    const meta=SITE_GAME_META[ch?.type]||{};
    return {
      id:`game_${challengeId}`,
      type:'game_challenge',
      gameType:ch?.type||'',
      challengeId,
      title:`Convite para ${meta.label||'jogo'}`,
      text:`${ch?.fromName||'Um amigo'} desafiou você para ${meta.label||'uma partida'}.`,
      link:'#friends',
      actorUid:ch?.fromUid||'',
      createdAt:Number(ch?.createdAt||0),
      sound:true,
      virtual:true
    };
  });
}
function uniqueNotificationRows(source=state.notifications){
  const rows=[
    ...Object.entries(source||{}).map(([id,v])=>({id,...(v||{})})),
    ...siteGameChallengeNotificationRows()
  ].sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0)).filter(n=>!notificationWasDismissed(n));
  const latestBySignature=new Map(),unique=[];
  for(const n of rows){const sig=notificationSignature(n),created=Number(n.createdAt||0),latest=latestBySignature.get(sig);if(latest!=null&&Math.abs(latest-created)<=30000)continue;latestBySignature.set(sig,created);unique.push(n)}
  return unique;
}
function ensureNotificationDetailModal(){
  let modal=$('notificationDetailModal');if(modal)return modal;
  modal=document.createElement('div');modal.className='modal';modal.id='notificationDetailModal';modal.setAttribute('aria-hidden','true');
  modal.innerHTML=`<button class="modal-backdrop" type="button" aria-label="Fechar"></button><div class="modal-card notification-detail-card"><button class="modal-close" type="button" aria-label="Fechar">×</button><span class="tag">NOTIFICAÇÃO</span><h2 id="notificationDetailTitle">Aviso da Gremory</h2><img id="notificationDetailImage" alt="" class="notification-detail-image"><p id="notificationDetailText"></p><small id="notificationDetailTime"></small></div>`;
  document.body.appendChild(modal);modal.querySelector('.modal-backdrop')?.addEventListener('click',()=>closeModal('notificationDetailModal'));modal.querySelector('.modal-close')?.addEventListener('click',()=>closeModal('notificationDetailModal'));return modal
}
function openNotificationDetail(n){
  ensureNotificationDetailModal();markNotificationRead(n);$('notificationDetailTitle').textContent=n?.title||'Notificação';$('notificationDetailText').textContent=n?.text||'';$('notificationDetailTime').textContent=shortDateTime(n?.createdAt);const img=$('notificationDetailImage'),url=String(n?.imageUrl||'').trim();if(img){if(url){img.src=url;img.hidden=false}else{img.removeAttribute('src');img.hidden=true}}closeModal('notificationModal');openModal('notificationDetailModal')
}
async function deleteSiteNotification(id){if(!state.user||!id)return;const n=state.notifications?.[id]?{id,...state.notifications[id]}:null;try{if(n)await persistNotificationDismissed(n);await remove(ref(db,`siteNotifications/${state.user.uid}/${id}`));const read=notificationReadIds();read.delete(String(id));saveNotificationReadIds(read);renderNotifications();toast('Notificação apagada.')}catch(e){toast(permissionMessage(e,'Não foi possível apagar a notificação.'))}}
async function clearSiteNotifications(){if(!state.user)return;const rows=Object.entries(state.notifications||{}).map(([id,v])=>({id,...(v||{})})),ids=rows.map(n=>n.id);if(!ids.length)return toast('Sua caixa já está vazia.');try{await Promise.all(rows.map(n=>persistNotificationDismissed(n)));await Promise.all(ids.map(id=>remove(ref(db,`siteNotifications/${state.user.uid}/${id}`))));localStorage.removeItem(notificationStorageKey('read'));localStorage.setItem(notificationStorageKey('seen'),String(Date.now()));renderNotifications();toast('Notificações apagadas.')}catch(e){toast(permissionMessage(e,'Não foi possível limpar as notificações.'))}}
function renderNotifications(){
  const all=uniqueNotificationRows(),readIds=notificationReadIds();const unseen=all.filter(x=>Number(x.createdAt||0)>notificationLastSeen()&&!readIds.has(String(x.id))).length,badge=$('notificationBadge');
  if(badge){badge.hidden=!unseen;badge.textContent=String(Math.min(99,unseen))}
  const team=all.filter(x=>notificationCategory(x)==='team'),social=all.filter(x=>notificationCategory(x)==='social');if($('notificationTeamCount'))$('notificationTeamCount').textContent=String(team.length);if($('notificationSocialCount'))$('notificationSocialCount').textContent=String(social.length);$$('[data-notification-filter]').forEach(b=>b.classList.toggle('active',b.dataset.notificationFilter===state.notificationFilter));
  const rows=state.notificationFilter==='all'?all:state.notificationFilter==='social'?social:team;const box=$('notificationList');if(!box)return;box.innerHTML='';
  if(!rows.length){box.innerHTML=`<div class="empty-state small">${state.notificationFilter==='social'?'Nenhuma notificação de amigos ou jogos.':'Nenhum aviso da equipe.'}</div>`;return}
  rows.slice(0,60).forEach(n=>{
    const row=document.createElement('div');row.className='notification-row-wrap'+(isNotificationUnread(n)?' unread':'')+(n.type==='game_challenge'?' game-challenge':'');
    const d=document.createElement('button');d.type='button';d.className='notification-row';const head=document.createElement('div');head.className='notification-row-head';const st=document.createElement('strong');st.textContent=n.title||'Notificação';const kind=document.createElement('em');kind.textContent=notificationCategoryLabel(n);head.append(st,kind);const sm=document.createElement('span');sm.textContent=n.text||'';const time=document.createElement('small');time.textContent=shortDateTime(n.createdAt);d.append(head,sm,time);
    d.onclick=()=>{markNotificationRead(n);if(n.type==='game_challenge')return;if(n.type==='watch_invite'&&n.watchCode){closeModal('notificationModal');navigate('watch');joinWatchRoom(n.watchCode).catch(e=>toast(e.message));return}if(n.type==='sc_invite'&&n.roomCode){closeModal('notificationModal');openStreetChavesInvite(n.roomCode);return}if(n.imageUrl||n.type==='admin_notice'||n.type==='site_update'){openNotificationDetail(n);return}if(n.link?.startsWith('#')){closeModal('notificationModal');navigate(n.link.slice(1));return}openNotificationDetail(n)};
    row.appendChild(d);
    if(n.type==='game_challenge'&&n.challengeId){
      const actions=document.createElement('div');actions.className='notification-game-actions';
      const yes=document.createElement('button');yes.type='button';yes.className='btn primary';yes.textContent='Aceitar';
      yes.onclick=async ev=>{ev.stopPropagation();const ch=state.siteGameChallenges?.[n.challengeId];if(!ch)return toast('Esse convite não está mais disponível.');try{yes.disabled=true;no.disabled=true;markNotificationRead(n);await acceptSiteGameChallenge({id:n.challengeId,...ch});closeModal('notificationModal')}catch(e){toast(permissionMessage(e,e.message||'Não foi possível aceitar.'))}finally{yes.disabled=false;no.disabled=false}};
      const no=document.createElement('button');no.type='button';no.className='btn';no.textContent='Recusar';
      no.onclick=async ev=>{ev.stopPropagation();try{yes.disabled=true;no.disabled=true;markNotificationRead(n);await rejectSiteGameChallenge(n.challengeId)}catch(e){toast(permissionMessage(e,e.message||'Não foi possível recusar.'))}finally{yes.disabled=false;no.disabled=false}};
      actions.append(yes,no);row.appendChild(actions);
    }else{
      const del=document.createElement('button');del.className='notification-delete';del.type='button';del.title='Apagar';del.textContent='×';del.onclick=ev=>{ev.stopPropagation();deleteSiteNotification(n.id)};row.appendChild(del)
    }
    box.appendChild(row)
  })
}
$$('[data-notification-filter]').forEach(btn=>btn.addEventListener('click',()=>{state.notificationFilter=btn.dataset.notificationFilter||'team';renderNotifications()}));
$('notificationBtn')?.addEventListener('click',()=>{const all=uniqueNotificationRows();const hasGameInvite=all.some(n=>n.type==='game_challenge');const hasUnreadSocial=all.some(n=>notificationCategory(n)==='social'&&isNotificationUnread(n));if(hasGameInvite||hasUnreadSocial)state.notificationFilter='social';markAllNotificationsSeen();renderNotifications();openModal('notificationModal')});
$('notificationMarkAllBtn')?.addEventListener('click',()=>{markAllNotificationsSeen();toast('Notificações marcadas como vistas.')});
$('notificationClearAllBtn')?.addEventListener('click',()=>clearSiteNotifications());
$('profileBrowserNotify')?.addEventListener('change',e=>setBrowserNotifications(e.target.checked));
function renderUpdates(){
  const box=$('updatesFeed');if(!box)return;
  const rows=Object.entries(state.updates||{}).map(([id,v])=>({id,...v})).sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0));
  box.innerHTML='';
  if(!rows.length){box.innerHTML='<div class="empty-state">Nenhuma atualização publicada.</div>';return}
  rows.slice(0,60).forEach(post=>{
    const art=document.createElement('article');art.className='panel update-card';
    if(post.imageUrl){
      const media=document.createElement('div');media.className='update-card-media';
      const img=document.createElement('img');img.src=post.imageUrl;img.alt='Imagem da atualização';img.loading='lazy';
      media.appendChild(img);art.appendChild(media)
    }
    const copy=document.createElement('div');copy.className='update-card-body';
    const meta=document.createElement('div');meta.className='update-card-meta';
    const small=document.createElement('small');small.textContent=`${post.author||'Gremory'} • ${shortDateTime(post.createdAt)}`;
    meta.appendChild(small);
    if(isSiteAdmin()){
      const idchip=document.createElement('button');idchip.type='button';idchip.className='update-id-chip';idchip.textContent=`ID ${post.id}`;
      idchip.onclick=async()=>{try{await navigator.clipboard.writeText(post.id);toast('ID copiado.')}catch{}};
      const del=document.createElement('button');del.type='button';del.className='mini-btn danger';del.textContent='Apagar';del.onclick=()=>adminDeletePublication(post.id);
      meta.append(idchip,del)
    }
    const text=document.createElement('p');text.className='update-card-text';text.textContent=post.text||'';
    copy.append(meta,text);art.appendChild(copy);box.appendChild(art)
  })
}
function applySiteBan(){
  if(!state.ban?.active||!state.user)return;
  if(state.ban.expiresAt&&Number(state.ban.expiresAt)<=Date.now())return;
  const reason=String(state.ban.reason||'Violação das regras');
  sessionStorage.setItem('gremory:banReason',reason);
  signOut(auth).catch(()=>{});
}
async function submitReport(ev){
  ev.preventDefault();if(!state.user||!currentPublicProfile)return;
  const targetUid=currentPublicProfile.uid;if(!targetUid||targetUid===state.user.uid)return toast('Você não pode denunciar seu próprio perfil.');
  const category=$('reportCategory').value,details=$('reportDetails').value.trim();
  try{
    const rr=push(ref(db,'siteReports'));
    await set(rr,{id:rr.key,reporterUid:state.user.uid,targetUid,category,details:details.slice(0,500),createdAt:Date.now(),status:'open'});
    closeModal('reportModal');$('reportForm').reset();toast('Denúncia enviada para análise.')
  }catch(e){toast(permissionMessage(e,'Não foi possível enviar a denúncia.'))}
}
$('reportForm')?.addEventListener('submit',submitReport);

// Administração do site — visível apenas para o e-mail host.
const REPORT_LABELS={harassment:'Assédio',minor_sexual_content:'Conteúdo sexual envolvendo menores',threats:'Ameaças',gore:'Gore / violência extrema',spam_fraud:'Spam ou fraude',other:'Outro'};

function supportMessagesArray(messages=state.supportChat?.messages||{}){
  return Object.entries(messages||{}).map(([id,v])=>({id,...v})).sort((a,b)=>Number(a.createdAt||0)-Number(b.createdAt||0));
}
function renderSupportMessages(targetId,messages,viewerUid=state.user?.uid){
  const box=$(targetId);if(!box)return;const rows=supportMessagesArray(messages);box.innerHTML='';
  if(!rows.length){box.innerHTML='<div class="empty-state small">Nenhuma mensagem.</div>';return}
  rows.slice(-120).forEach(m=>{const row=document.createElement('div');row.className='support-msg'+(String(m.senderUid||'')===String(viewerUid||'')?' mine':'')+(m.role==='admin'?' admin':'');const name=document.createElement('strong');name.textContent=m.role==='admin'?'Equipe Gremory':(m.senderName||'Usuário');const text=document.createElement('p');text.textContent=m.text||'';const time=document.createElement('small');time.textContent=shortDateTime(m.createdAt);row.append(name,text,time);box.appendChild(row)});box.scrollTop=box.scrollHeight;
}
function renderSupportChat(){renderSupportMessages('supportChatList',state.supportChat?.messages||{},state.user?.uid)}
$('supportChatForm')?.addEventListener('submit',async ev=>{ev.preventDefault();if(!state.user)return;const input=$('supportChatInput'),text=String(input?.value||'').trim().slice(0,500);if(!text)return;try{const mref=push(ref(db,`supportChats/${state.user.uid}/messages`));const createdAt=Date.now();await Promise.all([set(mref,{id:mref.key,senderUid:state.user.uid,senderName:displayName(),role:'user',text,createdAt}),update(ref(db,`supportChats/${state.user.uid}/meta`),{uid:state.user.uid,name:displayName(),username:normalizeUsername(state.profile?.username||''),updatedAt:createdAt,lastText:text.slice(0,120),status:'open'})]);input.value=''}catch(e){toast(permissionMessage(e,'Não foi possível enviar a mensagem.'))}});

async function resolveAdminUid(query){
  const raw=String(query||'').trim();if(!raw)return'';
  const user=normalizeUsername(raw);
  if(raw.startsWith('@')||validUsername(user)){
    const sn=await get(ref(db,`usernames/${user}`)).catch(()=>null);
    if(sn?.exists())return String(sn.val()?.uid||'')
  }
  return raw;
}
async function loadAdminDashboard(){
  if(!isSiteAdmin())return;
  try{
    const [reportsSnap,updatesSnap,directorySnap,bansSnap,supportSnap,backupSnap]=await Promise.all([
      get(ref(db,'siteReports')),get(ref(db,'siteUpdates')),get(ref(db,'directory')),get(ref(db,'siteBans')),get(ref(db,'supportChats')),get(ref(db,'botBackupStatus'))
    ]);
    state.admin.reports=reportsSnap.exists()?reportsSnap.val():{};
    state.admin.updates=updatesSnap.exists()?updatesSnap.val():{};
    state.admin.directory=directorySnap.exists()?directorySnap.val():{};
    state.admin.bans=bansSnap.exists()?bansSnap.val():{};
    state.admin.supportChats=supportSnap.exists()?supportSnap.val():{};
    state.admin.backupStatus=backupSnap.exists()?backupSnap.val():{};
    renderAdminDashboard();renderAdminSupportConversations();renderAdminBackupStatus()
  }catch(e){toast(permissionMessage(e,'Não foi possível carregar a administração.'),5500)}
}
function renderAdminDashboard(){
  if(!isSiteAdmin())return;
  const reports=Object.entries(state.admin.reports||{}).map(([id,v])=>({id,...v})).filter(x=>x.status!=='closed').sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0));
  const updates=Object.entries(state.admin.updates||{}).map(([id,v])=>({id,...v})).sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0));
  if($('adminOpenReports'))$('adminOpenReports').textContent=String(reports.length);
  if($('adminUpdateCount'))$('adminUpdateCount').textContent=String(updates.length);
  if($('adminUserCount'))$('adminUserCount').textContent=String(Object.keys(state.admin.directory||{}).length);renderAdminUsers();

  const reportBox=$('adminReportsList');if(reportBox){reportBox.innerHTML='';if(!reports.length)reportBox.innerHTML='<div class="empty-state small">Nenhuma denúncia aberta.</div>';
    const counts={};reports.forEach(r=>counts[r.targetUid]=(counts[r.targetUid]||0)+1);
    reports.slice(0,80).forEach(r=>{
      const p=state.admin.directory?.[r.targetUid]||{},row=document.createElement('article');row.className='admin-list-row';
      const copy=document.createElement('div');const h=document.createElement('strong');h.textContent=`${p.nome||'Usuário'}${p.username?' (@'+normalizeUsername(p.username)+')':''}`;
      const meta=document.createElement('small');meta.textContent=`${REPORT_LABELS[r.category]||r.category||'Outro'} • ${shortDateTime(r.createdAt)} • ${counts[r.targetUid]} denúncia${counts[r.targetUid]===1?'':'s'}`;
      const details=document.createElement('p');details.textContent=r.details||'Sem detalhes.';
      const idline=document.createElement('code');idline.textContent=`${r.id} • UID ${r.targetUid}`;
      copy.append(h,meta,details,idline);
      const acts=document.createElement('div');acts.className='admin-row-actions';
      const profile=document.createElement('button');profile.className='mini-btn';profile.textContent='Perfil';profile.onclick=()=>openPublicProfile(r.targetUid,p);
      const ban=document.createElement('button');ban.className='mini-btn danger';ban.textContent='Suspender';ban.onclick=()=>adminBanUid(r.targetUid,r.details||REPORT_LABELS[r.category]||'Violação das regras');
      const close=document.createElement('button');close.className='mini-btn';close.textContent='Fechar';close.onclick=()=>adminCloseReport(r.id);
      acts.append(profile,ban,close);row.append(copy,acts);reportBox.appendChild(row)
    })
  }

  const updateBox=$('adminUpdatesList');if(updateBox){updateBox.innerHTML='';if(!updates.length)updateBox.innerHTML='<div class="empty-state small">Nenhuma publicação.</div>';
    updates.slice(0,80).forEach(post=>{
      const row=document.createElement('article');row.className='admin-list-row';
      const copy=document.createElement('div');const h=document.createElement('strong');h.textContent=String(post.text||'Publicação').split(/\r?\n/)[0].slice(0,90)||'Publicação';
      const meta=document.createElement('small');meta.textContent=`${post.author||'Gremory'} • ${shortDateTime(post.createdAt)}`;
      const idline=document.createElement('code');idline.textContent=post.id;copy.append(h,meta,idline);
      const del=document.createElement('button');del.className='mini-btn danger';del.textContent='Apagar';del.onclick=()=>adminDeletePublication(post.id);
      row.append(copy,del);updateBox.appendChild(row)
    })
  }
}
function renderAdminUsers(){const box=$('adminUsersList');if(!box)return;const q=String($('adminUsersFilter')?.value||'').trim().toLowerCase(),rows=Object.entries(state.admin.directory||{}).map(([uid,p])=>({uid,...p})).filter(p=>!q||String(p.nome||'').toLowerCase().includes(q)||String(p.username||'').toLowerCase().includes(q)||p.uid.toLowerCase().includes(q)).sort((a,b)=>String(a.nome||'').localeCompare(String(b.nome||''),'pt-BR')).slice(0,250);box.innerHTML='';if(!rows.length){box.innerHTML='<div class="empty-state small">Nenhum usuário encontrado.</div>';return}rows.forEach(p=>{const row=document.createElement('article');row.className='admin-list-row';row.innerHTML=`<div><strong>${escText(p.nome||'Usuário')}</strong><small>${p.username?'@'+escText(normalizeUsername(p.username))+' • ':''}${escText(p.uid)}</small></div>`;const b=document.createElement('button');b.className='mini-btn';b.textContent='Selecionar';b.onclick=()=>{state.admin.selectedUid=p.uid;if($('adminUserQuery'))$('adminUserQuery').value=p.username?'@'+normalizeUsername(p.username):p.uid;adminLookupUser()};row.appendChild(b);box.appendChild(row)})}
$('adminUsersFilter')?.addEventListener('input',renderAdminUsers);
async function adminDeletePublication(id){
  if(!isSiteAdmin()||!id)return;
  if(!confirm(`Apagar a publicação ${id}?`))return;
  try{
    const users=Object.keys(state.admin.directory||{});
    const patch={[`siteUpdates/${id}`]:null};
    for(const uid of users)patch[`siteNotifications/${uid}/update_${id}`]=null;
    await update(ref(db),patch);
    toast('Publicação apagada.');await loadAdminDashboard()
  }catch(e){toast(permissionMessage(e,e.message||'Não foi possível apagar a publicação.'),5500)}
}
async function adminCloseReport(id){
  if(!isSiteAdmin()||!id)return;
  try{await update(ref(db,`siteReports/${id}`),{status:'closed',closedAt:Date.now(),closedBy:state.user.uid});toast('Denúncia fechada.');await loadAdminDashboard()}catch(e){toast(permissionMessage(e),5500)}
}
async function adminBanUid(uid,reason='Violação das regras'){
  if(!isSiteAdmin()||!uid)return;
  try{
    const hours=Number($('adminBanDuration')?.value||0),text=String(reason||'').trim();
    if(text.length<8)throw new Error('Descreva o motivo com pelo menos 8 caracteres.');
    if(!confirm(`Suspender a conta ${uid}?\nMotivo: ${text}`))return;
    await bridgeRequest('admin_site_ban',{targetUid:uid,reason:text,hours:Number.isFinite(hours)?hours:0},30000,false);
    toast(hours>0?'Conta suspensa temporariamente.':'Conta suspensa.');await loadAdminDashboard()
  }catch(e){toast(e?.message||'Falha ao suspender usuário.',6500)}
}
async function adminUnbanUid(uid){
  if(!isSiteAdmin()||!uid)return;
  try{await bridgeRequest('admin_site_unban',{targetUid:uid},25000,false);toast('Banimento removido.');await loadAdminDashboard()}catch(e){toast(e?.message||'Falha ao remover ban.',6000)}
}
async function adminLookupUser(ev){
  ev?.preventDefault?.();if(!isSiteAdmin())return;
  const uid=await resolveAdminUid($('adminUserQuery')?.value);
  state.admin.selectedUid=uid;
  const box=$('adminUserResult');if(!uid){if(box)box.textContent='Usuário não encontrado.';return}
  let p=state.admin.directory?.[uid];if(!p){const sn=await get(ref(db,`directory/${uid}`)).catch(()=>null);p=sn?.exists()?sn.val():null}
  if(box)box.innerHTML=p?`<strong>${escText(p.nome||'Usuário')}</strong><span>${p.username?'@'+escText(normalizeUsername(p.username))+' • ':''}${escText(uid)}</span>`:`<span>UID: ${escText(uid)}</span>`;
}
$('adminRefreshBtn')?.addEventListener('click',loadAdminDashboard);
$('adminDeletePostForm')?.addEventListener('submit',async ev=>{ev.preventDefault();await adminDeletePublication($('adminDeletePostId').value.trim())});
$('adminUserLookupForm')?.addEventListener('submit',adminLookupUser);
$('adminBanUserBtn')?.addEventListener('click',async()=>{if(!state.admin.selectedUid)await adminLookupUser();if(state.admin.selectedUid)await adminBanUid(state.admin.selectedUid,$('adminBanReason').value.trim()||'Violação das regras')});
$('adminUnbanUserBtn')?.addEventListener('click',async()=>{if(!state.admin.selectedUid)await adminLookupUser();if(state.admin.selectedUid)await adminUnbanUid(state.admin.selectedUid)});
$('adminResetCharlotteLinkBtn')?.addEventListener('click',async()=>{
  try{
    if(!state.admin.selectedUid)await adminLookupUser();
    const targetUid=requireAdminSelectedUid();
    const person=state.admin.directory?.[targetUid]?.nome||targetUid;
    if(!confirm(`Resetar somente o vínculo da Charlotte de ${person}?\n\nIsso NÃO apaga Rúpias, Pokémon, perfil, amigos, compras ou backups. O usuário precisará gerar um novo código e vincular novamente.`))return;
    const btn=$('adminResetCharlotteLinkBtn');if(btn)btn.disabled=true;
    const r=await bridgeRequest('admin_reset_charlotte_link',{targetUid},30000,false);
    toast(r?.hadLink?'Vínculo da Charlotte resetado. Agora gere um novo código para esse usuário.':'Dados de vínculo limpos. Agora tente vincular novamente.',6500);
    if(btn)btn.disabled=false;
    await loadAdminDashboard();
  }catch(e){if($('adminResetCharlotteLinkBtn'))$('adminResetCharlotteLinkBtn').disabled=false;toast(e.message||'Não foi possível resetar o vínculo.',6000)}
});

$('adminDeleteAccountBtn')?.addEventListener('click',async()=>{
  const btn=$('adminDeleteAccountBtn');
  try{
    if(!isSiteAdmin())throw new Error('Apenas o administrador pode excluir contas.');
    if(!state.admin.selectedUid)await adminLookupUser();
    const targetUid=requireAdminSelectedUid(),person=state.admin.directory?.[targetUid]?.nome||targetUid;
    if(targetUid===state.user?.uid)throw new Error('Não é permitido excluir sua própria conta.');
    if(!confirm(`EXCLUSÃO PERMANENTE DE CONTA\n\nUsuário: ${person}\nUID: ${targetUid}\n\nO Firebase Authentication, perfil e vínculo serão apagados. Os dados do WhatsApp na Charlotte NÃO serão apagados. Deseja continuar?`))return;
    const typed=prompt(`Para confirmar a exclusão definitiva de ${person}, digite EXCLUIR:`);
    if(typed!=='EXCLUIR'){if(typed!=null)toast('Exclusão cancelada: confirmação incorreta.');return}
    btn.disabled=true;
    const result=await bridgeRequest('admin_delete_account',{targetUid},60000,false);
    if(!result?.authDeleted)throw new Error('O servidor não confirmou a exclusão do Firebase Authentication.');
    toast('Conta excluída. O usuário pode se cadastrar novamente e vincular seu WhatsApp à Charlotte.',7000);
    state.admin.selectedUid='';if($('adminUserQuery'))$('adminUserQuery').value='';
    if($('adminUserResult'))$('adminUserResult').textContent='Conta excluída com sucesso.';
    await loadAdminDashboard();
  }catch(e){toast(e?.message||'Não foi possível excluir a conta. Verifique o log administrativo.',7000)}
  finally{if(btn)btn.disabled=false}
});

$('adminCreateCharlotteLinkBtn')?.addEventListener('click',async()=>{
  try{
    if(!state.admin.selectedUid)await adminLookupUser();
    const targetUid=requireAdminSelectedUid(),btn=$('adminCreateCharlotteLinkBtn');if(btn)btn.disabled=true;
    const r=await bridgeRequest('admin_create_link_code',{targetUid},30000,false),code=String(r?.code||'').trim();
    if(!code)throw new Error('O bridge não retornou o código.');
    const help=$('adminCharlotteLinkHelp');if(help)help.innerHTML=`Código para <strong>${escText(state.admin.directory?.[targetUid]?.nome||targetUid)}</strong>: <code>${escText(code)}</code> • expira em 10 minutos • envie <code>/vincular ${escText(code)}</code> para a Charlotte.`;
    try{await navigator.clipboard?.writeText?.(code)}catch{}
    toast(`Código ${code} criado e copiado.`,7000);if(btn)btn.disabled=false;
  }catch(e){if($('adminCreateCharlotteLinkBtn'))$('adminCreateCharlotteLinkBtn').disabled=false;toast(e.message||'Não foi possível gerar o código.',6000)}
});


function requireAdminSelectedUid(){const uid=String(state.admin.selectedUid||'').trim();if(!uid)throw new Error('Localize um usuário primeiro.');return uid}
async function adminGrantCurrency(sign=1){try{const targetUid=requireAdminSelectedUid(),amount=Math.max(1,Math.floor(Number($('adminCurrencyAmount')?.value||0)))*Math.sign(sign||1);const r=await bridgeRequest('admin_grant_currency',{targetUid,amount},25000,false);toast(`Saldo atualizado: ₹${formatNumber(r.balance||0)}.`);await loadAdminDashboard()}catch(e){toast(e.message)}}
async function adminGrantPremium(){try{const targetUid=requireAdminSelectedUid(),days=Math.max(1,Math.floor(Number($('adminPremiumDays')?.value||0)));const r=await bridgeRequest('admin_grant_premium',{targetUid,days},25000,false);toast(`Premium concedido por ${r.days||days} dias.`)}catch(e){toast(e.message)}}
async function adminSetPremiumGroup(){try{const targetUid=requireAdminSelectedUid(),groupLink=String($('adminPremiumGroupLink')?.value||'').trim();if(!groupLink)throw new Error('Cole o link do grupo.');const r=await bridgeRequest('admin_premium_group_set',{targetUid,groupLink},30000,false);toast(`Grupo Premium vinculado: ${r.group?.groupName||'grupo'}.`);$('adminPremiumGroupLink').value=''}catch(e){toast(e.message,6000)}}
$('adminGiveCurrencyBtn')?.addEventListener('click',()=>adminGrantCurrency(1));$('adminRemoveCurrencyBtn')?.addEventListener('click',()=>adminGrantCurrency(-1));$('adminGivePremiumBtn')?.addEventListener('click',adminGrantPremium);$('adminPremiumGroupSetBtn')?.addEventListener('click',adminSetPremiumGroup);

$('adminNotificationForm')?.addEventListener('submit',async ev=>{ev.preventDefault();if(!isSiteAdmin())return;const target=$('adminNotificationTarget')?.value||'all',title=String($('adminNotificationTitle')?.value||'Aviso da Gremory').trim().slice(0,80),text=String($('adminNotificationText')?.value||'').trim().slice(0,800),link=String($('adminNotificationLink')?.value||'').trim().slice(0,300);if(!text)return toast('Escreva a mensagem.');try{let uids=target==='selected'?[requireAdminSelectedUid()]:Object.keys(state.admin.directory||{});if(!uids.length)throw new Error('Nenhum usuário encontrado.');const createdAt=Date.now(),patch={};for(const uid of uids){const id=`admin_${createdAt}_${Math.random().toString(36).slice(2,7)}`;patch[`siteNotifications/${uid}/${id}`]={id,type:'admin_notice',title,text,link,sound:true,createdAt}}await update(ref(db),patch);$('adminNotificationText').value='';toast(`Notificação enviada para ${uids.length} usuário${uids.length===1?'':'s'}.`)}catch(e){toast(permissionMessage(e,e.message))}});

$('adminStoreForm')?.addEventListener('submit',async ev=>{ev.preventDefault();try{const itemId=String($('adminStoreId')?.value||'').trim().toLowerCase(),name=String($('adminStoreName')?.value||'').trim(),price=Number($('adminStorePrice')?.value||0),slot=$('adminStoreSlot')?.value||'cover',mediaUrl=String($('adminStoreMediaUrl')?.value||'').trim();await bridgeRequest('admin_store_upsert',{item:{id:itemId,name,price,slot,mediaUrl,mediaKind:slot==='decor'?'sprite':'gif'}},25000,false);toast('Personalização salva na loja.')}catch(e){toast(e.message)}});
$('adminStoreDeleteBtn')?.addEventListener('click',async()=>{try{const itemId=String($('adminStoreId')?.value||'').trim().toLowerCase();if(!itemId)throw new Error('Informe o ID do item.');await bridgeRequest('admin_store_delete',{itemId},20000,false);toast('Item removido da loja.')}catch(e){toast(e.message)}});

function renderAdminBackupStatus(){
  const b=state.admin.backupStatus||{},pill=$('adminBackupStatus'),meta=$('adminBackupMeta');
  if(pill)pill.textContent=b.restartRequired?'Reiniciar':b.recoveryRequired?'Recuperação':b.lastSuccessAt?'Ativo':'Aguardando';
  if(meta){
    if(b.restartRequired)meta.textContent=`Backup restaurado: ${Number(b.restoredFiles||0)} arquivo(s). Reinicie a Charlotte para carregar os dados restaurados.`;
    else if(b.recoveryRequired)meta.textContent=`Backup remoto protegido. ${Number(b.remoteFiles||0)} arquivo(s) no Firebase; ${Number(b.missingFiles||0)} ausente(s) e ${Number(b.mismatchedFiles||0)} diferente(s) localmente. A Charlotte continua funcionando; restaure antes de substituir o backup remoto.`;
    else if(b.lastSuccessAt)meta.textContent=`Última cópia: ${shortDateTime(b.lastSuccessAt)} • ${Number(b.files||0)} arquivo(s) • ${Number(b.skipped||0)} ignorado(s)`;
    else meta.textContent='Aguardando a primeira cópia de segurança da Charlotte.';
  }
}
$('adminBackupNowBtn')?.addEventListener('click',async()=>{
  const btn=$('adminBackupNowBtn');try{btn.disabled=true;let confirmReplace=false;if(state.admin.backupStatus?.recoveryRequired){confirmReplace=confirm(`ATENÇÃO: esta instalação está diferente do backup remoto.

Cancelar = manter o backup remoto protegido.
OK = SUBSTITUIR o backup remoto pelos JSONs atuais desta Charlotte na Wispbyte.

Só confirme se você tiver certeza de que os dados locais atuais são os corretos.`);if(!confirmReplace){btn.disabled=false;return}}
    const r=await bridgeRequest('admin_backup_now',{confirmReplace},90000,false);toast(`Backup concluído: ${r.files||0} arquivo(s).`);await loadAdminDashboard();btn.disabled=false
  }catch(e){if(btn)btn.disabled=false;toast(e.message)}
});
$('adminRestoreBackupBtn')?.addEventListener('click',async()=>{
  const btn=$('adminRestoreBackupBtn');try{if(!confirm(`Restaurar TODOS os JSONs salvos no Firebase para esta Charlotte?

Use isso em um deploy novo da Charlotte na Wispbyte. Os arquivos locais correspondentes serão substituídos pelo backup. Depois será necessário reiniciar a Charlotte.`))return;btn.disabled=true;const r=await bridgeRequest('admin_restore_backup',{},120000,false);toast(`Backup restaurado: ${r.restoredFiles||0} arquivo(s). REINICIE a Charlotte agora.`,9000);await loadAdminDashboard();btn.disabled=false}catch(e){if(btn)btn.disabled=false;toast(e.message||'Não foi possível restaurar o backup.',8000)}
});

function renderAdminSupportConversations(){const box=$('adminSupportConversations');if(!box)return;const rows=Object.entries(state.admin.supportChats||{}).map(([uid,v])=>({uid,meta:v?.meta||{},messages:v?.messages||{}})).sort((a,b)=>Number(b.meta.updatedAt||0)-Number(a.meta.updatedAt||0));box.innerHTML='';if(!rows.length){box.innerHTML='<div class="empty-state small">Nenhuma conversa.</div>';return}rows.slice(0,80).forEach(r=>{const b=document.createElement('button');b.type='button';b.className='admin-support-conversation'+(state.admin.supportSelectedUid===r.uid?' active':'');b.innerHTML=`<strong>${escText(r.meta.name||state.admin.directory?.[r.uid]?.nome||'Usuário')}</strong><span>${escText(r.meta.lastText||'Abrir conversa')}</span>`;b.onclick=()=>openAdminSupportChat(r.uid);box.appendChild(b)})}
function openAdminSupportChat(uid){state.admin.supportSelectedUid=String(uid||'');try{state.admin.supportUnsub?.()}catch{}state.admin.supportUnsub=null;renderAdminSupportConversations();if(!uid)return;state.admin.supportUnsub=onValue(query(ref(db,`supportChats/${uid}/messages`),orderByChild('createdAt'),limitToLast(150)),sn=>{renderSupportMessages('adminSupportChat',sn.exists()?sn.val():{},state.user?.uid)});if($('adminSupportReplyInput'))$('adminSupportReplyInput').disabled=false;if($('adminSupportReplyForm')?.querySelector('button'))$('adminSupportReplyForm').querySelector('button').disabled=false}
$('adminSupportRefreshBtn')?.addEventListener('click',loadAdminDashboard);
$('adminSupportReplyForm')?.addEventListener('submit',async ev=>{ev.preventDefault();const uid=state.admin.supportSelectedUid,input=$('adminSupportReplyInput'),text=String(input?.value||'').trim().slice(0,500);if(!uid||!text)return;try{const mref=push(ref(db,`supportChats/${uid}/messages`)),createdAt=Date.now();await Promise.all([set(mref,{id:mref.key,senderUid:state.user.uid,senderName:'Equipe Gremory',role:'admin',text,createdAt}),update(ref(db,`supportChats/${uid}/meta`),{updatedAt:createdAt,lastText:text.slice(0,120),status:'open'})]);input.value='';await set(ref(db,`siteNotifications/${uid}/support_${createdAt}`),{id:`support_${createdAt}`,type:'support_chat',title:'Nova resposta da equipe',text:text.slice(0,160),link:'#support',sound:true,createdAt}).catch(()=>{})}catch(e){toast(permissionMessage(e,e.message))}});


// Tinder — cadastro no site + sincronização com a Charlotte/Firebase
function fillOwnTinderProfile(profile={}){
  if($('tinderProfileName'))$('tinderProfileName').value=profile.nome||state.profile?.nome||displayName();
  if($('tinderProfileAge'))$('tinderProfileAge').value=profile.idade||'';
  if($('tinderProfilePhoto'))$('tinderProfilePhoto').value=profile.foto||'';
  if($('tinderProfileBio'))$('tinderProfileBio').value=profile.bio||'';
  if($('tinderProfileActive'))$('tinderProfileActive').checked=profile.ativo!==false;
  if($('tinderOwnStatus'))$('tinderOwnStatus').textContent=profile.exists===false?'Não criado':'Salvo';
}
async function loadOwnTinderProfile(){
  if(!state.user)return;fillOwnTinderProfile({exists:false});
  if(!linkedCharlotte())return;
  try{const r=await bridgeRequest('tinder_profile_get',{},20000);fillOwnTinderProfile(r.profile?{...r.profile,exists:true}:{exists:false})}catch(e){console.warn('[TINDER PROFILE]',e)}
}
$('tinderProfileForm')?.addEventListener('submit',async ev=>{
  ev.preventDefault();if(!state.user)return;
  if(!linkedCharlotte())return toast('Vincule a Charlotte antes de salvar o Tinder.');
  const idade=Number($('tinderProfileAge').value||0);if(idade<18)return toast('O Tinder do site é somente para maiores de 18 anos.');
  const data={nome:$('tinderProfileName').value.trim().slice(0,60)||displayName(),idade,bio:$('tinderProfileBio').value.trim().slice(0,300),foto:$('tinderProfilePhoto').value.trim().slice(0,1000),ativo:$('tinderProfileActive').checked};
  try{const r=await bridgeRequest('tinder_profile_save',data,25000);fillOwnTinderProfile({...r.profile,exists:true});toast('Perfil do Tinder salvo no site e sincronizado com a Charlotte.');await loadTinderProfile()}catch(e){toast(e.message)}
});
function renderTinderCard(profile){
  const box=$('tinderSiteCard'),actions=$('tinderSiteActions');if(!box||!actions)return;box.innerHTML='';
  if(!profile){box.innerHTML='<div class="empty-state">Não encontrei outro perfil disponível agora.</div>';actions.hidden=true;return}
  const card=document.createElement('article');card.className='tinder-profile-card';const img=document.createElement('img');img.className='tinder-profile-photo';img.src=profile.photo||DEFAULT_AVATAR;img.alt='';img.loading='lazy';const copy=document.createElement('div');copy.className='tinder-profile-copy';const h=document.createElement('h3');h.textContent=`${profile.nome||'Usuário'}${profile.idade?`, ${profile.idade}`:''}`;const bio=document.createElement('p');bio.textContent=profile.bio||'Sem bio.';const stats=document.createElement('small');stats.textContent=`${profile.likes||0} curtidas • ${profile.matches||0} matches`;copy.append(h,bio,stats);card.append(img,copy);box.appendChild(card);actions.hidden=false
}
async function loadTinderProfile(){
  if(!state.user)return;const box=$('tinderSiteCard');if(box)box.innerHTML='<div class="loading-line">Procurando perfil...</div>';
  if(!linkedCharlotte()){renderTinderCard(null);if(box)box.innerHTML='<div class="empty-state">Vincule a Charlotte para usar o Tinder.</div>';return}
  try{const r=await bridgeRequest('tinder_feed',{skipUids:state.tinder.seen},25000);state.tinder.current=r.profile||null;if(r.profile&&!state.tinder.seen.includes(r.profile.uid))state.tinder.seen.push(r.profile.uid);renderTinderCard(state.tinder.current)}catch(e){if(box)box.innerHTML=`<div class="empty-state">${escText(e.message)}</div>`;$('tinderSiteActions').hidden=true}
}
$('tinderRefreshBtn')?.addEventListener('click',loadTinderProfile);$('tinderSkipBtn')?.addEventListener('click',loadTinderProfile);
$('tinderLikeBtn')?.addEventListener('click',async()=>{const p=state.tinder.current;if(!p)return;try{const r=await bridgeRequest('tinder_like',{targetUid:p.uid},25000);if(r.match){toast(r.contact?`Deu match! Contato: ${r.contact}`:'Deu match! Confira suas notificações.',5500);playNotificationTone()}else toast('Curtida enviada.');await loadTinderProfile()}catch(e){toast(e.message)}});

// Amigos
async function loadDirectory(){if(!state.user)return;const box=$('peopleSearchResults');box.innerHTML='<div class="loading-line">Carregando...</div>';try{const s=await withTimeout(get(ref(db,'directory')),10000,'DB_TIMEOUT');state.directory=s.exists()?s.val():{};renderPeople('')}catch(e){box.innerHTML=`<div class="empty-state small">${escText(profileDataError(e))}</div>`}}
const sentFriendRequests=new Set();
function enrichPerson(p){const d=state.directory?.[p.uid]||{};return{...d,...p,avatar:p.avatar||d.avatar||'',bio:d.bio||p.bio||'',username:d.username||p.username||'',banner:d.banner||'',nome:d.nome||p.nome||'Usuário'}}
function renderPeople(q=''){
  const box=$('peopleSearchResults');box.innerHTML='';const term=String(q||'').trim().toLowerCase().replace(/^@/,'');
  let rows=Object.values(state.directory||{}).filter(p=>p.uid&&p.uid!==state.user?.uid&&(!term||String(p.nome||'').toLowerCase().includes(term)||normalizeUsername(p.username||'').includes(normalizeUsername(term))));
  if(!term)rows=rows.filter(p=>!state.friends?.[p.uid]).sort((a,b)=>(!!b.avatar-!!a.avatar)||(!!b.bio-!!a.bio)||String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))).slice(0,12);else rows=rows.slice(0,40);
  if($('friendSearchHint'))$('friendSearchHint').textContent=term?`${rows.length} resultado${rows.length===1?'':'s'}`:'Sugestões para você';
  if(!rows.length){box.innerHTML=`<div class="empty-state small">${term?'Nenhuma pessoa encontrada.':'Sem sugestões por enquanto.'}</div>`;return}
  rows.forEach((p,i)=>{const row=personRow(p,{mode:state.friends?.[p.uid]?'friend-mini':'add'});row.style.setProperty('--i',String(Math.min(i,10)));box.appendChild(row)});
}
function personRow(raw,{mode='add',requestUid=''}={}){
  const p=enrichPerson(raw);const el=(t,c,txt)=>{const n=document.createElement(t);if(c)n.className=c;if(txt!=null)n.textContent=txt;return n};
  const btn=(txt,cls,fn)=>{const b=el('button',cls,txt);b.type='button';b.onclick=e=>{e.stopPropagation();fn(b)};return b};
  const card=mode==='friend';
  const row=el('div',(card?'fr-card':'person-row fr-row')+' clickable-person');row.dataset.uid=p.uid||'';
  if(card){const ban=el('div','fr-card-banner');const shopBanner=(Array.isArray(p.style)?p.style:[]).map(mediaConfigForItem).find(c=>c?.kind==='banner')?.url;if(shopBanner||p.banner){const bi=el('img');bi.src=shopBanner||p.banner;bi.alt='';ban.append(bi)}row.append(ban)}
  const img=el('img','fr-avatar');img.src=p.avatar||DEFAULT_AVATAR;img.alt='';img.loading='lazy';
  const copy=el('div','person-copy');copy.append(el('strong',null,p.nome||'Usuário'),el('small','fr-user',p.username?'@'+normalizeUsername(p.username):'Conta Gremory'));if(p.bio)copy.append(el('small','fr-bio',p.bio));if(mode==='friend'&&Date.now()-Number(p.seen||0)<240000)copy.append(el('small','fr-online',p.playing&&GAME_INVITES[p.playing]?`● Jogando ${GAME_INVITES[p.playing].label}`:'● Online agora'));
  row.onclick=()=>openPublicProfile(p.uid,p);
  const acts=el('div','person-actions');
  if(mode==='add'){const sent=sentFriendRequests.has(p.uid);const b=btn(sent?'Enviado ✓':'＋ Adicionar','mini-btn primary',async b=>{b.disabled=true;b.textContent='Enviando…';const ok=await sendFriendRequest(p.uid,p);if(ok){sentFriendRequests.add(p.uid);b.textContent='Enviado ✓'}else{b.disabled=false;b.textContent='＋ Adicionar'}});b.disabled=sent;acts.append(b)}
  if(mode==='friend-mini')acts.append(el('span','pill fr-pill','Amigo'));
  if(mode==='friend')acts.append(btn('Perfil','mini-btn',()=>openPublicProfile(p.uid,p)),btn('🎮 Jogar','mini-btn primary',b=>openPlayMenu(p,b)),btn('⚔ Duelo','mini-btn',()=>{navigate('pokemon');if($('duelFriendSelect'))$('duelFriendSelect').value=p.uid}),btn('✕','mini-btn danger fr-remove',()=>{if(confirm(`Remover ${p.nome||'esta pessoa'} dos seus amigos?`))removeFriend(p.uid)}));
  if(mode==='request')acts.append(btn('Aceitar','mini-btn primary',b=>{b.disabled=true;acceptFriendRequest(requestUid,p)}),btn('Recusar','mini-btn',b=>{b.disabled=true;declineFriendRequest(requestUid)}));
  if(card){const body=el('div','fr-card-body');body.append(img,copy);row.append(body,acts)}else row.append(img,copy,acts);
  return row;
}
$('friendSearchBtn').addEventListener('click',()=>renderPeople($('friendSearchInput').value));$('friendSearchInput').addEventListener('input',()=>renderPeople($('friendSearchInput').value));
async function sendFriendRequest(targetUid,p){
  if(!state.user||targetUid===state.user.uid)return;
  try{
    const createdAt=Date.now(),request={senderUid:state.user.uid,nome:displayName(),username:normalizeUsername(state.profile?.username||''),avatar:avatarFor(),bio:state.profile?.bio||'',createdAt:nowIso()};
    await set(ref(db,`friendRequests/${targetUid}/${state.user.uid}`),request);
    await set(ref(db,`siteNotifications/${targetUid}/friend_${state.user.uid}`),{id:`friend_${state.user.uid}`,type:'friend_request',title:'Nova solicitação de amizade',text:`${displayName()}${state.profile?.username?' (@'+normalizeUsername(state.profile.username)+')':''} quer adicionar você.`,link:'#friends',actorUid:state.user.uid,sound:true,createdAt});
    toast(`Solicitação enviada para ${p.nome||'usuário'}.`);return true
  }catch(e){toast(permissionMessage(e));return false}
}
function renderFriendRequests(){const box=$('friendRequestList');box.innerHTML='';const rows=Object.entries(state.requests||{});$('requestCount').textContent=String(rows.length);$('friendRequestsPanel')?.classList.toggle('has-requests',rows.length>0);if(!rows.length){box.innerHTML='<div class="empty-state small">Nenhuma solicitação.</div>';return}rows.forEach(([uid,r])=>box.appendChild(personRow({uid,nome:r.nome,avatar:r.avatar,bio:r.bio},{mode:'request',requestUid:uid})))}
async function acceptFriendRequest(senderUid,p){if(!state.user)return;const me={uid:state.user.uid,nome:displayName(),avatar:avatarFor(),bio:state.profile?.bio||'',since:nowIso()};const other={uid:senderUid,nome:p.nome||'Usuário',avatar:p.avatar||'',bio:p.bio||'',since:nowIso()};const patch={};patch[`friends/${state.user.uid}/${senderUid}`]=other;patch[`friends/${senderUid}/${state.user.uid}`]=me;patch[`friendRequests/${state.user.uid}/${senderUid}`]=null;patch[`siteNotifications/${state.user.uid}/friend_${senderUid}`]=null;try{await update(ref(db),patch);toast('Amigo adicionado.')}catch(e){toast(permissionMessage(e))}}
async function declineFriendRequest(senderUid){try{const patch={};patch[`friendRequests/${state.user.uid}/${senderUid}`]=null;patch[`siteNotifications/${state.user.uid}/friend_${senderUid}`]=null;await update(ref(db),patch)}catch(e){toast(permissionMessage(e))}}
function renderFriends(){const box=$('friendList');box.innerHTML='';const all=Object.values(state.friends||{});$('friendCount').textContent=String(all.length);const term=String($('friendFilterInput')?.value||'').trim().toLowerCase();const rows=all.map(enrichPerson).filter(p=>!term||String(p.nome).toLowerCase().includes(term)||String(p.username).toLowerCase().includes(term.replace(/^@/,''))).sort((a,b)=>String(a.nome).localeCompare(String(b.nome),'pt-BR'));if(!all.length){box.innerHTML='<div class="empty-state small fr-empty"><b>◇</b>Você ainda não tem amigos aqui.<br>Procure pessoas ao lado e mande um pedido!</div>';return}if(!rows.length){box.innerHTML='<div class="empty-state small">Nenhum amigo com esse nome.</div>';return}rows.forEach((p,i)=>{const c=personRow(p,{mode:'friend'});c.style.setProperty('--i',String(Math.min(i,10)));box.appendChild(c)})}
$('friendFilterInput')?.addEventListener('input',()=>renderFriends());
async function removeFriend(friendUid){if(!state.user)return;const patch={};patch[`friends/${state.user.uid}/${friendUid}`]=null;patch[`friends/${friendUid}/${state.user.uid}`]=null;try{await update(ref(db),patch);toast('Amizade removida.')}catch(e){toast(permissionMessage(e))}}

// Charlotte / vínculo
function renderCharlotteStatus(){
  if(state.charlottePublicState!=='ready'){
    $('topCharlotteStatus').classList.remove('linked');$('homeCharlotteText').textContent='Verificando vínculo…';$('linkStatusTitle').textContent='Verificando Charlotte';$('linkStatusText').textContent=state.charlottePublicError||'Aguardando o banco confirmar seu vínculo.';$('syncStatePill').textContent=state.charlottePublicState==='error'?'Falha na consulta':'Sincronizando';$('syncWhatsapp').textContent='—';return;
  }
  const linked=state.charlottePublic?.status==='linked';$('topCharlotteStatus').classList.toggle('linked',linked);$('homeCharlotteText').textContent=linked?'Vinculada':'Não vinculada';$('linkStatusTitle').textContent=linked?'Charlotte vinculada':'Vincular Charlotte';$('linkStatusText').textContent=state.charlottePublic?.lastError?`Último erro: ${state.charlottePublic.lastError}`:(linked?'Sua conta do site está ligada ao WhatsApp.':'Gere um código e envie para a Charlotte.');$('syncStatePill').textContent=linked?'Vinculado':'Desconectado';$('syncWhatsapp').textContent=state.charlottePublic?.whatsappMasked||'—';
  if(linked){$('linkCodeBox').hidden=true;$('createLinkCodeBtn').textContent='Gerar novo código';$('openCharlotteLinkBtn').hidden=true}else{loadPendingLinkCode()}
}
async function loadPendingLinkCode(){
  if(!state.user)return;const uid=state.user.uid;
  try{const snapshot=await withTimeout(get(ref(db,`charlotteLinkRequests/${uid}`)),10000,'DB_TIMEOUT');if(state.user?.uid!==uid)return;const value=snapshot.val();if(value?.code&&Number(value.expiresAt)>Date.now()){$('linkCodeValue').textContent=value.code;$('linkCodeBox').hidden=false;$('openCharlotteLinkBtn').hidden=false}}catch{}
}
let charlotteLinkPending=null;
async function createCharlotteLinkCode(){
  if(!state.user||charlotteLinkPending)return;
  const uid=state.user.uid,button=$('createLinkCodeBtn'),label=button.textContent;
  // Reuse an unconfirmed request: a timeout does not cancel Firebase's queued write.
  const request=charlotteLinkDraft?.uid===uid&&charlotteLinkDraft.expiresAt>Date.now()?charlotteLinkDraft:{uid,code:randomCode(6),createdAt:nowIso(),expiresAt:Date.now()+600000};charlotteLinkDraft=request;
  const operation={uid};charlotteLinkPending=operation;button.disabled=true;button.textContent='Gerando código…';
  try{
    await withTimeout(set(ref(db,`charlotteLinkRequests/${uid}`),request),10000,'DB_TIMEOUT');
    if(state.user?.uid!==uid)return;charlotteLinkDraft=null;
    $('linkCodeValue').textContent=request.code;$('linkCodeBox').hidden=false;$('openCharlotteLinkBtn').hidden=false;toast('Código criado. Ele dura 10 minutos.');
  }catch(error){if(state.user?.uid===uid)toast(profileDataError(error),6000)}
  finally{if(charlotteLinkPending===operation){charlotteLinkPending=null;button.disabled=false;button.textContent=label;}}
}
let charlotteLinkDraft=null;
$('createLinkCodeBtn').addEventListener('click',createCharlotteLinkCode);
$('openCharlotteLinkBtn').addEventListener('click',()=>{const code=$('linkCodeValue').textContent.trim();if(code&&code!=='------')wa(`/vincular ${code}`)});

// O navegador cria apenas um desafio privado de vínculo. O bot confirma com Admin SDK;
// nenhum token Discord, saldo ou credencial administrativa passa pelo navegador.
$('createDiscordLinkCodeBtn')?.addEventListener('click',async()=>{
  if(!state.user)return;const uid=state.user.uid,button=$('createDiscordLinkCodeBtn'),status=$('discordLinkStatus');
  button.disabled=true;status.textContent='Gerando código de vínculo…';
  try{
    const bytes=crypto.getRandomValues(new Uint8Array(12)),code=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))),x=>x.toString(16).padStart(2,'0')).join('');
    const createdAt=Date.now();await withTimeout(set(ref(db,`discordLinkRequests/${uid}`),{uid,codeHash:hash,createdAt,expiresAt:createdAt+600000}),10000,'DB_TIMEOUT');
    if(state.user?.uid!==uid)return;
    const output=$('discordGeneratedCode');output.textContent=`/vincular codigo:${code}`;output.hidden=false;$('copyDiscordLinkCodeBtn').hidden=false;
    status.textContent='No Discord, use o comando acima. Válido por 10 minutos. Não compartilhe seu código.';
  }catch(error){if(state.user?.uid===uid)status.textContent=profileDataError(error)}finally{button.disabled=false}
});
$('copyDiscordLinkCodeBtn')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('discordGeneratedCode').textContent);toast('Comando copiado. Cole no bot do Discord.')}catch{toast('Selecione e copie o comando exibido.')}});

// Vínculo entre Discord, conta Firebase do site e carteira espelhada da Charlotte.
$('discordLinkForm')?.addEventListener('submit', async ev => {
  ev.preventDefault();
  const status = $('discordLinkStatus');
  const code = String($('discordLinkInput')?.value || '').trim().toUpperCase();
  if (!auth.currentUser) { status.textContent = 'Entre na sua conta do site primeiro.'; return; }
  const button = ev.currentTarget.querySelector('button[type="submit"]');
  try {
    button.disabled = true;
    status.textContent = 'Confirmando sua identidade com segurança...';
    const idToken = await auth.currentUser.getIdToken();
    const response = await fetch('/api/discord-integration', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'confirm_link', idToken, code }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Não foi possível vincular.');
    status.textContent = `✅ Discord vinculado: ${result.discordId}. Consulte /carteira ou /premium no bot.`;
    $('discordLinkInput').value = '';
  } catch (error) { status.textContent = `❌ ${error.message}`; }
  finally { button.disabled = false; }
});
$('syncCharlotteBtn').addEventListener('click',async()=>{if(!state.user)return;if(state.charlottePublic?.status!=='linked')return toast('Vincule a Charlotte primeiro.');try{await requestAccountSync();toast('Dados sincronizados.')}catch(e){toast(e.message||permissionMessage(e))}});
function renderCharlotteSync(){
  const s=state.charlotteSync||{};const mons=s.pokemon?.collection||s.pokemon?.team||[];const count=Array.isArray(mons)?mons.length:Object.keys(mons||{}).length;const acc=s.account||{};const ach=s.achievements||{};
  $('syncPokemonCount').textContent=String(count);$('syncUpdatedAt').textContent=s.updatedAt?shortDateTime(s.updatedAt):'—';
  if($('syncBalance'))$('syncBalance').textContent=`₹ ${formatNumber(acc.balance||0)}`;
  if($('syncLevel'))$('syncLevel').textContent=formatNumber(acc.level||0);
  if($('syncPremium'))$('syncPremium').textContent=acc.premium?'Premium':'Padrão';
  if($('syncAchievements'))$('syncAchievements').textContent=String(ach.unlockedCount||0);
}
// Pokédex / equipe sincronizada
async function fetchPokemon(term){const clean=String(term||'').trim().toLowerCase();if(!clean)throw new Error('Digite um Pokémon.');const r=await fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(clean)}`);if(!r.ok)throw new Error('Pokémon não encontrado.');const p=await r.json();return{id:p.id,name:p.name,sprite:p.sprites?.other?.['official-artwork']?.front_default||p.sprites?.front_default||'',types:(p.types||[]).map(x=>x.type.name),stats:Object.fromEntries((p.stats||[]).map(x=>[x.stat.name,x.base_stat]))}}
function renderPokemon(p){const box=$('pokemonResult');box.innerHTML='';const card=document.createElement('div');card.className='pokemon-card';const art=document.createElement('div');art.className='pokemon-art';const img=document.createElement('img');img.src=p.sprite;img.alt=p.name;art.appendChild(img);const info=document.createElement('div');info.className='pokemon-info';const dex=document.createElement('div');dex.className='dex';dex.textContent=`#${String(p.id).padStart(4,'0')}`;const h=document.createElement('h3');h.textContent=p.name;const types=document.createElement('div');types.className='type-row';p.types.forEach(t=>{const s=document.createElement('span');s.className='type-pill';s.textContent=t;types.appendChild(s)});const stats=document.createElement('div');stats.className='pokemon-stats';[['HP',p.stats.hp],['Ataque',p.stats.attack],['Velocidade',p.stats.speed]].forEach(([a,b])=>{const d=document.createElement('div');const s=document.createElement('span');s.textContent=a;const st=document.createElement('strong');st.textContent=b;d.append(s,st);stats.appendChild(d)});info.append(dex,h,types,stats);card.append(art,info);box.appendChild(card)}
$('pokemonSearchForm').addEventListener('submit',async ev=>{ev.preventDefault();$('pokemonResult').innerHTML='<div class="loading-line">Buscando...</div>';try{renderPokemon(await fetchPokemon($('pokemonSearchInput').value))}catch(e){$('pokemonResult').innerHTML=`<div class="empty-state small">${escText(e.message)}</div>`}});
async function loadPokemonSources(){
  if(!state.user){state.teamDraft=[];renderTeam([],'Site');return}
  let list=[];let source='Site';const sync=state.charlotteSync?.pokemon;
  if(sync){list=Array.isArray(sync.team)&&sync.team.length?sync.team:Array.isArray(sync.collection)?sync.collection:Object.values(sync.team||sync.collection||{});source='Charlotte'}
  else{const sn=await get(ref(db,`pokemonWeb/${state.user.uid}/team`)).catch(()=>null);state.webTeam=sn?.exists()?sn.val():{};list=Object.values(state.webTeam||{})}
  state.teamDraft=(list||[]).map(normalizeMon).slice(0,6);renderTeam(state.teamDraft,source);renderCollection();renderHealingList();
}
const POKEMON_TYPE_LABEL={normal:'Normal',fire:'Fogo',water:'Água',electric:'Elétrico',grass:'Planta',ice:'Gelo',fighting:'Lutador',poison:'Veneno',ground:'Terra',flying:'Voador',psychic:'Psíquico',bug:'Inseto',rock:'Pedra',ghost:'Fantasma',dragon:'Dragão',dark:'Sombrio',steel:'Aço',fairy:'Fada'};
const POKEMON_TYPE_EMOJI={normal:'⚪',fire:'🔥',water:'💧',electric:'⚡',grass:'🌿',ice:'❄️',fighting:'🥊',poison:'☠️',ground:'🌍',flying:'🪽',psychic:'🔮',bug:'🐛',rock:'🪨',ghost:'👻',dragon:'🐉',dark:'🌑',steel:'⚙️',fairy:'✨'};
function normalizeTypeValue(v){if(v&&typeof v==='object')v=v.name||v.type?.name||v.tipo||'';return String(v||'').trim().toLowerCase().replace('fogo','fire').replace('água','water').replace('agua','water').replace('elétrico','electric').replace('eletrico','electric').replace('planta','grass').replace('gelo','ice').replace('lutador','fighting').replace('veneno','poison').replace('terra','ground').replace('voador','flying').replace('psíquico','psychic').replace('psiquico','psychic').replace('inseto','bug').replace('pedra','rock').replace('fantasma','ghost').replace('dragão','dragon').replace('dragao','dragon').replace('sombrio','dark').replace('aço','steel').replace('aco','steel').replace('fada','fairy')}
function monTypes(m={}){let raw=m.types??m.tipos??m.tipo??m.tipoTxt??m.type??[];if(!Array.isArray(raw))raw=String(raw||'').split(/[\/,|+]/);const extra=[m.tipo1,m.tipo2,m.type1,m.type2];return [...raw,...extra].map(normalizeTypeValue).filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,2)}
function typeLabel(type){const t=normalizeTypeValue(type);return `${POKEMON_TYPE_EMOJI[t]||'⚪'} ${POKEMON_TYPE_LABEL[t]||t||'Normal'}`}
function typeBadgesHtml(types=[]){return (types||[]).map(t=>`<span class="pokemon-type type-${escText(normalizeTypeValue(t))}">${escText(typeLabel(t))}</span>`).join('')}
function normalizeMon(m){return{uid:m.uid||String(m.id||m.dex||m.name),id:Number(m.dex||m.id||m.pokedexId||0),name:m.nome||m.name||'Pokémon',sprite:m.sprite||m.image||m.imagem||m.gif||m.front||'',types:monTypes(m),level:Number(m.level||1),hp:Number(m.hpAtual??m.hp??m.maxHp??1),maxHp:Math.max(1,Number(m.maxHp??m.hpMax??m.hp??1)),fainted:Boolean(m.fainted)||Number(m.hpAtual??m.hp??1)<=0,moves:Array.isArray(m.moves)?m.moves:[]}}
function hpPct(p){return Math.max(0,Math.min(100,(Number(p.hp||0)/Math.max(1,Number(p.maxHp||1)))*100))}
function renderTeam(list,source='Charlotte'){
  const wrap=$('pokemonTeam');if(!wrap)return;wrap.innerHTML='';const normalized=(list||[]).map(normalizeMon).slice(0,6);$('teamSourceLabel').textContent=source;$('teamCount').textContent=`${normalized.length}/6`;
  normalized.forEach((p,i)=>{const row=document.createElement('div');row.className='team-slot team-slot-edit'+(p.fainted?' fainted':'');const img=document.createElement('img');img.src=p.sprite||`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${p.id}.png`;img.alt='';const c=document.createElement('div');c.className='team-copy';const st=document.createElement('strong');st.textContent=`${i+1}. ${p.name}`;const sm=document.createElement('small');sm.textContent=`Lv.${p.level} • HP ${Math.max(0,p.hp)}/${p.maxHp}${p.fainted?' • DESMAIADO':''}`;const hp=document.createElement('div');hp.className='mini-hpbar';const hi=document.createElement('i');hi.style.width=`${hpPct(p)}%`;hp.appendChild(hi);c.append(st,sm,hp);const acts=document.createElement('div');acts.className='team-slot-actions';const up=document.createElement('button');up.type='button';up.textContent='↑';up.disabled=i===0;up.onclick=()=>moveTeamSlot(i,-1);const down=document.createElement('button');down.type='button';down.textContent='↓';down.disabled=i===normalized.length-1;down.onclick=()=>moveTeamSlot(i,1);const rem=document.createElement('button');rem.type='button';rem.textContent='×';rem.onclick=()=>removeTeamSlot(i);acts.append(up,down,rem);row.append(img,c,acts);wrap.appendChild(row)});
  for(let i=normalized.length;i<6;i++){const e=document.createElement('div');e.className='team-empty';e.textContent='Espaço livre';wrap.appendChild(e)}$('homePokemonText').textContent=normalized.length?`${normalized.length} na equipe`:'Abrir centro'
}
function moveTeamSlot(index,delta){const next=index+delta;if(next<0||next>=state.teamDraft.length)return;[state.teamDraft[index],state.teamDraft[next]]=[state.teamDraft[next],state.teamDraft[index]];renderTeam(state.teamDraft,'Rascunho')}
function removeTeamSlot(index){state.teamDraft.splice(index,1);renderTeam(state.teamDraft,'Rascunho');renderCollection()}
function addTeamMon(mon){const p=normalizeMon(mon);if(state.teamDraft.some(x=>String(x.uid)===String(p.uid)))return toast('Esse Pokémon já está na equipe.');if(state.teamDraft.length>=6)return toast('Sua equipe já tem 6 Pokémon.');state.teamDraft.push(p);renderTeam(state.teamDraft,'Rascunho');renderCollection()}
$('savePokemonTeamBtn')?.addEventListener('click',async()=>{try{if(!state.teamDraft.length)throw new Error('Escolha pelo menos um Pokémon.');const teamUids=state.teamDraft.slice(0,6).map(x=>x.uid);await bridgeRequest('pokemon_set_team',{teamUids},30000);await requestAccountSync();toast('Equipe salva no site e na Charlotte.')}catch(e){toast(e.message)}});
$('resetPokemonTeamBtn')?.addEventListener('click',()=>loadPokemonSources());
$('pokemonSyncBtn')?.addEventListener('click',async()=>{try{await requestAccountSync();toast('Pokémon sincronizados.')}catch(e){toast(e.message)}});
$('pokemonExploreBotBtn').onclick=async()=>{try{const r=await bridgeRequest('pokemon_explore',{},30000);if(r.encounter)state.pokemonEncounter=r.encounter;renderWildEncounter();toast('Um Pokémon selvagem apareceu!')}catch(e){toast(e.message)}};

// Duelo Pokémon 6x6 via bridge do bot
function renderDuelFriendSelect(){const sel=$('duelFriendSelect');if(!sel)return;const current=sel.value;sel.innerHTML='<option value="">Escolha um amigo</option>';Object.values(state.friends||{}).forEach(f=>{const o=document.createElement('option');o.value=f.uid;o.textContent=f.nome||'Usuário';sel.appendChild(o)});if(state.friends[current])sel.value=current;renderGameFriendSelects()}
$('sendDuelChallengeBtn').addEventListener('click',async()=>{const targetUid=$('duelFriendSelect').value;if(!targetUid)return toast('Escolha um amigo.');if(state.charlottePublic?.status!=='linked')return toast('Vincule a Charlotte primeiro.');playGameSfx('select');try{await bridgeRequest('duel_challenge',{targetUid},25000,true);toast('Desafio 6x6 enviado e confirmado.')}catch(e){toast(permissionMessage(e))}});
function renderDuelInbox(obj){const box=$('duelInbox');box.innerHTML='';const rows=Object.entries(obj||{});if(!rows.length){box.innerHTML='<div class="empty-state small">Nenhum desafio.</div>';return}rows.forEach(([id,c])=>{const r=document.createElement('div');r.className='duel-request';const cp=document.createElement('div');const st=document.createElement('strong');st.textContent=c.fromName||'Desafiante';const sm=document.createElement('small');sm.textContent='quer batalhar 6x6';cp.append(st,sm);const acts=document.createElement('div');acts.className='person-actions';const a=document.createElement('button');a.className='mini-btn primary';a.textContent='Aceitar';a.onclick=()=>duelJob('duel_accept',{challengeId:id});const d=document.createElement('button');d.className='mini-btn';d.textContent='Recusar';d.onclick=()=>duelJob('duel_decline',{challengeId:id});acts.append(a,d);r.append(cp,acts);box.appendChild(r)})}
async function duelJob(type,data){try{playGameSfx(type==='duel_switch'?'switch':'select');await push(ref(db,`siteBridgeJobs/${state.user.uid}`),{type,...data,createdAt:nowIso()});toast(type==='duel_move'?'Golpe enviado.':type==='duel_switch'?'Troca enviada.':'Processando...')}catch(e){toast(permissionMessage(e))}}
function handleDuelIndex(obj){
  const entries=Object.entries(obj||{}).map(([id,v])=>({id,...v})).sort((a,b)=>Number(b.updatedAt||b.createdAt||0)-Number(a.updatedAt||a.createdAt||0));
  const active=entries.find(x=>x.status==='active');
  if(active){if(state.duel?.id!==active.id)subscribeDuel(active.id);return}
  const finished=entries.find(x=>x.status==='finished');
  if(finished&&state.duel?.id!==finished.id)subscribeDuel(finished.id);else if(!finished)setActiveDuel(null)
}
function subscribeDuel(id){if(state.duelUnsub){try{state.duelUnsub()}catch{}}state.duelUnsub=onValue(ref(db,`pokemonSiteDuels/${id}`),s=>setActiveDuel(s.exists()?{id,...s.val()}:null))}
function setActiveDuel(duel){
  const prev=state.duel;
  if(duel?.status==='active'){
    if(!prev||prev.id!==duel.id){playGameSfx('start');if(duel.turnUid===state.user?.uid)setTimeout(()=>playGameSfx('turn'),190)}
    else if(prev.status==='active'){
      const prevMe=prev.players?.[state.user?.uid]||{},nextMe=duel.players?.[state.user?.uid]||{},prevEnemy=Object.values(prev.players||{}).find(x=>x.uid!==state.user?.uid)||{},nextEnemy=Object.values(duel.players||{}).find(x=>x.uid!==state.user?.uid)||{};
      const prevMyMon=duelCurrent(prevMe),nextMyMon=duelCurrent(nextMe),prevEnemyMon=duelCurrent(prevEnemy),nextEnemyMon=duelCurrent(nextEnemy);
      if(Number(nextMyMon.hp)<Number(prevMyMon.hp)||Number(nextEnemyMon.hp)<Number(prevEnemyMon.hp))playPokemonSound('hit');
      else if(String(nextMyMon.uid)!==String(prevMyMon.uid)||String(nextEnemyMon.uid)!==String(prevEnemyMon.uid))playGameSfx('switch');
      if(prev.turnUid!==duel.turnUid&&duel.turnUid===state.user?.uid)setTimeout(()=>playGameSfx('turn'),100);
    }
  }
  state.duel=duel;const arena=$('duelArena');const lobby=$('duelLobby');
  if(!duel||duel.status!=='active'){
    arena.hidden=true;lobby.hidden=false;const won=!!duel&&duel.winnerUid===state.user?.uid;$('duelStatusPill').textContent=won?'Vitória':duel?'Encerrado':'Aguardando';
    if(duel?.status==='finished'&&duel.id&&state.duelSeenActiveIds.has(duel.id)){state.duelSeenActiveIds.delete(duel.id);const reward=duel.reward||{};showGameResult({title:won?'Vitória Pokémon!':'Batalha encerrada',text:won?(reward.rupias?`Você ganhou ₹${reward.rupias}, ${reward.trainerXp||0} XP e ${reward.pokemonXp||0} XP Pokémon.`:'Você venceu a batalha.'):'A batalha foi encerrada.',win:won,icon:won?'⚡':'◉'});if(won&&Number(reward.rupias||0)>0)setTimeout(()=>playGameSfx('coins'),420)}
    return
  }
  state.duelSeenActiveIds.add(duel.id);arena.hidden=false;lobby.hidden=true;$('duelStatusPill').textContent=duel.turnUid===state.user?.uid?'Sua vez':'Vez do rival';renderDuel(duel)
}
function duelTeam(player){if(Array.isArray(player?.team)&&player.team.length)return player.team.map(normalizeMon);return player?.pokemon?[normalizeMon(player.pokemon)]:[]}
function duelCurrent(player){const team=duelTeam(player);return team.find(x=>String(x.uid)===String(player?.currentUid))||team[Math.max(0,Number(player?.activeIndex||0))]||team[0]||normalizeMon({})}
function renderDuelTeamStrip(id,player){const box=$(id);if(!box)return;box.innerHTML='';const cur=duelCurrent(player);duelTeam(player).forEach(p=>{const d=document.createElement('div');d.className='duel-team-ball'+(String(p.uid)===String(cur.uid)?' active':'')+(p.fainted||p.hp<=0?' fainted':'');d.title=`${p.name} • ${Math.max(0,p.hp)}/${p.maxHp}`;const img=document.createElement('img');img.src=p.sprite||`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${p.id}.png`;img.alt='';d.appendChild(img);box.appendChild(d)})}
function renderDuel(d){
  const me=d.players?.[state.user?.uid];const enemy=Object.values(d.players||{}).find(x=>x.uid!==state.user?.uid);if(!me||!enemy)return;
  const mp=duelCurrent(me),ep=duelCurrent(enemy);
  $('duelMyName').textContent=mp.name;$('duelMyOwner').textContent=me.name||'Você';$('duelMySprite').src=mp.sprite||`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${mp.id}.png`;$('duelMyHp').textContent=`${Math.max(0,mp.hp)} / ${mp.maxHp}`;$('duelMyHpBar').style.width=`${hpPct(mp)}%`;
  $('duelEnemyName').textContent=ep.name;$('duelEnemyOwner').textContent=enemy.name||'Adversário';$('duelEnemySprite').src=ep.sprite||`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${ep.id}.png`;$('duelEnemyHp').textContent=`${Math.max(0,ep.hp)} / ${ep.maxHp}`;$('duelEnemyHpBar').style.width=`${hpPct(ep)}%`;
  if($('duelMyTypes'))$('duelMyTypes').innerHTML=typeBadgesHtml(mp.types);if($('duelEnemyTypes'))$('duelEnemyTypes').innerHTML=typeBadgesHtml(ep.types);
  renderDuelTeamStrip('duelMyTeam',me);renderDuelTeamStrip('duelEnemyTeam',enemy);
  const acts=$('duelMoveButtons');acts.innerHTML='';const moves=mp.moves.length?mp.moves:[{name:'Ataque rápido',power:40,type:'normal'},{name:'Investida',power:45,type:'normal'}];
  moves.slice(0,4).forEach((m,i)=>{const b=document.createElement('button');b.className='btn duel-move-btn'+(i===0?' primary':'');const mt=normalizeTypeValue(m.type||m.tipo||'normal');b.innerHTML=`<b>${escText(m.nome||m.name||`Golpe ${i+1}`)}</b><small>${escText(typeLabel(mt))} • Poder ${Number(m.power||m.poder||0)}</small>`;b.disabled=d.status!=='active'||d.turnUid!==state.user?.uid||mp.fainted||mp.hp<=0;b.onclick=()=>duelJob('duel_move',{duelId:d.id,moveIndex:i});acts.appendChild(b)});
  const sw=$('duelSwitcher');sw.innerHTML='';duelTeam(me).filter(x=>x.hp>0&&!x.fainted&&String(x.uid)!==String(mp.uid)).forEach(p=>{const b=document.createElement('button');b.className='mini-btn';b.textContent=`${p.name} • ${p.hp}/${p.maxHp}`;b.disabled=d.turnUid!==state.user?.uid;b.onclick=()=>duelJob('duel_switch',{duelId:d.id,monUid:p.uid});sw.appendChild(b)});$('duelSwitchBtn').disabled=d.turnUid!==state.user?.uid||!sw.children.length;
  const log=$('duelLog');const rows=Object.values(d.log||{});log.innerHTML=rows.length?rows.slice(-12).reverse().map(x=>`<div>${escText(x.text||'')}</div>`).join(''):'<div>A batalha 6x6 começou.</div>';
}
$('duelSwitchBtn')?.addEventListener('click',()=>{$('duelSwitcher').hidden=!$('duelSwitcher').hidden});
$('duelExitBtn')?.addEventListener('click',async()=>{if(!state.duel)return;if(!confirm('Sair da luta conta como desistência. Continuar?'))return;await duelJob('duel_exit',{duelId:state.duel.id})});

// Bridge / ações do site
function linkedCharlotte(){return state.charlottePublic?.status==='linked'}
async function siteApi(action,data={},timeoutMs=15000){
  if(!state.user)throw new Error('Entre na sua conta.');
  const idToken=await state.user.getIdToken();
  const response=await fetch('/api/main?action='+encodeURIComponent(action),{
    method:'POST',headers:{'content-type':'application/json'},cache:'no-store',
    signal:AbortSignal.timeout(timeoutMs),body:JSON.stringify({idToken,...data})
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.erro||`Servidor do site indisponível (${result.code||response.status}).`);
  return result;
}
async function siteGameRequest(type,data={}){
  const allowed=new Set(['ttt_move','ttt_exit','blackjack_move','blackjack_exit','hangman_guess','hangman_exit']);
  if(!allowed.has(type))throw new Error('Ação de jogo inválida.');
  return bridgeRequest(type,data,24000,false);
}
async function bridgeRequest(type,data={},timeoutMs=22000,requireLink=true,jobId=''){
  if(!state.user)throw new Error('Entre na sua conta.');
  if(requireLink&&!linkedCharlotte())throw new Error('Vincule a Charlotte primeiro.');
  const uid=state.user.uid,jobRef=jobId?ref(db,`siteBridgeJobs/${uid}/${jobId}`):push(ref(db,`siteBridgeJobs/${uid}`));
  const key=jobRef.key,resultRef=ref(db,`siteBridgeResults/${uid}/${key}`);
  // Instalar o listener ANTES do set: um bridge rápido não pode fazer perder a resposta.
  return new Promise((resolve,reject)=>{
    let finished=false,unsub=null;
    const finish=(error,result)=>{if(finished)return;finished=true;clearTimeout(deadline);try{unsub?.()}catch{}if(error)reject(error);else resolve(result)};
    const deadline=setTimeout(()=>finish(Object.assign(new Error(type==='site_progress'?'A atividade ainda não foi confirmada pelo servidor. Confira seu XP antes de tentar novamente.':'A Charlotte ainda não confirmou. A ação pode estar pendente; consulte o estado atual antes de repetir qualquer pagamento.'),{pending:true,jobId:key,type})),timeoutMs);
    try{
      unsub=onValue(resultRef,snapshot=>{
        if(!snapshot.exists())return;
        const result=snapshot.val()||{};
        finish(result.ok===false?new Error(result.error||'Operação não concluída.'):null,result);
      },error=>finish(error));
      if(finished)unsub?.();
    }catch(error){finish(error);return}
    Promise.resolve().then(async()=>{
      // Para transações financeiras com ID fixo, nunca substituir o job existente.
      if(jobId){const existing=await get(jobRef);if(existing.exists())return;}
      if(!finished)await set(jobRef,{type,...data,createdAt:nowIso()});
    }).catch(error=>finish(error));
  });
}
async function requestAccountSync(){return bridgeRequest('sync_account',{},25000)}
function resultBox(){return $('siteCommandResult')}
function renderProfileResult(){
  const box=resultBox();if(!box)return;const acc=accountSnapshot();const poke=state.charlotteSync?.pokemon||{};const total=(poke.collection||[]).length||Object.keys(poke.collection||{}).length||0;
  box.innerHTML=`<div class="site-result-grid"><div><span>Rúpias</span><strong>₹ ${formatNumber(acc.balance)}</strong></div><div><span>Nível</span><strong>${formatNumber(acc.level)}</strong></div><div><span>XP</span><strong>${formatNumber(acc.xp)}</strong></div><div><span>Premium</span><strong>${acc.premium?'Ativo':'Padrão'}</strong></div><div><span>Pokémon</span><strong>${total}</strong></div><div><span>Cadastro no bot</span><strong>${acc.registered===false?'Não':'Sim'}</strong></div></div>`;
}
function renderAchievementsResult(){
  const box=resultBox();if(!box)return;const a=state.charlotteSync?.achievements||{};const list=Array.isArray(a.unlocked)?a.unlocked:[];
  box.innerHTML='';const head=document.createElement('div');head.className='panel-head';head.innerHTML=`<div><strong>${a.unlockedCount||0}/${a.total||0} conquistas</strong><div class="muted">${escText(a.badge||'Sem badge equipado')}</div></div>`;box.appendChild(head);
  const wrap=document.createElement('div');wrap.className='achievement-list';if(!list.length){wrap.innerHTML='<div class="empty-state small">Nenhuma conquista desbloqueada ainda.</div>'}else list.slice().reverse().slice(0,20).forEach(x=>{const d=document.createElement('div');d.className='achievement-row';const c=document.createElement('div');const st=document.createElement('strong');st.textContent=`${x.emoji||'🏆'} ${x.name||x.id}`;const sm=document.createElement('small');sm.textContent=x.description||x.badge||'';c.append(st,sm);const b=document.createElement('b');b.textContent=x.badge||'✓';d.append(c,b);wrap.appendChild(d)});box.appendChild(wrap);
}
async function handleSiteAction(action){
  try{
    if(['profile','achievements','vip','team','collection'].includes(action)){
      if(linkedCharlotte()) await requestAccountSync();
      if(action==='profile'){renderProfileResult();navigate('charlotte');return}
      if(action==='achievements'){renderAchievementsResult();navigate('charlotte');return}
      if(action==='vip'){navigate('premium');renderAccount();return}
      if(action==='team'){navigate('pokemon');setTimeout(()=>document.querySelector('.team-panel')?.scrollIntoView({behavior:'smooth',block:'start'}),80);return}
      if(action==='collection'){navigate('pokemon');setTimeout(()=>$('pokemonCollectionPanel')?.scrollIntoView({behavior:'smooth',block:'start'}),80);return}
    }
    if(action==='daily'){
      const box=resultBox();if(box)box.innerHTML='<div class="loading-line">Coletando Daily...</div>';
      const r=await bridgeRequest('daily_claim',{},25000);
      await requestAccountSync().catch(()=>{});
      if(r.claimed===false){
        const ms=Math.max(0,Number(r.cooldownMs||0));const h=Math.floor(ms/3600000);const m=Math.floor((ms%3600000)/60000);
        if(box)box.innerHTML=`<div class="empty-state small">Daily já coletado. Volte em <strong>${h}h ${m}m</strong>.</div>`;
        toast('Seu Daily ainda está em cooldown.');return;
      }
      if(box)box.innerHTML=`<div class="site-result-grid"><div><span>Recompensa</span><strong>${escText(r.rewardName||'Daily')}</strong></div><div><span>Rúpias</span><strong>+₹${formatNumber(r.rupias||0)}</strong></div><div><span>XP</span><strong>+${formatNumber(r.xp||0)}</strong></div><div><span>Saldo</span><strong>₹${formatNumber(r.balance||0)}</strong></div></div>`;
      if(Number(r.rupias||0)>0)playGameSfx('coins');
      toast('Daily coletado.');
    }
  }catch(e){toast(e.message||'Não foi possível concluir.');const box=resultBox();if(box)box.innerHTML=`<div class="empty-state small">${escText(e.message||'Erro')}</div>`}
}
$$('[data-site-action]').forEach(b=>b.addEventListener('click',()=>handleSiteAction(b.dataset.siteAction)));
$$('[data-bot-command]').forEach(b=>b.addEventListener('click',()=>wa(b.dataset.botCommand)));
$('playBotForm').addEventListener('submit',ev=>{ev.preventDefault();const q=$('playBotInput').value.trim();if(q)wa(`/play ${q}`)});

// Downloads
const downloadLabels={tiktok:'Link do TikTok',instagram:'Link do Instagram',pinterest:'Link do Pinterest',spotify:'Link do Spotify',youtube:'Nome ou link do YouTube',facebook:'Link do Facebook',apk:'Nome do aplicativo',outros:'Link de outro site (X, Kwai, SoundCloud, Twitch, Vimeo…)'};
$$('.service-tab').forEach(btn=>btn.addEventListener('click',()=>{state.downloadService=btn.dataset.service;$$('.service-tab').forEach(b=>b.classList.toggle('active',b===btn));$('downloadLabel').textContent=downloadLabels[state.downloadService];const textMode=['youtube','apk'].includes(state.downloadService);$('downloadInput').type=textMode?'text':'url';$('downloadInput').placeholder=state.downloadService==='youtube'?'Ex: Evidências Chitãozinho':state.downloadService==='apk'?'Ex: WhatsApp':'Cole o link aqui';$('downloadResult').innerHTML=''}));
async function prepareApkSearch(input){
  const r=await fetch('/api/main?action=apk_search',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:input,limit:12})});
  const data=await r.json().catch(()=>({}));if(!r.ok||!Array.isArray(data.result))throw new Error(data.erro||'Não foi possível pesquisar APK.');
  const box=$('downloadResult');box.innerHTML='';if(!data.result.length){box.innerHTML='<div class="empty-state small">Nenhum aplicativo encontrado.</div>';return}
  const list=document.createElement('div');list.className='people-list';
  data.result.slice(0,12).forEach(app=>{const row=document.createElement('div');row.className='person-row';const img=document.createElement('img');img.src=app.icon||DEFAULT_AVATAR;const cp=document.createElement('div');cp.className='person-copy';const st=document.createElement('strong');st.textContent=app.name||app.package||'Aplicativo';const sm=document.createElement('small');sm.textContent=app.package||app.version||'APK';cp.append(st,sm);const b=document.createElement('button');b.className='mini-btn primary';b.textContent='Preparar';b.onclick=async()=>{try{b.disabled=true;const rr=await fetch('/api/main?action=apk_download',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:app.downloadUrl||app.file?.path||app.url,name:app.name||app.package})});const d=await rr.json().catch(()=>({}));if(!rr.ok||!d.downloadUrl)throw new Error(d.erro||'Falha ao preparar APK.');renderDownloadReady(d,'apk',input)}catch(e){toast(e.message)}finally{b.disabled=false}};row.append(img,cp,b);list.appendChild(row)});box.appendChild(list);
}
// YouTube e outros sites pela Charlotte: busca com vários resultados, progresso ao vivo,
// e entrega no WhatsApp OU arquivo para baixar aqui mesmo no site.
const ytWatch={unsub:null};
function ytFmtSize(n){n=Number(n||0);return n>1048576?(n/1048576).toFixed(1)+' MB':Math.round(n/1024)+' KB'}
async function ytSaveFile(uid,fileId){
  const sn=await get(ref(db,`siteDownloadFiles/${uid}/${fileId}`));const f=sn.val();
  if(!f||!f.ready)throw new Error('O arquivo expirou. Baixe de novo.');
  const parts=[];for(let i=0;i<Number(f.chunks||0);i++){const b64=f.c?.[i]??f.c?.[String(i)];if(!b64)throw new Error('Arquivo incompleto. Baixe de novo.');const bin=atob(b64);const u=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)u[k]=bin.charCodeAt(k);parts.push(u)}
  const url=URL.createObjectURL(new Blob(parts,{type:f.mime||'application/octet-stream'}));
  const a=document.createElement('a');a.href=url;a.download=f.name||'gremory';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  return f;
}
function ytProgressCard(box,video){
  box.innerHTML='';const card=document.createElement('div');card.className='yt-progress';
  card.innerHTML=`<img alt="" src="${escText(video.thumb||'')}" ${video.thumb?'':'hidden'}><div class="yt-progress-copy"><strong>${escText(video.title||'Mídia')}</strong><small data-stage>Enviando pedido para a Charlotte…</small><i class="yt-bar"><span data-bar style="width:3%"></span></i><div class="download-ready-actions" data-acts></div></div>`;
  box.appendChild(card);return card;
}
async function ytStart(video,mode,deliver,quality){
  if(!state.user)return toast('Entre na sua conta.');
  if(deliver==='whatsapp'&&!linkedCharlotte())return toast('Vincule a Charlotte para receber no WhatsApp.');
  const box=$('downloadResult'),uid=state.user.uid,card=ytProgressCard(box,video);
  const stageEl=card.querySelector('[data-stage]'),bar=card.querySelector('[data-bar]'),acts=card.querySelector('[data-acts]');
  const labels={search:'Procurando o vídeo…',download:'Baixando',convert:mode==='audio'?'Convertendo para MP3…':'Juntando vídeo e áudio…',send:'Enviando no seu WhatsApp…',upload:'Preparando o arquivo para baixar',done:'Pronto!',error:'Não deu certo'};
  const jobId=push(ref(db,`siteBridgeJobs/${uid}`)).key;
  ytWatch.unsub?.();
  ytWatch.unsub=onValue(ref(db,`siteDownloads/${uid}/${jobId}`),sn=>{const p=sn.val();if(!p)return;
    const pct=Math.max(3,Math.min(100,Number(p.pct||0)));bar.style.width=(p.stage==='download'||p.stage==='upload'?pct:p.stage==='done'?100:p.stage==='convert'||p.stage==='send'?96:8)+'%';
    stageEl.textContent=p.stage==='error'?(p.error||labels.error):`${labels[p.stage]||'Processando…'}${(p.stage==='download'||p.stage==='upload')&&p.pct?` ${p.pct}%`:''}${p.retry?' (nova tentativa)':''}`;
    if(p.title&&!video.title)card.querySelector('strong').textContent=p.title;
    if(p.thumb){const im=card.querySelector('img');if(im.hidden){im.src=p.thumb;im.hidden=false}}
  },()=>{});
  toast(deliver==='site'?'Preparando seu download…':'A Charlotte começou a baixar.');
  try{
    const r=await bridgeRequest('youtube_bot_download',{input:video.url,url:video.url,mode,deliver,quality:String(quality||'720')},330000,false,jobId);
    bar.style.width='100%';
    if(r.fileId){
      stageEl.textContent=`Pronto! ${escText(r.fileName||'')} · ${ytFmtSize(r.size)}`;
      const again=document.createElement('button');again.type='button';again.className='btn primary';again.textContent='⬇ Baixar arquivo';
      again.onclick=async()=>{try{again.disabled=true;await ytSaveFile(uid,r.fileId)}catch(e){toast(e.message)}finally{again.disabled=false}};
      const note=document.createElement('small');note.className='muted';note.textContent='O link fica disponível por 30 minutos.';
      acts.append(again,note);
      try{await ytSaveFile(uid,r.fileId);toast('Download concluído.')}catch(e){toast('Toque em "Baixar arquivo" para salvar.')}
    }else{stageEl.textContent=r.message||'Enviado no seu WhatsApp.';toast(r.message||'Enviado no WhatsApp.')}
  }catch(e){
    stageEl.textContent=e.pending?'Ainda processando… o progresso continua aparecendo aqui.':(e.message||'Não deu certo.');
    if(!e.pending){bar.style.width='100%';bar.classList.add('err');toast(e.message)}
    const back=document.createElement('button');back.type='button';back.className='btn';back.textContent='Voltar aos resultados';back.onclick=()=>prepareYoutube(state.lastDownloadInput||video.url);acts.append(back);
  }
}
async function prepareYoutube(input){
  const box=$('downloadResult');
  if(!state.user){box.innerHTML='<div class="empty-state small">Entre na sua conta para baixar.</div>';return}
  box.innerHTML='<div class="loading-line">Buscando no YouTube…</div>';
  const r=await bridgeRequest('youtube_bot_search',{input},45000,false);
  const list=Array.isArray(r.results)?r.results:Object.values(r.results||{});
  box.innerHTML='';if(!list.length){box.innerHTML='<div class="empty-state small">Nenhum resultado encontrado.</div>';return}
  const wrap=document.createElement('div');wrap.className='yt-results';
  const linked=linkedCharlotte();
  list.forEach((v,i)=>{
    const row=document.createElement('article');row.className='yt-result'+(i===0?' first':'');
    row.innerHTML=`<div class="yt-thumb">${v.thumb?`<img loading="lazy" alt="" src="${escText(v.thumb)}">`:'<span>▶</span>'}${v.duration?`<b>${escText(v.duration)}</b>`:''}</div>
      <div class="yt-copy"><strong>${escText(v.title)}</strong><small>${escText(v.author||'')}</small>
      <div class="yt-acts"><button type="button" class="btn primary" data-m="audio" data-d="site">⬇ MP3</button><button type="button" class="btn" data-m="video" data-d="site">⬇ MP4</button>
      <select aria-label="Qualidade do vídeo" data-q><option value="720">720p</option><option value="360">360p (leve)</option></select>
      ${linked?'<button type="button" class="btn ghost" data-m="audio" data-d="whatsapp">🎧 Áudio no WhatsApp</button><button type="button" class="btn ghost" data-m="video" data-d="whatsapp">🎬 Vídeo no WhatsApp</button>':''}</div></div>`;
    row.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>ytStart(v,b.dataset.m,b.dataset.d,row.querySelector('[data-q]').value));
    wrap.appendChild(row);
  });
  if(!linked){const tip=document.createElement('p');tip.className='muted yt-tip';tip.textContent='Dica: vincule a Charlotte para receber direto no WhatsApp.';wrap.appendChild(tip)}
  box.appendChild(wrap);
}
$('downloadForm').addEventListener('submit',async ev=>{
  ev.preventDefault();const input=$('downloadInput').value.trim();if(!input)return;state.lastDownloadInput=input;const service=state.downloadService;
  $('downloadSubmit').disabled=true;$('downloadResult').innerHTML='<div class="loading-line">Preparando...</div>';
  try{
    if(service==='apk'){await prepareApkSearch(input);return}
    if(service==='youtube'||service==='outros'){await prepareYoutube(input);return}
    const r=await fetch(`/api/main?action=${service}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:input})});const data=await r.json().catch(()=>({}));if(!r.ok||!data.downloadUrl)throw new Error(data.erro||'Não foi possível preparar o arquivo.');renderDownloadReady(data,service,input)
  }catch(e){$('downloadResult').innerHTML=`<div class="empty-state small">${escText(e.message)}</div>`}finally{$('downloadSubmit').disabled=false}
});
function renderDownloadReady(data,service,input){
  const box=$('downloadResult');box.innerHTML='';const row=document.createElement('div');row.className='download-ready';const copy=document.createElement('div');const st=document.createElement('strong');st.textContent=data.title||data.filename||service;const sm=document.createElement('small');sm.textContent=data.artist?`${data.artist}${data.album?' • '+data.album:''}`:(data.quality?`Qualidade: ${data.quality}`:'Arquivo pronto');copy.append(st,sm);const acts=document.createElement('div');acts.className='download-ready-actions';const a=document.createElement('a');a.className='btn primary';const safeDownloadUrl=(()=>{try{const u=new URL(data.downloadUrl,location.origin);return ['https:','http:'].includes(u.protocol)?u:null}catch{return null}})();if(!safeDownloadUrl)throw new Error('Endereco de download invalido.');a.href=safeDownloadUrl.toString();a.target='_blank';a.rel='noopener noreferrer';if(safeDownloadUrl.origin===location.origin)a.download=data.filename||'';a.textContent='Baixar no dispositivo';acts.append(a);
  if(linkedCharlotte()){const w=document.createElement('button');w.className='btn';w.textContent='Enviar no WhatsApp';w.onclick=async()=>{try{w.disabled=true;const absolute=new URL(data.downloadUrl,location.origin).toString();await bridgeRequest('send_download_link',{url:absolute,title:data.title||data.filename||service,service,filename:data.filename||'',mimetype:data.mimetype||''},30000);toast('Arquivo enviado pelo bot no seu WhatsApp.')}catch(e){toast(e.message)}finally{w.disabled=false}};acts.append(w)}
  row.append(copy,acts);box.appendChild(row)
}

// Premium
$$('[data-buy-plan]').forEach(btn=>btn.addEventListener('click',async()=>{
  const plan=btn.dataset.buyPlan;if(!linkedCharlotte())return toast('Vincule a Charlotte antes de comprar Premium.');
  const status=$('premiumCheckoutStatus');try{btn.disabled=true;if(status)status.textContent='Criando pagamento seguro...';const r=await bridgeRequest('premium_checkout',{plan},30000);if(status)status.textContent='Pagamento criado. Abrindo Mercado Pago...';if(r.checkoutUrl){window.open(r.checkoutUrl,'_blank','noopener,noreferrer');startPremiumPolling()}else throw new Error('Mercado Pago não retornou o link.')}catch(e){if(status)status.textContent=e.message;toast(e.message)}finally{btn.disabled=false}
}));
function startPremiumPolling(){
  if(state.premiumPoll)return;let tries=0;
  state.premiumPoll=setInterval(async()=>{tries++;try{await requestAccountSync();if(accountSnapshot().premium){clearInterval(state.premiumPoll);state.premiumPoll=null;toast('Premium ativado na sua conta.')}}catch{}if(tries>=20&&state.premiumPoll){clearInterval(state.premiumPoll);state.premiumPoll=null}},30000);
}
$('refreshPremiumBtn')?.addEventListener('click',async()=>{try{await requestAccountSync();toast('Status atualizado.')}catch(e){toast(e.message)}});
$('refreshStoreBtn')?.addEventListener('click',async()=>{try{await requestAccountSync();toast('Saldo atualizado.')}catch(e){toast(e.message)}});
$('openOwnPublicProfileBtn')?.addEventListener('click',()=>state.user&&openPublicProfile(state.user.uid,state.profile||{}));

// Personalizações
const STORE_CATALOG={
  frame_crimson:{name:'Carmesim',price:350,className:'fx-frame-crimson',slot:'frame'},
  frame_obsidian:{name:'Obsidiana',price:1650,className:'fx-frame-obsidian',slot:'frame'},
  frame_royal:{name:'Imperial',price:3200,className:'fx-frame-royal',slot:'frame'},
  scale_dragon:{name:'Escamas Gremory',price:600,className:'fx-scale-dragon',slot:'effect'},
  effect_stars:{name:'Estrelas Demoníacas',price:1450,className:'fx-effect-stars',slot:'effect'},
  effect_embers:{name:'Brasas Carmesim',price:2800,className:'fx-effect-embers',slot:'effect'},
  name_gold:{name:'Nome Dourado',price:900,className:'fx-name-gold',slot:'name'},
  name_rose:{name:'Nome Rosa',price:1350,className:'fx-name-rose',slot:'name'},
  name_ice:{name:'Nome Glacial',price:2100,className:'fx-name-ice',slot:'name'},
  aura_rose:{name:'Rosa Demoníaca',price:1200,className:'fx-aura-rose',slot:'aura'},
  aura_void:{name:'Aura do Vazio',price:2600,className:'fx-aura-void',slot:'aura'},
  badge_demon:{name:'Selo Demoníaco',price:4200,className:'fx-badge-demon',slot:'badge'},
  effect_petals:{name:'Pétalas Carmesim',price:1900,className:'fx-effect-petals',slot:'effect'},
  effect_snow:{name:'Neve Lunar',price:1750,className:'fx-effect-snow',slot:'effect'},
  theme_crimson:{name:'Carmesim Profundo',price:2400,className:'fx-theme-crimson',slot:'theme'},
  theme_midnight:{name:'Meia-noite',price:2600,className:'fx-theme-midnight',slot:'theme'},
  theme_neon:{name:'Neon Noturno',price:3100,className:'fx-theme-neon',slot:'theme'},
  effect_nebula:{name:'Nebulosa',price:2300,className:'fx-effect-nebula',slot:'effect'},
  effect_scanline:{name:'Cyber Scan',price:2050,className:'fx-effect-scanline',slot:'effect'},
  frame_gold:{name:'Áurea',price:2400,className:'fx-frame-gold',slot:'frame'},
  frame_neon:{name:'Neon Pulsante',price:2900,className:'fx-frame-neon',slot:'frame'},
  frame_thorns:{name:'Espinhos',price:3600,className:'fx-frame-thorns',slot:'frame'},
  name_fire:{name:'Nome em Chamas',price:2500,className:'fx-name-fire',slot:'name'},
  name_prism:{name:'Prisma',price:2800,className:'fx-name-prism',slot:'name'},
  name_glitch:{name:'Glitch',price:3000,className:'fx-name-glitch',slot:'name'},
  aura_gold:{name:'Aura Dourada',price:2000,className:'fx-aura-gold',slot:'aura'},
  aura_storm:{name:'Tempestade',price:3300,className:'fx-aura-storm',slot:'aura'},
  effect_fireflies:{name:'Vagalumes',price:2200,className:'fx-effect-fireflies',slot:'effect'},
  effect_rain:{name:'Chuva Noturna',price:1900,className:'fx-effect-rain',slot:'effect'},
  effect_hearts:{name:'Corações',price:1600,className:'fx-effect-hearts',slot:'effect'},
  theme_sakura:{name:'Sakura',price:2800,className:'fx-theme-sakura',slot:'theme'},
  theme_emerald:{name:'Esmeralda',price:2700,className:'fx-theme-emerald',slot:'theme'},
  theme_gold:{name:'Ouro Velho',price:3400,className:'fx-theme-gold',slot:'theme'},
  badge_crown:{name:'Coroa Gremory',price:3800,className:'fx-badge-crown',slot:'badge'},
  profile_motion_crimson:{name:'Motion Carmesim',price:3600,className:'fx-profile-motion-crimson',slot:'cover',mediaKind:'local-gif',mediaUrl:'/assets/img/background.gif'},
  gif_profile_1:{name:'GIF Especial',price:3900,className:'fx-gif-profile-1',slot:'cover',mediaKind:'gif',assetKey:'gif_profile_1'},
  sprite_profile_1:{name:'Sprite Especial',price:4300,className:'fx-sprite-profile-1',slot:'decor',mediaKind:'sprite',assetKey:'sprite_profile_1'}
};

Object.assign(STORE_CATALOG,NEW_CATALOG);
const STATIC_STORE_IDS=new Set(Object.keys(STORE_CATALOG));let REMOTE_STORE_IDS=new Set();
function sanitizeRemoteStoreItem(id,item={}){id=String(id||item.id||'').trim().toLowerCase();if(!/^[a-z0-9_-]{2,40}$/.test(id))return null;const slot=['cover','decor'].includes(String(item.slot||''))?String(item.slot):'cover',mediaUrl=String(item.mediaUrl||'').trim();if(!/^https:\/\//i.test(mediaUrl))return null;return{id,name:String(item.name||id).trim().slice(0,60),price:Math.max(0,Math.floor(Number(item.price||0))),slot,className:`fx-remote-${id}`,mediaKind:slot==='decor'?'sprite':'gif',mediaUrl,remote:true}}
function mergeRemoteStoreCatalog(raw={}){for(const id of REMOTE_STORE_IDS)if(!STATIC_STORE_IDS.has(id))delete STORE_CATALOG[id];REMOTE_STORE_IDS=new Set();for(const[id,v]of Object.entries(raw||{})){if(STATIC_STORE_IDS.has(String(id)))continue;const item=sanitizeRemoteStoreItem(id,v);if(!item)continue;STORE_CATALOG[id]=item;REMOTE_STORE_IDS.add(id)}renderDynamicStoreItems()}
function renderDynamicStoreItems(){const grid=$('storeGrid');if(!grid)return;grid.querySelectorAll('.dynamic-store-item').forEach(x=>x.remove());for(const id of REMOTE_STORE_IDS){const item=STORE_CATALOG[id];if(!item)continue;const card=document.createElement('article');card.className='store-item external-asset-item dynamic-store-item';card.dataset.storeCategory='animated';card.dataset.storeItem=id;const prev=document.createElement('div');prev.className='store-preview external-asset-preview';prev.style.backgroundImage=`linear-gradient(180deg,rgba(5,7,12,.06),rgba(5,7,12,.46)),url("${item.mediaUrl.replace(/"/g,'%22')}")`;const copy=document.createElement('div');copy.innerHTML=`<small>${item.slot==='decor'?'SPRITE':'ANIMADO'}</small><strong>${escText(item.name)}</strong><span>₹${formatNumber(item.price)}</span>`;const b=document.createElement('button');b.className='btn';b.dataset.buyCustomization=id;b.textContent='Comprar';b.addEventListener('click',()=>handleCustomizationButton(b));card.append(prev,copy,b);grid.appendChild(card)}applyStoreFilter(currentStoreFilter)}
function applyOwnProfileCustomization(){const card=$('accountDrawerCard'),media=$('profileOwnMedia');if(!card||!media)return;Object.values(STORE_CATALOG).forEach(x=>x?.className&&card.classList.remove(x.className));const ids=equippedCustomizationIds().filter(id=>ownedCustomization(id));ids.forEach(id=>{const item=STORE_CATALOG[id];if(item?.className)card.classList.add(item.className)});media.innerHTML='';for(const id of ids){const cfg=mediaConfigForItem(id);if(!cfg?.url)continue;const img=document.createElement('img');img.src=cfg.url;img.alt='';img.loading='eager';img.decoding='async';img.className=cfg.kind==='sprite'?'profile-media-sprite':cfg.kind==='banner'?'profile-media-banner':'profile-media-gif';media.appendChild(img)};decorateProfile(card,$('profileOwnCover'),$('profileNameView')?.parentElement,ids)}
function ownedCustomization(id){return !!state.siteInventory?.items?.[id]}
function equippedCustomizationIds(){
  const equipped=state.siteCustomization?.equipped||{};
  const ids=Object.values(equipped).filter(Boolean).map(String);
  const legacy=String(state.siteCustomization?.active||'');if(legacy&&!ids.includes(legacy))ids.push(legacy);
  return ids;
}
function renderAmbientCustomization(){
  document.getElementById('gremoryFxLayer')?.remove();
  const active=equippedCustomizationIds().filter(id=>ownedCustomization(id));
  const kind=ambientKind(active);if(!kind)return;
  const layer=ambientLayer(kind);layer.id='gremoryFxLayer';document.body.appendChild(layer)
}
function applyCustomization(){
  Object.values(STORE_CATALOG).forEach(x=>document.body.classList.remove(x.className));
  equippedCustomizationIds().forEach(id=>{if(STORE_CATALOG[id]&&ownedCustomization(id)&&STORE_CATALOG[id].className)document.body.classList.add(STORE_CATALOG[id].className)});renderAmbientCustomization();applyOwnProfileCustomization()
}
function externalProfileAssets(){return window.GREMORY_PROFILE_ASSETS||{}}
function hydrateExternalCustomizationAssets(){
  const assets=externalProfileAssets();
  $$('[data-store-asset]').forEach(card=>{
    const key=card.dataset.storeAsset,cfg=assets[key]||{},url=String(cfg.url||'').trim();
    card.hidden=!url;
    if(!url)return;
    const name=card.querySelector('[data-asset-name]');if(name&&cfg.name)name.textContent=cfg.name;
    const prev=card.querySelector('.external-asset-preview');if(prev){prev.style.backgroundImage=`linear-gradient(180deg,rgba(5,7,12,.08),rgba(5,7,12,.45)),url("${url.replace(/"/g,'%22')}")`;prev.style.backgroundSize='cover';prev.style.backgroundPosition='center';}
  });
}
let currentStoreFilter='all',loja=null;
function applyStoreFilter(filter=currentStoreFilter){
  currentStoreFilter=filter||'all';
  $$('[data-store-filter]').forEach(b=>b.classList.toggle('active',b.dataset.storeFilter===currentStoreFilter));
  $$('[data-store-category]').forEach(card=>{const matches=currentStoreFilter==='all'||currentStoreFilter==='mine'&&card.classList.contains('owned')||card.dataset.storeCategory===currentStoreFilter;card.classList.toggle('store-filter-hidden',!matches)});
}
$$('[data-store-filter]').forEach(b=>b.addEventListener('click',()=>applyStoreFilter(b.dataset.storeFilter)));
function renderEquippedCustomizationSummary(){
  const box=$('equippedCustomizationSummary');if(!box)return;const ids=equippedCustomizationIds().filter(id=>ownedCustomization(id)&&STORE_CATALOG[id]);box.innerHTML='';
  if(!ids.length){box.innerHTML='<span>Padrão</span>';return}
  ids.forEach(id=>{const s=document.createElement('span');s.textContent=STORE_CATALOG[id].name;box.appendChild(s)})
}
function mediaConfigForItem(id){
  const item=STORE_CATALOG[id];if(!item)return null;
  if(item.mediaUrl)return{url:item.mediaUrl,kind:item.mediaKind||'gif'};
  if(item.assetKey){const cfg=externalProfileAssets()[item.assetKey]||{};if(cfg.url)return{url:String(cfg.url),kind:cfg.kind||item.mediaKind||'gif'};}
  return null;
}
function applyPublicProfileMedia(style=[]){
  const media=$('publicProfileMedia'),cover=$('publicProfileCover');if(!media||!cover)return;media.innerHTML='';media.className='public-profile-media';cover.style.removeProperty('--profile-cover-image');
  const ids=Array.isArray(style)?style:[];
  for(const id of ids){const cfg=mediaConfigForItem(String(id));if(!cfg?.url)continue;const img=document.createElement('img');img.src=cfg.url;img.alt='';img.loading='lazy';img.decoding='async';img.className=cfg.kind==='sprite'?'profile-media-sprite':cfg.kind==='banner'?'profile-media-banner':'profile-media-gif';media.appendChild(img)}
}
function renderStore(){
  renderDynamicStoreItems();hydrateExternalCustomizationAssets();
  if($('storeBalance'))$('storeBalance').textContent=`₹ ${formatNumber(accountSnapshot().balance)}`;
  const equipped=new Set(equippedCustomizationIds());
  $$('[data-store-item]').forEach(card=>{const id=card.dataset.storeItem;const owned=ownedCustomization(id);const isEquipped=equipped.has(id);card.classList.toggle('owned',owned);card.classList.toggle('equipped',isEquipped);const b=card.querySelector('[data-buy-customization]');if(!b)return;b.textContent=isEquipped?'Tirar':owned?'Equipar':'Comprar';b.classList.toggle('primary',!owned||!isEquipped)});
  loja?.render();renderEquippedCustomizationSummary();applyStoreFilter(currentStoreFilter);
}
async function handleCustomizationButton(btn){const itemId=btn?.dataset?.buyCustomization;if(!itemId)return;try{btn.disabled=true;if(!linkedCharlotte())throw new Error('Vincule a Charlotte primeiro.');if(equippedCustomizationIds().includes(itemId)&&ownedCustomization(itemId)){await bridgeRequest('unequip_customization',{slot:STORE_CATALOG[itemId].slot});playGameSfx('select');toast('Item tirado do perfil.')}else if(ownedCustomization(itemId)){await bridgeRequest('equip_customization',{itemId});playGameSfx('select');toast('Personalização equipada.')}else{const r=await bridgeRequest('buy_customization',{itemId},25000);playGameSfx('purchase');setTimeout(()=>playGameSfx('coins'),170);toast(`${STORE_CATALOG[itemId]?.name||'Item'} comprado por ₹${formatNumber(r.price||0)}.`);await requestAccountSync().catch(()=>{})}}catch(e){toast(e.message)}finally{btn.disabled=false}}
$$('[data-buy-customization]').forEach(btn=>btn.addEventListener('click',()=>handleCustomizationButton(btn)));
loja=initLoja({catalog:STORE_CATALOG,state,owned:ownedCustomization,equipped:()=>new Set(equippedCustomizationIds().filter(id=>ownedCustomization(id))),request:bridgeRequest,sync:requestAccountSync,toast,sfx:playGameSfx,linked:linkedCharlotte,rerender:()=>renderStore(),
  friends:()=>Object.values(state.friends||{}).filter(p=>p?.uid).map(enrichPerson).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR')),
  // "Ver": abre o próprio perfil com o item, sem comprar.
  preview:async id=>{if(!state.user)return;await openPublicProfile(state.user.uid,state.profile||{});const slot=STORE_CATALOG[id].slot;applyPublicProfileStyle([...equippedCustomizationIds().filter(x=>STORE_CATALOG[x]?.slot!==slot),id])}});
renderStore();


function pokemonItems(){return state.charlotteSync?.pokemon?.items||{}}
function renderPokemonInventory(){const items=pokemonItems();if($('pokemonBallCount'))$('pokemonBallCount').textContent=formatNumber(items.pokebola||0);if($('pokemonGreatBallCount'))$('pokemonGreatBallCount').textContent=formatNumber(items.greatball||0);if($('pokemonUltraBallCount'))$('pokemonUltraBallCount').textContent=formatNumber(items.ultraball||0);if($('pokemonPremierBallCount'))$('pokemonPremierBallCount').textContent=formatNumber(items.premierball||0);if($('pokemonPotionCount'))$('pokemonPotionCount').textContent=`${formatNumber(items.potion||0)} poção${Number(items.potion||0)===1?'':'ões'}`}
async function usePokemonPotion(monUid){try{const r=await bridgeRequest('pokemon_use_potion',{monUid},20000);toast(`${r.name||'Pokémon'} recuperou ${r.healed||0} HP.`);await requestAccountSync().catch(()=>{})}catch(e){toast(e.message)}}
async function buyPokemonPotion(){const btn=$('pokemonBuyPotionBtn');try{if(btn)btn.disabled=true;if(!linkedCharlotte())throw new Error('Vincule a Charlotte primeiro.');const r=await bridgeRequest('pokemon_buy_potion',{quantity:1},20000);toast(`Poção comprada por ₹${formatNumber(r.total||80)}.`);await requestAccountSync().catch(()=>{})}catch(e){toast(e.message)}finally{if(btn)btn.disabled=false}}
$('pokemonBuyPotionBtn')?.addEventListener('click',buyPokemonPotion);
function renderCollection(){
  const wrap=$('pokemonCollection');if(!wrap)return;const list=state.charlotteSync?.pokemon?.collection||[];wrap.innerHTML='';$('collectionCount').textContent=String(Array.isArray(list)?list.length:Object.keys(list||{}).length);const rows=Array.isArray(list)?list:Object.values(list||{});const draftIds=new Set((state.teamDraft||[]).map(x=>String(x.uid))),items=pokemonItems();renderPokemonInventory();
  if(!rows.length){wrap.innerHTML='<div class="empty-state small">Nenhum Pokémon sincronizado.</div>';return}
  rows.slice(0,160).forEach(m=>{const p=normalizeMon(m);const damaged=Number(p.hp)<Number(p.maxHp),d=document.createElement('div');d.className='collection-mon collection-mon-v5'+(p.fainted?' fainted':'');const img=document.createElement('img');img.src=p.sprite||`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${p.id}.png`;img.alt='';img.loading='lazy';img.decoding='async';const c=document.createElement('div');const st=document.createElement('strong');st.textContent=p.name;const sm=document.createElement('small');sm.textContent=`Lv.${p.level} • HP ${Math.max(0,p.hp)}/${p.maxHp}${p.fainted?' • DESMAIADO':''}`;c.append(st,sm);const acts=document.createElement('div');acts.className='collection-actions';const add=document.createElement('button');add.className='mini-btn';add.textContent=draftIds.has(String(p.uid))?'Na equipe':'Equipe';add.disabled=draftIds.has(String(p.uid));add.onclick=()=>addTeamMon(m);acts.appendChild(add);if(damaged){const heal=document.createElement('button');heal.className='mini-btn';heal.textContent='Hospital';heal.onclick=()=>startPokemonHealing(p.uid);acts.appendChild(heal)}if(damaged&&!p.fainted&&Number(items.potion||0)>0){const pot=document.createElement('button');pot.className='mini-btn primary';pot.textContent='Usar poção';pot.onclick=()=>usePokemonPotion(p.uid);acts.appendChild(pot)}d.append(img,c,acts);wrap.appendChild(d)})
}
async function startPokemonHealing(monUid){try{const r=await bridgeRequest('pokemon_heal_start',{monUid},30000);toast(r.alreadyHealing?'Esse Pokémon já está em recuperação.':`Recuperação iniciada: ₹${formatNumber(r.cost||100)}.`);await requestAccountSync().catch(()=>{})}catch(e){toast(e.message)}}
function renderHealingList(){const box=$('pokemonHealingList');if(!box)return;const rows=Object.values(state.pokemonHealing||{});box.innerHTML='';if(!rows.length){box.innerHTML='<div class="empty-state small">Nenhum Pokémon em recuperação.</div>';return}rows.sort((a,b)=>Number(a.readyAt||0)-Number(b.readyAt||0)).forEach(x=>{const d=document.createElement('div');d.className='healing-row';const c=document.createElement('div');const st=document.createElement('strong');st.textContent=x.name||'Pokémon';const sm=document.createElement('small');const left=Math.max(0,Number(x.readyAt||0)-Date.now());const min=Math.ceil(left/60000);sm.textContent=left?`Pronto em ~${min} min`:'Finalizando recuperação...';c.append(st,sm);const pill=document.createElement('span');pill.className='pill';pill.textContent='Hospital';d.append(c,pill);box.appendChild(d)})}
function renderWildEncounter(){
  const box=$('wildStage');if(!box)return;const e=state.pokemonEncounter;
  if(!e||Number(e.expiresAt||0)<Date.now()){
    box.innerHTML='<div class="empty-state small">Explore para encontrar um Pokémon selvagem.</div>';
    if($('wildStatusPill'))$('wildStatusPill').textContent='Pronto';return;
  }
  const logs=Object.values(e.log||{}).sort((a,b)=>Number(a.at||0)-Number(b.at||0));
  const lastLog=logs.at(-1)?.text||'';
  if(e.status==='finished'){
    const resultSoundId=String(e.id||`${e.mon?.uid||e.mon?.id||'wild'}:${e.finishedAt||e.updatedAt||''}:${e.result||''}`);
    if(resultSoundId&&state.pokemonAudio.resultId!==resultSoundId){
      state.pokemonAudio.resultId=resultSoundId;
      if(e.result==='victory'){
        playVictoryTone();
        if(Number(e.reward?.rupias||0)>0)setTimeout(()=>playGameSfx('coins'),220);
      }else if(e.result==='defeat')playDefeatTone();
      else playGameSfx('reject');
    }
    const labels={victory:'Vitória',defeat:'Derrota',escaped:'Você fugiu'};
    $('wildStatusPill').textContent=labels[e.result]||'Encerrado';
    box.innerHTML='';
    const done=document.createElement('div');done.className='wild-finished';
    const h=document.createElement('strong');h.textContent=labels[e.result]||'Encontro encerrado';
    const p=document.createElement('small');p.textContent=lastLog||'A batalha terminou.';
    const again=document.createElement('button');again.className='btn primary';again.type='button';again.textContent='Explorar de novo';again.onclick=()=>$('pokemonExploreBotBtn')?.click();
    done.append(h,p,again);box.appendChild(done);return;
  }
  const wild=normalizeMon(e.mon||{}),mine=normalizeMon(e.player||{});
  const encounterSoundId=String(e.id||`${wild.uid||wild.id}:${e.createdAt||''}`);
  if(encounterSoundId&&state.pokemonAudio.encounterId!==encounterSoundId){state.pokemonAudio.encounterId=encounterSoundId;state.pokemonAudio.resultId='';playPokemonSound('encounter')}
  $('wildStatusPill').textContent='Batalha';box.innerHTML='';
  const stage=document.createElement('div');stage.className='wild-battle-stage';stage.innerHTML=`<div class="wild-mon"><img src="${escText(wild.sprite||`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${wild.id}.png`)}" alt=""><strong>${escText(wild.name)}</strong><div class="pokemon-type-row">${typeBadgesHtml(wild.types)}</div><small>Lv.${wild.level} • HP ${Math.max(0,wild.hp)}/${wild.maxHp}</small></div><div class="wild-vs">VS</div><div class="wild-mon mine"><img src="${escText(mine.sprite||`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${mine.id}.png`)}" alt=""><strong>${escText(mine.name||'Sua equipe')}</strong><div class="pokemon-type-row">${typeBadgesHtml(mine.types)}</div><small>${mine.uid?`HP ${Math.max(0,mine.hp)}/${mine.maxHp}`:'Escolha uma equipe saudável'}</small></div>`;
  const acts=document.createElement('div');acts.className='wild-actions';
  if(mine.uid){(mine.moves.length?mine.moves:[{name:'Ataque rápido'},{name:'Investida'}]).slice(0,4).forEach((m,i)=>{const b=document.createElement('button');b.className='btn';b.textContent=`${m.nome||m.name||`Golpe ${i+1}`} • ${typeLabel(m.type||m.tipo||'normal')}`;b.onclick=async()=>{try{await bridgeRequest('pokemon_wild_move',{moveIndex:i},30000);playPokemonSound('hit')}catch(er){toast(er.message)}};acts.appendChild(b)})}
  ['pokebola','greatball','ultraball',...(Number(pokemonItems().premierball||0)>0?['premierball']:[])].forEach(ball=>{const b=document.createElement('button');b.className=['ultraball','premierball'].includes(ball)?'btn primary':'btn';b.textContent=ball==='pokebola'?'Pokébola':ball==='greatball'?'Great Ball':ball==='ultraball'?'Ultra Ball':'Premier Ball';b.onclick=async()=>{try{playPokemonSound('ball');const r=await bridgeRequest('pokemon_capture',{ball},30000);toast(r.captured?'Pokémon capturado!':`Escapou! Chance ${r.chance||'?'}%.`);if(r.captured){playPokemonSound('capture');await requestAccountSync().catch(()=>{})}}catch(er){toast(er.message)}};acts.appendChild(b)});
  const flee=document.createElement('button');flee.className='btn danger-ghost';flee.type='button';flee.textContent='Fugir';flee.onclick=async()=>{try{await bridgeRequest('pokemon_wild_exit',{},20000);toast('Você saiu da batalha.')}catch(er){toast(er.message)}};acts.appendChild(flee);
  box.append(stage,acts);
}



function raidTimeLeft(raid){const ms=Math.max(0,Number(raid?.expiresAt||0)-Date.now());const min=Math.floor(ms/60000),sec=Math.floor((ms%60000)/1000);return `${min}:${String(sec).padStart(2,'0')}`}
function renderSiteRaid(){
  const box=$('siteRaidStage');if(!box)return;const raid=state.siteRaid,cfg=state.siteRaidConfig||{};
  if($('siteRaidAutoToggle'))$('siteRaidAutoToggle').checked=Boolean(cfg.auto);
  if($('raidWhatsappNotify'))$('raidWhatsappNotify').checked=Boolean(state.profile?.raidWhatsappNotify);
  if($('siteRaidAdmin'))$('siteRaidAdmin').hidden=!isSiteAdmin();
  if(!raid||raid.status!=='active'||Number(raid.expiresAt||0)<=Date.now()){$('siteRaidStatus').textContent='Aguardando';box.innerHTML='<div class="empty-state small">Nenhuma raid ativa. O modo automático pode iniciar uma nova raid a cada hora.</div>';return}
  $('siteRaidStatus').textContent=`Tier ${raid.tier||1}`;
  const boss=normalizeMon(raid.boss||{}),max=Math.max(1,Number(raid.maxHp||boss.maxHp||1)),hp=Math.max(0,Number(raid.hp||0)),pct=Math.max(0,Math.min(100,hp/max*100));const mine=raid.participants?.[state.user?.uid]||{};
  box.innerHTML=`<div class="site-raid-boss"><img src="${escText(boss.sprite||`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${boss.id}.png`)}" alt=""><div class="site-raid-copy"><strong>${escText(boss.name)}</strong><div class="pokemon-type-row">${typeBadgesHtml(boss.types)}</div><small>Lv.${boss.level} • termina em ${raidTimeLeft(raid)}</small><div class="hpbar raid-hp"><i style="width:${pct}%"></i></div><b>${formatNumber(hp)} / ${formatNumber(max)} HP</b><small>Seu dano: ${formatNumber(mine.damage||0)} • ${Object.keys(raid.participants||{}).length} participante(s)</small></div></div>`;
  const acts=document.createElement('div');acts.className='site-raid-actions';const team=(state.charlotteSync?.pokemon?.team||[]).map(normalizeMon),active=team.find(x=>x.hp>0&&!x.fainted)||team[0];const moves=active?.moves?.length?active.moves:[{name:'Ataque rápido',power:40,type:'normal'}];
  if(!linkedCharlotte()){const b=document.createElement('button');b.className='btn primary';b.textContent='Vincular Charlotte para atacar';b.onclick=()=>navigate('charlotte');acts.appendChild(b)}else moves.slice(0,4).forEach((m,i)=>{const b=document.createElement('button');b.className='btn'+(i===0?' primary':'');b.innerHTML=`<b>${escText(m.nome||m.name||`Golpe ${i+1}`)}</b><small>${escText(typeLabel(m.type||m.tipo||'normal'))} • ${Number(m.power||m.poder||0)}</small>`;b.onclick=async()=>{try{playGameSfx('select');b.disabled=true;const r=await bridgeRequest('site_raid_attack',{moveIndex:i},30000);if(r?.damage){playPokemonSound('hit');toast(`Ataque: ${r.damage} de dano${r.effectText?' • '+r.effectText:''}`)}}catch(e){toast(e.message)}finally{setTimeout(()=>b.disabled=false,1200)}};acts.appendChild(b)});
  box.appendChild(acts);
}
$('siteRaidStartBtn')?.addEventListener('click',async()=>{try{await bridgeRequest('site_raid_start',{},30000,false);toast('Raid iniciada.')}catch(e){toast(e.message)}});
$('siteRaidAutoToggle')?.addEventListener('change',async e=>{try{await bridgeRequest('site_raid_auto',{enabled:e.target.checked},20000,false);toast(e.target.checked?'Raids automáticas ativadas.':'Raids automáticas desativadas.')}catch(err){e.target.checked=!e.target.checked;toast(err.message)}});
async function saveRaidNotifyPreference(enabled){if(!state.user)return;const payload={...(state.profile||{}),uid:state.user.uid,email:state.user.email||state.profile?.email||'',raidWhatsappNotify:Boolean(enabled),updatedAt:nowIso()};await set(ref(db,`profiles/${state.user.uid}`),payload);state.profile=payload;renderAccount()}
$('raidWhatsappNotify')?.addEventListener('change',e=>saveRaidNotifyPreference(e.target.checked).then(()=>toast('Preferência de raid salva.')).catch(err=>toast(permissionMessage(err))));
$('profileRaidWhatsapp')?.addEventListener('change',e=>{if($('raidWhatsappNotify'))$('raidWhatsappNotify').checked=e.target.checked});
setInterval(()=>{if(state.siteRaid?.status==='active')renderSiteRaid()},1000);

// Perfis públicos
let currentPublicProfile=null;
function applyPublicProfileStyle(style=[]){
  const card=$('publicProfileCard');if(!card)return;Object.values(STORE_CATALOG).forEach(x=>card.classList.remove(x.className));const ids=Array.isArray(style)?style:[];ids.forEach(id=>{const item=STORE_CATALOG[String(id)];if(item)card.classList.add(item.className)});applyPublicProfileMedia(ids);decorateProfile(card,$('publicProfileCover'),card.querySelector('.public-profile-identity'),ids);if($('publicProfileStyle'))$('publicProfileStyle').textContent=ids.filter(id=>STORE_CATALOG[id]).map(id=>STORE_CATALOG[id].name).join(' • ')||'Padrão'
}
async function openPublicProfile(uid,fallback={}){
  if(!uid)return;let p=fallback;try{const sn=await get(ref(db,`directory/${uid}`));if(sn.exists())p=sn.val()}catch{}currentPublicProfile={uid,...p};window.gremoryRenderGameRanking?.($('publicProfileRanking'),{uid,limit:3});$('publicProfileAvatar').src=p.avatar||DEFAULT_AVATAR;{const cover=$('publicProfileCover'),u=safeBannerUrl(p.banner);let bi=cover?.querySelector('.pf-banner-img');if(cover&&u){if(!bi){bi=document.createElement('img');bi.className='pf-banner-img';bi.alt='';cover.prepend(bi)}bi.src=u;cover.classList.add('has-banner')}else if(bi){bi.remove();cover.classList.remove('has-banner')}}$('publicProfileName').textContent=p.nome||'Usuário';if($('publicProfileUsername'))$('publicProfileUsername').textContent=p.username?`@${normalizeUsername(p.username)}`:'@sem_usuario';$('publicProfileBio').textContent=p.bio||'Sem bio ainda.';renderPublicDetails(p);const music=$('publicProfileMusic'),songLink=$('publicProfileSongLink'),playlistLink=$('publicProfilePlaylistLink');const songUrl=safeProfileUrl(p.profileSongUrl),playlistUrl=safeProfileUrl(p.profilePlaylistUrl);if(music){music.hidden=!songUrl&&!playlistUrl;if($('publicProfileSongTitle'))$('publicProfileSongTitle').textContent=p.profileSongTitle||'Música favorita';if(songLink){songLink.hidden=!songUrl;if(songUrl)songLink.href=songUrl}if(playlistLink){playlistLink.hidden=!playlistUrl;if(playlistUrl)playlistLink.href=playlistUrl}}$('publicProfileAnime').textContent=p.favoriteAnime||'—';$('publicProfileSince').textContent=p.createdAt?shortDate(p.createdAt):'—';const isSelf=uid===state.user?.uid,isFriend=!!state.friends?.[uid];if($('publicProfileRelation'))$('publicProfileRelation').textContent=isSelf?'Seu perfil':isFriend?'Amigo':'Visitante';applyPublicProfileStyle(p.style||[]);const btn=$('publicProfileActionBtn');btn.textContent=isSelf?'Seu perfil':isFriend?'Amigo':'Adicionar amigo';btn.disabled=isFriend||isSelf;$('publicProfileDuelBtn').disabled=!isFriend||isSelf;openModal('publicProfileModal');renderPublicBadge(uid)
}
$('publicProfileActionBtn')?.addEventListener('click',()=>{if(currentPublicProfile)sendFriendRequest(currentPublicProfile.uid,currentPublicProfile)});
$('publicProfileDuelBtn')?.addEventListener('click',()=>{if(!currentPublicProfile)return;closeModal('publicProfileModal');navigate('pokemon');$('duelFriendSelect').value=currentPublicProfile.uid;setTimeout(()=>$('sendDuelChallengeBtn')?.scrollIntoView({behavior:'smooth',block:'center'}),80)});
$('publicProfileReportBtn')?.addEventListener('click',()=>{if(!currentPublicProfile)return;closeModal('publicProfileModal');openModal('reportModal')});

function burstConfetti(){
  const root=document.createElement('div');root.className='confetti-root';
  for(let i=0;i<34;i++){const bit=document.createElement('i');bit.className='confetti-piece';bit.style.setProperty('--x',`${Math.random()*100}%`);bit.style.setProperty('--delay',`${Math.random()*.45}s`);bit.style.setProperty('--spin',`${Math.round(Math.random()*720+180)}deg`);bit.style.setProperty('--dur',`${1.2+Math.random()*.9}s`);bit.style.background=`hsl(${Math.floor(Math.random()*360)} 78% 62%)`;root.appendChild(bit)}
  document.body.appendChild(root);setTimeout(()=>root.remove(),2600)
}
function showGameResult({title='Partida encerrada',text='',win=false,neutral=false,icon='★'}={}){
  if($('gameResultTitle'))$('gameResultTitle').textContent=title;if($('gameResultText'))$('gameResultText').textContent=text;if($('gameResultIcon'))$('gameResultIcon').textContent=icon;openModal('gameResultModal');if(win){burstConfetti();playVictoryTone()}else if(neutral){playGameSfx('draw')}else{playDefeatTone()}
}

// Jogos PvP do site: convites, partidas e jogadas ficam no Firebase do próprio site.
// Convites e turnos não consultam contas WhatsApp. O bridge executa jogadas sem vínculo para preservar cartas privadas e evitar falsificação.
function renderGameFriendSelect(selectId){const sel=$(selectId);if(!sel)return;const cur=sel.value;sel.innerHTML='<option value="">Escolha um amigo</option>';Object.values(state.friends||{}).forEach(f=>{const o=document.createElement('option');o.value=f.uid;o.textContent=f.nome||'Usuário';sel.appendChild(o)});if(state.friends[cur])sel.value=cur}
function renderTttFriendSelect(){renderGameFriendSelect('tttFriendSelect')}
function renderGameFriendSelects(){renderTttFriendSelect();renderGameFriendSelect('blackjackFriendSelect');renderGameFriendSelect('hangmanFriendSelect')}
const SITE_GAME_META={
  ttt:{label:'Jogo da Velha',icon:'◯',inviteBox:'tttInvites',games:'ticTacToeGames',index:'ticTacToeIndex',gameId:'jogo-da-velha'},
  blackjack:{label:'21',icon:'21',inviteBox:'blackjackInvites',games:'blackjackGames',index:'blackjackIndex',gameId:'vinte-e-um'},
  hangman:{label:'Forca',icon:'A',inviteBox:'hangmanInvites',games:'hangmanGames',index:'hangmanIndex',gameId:'forca'}
};
function gameRows(obj){return Object.entries(obj||{}).map(([id,v])=>({id,...v})).sort((a,b)=>Number(b.updatedAt||b.createdAt||0)-Number(a.updatedAt||a.createdAt||0))}
function siteGameName(uid){return state.directory?.[uid]?.nome||state.friends?.[uid]?.nome||(uid===state.user?.uid?displayName():'Jogador')}
async function sendSiteGameChallenge(type,targetUid,bet=0,options={}){
  if(!state.user)throw new Error('Entre na sua conta.');if(!SITE_GAME_META[type])throw new Error('Jogo inválido.');if(!targetUid||targetUid===state.user.uid)throw new Error('Escolha um amigo válido.');if(!state.friends?.[targetUid])throw new Error('Esse usuário precisa estar na sua lista de amigos.');bet=Math.max(0,Math.floor(Number(bet||0)));if(bet&&(!Number.isSafeInteger(bet)||bet<10||bet>100000))throw new Error('A aposta deve ficar entre ₹10 e ₹100.000.');if(bet&&!linkedCharlotte())throw new Error('Vincule a Charlotte para apostar.');
  const challengeRef=push(ref(db,`siteGameChallenges/${targetUid}`));await set(challengeRef,{id:challengeRef.key,type,fromUid:state.user.uid,fromName:displayName(),bet,...(type==='blackjack'?{mode:options.mode==='nightmare'?'nightmare':'classic'}:{}),createdAt:Date.now()});toast(`Convite de ${SITE_GAME_META[type].label}${bet?` com aposta de ₹${formatNumber(bet)}`:''} enviado.`);
}
async function rejectSiteGameChallenge(id){if(!state.user||!id)return;await remove(ref(db,`siteGameChallenges/${state.user.uid}/${id}`));playGameSfx('reject');toast('Convite recusado.')}
function challengeRow(ch){
  const row=document.createElement('div');row.className='person-row game-invite-row';
  const copy=document.createElement('div');copy.className='person-copy';copy.innerHTML=`<strong>${escText(ch.fromName||'Amigo')}</strong><small>desafiou você para ${escText(SITE_GAME_META[ch.type]?.label||'uma partida')}${ch.type==='blackjack'&&ch.mode==='nightmare'?' • Modo Pesadelo':''}${Number(ch.bet||0)>0?` • aposta ₹${formatNumber(ch.bet)}`:' • sem aposta'}</small>`;
  const acts=document.createElement('div');acts.className='person-actions';
  const yes=document.createElement('button');yes.type='button';yes.className='btn primary';yes.textContent='Aceitar';yes.onclick=async()=>{try{yes.disabled=true;await acceptSiteGameChallenge(ch)}catch(e){toast(permissionMessage(e,e.message||'Não foi possível aceitar.'))}finally{yes.disabled=false}};
  const no=document.createElement('button');no.type='button';no.className='btn';no.textContent='Recusar';no.onclick=()=>rejectSiteGameChallenge(ch.id).catch(e=>toast(permissionMessage(e)));
  acts.append(yes,no);row.append(copy,acts);return row
}
function renderSiteGameChallenges(){
  // Convites agora ficam centralizados no sininho > Amigos.
  Object.values(SITE_GAME_META).forEach(m=>{const box=$(m.inviteBox);if(box){box.innerHTML='';box.hidden=true}});
  const rows=Object.values(state.siteGameChallenges||{}).sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0));
  const fresh=rows.filter(ch=>ch?.id&&!state.siteGameChallengeSeen.has(ch.id));
  rows.forEach(ch=>{if(ch?.id)state.siteGameChallengeSeen.add(ch.id)});
  renderNotifications();
  if(fresh.length){
    const last=fresh[0],label=SITE_GAME_META[last.type]?.label||'jogo';
    const notice={id:`game_${last.id}`,type:'game_challenge',gameType:last.type,challengeId:last.id,title:`Convite para ${label}`,text:`${last.fromName||'Um amigo'} desafiou você para ${label}.`,link:'#friends',createdAt:Number(last.createdAt||Date.now())};
    toast(`${last.fromName||'Um amigo'} desafiou você para ${label}. Abra o sininho em Amigos.`,5200);playNotificationTone();showBrowserNotification(notice)
  }
}
function cryptoShuffle(items){const a=[...items];const bytes=new Uint32Array(Math.max(1,a.length));crypto.getRandomValues(bytes);for(let i=a.length-1;i>0;i--){const j=bytes[i%bytes.length]%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function randomPlayer(a,b){const x=new Uint8Array(1);crypto.getRandomValues(x);return x[0]%2===0?a:b}
function appendGameLog(game,text){const k=`${Date.now()}_${Math.random().toString(36).slice(2,7)}`;game.log={...(game.log||{}),[k]:{text,at:Date.now()}}}
function tttWinner(board){const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];for(const [a,b,c] of lines)if(board[a]&&board[a]===board[b]&&board[a]===board[c])return board[a];return''}
function buildBlackjackDeck(){const suits=['♠','♥','♦','♣'],ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];return cryptoShuffle(suits.flatMap(s=>ranks.map(r=>({r,s}))))}
function blackjackScore(cards=[]){let total=0,aces=0;for(const c of cards){if(c.r==='A'){total+=11;aces++}else if(['J','Q','K'].includes(c.r))total+=10;else total+=Number(c.r||0)}while(total>21&&aces>0){total-=10;aces--}return total}
const HANGMAN_WORDS=['CHARLOTTE','POKEMON','GREMORY','AVENTURA','AMIZADE','DRAGAO','GALAXIA','MISTERIO','FANTASIA','ESPADA','CASTELO','MAGIA','VIAGEM','TESOURO','HEROINA','GUERREIRO','VITORIA','DESAFIO','ESTRELA','IMPERIO'];
function pickHangmanWord(){const b=new Uint32Array(1);crypto.getRandomValues(b);return HANGMAN_WORDS[b[0]%HANGMAN_WORDS.length]}
function hangmanMask(answer,guessed={}){return [...answer].map(ch=>ch===' '?' ':guessed[ch]?ch:'_').join('')}
async function createSiteGame(type,opponentUid){
  const meta=SITE_GAME_META[type];if(!meta||!state.user)throw new Error('Jogo inválido.');const me=state.user.uid,other=opponentUid;if(!state.friends?.[other])throw new Error('A amizade não está mais ativa.');const gameRef=push(ref(db,meta.games)),gameId=gameRef.key,createdAt=Date.now(),first=randomPlayer(me,other),meName=displayName(),otherName=siteGameName(other);let game;
  if(type==='ttt'){
    const x=randomPlayer(me,other),o=x===me?other:me;game={id:gameId,type,status:'active',createdAt,updatedAt:createdAt,createdBy:me,turnUid:x,board:['','','','','','','','',''],players:{[x]:{uid:x,name:x===me?meName:otherName,symbol:'X'},[o]:{uid:o,name:o===me?meName:otherName,symbol:'O'}},log:{}};appendGameLog(game,'Partida iniciada pelo site.');
  }else if(type==='blackjack'){
    const deck=buildBlackjackDeck(),cardsA=[deck.pop(),deck.pop()],cardsB=[deck.pop(),deck.pop()];game={id:gameId,type,status:'active',createdAt,updatedAt:createdAt,createdBy:me,turnUid:first,deck,players:{[me]:{uid:me,name:meName,cards:cardsA,score:blackjackScore(cardsA),stood:false,busted:false},[other]:{uid:other,name:otherName,cards:cardsB,score:blackjackScore(cardsB),stood:false,busted:false}},log:{}};appendGameLog(game,'As cartas foram distribuídas.');
  }else{
    const answer=pickHangmanWord();game={id:gameId,type,status:'active',createdAt,updatedAt:createdAt,createdBy:me,turnUid:first,answer,mask:hangmanMask(answer,{}),guessed:{},misses:[],maxMisses:6,players:{[me]:{uid:me,name:meName,score:0},[other]:{uid:other,name:otherName,score:0}},log:{}};appendGameLog(game,'A palavra secreta foi escolhida pelo site.');
  }
  const idx={id:gameId,type,status:'active',createdAt,updatedAt:createdAt,createdBy:me,opponentUid:other};
  const updates={};updates[`${meta.games}/${gameId}`]=game;updates[`${meta.index}/${me}/${gameId}`]=idx;updates[`${meta.index}/${other}/${gameId}`]={...idx,opponentUid:me};await update(ref(db),updates);return gameId
}
async function acceptSiteGameChallenge(ch) {
  if (!state.user || !ch?.id || !ch?.fromUid) throw new Error('Convite inválido.');
  const game = SITE_GAME_META[ch.type];
  if (!game) throw new Error('Jogo inválido.');
  const {gameId} = await bridgeRequest('site_game_accept', {challengeId:ch.id}, 35000, false);
  if (ch.type === 'ttt') subscribeTtt(gameId);
  else if (ch.type === 'blackjack') subscribeBlackjack(gameId);
  else if (ch.type === 'hangman') subscribeHangman(gameId);
  await remove(ref(db, `siteGameChallenges/${state.user.uid}/${ch.id}`));
  scheduleGameRealtimeSync(20);
  openLibraryGame(game.gameId);
  playGameSfx('accept');
  const bet = Number(ch.bet || 0);
  toast(`${game.label} iniciada${bet > 0 ? ` • pote ₹${formatNumber(bet * 2)}` : ''}.`);
  return gameId;
}
async function finishIndexes(type,game){if(!game?.id)return;const meta=SITE_GAME_META[type];if(!meta)return;const updates={};const now=Number(game.updatedAt||game.finishedAt||Date.now());for(const uid of Object.keys(game.players||{})){const base=`${meta.index}/${uid}/${game.id}`;updates[`${base}/status`]=game.status||'finished';updates[`${base}/updatedAt`]=now;updates[`${base}/finishedAt`]=Number(game.finishedAt||now);if(game.winnerUid!=null)updates[`${base}/winnerUid`]=game.winnerUid;if(game.finishReason)updates[`${base}/finishReason`]=game.finishReason;if(game.leftUid)updates[`${base}/leftUid`]=game.leftUid}try{await update(ref(db),updates)}catch(e){console.warn('[GAME EXIT] Não foi possível sincronizar os índices:',e?.message||e)}}
function applyFinishedGameLocally(type,game){if(!game?.id)return;if(type==='ttt'&&state.ttt.game?.id===game.id)setTttGame(game);else if(type==='blackjack'&&state.blackjack.game?.id===game.id)setBlackjackGame(game);else if(type==='hangman'&&state.hangman.game?.id===game.id)setHangmanGame(game)}
async function directGameExit(type,game){if(!state.user||!game?.id)return;const meta=SITE_GAME_META[type],uid=state.user.uid;if(!meta)throw new Error('Jogo inválido.');let failReason='';const gameRef=ref(db,`${meta.games}/${game.id}`);const tx=await runTransaction(gameRef,g=>{if(!g){failReason='Partida não encontrada.';return}if(!g.players?.[uid]){failReason='Você não participa desta partida.';return}if(g.status!=='active'){failReason='Partida já encerrada.';return}const other=Object.keys(g.players).find(x=>x!==uid)||null,now=Date.now();g.status='finished';g.winnerUid=other;g.leftUid=uid;g.finishReason='exit';g.finishedAt=now;g.updatedAt=now;g.turnUid=null;appendGameLog(g,`${g.players[uid]?.name||'Jogador'} saiu da partida. ${other?`${g.players[other]?.name||'Adversário'} venceu por desistência.`:'Partida encerrada.'}`);return g});if(!tx.committed){const current=await get(gameRef).catch(()=>null);if(current?.exists()){const value={id:game.id,...current.val()};if(value.status!=='active'){applyFinishedGameLocally(type,value);return value}}throw new Error(failReason||'Não foi possível encerrar a partida.')}const final={id:game.id,...tx.snapshot.val()};await finishIndexes(type,final);applyFinishedGameLocally(type,final);toast('Você saiu. A partida foi encerrada para os dois jogadores.');return final}

$('tttCreateBtn')?.addEventListener('click',async()=>{const targetUid=$('tttFriendSelect')?.value;if(!targetUid)return toast('Escolha um amigo.');playGameSfx('select');try{await sendSiteGameChallenge('ttt',targetUid,Number($('tttBetInput')?.value||0))}catch(e){toast(permissionMessage(e,e.message))}});
function focusNewSiteGame(type,id) {
  if (!id) return;
  const game = SITE_GAME_META[type];
  if (game) openLibraryGame(game.gameId);
  toast(`${game?.label || 'Partida'} iniciada.`, 2600);
}
function handleTttIndex(obj){const rows=gameRows(obj),active=rows.find(x=>x.status==='active');if(active){if(state.ttt.game?.id!==active.id){subscribeTtt(active.id);focusNewSiteGame('ttt',active.id)}return}const finished=rows.find(x=>x.status==='finished');if(finished&&state.ttt.game?.id!==finished.id)subscribeTtt(finished.id);else if(!finished)setTttGame(null)}
function subscribeTtt(id){if(state.ttt.unsub){try{state.ttt.unsub()}catch{}}state.ttt.unsub=onValue(ref(db,`ticTacToeGames/${id}`),sn=>setTttGame(sn.exists()?{id,...sn.val()}:null))}
function setTttGame(g){
  const prev=state.ttt.game;
  if(g?.status==='active'){
    if(!prev||prev.id!==g.id){playGameSfx('start');if(g.turnUid===state.user?.uid)setTimeout(()=>playGameSfx('turn'),180)}
    else if(prev.status==='active'){
      const before=Array.isArray(prev.board)?prev.board:Array.from({length:9},(_,i)=>prev.board?.[i]||'');
      const after=Array.isArray(g.board)?g.board:Array.from({length:9},(_,i)=>g.board?.[i]||'');
      if(after.some((v,i)=>v&&v!==before[i]))playGameSfx('move');
      if(prev.turnUid!==g.turnUid&&g.turnUid===state.user?.uid)setTimeout(()=>playGameSfx('turn'),90);
    }
  }
  state.ttt.game=g;const panel=$('tttGamePanel');
  if(!g||g.status!=='active'){
    if(panel)panel.hidden=true;
    const uid=state.user?.uid,exit=!!g&&g.finishReason==='exit'&&!!g.leftUid,iLeft=exit&&g.leftUid===uid,won=!!g&&g.winnerUid===uid,draw=!!g&&!g.winnerUid&&!exit;
    const leftName=exit?(g.players?.[g.leftUid]?.name||'O adversário'):'';
    if($('tttStatus'))$('tttStatus').textContent=exit?(iLeft?'Você saiu':'Vitória por desistência'):won?'Você venceu':g?(draw?'Empate':'Encerrada'):'Livre';
    if(g?.status==='finished'&&g.id&&state.ttt.seenActiveIds.has(g.id)){
      state.ttt.seenActiveIds.delete(g.id);state.ttt.lastResultId=g.id;if(state.user)localStorage.setItem(`gremory:tttSeen:${state.user.uid}`,g.id);
      if(exit)showGameResult({title:iLeft?'Você saiu da partida':'Vitória por desistência!',text:iLeft?'A partida foi encerrada para os dois jogadores. Seu adversário venceu por desistência.':`${leftName} saiu da partida. Você venceu por desistência.`,win:!iLeft,neutral:false,icon:iLeft?'↩':'✦'});
      else showGameResult({title:draw?'Empate!':won?'Vitória!':'Partida encerrada',text:draw?'Ninguém venceu essa rodada.':won?'Você venceu esta rodada.':'Seu amigo venceu esta rodada.',win:won,neutral:draw,icon:draw?'＝':won?'✦':'✕'});
    }
    return;
  }
  state.ttt.seenActiveIds.add(g.id);if(panel)panel.hidden=false;$('tttStatus').textContent=g.turnUid===state.user?.uid?'Sua vez':'Vez do amigo';renderTtt(g)
}
function renderTtt(g){const me=g.players?.[state.user.uid],other=Object.values(g.players||{}).find(x=>x.uid!==state.user.uid);$('tttTitle').textContent=`${me?.name||'Você'} × ${other?.name||'Amigo'}`;$('tttTurnText').textContent=g.turnUid===state.user.uid?`Sua vez • você é ${me?.symbol||'X'}`:`Vez de ${other?.name||'amigo'}`;const board=$('tttBoard');board.innerHTML='';const cells=Array.isArray(g.board)?g.board:Array.from({length:9},(_,i)=>g.board?.[i]||'');cells.forEach((v,i)=>{const b=document.createElement('button');b.type='button';b.className='ttt-cell';b.textContent=v||'';b.disabled=!!v||g.turnUid!==state.user.uid||g.status!=='active';b.onclick=()=>{playGameSfx('select');siteGameRequest('ttt_move',{gameId:g.id,index:i},20000,false).catch(e=>toast(permissionMessage(e,e.message)))};board.appendChild(b)});const log=$('tttLog');log.innerHTML=Object.values(g.log||{}).slice(-8).reverse().map(x=>`<div>${escText(x.text||'')}</div>`).join('')||'<div>Partida iniciada.</div>'}
async function directTttMove(gameId,index){const uid=state.user?.uid;if(!uid)return;let reason='';const tx=await runTransaction(ref(db,`ticTacToeGames/${gameId}`),g=>{if(!g||g.status!=='active'){reason='Partida encerrada.';return}if(g.turnUid!==uid){reason='Aguarde sua vez.';return}const board=Array.isArray(g.board)?[...g.board]:Array.from({length:9},(_,i)=>g.board?.[i]||'');if(board[index]){reason='Essa casa já foi usada.';return}const me=g.players?.[uid],other=Object.keys(g.players||{}).find(x=>x!==uid);board[index]=me?.symbol||'X';g.board=board;g.updatedAt=Date.now();appendGameLog(g,`${me?.name||'Jogador'} marcou ${me?.symbol||'X'}.`);const win=tttWinner(board);if(win){g.status='finished';g.winnerUid=uid;g.finishedAt=Date.now()}else if(board.every(Boolean)){g.status='finished';g.winnerUid=null;g.finishedAt=Date.now()}else g.turnUid=other;return g});if(!tx.committed){if(reason)throw new Error(reason);return}const final={id:gameId,...tx.snapshot.val()};if(final.status==='finished')await finishIndexes('ttt',final)}
$('tttExitBtn')?.addEventListener('click',async()=>{if(!state.ttt.game)return;playGameSfx('reject');try{await siteGameRequest('ttt_exit',{gameId:state.ttt.game.id},20000,false)}catch(e){toast(permissionMessage(e,e.message))}});


// Premium por Rúpias
$('premiumRupiasBuyBtn')?.addEventListener('click',async()=>{const btn=$('premiumRupiasBuyBtn'),status=$('premiumRupiasStatus');try{btn.disabled=true;if(status)status.textContent='Ativando Premium...';const r=await bridgeRequest('premium_rupias_buy',{groupLink:String($('premiumRupiasGroupLink')?.value||'').trim()},35000,true);if(status)status.textContent=`Premium ativo por ${r.days||7} dias • saldo ₹${formatNumber(r.balance||0)}${r.group?.groupName?` • grupo ${r.group.groupName}`:r.groupError?` • grupo pendente: ${r.groupError}`:''}`;toast('Premium ativado por Rúpias.');await requestAccountSync()}catch(e){if(status)status.textContent=e.message;toast(e.message,6000)}finally{btn.disabled=false}});
$('premiumGroupSetBtn')?.addEventListener('click',async()=>{const btn=$('premiumGroupSetBtn'),status=$('premiumRupiasStatus');try{const groupLink=String($('premiumRupiasGroupLink')?.value||'').trim();if(!groupLink)throw new Error('Cole o link do grupo.');btn.disabled=true;const r=await bridgeRequest('premium_group_set',{groupLink},30000,true);if(status)status.textContent=`Grupo Premium vinculado: ${r.group?.groupName||'grupo'}`;toast('Grupo vinculado ao Premium.')}catch(e){toast(e.message,6000)}finally{btn.disabled=false}});

// Watch Party independente do RPG
$('watchCreateBtn')?.addEventListener('click',()=>openModal('watchCreateModal'));
$('watchRefreshBtn')?.addEventListener('click',loadWatchRooms);$('watchPublicRefreshBtn')?.addEventListener('click',loadPublicWatchRooms);
$('watchJoinForm')?.addEventListener('submit',async ev=>{ev.preventDefault();const code=$('watchJoinCode').value.trim().toUpperCase();if(code)await joinWatchRoom(code)});
$('watchCreateForm')?.addEventListener('submit',createWatchRoom);
$('watchBackBtn')?.addEventListener('click',()=>closeWatchRoom(false));
$('watchExitBtn')?.addEventListener('click',exitWatchRoom);
$('watchCopyBtn')?.addEventListener('click',()=>{const code=state.watchCode||'';if(!code)return;const invite=`${location.origin}${location.pathname}?watch=${encodeURIComponent(code)}#watch`;navigator.clipboard?.writeText(invite).then(()=>toast('Link de convite copiado.')).catch(()=>toast(`Código da sala: ${code}`))});
$('watchMediaForm')?.addEventListener('submit',setWatchMedia);
$('watchPlayBtn')?.addEventListener('click',toggleWatchPlayback);
$('watchSyncBtn')?.addEventListener('click',syncWatchPlayer);
$('watchLocalFileBtn')?.addEventListener('click',()=>{if(!isWatchHost())return toast('Somente o host pode transmitir um arquivo.');$('watchLocalFileInput')?.click()});
$('watchLocalFileInput')?.addEventListener('change',async ev=>{const file=ev.target.files?.[0];ev.target.value='';if(file)await startWatchLocalFile(file)});
async function prewarmWatchMicrophone(){try{const live=state.watchRtc.localStream?.getAudioTracks?.().some(t=>t.readyState==='live');if(live)return true;const existing=state.watchRtc.localStream;const stream=existing?.getAudioTracks?.().some(t=>t.readyState==='live')?existing:await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});state.watchRtc.localStream=stream;return true}catch{return false}}
async function uniqueWatchCode(){for(let i=0;i<8;i++){const c=randomCode();const sn=await withTimeout(get(ref(db,`watchRooms/${c}`)),8000,'DB_TIMEOUT');if(!sn.exists())return c}throw new Error('Não foi possível gerar código.')}
async function createWatchRoom(ev){ev.preventDefault();if(!state.user)return;try{const code=await uniqueWatchCode(),createdAt=nowIso(),name=$('watchNameInput').value.trim()||'Watch Party',privacy=['public','private','invite'].includes($('watchPrivacyInput')?.value)?$('watchPrivacyInput').value:'private';const room={meta:{code,name,privacy,ownerUid:state.user.uid,createdAt},members:{[state.user.uid]:{uid:state.user.uid,name:displayName(),avatar:avatarFor(),role:'Host',joinedAt:createdAt}},media:{url:'',type:'',playing:false,position:0,updatedAt:Date.now()}};await withTimeout(set(ref(db,`watchRooms/${code}`),room),15000,'DB_TIMEOUT');await set(ref(db,`watchUserRooms/${state.user.uid}/${code}`),{code,name,privacy,role:'Host',joinedAt:createdAt});if(privacy==='public')await set(ref(db,`watchPublicRooms/${code}`),{code,name,ownerUid:state.user.uid,createdAt}).catch(e=>{console.warn('[WATCH] Índice público indisponível:',e?.message||e);toast('Sala criada, mas ainda não aparece na listagem pública.')});closeModal('watchCreateModal');$('watchCreateForm').reset();await openWatchRoom(code)}catch(e){toast(profileDataError(e),6000)}}
function showDatabaseRetry(container,error,retry){container.replaceChildren();const message=document.createElement('p');message.className='empty-state small';message.textContent=profileDataError(error);const button=document.createElement('button');button.className='btn';button.type='button';button.textContent='Tentar novamente';button.onclick=retry;container.append(message,button);}
async function loadWatchRooms(){if(!state.user)return;const uid=state.user.uid;loadPublicWatchRooms().catch(()=>{});const box=$('watchRoomsList');box.innerHTML='<div class="loading-line">Carregando...</div>';try{const sn=await withTimeout(get(ref(db,`watchUserRooms/${state.user.uid}`)),10000,'DB_TIMEOUT');if(state.user?.uid!==uid)return;box.innerHTML='';const rows=sn.exists()?Object.values(sn.val()):[];$('homeWatchRecent').textContent=rows.length?`${rows.length} sala${rows.length===1?'':'s'}`:'Assistir e conversar';if(!rows.length){box.innerHTML='<div class="empty-state small">Nenhuma sala.</div>';return}rows.forEach(r=>{const item=document.createElement('div');item.className='room-item';const c=document.createElement('div');c.innerHTML=`<strong>${escText(r.name||r.code)}</strong><small>${escText(r.code)} • ${escText(r.role||'Participante')}</small>`;const acts=document.createElement('div');acts.className='room-item-actions';const b=document.createElement('button');b.className='btn';b.textContent='Entrar';b.onclick=()=>openWatchRoom(r.code);acts.appendChild(b);if(r.role==='Host'){const del=document.createElement('button');del.className='btn danger-ghost';del.textContent='Apagar';del.onclick=()=>deleteWatchRoom(r.code,r.name);acts.appendChild(del)}item.append(c,acts);box.appendChild(item)})}catch(e){if(state.user?.uid===uid)showDatabaseRetry(box,e,loadWatchRooms)}}
async function loadPublicWatchRooms(){if(!state.user)return;const uid=state.user.uid;const box=$('watchPublicRoomsList');if(!box)return;box.innerHTML='<div class="loading-line">Carregando...</div>';try{const sn=await withTimeout(get(ref(db,'watchPublicRooms')),10000,'DB_TIMEOUT');if(state.user?.uid!==uid)return;box.innerHTML='';const rows=sn.exists()?Object.values(sn.val()):[];if(!rows.length){box.innerHTML='<div class="empty-state small">Nenhuma sala pública.</div>';return}rows.sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0)).slice(0,40).forEach(r=>{const item=document.createElement('div');item.className='room-item';item.innerHTML=`<div><strong>${escText(r.name||'Watch Party')}</strong><small>${escText(r.code||'')}</small></div>`;const b=document.createElement('button');b.className='btn';b.textContent='Entrar';b.onclick=async()=>{await joinWatchRoom(r.code)};item.appendChild(b);box.appendChild(item)})}catch(e){if(state.user?.uid===uid)showDatabaseRetry(box,e,loadPublicWatchRooms)}}
async function joinWatchRoom(code){if(!state.user)return;try{const sn=await withTimeout(get(ref(db,`watchRooms/${code}`)),10000,'DB_TIMEOUT');if(!sn.exists())throw new Error('Sala não encontrada.');const room=sn.val();if(room.meta?.privacy==='invite'&&room.meta?.ownerUid!==state.user.uid){const inv=await withTimeout(get(ref(db,`watchInvites/${code}/${state.user.uid}`)),10000,'DB_TIMEOUT');if(!inv.exists())throw new Error('Essa sala aceita somente pessoas convidadas pelo host.')}const member={uid:state.user.uid,name:displayName(),avatar:avatarFor(),role:room.meta?.ownerUid===state.user.uid?'Host':'Participante',joinedAt:nowIso()};await withTimeout(set(ref(db,`watchRooms/${code}/members/${state.user.uid}`),member),15000,'DB_TIMEOUT');await set(ref(db,`watchUserRooms/${state.user.uid}/${code}`),{code,name:room.meta?.name||code,role:member.role,joinedAt:nowIso()});$('watchJoinCode').value='';await openWatchRoom(code)}catch(e){toast(permissionMessage(e,e.message||'Não foi possível entrar.'))}}
async function openWatchRoom(code){if(state.watchCode&&state.watchCode!==code)await leaveWatchVoice(true);if(state.watchCode!==code){state.watchRtc.autoVoiceCode='';state.watchRtc.mutedPeers.clear();state.watchRtc.peerVolumes.clear()}clearUnsubs(state.watchUnsubs);state.watchCode=code;$('watchLobby').hidden=true;$('watchRoom').hidden=false;if($('watchCreateBtn'))$('watchCreateBtn').hidden=true;state.watchUnsubs.push(onValue(ref(db,`watchRooms/${code}`),sn=>{if(!sn.exists()){toast('Essa sala não existe mais.');closeWatchRoom(false);return}state.watchRoom=sn.val();renderWatchRoom()}));navigate('watch')}
function isWatchHost(){return !!state.user&&state.watchRoom?.meta?.ownerUid===state.user.uid}
function ensureWatchAutoVoice(){
  if(!state.user||!state.watchCode||state.watchRtc.audioJoined||state.watchRtc.autoVoicePending||state.watchRtc.autoVoiceCode===state.watchCode)return;
  state.watchRtc.autoVoiceCode=state.watchCode;state.watchRtc.autoVoicePending=true;
  joinWatchVoice({automatic:true}).catch(()=>false).finally(()=>{state.watchRtc.autoVoicePending=false})
}
function renderWatchRoom(){
  const r=state.watchRoom||{},m=r.meta||{};$('watchRoomName').textContent=m.name||'Watch Party';if($('watchPrivacyPill'))$('watchPrivacyPill').textContent=m.privacy==='public'?'Pública':m.privacy==='invite'?'Só por convite':'Privada';$('watchCode').textContent=state.watchCode||'------';$('watchHostPill').textContent=isWatchHost()?'Host':'Participante';$('watchMemberCount').textContent=String(Object.keys(r.members||{}).length);
  const list=$('watchMemberList');list.innerHTML='';if($('watchInvitePanel'))$('watchInvitePanel').hidden=!isWatchHost();const wsel=$('watchInviteFriendSelect');if(wsel){const cur=wsel.value;wsel.innerHTML='<option value="">Escolha um amigo</option>';Object.values(state.friends||{}).forEach(f=>{const o=document.createElement('option');o.value=f.uid;o.textContent=f.nome||'Usuário';wsel.appendChild(o)});if(state.friends?.[cur])wsel.value=cur}Object.values(r.members||{}).forEach(x=>{const d=document.createElement('div');d.className='member-item watch-member-item';d.dataset.watchMemberUid=String(x.uid||'');const img=document.createElement('img');img.src=x.avatar||DEFAULT_AVATAR;const c=document.createElement('div');const vp=state.watchRtc.presence?.[x.uid]||{};const st=vp.audio?(vp.muted?'Na voz • microfone silenciado':'Na chamada de voz'):vp.screen?'Transmitindo':'Na sala';c.innerHTML=`<strong>${escText(x.name||'Usuário')}</strong><small class="watch-member-status">${escText(st)}</small>`;d.append(img,c);list.appendChild(d)});
  $('watchMediaInput').disabled=!isWatchHost();$('watchMediaForm').querySelector('button').disabled=!isWatchHost();$('watchPlayBtn').disabled=!isWatchHost();if($('watchLocalFileBtn'))$('watchLocalFileBtn').disabled=!isWatchHost();if($('watchMusicSkipBtn'))$('watchMusicSkipBtn').disabled=!isWatchHost();
  renderWatchMedia(r.media||{});renderWatchChat(r.chat||{});renderWatchMusic(r.musicQueue||{},r.musicAccess||{},r.musicPlan||{},r.musicPlayback||{});watchVoiceUi();if(!state.watchRtc.joined)ensureWatchRtcSession().catch(()=>{})
}
function youtubeEmbed(url,viewerLocked=false){
  try{
    const u=new URL(url);let id='';
    if(u.hostname.includes('youtu.be'))id=u.pathname.slice(1).split('/')[0];
    else if(u.hostname.includes('youtube.com')){
      if(u.pathname.startsWith('/shorts/'))id=u.pathname.split('/shorts/')[1]?.split('/')[0]||'';
      else if(u.pathname.startsWith('/embed/'))id=u.pathname.split('/embed/')[1]?.split('/')[0]||'';
      else id=u.searchParams.get('v')||'';
    }
    if(!id)return'';
    const origin=encodeURIComponent(location.origin);
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?enablejsapi=1&playsinline=1&origin=${origin}&rel=0${viewerLocked?'&controls=0&disablekb=1':''}`;
  }catch{return''}
}
function googleDriveFileId(url){
  try{
    const u=new URL(url);if(!/(^|\.)drive\.google\.com$/i.test(u.hostname))return'';
    const byPath=u.pathname.match(/\/file\/d\/([^/]+)/i)?.[1];
    const id=byPath||u.searchParams.get('id')||'';return /^[a-zA-Z0-9_-]{10,200}$/.test(id)?id:'';
  }catch{return''}
}
function googleDriveEmbed(url){const id=googleDriveFileId(url);if(!id)return '';const key=new URL(url).searchParams.get('resourcekey');return `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview${key?'?resourcekey='+encodeURIComponent(key):''}`}
function googleDriveDirect(url){
  const id=googleDriveFileId(url);if(!id)return '';
  try{const key=new URL(url).searchParams.get('resourcekey')||'';return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t${key?'&resourcekey='+encodeURIComponent(key):''}`}catch{return''}
}
function watchMediaPosition(media={}){return Number(media.position||0)+(media.playing?Math.max(0,(Date.now()-Number(media.updatedAt||Date.now()))/1000):0)}
function youtubeCommand(iframe,func,args=[]){try{iframe?.contentWindow?.postMessage(JSON.stringify({event:'command',func,args}),'*')}catch{}}
function startYoutubeListening(iframe){
  if(!iframe?.contentWindow)return;
  try{iframe.contentWindow.postMessage(JSON.stringify({event:'listening',id:'gremory-watch'}),'*')}catch{}
  youtubeCommand(iframe,'addEventListener',['onStateChange']);
  youtubeCommand(iframe,'addEventListener',['onReady']);
}
function applyYoutubeWatchState(iframe,media={}){
  const target=watchMediaPosition(media);state.watchApplying=true;
  youtubeCommand(iframe,'seekTo',[target,true]);youtubeCommand(iframe,media.playing?'playVideo':'pauseVideo',[]);
  setTimeout(()=>{state.watchApplying=false},700)
}
async function publishYoutubeStateFromEvent(playing){
  if(!isWatchHost()||state.watchApplying||!state.watchCode)return;
  const now=Date.now();if(now-state.watchYoutube.lastPublishAt<220)return;state.watchYoutube.lastPublishAt=now;
  const media=state.watchRoom?.media||{};
  let position=Number(state.watchYoutube.lastTime||0);if(!Number.isFinite(position)||position<0)position=watchMediaPosition(media);
  await update(ref(db,`watchRooms/${state.watchCode}/media`),{playing:!!playing,position,updatedAt:Date.now()}).catch(()=>{});
}
window.addEventListener('message',ev=>{
  if(!/^https:\/\/(?:www\.)?(?:youtube\.com|youtube-nocookie\.com)$/i.test(String(ev.origin||'')))return;
  let data=ev.data;try{if(typeof data==='string')data=JSON.parse(data)}catch{return}if(!data||typeof data!=='object')return;

  const musicFrame=watchMusicEngine();
  if(musicFrame&&ev.source===musicFrame.contentWindow){
    if(data.event==='onReady'){state.watchMusic.engineReady=true;syncWatchMusicClock(true)}
    if(data.event==='infoDelivery'&&data.info&&Number.isFinite(Number(data.info.currentTime)))state.watchMusic.currentTime=Number(data.info.currentTime);
    if(data.event==='onStateChange'){
      const code=Number(data.info);
      if(code===0){
        const current=currentWatchMusic();
        if(current){state.watchMusic.endedId=current.id;musicYoutubeCommand('stopVideo',[]);autoAdvanceWatchMusic(current.id)}
      }else if(code===1){state.watchMusic.endedId='';applyLocalMusicVolume()}
    }
    return;
  }

  const iframe=$('watchMediaStage')?.querySelector('iframe[data-watch-youtube="1"]');if(!iframe||ev.source!==iframe.contentWindow)return;
  if(data.event==='infoDelivery'&&data.info&&typeof data.info==='object'){
    if(Number.isFinite(Number(data.info.currentTime)))state.watchYoutube.lastTime=Number(data.info.currentTime);
    if(Number.isFinite(Number(data.info.playerState)))state.watchYoutube.lastState=Number(data.info.playerState);
  }
  if(data.event==='onStateChange'){
    const code=Number(data.info);state.watchYoutube.lastState=code;
    if(code===1)publishYoutubeStateFromEvent(true);
    else if(code===0||code===2)publishYoutubeStateFromEvent(false);
  }
});
function renderCatalogPlayer(stage, url, name, canSync = false) {
  const vidsrc = name === 'VidSrc';
  const existing = stage.querySelector('iframe[data-watch-catalog]');
  if (stage.dataset.url === url && existing) return existing;
  const frame = document.createElement('iframe');
  frame.className = 'watch-iframe';
  frame.dataset.watchCatalog = '1';
  if (vidsrc) frame.dataset.watchVidsrc = '1';
  else frame.dataset.watchRedeflix = '1';
  frame.title = 'Player ' + name;
  // VidSrc rejects sandboxed frames and documents a standard cross-origin embed.
  if (!vidsrc) frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
  frame.allowFullscreen = true;
  frame.src = url;

  const help = document.createElement('div');
  help.className = 'drive-help';
  const note = document.createElement('p');
  note.textContent = canSync
    ? 'Dê Play no player do VidSrc para ativar a sincronização da sala.'
    : 'A sala compartilha o título. Cada pessoa usa os controles do player.';
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className = 'btn';
  link.textContent = 'Abrir no ' + name;
  help.append(note, link);
  stage.replaceChildren(frame, help);
  stage.dataset.url = url;
  return frame;
}

const vidSrcFrames = new WeakMap();

function vidSrcCommand(frame, action) {
  frame.contentWindow?.postMessage({player: true, action}, VIDSRC_ORIGIN);
}

function updateVidSrcControls(frame, ready, host, playing) {
  if (frame !== $('watchMediaStage')?.querySelector('iframe[data-watch-vidsrc]')) return;
  const play = $('watchPlayBtn'), sync = $('watchSyncBtn');
  if (play) {
    play.disabled = !host || !ready;
    play.textContent = ready ? (playing ? 'Pausar' : 'Reproduzir') : 'Inicie no VidSrc';
  }
  if (sync) sync.disabled = !ready;
}

function applyVidSrcRoomState(frame, media, force = false) {
  const player = vidSrcFrames.get(frame);
  if (!player) return;
  const position = Math.max(0, Math.min(86400, Math.round(watchMediaPosition(media))));
  if (force || Math.abs(position - player.position) > 3) vidSrcCommand(frame, 'seek' + position);
  if (force || Boolean(media.playing) !== player.playing) vidSrcCommand(frame, media.playing ? 'play' : 'pause');
}

window.addEventListener('message', event => {
  if (event.origin !== VIDSRC_ORIGIN) return;
  const stage = $('watchMediaStage');
  const frame = stage?.querySelector('iframe[data-watch-vidsrc]');
  const media = state.watchRoom?.media || {};
  const player = parseVidSrcPlayer(media.url);
  if (!player?.fixedItem || stage?.dataset.url !== player.href) return;
  const observed = readVidSrcEvent(event, frame, player);
  if (!observed) return;

  const previous = vidSrcFrames.get(frame);
  const playing = observed.status === 'seeked' ? (previous?.playing ?? !!media.playing) : observed.status === 'playing';
  const current = {playing, position: observed.position, lastPublish: previous?.lastPublish || 0};
  vidSrcFrames.set(frame, current);
  const host = isWatchHost();
  updateVidSrcControls(frame, true, host, playing);

  if (!host) {
    applyVidSrcRoomState(frame, media);
    return;
  }
  if (!state.watchCode) return;
  const now = Date.now();
  const playbackChanged = playing !== (previous?.playing ?? !!media.playing);
  const positionChanged = Math.abs(watchMediaPosition(media) - current.position) > 3;
  const meaningfulChange = playbackChanged || observed.status === 'seeked' || observed.status === 'completed' || positionChanged;
  if (!meaningfulChange || (!playbackChanged && now - current.lastPublish < 650)) return;
  current.lastPublish = now;
  update(ref(db, 'watchRooms/' + state.watchCode + '/media'), {
    playing, position: current.position, updatedAt: now
  }).catch(() => {});
});

function renderWatchMedia(media){
  const stage=$('watchMediaStage'),url=String(media.url||'');if(!stage)return;
  const playBtn=$('watchPlayBtn'),syncBtn=$('watchSyncBtn'),host=isWatchHost();
  if(playBtn)playBtn.textContent=media.playing?'Pausar':'Reproduzir';
  if(media.type==='local'){
    const local=host?state.watchRtc.localFileVideo:null;
    if(playBtn){playBtn.disabled=!local;playBtn.textContent=local&&!local.paused?'Pausar':'Reproduzir'}
    if(syncBtn)syncBtn.disabled=true;
    if(local){stage.hidden=false;return}
    if(!state.watchRtc.activeScreenUid&&!state.watchRtc.screenStream){stage.innerHTML=`<div class="empty-state">${host?'Escolha novamente o filme do dispositivo para iniciar a transmissão.':'O host está preparando um filme do dispositivo. Aguarde a transmissão ao vivo.'}</div>`}
    return
  }
  if(!url){delete stage.dataset.url;if(!state.watchRtc.activeScreenUid&&!state.watchRtc.screenStream)stage.innerHTML='<div class="empty-state">Cole um link do YouTube, Google Drive ou vídeo direto; ou transmita um filme do dispositivo.</div>';if(playBtn)playBtn.disabled=true;if(syncBtn)syncBtn.disabled=true;return}
  const vidSrc = parseVidSrcPlayer(url);
  if (vidSrc) {
    const frame = renderCatalogPlayer(stage, vidSrc.href, 'VidSrc', vidSrc.fixedItem);
    if (vidSrc.fixedItem) {
      const playback = vidSrcFrames.get(frame);
      updateVidSrcControls(frame, Boolean(playback), host, playback?.playing);
      if (!host) applyVidSrcRoomState(frame, media);
    } else {
      if (playBtn) {
        playBtn.disabled = true;
        playBtn.textContent = 'Selecione um episódio';
      }
      if (syncBtn) syncBtn.disabled = true;
    }
    return;
  }
  const redeflix = redeflixPlayerUrl(url);
  if (redeflix) {
    if (playBtn) {
      playBtn.disabled = true;
      playBtn.textContent = 'Controles no RedeFlix';
    }
    if (syncBtn) syncBtn.disabled = true;
    renderCatalogPlayer(stage, redeflix, 'RedeFlix');
    return;
  }
  const yt=youtubeEmbed(url,!host),drive=googleDriveEmbed(url),driveDirect=googleDriveDirect(url);
  if(yt){
    if(playBtn)playBtn.disabled=!host;if(syncBtn)syncBtn.disabled=false;
    let f=stage.querySelector('iframe[data-watch-youtube="1"]');
    if(!f||stage.dataset.url!==url){stage.innerHTML='';f=document.createElement('iframe');f.className='watch-iframe'+(host?'':' watch-viewer-locked');f.dataset.watchYoutube='1';f.src=yt;f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;stage.appendChild(f);stage.dataset.url=url;f.addEventListener('load',()=>setTimeout(()=>{startYoutubeListening(f);applyYoutubeWatchState(f,state.watchRoom?.media||media)},300))}
    else setTimeout(()=>{startYoutubeListening(f);applyYoutubeWatchState(f,media)},35);
    return
  }
  if(drive){
    if(playBtn)playBtn.disabled=!host;if(syncBtn)syncBtn.disabled=false;
    const fallbackDrive=()=>{
      if(stage.dataset.driveFallback==='1'&&stage.dataset.url===url)return;
      stage.dataset.driveFallback='1';stage.innerHTML='';
      const f=document.createElement('iframe');f.className='watch-iframe drive-iframe';f.dataset.watchDrive='1';f.src=drive;f.allow='autoplay; fullscreen';f.allowFullscreen=true;f.title='Vídeo do Google Drive';stage.appendChild(f);
      const help=document.createElement('div');help.className='drive-help';const note=document.createElement('p');note.textContent='O Google não liberou este arquivo como vídeo direto. Se o iframe pedir login mesmo com o link público, use “Filme do dispositivo” ou compartilhe a aba/tela com áudio.';const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.className='btn';link.textContent='Abrir no Drive';const retry=document.createElement('button');retry.className='btn';retry.type='button';retry.textContent='Tentar vídeo direto';retry.onclick=()=>{delete stage.dataset.driveFallback;delete stage.dataset.url;renderWatchMedia(state.watchRoom?.media||media)};help.append(note,link,retry);stage.appendChild(help);stage.dataset.url=url;
      if(playBtn){playBtn.disabled=true;playBtn.textContent='Controles no Drive'}if(syncBtn)syncBtn.disabled=true
    };
    let v=stage.querySelector('video[data-watch-drive-direct="1"]');
    if(!v||stage.dataset.url!==url||stage.dataset.driveFallback==='1'){
      delete stage.dataset.driveFallback;stage.innerHTML='';v=document.createElement('video');v.className='watch-video';v.dataset.watchDriveDirect='1';v.src=driveDirect;v.controls=host;v.playsInline=true;v.preload='metadata';
      v.addEventListener('error',fallbackDrive,{once:true});
      v.addEventListener('play',()=>{if(host&&!state.watchApplying)publishWatchPlayer(true)});v.addEventListener('pause',()=>{if(host&&!state.watchApplying)publishWatchPlayer(false)});v.addEventListener('seeked',()=>{if(host&&!state.watchApplying)publishWatchPlayer(!v.paused)});
      stage.appendChild(v);stage.dataset.url=url
    }
    v.controls=host;v.classList.toggle('watch-viewer-locked',!host);const target=watchMediaPosition(media);
    if(Number.isFinite(v.duration)&&Math.abs((v.currentTime||0)-target)>2){state.watchApplying=true;try{v.currentTime=target}catch{}setTimeout(()=>state.watchApplying=false,250)}
    if(media.playing&&v.paused){state.watchApplying=true;v.play().catch(()=>{}).finally(()=>setTimeout(()=>state.watchApplying=false,250))}
    if(!media.playing&&!v.paused){state.watchApplying=true;v.pause();setTimeout(()=>state.watchApplying=false,250)}
    return
  }
  if(playBtn)playBtn.disabled=!host;if(syncBtn)syncBtn.disabled=false;
  let v=stage.querySelector('video');if(!v||stage.dataset.url!==url){stage.innerHTML='';v=document.createElement('video');v.className='watch-video';v.src=url;v.controls=host;v.playsInline=true;v.addEventListener('error',()=>toast('Este link não abriu como vídeo. Use um MP4/WebM acessível, Google Drive público ou filme do dispositivo.',6000));stage.appendChild(v);stage.dataset.url=url;v.addEventListener('play',()=>{if(host&&!state.watchApplying)publishWatchPlayer(true)});v.addEventListener('pause',()=>{if(host&&!state.watchApplying)publishWatchPlayer(false)});v.addEventListener('seeked',()=>{if(host&&!state.watchApplying)publishWatchPlayer(!v.paused)})}
  v.controls=host;v.classList.toggle('watch-viewer-locked',!host);const target=watchMediaPosition(media);
  if(Math.abs((v.currentTime||0)-target)>2){state.watchApplying=true;try{v.currentTime=target}catch{}setTimeout(()=>state.watchApplying=false,250)}
  if(media.playing&&v.paused){state.watchApplying=true;v.play().catch(()=>{}).finally(()=>setTimeout(()=>state.watchApplying=false,250))}
  if(!media.playing&&!v.paused){state.watchApplying=true;v.pause();setTimeout(()=>state.watchApplying=false,250)}
}

async function setWatchMedia(ev){
  ev.preventDefault();if(!isWatchHost())return;const input=$('watchMediaInput').value.trim();if(!/^https?:\/\//i.test(input))return toast('Use um link http/https.');
  const vidSrc = parseVidSrcPlayer(input);
  const url = vidSrc?.href || input;
  if(state.watchRtc.screenSource==='file'&&state.watchRtc.screenStream)await stopWatchPublishedStream({clearLocalMedia:false,silent:true});
  let type = 'video';
  if (vidSrc) type = 'vidsrc';
  else if (redeflixPlayerUrl(url)) type = 'redeflix';
  else if (youtubeEmbed(url)) type = 'youtube';
  else if (googleDriveEmbed(url)) type = 'drive';
  await set(ref(db,`watchRooms/${state.watchCode}/media`),{url,type,playing:false,position:0,updatedAt:Date.now()}).catch(e=>toast(permissionMessage(e)));
  if(type==='drive')toast('Drive carregado. O Gremory vai tentar o arquivo público direto e sincronizado; se o Google bloquear, cai no player do Drive.');
}
async function publishWatchPlayer(playing){
  if(!isWatchHost())return;const shell=$('watchMediaStage'),v=shell?.querySelector('video'),media=state.watchRoom?.media||{};
  const position=v?Number(v.currentTime||0):(media.type==='youtube'?Number(state.watchYoutube.lastTime||watchMediaPosition(media)):watchMediaPosition(media));
  await update(ref(db,`watchRooms/${state.watchCode}/media`),{playing:!!playing,position,updatedAt:Date.now()}).catch(()=>{})
}
async function toggleWatchPlayback(){
  if(!isWatchHost())return;const shell=$('watchMediaStage'),media=state.watchRoom?.media||{};
  const vidSrc = shell?.querySelector('iframe[data-watch-vidsrc]');
  const vidSrcPlayback = vidSrc && vidSrcFrames.get(vidSrc);
  if (vidSrcPlayback) {
    vidSrcCommand(vidSrc, vidSrcPlayback.playing ? 'pause' : 'play');
    return;
  }
  const local=state.watchRtc.localFileVideo;if(media.type==='local'&&local){if(local.paused)await local.play().catch(()=>{});else local.pause();return}
  const v=shell?.querySelector('video');if(v){if(v.paused)v.play().catch(()=>{});else v.pause();return}
  const iframe=shell?.querySelector('iframe[data-watch-youtube="1"]');
  if(iframe){const next=!media.playing;const position=Number(state.watchYoutube.lastTime||watchMediaPosition(media));state.watchApplying=true;youtubeCommand(iframe,next?'playVideo':'pauseVideo',[]);setTimeout(()=>state.watchApplying=false,500);await update(ref(db,`watchRooms/${state.watchCode}/media`),{playing:next,position,updatedAt:Date.now()}).catch(()=>{});return}
  if(media.type==='drive'&&shell?.querySelector('iframe[data-watch-drive="1"]'))return toast('O Google bloqueou o vídeo direto. Neste modo o Play/Pause fica no player do Drive.');
  toast('Carregue um vídeo primeiro.')
}
function syncWatchPlayer(){
  const media=state.watchRoom?.media||{};if(media.type==='local')return toast('O filme do dispositivo já é transmitido ao vivo para todos.');
  const vidSrc = $('watchMediaStage')?.querySelector('iframe[data-watch-vidsrc]');
  if (vidSrc && vidSrcFrames.has(vidSrc)) {
    applyVidSrcRoomState(vidSrc, media, true);
    return toast('Comandos de sincronização enviados ao VidSrc.');
  }
  const shell=$('watchMediaStage'),iframe=shell?.querySelector('iframe[data-watch-youtube="1"]');if(iframe)applyYoutubeWatchState(iframe,media);else if(media.type==='drive'&&shell?.querySelector('iframe[data-watch-drive="1"]'))return toast('O Google bloqueou a sincronização direta deste arquivo.');else renderWatchMedia(media);toast('Player sincronizado.')
}
function watchMusicRows(queueObj={}){
  const rows=Object.entries(queueObj||{}).map(([id,v])=>({id,...(v||{})})).sort((a,b)=>Number(a.createdAt||0)-Number(b.createdAt||0));
  const out=[],lastByTrack=new Map();
  for(const row of rows){
    const key=`${String(row.videoId||row.url||row.title||'')}|${String(row.requestedBy||'')}`;
    const created=Number(row.createdAt||0),last=lastByTrack.get(key);
    if(last&&Math.abs(created-last)<=15000)continue;
    lastByTrack.set(key,created);out.push(row)
  }
  return out
}
function watchMusicRoomPlan(accessObj=state.watchRoom?.musicAccess||{},planObj=state.watchRoom?.musicPlan||{}){
  if(planObj?.active)return{...planObj,active:true};
  const legacy=Object.entries(accessObj||{}).find(([,v])=>v?.active);
  if(!legacy)return null;
  const [activatedBy,row]=legacy;
  return{active:true,activatedBy,premium:!!row.premiumAtActivation,used:Number(row.used||0),activatedAt:Number(row.activatedAt||0),activationCost:Number(row.activationCost||50),legacy:true}
}
function currentWatchMusic(queueObj=state.watchRoom?.musicQueue||{},playback=state.watchRoom?.musicPlayback||{}){
  const rows=watchMusicRows(queueObj);
  if(playback?.currentId){
    const exact=rows.find(x=>String(x.id)===String(playback.currentId));
    if(exact)return{...exact,startedAt:Number(playback.startedAt||exact.startedAt||Date.now())}
  }
  return rows[0]||null
}
function watchMusicPendingRows(queueObj=state.watchRoom?.musicQueue||{},playback=state.watchRoom?.musicPlayback||{}){
  const current=currentWatchMusic(queueObj,playback);
  return watchMusicRows(queueObj).filter(x=>!current||String(x.id)!==String(current.id))
}
function watchMusicCanHear(){return !!state.watchCode&&(!!state.watchRtc.audioJoined||watchListening)}
function watchMusicElapsed(item,playback=state.watchRoom?.musicPlayback||{}){
  const started=Number(playback?.currentId===item?.id?playback.startedAt:(item?.startedAt||Date.now()));
  return Math.max(0,(Date.now()-started)/1000)
}
function watchMusicEngine(){return $('watchMusicEngine')}
function musicYoutubeCommand(func,args=[]){
  const iframe=watchMusicEngine();
  try{iframe?.contentWindow?.postMessage(JSON.stringify({event:'command',func,args}),'*')}catch{}
}
function applyLocalMusicVolume(){
  const vol=Math.max(0,Math.min(100,Number(state.watchMusic.volume||0)));
  localStorage.setItem('gremory:watchMusicVolume',String(vol));
  localStorage.setItem('gremory:watchMusicMuted',state.watchMusic.muted?'1':'0');
  musicYoutubeCommand('setVolume',[vol]);musicYoutubeCommand(state.watchMusic.muted?'mute':'unMute',[]);
  const slider=$('watchMusicVolumeRange');if(slider)slider.value=String(vol);
  const label=$('watchMusicVolumeValue');if(label)label.textContent=`${vol}%`;
  const mute=$('watchMusicMuteBtn');if(mute)mute.textContent=state.watchMusic.muted?'Ativar som':'Silenciar'
}
function stopWatchMusicEngine(clear=true){
  musicYoutubeCommand('stopVideo',[]);
  const iframe=watchMusicEngine();
  if(clear&&iframe){iframe.src='about:blank';iframe.dataset.videoId=''}
  state.watchMusic.engineReady=false;
  state.watchMusic.currentTime=0
}
function destroyWatchMusicPlayback(){
  stopWatchMusicEngine(true);state.watchMusic.currentId='';state.watchMusic.endedId='';
  $('watchRemoteMedia')?.querySelector('[data-watch-music-bot="1"]')?.remove()
}
function ensureCharlotteMusicCard(current){
  const grid=$('watchRemoteMedia');if(!grid||!watchMusicCanHear()||!current)return null;
  let card=grid.querySelector('[data-watch-music-bot="1"]');
  if(!card){
    card=document.createElement('div');card.className='watch-call-card watch-music-bot-card';card.dataset.watchMusicBot='1';
    const avatar=document.createElement('img');avatar.src=CHARLOTTE_MUSIC_AVATAR;avatar.alt='Charlotte';
    const copy=document.createElement('div');copy.className='watch-call-copy';
    const name=document.createElement('strong');name.textContent='Charlotte';
    const status=document.createElement('small');status.id='watchMusicBotStatus';copy.append(name,status);
    const controls=document.createElement('div');controls.className='watch-music-local-controls';
    const mute=document.createElement('button');mute.type='button';mute.className='mini-btn';mute.id='watchMusicMuteBtn';mute.onclick=()=>{state.watchMusic.muted=!state.watchMusic.muted;applyLocalMusicVolume()};
    const range=document.createElement('input');range.type='range';range.min='0';range.max='100';range.step='1';range.id='watchMusicVolumeRange';range.value=String(state.watchMusic.volume);range.setAttribute('aria-label','Volume da Charlotte');
    range.oninput=()=>{state.watchMusic.volume=Number(range.value||0);state.watchMusic.muted=false;applyLocalMusicVolume()};
    const value=document.createElement('span');value.id='watchMusicVolumeValue';
    controls.append(mute,range,value);card.append(avatar,copy,controls);grid.prepend(card)
  }
  const status=card.querySelector('#watchMusicBotStatus');if(status)status.textContent=current.title||'Tocando música';
  applyLocalMusicVolume();return card
}
function syncWatchMusicClock(force=false){
  const current=currentWatchMusic(),playback=state.watchRoom?.musicPlayback||{};
  if(!current||!watchMusicCanHear()||!state.watchMusic.engineReady||state.watchMusic.endedId===current.id)return;
  const now=Date.now();if(!force&&now-state.watchMusic.lastClockSync<3500)return;
  state.watchMusic.lastClockSync=now;
  const expected=watchMusicElapsed(current,playback),actual=Number(state.watchMusic.currentTime||0);
  if(force||!Number.isFinite(actual)||Math.abs(expected-actual)>2.5)musicYoutubeCommand('seekTo',[expected,true]);
  musicYoutubeCommand('playVideo',[]);applyLocalMusicVolume()
}
setInterval(()=>{if(state.watchCode&&watchMusicCanHear())syncWatchMusicClock(false)},4000);

function loadWatchMusicPlayback(current,playback={}){
  if(!current||!watchMusicCanHear()){destroyWatchMusicPlayback();return}
  ensureCharlotteMusicCard(current);
  const iframe=watchMusicEngine();if(!iframe||!current.videoId)return;
  const videoId=String(current.videoId),changed=state.watchMusic.currentId!==current.id||iframe.dataset.videoId!==videoId;
  if(!changed){
    // Nunca reinicia a faixa que já terminou enquanto o servidor troca para a próxima.
    if(state.watchMusic.endedId!==current.id)syncWatchMusicClock(false);
    return
  }
  stopWatchMusicEngine(true);
  state.watchMusic.currentId=current.id;state.watchMusic.endedId='';state.watchMusic.lastAdvanceId='';state.watchMusic.engineReady=false;state.watchMusic.currentTime=0;
  const elapsed=watchMusicElapsed(current,playback),origin=encodeURIComponent(location.origin);
  iframe.dataset.videoId=videoId;
  iframe.src=`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?enablejsapi=1&autoplay=1&playsinline=1&controls=0&disablekb=1&rel=0&loop=0&origin=${origin}&start=${Math.floor(elapsed)}`;
  iframe.onload=()=>setTimeout(()=>{
    try{iframe.contentWindow?.postMessage(JSON.stringify({event:'listening',id:'gremory-music'}),'*')}catch{}
    musicYoutubeCommand('addEventListener',['onStateChange']);musicYoutubeCommand('addEventListener',['onReady']);
    musicYoutubeCommand('addEventListener',['onError']);musicYoutubeCommand('seekTo',[elapsed,true]);musicYoutubeCommand('playVideo',[]);applyLocalMusicVolume()
  },260)
}
async function autoAdvanceWatchMusic(currentId){
  if(!currentId||state.watchMusic.lastAdvanceId===currentId||!watchMusicCanHear())return;
  state.watchMusic.lastAdvanceId=currentId;
  try{await bridgeRequest('watch_music_advance',{roomCode:state.watchCode,currentId},20000)}
  catch(e){state.watchMusic.lastAdvanceId='';console.warn('[WATCH MUSIC ADVANCE]',e)}
}
function renderWatchMusic(queueObj={},accessObj={},planObj={},playback={}){
  const rows=watchMusicRows(queueObj),current=currentWatchMusic(queueObj,playback),pending=watchMusicPendingRows(queueObj,playback);
  const now=$('watchMusicNow'),box=$('watchMusicQueue'),form=$('watchMusicForm'),activate=$('watchMusicActivateBtn'),accessBox=$('watchMusicAccessBox');
  if(!now||!box||!form)return;now.innerHTML='';box.innerHTML='';
  const audioJoined=watchMusicCanHear(),plan=watchMusicRoomPlan(accessObj,planObj),myPremium=Boolean(state.charlotteSync?.account?.premium);
  const title=$('watchMusicAccessTitle'),txt=$('watchMusicAccessText');

  if(plan?.active){
    if(accessBox)accessBox.hidden=true;
  }else{
    if(accessBox)accessBox.hidden=false;
    if(title)title.textContent=audioJoined?'Ativar Charlotte Music por ₹50':'Ative a playlist da sala por ₹50';
    if(txt)txt.textContent=myPremium?'Premium: ao ativar, a playlist da sala fica ilimitada.':'Free: a sala ganha 10 músicas inclusas e depois cada nova custa ₹5.';
  }
  if(activate){activate.hidden=!!plan?.active;activate.disabled=false;activate.textContent=audioJoined?'Ativar sala por ₹50':'Ativar sala por ₹50'}

  const input=$('watchMusicInput'),submit=form.querySelector('button[type="submit"]');
  if(input)input.disabled=!audioJoined||!plan?.active||state.watchMusic.adding;
  if(submit){submit.disabled=!audioJoined||!plan?.active||state.watchMusic.adding;submit.textContent=state.watchMusic.adding?'Adicionando...':'Adicionar à fila'}

  if(!current){
    now.innerHTML='<div class="empty-state small">A playlist está vazia.</div>';destroyWatchMusicPlayback()
  }else{
    const card=document.createElement('div');card.className='watch-music-current compact';
    const art=document.createElement('div');art.className='watch-music-note';art.textContent='♪';
    const copy=document.createElement('div');const st=document.createElement('strong');st.textContent=current.title||'Música';
    const sm=document.createElement('small');sm.textContent=`Tocando agora • pedido por ${current.requestedName||'participante'}`;
    copy.append(st,sm);card.append(art,copy);now.appendChild(card);
    if(audioJoined)loadWatchMusicPlayback(current,playback);else destroyWatchMusicPlayback()
  }

  pending.slice(0,20).forEach((x,i)=>{
    const row=document.createElement('div');row.className='watch-music-row';
    const badge=document.createElement('span');badge.textContent=String(i+1);
    const c=document.createElement('div');const st=document.createElement('strong');st.textContent=x.title||'Música';
    const sm=document.createElement('small');sm.textContent=`Na fila • ${x.requestedName||'Participante'}`;
    c.append(st,sm);row.append(badge,c);box.appendChild(row)
  })
}
$('watchMusicActivateBtn')?.addEventListener('click',async()=>{
  if(state.watchMusic.activating)return;
  const button=$('watchMusicActivateBtn'),roomCode=state.watchCode;
  try{
    state.watchMusic.activating=true;if(button)button.disabled=true;
    if(!await ensureWatchRtcSession())throw new Error('Não foi possível confirmar sua presença na sala.');
    watchListening=true;refreshWatchDeviceUi();
    if(state.watchRoom?.musicPlan?.active)return toast('Charlotte Music já está ativa para todos da sala.');
    const r=await bridgeRequest('watch_music_activate',{roomCode},30000,true);
    toast(r.alreadyActive?'A Charlotte Music já está ativa nesta sala.':`Charlotte Music ativada por ₹${r.cost||50}.`)
  }catch(e){toast(e.message,7500)}
  finally{state.watchMusic.activating=false;if(button)button.disabled=false}
});
$('watchMusicForm')?.addEventListener('submit',async ev=>{
  ev.preventDefault();if(state.watchMusic.adding)return;if(!watchMusicCanHear())return toast('Toque em Ouvir música primeiro.');
  const query=$('watchMusicInput').value.trim();if(!query)return;
  state.watchMusic.adding=true;renderWatchMusic(state.watchRoom?.musicQueue||{},state.watchRoom?.musicAccess||{},state.watchRoom?.musicPlan||{},state.watchRoom?.musicPlayback||{});
  try{
    // A pesquisa externa pode demorar. Se a resposta expirar, verificar a fila
    // em vez de criar outro pedido automaticamente (pode custar rúpias).
    const r=await bridgeRequest('watch_music_add',{roomCode:state.watchCode,query},16000);
    $('watchMusicInput').value='';
    toast(r.started?'Música iniciada.':r.cost>0?`Adicionada à fila por ₹${r.cost}.`:'Adicionada à fila.')
  }catch(e){toast(e.message)}
  finally{state.watchMusic.adding=false;renderWatchMusic(state.watchRoom?.musicQueue||{},state.watchRoom?.musicAccess||{},state.watchRoom?.musicPlan||{},state.watchRoom?.musicPlayback||{})}
});
$('watchMusicSkipBtn')?.addEventListener('click',async()=>{
  if(!isWatchHost())return toast('Somente o host pode pular.');
  try{const r=await bridgeRequest('watch_music_skip',{roomCode:state.watchCode},20000);toast(r.skipped?'Pulou para a próxima música.':'A playlist está vazia.')}catch(e){toast(e.message)}
});

function renderWatchChat(obj={}){const box=$('watchChatList');if(!box)return;const rows=Object.values(obj||{}).sort((a,b)=>Number(a.createdAt||0)-Number(b.createdAt||0)).slice(-100);box.innerHTML='';if(!rows.length){box.innerHTML='<div class="empty-state small">Sem mensagens ainda.</div>';return}rows.forEach(m=>{const d=document.createElement('div');d.className='watch-chat-message'+(m.uid===state.user?.uid?' mine':'')+bubbleClass(state.directory?.[m.uid]?.style);d.innerHTML=`<strong>${escText(m.name||'Usuário')}</strong><span>${escText(m.text||'')}</span><small>${shortDateTime(m.createdAt)}</small>`;box.appendChild(d)});box.scrollTop=box.scrollHeight}
$('watchChatForm')?.addEventListener('submit',async ev=>{ev.preventDefault();if(!state.user||!state.watchCode)return;const input=$('watchChatInput'),text=String(input?.value||'').trim();if(!text)return;try{await push(ref(db,`watchRooms/${state.watchCode}/chat`),{uid:state.user.uid,name:displayName(),text:text.slice(0,500),createdAt:Date.now()});input.value=''}catch(e){toast(permissionMessage(e))}});
$('watchInviteFriendBtn')?.addEventListener('click',async()=>{if(!isWatchHost())return;const targetUid=$('watchInviteFriendSelect')?.value;if(!targetUid)return toast('Escolha um amigo.');try{await set(ref(db,`watchInvites/${state.watchCode}/${targetUid}`),{uid:targetUid,fromUid:state.user.uid,createdAt:Date.now()});await set(ref(db,`siteNotifications/${targetUid}/watch_${state.watchCode}`),{id:`watch_${state.watchCode}`,type:'watch_invite',actorUid:state.user.uid,title:'Convite para Watch Party',text:`${displayName()} convidou você para ${state.watchRoom?.meta?.name||'uma sala'}.`,link:`#watch`,watchCode:state.watchCode,createdAt:Date.now()});toast('Convite enviado.')}catch(e){toast(permissionMessage(e))}});
async function closeWatchRoom(silent=false){watchListening=false;await screenAwake.setActive(false);setWatchMobileTab('people');await leaveWatchVoice(true);destroyWatchMusicPlayback();clearUnsubs(state.watchUnsubs);state.watchCode=null;state.watchRoom=null;$('watchRoom').hidden=true;$('watchLobby').hidden=false;if($('watchCreateBtn'))$('watchCreateBtn').hidden=false;if(!silent)loadWatchRooms()}
async function exitWatchRoom(){if(!state.user||!state.watchCode)return;const code=state.watchCode;if(isWatchHost())return deleteWatchRoom(code,state.watchRoom?.meta?.name);try{await remove(ref(db,`watchRooms/${code}/members/${state.user.uid}`));await remove(ref(db,`watchUserRooms/${state.user.uid}/${code}`));await closeWatchRoom(false)}catch(e){toast(permissionMessage(e))}}
async function deleteWatchRoom(code,name='Sala'){if(!state.user||!code||!confirm(`Apagar "${name||code}" para todos?`))return;try{const sn=await get(ref(db,`watchRooms/${code}`));const room=sn.val()||{};if(room.meta?.ownerUid!==state.user.uid)throw new Error('Só o host pode apagar.');await Promise.all(Object.keys(room.members||{}).map(uid=>remove(ref(db,`watchUserRooms/${uid}/${code}`)).catch(()=>{})));await remove(ref(db,`watchPublicRooms/${code}`)).catch(()=>{});await remove(ref(db,`watchInvites/${code}`)).catch(()=>{});await remove(ref(db,`watchRooms/${code}`));await remove(ref(db,`watchVoice/${code}`)).catch(()=>{});await remove(ref(db,`watchRtc/${code}`)).catch(()=>{});await closeWatchRoom(false);toast('Sala apagada.')}catch(e){toast(permissionMessage(e,e.message))}}

function setWatchMobileTab(tab='people'){
  if(!['people','chat','music'].includes(tab))tab='people';
  const target=tab==='chat'?document.querySelector('.watch-chat-panel'):tab==='music'?document.querySelector('.watch-music-panel'):document.querySelector('.watch-call-panel');
  const room=$('watchRoom');if(room)room.dataset.watchMobileTab=tab;
  $$('button[data-watch-mobile-tab]').forEach(b=>{
    const on=b.dataset.watchMobileTab===tab;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));
  });
  return target;
}
$$('button[data-watch-mobile-tab]').forEach(b=>b.addEventListener('click',()=>{
  const target=setWatchMobileTab(b.dataset.watchMobileTab);
  target?.scrollIntoView({behavior:'smooth',block:'start'});
}));

// Device preferences are local to this browser; never open a microphone to play music.
let watchListening=false;
const wakeMessages={on:'Tela permanecerá ligada enquanto esta página estiver visível.',off:'Tela livre para bloquear.',hidden:'Volte à página para manter a tela ligada.',unsupported:'Este navegador não oferece a opção de manter a tela ligada.',denied:'O aparelho não permitiu manter a tela ligada. Toque em Tentar novamente.',released:'O sistema liberou a tela. Toque em Tentar novamente.'};
const screenAwake=createScreenAwake({navigator,document,onStatus:status=>{const el=$('watchAwakeStatus');if(el)el.textContent=wakeMessages[status]||'';const retry=$('watchAwakeRetry');if(retry)retry.hidden=!['denied','released'].includes(status)}});
function refreshWatchDeviceUi(){
  setAudioMode(navigator,!!state.watchRtc.localStream?.getAudioTracks?.().some(t=>t.readyState==='live'));
  screenAwake.setActive(!!state.watchCode).catch(()=>{});
  const listen=$('watchListenMusicBtn');if(listen){listen.textContent=watchListening?'Parar de ouvir música':'Ouvir música sem microfone';listen.setAttribute('aria-pressed',String(watchListening))}
  const mic=$('watchMicrophoneSelect');if(mic)mic.disabled=!state.watchRtc.audioJoined;
}
async function listWatchMicrophones(){
  const select=$('watchMicrophoneSelect');if(!select||!navigator.mediaDevices?.enumerateDevices)return;
  const selected=state.watchRtc.localStream?.getAudioTracks?.()[0]?.getSettings?.().deviceId||select.value;
  try{const devices=await navigator.mediaDevices.enumerateDevices();select.replaceChildren();for(const [i,d] of devices.filter(d=>d.kind==='audioinput').entries()){const o=document.createElement('option');o.value=d.deviceId;o.textContent=d.label||`Microfone ${i+1}`;select.appendChild(o)}if([...select.options].some(o=>o.value===selected))select.value=selected;}catch{}
}
$('watchKeepAwake')?.addEventListener('change',ev=>{try{localStorage.setItem('gremory:keepAwake',ev.target.checked?'1':'0')}catch{}screenAwake.setEnabled(ev.target.checked).catch(()=>{})});
try{if($('watchKeepAwake'))$('watchKeepAwake').checked=localStorage.getItem('gremory:keepAwake')!=='0'}catch{}
screenAwake.setEnabled($('watchKeepAwake')?.checked!==false).catch(()=>{});
$('watchAwakeRetry')?.addEventListener('click',()=>screenAwake.retry());
$('watchListenMusicBtn')?.addEventListener('click',()=>{watchListening=!watchListening;refreshWatchDeviceUi();watchVoiceUi();if(watchListening){musicYoutubeCommand('playVideo');applyLocalMusicVolume()}});
$('watchMicrophoneSelect')?.addEventListener('change',async ev=>{
  if(!state.watchRtc.audioJoined)return;
  const rtc=state.watchRtc,previous=rtc.localStream,code=state.watchCode,micEnabled=rtc.micEnabled;ev.target.disabled=true;
  try{await replaceMicrophone({mediaDevices:navigator.mediaDevices,previous,peers:[...rtc.peers.values()].map(pc=>watchPcSender(pc,'audio','voice')).filter(Boolean),enabled:micEnabled,constraints:{deviceId:{exact:ev.target.value},echoCancellation:true,noiseSuppression:true,autoGainControl:true},commit:async(stream,track)=>{if(code!==state.watchCode||!rtc.audioJoined)throw new Error('A chamada foi encerrada.');track.enabled=micEnabled;rtc.localStream=stream;track.onended=()=>{if(rtc.localStream===stream)leaveWatchAudio(true).catch(()=>{})}}});toast('Microfone atualizado.')}catch{toast('Não foi possível trocar o microfone; o anterior foi preservado.')}finally{await listWatchMicrophones();refreshWatchDeviceUi()}
});
navigator.mediaDevices?.addEventListener?.('devicechange',()=>{if(state.watchRtc.audioJoined)listWatchMicrophones()});

// WebRTC da Watch Party (separado do RPG)
function watchVoiceUi(){
  refreshWatchDeviceUi();
  const rtc=state.watchRtc,audio=rtc.audioJoined;
  if($('watchJoinVoiceBtn'))$('watchJoinVoiceBtn').hidden=audio;
  if($('watchMicBtn')){$('watchMicBtn').hidden=!audio;$('watchMicBtn').textContent=rtc.micEnabled?'Silenciar':'Ativar microfone'}
  if($('watchShareBtn')){$('watchShareBtn').hidden=!state.watchCode;$('watchShareBtn').textContent=rtc.screenStream?(rtc.screenSource==='file'?'Parar filme local':'Parar compartilhamento'):'Compartilhar tela';$('watchShareBtn').classList.toggle('active',!!rtc.screenStream)}
  if($('watchLeaveVoiceBtn'))$('watchLeaveVoiceBtn').hidden=!audio;
  updateWatchVoiceConnectionLabel();
  if(state.watchRoom)renderWatchMusic(state.watchRoom.musicQueue||{},state.watchRoom.musicAccess||{},state.watchRoom.musicPlan||{},state.watchRoom.musicPlayback||{})
}
function updateWatchVoiceConnectionLabel(){
  const label=$('watchVoiceConnectionLabel');if(!label)return;
  if(!state.watchRtc.audioJoined){label.textContent='Fora da chamada';return}
  const peers=Object.entries(state.watchRtc.presence||{}).filter(([uid,p])=>uid!==state.user?.uid&&p?.audio);
  const connected=peers.filter(([uid])=>{
    const pc=state.watchRtc.peers.get(uid),tracks=state.watchRtc.remoteVoiceStreams.get(uid)?.getAudioTracks?.()||[];
    return pc?.connectionState==='connected'&&tracks.some(t=>t.readyState==='live'&&!t.muted)
  }).length;
  label.textContent=!peers.length?'Na voz · aguardando participantes':connected===peers.length?
    `Na voz · ${connected} conectado${connected===1?'':'s'}`:`Na voz · conectando ${connected}/${peers.length}`;
}
async function resumeWatchIncomingAudio(){
  try{await watchPeerAudioCtx?.resume?.()}catch{}
  let blocked=false;
  for(const audio of $$('#watchRemoteMedia .watch-call-card audio')){
    if(!audio.srcObject||!audio.srcObject.getAudioTracks?.().length)continue;
    try{await audio.play()}catch(e){if(e?.name==='NotAllowedError')blocked=true}
  }
  const btn=$('watchAudioResumeBtn');if(btn)btn.hidden=!blocked;
  if(blocked)setWatchRtcStatus('Toque em Ativar áudio para ouvir a chamada.','warn');
  return !blocked
}
$('watchAudioResumeBtn')?.addEventListener('click',()=>resumeWatchIncomingAudio().catch(()=>{}));
function setWatchRtcStatus(text,tone=''){
  const el=$('watchRtcStatus');if(!el)return;el.textContent=String(text||'');el.dataset.tone=tone||''
}
function watchPeerName(uid){return state.watchRtc.presence?.[uid]?.name||state.watchRoom?.members?.[uid]?.name||'Participante'}
function watchPcSender(pc,kind,role='voice'){
  if(!pc)return null;
  if(kind==='video')return pc.__watchVideoSender||pc.getTransceivers?.().find(t=>t.receiver?.track?.kind==='video')?.sender||null;
  if(kind==='audio'&&role==='screen')return pc.__watchScreenAudioSender||null;
  if(kind==='audio')return pc.__watchVoiceAudioSender||pc.getTransceivers?.().find(t=>t.receiver?.track?.kind==='audio')?.sender||null;
  return null
}
function watchScreenStreamFor(uid){
  return state.watchRtc.remoteScreenStreams.get(String(uid||''))||state.watchRtc.remoteStreams.get(String(uid||''))||null
}
function watchVoiceStreamFor(uid){
  return state.watchRtc.remoteVoiceStreams.get(String(uid||''))||null
}
function watchPeerMuted(uid){return state.watchRtc.mutedPeers.has(String(uid||''))}function watchPeerVolume(uid){return Math.max(0,Math.min(200,Number(state.watchRtc.peerVolumes.get(String(uid||''))??100)))}
let watchPeerAudioCtx=null;const watchPeerAudioGraphs=new Map();
function ensureWatchPeerAudioGraph(uid,audio){
  uid=String(uid||'');if(!uid||!audio)return null;const old=watchPeerAudioGraphs.get(uid);if(old?.audio===audio)return old;
  const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return null;
  try{if(!watchPeerAudioCtx)watchPeerAudioCtx=new AudioCtx({latencyHint:'interactive'});const source=watchPeerAudioCtx.createMediaElementSource(audio),gain=watchPeerAudioCtx.createGain(),limiter=watchPeerAudioCtx.createDynamicsCompressor();limiter.threshold.value=-5;limiter.knee.value=8;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.2;source.connect(gain);gain.connect(limiter);limiter.connect(watchPeerAudioCtx.destination);const graph={audio,source,gain,limiter};watchPeerAudioGraphs.set(uid,graph);return graph}catch(e){console.warn('[WATCH VOICE GAIN]',e);return null}
}
function releaseWatchPeerAudioGraph(uid){const g=watchPeerAudioGraphs.get(String(uid||''));if(!g)return;try{g.source.disconnect();g.gain.disconnect();g.limiter.disconnect()}catch{}watchPeerAudioGraphs.delete(String(uid||''))}
function applyWatchPeerMute(uid,card=null){
  uid=String(uid||'');card=card||$('watchRemoteMedia')?.querySelector(`[data-watch-peer="${CSS.escape(uid)}"]`);if(!card)return;
  const isSelf=uid===String(state.user?.uid||''),muted=watchPeerMuted(uid),audio=card.querySelector('audio'),btn=card.querySelector('.watch-mute-peer'),pct=watchPeerVolume(uid),level=(isSelf||!state.watchRtc.audioJoined||muted)?0:pct/100;
  if(audio){const graph=ensureWatchPeerAudioGraph(uid,audio);if(graph){audio.muted=false;audio.volume=1;try{graph.gain.gain.setTargetAtTime(level,watchPeerAudioCtx.currentTime,.015)}catch{graph.gain.gain.value=level};if(level>0)watchPeerAudioCtx.resume?.().catch(()=>{})}else{audio.muted=isSelf||!state.watchRtc.audioJoined||muted;audio.volume=Math.min(1,pct/100)}}
  if(btn){btn.hidden=isSelf;btn.textContent=muted?'Ouvir voz':'Silenciar voz';btn.classList.toggle('active',muted)}
}
function toggleWatchPeerMute(uid){uid=String(uid||'');if(!uid||uid===String(state.user?.uid||''))return;if(watchPeerMuted(uid))state.watchRtc.mutedPeers.delete(uid);else state.watchRtc.mutedPeers.add(uid);applyWatchPeerMute(uid)}
function ensureWatchCallCard(uid){
  const grid=$('watchRemoteMedia');if(!grid)return null;let card=grid.querySelector(`[data-watch-peer="${CSS.escape(uid)}"]`);
  if(!card){
    card=document.createElement('div');card.className='watch-call-card';card.dataset.watchPeer=uid;
    const avatar=document.createElement('img');avatar.src=state.watchRoom?.members?.[uid]?.avatar||DEFAULT_AVATAR;avatar.alt='';
    const copy=document.createElement('div');copy.className='watch-call-copy';const name=document.createElement('strong');name.textContent=watchPeerName(uid);const status=document.createElement('small');status.textContent='Conectando...';copy.append(name,status);
    const actions=document.createElement('div');actions.className='watch-call-actions';
    const view=document.createElement('button');view.type='button';view.className='mini-btn watch-view-screen';view.textContent='Assistir tela';view.hidden=true;
    const mute=document.createElement('button');mute.type='button';mute.className='mini-btn watch-mute-peer';mute.textContent='Silenciar voz';mute.onclick=()=>toggleWatchPeerMute(uid);const vol=document.createElement('input');vol.type='range';vol.min='0';vol.max='200';vol.step='5';vol.value=String(watchPeerVolume(uid));vol.className='watch-peer-volume';vol.title='Volume desta pessoa';vol.oninput=()=>{state.watchRtc.peerVolumes.set(uid,Number(vol.value));applyWatchPeerMute(uid,card)};
    const audio=document.createElement('audio');audio.autoplay=true;audio.playsInline=true;audio.muted=uid===String(state.user?.uid||'')||!state.watchRtc.audioJoined||watchPeerMuted(uid);
    actions.append(view,mute,vol);card.append(avatar,copy,actions,audio);grid.appendChild(card)
  }
  applyWatchPeerMute(uid,card);return card
}
function watchRemoteHasScreen(uid,stream=watchScreenStreamFor(uid)){return state.watchRtc.screenSharers.has(String(uid||''))&&!!stream?.getVideoTracks?.().some(t=>t.readyState==='live')}
function watchRemoteScreenFlowing(uid,stream=watchScreenStreamFor(uid)){return state.watchRtc.screenSharers.has(String(uid||''))&&!!stream?.getVideoTracks?.().some(t=>t.readyState==='live'&&!t.muted)}
async function sendWatchRtc(targetUid,payload){if(!state.user||!state.watchCode)return;await push(ref(db,`watchRtc/${state.watchCode}/${targetUid}`),{fromUid:state.user.uid,at:Date.now(),...payload})}
function closeWatchDedicatedScreen(map,key){
  const pc=map.get(String(key||''));if(!pc)return;
  try{pc.ontrack=null;pc.onicecandidate=null;pc.onconnectionstatechange=null;pc.oniceconnectionstatechange=null;pc.close()}catch{}
  map.delete(String(key||''))
}
async function flushWatchDedicatedCandidates(kind,key,pc){
  const map=kind==='out'?state.watchRtc.screenOutCandidates:state.watchRtc.screenInCandidates,q=map.get(String(key||''))||[];map.delete(String(key||''));
  for(const c of q){try{await pc.addIceCandidate(c)}catch{}}
}
function setupWatchDedicatedScreenPc(pc,peerUid,ownerUid,mode){
  const targetUid=String(peerUid||''),owner=String(ownerUid||'');
  pc.onicecandidate=ev=>{if(ev.candidate)sendWatchRtc(targetUid,{type:'screen_candidate',ownerUid:owner,offerId:pc.__watchScreenOfferId||'',candidate:ev.candidate.toJSON()}).catch(()=>{})};
  if(mode==='in'){
    const remote=new MediaStream();state.watchRtc.remoteScreenStreams.set(owner,remote);state.watchRtc.remoteStreams.set(owner,remote);
    pc.ontrack=ev=>{
      if(!remote.getTracks().some(t=>t.id===ev.track.id))remote.addTrack(ev.track);
      state.watchRtc.screenSharers.add(owner);if(ev.track.kind==='video')state.watchRtc.activeScreenUid=owner;
      ev.track.onunmute=()=>{if(ev.track.kind==='video')state.watchRtc.activeScreenUid=owner;attachWatchRemote(owner);refreshWatchScreenStage();setWatchRtcStatus(`${watchPeerName(owner)} está transmitindo`,'ok')};
      ev.track.onended=()=>{attachWatchRemote(owner);refreshWatchScreenStage()};
      attachWatchRemote(owner);refreshWatchScreenStage();
      if(ev.track.kind==='video')setWatchRtcStatus('Vídeo recebido. Preparando reprodução...','ok')
    };
  }
  pc.oniceconnectionstatechange=()=>{
    const st=pc.iceConnectionState;
    if(['connected','completed'].includes(st)){setWatchRtcStatus('Transmissão conectada','ok');state.watchRtc.screenRetry.delete(owner)}
    if(st==='failed'){
      if(mode==='in'){setWatchRtcStatus('Reconectando transmissão...','warn');setTimeout(()=>requestWatchScreenFrom(owner,true).catch(()=>{}),500)}
      else if(state.watchRtc.screenStream?.getVideoTracks?.().some(t=>t.readyState==='live'))setTimeout(()=>offerWatchScreenToPeer(targetUid,'ice-restart',true).catch(()=>{}),700)
    }
  };
  pc.onconnectionstatechange=()=>{
    if(pc.connectionState==='connected'){setWatchRtcStatus('Transmissão conectada','ok');return}
    if(['failed','disconnected'].includes(pc.connectionState)){
      if(mode==='in')setTimeout(()=>{if(state.watchRtc.screenInPeers.get(owner)===pc&&['failed','disconnected'].includes(pc.connectionState))requestWatchScreenFrom(owner,true).catch(()=>{})},5000);
      else if(state.watchRtc.screenStream?.getVideoTracks?.().some(t=>t.readyState==='live'))setTimeout(()=>{if(state.watchRtc.screenOutPeers.get(targetUid)===pc&&['failed','disconnected'].includes(pc.connectionState))offerWatchScreenToPeer(targetUid,'connection-retry',true).catch(()=>{})},5000)
    }
  }
}
async function offerWatchScreenToPeer(peerUid,reason='screen-sync',force=false){
  peerUid=String(peerUid||'');if(!peerUid||peerUid===state.user?.uid)return false;
  const videoTrack=state.watchRtc.screenStream?.getVideoTracks?.().find(t=>t.readyState==='live');if(!videoTrack)return false;
  const lock=state.watchRtc.screenOfferLocks;if(lock.has(peerUid))return false;
  const existing=state.watchRtc.screenOutPeers.get(peerUid),now=Date.now(),last=Number(state.watchRtc.screenOfferAt.get(peerUid)||0);
  // Uma oferta ativa não deve ser encerrada por notificações repetidas de presença.
  // Só reconstruímos se ela realmente falhou ou não conectou após 20 segundos.
  if(existing&&existing.connectionState==='connected')return true;
  if(existing&&['new','connecting'].includes(existing.connectionState)&&now-last<20000)return true;
  if(now-last<3000)return false;
  lock.add(peerUid);state.watchRtc.screenOfferAt.set(peerUid,now);
  try{
    closeWatchDedicatedScreen(state.watchRtc.screenOutPeers,peerUid);state.watchRtc.screenOutCandidates.delete(peerUid);
    const pc=new RTCPeerConnection({...RTC_CONFIG,iceCandidatePoolSize:8});state.watchRtc.screenOutPeers.set(peerUid,pc);
    pc.__watchScreenOfferId=crypto.randomUUID();
    setupWatchDedicatedScreenPc(pc,peerUid,String(state.user.uid),'out');
    const sender=pc.addTrack(videoTrack,state.watchRtc.screenStream);
    try{const parameters=sender.getParameters();parameters.encodings=parameters.encodings?.length?parameters.encodings:[{}];parameters.encodings[0].maxBitrate=1800000;parameters.encodings[0].maxFramerate=24;await sender.setParameters(parameters)}catch{}
    const audioTrack=state.watchRtc.screenStream?.getAudioTracks?.().find(t=>t.readyState==='live');if(audioTrack)pc.addTrack(audioTrack,state.watchRtc.screenStream);
    const offer=await pc.createOffer();await pc.setLocalDescription(offer);
    await sendWatchRtc(peerUid,{type:'screen_offer',ownerUid:String(state.user.uid),offerId:pc.__watchScreenOfferId,sdp:pc.localDescription?.sdp||offer.sdp,reason});
    return true
  }catch(e){closeWatchDedicatedScreen(state.watchRtc.screenOutPeers,peerUid);console.warn('[WATCH SCREEN OFFER]',e);return false}
  finally{lock.delete(peerUid)}
}
async function acceptWatchScreenOffer(from,msg){
  const owner=String(msg.ownerUid||from||'');if(!owner||owner!==String(from||''))return false;
  const current=state.watchRtc.screenInPeers.get(owner);
  if(msg.offerId&&current?.__watchScreenOfferId===msg.offerId&&current.signalingState!=='closed')return true;
  closeWatchDedicatedScreen(state.watchRtc.screenInPeers,owner);
  const pc=new RTCPeerConnection({...RTC_CONFIG,iceCandidatePoolSize:8});state.watchRtc.screenInPeers.set(owner,pc);
  pc.__watchScreenOfferId=String(msg.offerId||'');
  setupWatchDedicatedScreenPc(pc,owner,owner,'in');
  await pc.setRemoteDescription({type:'offer',sdp:msg.sdp});await flushWatchDedicatedCandidates('in',owner,pc);
  const answer=await pc.createAnswer();await pc.setLocalDescription(answer);
  await sendWatchRtc(owner,{type:'screen_answer',ownerUid:owner,offerId:pc.__watchScreenOfferId,sdp:pc.localDescription?.sdp||answer.sdp});return true
}
async function acceptWatchScreenAnswer(from,msg){
  if(String(msg.ownerUid||'')!==String(state.user?.uid||''))return false;
  const pc=state.watchRtc.screenOutPeers.get(String(from||''));if(!pc||pc.signalingState==='closed'||(msg.offerId&&pc.__watchScreenOfferId!==msg.offerId))return false;
  if(pc.signalingState==='have-local-offer'){await pc.setRemoteDescription({type:'answer',sdp:msg.sdp});await flushWatchDedicatedCandidates('out',String(from),pc);return true}return false
}
async function acceptWatchScreenCandidate(from,msg){
  const owner=String(msg.ownerUid||'');if(!owner||!msg.candidate)return false;
  if(owner===String(state.user?.uid||'')){
    const key=String(from||''),pc=state.watchRtc.screenOutPeers.get(key);if(msg.offerId&&pc?.__watchScreenOfferId&&pc.__watchScreenOfferId!==msg.offerId)return false;if(pc?.remoteDescription)try{await pc.addIceCandidate(msg.candidate)}catch{}else{const q=state.watchRtc.screenOutCandidates.get(key)||[];q.push(msg.candidate);state.watchRtc.screenOutCandidates.set(key,q)};return true
  }
  if(owner===String(from||'')){
    const key=owner,pc=state.watchRtc.screenInPeers.get(key);if(msg.offerId&&pc?.__watchScreenOfferId&&pc.__watchScreenOfferId!==msg.offerId)return false;if(pc?.remoteDescription)try{await pc.addIceCandidate(msg.candidate)}catch{}else{const q=state.watchRtc.screenInCandidates.get(key)||[];q.push(msg.candidate);state.watchRtc.screenInCandidates.set(key,q)};return true
  }
  return false
}
async function negotiateWatchPeer(peerUid,{iceRestart=false,reason='update'}={}){
  const pc=state.watchRtc.peers.get(peerUid);if(!pc||pc.signalingState==='closed'||pc.signalingState!=='stable'||state.watchRtc.makingOffer.has(peerUid))return false;
  state.watchRtc.makingOffer.add(peerUid);
  try{
    const offer=await pc.createOffer({iceRestart:!!iceRestart});await pc.setLocalDescription(offer);
    await sendWatchRtc(peerUid,{type:'offer',sdp:pc.localDescription?.sdp||offer.sdp,reason,iceRestart:!!iceRestart});return true
  }finally{state.watchRtc.makingOffer.delete(peerUid)}
}

async function scheduleWatchRenegotiation(peerUid,reason='screen-sync',attempt=0){
  const pc=state.watchRtc.peers.get(String(peerUid||''));if(!pc||pc.signalingState==='closed')return false;
  if(pc.signalingState!=='stable'||state.watchRtc.makingOffer.has(String(peerUid||''))){if(attempt<8)setTimeout(()=>scheduleWatchRenegotiation(peerUid,reason,attempt+1).catch(()=>{}),100+attempt*80);return false}
  return negotiateWatchPeer(String(peerUid),{iceRestart:false,reason}).catch(()=>false)
}
async function syncLocalScreenToPeer(peerUid,reason='late-join'){return offerWatchScreenToPeer(String(peerUid||''),reason,/request|retry|ice|reconnect/i.test(String(reason||'')))}
async function tuneWatchScreenSender(pc){
  const sender=watchPcSender(pc,'video');if(!sender)return;
  try{
    const p=sender.getParameters();p.encodings=p.encodings?.length?p.encodings:[{}];
    
    p.encodings[0].maxBitrate=Math.max(600000,Math.floor(3600000/Math.max(1,state.watchRtc.peers.size))); 
    p.encodings[0].maxFramerate=30;
    try{p.encodings[0].priority='high'}catch{}
    try{p.encodings[0].networkPriority='high'}catch{}
    p.degradationPreference='maintain-framerate';
    await sender.setParameters(p)
  }catch{}
}
async function tuneWatchScreenAudioSender(pc){
  const sender=watchPcSender(pc,'audio','screen');if(!sender)return;
  try{const p=sender.getParameters();p.encodings=p.encodings?.length?p.encodings:[{}];p.encodings[0].maxBitrate=192000;try{p.encodings[0].priority='high'}catch{};await sender.setParameters(p)}catch{}
}
async function requestWatchScreenFrom(uid,force=false){
  uid=String(uid||'');if(!uid||uid===state.user?.uid||!state.watchRtc.screenSharers.has(uid))return;
  const last=Number(state.watchRtc.screenRetry.get(uid)||0);if(Date.now()-last<(force?3200:5500))return;
  state.watchRtc.screenRetry.set(uid,Date.now());await sendWatchRtc(uid,{type:'screen_request'}).catch(()=>{})
}

let watchScreenAudioGraph=null;
function clampWatchVolume(v,min=0,max=300){return Math.max(min,Math.min(max,Number(v)||0))}
function ensureWatchScreenAudioGraph(){
  if(watchScreenAudioGraph)return watchScreenAudioGraph;
  const audio=$('watchScreenAudio'),AudioCtx=window.AudioContext||window.webkitAudioContext;if(!audio||!AudioCtx)return null;
  try{
    const ctx=new AudioCtx({latencyHint:'playback'}),source=ctx.createMediaElementSource(audio),gain=ctx.createGain(),limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-5;limiter.knee.value=8;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.22;
    source.connect(gain);gain.connect(limiter);limiter.connect(ctx.destination);
    watchScreenAudioGraph={ctx,source,gain,limiter};return watchScreenAudioGraph
  }catch(e){console.warn('[WATCH SCREEN VOLUME]',e);return null}
}
function applyWatchScreenVolume({resume=false}={}){
  const pct=clampWatchVolume(state.watchRtc.screenVolume,0,300);state.watchRtc.screenVolume=pct;localStorage.setItem('gremory:watchScreenVolume',String(pct));
  if($('watchScreenVolumeRange'))$('watchScreenVolumeRange').value=String(pct);if($('watchScreenVolumeValue'))$('watchScreenVolumeValue').textContent=`${Math.round(pct)}%`;
  const audio=$('watchScreenAudio'),graph=ensureWatchScreenAudioGraph(),level=state.watchRtc.screenSoundMuted?0:pct/100;
  if(graph){try{graph.gain.gain.setTargetAtTime(level,graph.ctx.currentTime,.015)}catch{graph.gain.gain.value=level}if(resume&&!state.watchRtc.screenSoundMuted)graph.ctx.resume?.().catch(()=>{})}
  else if(audio){audio.volume=Math.min(1,pct/100);audio.muted=state.watchRtc.screenSoundMuted}
  return graph
}
function applyWatchTransmitGain(){
  const pct=clampWatchVolume(state.watchRtc.localFileTransmitGainPct,50,300);state.watchRtc.localFileTransmitGainPct=pct;localStorage.setItem('gremory:watchTransmitGain',String(pct));
  if($('watchTransmitVolumeRange'))$('watchTransmitVolumeRange').value=String(pct);if($('watchTransmitVolumeValue'))$('watchTransmitVolumeValue').textContent=`${Math.round(pct)}%`;
  const node=state.watchRtc.localFileAudioGain;if(node){const ctx=state.watchRtc.localFileAudioCtx;try{node.gain.setTargetAtTime(pct/100,ctx?.currentTime||0,.02)}catch{node.gain.value=pct/100}}
}
function refreshWatchVolumeUi(){
  const remoteControl=$('watchScreenVolumeControl'),txControl=$('watchTransmitVolumeControl');
  const activeRemote=!!(state.watchRtc.activeScreenUid&&state.watchRtc.activeScreenUid!==String(state.user?.uid||'')&&watchScreenStreamFor(state.watchRtc.activeScreenUid)?.getAudioTracks?.().some(t=>t.readyState==='live'));
  if(remoteControl)remoteControl.hidden=!activeRemote;
  const txActive=!!(isWatchHost()&&state.watchRtc.screenSource==='file'&&state.watchRtc.screenStream?.getAudioTracks?.().some(t=>t.readyState==='live'));
  if(txControl)txControl.hidden=!txActive;
  applyWatchScreenVolume();applyWatchTransmitGain()
}
function updateWatchPeerScreenButton(uid){
  const card=ensureWatchCallCard(uid),btn=card?.querySelector('.watch-view-screen'),stream=watchScreenStreamFor(uid),sharing=state.watchRtc.screenSharers.has(String(uid)),ready=watchRemoteHasScreen(uid,stream);
  if(btn){
    btn.hidden=!sharing;btn.textContent=ready?'Assistir tela':'Reconectar tela';
    btn.onclick=async()=>{if(ready){state.watchRtc.activeScreenUid=uid;refreshWatchScreenStage();const a=$('watchScreenAudio');if(a?.srcObject){try{a.muted=false;state.watchRtc.screenSoundMuted=false;await a.play()}catch{}}}else{setWatchRtcStatus('Reconectando compartilhamento...','warn');await requestWatchScreenFrom(uid,true)}}
  }
  const status=card?.querySelector('small');if(status)status.textContent=sharing?(ready?'Compartilhando tela':'Conectando tela...'):'Conectado'
}
function refreshWatchScreenStage(){
  const stage=$('watchScreenStage'),video=$('watchScreenVideo'),audio=$('watchScreenAudio'),label=$('watchScreenLabel'),mediaStage=$('watchMediaStage'),soundBtn=$('watchScreenSoundBtn');if(!stage||!video)return;
  let stream=null,uid=null,isLocal=false;const localUid=String(state.user?.uid||''),localVideo=state.watchRtc.screenStream?.getVideoTracks?.()[0];
  if(state.watchRtc.activeScreenUid&&state.watchRtc.activeScreenUid!==localUid){const remote=watchScreenStreamFor(state.watchRtc.activeScreenUid);if(watchRemoteHasScreen(state.watchRtc.activeScreenUid,remote)){stream=remote;uid=state.watchRtc.activeScreenUid}}
  if(!stream&&localVideo&&localVideo.readyState==='live'){stream=state.watchRtc.screenStream;uid=localUid;isLocal=true}
  if(!stream){for(const peerUid of state.watchRtc.screenSharers){if(peerUid===localUid)continue;const remote=watchScreenStreamFor(peerUid);if(watchRemoteHasScreen(peerUid,remote)){stream=remote;uid=peerUid;break}}}
  if(!stream){state.watchRtc.activeScreenUid=null;try{video.pause()}catch{}try{audio?.pause()}catch{}video.srcObject=null;if(audio)audio.srcObject=null;stage.hidden=true;if(mediaStage)mediaStage.hidden=false;refreshWatchVolumeUi();return}
  state.watchRtc.activeScreenUid=uid;
  const localFile=isLocal&&state.watchRtc.screenSource==='file'&&state.watchRtc.localFileVideo;
  if(localFile){stage.hidden=true;if(mediaStage)mediaStage.hidden=false;return}
  stage.hidden=false;if(mediaStage)mediaStage.hidden=true;
  const vtrack=stream.getVideoTracks?.().find(t=>t.readyState==='live'),atrack=stream.getAudioTracks?.().find(t=>t.readyState==='live');
  const videoStream=new MediaStream();if(vtrack)videoStream.addTrack(vtrack);if(video.srcObject?.getVideoTracks?.()[0]?.id!==vtrack?.id)video.srcObject=videoStream;video.muted=true;video.playsInline=true;if(video.paused)video.play?.().catch(()=>{});
  if(audio){
    // O host NÃO reproduz localmente o áudio capturado da própria tela.
    // O sistema/jogo já está tocando no computador; reproduzir a captura aqui
    // criava retorno, áudio duplicado e chiado. A faixa continua sendo enviada
    // normalmente aos convidados pelo WebRTC dedicado.
    if(isLocal){
      try{audio.pause()}catch{}
      if(audio.srcObject)audio.srcObject=null;
      audio.muted=true;
    }else{
      const audioStream=new MediaStream();if(atrack)audioStream.addTrack(atrack);if(audio.srcObject?.getAudioTracks?.()[0]?.id!==atrack?.id)audio.srcObject=atrack?audioStream:null;audio.volume=1;audio.muted=false;
      if(atrack){const graph=applyWatchScreenVolume();if(!state.watchRtc.screenSoundMuted){graph?.ctx?.resume?.().catch(()=>{});audio.play?.().catch(()=>{state.watchRtc.screenSoundMuted=true;applyWatchScreenVolume();if(soundBtn)soundBtn.textContent='Toque para ativar som'})}}
      else{try{audio.pause()}catch{}}
    }
  }
  if(label)label.textContent=isLocal?'Sua tela compartilhada':`${watchPeerName(uid)} está compartilhando`;
  if(soundBtn){const hasAudio=!!atrack;soundBtn.hidden=isLocal;soundBtn.disabled=!hasAudio;soundBtn.textContent=!hasAudio?'Sem áudio':(state.watchRtc.screenSoundMuted?'Ativar som':'Som ligado')}
  refreshWatchVolumeUi()
}
function attachWatchRemote(uid){
  const voice=uid===String(state.user?.uid||'')?null:watchVoiceStreamFor(uid),screen=watchScreenStreamFor(uid),card=ensureWatchCallCard(uid),audio=card?.querySelector('audio');
  if(audio&&voice&&audio.srcObject!==voice)audio.srcObject=voice;
  if(audio){audio.muted=uid===String(state.user?.uid||'')||!state.watchRtc.audioJoined||watchPeerMuted(uid);audio.play?.().catch(e=>{if(e?.name==='NotAllowedError'){$('watchAudioResumeBtn').hidden=false;setWatchRtcStatus('Toque em Ativar áudio para ouvir a chamada.','warn')}})}applyWatchPeerMute(uid,card)

  for(const track of screen?.getVideoTracks?.()||[]){
    const refresh=()=>{updateWatchPeerScreenButton(uid);refreshWatchScreenStage()};
    track.onmute=refresh;
    track.onunmute=()=>{state.watchRtc.activeScreenUid=String(uid);refresh();setWatchRtcStatus(`${watchPeerName(uid)} está compartilhando a tela`,'ok')};
    track.onended=refresh
  }
  for(const track of screen?.getAudioTracks?.()||[]){
    track.onunmute=()=>refreshWatchScreenStage();
    track.onended=()=>refreshWatchScreenStage()
  }

  updateWatchPeerScreenButton(uid);
  if(state.watchRtc.screenSharers.has(String(uid)))state.watchRtc.activeScreenUid=String(uid);
  refreshWatchScreenStage()
}
function removeWatchPeer(uid){
  stopWatchVoiceRepair(uid);
  const pc=state.watchRtc.peers.get(uid);try{pc?.close()}catch{}state.watchRtc.peers.delete(uid);state.watchRtc.mutedPeers.delete(String(uid||''));state.watchRtc.peerVolumes.delete(String(uid||''));releaseWatchPeerAudioGraph(uid);closeWatchDedicatedScreen(state.watchRtc.screenOutPeers,uid);closeWatchDedicatedScreen(state.watchRtc.screenInPeers,uid);state.watchRtc.screenOutCandidates.delete(uid);state.watchRtc.screenInCandidates.delete(uid);state.watchRtc.screenOfferAt.delete(uid);state.watchRtc.remoteStreams.delete(uid);state.watchRtc.remoteVoiceStreams.delete(uid);state.watchRtc.remoteScreenStreams.delete(uid);state.watchRtc.pendingCandidates.delete(uid);state.watchRtc.screenRetry.delete(uid);
  $('watchRemoteMedia')?.querySelector(`[data-watch-peer="${CSS.escape(uid)}"]`)?.remove();refreshWatchScreenStage()
}
async function bindWatchVoiceSender(pc,create=false){
  let transceiver=pc.getTransceivers().find(t=>!t.stopped&&t.receiver?.track?.kind==='audio'&&t.mid!==null);
  if(!transceiver&&create)transceiver=pc.addTransceiver('audio',{direction:'sendrecv'});
  if(!transceiver)return;
  transceiver.direction='sendrecv';pc.__watchVoiceAudioTr=transceiver;pc.__watchVoiceAudioSender=transceiver.sender;
  const stream=state.watchRtc.localStream,track=stream?.getAudioTracks?.().find(t=>t.readyState==='live')||null;
  await transceiver.sender.replaceTrack(track);
  if(stream)transceiver.sender.setStreams?.(stream);
}
async function createWatchPeer(peerUid,initiator=false){
  peerUid=String(peerUid||'');if(!peerUid||peerUid===state.user?.uid)return null;
  const existing=state.watchRtc.peers.get(peerUid);if(existing&&existing.signalingState!=='closed')return existing;

  const pc=new RTCPeerConnection({...RTC_CONFIG,iceCandidatePoolSize:8});
  state.watchRtc.peers.set(peerUid,pc);

  const voiceRemote=new MediaStream(),screenRemote=new MediaStream();
  state.watchRtc.remoteVoiceStreams.set(peerUid,voiceRemote);
  state.watchRtc.remoteScreenStreams.set(peerUid,screenRemote);
  state.watchRtc.remoteStreams.set(peerUid,screenRemote);
  ensureWatchCallCard(peerUid);

  // A chamada transporta SOMENTE a voz. Vídeo + áudio da transmissão usam
  // a conexão WebRTC dedicada de tela/filme, evitando voz duplicada como no Discord.
  // The answerer must use the transceiver from the remote offer. Creating a
  // separate one before setRemoteDescription can produce a recvonly answer.
  if(initiator)await bindWatchVoiceSender(pc,true);

  pc.ontrack=ev=>{
    if(ev.track.kind!=='audio')return;
    if(!voiceRemote.getTracks().some(t=>t.id===ev.track.id))voiceRemote.addTrack(ev.track);
    ev.track.onunmute=()=>{attachWatchRemote(peerUid);resumeWatchIncomingAudio().catch(()=>{});updateWatchVoiceConnectionLabel();stopWatchVoiceRepair(peerUid)};
    ev.track.onended=()=>{attachWatchRemote(peerUid);scheduleWatchVoiceRepair(peerUid)};attachWatchRemote(peerUid)
  };

  pc.onicecandidate=ev=>{if(ev.candidate)sendWatchRtc(peerUid,{type:'candidate',candidate:ev.candidate.toJSON()}).catch(()=>{})};
  pc.oniceconnectionstatechange=()=>{
    const st=pc.iceConnectionState;
    if(['connected','completed'].includes(st)){setWatchRtcStatus('Mídia conectada','ok');state.watchRtc.screenRetry.delete(peerUid)}
    if(st==='failed'){
      setWatchRtcStatus('Reconectando mídia...','warn');
      if(String(state.user?.uid).localeCompare(peerUid)<0)negotiateWatchPeer(peerUid,{iceRestart:true,reason:'ice-failed'}).catch(()=>{});
      else if(state.watchRtc.screenSharers.has(peerUid))requestWatchScreenFrom(peerUid,true)
    }
  };
  pc.onconnectionstatechange=()=>{
    if(pc.connectionState==='connected'){setWatchRtcStatus('Chamada conectada','ok');resumeWatchIncomingAudio().catch(()=>{});updateWatchVoiceConnectionLabel();return}
    if(pc.connectionState==='disconnected'){
      setWatchRtcStatus('Conexão instável, recuperando...','warn');
      setTimeout(()=>{if(state.watchRtc.peers.get(peerUid)!==pc)return;if(pc.connectionState==='disconnected'&&String(state.user?.uid).localeCompare(peerUid)<0)negotiateWatchPeer(peerUid,{iceRestart:true,reason:'disconnected'}).catch(()=>{})},3500)
    }
  };

  if(initiator)await negotiateWatchPeer(peerUid,{reason:'initial'});
  return pc
}
async function flushWatchCandidates(uid,pc){const q=state.watchRtc.pendingCandidates.get(uid)||[];state.watchRtc.pendingCandidates.delete(uid);for(const c of q){try{await pc.addIceCandidate(c)}catch{}}}
async function handleWatchRtc(id,msg){
  if(!msg||state.watchRtc.processed.has(id)||!state.watchRtc.joined||!state.user)return;
  const signalRoom=state.watchCode,signalUid=state.user.uid;state.watchRtc.processed.add(id);const from=String(msg.fromUid||'');if(!from||from===state.user.uid)return;
  try{
    if(msg.type==='screen_offer'&&msg.sdp){await acceptWatchScreenOffer(from,msg);return}
    if(msg.type==='screen_answer'&&msg.sdp){await acceptWatchScreenAnswer(from,msg);return}
    if(msg.type==='screen_candidate'&&msg.candidate){await acceptWatchScreenCandidate(from,msg);return}
    if(msg.type==='screen_stop'){
      const owner=String(msg.ownerUid||from);closeWatchDedicatedScreen(state.watchRtc.screenInPeers,owner);state.watchRtc.screenInCandidates.delete(owner);state.watchRtc.remoteScreenStreams.delete(owner);state.watchRtc.remoteStreams.delete(owner);if(state.watchRtc.activeScreenUid===owner)state.watchRtc.activeScreenUid=null;refreshWatchScreenStage();updateWatchPeerScreenButton(owner);return
    }
    if(msg.type==='screen_request'){
      const videoTrack=state.watchRtc.screenStream?.getVideoTracks?.()[0];if(videoTrack&&videoTrack.readyState==='live'){await offerWatchScreenToPeer(from,'screen-request',false)}return
    }
    const pc=await createWatchPeer(from,false);if(!pc)return;
    if(msg.type==='offer'){
      const collision=state.watchRtc.makingOffer.has(from)||pc.signalingState!=='stable';
      const polite=String(state.user.uid).localeCompare(from)>0;
      pc.__ignoreOffer=collision&&!polite;if(pc.__ignoreOffer)return;
      if(collision){try{await pc.setLocalDescription({type:'rollback'})}catch{}}
      if(pc.signalingState!=='stable')return;
      await pc.setRemoteDescription({type:'offer',sdp:msg.sdp});await bindWatchVoiceSender(pc,false);await flushWatchCandidates(from,pc);
      const ans=await pc.createAnswer();await pc.setLocalDescription(ans);await sendWatchRtc(from,{type:'answer',sdp:pc.localDescription?.sdp||ans.sdp,reason:msg.reason||''})
    }else if(msg.type==='answer'){
      if(pc.signalingState==='have-local-offer'){pc.__ignoreOffer=false;await pc.setRemoteDescription({type:'answer',sdp:msg.sdp});await flushWatchCandidates(from,pc)}
    }else if(msg.type==='candidate'&&msg.candidate){
      if(pc.__ignoreOffer)return;
      if(pc.remoteDescription)try{await pc.addIceCandidate(msg.candidate)}catch{}else{const q=state.watchRtc.pendingCandidates.get(from)||[];q.push(msg.candidate);state.watchRtc.pendingCandidates.set(from,q)}
    }
  }finally{remove(ref(db,`watchRtc/${signalRoom}/${signalUid}/${id}`)).catch(()=>{})}
}
function watchWatchRtcInbox(){
  try{state.watchRtc.inboxUnsub?.()}catch{}
  const room=state.watchCode,uid=state.user.uid,epoch=(state.watchRtc.signalEpoch||0)+1;state.watchRtc.signalEpoch=epoch;
  state.watchRtc.inboxUnsub=onValue(ref(db,`watchRtc/${room}/${uid}`),sn=>{
    const all=sn.exists()?sn.val():{};
    for(const [id,msg]of Object.entries(all).sort((a,b)=>(a[1]?.at||0)-(b[1]?.at||0))){
      state.watchRtc.signalQueue=(state.watchRtc.signalQueue||Promise.resolve()).then(()=>{
        if(room===state.watchCode&&uid===state.user?.uid&&epoch===state.watchRtc.signalEpoch)return handleWatchRtc(id,msg);
      }).catch(e=>{if(epoch===state.watchRtc.signalEpoch)setWatchRtcStatus('Falha na conexão: '+e.message,'warn')});
    }
  });
}

// Repara a voz de quem entra depois sem recriar a chamada inteira.
// A conta de menor UID conduz a renegociação para evitar duas ofertas simultâneas.
const watchVoiceRepairTimers=new Map();
function stopWatchVoiceRepair(uid){
  const timers=watchVoiceRepairTimers.get(String(uid||''))||[];
  for(const timer of timers)clearTimeout(timer);
  watchVoiceRepairTimers.delete(String(uid||''));
}
function scheduleWatchVoiceRepair(uid){
  uid=String(uid||'');const rtc=state.watchRtc;
  if(!uid||uid===String(state.user?.uid||'')||!rtc.joined||!rtc.audioJoined||!rtc.presence?.[uid]?.audio||watchVoiceRepairTimers.has(uid))return;
  const room=state.watchCode;
  const delays=[500,1900,5000,10500];
  const timers=delays.map((delay,index)=>setTimeout(async()=>{
    if(room!==state.watchCode||!rtc.joined||!rtc.audioJoined||!rtc.presence?.[uid]?.audio){stopWatchVoiceRepair(uid);return}
    let pc=rtc.peers.get(uid);
    if(!pc&&String(state.user.uid).localeCompare(uid)<0){
      await createWatchPeer(uid,true).catch(e=>console.warn('[WATCH VOICE PEER]',e));
      pc=rtc.peers.get(uid);
    }
    if(!pc||pc.signalingState==='closed'){if(index===delays.length-1)stopWatchVoiceRepair(uid);return}
    const mic=rtc.localStream?.getAudioTracks?.().find(t=>t.readyState==='live');
    const sender=watchPcSender(pc,'audio','voice');
    if(mic&&sender&&sender.track!==mic)await sender.replaceTrack(mic).catch(()=>{});
    const remoteTrack=rtc.remoteVoiceStreams.get(uid)?.getAudioTracks?.().find(t=>t.readyState==='live'&&!t.muted);
    if(remoteTrack&&pc.connectionState==='connected'){
      attachWatchRemote(uid);resumeWatchIncomingAudio().catch(()=>{});
      updateWatchVoiceConnectionLabel();stopWatchVoiceRepair(uid);return;
    }
    if(index>=2&&String(state.user.uid).localeCompare(uid)<0&&pc.signalingState==='stable'){
      const restart=['failed','disconnected'].includes(pc.iceConnectionState)||['failed','disconnected'].includes(pc.connectionState);
      await negotiateWatchPeer(uid,{iceRestart:restart,reason:'voice-late-join'}).catch(()=>{});
    }
    if(index===delays.length-1){
      if(!remoteTrack)setWatchRtcStatus('Voz sem mídia remota. Verifique TURN ou toque em Ativar áudio.','warn');
      stopWatchVoiceRepair(uid);
    }
  },delay));
  watchVoiceRepairTimers.set(uid,timers);
}
function watchWatchPresence(){
  try{state.watchRtc.presenceUnsub?.()}catch{}
  state.watchRtc.presenceUnsub=onValue(ref(db,`watchVoice/${state.watchCode}`),sn=>{
    const p=sn.exists()?sn.val():{},previousPresence=state.watchRtc.presence||{};state.watchRtc.presence=p;
    const ids=Object.keys(p).filter(uid=>uid!==state.user.uid),voiceCount=Object.values(p).filter(x=>x?.audio===true).length;
    $('watchVoiceCount').textContent=String(voiceCount);
    state.watchRtc.screenSharers=new Set(Object.entries(p).filter(([,x])=>x?.screen===true).map(([uid])=>String(uid)));
    for(const uid of ids){
      if(!state.watchRtc.peers.has(uid)&&String(state.user.uid).localeCompare(uid)<0)createWatchPeer(uid,true).catch(()=>{});
      if(p[uid]?.audio&&(!previousPresence[uid]?.audio||!state.watchRtc.remoteVoiceStreams.get(uid)?.getAudioTracks?.().some(t=>t.readyState==='live'&&!t.muted)))scheduleWatchVoiceRepair(uid);
    }
    updateWatchVoiceConnectionLabel();
    for(const uid of [...state.watchRtc.peers.keys()])if(!p[uid])removeWatchPeer(uid);
    const localSharing=!!state.watchRtc.screenStream?.getVideoTracks?.().some(t=>t.readyState==='live');
    for(const uid of ids){
      updateWatchPeerScreenButton(uid);
      // Uma mudança qualquer na presença não é motivo para derrubar o stream.
      const arrived=!previousPresence[uid],voiceJoined=!!p[uid]?.audio&&!previousPresence[uid]?.audio;
      if(localSharing&&(arrived||voiceJoined)){
        setTimeout(()=>{if(state.watchRtc.screenStream?.getVideoTracks?.().some(t=>t.readyState==='live'))syncLocalScreenToPeer(uid,'late-join').catch(()=>{})},450);
      }
      const screenStarted=!!p[uid]?.screen&&!previousPresence[uid]?.screen;
      if((arrived||screenStarted)&&state.watchRtc.screenSharers.has(uid)){
        [400,4800,11500].forEach((delay,idx)=>setTimeout(()=>{
          if(state.watchRtc.screenSharers.has(uid)&&!watchRemoteScreenFlowing(uid))requestWatchScreenFrom(uid,idx>0).catch(()=>{});
        },delay));
      }
    }
    const remoteSharingUid=ids.find(uid=>state.watchRtc.screenSharers.has(uid));
    const remoteScreenReady=remoteSharingUid?watchRemoteHasScreen(remoteSharingUid,watchScreenStreamFor(remoteSharingUid)):false;
    if(remoteSharingUid&&!remoteScreenReady)setWatchRtcStatus('Recebendo compartilhamento de tela...','warn');
    else if(remoteSharingUid&&remoteScreenReady)setWatchRtcStatus(`${watchPeerName(remoteSharingUid)} está transmitindo`,'ok');
    else if(ids.length&&!Array.from(state.watchRtc.peers.values()).some(pc=>pc.connectionState==='connected'))setWatchRtcStatus('Conectando mídia...','warn');else setWatchRtcStatus('Aguardando outras pessoas','');
    for(const [uid,person] of Object.entries(p)){const card=ensureWatchCallCard(uid),statusText=person.screen?(person.screenKind==='file'?`Transmitindo ${person.screenLabel||'filme local'}`:'Compartilhando tela'):person.audio?(person.muted?'Na voz • microfone silenciado':'Na chamada de voz'):'Na sala';if(card){card.querySelector('strong').textContent=watchPeerName(uid)+(uid===state.user.uid?' (você)':'');card.querySelector('small').textContent=statusText;card.querySelector('img').src=person.avatar||state.watchRoom?.members?.[uid]?.avatar||DEFAULT_AVATAR}const member=$('watchMemberList')?.querySelector(`[data-watch-member-uid="${CSS.escape(uid)}"] .watch-member-status`);if(member)member.textContent=statusText}
    refreshWatchScreenStage();
    for(const uid of ids){if(state.watchRtc.screenSharers.has(uid))setTimeout(()=>{
      if(!state.watchRtc.screenSharers.has(uid)||watchRemoteHasScreen(uid,watchScreenStreamFor(uid)))return;
      const pc=state.watchRtc.peers.get(uid),st=pc?.connectionState||pc?.iceConnectionState||'';
      if(['failed','disconnected','closed'].includes(st))setWatchRtcStatus('A rede bloqueou a transmissão P2P. Tente a mesma rede Wi-Fi ou configure TURN.','warn');
      else if(watchRemoteHasScreen(uid,watchScreenStreamFor(uid)))setWatchRtcStatus('Transmissão recebida; aguardando quadros do vídeo...','warn');
    },3000)}
  })
}
let watchRtcSessionPending=null;
async function ensureWatchRtcSession(){
  if(state.watchRtc.joined)return true;
  if(!state.user||!state.watchCode)return false;
  const room=state.watchCode,uid=state.user.uid,epoch=state.watchRtc.signalEpoch||0;
  if(watchRtcSessionPending){
    if(watchRtcSessionPending.room===room&&watchRtcSessionPending.uid===uid&&watchRtcSessionPending.epoch===epoch)return watchRtcSessionPending.promise;
    await watchRtcSessionPending.promise;return ensureWatchRtcSession();
  }
  const pending={room,uid,epoch,promise:null};watchRtcSessionPending=pending;
  pending.promise=(async()=>{
    const current=()=>state.watchCode===room&&state.user?.uid===uid&&(state.watchRtc.signalEpoch||0)===epoch;
    try{
      await loadRtcConfig();if(!current())return false;
      const presenceRef=ref(db,`watchVoice/${room}/${uid}`);
      await set(presenceRef,{uid,name:displayName(),avatar:avatarFor(),joinedAt:Date.now(),audio:false,screen:false});
      if(!current()){await remove(presenceRef).catch(()=>{});return false}
      try{state.watchRtc.disconnectRef=onDisconnect(presenceRef);await state.watchRtc.disconnectRef.remove()}catch{}
      if(!current()){await remove(presenceRef).catch(()=>{});return false}
      state.watchRtc.joined=true;
      watchWatchRtcInbox();watchWatchPresence();setWatchRtcStatus('Preparando conexão...','warn');watchVoiceUi();return true;
    }catch(e){if(current()){state.watchRtc.joined=false;toast(permissionMessage(e,'Não foi possível iniciar a chamada.'))}return false}
    finally{if(watchRtcSessionPending===pending)watchRtcSessionPending=null}
  })();
  return pending.promise;
}
let watchVoiceJoinPending=null;
async function joinWatchVoice(options={}){
  if(watchVoiceJoinPending)return watchVoiceJoinPending;
  watchVoiceJoinPending=joinWatchVoiceAttempt(options).finally(()=>{watchVoiceJoinPending=null});
  return watchVoiceJoinPending;
}
async function joinWatchVoiceAttempt({automatic=false}={}){
  if(state.watchRtc.audioJoined){
    // A presença pode ter expirado enquanto o microfone permaneceu aberto.
    // Não informamos ao bridge que a chamada está pronta antes do RTDB confirmar.
    try{await update(ref(db,`watchVoice/${state.watchCode}/${state.user.uid}`),{audio:true,muted:!state.watchRtc.micEnabled});return true}
    catch(e){console.warn('[WATCH VOICE] Sem confirmação de presença:',e);toast(permissionMessage(e,'Não foi possível confirmar a chamada no Firebase.'));return false}
  }
  if(!await ensureWatchRtcSession())return false;
  const voiceRoom=state.watchCode,voiceEpoch=state.watchRtc.captureEpoch;
  try{
    const existing=state.watchRtc.localStream;const stream=existing?.getAudioTracks?.().some(t=>t.readyState==='live')?existing:await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
    if(voiceRoom!==state.watchCode||voiceEpoch!==state.watchRtc.captureEpoch||!state.watchRtc.joined){stream.getTracks().forEach(t=>t.stop());return false}
    if(existing&&existing!==stream)existing.getTracks?.().forEach(t=>{try{t.stop()}catch{}});state.watchRtc.localStream=stream;state.watchRtc.micEnabled=true;
    const track=stream.getAudioTracks()[0];
    track.onended=()=>{if(state.watchRtc.localStream===stream)leaveWatchAudio(true).catch(()=>{})};
    setAudioMode(navigator,true);
    await update(ref(db,`watchVoice/${state.watchCode}/${state.user.uid}`),{audio:true,muted:false});
    state.watchRtc.audioJoined=true;listWatchMicrophones().catch(()=>{});
    for(const uid of Object.keys(state.watchRtc.presence||{}))if(uid!==state.user.uid)scheduleWatchVoiceRepair(uid);
    resumeWatchIncomingAudio().catch(()=>{});
    // A transmissão P2P pode negociar depois; não bloqueie a música esperando ICE.
    for(const [uid,pc] of state.watchRtc.peers){
      const sender=watchPcSender(pc,'audio','voice');if(sender)await sender.replaceTrack(track).catch(()=>{});
      if(pc.signalingState==='stable'&&String(state.user.uid).localeCompare(uid)<0)negotiateWatchPeer(uid,{reason:'audio-join'}).catch(e=>console.warn('[WATCH VOICE] Negociação:',e));
      scheduleWatchVoiceRepair(uid);
    }
    $$('.watch-call-card').forEach(card=>{const uid=String(card.dataset.watchPeer||'');applyWatchPeerMute(uid,card);const a=card.querySelector('audio');a?.play?.().catch(()=>{})});watchVoiceUi();if(!automatic)toast('Você entrou na voz.');return true
  }catch(e){state.watchRtc.localStream?.getTracks?.().forEach(t=>t.stop());state.watchRtc.localStream=null;state.watchRtc.audioJoined=false;setAudioMode(navigator,false);watchVoiceUi();if(automatic)setWatchRtcStatus('Toque em “Entrar na voz” para liberar o microfone.','warn');else toast(e?.name==='NotAllowedError'?'Permissão do microfone negada.':permissionMessage(e,'Não foi possível confirmar a voz no Firebase.'));return false}
}
function toggleWatchMic(){const track=state.watchRtc.localStream?.getAudioTracks?.()[0];if(!track)return;track.enabled=!track.enabled;state.watchRtc.micEnabled=track.enabled;update(ref(db,`watchVoice/${state.watchCode}/${state.user.uid}`),{muted:!track.enabled}).catch(()=>{});watchVoiceUi()}
async function leaveWatchAudio(silent=false){
  state.watchRtc.captureEpoch=(state.watchRtc.captureEpoch||0)+1;
  state.watchRtc.localStream?.getTracks?.().forEach(t=>t.stop());state.watchRtc.localStream=null;setAudioMode(navigator,false);state.watchRtc.audioJoined=false;state.watchRtc.micEnabled=true;
  for(const uid of [...watchVoiceRepairTimers.keys()])stopWatchVoiceRepair(uid);
  for(const pc of state.watchRtc.peers.values()){const sender=watchPcSender(pc,'audio','voice');if(sender)await sender.replaceTrack(null).catch(()=>{})}
  if(state.watchCode&&state.user)await update(ref(db,`watchVoice/${state.watchCode}/${state.user.uid}`),{audio:false}).catch(()=>{});
  $$('.watch-call-card audio').forEach(a=>a.muted=true);destroyWatchMusicPlayback();watchVoiceUi();if(!silent)toast('Você saiu da voz.')
}
function cleanupWatchLocalFilePlayer(){
  const rtc=state.watchRtc,v=rtc.localFileVideo,url=rtc.localFileUrl;
  if(v){try{v.onended=null;v.onvolumechange=null;v.pause()}catch{}try{v.removeAttribute('src');v.load?.()}catch{}try{v.remove()}catch{}}
  try{rtc.localFileAudioSource?.disconnect?.()}catch{}
  try{rtc.localFileAudioGain?.disconnect?.()}catch{}
  try{rtc.localFileAudioLimiter?.disconnect?.()}catch{}
  try{rtc.localFileAudioDest?.disconnect?.()}catch{}
  try{rtc.localFileAudioCtx?.close?.()}catch{}
  if(url)try{URL.revokeObjectURL(url)}catch{}
  rtc.localFileVideo=null;rtc.localFileUrl='';rtc.localFileName='';rtc.localFileAudioCtx=null;rtc.localFileAudioSource=null;rtc.localFileAudioDest=null;rtc.localFileAudioGain=null;rtc.localFileAudioLimiter=null;refreshWatchVolumeUi()
}
async function buildWatchLocalFileStream(video,captured,preparedCtx=null){
  const videoTrack=captured?.getVideoTracks?.().find(t=>t.readyState==='live');
  if(!videoTrack)throw new Error('O navegador não liberou a faixa de vídeo para transmissão.');
  let audioTrack=captured?.getAudioTracks?.().find(t=>t.readyState==='live')||null;
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(AudioCtx){
    let ctx=preparedCtx;
    try{
      if(!ctx||ctx.state==='closed')ctx=new AudioCtx({latencyHint:'playback'});
      const source=ctx.createMediaElementSource(video),dest=ctx.createMediaStreamDestination(),txGain=ctx.createGain(),limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-5;limiter.knee.value=8;limiter.ratio.value=12;limiter.attack.value=.003;limiter.release.value=.22;txGain.gain.value=clampWatchVolume(state.watchRtc.localFileTransmitGainPct,50,300)/100;
      source.connect(ctx.destination);source.connect(txGain);txGain.connect(limiter);limiter.connect(dest);
      await ctx.resume?.().catch(()=>{});
      const routed=dest.stream.getAudioTracks?.().find(t=>t.readyState==='live')||dest.stream.getAudioTracks?.()[0]||null;
      if(routed){audioTrack=routed;state.watchRtc.localFileAudioCtx=ctx;state.watchRtc.localFileAudioSource=source;state.watchRtc.localFileAudioDest=dest;state.watchRtc.localFileAudioGain=txGain;state.watchRtc.localFileAudioLimiter=limiter;applyWatchTransmitGain()}
      else try{await ctx.close?.()}catch{}
    }catch(e){console.warn('[WATCH LOCAL AUDIO]',e);if(ctx&&ctx!==state.watchRtc.localFileAudioCtx)try{await ctx.close?.()}catch{}}
  }
  const out=new MediaStream();out.addTrack(videoTrack);if(audioTrack){audioTrack.enabled=true;try{audioTrack.contentHint='music'}catch{}out.addTrack(audioTrack)}
  return {stream:out,videoTrack,audioTrack}
}
async function stopWatchPublishedStream({clearLocalMedia=true,silent=false}={}){
  document.body.classList.remove('watch-pseudo-fullscreen');clearWatchFullscreenUiTimer();$('watchScreenStage')?.classList.remove('watch-fullscreen-ui-hidden');updateWatchFullscreenButton();
  const rtc=state.watchRtc,source=rtc.screenSource,old=rtc.screenStream;
  const ownerUid=String(state.user?.uid||'');
  for(const peerUid of [...rtc.screenOutPeers.keys()]){sendWatchRtc(peerUid,{type:'screen_stop',ownerUid}).catch(()=>{});closeWatchDedicatedScreen(rtc.screenOutPeers,peerUid)}
  rtc.screenOutCandidates.clear();rtc.screenOfferAt.clear();rtc.screenOfferLocks.clear();
  rtc.screenStream=null;rtc.screenSource='';
  if(old)old.getTracks().forEach(t=>{t.onended=null;try{t.stop()}catch{}});
  for(const [uid,pc] of rtc.peers){
    const videoSender=watchPcSender(pc,'video');if(videoSender)await videoSender.replaceTrack(null);
    const screenAudioSender=watchPcSender(pc,'audio','screen');if(screenAudioSender)await screenAudioSender.replaceTrack(null);
    if(pc.signalingState==='stable')await negotiateWatchPeer(uid,{reason:'screen-stop'}).catch(()=>{})
  }
  rtc.screenSharers.delete(String(state.user?.uid||''));rtc.activeScreenUid=null;
  if(source==='file')cleanupWatchLocalFilePlayer();
  if(state.watchCode&&state.user)await update(ref(db,`watchVoice/${state.watchCode}/${state.user.uid}`),{screen:false,screenAt:null,screenAudio:false,screenKind:null,screenLabel:null}).catch(()=>{});
  if(source==='file'&&clearLocalMedia&&state.watchCode&&isWatchHost())await set(ref(db,`watchRooms/${state.watchCode}/media`),{url:'',type:'',playing:false,position:0,updatedAt:Date.now()}).catch(()=>{});
  if(!silent)setWatchRtcStatus(source==='file'?'Filme do dispositivo encerrado':'Compartilhamento encerrado','');
  refreshWatchScreenStage();refreshWatchVolumeUi();watchVoiceUi()
}
async function startWatchLocalFile(file){
  if(!isWatchHost())return toast('Somente o host pode transmitir um filme do dispositivo.');
  if(!file)return;
  if(!String(file.type||'').startsWith('video/'))return toast('Escolha um arquivo de vídeo. MP4 (H.264/AAC) costuma ter a melhor compatibilidade.',6000);
  if(!HTMLMediaElement.prototype.captureStream&&!HTMLMediaElement.prototype.mozCaptureStream)return toast('Seu navegador não permite transmitir um vídeo local diretamente. Use Chrome/Edge no computador ou “Compartilhar tela”.',7000);
  const AudioCtx=window.AudioContext||window.webkitAudioContext;let preparedAudioCtx=null;
  if(AudioCtx){try{preparedAudioCtx=new AudioCtx({latencyHint:'playback'});preparedAudioCtx.resume?.().catch(()=>{})}catch{preparedAudioCtx=null}}
  if(!await ensureWatchRtcSession()){try{await preparedAudioCtx?.close?.()}catch{}return}
  if(state.watchRtc.screenStream)await stopWatchPublishedStream({clearLocalMedia:true,silent:true});
  const stage=$('watchMediaStage');if(!stage)return;
  cleanupWatchLocalFilePlayer();
  const objectUrl=URL.createObjectURL(file),v=document.createElement('video');
  v.className='watch-video watch-local-file-video';v.src=objectUrl;v.controls=true;v.playsInline=true;v.preload='auto';v.autoplay=false;
  stage.innerHTML='';stage.appendChild(v);delete stage.dataset.url;stage.hidden=false;
  state.watchRtc.localFileVideo=v;state.watchRtc.localFileUrl=objectUrl;state.watchRtc.localFileName=file.name||'Filme do dispositivo';
  await set(ref(db,`watchRooms/${state.watchCode}/media`),{url:'',type:'local',label:state.watchRtc.localFileName,playing:false,position:0,updatedAt:Date.now()}).catch(()=>{});
  try{
    await new Promise((resolve,reject)=>{if(v.readyState>=2)return resolve();const ok=()=>{cleanup();resolve()},bad=()=>{cleanup();reject(new Error('O navegador não conseguiu abrir este formato de vídeo.'))},cleanup=()=>{v.removeEventListener('canplay',ok);v.removeEventListener('error',bad)};v.addEventListener('canplay',ok,{once:true});v.addEventListener('error',bad,{once:true})});
    await v.play();
    const capture=(v.captureStream?.()||v.mozCaptureStream?.());
    const built=await buildWatchLocalFileStream(v,capture,preparedAudioCtx);preparedAudioCtx=null;
    const {stream:publishStream,videoTrack,audioTrack}=built;
    try{videoTrack.contentHint='motion'}catch{}
    state.watchRtc.screenStream=publishStream;state.watchRtc.screenSource='file';state.watchRtc.activeScreenUid=String(state.user.uid);state.watchRtc.screenSharers.add(String(state.user.uid));
    await update(ref(db,`watchVoice/${state.watchCode}/${state.user.uid}`),{screen:true,screenAt:Date.now(),screenAudio:!!audioTrack,screenKind:'file',screenLabel:state.watchRtc.localFileName});
    await update(ref(db,`watchRooms/${state.watchCode}/media`),{playing:true,updatedAt:Date.now()}).catch(()=>{});
    const ids=Object.keys(state.watchRtc.presence||{}).filter(uid=>uid!==state.user.uid);
    for(const uid of ids){
      let pc=state.watchRtc.peers.get(uid);if(!pc)pc=await createWatchPeer(uid,false);
      await syncLocalScreenToPeer(uid,'local-file-start').catch(()=>{});
      [900,2400,5000].forEach((delay,idx)=>setTimeout(()=>{if(state.watchRtc.screenSource==='file'&&state.watchRtc.screenStream?.getVideoTracks?.().some(t=>t.readyState==='live'))syncLocalScreenToPeer(uid,`local-file-retry-${idx+1}`).catch(()=>{})},delay))
    }
    v.addEventListener('play',()=>{if(isWatchHost()&&state.watchRtc.screenSource==='file')update(ref(db,`watchRooms/${state.watchCode}/media`),{playing:true,updatedAt:Date.now()}).catch(()=>{})});
    v.addEventListener('pause',()=>{if(isWatchHost()&&state.watchRtc.screenSource==='file'&&!v.ended)update(ref(db,`watchRooms/${state.watchCode}/media`),{playing:false,updatedAt:Date.now()}).catch(()=>{})});
    v.onended=()=>stopWatchPublishedStream({clearLocalMedia:false,silent:true}).then(()=>set(ref(db,`watchRooms/${state.watchCode}/media`),{url:'',type:'',playing:false,position:0,updatedAt:Date.now()}).catch(()=>{})).then(()=>toast('Filme finalizado.')).catch(()=>{});
    videoTrack.onended=()=>{if(state.watchRtc.screenSource==='file'&&!v.ended)stopWatchPublishedStream().catch(()=>{})};
    setWatchRtcStatus(audioTrack?'Filme do dispositivo transmitindo com áudio':'Filme transmitindo sem faixa de áudio','ok');refreshWatchScreenStage();refreshWatchVolumeUi();watchVoiceUi();toast(`Transmitindo “${state.watchRtc.localFileName}” para a sala.`)
  }catch(e){try{await preparedAudioCtx?.close?.()}catch{}await stopWatchPublishedStream({clearLocalMedia:true,silent:true}).catch(()=>{});toast(e?.message||'Não foi possível transmitir este vídeo.',7000)}
}
async function toggleWatchScreen(){
  if(!state.user||!state.watchCode)return toast('Entre numa sala primeiro.');

  if(state.watchRtc.screenStream){await stopWatchPublishedStream();return}

  if(!navigator.mediaDevices?.getDisplayMedia)return toast('Este navegador não oferece captura de tela. Você pode assistir aqui e compartilhar pelo Chrome ou Edge no computador.');
  if(!await ensureWatchRtcSession())return;

  try{
    setWatchRtcStatus('Escolha a tela ou janela para compartilhar...','warn');

    // audio:true solicita o áudio da aba/tela quando o navegador/SO oferece suporte.
    // Em Chrome/Edge, ao compartilhar uma aba, marque "Compartilhar áudio".
    const stream=await navigator.mediaDevices.getDisplayMedia({
      video:{frameRate:{ideal:24,max:30},width:{ideal:1280,max:1920},height:{ideal:720,max:1080}},
      audio:{suppressLocalAudioPlayback:false},
      systemAudio:'include',
      windowAudio:'system',
      surfaceSwitching:'include'
    });

    const videoTrack=stream.getVideoTracks()[0];
    try{if(videoTrack)videoTrack.contentHint='motion'}catch{}
    const screenAudioTrack=stream.getAudioTracks()[0]||null;
    if(screenAudioTrack){screenAudioTrack.enabled=true;try{screenAudioTrack.contentHint='music'}catch{}}
    if(!videoTrack)throw new Error('Nenhuma tela selecionada.');

    state.watchRtc.screenStream=stream;state.watchRtc.screenSource='screen';
    state.watchRtc.activeScreenUid=String(state.user.uid);
    state.watchRtc.screenSharers.add(String(state.user.uid));

    await update(ref(db,`watchVoice/${state.watchCode}/${state.user.uid}`),{
      screen:true,screenAt:Date.now(),screenAudio:!!screenAudioTrack
    });

    const ids=Object.keys(state.watchRtc.presence||{}).filter(uid=>uid!==state.user.uid);
    for(const uid of ids){
      let pc=state.watchRtc.peers.get(uid);if(!pc)pc=await createWatchPeer(uid,false);
      await syncLocalScreenToPeer(uid,'screen-start').catch(()=>{})
    }

    videoTrack.onended=()=>{if(state.watchRtc.screenStream===stream)stopWatchPublishedStream().catch(()=>{})};
    if(screenAudioTrack)screenAudioTrack.onended=()=>refreshWatchScreenStage();

    setWatchRtcStatus(screenAudioTrack?'Tela e áudio sendo compartilhados':'Tela compartilhada sem áudio','ok');
    refreshWatchScreenStage();watchVoiceUi();

    if(screenAudioTrack)toast('Tela + áudio compartilhados com a sala.');
    else toast('Tela compartilhada. Para transmitir som, no seletor do navegador marque “Compartilhar áudio”.',6000)
  }catch(e){
    state.watchRtc.screenStream=null;state.watchRtc.screenSource='';state.watchRtc.screenSharers.delete(String(state.user?.uid||''));
    if(state.watchCode&&state.user)await update(ref(db,`watchVoice/${state.watchCode}/${state.user.uid}`),{screen:false,screenAt:null,screenAudio:false}).catch(()=>{});
    setWatchRtcStatus('Compartilhamento não iniciado','');
    if(e?.name!=='NotAllowedError')toast(`Não foi possível compartilhar a tela${e?.message?`: ${e.message}`:'.'}`);
    watchVoiceUi()
  }
}
function watchFullscreenIsActive(){const stage=$('watchScreenStage');return !!stage&&(document.fullscreenElement===stage||document.webkitFullscreenElement===stage||document.body.classList.contains('watch-pseudo-fullscreen'))}
function clearWatchFullscreenUiTimer(){if(state.watchRtc.fullscreenUiTimer){clearTimeout(state.watchRtc.fullscreenUiTimer);state.watchRtc.fullscreenUiTimer=null}}
function showWatchFullscreenUi(autoHide=true){
  const stage=$('watchScreenStage');if(!stage)return;stage.classList.remove('watch-fullscreen-ui-hidden');clearWatchFullscreenUiTimer();
  if(autoHide&&watchFullscreenIsActive())state.watchRtc.fullscreenUiTimer=setTimeout(()=>{if(watchFullscreenIsActive())stage.classList.add('watch-fullscreen-ui-hidden')},2800)
}
function updateWatchFullscreenButton(){
  const btn=$('watchScreenFullscreenBtn'),stage=$('watchScreenStage');if(btn)btn.textContent=watchFullscreenIsActive()?'Sair da tela cheia':'Tela cheia';
  if(!watchFullscreenIsActive()){stage?.classList.remove('watch-fullscreen-ui-hidden');clearWatchFullscreenUiTimer()}else showWatchFullscreenUi(true)
}
async function fullscreenWatchScreen(){
  const stage=$('watchScreenStage'),video=$('watchScreenVideo');if(!stage||stage.hidden)return toast('Nenhuma transmissão está disponível.');
  try{
    if(document.body.classList.contains('watch-pseudo-fullscreen')){document.body.classList.remove('watch-pseudo-fullscreen');updateWatchFullscreenButton();return}
    const nativeActive=document.fullscreenElement===stage||document.webkitFullscreenElement===stage;
    if(nativeActive){
      if(document.exitFullscreen)await document.exitFullscreen();
      else if(document.webkitExitFullscreen)document.webkitExitFullscreen();
      updateWatchFullscreenButton();return
    }
    if(stage.requestFullscreen){await stage.requestFullscreen();updateWatchFullscreenButton();return}
    if(stage.webkitRequestFullscreen){stage.webkitRequestFullscreen();updateWatchFullscreenButton();return}
    if(video?.webkitEnterFullscreen){
      const hadControls=video.controls;video.controls=true;
      const restore=()=>{video.controls=hadControls;updateWatchFullscreenButton()};
      video.addEventListener('webkitendfullscreen',restore,{once:true});
      video.webkitEnterFullscreen();return
    }
    document.body.classList.add('watch-pseudo-fullscreen');updateWatchFullscreenButton()
  }catch{
    document.body.classList.add('watch-pseudo-fullscreen');updateWatchFullscreenButton()
  }
}
document.addEventListener('fullscreenchange',updateWatchFullscreenButton);
document.addEventListener('webkitfullscreenchange',updateWatchFullscreenButton);
$('watchScreenSoundBtn')?.addEventListener('click',async()=>{
  showWatchFullscreenUi(true);const audio=$('watchScreenAudio'),turnOn=state.watchRtc.screenSoundMuted||audio?.paused;state.watchRtc.screenSoundMuted=!turnOn;
  const graph=applyWatchScreenVolume({resume:turnOn});refreshWatchScreenStage();
  if(turnOn&&audio?.srcObject){try{audio.muted=false;audio.volume=1;await graph?.ctx?.resume?.();await audio.play();state.watchRtc.screenSoundMuted=false;applyWatchScreenVolume();refreshWatchScreenStage();toast(`Som ativado em ${Math.round(state.watchRtc.screenVolume)}%.`)}catch{state.watchRtc.screenSoundMuted=true;applyWatchScreenVolume();refreshWatchScreenStage();toast('Toque novamente em Som para liberar o áudio da transmissão.')}}
});
$('watchScreenVolumeRange')?.addEventListener('input',async e=>{showWatchFullscreenUi(true);state.watchRtc.screenVolume=clampWatchVolume(e.target.value,0,300);if(state.watchRtc.screenVolume>0)state.watchRtc.screenSoundMuted=false;const graph=applyWatchScreenVolume({resume:true});const audio=$('watchScreenAudio');try{await graph?.ctx?.resume?.();if(audio?.srcObject){audio.muted=false;await audio.play()}}catch{};refreshWatchScreenStage()});
$('watchTransmitVolumeRange')?.addEventListener('input',e=>{state.watchRtc.localFileTransmitGainPct=clampWatchVolume(e.target.value,50,300);applyWatchTransmitGain()});
refreshWatchVolumeUi();
const watchFsStage=$('watchScreenStage');
['pointermove','pointerdown','touchstart'].forEach(type=>watchFsStage?.addEventListener(type,()=>{if(watchFullscreenIsActive())showWatchFullscreenUi(true)},{passive:true}));
async function leaveWatchVoice(silent=false){
  state.watchRtc.signalEpoch=(state.watchRtc.signalEpoch||0)+1;state.watchRtc.captureEpoch=(state.watchRtc.captureEpoch||0)+1;
  document.body.classList.remove('watch-pseudo-fullscreen');clearWatchFullscreenUiTimer();$('watchScreenStage')?.classList.remove('watch-fullscreen-ui-hidden');updateWatchFullscreenButton();
  if(!state.watchRtc.joined&&!state.watchRtc.localStream&&!state.watchRtc.peers.size&&!state.watchRtc.screenOutPeers.size&&!state.watchRtc.screenInPeers.size)return;
  const code=state.watchCode,uid=state.user?.uid;
  try{state.watchRtc.presenceUnsub?.()}catch{}try{state.watchRtc.inboxUnsub?.()}catch{}try{await state.watchRtc.disconnectRef?.cancel?.()}catch{}
  state.watchRtc.presenceUnsub=null;state.watchRtc.inboxUnsub=null;state.watchRtc.disconnectRef=null;
  for(const uid of [...watchVoiceRepairTimers.keys()])stopWatchVoiceRepair(uid);
  for(const pc of state.watchRtc.peers.values()){try{pc.close()}catch{}}
  for(const pc of state.watchRtc.screenOutPeers.values()){try{pc.close()}catch{}}for(const pc of state.watchRtc.screenInPeers.values()){try{pc.close()}catch{}}
  state.watchRtc.peers.clear();state.watchRtc.screenOutPeers.clear();state.watchRtc.screenInPeers.clear();state.watchRtc.remoteStreams.clear();state.watchRtc.remoteVoiceStreams.clear();state.watchRtc.remoteScreenStreams.clear();state.watchRtc.localStream?.getTracks?.().forEach(t=>t.stop());state.watchRtc.screenStream?.getTracks?.().forEach(t=>t.stop());
  setAudioMode(navigator,false);cleanupWatchLocalFilePlayer();state.watchRtc.localStream=null;state.watchRtc.screenStream=null;state.watchRtc.screenSource='';state.watchRtc.joined=false;state.watchRtc.audioJoined=false;state.watchRtc.activeScreenUid=null;state.watchRtc.micEnabled=true;state.watchRtc.autoVoiceCode='';state.watchRtc.autoVoicePending=false;state.watchRtc.mutedPeers.clear();
  state.watchRtc.processed.clear();state.watchRtc.pendingCandidates.clear();state.watchRtc.screenOutCandidates.clear();state.watchRtc.screenInCandidates.clear();state.watchRtc.screenOfferAt.clear();state.watchRtc.screenOfferLocks.clear();state.watchRtc.screenSharers.clear();state.watchRtc.presence={};state.watchRtc.screenRetry.clear();state.watchRtc.makingOffer.clear();
  if(code&&uid){await remove(ref(db,`watchVoice/${code}/${uid}`)).catch(()=>{});await remove(ref(db,`watchRtc/${code}/${uid}`)).catch(()=>{})}
  for(const uid of [...watchPeerAudioGraphs.keys()])releaseWatchPeerAudioGraph(uid);try{watchPeerAudioCtx?.close?.()}catch{}watchPeerAudioCtx=null;if($('watchRemoteMedia'))$('watchRemoteMedia').innerHTML='';if($('watchVoiceCount'))$('watchVoiceCount').textContent='0';
  destroyWatchMusicPlayback();refreshWatchScreenStage();watchVoiceUi();if(!silent)toast('Você saiu da chamada.')
}
$('watchJoinVoiceBtn')?.addEventListener('click',joinWatchVoice);
$('watchMicBtn')?.addEventListener('click',toggleWatchMic);
$('watchShareBtn')?.addEventListener('click',toggleWatchScreen);
$('watchScreenFullscreenBtn')?.addEventListener('click',fullscreenWatchScreen);
$('watchLeaveVoiceBtn')?.addEventListener('click',()=>leaveWatchAudio(false));
watchVoiceUi();

// RPG
$('createRoomOpen').addEventListener('click',()=>openModal('createRoomModal'));$('refreshRoomsBtn').addEventListener('click',loadMyRooms);$('joinRoomForm').addEventListener('submit',async ev=>{ev.preventDefault();const code=$('joinRoomCode').value.trim().toUpperCase();if(code)await joinRoom(code)});$('createRoomForm').addEventListener('submit',createRoom);$('leaveTableView').addEventListener('click',closeTableView);$('exitRoomBtn').addEventListener('click',exitRoom);$('copyInviteBtn').addEventListener('click',copyInvite);$('characterBtn').addEventListener('click',openCharacter);$('characterForm').addEventListener('submit',saveCharacter);$('editSceneBtn').addEventListener('click',()=>{if(!isRoomOwner())return toast('Só o mestre pode editar a cena.');const s=state.room?.scene||{};$('sceneTitleInput').value=s.title||'';$('sceneDescriptionInput').value=s.description||'';$('sceneImageInput').value=s.image||'';openModal('sceneModal')});$('sceneForm').addEventListener('submit',saveScene);$('saveRulesBtn').addEventListener('click',saveRules);$('rollInitiativeBtn').addEventListener('click',rollInitiative);$('clearInitiativeBtn')?.addEventListener('click',clearInitiative);$('chatForm').addEventListener('submit',sendChat);$('customRollForm').addEventListener('submit',ev=>{ev.preventDefault();rollDice($('customRollInput').value.trim())});$$('[data-die]').forEach(btn=>btn.addEventListener('click',()=>rollDice(`1d${btn.dataset.die}`)));$$('[data-table-tab]').forEach(btn=>btn.addEventListener('click',()=>{const tab=btn.dataset.tableTab;$$('[data-table-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tableTab===tab));$$('[data-table-pane]').forEach(p=>p.classList.toggle('active',p.dataset.tablePane===tab))}));
async function uniqueRoomCode(){for(let i=0;i<8;i++){const c=randomCode();const s=await withTimeout(get(ref(db,`rpgRooms/${c}`)),8000,'DB_TIMEOUT');if(!s.exists())return c}throw new Error('Não foi possível gerar o código.')}
async function createRoom(ev){ev.preventDefault();if(!state.user)return;try{const code=await uniqueRoomCode();const now=nowIso();const name=$('roomNameInput').value.trim();const room={meta:{code,name,system:$('roomSystemInput').value,privacy:'invite',ownerUid:state.user.uid,createdAt:now},scene:{title:'A aventura começa aqui',description:'',image:''},rules:'',members:{[state.user.uid]:{uid:state.user.uid,name:displayName(),avatar:avatarFor(),role:'Mestre',joinedAt:now}}};await withTimeout(set(ref(db,`rpgRooms/${code}`),room),15000,'DB_TIMEOUT');await set(ref(db,`rpgUserRooms/${state.user.uid}/${code}`),{code,name,system:room.meta.system,role:'Mestre',joinedAt:now});closeModal('createRoomModal');$('createRoomForm').reset();await openRoom(code)}catch(e){toast(profileDataError(e),6000)}}
async function loadMyRooms(){if(!state.user)return;const wrap=$('myRooms');wrap.innerHTML='<div class="loading-line">Carregando...</div>';try{const s=await withTimeout(get(ref(db,`rpgUserRooms/${state.user.uid}`)),10000,'DB_TIMEOUT');wrap.innerHTML='';const rooms=s.exists()?Object.values(s.val()):[];$('homeRpgRecent').textContent=rooms.length?`${rooms.length} mesa${rooms.length===1?'':'s'}`:'Suas mesas';if(!rooms.length){wrap.innerHTML='<div class="empty-state small">Nenhuma mesa.</div>';return}rooms.sort((a,b)=>String(b.joinedAt||'').localeCompare(String(a.joinedAt||''))).forEach(r=>{const item=document.createElement('div');item.className='room-item';const c=document.createElement('div');const st=document.createElement('strong');st.textContent=r.name||r.code;const sm=document.createElement('small');sm.textContent=`${r.system||'Livre'} • ${r.code}`;c.append(st,sm);const acts=document.createElement('div');acts.className='room-item-actions';const b=document.createElement('button');b.className='btn';b.textContent='Entrar';b.onclick=()=>openRoom(r.code);acts.appendChild(b);if(r.role==='Mestre'){const del=document.createElement('button');del.className='btn danger-ghost';del.textContent='Apagar';del.onclick=()=>deleteRoomFromLobby(r.code,r.name);acts.appendChild(del)}item.append(c,acts);wrap.appendChild(item)})}catch(e){wrap.innerHTML=`<div class="empty-state small">${escText(profileDataError(e))}</div>`}}
async function deleteRoomFromLobby(code,name='Mesa'){
  if(!state.user||!code)return;if(!confirm(`Apagar "${name||code}" para todos?`))return;
  try{const snap=await get(ref(db,`rpgRooms/${code}`));if(!snap.exists()){await remove(ref(db,`rpgUserRooms/${state.user.uid}/${code}`));return loadMyRooms()}const room=snap.val();if(room.meta?.ownerUid!==state.user.uid)throw new Error('Só o mestre pode apagar esta mesa.');const members=room.members||{};await Promise.all(Object.keys(members).map(uid=>remove(ref(db,`rpgUserRooms/${uid}/${code}`)).catch(()=>{})));await remove(ref(db,`rpgRooms/${code}`));await remove(ref(db,`rpgVoice/${code}`)).catch(()=>{});await remove(ref(db,`rpgRtc/${code}`)).catch(()=>{});toast('Mesa apagada.');loadMyRooms()}catch(e){toast(permissionMessage(e,e.message||'Não foi possível apagar a mesa.'),6000)}
}
async function joinRoom(code){if(!state.user)return;code=String(code||'').toUpperCase();try{const s=await withTimeout(get(ref(db,`rpgRooms/${code}`)),10000,'DB_TIMEOUT');if(!s.exists())return toast('Mesa não encontrada.');const room=s.val();const member={uid:state.user.uid,name:displayName(),avatar:avatarFor(),role:room.meta?.ownerUid===state.user.uid?'Mestre':'Jogador',joinedAt:nowIso()};await withTimeout(set(ref(db,`rpgRooms/${code}/members/${state.user.uid}`),member),15000,'DB_TIMEOUT');await set(ref(db,`rpgUserRooms/${state.user.uid}/${code}`),{code,name:room.meta?.name||code,system:room.meta?.system||'Livre',role:member.role,joinedAt:nowIso()});$('joinRoomCode').value='';await openRoom(code)}catch(e){toast(permissionMessage(e,'Não foi possível entrar na mesa.'),6000)}}
function clearRoomSubscriptions(){clearUnsubs(state.roomUnsubs)}
async function openRoom(code){clearRoomSubscriptions();state.roomCode=code;$('rpgLobby').hidden=true;$('rpgTable').hidden=false;const unsub=onValue(ref(db,`rpgRooms/${code}`),s=>{if(!s.exists()){toast('Essa mesa não existe mais.');closeTableView();return}state.room=s.val();renderRoom()},e=>toast(permissionMessage(e),6000));state.roomUnsubs.push(unsub);navigate('rpg')}
function closeTableView(){leaveVoice(true).catch(()=>{});clearRoomSubscriptions();state.roomCode=null;state.room=null;$('rpgTable').hidden=true;$('rpgLobby').hidden=false;loadMyRooms()}
async function exitRoom(){if(!state.user||!state.roomCode)return;const code=state.roomCode;try{if(isRoomOwner()){if(!confirm('Excluir esta mesa para todos?'))return;const members=state.room?.members||{};await Promise.all(Object.keys(members).map(uid=>remove(ref(db,`rpgUserRooms/${uid}/${code}`)).catch(()=>{})));await remove(ref(db,`rpgRooms/${code}`))}else{await remove(ref(db,`rpgRooms/${code}/members/${state.user.uid}`));await remove(ref(db,`rpgUserRooms/${state.user.uid}/${code}`))}closeTableView()}catch(e){toast(permissionMessage(e),6000)}}
function isRoomOwner(){return !!state.user&&state.room?.meta?.ownerUid===state.user.uid}
function roomCharacter(uid=state.user?.uid){return state.room?.characters?.[uid]||null}
function rpgDisplayName(uid=state.user?.uid){
  const ch=roomCharacter(uid),member=state.room?.members?.[uid];
  return ch?.playerName||ch?.name||member?.name||state.directory?.[uid]?.nome||'Jogador'
}
function rpgAvatar(uid=state.user?.uid){
  const ch=roomCharacter(uid),member=state.room?.members?.[uid];
  return ch?.playerAvatar||member?.avatar||state.directory?.[uid]?.avatar||DEFAULT_AVATAR
}

const RPG_SYSTEMS={
  'D&D 5e':{mode:'d20',summary:'Testes: d20 + modificador. Vantagem/desvantagem rola 2d20 e mantém o maior/menor. Iniciativa usa Destreza.',stats:['str','dex','con','int','wis','cha']},
  'Tormenta 20':{mode:'d20',summary:'Testes: d20 + bônus. O painel usa atributos e um bônus de perícia informado pelo jogador. Iniciativa usa o modificador de iniciativa.',stats:['for','des','con','int','sab','car']},
  'Ordem Paranormal':{mode:'pool',summary:'Teste de atributo: role uma quantidade de d20 igual ao atributo e mantenha o maior; atributo 0 rola 2d20 e mantém o menor. Some o bônus de perícia.',stats:['agi','for','int','pre','vig']},
  'Call of Cthulhu':{mode:'d100',summary:'Teste percentual: d100 <= valor. Difícil usa metade; extremo usa um quinto. Ordem de combate usa DEX como referência.',stats:['str','con','siz','dex','app','int','pow','edu','luck']},
  'Livre':{mode:'free',summary:'Rolagens livres. O mestre define a interpretação.',stats:[]},
  'Outro':{mode:'free',summary:'Rolagens livres. Registre as regras específicas da mesa na aba Regras.',stats:[]}
};
const RPG_LABELS={str:'FOR',dex:'DES',con:'CON',int:'INT',wis:'SAB',cha:'CAR',for:'FOR',des:'DES',sab:'SAB',car:'CAR',agi:'AGI',pre:'PRE',vig:'VIG',siz:'TAM',app:'APA',pow:'POD',edu:'EDU',luck:'SORTE'};
function rpgSystemKey(){const s=String(state.room?.meta?.system||'Livre');return RPG_SYSTEMS[s]?s:'Outro'}
function abilityMod(score){return Math.floor((Number(score||10)-10)/2)}
function currentCharacter(){return state.room?.characters?.[state.user?.uid]||{}}
function renderCharacterSystemFields(ch=currentCharacter()){
  const box=$('characterSystemFields');if(!box)return;box.innerHTML='';const system=rpgSystemKey(),def=RPG_SYSTEMS[system],stats=ch.systemStats||{};
  if(!def.stats.length){box.innerHTML='<small class="muted">Este sistema usa a ficha livre acima.</small>';return}
  const title=document.createElement('div');title.className='character-system-title';title.innerHTML=`<strong>${escText(system)}</strong><small>Atributos usados pelo assistente de rolagem</small>`;box.appendChild(title);
  const grid=document.createElement('div');grid.className='character-stat-grid';
  for(const key of def.stats){const label=document.createElement('label');label.textContent=RPG_LABELS[key]||key.toUpperCase();const input=document.createElement('input');input.type='number';input.dataset.rpgStat=key;input.min=system==='Call of Cthulhu'?'1':system==='Tormenta 20'?'-5':'0';input.max=system==='Call of Cthulhu'?'99':system==='Ordem Paranormal'?'5':system==='Tormenta 20'?'20':'30';input.value=stats[key]??(system==='Call of Cthulhu'?50:system==='Ordem Paranormal'?1:system==='Tormenta 20'?0:10);label.appendChild(input);grid.appendChild(label)}
  box.appendChild(grid);
  const extras=document.createElement('div');extras.className='character-stat-grid extras';
  if(system==='D&D 5e'){extras.innerHTML=`<label>Bônus de proficiência<input type="number" data-rpg-extra="proficiency" min="2" max="9" value="${Number(stats.proficiency||2)}"></label>`}
  if(system==='Tormenta 20'){extras.innerHTML=`<label>Iniciativa<input type="number" data-rpg-extra="initiative" min="-20" max="50" value="${Number(stats.initiative||0)}"></label><label>PM atual<input type="number" data-rpg-extra="pm" min="0" value="${Number(stats.pm||0)}"></label><label>PM máximo<input type="number" data-rpg-extra="maxPm" min="0" value="${Number(stats.maxPm||0)}"></label>`}
  if(system==='Ordem Paranormal'){extras.innerHTML=`<label>Bônus de perícia<input type="number" data-rpg-extra="skillBonus" min="0" max="30" step="5" value="${Number(stats.skillBonus||0)}"></label>`}
  if(extras.children.length)box.appendChild(extras)
}
function collectCharacterSystemStats(){const out={};$$('[data-rpg-stat]').forEach(i=>out[i.dataset.rpgStat]=Number(i.value||0));$$('[data-rpg-extra]').forEach(i=>out[i.dataset.rpgExtra]=Number(i.value||0));return out}
function rollD20(mode='normal'){const a=secureInt(20),b=secureInt(20);return mode==='adv'?Math.max(a,b):mode==='dis'?Math.min(a,b):a}
function ordemPool(attr){const n=Number(attr||0);if(n<=0){const a=secureInt(20),b=secureInt(20);return{rolls:[a,b],kept:Math.min(a,b)}}const rolls=Array.from({length:Math.min(5,n)},()=>secureInt(20));return{rolls,kept:Math.max(...rolls)}}
async function pushSystemRoll(label,total,detail,formula){if(!state.user||!state.roomCode)return;try{await push(ref(db,`rpgRooms/${state.roomCode}/rolls`),{uid:state.user.uid,name:rpgDisplayName(),formula:formula||label,total,detail,label,system:rpgSystemKey(),at:nowIso()})}catch(e){toast(permissionMessage(e),6000)}}
async function rpgSystemCheck(key,mode='normal'){
  const system=rpgSystemKey(),ch=currentCharacter(),s=ch.systemStats||{};
  if(system==='D&D 5e'){const score=Number(s[key]??10),mod=abilityMod(score),die=rollD20(mode),total=die+mod;return pushSystemRoll(`${RPG_LABELS[key]} ${mode==='adv'?'(vantagem)':mode==='dis'?'(desvantagem)':''}`,total,`d20 ${die} ${mod>=0?'+':''}${mod}`,`1d20${mod>=0?'+':''}${mod}`)}
  if(system==='Tormenta 20'){const mod=Number(s[key]??0),die=secureInt(20),total=die+mod;return pushSystemRoll(RPG_LABELS[key],total,`d20 ${die} ${mod>=0?'+':''}${mod}`,`1d20${mod>=0?'+':''}${mod}`)}
  if(system==='Ordem Paranormal'){const r=ordemPool(Number(s[key]??1)),bonus=Number(s.skillBonus||0),total=r.kept+bonus;return pushSystemRoll(RPG_LABELS[key],total,`${r.rolls.join(', ')} → ${r.kept}${bonus?` + ${bonus}`:''}`,`${Math.max(1,Number(s[key]||1))}d20 keep`)}
  if(system==='Call of Cthulhu'){const target=Number(s[key]??50),roll=secureInt(100),level=roll<=Math.floor(target/5)?'Extremo':roll<=Math.floor(target/2)?'Difícil':roll<=target?'Sucesso':'Falha';return pushSystemRoll(`${RPG_LABELS[key]} • ${level}`,roll,`Alvo ${target}%`,`1d100 <= ${target}`)}
  return rollDice('1d20')
}
function renderRpgSystemTools(){
  const box=$('rpgSystemActions'),system=rpgSystemKey(),def=RPG_SYSTEMS[system]||RPG_SYSTEMS.Outro;if(!box)return;box.innerHTML='';$('rpgSystemTitle').textContent=system;$('rpgSystemMode').textContent=def.mode==='d100'?'Percentual':def.mode==='pool'?'Pool de d20':def.mode==='d20'?'d20':'Livre';$('rpgSystemSummary').textContent=def.summary;
  const ch=currentCharacter(),stats=ch.systemStats||{};
  if(!def.stats.length){const b=document.createElement('button');b.type='button';b.className='mini-btn';b.textContent='Rolar d20';b.onclick=()=>rollDice('1d20');box.appendChild(b);return}
  for(const key of def.stats){const b=document.createElement('button');b.type='button';b.className='mini-btn rpg-stat-roll';b.textContent=RPG_LABELS[key]||key.toUpperCase();b.onclick=()=>rpgSystemCheck(key,'normal');box.appendChild(b)}
  if(system==='D&D 5e'){const adv=document.createElement('button');adv.type='button';adv.className='mini-btn';adv.textContent='Vantagem DES';adv.onclick=()=>rpgSystemCheck('dex','adv');const dis=document.createElement('button');dis.type='button';dis.className='mini-btn';dis.textContent='Desvantagem DES';dis.onclick=()=>rpgSystemCheck('dex','dis');box.append(adv,dis)}
}

function renderRoom(){
  const r=state.room||{};$('tableRoomName').textContent=r.meta?.name||'Mesa';$('tableSystem').textContent=r.meta?.system||'Livre';$('tableCode').textContent=state.roomCode||'';
  renderMembers(r.members||{},r.characters||{});renderInitiative(r.initiative||{});renderScene(r.scene||{});renderRolls(r.rolls||{});renderChat(r.messages||{});renderRpgSystemTools();
  $('roomRules').value=r.rules||'';$('roomRules').readOnly=!isRoomOwner();$('saveRulesBtn').hidden=!isRoomOwner();$('editSceneBtn').hidden=!isRoomOwner();if($('clearInitiativeBtn'))$('clearInitiativeBtn').hidden=!isRoomOwner();
  const mine=r.characters?.[state.user?.uid];
  if(mine)fillCharacterForm(mine);
  else if(state.user&&state.roomCode){
    const key=`gremory:rpgProfilePrompt:${state.roomCode}:${state.user.uid}`;
    if(!sessionStorage.getItem(key)){sessionStorage.setItem(key,'1');setTimeout(()=>{fillCharacterForm({});openModal('characterModal');toast('Crie seu perfil desta mesa. Ele não altera sua conta Gremory.',4500)},350)}
  }
}
function renderMembers(members,chars){
  const wrap=$('memberList');wrap.innerHTML='';const list=Object.values(members);$('memberCount').textContent=String(list.length);
  list.forEach(m=>{const ch=chars[m.uid]||{},row=document.createElement('div');row.className='member-item';const img=document.createElement('img');img.src=ch.playerAvatar||m.avatar||DEFAULT_AVATAR;const s=document.createElement('span');const st=document.createElement('strong');st.textContent=ch.playerName||m.name||'Jogador';const sm=document.createElement('small');sm.textContent=ch.name?`${ch.name}${ch.className?' • '+ch.className:''}${m.role==='Mestre'?' • Mestre':''}`:(m.role||'Jogador');s.append(st,sm);row.append(img,s);wrap.appendChild(row)})
}
function renderInitiative(obj){const wrap=$('initiativeList');wrap.innerHTML='';const rows=Object.values(obj).sort((a,b)=>Number(b.value)-Number(a.value));if(!rows.length){wrap.innerHTML='<div class="empty-state small">Sem iniciativa.</div>';return}rows.forEach(x=>{const d=document.createElement('div');d.className='initiative-item';const s=document.createElement('span');s.textContent=x.name||'Jogador';const b=document.createElement('b');b.textContent=String(x.value);d.append(s,b);wrap.appendChild(d)})}
function renderScene(scene){$('sceneTitle').textContent=scene.title||'A aventura começa aqui';$('sceneDescription').textContent=scene.description||'O mestre pode mudar a cena.';const img=$('sceneImage');if(scene.image){img.src=scene.image;img.hidden=false;$('scenePlaceholder').hidden=true}else{img.hidden=true;$('scenePlaceholder').hidden=false}}
function valuesRecent(obj,limit=20){return Object.entries(obj||{}).map(([id,v])=>({id,...v})).sort((a,b)=>String(a.at||'').localeCompare(String(b.at||''))).slice(-limit)}
function renderRolls(obj){const wrap=$('rollLog');wrap.innerHTML='';valuesRecent(obj,12).reverse().forEach(x=>{const d=document.createElement('div');d.className='roll-chip';const s=document.createElement('strong');s.textContent=`${x.formula} = ${x.total}`;const sm=document.createElement('small');sm.textContent=`${x.name||'Jogador'}${x.detail?' • '+x.detail:''}`;d.append(s,sm);wrap.appendChild(d)})}
function renderChat(obj){const wrap=$('chatList');const atBottom=wrap.scrollHeight-wrap.scrollTop-wrap.clientHeight<60;wrap.innerHTML='';valuesRecent(obj,80).forEach(m=>{const d=document.createElement('div');d.className='chat-msg'+(m.uid===state.user?.uid?' mine':'');const head=document.createElement('div');const st=document.createElement('strong');st.textContent=m.name||'Jogador';const t=document.createElement('time');t.textContent=shortDateTime(m.at).split(' ')[1]||'';head.append(st,t);const p=document.createElement('p');p.textContent=m.text||'';d.append(head,p);wrap.appendChild(d)});if(atBottom)wrap.scrollTop=wrap.scrollHeight}
async function sendChat(ev){ev.preventDefault();if(!state.user||!state.roomCode)return;const text=$('chatInput').value.trim();if(!text)return;$('chatInput').value='';try{await push(ref(db,`rpgRooms/${state.roomCode}/messages`),{uid:state.user.uid,name:rpgDisplayName(),text:text.slice(0,500),at:nowIso()})}catch(e){toast(permissionMessage(e),6000)}}
function secureInt(max){const b=new Uint32Array(1);crypto.getRandomValues(b);return(b[0]%max)+1}
function parseRoll(formula){const m=String(formula||'').toLowerCase().replace(/\s/g,'').match(/^(\d{1,2})d(4|6|8|10|12|20|100)([+-]\d{1,3})?$/);if(!m)return null;const count=Math.min(20,Number(m[1]));const sides=Number(m[2]);const mod=Number(m[3]||0);const rolls=Array.from({length:count},()=>secureInt(sides));return{formula:`${count}d${sides}${mod>0?'+'+mod:mod<0?mod:''}`,rolls,total:rolls.reduce((a,b)=>a+b,0)+mod}}
async function rollDice(formula){if(!state.user||!state.roomCode)return;const result=parseRoll(formula);if(!result)return toast('Use algo como 1d20 ou 2d6+3.');try{await push(ref(db,`rpgRooms/${state.roomCode}/rolls`),{uid:state.user.uid,name:rpgDisplayName(),...result,at:nowIso()})}catch(e){toast(permissionMessage(e),6000)}}
async function rollInitiative(){
  if(!state.user||!state.roomCode)return;const ch=currentCharacter(),system=rpgSystemKey(),s=ch.systemStats||{};let value=secureInt(20),detail='1d20';
  if(system==='D&D 5e'){const mod=abilityMod(Number(s.dex??10));value+=mod;detail=`1d20 ${mod>=0?'+':''}${mod}`}
  else if(system==='Tormenta 20'){const mod=Number(s.initiative||0);value+=mod;detail=`1d20 ${mod>=0?'+':''}${mod}`}
  else if(system==='Ordem Paranormal'){const r=ordemPool(Number(s.agi??1));value=r.kept+Number(s.skillBonus||0);detail=`AGI [${r.rolls.join(', ')}]`}
  else if(system==='Call of Cthulhu'){value=Number(s.dex||50);detail='Ordem por DEX'}
  const name=ch.name||rpgDisplayName();try{await set(ref(db,`rpgRooms/${state.roomCode}/initiative/${state.user.uid}`),{uid:state.user.uid,name,value,detail,system,at:nowIso()});toast(`Iniciativa: ${value}`)}catch(e){toast(permissionMessage(e),6000)}
}
async function clearInitiative(){if(!isRoomOwner()||!state.roomCode)return toast('Só o mestre pode limpar a iniciativa.');if(!confirm('Limpar toda a iniciativa desta cena?'))return;try{await remove(ref(db,`rpgRooms/${state.roomCode}/initiative`));toast('Iniciativa limpa.')}catch(e){toast(permissionMessage(e),6000)}}
function openCharacter(){if(!state.user||!state.roomCode)return;fillCharacterForm(state.room?.characters?.[state.user.uid]||{});openModal('characterModal')}
function fillCharacterForm(ch){if($('charAlias'))$('charAlias').value=ch.playerName||state.profile?.nome||displayName();if($('charAvatar'))$('charAvatar').value=ch.playerAvatar||avatarFor();$('charName').value=ch.name||'';$('charClass').value=ch.className||'';$('charLevel').value=ch.level||1;$('charHp').value=ch.hp??10;$('charMaxHp').value=ch.maxHp??10;$('charDefense').value=ch.defense??10;$('charNotes').value=ch.notes||'';renderCharacterSystemFields(ch)}
async function saveCharacter(ev){
  ev.preventDefault();if(!state.user||!state.roomCode)return;
  const playerName=$('charAlias').value.trim().slice(0,40),name=$('charName').value.trim().slice(0,50);
  if(!playerName||!name)return toast('Preencha seu nome na mesa e o nome do personagem.');
  const ch={playerName,playerAvatar:$('charAvatar').value.trim(),name,className:$('charClass').value.trim().slice(0,50),level:Math.max(1,Number($('charLevel').value||1)),hp:Math.max(0,Number($('charHp').value||0)),maxHp:Math.max(1,Number($('charMaxHp').value||1)),defense:Math.max(0,Number($('charDefense').value||0)),system:rpgSystemKey(),systemStats:collectCharacterSystemStats(),notes:$('charNotes').value.trim().slice(0,1000),updatedAt:nowIso()};
  try{await set(ref(db,`rpgRooms/${state.roomCode}/characters/${state.user.uid}`),ch);closeModal('characterModal');toast('Perfil desta mesa salvo.')}catch(e){toast(permissionMessage(e),6000)}
}
async function saveScene(ev){ev.preventDefault();if(!isRoomOwner()||!state.roomCode)return;try{await set(ref(db,`rpgRooms/${state.roomCode}/scene`),{title:$('sceneTitleInput').value.trim().slice(0,80)||'Aventura',description:$('sceneDescriptionInput').value.trim().slice(0,300),image:$('sceneImageInput').value.trim()});closeModal('sceneModal');toast('Cena atualizada.')}catch(e){toast(permissionMessage(e),6000)}}
async function saveRules(){if(!isRoomOwner()||!state.roomCode)return;try{await set(ref(db,`rpgRooms/${state.roomCode}/rules`),$('roomRules').value.slice(0,4000));toast('Regras salvas.')}catch(e){toast(permissionMessage(e),6000)}}
async function copyInvite(){if(!state.roomCode)return;const url=`${location.origin}${location.pathname}?rpg=${encodeURIComponent(state.roomCode)}#rpg`;try{await navigator.clipboard.writeText(url);toast('Convite copiado.')}catch{prompt('Copie o convite:',url)}}


// Voz + compartilhamento de tela (WebRTC P2P, Firebase apenas para sinalização)
async function loadRtcConfig(){try{
  const token=auth.currentUser?await auth.currentUser.getIdToken():'';
  const headers=token?{authorization:`Bearer ${token}`}:{ };
  const r=await fetch('/api/main?action=rtc_config',{cache:'no-store',headers});
  if(!r.ok)return;
  const j=await r.json();
  if(Array.isArray(j.iceServers)&&j.iceServers.length)RTC_CONFIG={iceServers:j.iceServers};
}catch{}}
loadRtcConfig();
function voiceUi(){
  const joined=state.rtc.joined;$('voiceStrip')?.classList.toggle('connected',joined);
  if($('voiceStatusText'))$('voiceStatusText').textContent=joined?'Conectado à sala':'Fora da chamada';
  if($('joinVoiceBtn'))$('joinVoiceBtn').hidden=joined;
  if($('toggleMicBtn')){$('toggleMicBtn').hidden=!joined;$('toggleMicBtn').textContent=state.rtc.micEnabled?'Silenciar microfone':'Ativar microfone'}
  if($('shareScreenBtn')){$('shareScreenBtn').hidden=!joined;$('shareScreenBtn').textContent=state.rtc.screenStream?'Parar compartilhamento':'Compartilhar tela'}
  if($('leaveVoiceBtn'))$('leaveVoiceBtn').hidden=!joined;
}
function peerLabel(uid){
  return roomCharacter(uid)?.playerName||state.room?.members?.[uid]?.name||state.friends?.[uid]?.nome||'Participante';
}
function ensureRemoteCard(uid){
  const grid=$('remoteMediaGrid');if(!grid)return null;
  let card=grid.querySelector(`[data-peer="${CSS.escape(uid)}"]`);
  if(!card){card=document.createElement('div');card.className='remote-media-card';card.dataset.peer=uid;const video=document.createElement('video');video.autoplay=true;video.playsInline=true;video.setAttribute('playsinline','');const label=document.createElement('span');label.className='remote-label';label.textContent=peerLabel(uid);card.append(video,label);grid.appendChild(card)}
  return card;
}
function attachRemoteStream(uid,stream){
  state.rtc.remoteStreams.set(uid,stream);const card=ensureRemoteCard(uid);const video=card?.querySelector('video');if(video&&video.srcObject!==stream)video.srcObject=stream;
}
function removeRemotePeer(uid){
  const pc=state.rtc.peers.get(uid);if(pc){try{pc.close()}catch{}state.rtc.peers.delete(uid)}
  state.rtc.remoteStreams.delete(uid);const card=$('remoteMediaGrid')?.querySelector(`[data-peer="${CSS.escape(uid)}"]`);if(card)card.remove();
}
async function sendRtc(targetUid,payload){
  if(!state.user||!state.roomCode)return;
  await push(ref(db,`rpgRtc/${state.roomCode}/${targetUid}`),{fromUid:state.user.uid,at:Date.now(),...payload});
}
async function createRtcPeer(peerUid,initiator=false){
  if(state.rtc.peers.has(peerUid))return state.rtc.peers.get(peerUid);
  const pc=new RTCPeerConnection(RTC_CONFIG);state.rtc.peers.set(peerUid,pc);
  const remote=new MediaStream();attachRemoteStream(peerUid,remote);
  for(const track of state.rtc.localStream?.getAudioTracks?.()||[])pc.addTrack(track,state.rtc.localStream);
  const videoTransceiver=pc.addTransceiver('video',{direction:'sendrecv'});
  pc.ontrack=ev=>{const stream=state.rtc.remoteStreams.get(peerUid)||remote;if(!stream.getTracks().some(t=>t.id===ev.track.id))stream.addTrack(ev.track);attachRemoteStream(peerUid,stream)};
  pc.onicecandidate=ev=>{if(ev.candidate)sendRtc(peerUid,{type:'candidate',candidate:ev.candidate.toJSON()}).catch(()=>{})};
  pc.onconnectionstatechange=()=>{if(['failed','closed','disconnected'].includes(pc.connectionState))setTimeout(()=>{if(pc.connectionState!=='connected')removeRemotePeer(peerUid)},1800)};
  if(state.rtc.screenStream?.getVideoTracks?.()[0])await videoTransceiver.sender.replaceTrack(state.rtc.screenStream.getVideoTracks()[0]);
  if(initiator){const offer=await pc.createOffer();await pc.setLocalDescription(offer);await sendRtc(peerUid,{type:'offer',sdp:offer.sdp})}
  return pc;
}
async function handleRtcMessage(id,msg){
  if(!msg||state.rtc.processed.has(id)||!state.rtc.joined||!state.user)return;
  state.rtc.processed.add(id);const from=String(msg.fromUid||'');if(!from||from===state.user.uid)return;
  try{
    const pc=await createRtcPeer(from,false);
    if(msg.type==='offer'){
      await pc.setRemoteDescription({type:'offer',sdp:msg.sdp});
      const answer=await pc.createAnswer();await pc.setLocalDescription(answer);await sendRtc(from,{type:'answer',sdp:answer.sdp});
    }else if(msg.type==='answer'){
      if(!pc.currentRemoteDescription)await pc.setRemoteDescription({type:'answer',sdp:msg.sdp});
    }else if(msg.type==='candidate'&&msg.candidate){
      try{await pc.addIceCandidate(msg.candidate)}catch{}
    }
  }finally{
    remove(ref(db,`rpgRtc/${state.roomCode}/${state.user.uid}/${id}`)).catch(()=>{});
  }
}
function watchRtcInbox(){
  if(!state.user||!state.roomCode)return;
  try{state.rtc.inboxUnsub?.()}catch{}
  state.rtc.inboxUnsub=onValue(ref(db,`rpgRtc/${state.roomCode}/${state.user.uid}`),s=>{
    const all=s.exists()?s.val():{};Object.entries(all).sort((a,b)=>(a[1]?.at||0)-(b[1]?.at||0)).forEach(([id,msg])=>handleRtcMessage(id,msg).catch(()=>{}));
  });
}
function watchVoicePresence(){
  if(!state.user||!state.roomCode)return;
  try{state.rtc.presenceUnsub?.()}catch{}
  state.rtc.presenceUnsub=onValue(ref(db,`rpgVoice/${state.roomCode}`),s=>{
    const present=s.exists()?s.val():{};const ids=Object.keys(present).filter(uid=>uid!==state.user.uid);
    for(const uid of ids){if(!state.rtc.peers.has(uid)&&state.user.uid.localeCompare(uid)<0)createRtcPeer(uid,true).catch(()=>{})}
    for(const uid of [...state.rtc.peers.keys()])if(!present[uid])removeRemotePeer(uid);
    if($('voiceStatusText'))$('voiceStatusText').textContent=`Na voz • ${ids.length+1} participante${ids.length?'s':''}`;
  },()=>{});
}
async function joinVoice(){
  if(state.rtc.joined)return;if(!state.user||!state.roomCode)return toast('Entre em uma mesa primeiro.');
  if(!navigator.mediaDevices?.getUserMedia)return toast('Seu navegador não oferece suporte à sala de voz.');
  try{
    await loadRtcConfig();
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
    state.rtc.localStream=stream;state.rtc.joined=true;state.rtc.micEnabled=true;state.rtc.processed.clear();
    const presenceRef=ref(db,`rpgVoice/${state.roomCode}/${state.user.uid}`);
    await set(presenceRef,{uid:state.user.uid,name:rpgDisplayName(),joinedAt:Date.now()});
    try{state.rtc.disconnectRef=onDisconnect(presenceRef);await state.rtc.disconnectRef.remove()}catch{}
    watchRtcInbox();watchVoicePresence();voiceUi();
  }catch(e){toast(e?.name==='NotAllowedError'?'Permita o acesso ao microfone para entrar na voz.':'Não foi possível abrir o microfone.')}
}
async function toggleMic(){
  if(!state.rtc.localStream)return;state.rtc.micEnabled=!state.rtc.micEnabled;state.rtc.localStream.getAudioTracks().forEach(t=>t.enabled=state.rtc.micEnabled);voiceUi()
}
async function toggleScreen(){
  if(!state.rtc.joined)return;
  if(state.rtc.screenStream){
    const tracks=state.rtc.screenStream.getTracks();tracks.forEach(t=>t.stop());state.rtc.screenStream=null;
    await Promise.all([...state.rtc.peers.values()].map(async pc=>{const sender=pc.getSenders().find(x=>x.track?.kind==='video')||pc.getTransceivers().find(t=>t.receiver?.track?.kind==='video')?.sender;if(sender)await sender.replaceTrack(null)}));
    voiceUi();return;
  }
  if(!navigator.mediaDevices?.getDisplayMedia)return toast('Compartilhamento de tela não é suportado neste navegador.');
  try{
    const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});state.rtc.screenStream=stream;const track=stream.getVideoTracks()[0];
    await Promise.all([...state.rtc.peers.values()].map(async pc=>{const tr=pc.getTransceivers().find(t=>t.receiver?.track?.kind==='video');if(tr)await tr.sender.replaceTrack(track)}));
    track.onended=()=>{if(state.rtc.screenStream)toggleScreen().catch(()=>{})};voiceUi()
  }catch(e){if(e?.name!=='NotAllowedError')toast('Não foi possível compartilhar a tela.')}
}
async function leaveVoice(silent=false){
  if(!state.rtc.joined&&!state.rtc.localStream&&!state.rtc.peers.size)return;
  const code=state.roomCode,uid=state.user?.uid;
  try{state.rtc.presenceUnsub?.()}catch{}try{state.rtc.inboxUnsub?.()}catch{}state.rtc.presenceUnsub=null;state.rtc.inboxUnsub=null;
  for(const pc of state.rtc.peers.values()){try{pc.close()}catch{}}state.rtc.peers.clear();state.rtc.remoteStreams.clear();
  state.rtc.localStream?.getTracks?.().forEach(t=>t.stop());state.rtc.screenStream?.getTracks?.().forEach(t=>t.stop());
  state.rtc.localStream=null;state.rtc.screenStream=null;state.rtc.joined=false;state.rtc.micEnabled=true;state.rtc.processed.clear();
  if(code&&uid){await remove(ref(db,`rpgVoice/${code}/${uid}`)).catch(()=>{});await remove(ref(db,`rpgRtc/${code}/${uid}`)).catch(()=>{})}
  if($('remoteMediaGrid'))$('remoteMediaGrid').innerHTML='';voiceUi();if(!silent)toast('Você saiu da sala de voz.');
}
$('joinVoiceBtn')?.addEventListener('click',joinVoice);
$('toggleMicBtn')?.addEventListener('click',toggleMic);
$('shareScreenBtn')?.addEventListener('click',toggleScreen);
$('leaveVoiceBtn')?.addEventListener('click',()=>leaveVoice(false));
window.addEventListener('beforeunload',()=>{if(state.rtc.joined&&state.user&&state.roomCode)remove(ref(db,`rpgVoice/${state.roomCode}/${state.user.uid}`)).catch(()=>{});if(state.watchRtc.joined&&state.user&&state.watchCode)remove(ref(db,`watchVoice/${state.watchCode}/${state.user.uid}`)).catch(()=>{})});
voiceUi();


let pdfLibPromise=null,pdfJsPromise=null;
async function getPdfLib(){if(!pdfLibPromise)pdfLibPromise=import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');return pdfLibPromise}
async function getPdfJs(){if(!pdfJsPromise)pdfJsPromise=import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs').then(m=>{m.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';return m});return pdfJsPromise}
function downloadBlob(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1200)}
async function fileBytes(file){return new Uint8Array(await file.arrayBuffer())}
async function busyButton(btn,work,label='Processando...'){if(!btn)return work();const old=btn.textContent;btn.disabled=true;btn.textContent=label;try{return await work()}finally{btn.disabled=false;btn.textContent=old}}
$('pdfMergeBtn')?.addEventListener('click',()=>busyButton($('pdfMergeBtn'),async()=>{const files=[...($('pdfMergeFiles')?.files||[])];if(files.length<2)return toast('Selecione pelo menos 2 PDFs.');try{const{PDFDocument}=await getPdfLib(),out=await PDFDocument.create();for(const f of files){const src=await PDFDocument.load(await fileBytes(f));const pages=await out.copyPages(src,src.getPageIndices());pages.forEach(pg=>out.addPage(pg))}downloadBlob(new Blob([await out.save()],{type:'application/pdf'}),'gremory-documento.pdf');toast('PDF pronto.')}catch(e){toast('Não consegui juntar os PDFs: '+e.message)}}));
$('imagesToPdfBtn')?.addEventListener('click',()=>busyButton($('imagesToPdfBtn'),async()=>{const files=[...($('imagesToPdfFiles')?.files||[])];if(!files.length)return toast('Selecione uma ou mais imagens.');try{const{PDFDocument}=await getPdfLib(),doc=await PDFDocument.create();for(const f of files){const bytes=await fileBytes(f),img=f.type==='image/png'?await doc.embedPng(bytes):await doc.embedJpg(bytes),page=doc.addPage([img.width,img.height]);page.drawImage(img,{x:0,y:0,width:img.width,height:img.height})}downloadBlob(new Blob([await doc.save()],{type:'application/pdf'}),'gremory-imagens.pdf');toast('PDF pronto.')}catch(e){toast('Não consegui criar o PDF: '+e.message)}}));
$('pdfEditBtn')?.addEventListener('click',()=>busyButton($('pdfEditBtn'),async()=>{const f=$('pdfEditFile')?.files?.[0];if(!f)return toast('Selecione um PDF.');try{const{PDFDocument,StandardFonts,rgb,degrees}=await getPdfLib(),doc=await PDFDocument.load(await fileBytes(f)),remove=String($('pdfRemovePages')?.value||'').split(',').map(x=>Number(x.trim())-1).filter(x=>Number.isInteger(x)&&x>=0&&x<doc.getPageCount()).sort((a,b)=>b-a);[...new Set(remove)].forEach(i=>doc.removePage(i));const txt=String($('pdfEditText')?.value||'').trim();if(txt){const font=await doc.embedFont(StandardFonts.HelveticaBold);for(const page of doc.getPages()){const{width,height}=page.getSize();page.drawText(txt,{x:Math.max(20,width*.08),y:height*.52,size:Math.max(18,Math.min(54,width/16)),font,color:rgb(.78,.78,.78),opacity:.22,rotate:degrees(-28)})}}downloadBlob(new Blob([await doc.save()],{type:'application/pdf'}),'gremory-editado.pdf');toast('PDF pronto.')}catch(e){toast('Não consegui editar o PDF: '+e.message)}}));
$('pdfToImageBtn')?.addEventListener('click',()=>busyButton($('pdfToImageBtn'),async()=>{const f=$('pdfToImageFile')?.files?.[0],box=$('pdfImageResults');if(!f)return toast('Selecione um PDF.');try{box.innerHTML='';const pdfjs=await getPdfJs(),pdf=await pdfjs.getDocument({data:await fileBytes(f)}).promise;for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),vp=page.getViewport({scale:1.8}),c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;const a=document.createElement('a');a.className='btn';a.textContent=`Página ${n}`;a.download=`gremory-pagina-${n}.png`;a.href=c.toDataURL('image/png');box.appendChild(a)}toast(`${pdf.numPages} página(s) pronta(s).`)}catch(e){box.innerHTML='';toast('Não consegui converter o PDF: '+e.message)}}));
$('pdfToTextBtn')?.addEventListener('click',()=>busyButton($('pdfToTextBtn'),async()=>{const f=$('pdfToImageFile')?.files?.[0];if(!f)return toast('Selecione um PDF.');try{const pdfjs=await getPdfJs(),pdf=await pdfjs.getDocument({data:await fileBytes(f)}).promise;const pages=[];for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),content=await page.getTextContent();pages.push(`--- Página ${n} ---\n`+content.items.map(x=>x.str).join(' '))}downloadBlob(new Blob([pages.join('\n\n')],{type:'text/plain;charset=utf-8'}),'gremory-texto.txt');toast('Texto extraído.')}catch(e){toast('Não consegui extrair o texto: '+e.message)}}));
$('openBotPdfBtn')?.addEventListener('click',()=>wa('/pdf'));

let fabricPromise=null,designCanvasApp=null,designStudioBoot=null,designSlides=[],designSlideIndex=0,pptxPromise=null;
function designUid(){return `slide_${Date.now()}_${Math.random().toString(36).slice(2,8)}`}
function emptyDesignSlide(size=String($('canvasPreset')?.value||'1280x720')){return{id:designUid(),name:`Slide ${designSlides.length+1}`,size,background:'#11131a',json:null,thumb:''}}
async function getFabric(){if(!fabricPromise)fabricPromise=import('https://cdn.jsdelivr.net/npm/fabric@7.0.0/+esm').then(m=>m.fabric||m.default||m);return fabricPromise}
function loadExternalScript(src){return new Promise((resolve,reject)=>{const old=[...document.scripts].find(s=>s.src===src);if(old){if(old.dataset.ready==='1')return resolve();old.addEventListener('load',resolve,{once:true});old.addEventListener('error',reject,{once:true});return}const s=document.createElement('script');s.src=src;s.async=true;s.onload=()=>{s.dataset.ready='1';resolve()};s.onerror=()=>reject(new Error('Não foi possível carregar o exportador.'));document.head.appendChild(s)})}
async function getPptx(){if(!pptxPromise)pptxPromise=loadExternalScript('https://cdn.jsdelivr.net/npm/pptxgenjs@4.0.1/dist/pptxgen.bundle.js').then(()=>window.PptxGenJS||window.pptxgenjs);const P=await pptxPromise;if(!P)throw new Error('Exportador PowerPoint indisponível.');return P}
function designDimensions(size){const [w,h]=String(size||'1280x720').split('x').map(Number);return{width:w||1280,height:h||720}}
function designActiveObject(){return designCanvasApp?.getActiveObject?.()||null}
function designSelectionName(obj){if(!obj)return'Nenhum elemento selecionado';if(obj.type==='textbox'||obj.type==='text'||obj.type==='i-text')return'Texto selecionado';if(obj.type==='image')return'Imagem selecionada';if(obj.type==='rect')return'Retângulo selecionado';if(obj.type==='circle')return'Círculo selecionado';return'Elemento selecionado'}
function syncDesignInspector(){const obj=designActiveObject();if($('designSelectionLabel'))$('designSelectionLabel').textContent=designSelectionName(obj);if(!obj)return;const fill=typeof obj.fill==='string'&&obj.fill.startsWith('#')?obj.fill:'#ffffff';if($('designObjectColor'))$('designObjectColor').value=fill;if($('designOpacity'))$('designOpacity').value=String(Math.round(Number(obj.opacity??1)*100));if('fontSize'in obj&&$('designFontSize'))$('designFontSize').value=String(Math.round(Number(obj.fontSize||48)));if('fontFamily'in obj&&$('designFontFamily'))$('designFontFamily').value=obj.fontFamily||'Arial';if('textAlign'in obj&&$('designTextAlign'))$('designTextAlign').value=obj.textAlign||'left'}
function fitDesignCanvas(){if(!designCanvasApp)return;const stage=$('designCanvasStage');if(!stage)return;const{width,height}=designDimensions(designSlides[designSlideIndex]?.size);const max=Math.max(280,Math.min(980,stage.clientWidth-34));const scale=Math.min(1,max/width,(Math.max(340,window.innerHeight*.66))/height);try{designCanvasApp.setDimensions({width:Math.round(width*scale),height:Math.round(height*scale)},{cssOnly:true})}catch{}if($('canvasSizeLabel'))$('canvasSizeLabel').textContent=`${width} × ${height}`}
async function saveCurrentDesignSlide(){if(!designCanvasApp||!designSlides[designSlideIndex])return;const slide=designSlides[designSlideIndex];slide.json=designCanvasApp.toJSON();slide.background=designCanvasApp.backgroundColor||'#11131a';try{slide.thumb=designCanvasApp.toDataURL({format:'png',multiplier:.16,quality:.65})}catch{}renderDesignSlideList()}
async function loadDesignSlide(index){if(!designCanvasApp||!designSlides[index])return;if(designSlides[designSlideIndex]&&designSlideIndex!==index)await saveCurrentDesignSlide();designSlideIndex=index;const slide=designSlides[index],{width,height}=designDimensions(slide.size);designCanvasApp.clear();designCanvasApp.setDimensions({width,height});designCanvasApp.backgroundColor=slide.background||'#11131a';if(slide.json)await designCanvasApp.loadFromJSON(slide.json);designCanvasApp.backgroundColor=slide.background||'#11131a';designCanvasApp.requestRenderAll();if($('canvasPreset'))$('canvasPreset').value=slide.size;if($('designBackgroundColor'))$('designBackgroundColor').value=slide.background||'#11131a';fitDesignCanvas();renderDesignSlideList();syncDesignInspector()}
function renderDesignSlideList(){const box=$('designSlideList');if(!box)return;box.innerHTML='';designSlides.forEach((slide,i)=>{slide.name=`Slide ${i+1}`;const b=document.createElement('button');b.type='button';b.className='design-slide-thumb'+(i===designSlideIndex?' active':'');b.innerHTML=slide.thumb?`<img src="${slide.thumb}" alt=""><span>${slide.name}</span>`:`<i></i><span>${slide.name}</span>`;b.onclick=()=>loadDesignSlide(i);box.appendChild(b)});if($('designSlideCount'))$('designSlideCount').textContent=String(designSlides.length)}
async function initGremoryDesignStudio(){
  if(designCanvasApp){fitDesignCanvas();return designCanvasApp}if(designStudioBoot)return designStudioBoot;
  designStudioBoot=(async()=>{const f=await getFabric(),canvasEl=$('designCanvas');if(!canvasEl)throw new Error('Editor indisponível.');designCanvasApp=new f.Canvas(canvasEl,{preserveObjectStacking:true,selection:true,backgroundColor:'#11131a'});designSlides=[emptyDesignSlide('1280x720')];designSlideIndex=0;designCanvasApp.on('selection:created',syncDesignInspector);designCanvasApp.on('selection:updated',syncDesignInspector);designCanvasApp.on('selection:cleared',syncDesignInspector);designCanvasApp.on('object:modified',()=>saveCurrentDesignSlide());await loadDesignSlide(0);return designCanvasApp})();return designStudioBoot
}
async function addDesignObject(kind){const c=await initGremoryDesignStudio(),f=await getFabric(),{width,height}=designDimensions(designSlides[designSlideIndex].size),common={left:width*.18,top:height*.24,cornerColor:'#ff647f',cornerStyle:'circle',transparentCorners:false,padding:4};let obj;if(kind==='title')obj=new f.Textbox('Seu título',{...common,width:width*.64,fontSize:Math.max(54,width*.06),fontWeight:800,fill:'#ffffff',fontFamily:'Arial',textAlign:'left'});else if(kind==='text')obj=new f.Textbox('Escreva aqui',{...common,width:width*.55,fontSize:Math.max(30,width*.032),fill:'#ffffff',fontFamily:'Arial',textAlign:'left'});else if(kind==='rect')obj=new f.Rect({...common,width:width*.28,height:height*.18,rx:24,ry:24,fill:'#d5455f'});else if(kind==='circle')obj=new f.Circle({...common,radius:Math.min(width,height)*.10,fill:'#d5455f'});if(!obj)return;c.add(obj);c.setActiveObject(obj);c.requestRenderAll();syncDesignInspector();await saveCurrentDesignSlide()}
$$('[data-design-add]').forEach(b=>b.addEventListener('click',()=>addDesignObject(b.dataset.designAdd)));
$('designAddImageBtn')?.addEventListener('click',()=>$('designImageInput')?.click());
$('designImageInput')?.addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const c=await initGremoryDesignStudio(),f=await getFabric(),url=URL.createObjectURL(file);const img=await f.FabricImage.fromURL(url);const{width,height}=designDimensions(designSlides[designSlideIndex].size);img.scaleToWidth(Math.min(width*.55,img.width||width*.55));img.set({left:width*.22,top:height*.18,cornerColor:'#ff647f',cornerStyle:'circle'});c.add(img);c.setActiveObject(img);c.requestRenderAll();URL.revokeObjectURL(url);await saveCurrentDesignSlide()}catch(err){toast(err.message||'Não foi possível adicionar a imagem.')}finally{e.target.value=''}});
$('designDuplicateObjectBtn')?.addEventListener('click',async()=>{const c=await initGremoryDesignStudio(),obj=designActiveObject();if(!obj)return toast('Selecione um elemento.');const copy=await obj.clone();copy.set({left:Number(obj.left||0)+28,top:Number(obj.top||0)+28});c.add(copy);c.setActiveObject(copy);c.requestRenderAll();await saveCurrentDesignSlide()});
$('designDeleteObjectBtn')?.addEventListener('click',async()=>{const c=await initGremoryDesignStudio(),obj=designActiveObject();if(!obj)return;c.remove(obj);c.requestRenderAll();await saveCurrentDesignSlide()});
$('designBringFrontBtn')?.addEventListener('click',async()=>{const c=await initGremoryDesignStudio(),obj=designActiveObject();if(!obj)return;if(c.bringObjectToFront)await c.bringObjectToFront(obj);else obj.bringToFront?.();c.requestRenderAll();await saveCurrentDesignSlide()});
$('designSendBackBtn')?.addEventListener('click',async()=>{const c=await initGremoryDesignStudio(),obj=designActiveObject();if(!obj)return;if(c.sendObjectToBack)await c.sendObjectToBack(obj);else obj.sendToBack?.();c.requestRenderAll();await saveCurrentDesignSlide()});
$('designObjectColor')?.addEventListener('input',async e=>{const obj=designActiveObject();if(!obj)return;obj.set('fill',e.target.value);designCanvasApp.requestRenderAll();await saveCurrentDesignSlide()});
$('designFontSize')?.addEventListener('input',async e=>{const obj=designActiveObject();if(!obj||!('fontSize'in obj))return;obj.set('fontSize',Math.max(10,Number(e.target.value||48)));designCanvasApp.requestRenderAll();await saveCurrentDesignSlide()});
$('designFontFamily')?.addEventListener('change',async e=>{const obj=designActiveObject();if(!obj||!('fontFamily'in obj))return;obj.set('fontFamily',e.target.value);designCanvasApp.requestRenderAll();await saveCurrentDesignSlide()});
$('designTextAlign')?.addEventListener('change',async e=>{const obj=designActiveObject();if(!obj||!('textAlign'in obj))return;obj.set('textAlign',e.target.value);designCanvasApp.requestRenderAll();await saveCurrentDesignSlide()});
$('designOpacity')?.addEventListener('input',async e=>{const obj=designActiveObject();if(!obj)return;obj.set('opacity',Math.max(.1,Math.min(1,Number(e.target.value||100)/100)));designCanvasApp.requestRenderAll();await saveCurrentDesignSlide()});
$('designBackgroundColor')?.addEventListener('input',async e=>{await initGremoryDesignStudio();designCanvasApp.backgroundColor=e.target.value;designCanvasApp.requestRenderAll();designSlides[designSlideIndex].background=e.target.value;await saveCurrentDesignSlide()});
$('canvasPreset')?.addEventListener('change',async e=>{await initGremoryDesignStudio();await saveCurrentDesignSlide();designSlides[designSlideIndex].size=e.target.value;const{width,height}=designDimensions(e.target.value);designCanvasApp.setDimensions({width,height});fitDesignCanvas();designCanvasApp.requestRenderAll();await saveCurrentDesignSlide()});
$('designAddSlideBtn')?.addEventListener('click',async()=>{await initGremoryDesignStudio();await saveCurrentDesignSlide();designSlides.push(emptyDesignSlide(designSlides[designSlideIndex]?.size||'1280x720'));await loadDesignSlide(designSlides.length-1)});
$('designDuplicateSlideBtn')?.addEventListener('click',async()=>{await initGremoryDesignStudio();await saveCurrentDesignSlide();const src=designSlides[designSlideIndex],copy={id:designUid(),name:'',size:src.size,background:src.background,json:structuredClone(src.json),thumb:src.thumb};designSlides.splice(designSlideIndex+1,0,copy);await loadDesignSlide(designSlideIndex+1)});
$('designDeleteSlideBtn')?.addEventListener('click',async()=>{await initGremoryDesignStudio();if(designSlides.length===1){designCanvasApp.clear();designCanvasApp.backgroundColor='#11131a';designSlides[0]=emptyDesignSlide(designSlides[0].size);designCanvasApp.requestRenderAll();return saveCurrentDesignSlide()}designSlides.splice(designSlideIndex,1);designSlideIndex=Math.max(0,Math.min(designSlideIndex,designSlides.length-1));await loadDesignSlide(designSlideIndex)});
$('designClearSlideBtn')?.addEventListener('click',async()=>{await initGremoryDesignStudio();designCanvasApp.remove(...designCanvasApp.getObjects());designCanvasApp.requestRenderAll();await saveCurrentDesignSlide()});
async function designSlideDataUrl(i){await loadDesignSlide(i);designCanvasApp.discardActiveObject();designCanvasApp.requestRenderAll();return designCanvasApp.toDataURL({format:'png',multiplier:1,quality:1})}
$('designExportPngBtn')?.addEventListener('click',()=>busyButton($('designExportPngBtn'),async()=>{await initGremoryDesignStudio();await saveCurrentDesignSlide();const url=await designSlideDataUrl(designSlideIndex),a=document.createElement('a');a.href=url;a.download=`gremory-slide-${designSlideIndex+1}.png`;a.click()},'Exportando...'));
$('designExportPdfBtn')?.addEventListener('click',()=>busyButton($('designExportPdfBtn'),async()=>{await initGremoryDesignStudio();await saveCurrentDesignSlide();const original=designSlideIndex,{PDFDocument}=await getPdfLib(),doc=await PDFDocument.create();for(let i=0;i<designSlides.length;i++){const url=await designSlideDataUrl(i),bytes=await fetch(url).then(r=>r.arrayBuffer()),img=await doc.embedPng(bytes),{width,height}=designDimensions(designSlides[i].size),page=doc.addPage([width,height]);page.drawImage(img,{x:0,y:0,width,height})}downloadBlob(new Blob([await doc.save()],{type:'application/pdf'}),'gremory-apresentacao.pdf');await loadDesignSlide(original);toast('Apresentação exportada em PDF.')},'Exportando...'));
$('designExportPptxBtn')?.addEventListener('click',()=>busyButton($('designExportPptxBtn'),async()=>{await initGremoryDesignStudio();await saveCurrentDesignSlide();const original=designSlideIndex,Pptx=await getPptx(),pptx=new Pptx(),first=designDimensions(designSlides[0].size),w=13.333,h=w*(first.height/first.width);pptx.defineLayout({name:'GREMORY',width:w,height:h});pptx.layout='GREMORY';pptx.author='Gremory';pptx.subject='Apresentação Gremory';for(let i=0;i<designSlides.length;i++){const data=await designSlideDataUrl(i),slide=pptx.addSlide();slide.background={color:'11131A'};slide.addImage({data,x:0,y:0,w,h})}await pptx.writeFile({fileName:'Gremory-apresentacao.pptx',compression:true});await loadDesignSlide(original);toast('PowerPoint exportado.')},'Exportando...'));
window.addEventListener('resize',()=>{if(designCanvasApp&&state.route==='studio')fitDesignCanvas()});
$('studioCanvasShortcut')?.addEventListener('click',()=>{$('canvasStudio')?.scrollIntoView({behavior:'smooth',block:'start'});initGremoryDesignStudio().catch(()=>{})});
$$('[data-studio-scroll]').forEach(btn=>btn.addEventListener('click',()=>$(btn.dataset.studioScroll)?.scrollIntoView({behavior:'smooth',block:'start'})));

// 21 e Forca PvP: lógica e sincronização 100% no Firebase do site.
function cardHtml(c){if(!c)return'';const red=c.s==='♥'||c.s==='♦';return `<i class="playing-card ${red?'red':''}"><b>${escText(c.r||'?')}</b><span>${escText(c.s||'')}</span></i>`}

// 21 PvP
$('blackjackCreateBtn')?.addEventListener('click',async()=>{const targetUid=$('blackjackFriendSelect')?.value;if(!targetUid)return toast('Escolha um amigo.');playGameSfx('select');try{await sendSiteGameChallenge('blackjack',targetUid,Number($('blackjackBetInput')?.value||0),{mode:$('blackjackMode')?.value})}catch(e){toast(permissionMessage(e,e.message))}});
function handleBlackjackIndex(obj){const rows=gameRows(obj),active=rows.find(x=>x.status==='active');if(active){if(state.blackjack.game?.id!==active.id){subscribeBlackjack(active.id);focusNewSiteGame('blackjack',active.id)}return}const finished=rows.find(x=>x.status==='finished');if(finished&&state.blackjack.game?.id!==finished.id)subscribeBlackjack(finished.id);else if(!finished)setBlackjackGame(null)}
function subscribeBlackjack(id){if(state.blackjack.unsub){try{state.blackjack.unsub()}catch{}}if(state.blackjack.privateUnsub){try{state.blackjack.privateUnsub()}catch{}}state.blackjack.private=null;state.blackjack.unsub=onValue(ref(db,`blackjackGames/${id}`),sn=>setBlackjackGame(sn.exists()?{id,...sn.val()}:null));if(state.user)state.blackjack.privateUnsub=onValue(ref(db,`blackjackPrivate/${id}/${state.user.uid}`),sn=>{state.blackjack.private=sn.exists()?sn.val():null;if(state.blackjack.game?.id===id)renderBlackjackGame(state.blackjack.game)})}
function blackjackCardLabel(c={}){return `${c.r||'?'}${c.s||''}`}
function blackjackHandLabel(p={}){const cards=Array.isArray(p.cards)?p.cards:[];return `${cards.map(blackjackCardLabel).join(' + ')||'—'} = ${Number(p.score||0)}`}
function blackjackResultReason(g,me,other){const my=Number(me.score||0),op=Number(other.score||0);if(me.busted&&other.busted)return `As duas mãos estouraram (${my} × ${op}).`;if(me.busted)return `Sua mão estourou com ${my}; ${other.name||'o adversário'} venceu com ${op}.`;if(other.busted)return `${other.name||'O adversário'} estourou com ${op}; sua mão venceu com ${my}.`;if(my===21&&op!==21)return `Você fechou 21 exato contra ${op}.`;if(op===21&&my!==21)return `${other.name||'O adversário'} fechou 21 exato contra ${my}.`;if(my===op)return `As duas mãos terminaram com ${my} pontos.`;const high=Math.max(my,op),low=Math.min(my,op);return `${high} venceu ${low} por ficar mais perto de 21 sem estourar.`}
function setBlackjackGame(g){
  const prev=state.blackjack.game;
  if(g?.status==='active'){
    if(!prev||prev.id!==g.id){playGameSfx('start');setTimeout(()=>playGameSfx('card'),80);if(g.turnUid===state.user?.uid)setTimeout(()=>playGameSfx('turn'),220)}
    else if(prev.status==='active'){
      const prevPlayers=prev.players||{},nextPlayers=g.players||{},ids=new Set([...Object.keys(prevPlayers),...Object.keys(nextPlayers)]);let cardsAdded=0,stoodNow=false;
      ids.forEach(uid=>{cardsAdded+=Math.max(0,Number(nextPlayers[uid]?.cardCount||0)-Number(prevPlayers[uid]?.cardCount||0));if(!prevPlayers[uid]?.stood&&nextPlayers[uid]?.stood)stoodNow=true});
      if(cardsAdded)playGameSfx('card');else if(stoodNow)playGameSfx('stand');
      if(prev.turnUid!==g.turnUid&&g.turnUid===state.user?.uid)setTimeout(()=>playGameSfx('turn'),100);
    }
  }
  state.blackjack.game=g;const panel=$('blackjackGamePanel'),lobby=$('blackjackLobby');
  if(!g||g.status!=='active'){
    if(panel)panel.hidden=true;if(lobby)lobby.hidden=false;
    const uid=state.user?.uid,exit=!!g&&g.finishReason==='exit'&&!!g.leftUid,iLeft=exit&&g.leftUid===uid,won=!!g&&g.winnerUid===uid,draw=!!g&&!g.winnerUid&&!exit;
    const leftName=exit?(g.players?.[g.leftUid]?.name||'O adversário'):'';
    if($('blackjackStatus'))$('blackjackStatus').textContent=exit?(iLeft?'Você saiu':'Vitória por desistência'):won?'Você venceu':g?(draw?'Empate':'Encerrada'):'Livre';
    if(g?.status==='finished'&&g.id&&state.blackjack.seenActiveIds.has(g.id)){
      state.blackjack.seenActiveIds.delete(g.id);
      if(exit){showGameResult({title:iLeft?'Você saiu do 21':'Vitória por desistência no 21!',text:iLeft?'A partida foi encerrada para os dois jogadores. Seu adversário venceu por desistência.':`${leftName} saiu da partida. Você venceu por desistência.`,win:!iLeft,neutral:false,icon:iLeft?'↩':'21'});return}
      const mePub=g.players?.[uid]||{},otherPub=Object.values(g.players||{}).find(x=>x.uid!==uid)||{},me={...mePub,...(g.revealedHands?.[uid]||{})},otherUid=otherPub.uid,other={...otherPub,...(g.revealedHands?.[otherUid]||{})};const reason=blackjackResultReason(g,me,other);const winner=draw?'Nenhuma mão venceu':won?`Mão vencedora: ${blackjackHandLabel(me)}`:`Mão vencedora: ${blackjackHandLabel(other)}`;const detail=`Sua mão: ${blackjackHandLabel(me)} • ${other.name||'Adversário'}: ${blackjackHandLabel(other)} • ${winner} • ${reason}${Number(g.wager?.amount||0)>0?` • Aposta: ₹${formatNumber(g.wager.amount)} cada`:''}`;showGameResult({title:draw?'Empate no 21!':won?'Você venceu no 21!':`${other.name||'Adversário'} venceu no 21`,text:detail,win:won,neutral:draw,icon:draw?'＝':won?'21':'✕'})
    }
    return;
  }
  state.blackjack.seenActiveIds.add(g.id);if(panel)panel.hidden=false;if(lobby)lobby.hidden=true;if($('blackjackStatus'))$('blackjackStatus').textContent=g.turnUid===state.user?.uid?'Sua vez':'Vez do amigo';renderBlackjackGame(g)
}
function renderBlackjackGame(g){
  const uid=state.user?.uid,mePub=g.players?.[uid]||{},otherPub=Object.values(g.players||{}).find(x=>x.uid!==uid)||{},mine=state.blackjack.private||{};if($('blackjackCard'))$('blackjackCard').dataset.mode=g.mode||'classic';if($('blackjackTitle'))$('blackjackTitle').textContent=`${mePub.name||'Você'} × ${otherPub.name||'Amigo'}${Number(g.wager?.amount||0)>0?` • ₹${formatNumber(g.wager.amount)} cada`:''}`;if($('blackjackTurnText'))$('blackjackTurnText').textContent=g.turnUid===uid?'Sua vez de jogar':`Vez de ${otherPub.name||'seu amigo'}`;if($('blackjackOpponentName'))$('blackjackOpponentName').textContent=otherPub.name||'Adversário';if($('blackjackPlayer'))$('blackjackPlayer').innerHTML=(mine.cards||[]).map(cardHtml).join('');if($('blackjackDealer'))$('blackjackDealer').innerHTML=Array.from({length:Number(otherPub.cardCount||0)},()=>'<span class="playing-card hidden-card">🂠</span>').join('');if($('blackjackPlayerScore'))$('blackjackPlayerScore').textContent=String(mine.score??'—');if($('blackjackDealerScore'))$('blackjackDealerScore').textContent='?';if($('blackjackMyState'))$('blackjackMyState').textContent=mine.busted?'Estourou':mine.stood?'Parou':'Jogando';if($('blackjackOpponentState'))$('blackjackOpponentState').textContent=otherPub.busted?'Estourou':otherPub.stood?'Parou':'Jogando';const myTurn=g.turnUid===uid&&g.status==='active'&&!mine.stood&&!mine.busted;if($('blackjackHitBtn'))$('blackjackHitBtn').disabled=!myTurn;if($('blackjackStandBtn'))$('blackjackStandBtn').disabled=!myTurn||!!mine.lockStand;
  {const c=$('blackjackCard');if(c){c.dataset.turn=g.turnUid===uid?'me':'op';c.dataset.status=g.status||'';c.dataset.result=g.status==='finished'?(g.winnerUid===uid?'win':g.winnerUid?'lose':'draw'):'';c.dataset.meName=mePub.name||'Você';c.dataset.opName=otherPub.name||'Adversário';c.dataset.bet=String(Number(g.wager?.amount||0));c.dataset.meCards=String((mine.cards||[]).length);c.dataset.opCards=String(Number(otherPub.cardCount||0))}}
  const specials=$('blackjackNightmareCards');if(specials){specials.hidden=g.mode!=='nightmare';specials.querySelectorAll('[data-nightmare-card]').forEach(button=>{const card=button.dataset.nightmareCard;button.disabled=!myTurn||!!mine.specialsUsed?.[card]||(card==='swap'&&(mine.cards||[]).length<3);button.classList.toggle('used',!!mine.specialsUsed?.[card]);});}
  if($('blackjackOmen'))$('blackjackOmen').textContent=mine.omen?`Seu Presságio: ${mine.omen}`:mine.shield?'Escudo preparado para proteger de um estouro.':mine.lockStand?'Você está sob efeito de Trava: compre uma carta.':'';
  const log=$('blackjackLog');if(log)log.innerHTML=Object.values(g.log||{}).slice(-10).reverse().map(x=>`<div>${escText(x.text||'')}</div>`).join('')||'<div>Partida iniciada.</div>'
}
function blackjackWinner(g){const rows=Object.values(g.players||{}),alive=rows.filter(p=>!p.busted),best=alive.length?Math.max(...alive.map(p=>Number(p.score||0))):-1,winners=alive.filter(p=>Number(p.score||0)===best);return winners.length===1?winners[0].uid:null}
async function directBlackjackMove(gameId,action){const uid=state.user?.uid;if(!uid)return;let reason='';const tx=await runTransaction(ref(db,`blackjackGames/${gameId}`),g=>{if(!g||g.status!=='active'){reason='Partida encerrada.';return}if(g.turnUid!==uid){reason='Aguarde sua vez.';return}const me=g.players?.[uid],otherUid=Object.keys(g.players||{}).find(x=>x!==uid),other=g.players?.[otherUid];if(!me||!other){reason='Partida inválida.';return}g.deck=Array.isArray(g.deck)?g.deck:[];if(action==='hit'){const card=g.deck.pop();if(!card){reason='O baralho acabou.';return}me.cards=[...(me.cards||[]),card];me.score=blackjackScore(me.cards);if(me.score>21)me.busted=true;if(me.score===21)me.stood=true;appendGameLog(g,`${me.name||'Jogador'} pediu uma carta.`)}else if(action==='stand'){me.stood=true;appendGameLog(g,`${me.name||'Jogador'} parou com ${me.score||0}.`)}else{reason='Jogada inválida.';return}g.updatedAt=Date.now();const meDone=me.stood||me.busted,otherDone=other.stood||other.busted;if(me.busted||(meDone&&otherDone)){g.status='finished';g.winnerUid=blackjackWinner(g);g.finishedAt=Date.now()}else if(!otherDone)g.turnUid=otherUid;else g.turnUid=uid;return g});if(!tx.committed){if(reason)throw new Error(reason);return}const final={id:gameId,...tx.snapshot.val()};if(final.status==='finished')await finishIndexes('blackjack',final)}
$('blackjackHitBtn')?.addEventListener('click',async()=>{const g=state.blackjack.game;if(!g)return;playGameSfx('select');try{await siteGameRequest('blackjack_move',{gameId:g.id,action:'hit'},20000,false)}catch(e){toast(permissionMessage(e,e.message))}});
$('blackjackStandBtn')?.addEventListener('click',async()=>{const g=state.blackjack.game;if(!g)return;playGameSfx('select');try{await siteGameRequest('blackjack_move',{gameId:g.id,action:'stand'},20000,false)}catch(e){toast(permissionMessage(e,e.message))}});
$('blackjackNightmareCards')?.addEventListener('click',async ev=>{const btn=ev.target.closest('[data-nightmare-card]'),g=state.blackjack.game;if(!btn||!g||btn.disabled)return;btn.disabled=true;try{await siteGameRequest('blackjack_move',{gameId:g.id,action:'special',special:btn.dataset.nightmareCard},20000,false)}catch(e){toast(permissionMessage(e,e.message))}finally{renderBlackjackGame(state.blackjack.game||g)}});
$('blackjackExitBtn')?.addEventListener('click',async()=>{const g=state.blackjack.game;if(!g)return;playGameSfx('reject');try{await siteGameRequest('blackjack_exit',{gameId:g.id},20000,false)}catch(e){toast(permissionMessage(e,e.message))}});

// Forca PvP
$('hangmanCreateBtn')?.addEventListener('click',async()=>{const targetUid=$('hangmanFriendSelect')?.value;if(!targetUid)return toast('Escolha um amigo.');playGameSfx('select');try{await sendSiteGameChallenge('hangman',targetUid,Number($('hangmanBetInput')?.value||0))}catch(e){toast(permissionMessage(e,e.message))}});
function handleHangmanIndex(obj){const rows=gameRows(obj),active=rows.find(x=>x.status==='active');if(active){if(state.hangman.game?.id!==active.id){subscribeHangman(active.id);focusNewSiteGame('hangman',active.id)}return}const finished=rows.find(x=>x.status==='finished');if(finished&&state.hangman.game?.id!==finished.id)subscribeHangman(finished.id);else if(!finished)setHangmanGame(null)}
function subscribeHangman(id){if(state.hangman.unsub){try{state.hangman.unsub()}catch{}}state.hangman.unsub=onValue(ref(db,`hangmanGames/${id}`),sn=>setHangmanGame(sn.exists()?{id,...sn.val()}:null))}
function setHangmanGame(g){
  const prev=state.hangman.game;
  if(g?.status==='active'){
    if(!prev||prev.id!==g.id){playGameSfx('start');if(g.turnUid===state.user?.uid)setTimeout(()=>playGameSfx('turn'),180)}
    else if(prev.status==='active'){
      const before=prev.guessed||{},after=g.guessed||{},fresh=Object.keys(after).find(k=>!before[k]);
      if(fresh)playGameSfx(after[fresh]==='hit'?'correct':'wrong');
      if(prev.turnUid!==g.turnUid&&g.turnUid===state.user?.uid)setTimeout(()=>playGameSfx('turn'),100);
    }
  }
  state.hangman.game=g;const panel=$('hangmanGamePanel'),lobby=$('hangmanLobby');
  if(!g||g.status!=='active'){
    if(panel)panel.hidden=true;if(lobby)lobby.hidden=false;
    const uid=state.user?.uid,exit=!!g&&g.finishReason==='exit'&&!!g.leftUid,iLeft=exit&&g.leftUid===uid,won=!!g&&g.winnerUid===uid,draw=!!g&&!g.winnerUid&&!exit;
    const leftName=exit?(g.players?.[g.leftUid]?.name||'O adversário'):'';
    if($('hangmanLives'))$('hangmanLives').textContent=exit?(iLeft?'Você saiu':'Vitória por desistência'):won?'Você venceu':g?(draw?'Empate':'Encerrada'):'Livre';
    if(g?.status==='finished'&&g.id&&state.hangman.seenActiveIds.has(g.id)){
      state.hangman.seenActiveIds.delete(g.id);
      if(exit)showGameResult({title:iLeft?'Você saiu da Forca':'Vitória por desistência na Forca!',text:iLeft?'A partida foi encerrada para os dois jogadores. Seu adversário venceu por desistência.':`${leftName} saiu da partida. Você venceu por desistência.`,win:!iLeft,neutral:false,icon:iLeft?'↩':'A'});
      else showGameResult({title:draw?'Empate na Forca!':won?'Você venceu a Forca!':'Você perdeu a Forca',text:`A palavra era ${g.answer||'a palavra secreta'}.`,win:won,neutral:draw,icon:draw?'＝':won?'A':'✕'});
    }
    return;
  }
  state.hangman.seenActiveIds.add(g.id);if(panel)panel.hidden=false;if(lobby)lobby.hidden=true;renderHangmanGame(g)
}
function renderHangmanGame(g){const me=g.players?.[state.user?.uid]||{},other=Object.values(g.players||{}).find(x=>x.uid!==state.user?.uid)||{},misses=Array.isArray(g.misses)?g.misses:Object.values(g.misses||{}),max=Number(g.maxMisses||6),guessed=g.guessed||{};{const hp=$('hangmanGamePanel');if(hp){hp.dataset.misses=String(misses.length);hp.dataset.max=String(max);hp.dataset.mask=String(g.mask||'')}}if($('hangmanTitle'))$('hangmanTitle').textContent=`${me.name||'Você'} × ${other.name||'Amigo'}`;if($('hangmanTurnText'))$('hangmanTurnText').textContent=g.turnUid===state.user?.uid?'Sua vez de escolher uma letra':`Vez de ${other.name||'seu amigo'}`;if($('hangmanLives'))$('hangmanLives').textContent=`${Math.max(0,max-misses.length)} erros restantes`;if($('hangmanWord'))$('hangmanWord').textContent=String(g.mask||'').split('').map(ch=>ch===' '?'  ':ch).join(' ');if($('hangmanMeName'))$('hangmanMeName').textContent=me.name||'Você';if($('hangmanOpponentName'))$('hangmanOpponentName').textContent=other.name||'Adversário';if($('hangmanMeScore'))$('hangmanMeScore').textContent=String(me.score||0);if($('hangmanOpponentScore'))$('hangmanOpponentScore').textContent=String(other.score||0);const kb=$('hangmanKeyboard');if(kb){kb.innerHTML='';'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(ch=>{const b=document.createElement('button');b.type='button';b.textContent=ch;const used=guessed[ch];if(used)b.classList.add(used==='hit'?'correct':'wrong');b.disabled=!!used||g.turnUid!==state.user?.uid||g.status!=='active';b.onclick=()=>{playGameSfx('select');siteGameRequest('hangman_guess',{gameId:g.id,letter:ch},20000,false).catch(e=>toast(permissionMessage(e,e.message)))};kb.appendChild(b)})}const log=$('hangmanLog');if(log)log.innerHTML=Object.values(g.log||{}).slice(-10).reverse().map(x=>`<div>${escText(x.text||'')}</div>`).join('')||'<div>Partida iniciada.</div>'}
async function directHangmanGuess(gameId,letter){const uid=state.user?.uid;if(!uid)return;let reason='';const tx=await runTransaction(ref(db,`hangmanGames/${gameId}`),g=>{if(!g||g.status!=='active'){reason='Partida encerrada.';return}if(g.turnUid!==uid){reason='Aguarde sua vez.';return}letter=String(letter||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,1);if(!letter){reason='Letra inválida.';return}g.guessed=g.guessed||{};if(g.guessed[letter]){reason='Essa letra já foi usada.';return}const answer=String(g.answer||'').toUpperCase(),hits=[...answer].filter(ch=>ch===letter).length,me=g.players?.[uid],otherUid=Object.keys(g.players||{}).find(x=>x!==uid);g.guessed[letter]=hits?'hit':'miss';g.misses=Array.isArray(g.misses)?g.misses:[];if(hits){me.score=Number(me.score||0)+hits;appendGameLog(g,`${me.name||'Jogador'} acertou ${letter}.`)}else{g.misses=[...g.misses,letter];appendGameLog(g,`${me.name||'Jogador'} errou ${letter}.`)}g.mask=hangmanMask(answer,g.guessed);g.updatedAt=Date.now();const solved=!g.mask.includes('_'),over=g.misses.length>=Number(g.maxMisses||6);if(solved||over){g.status='finished';const ps=Object.values(g.players||{}),top=Math.max(...ps.map(p=>Number(p.score||0))),wins=ps.filter(p=>Number(p.score||0)===top);g.winnerUid=wins.length===1?wins[0].uid:null;g.finishedAt=Date.now()}else g.turnUid=otherUid;return g});if(!tx.committed){if(reason)throw new Error(reason);return}const final={id:gameId,...tx.snapshot.val()};if(final.status==='finished')await finishIndexes('hangman',final)}
$('hangmanExitBtn')?.addEventListener('click',async()=>{const g=state.hangman.game;if(!g)return;playGameSfx('reject');try{await siteGameRequest('hangman_exit',{gameId:g.id},20000,false)}catch(e){toast(permissionMessage(e,e.message))}});

// Slots: o servidor do site define o prêmio; o bridge liquida a diferença na carteira real.

function navigateFromHash(){
  const [route,gameId]=location.hash.slice(1).split('/');
  navigate(route,{gameId,replace:true});
}
window.addEventListener('hashchange',navigateFromHash);
navigateFromHash();

initCommunity({app, db, getUser:()=>state.user, isAdmin:isSiteAdmin, toast, getSelectedUid:()=>state.admin.selectedUid, bridgeRequest});
try{shopUi=initShop({db,getUser:()=>state.user,isAdmin:isSiteAdmin,toast,bridgeRequest});if(state.route==='shop')shopUi.open()}catch(e){console.warn('Loja:',e)}
bindRedeflixSearch(url => {
  if (!isWatchHost()) {
    toast('Somente o host pode escolher o título da sala.');
    return;
  }
  $('watchMediaInput').value = url;
  $('watchMediaForm').requestSubmit();
});
$('watchYoutubeSearch')?.addEventListener('submit',async ev=>{
 ev.preventDefault();const box=$('watchYoutubeResults');box.textContent='Pesquisando...';
 try{const r=await fetch('/api/main?action=youtube_search&q='+encodeURIComponent($('watchYoutubeQuery').value.trim()));const data=await r.json();if(!r.ok)throw new Error(data.erro||'Busca indisponível');box.replaceChildren();for(const item of data.items||[]){const b=document.createElement('button');b.type='button';b.className='youtube-result';const im=document.createElement('img');im.src=item.thumbnail;im.alt='';im.loading='lazy';const title=document.createElement('span');title.textContent=item.title;b.append(im,title);b.onclick=()=>{if(!isWatchHost())return toast('Somente o host pode escolher o vídeo.');$('watchMediaInput').value='https://www.youtube.com/watch?v='+item.id;$('watchMediaForm').requestSubmit()};box.append(b)}if(!box.children.length)box.textContent='Nenhum vídeo encontrado.'}catch(e){box.textContent=e.message}
});

const watchEnable=document.createElement('button');watchEnable.type='button';watchEnable.className='btn';watchEnable.textContent='Ativar reprodução e som';$('watchMediaForm')?.after(watchEnable);
watchEnable.addEventListener('click',async()=>{primeGameAudio();const stage=$('watchMediaStage'),f=stage?.querySelector('iframe[data-watch-youtube="1"]'),v=stage?.querySelector('video');if(f){youtubeCommand(f,'unMute',[]);applyYoutubeWatchState(f,state.watchRoom?.media||{})}if(v){try{v.muted=false;if(state.watchRoom?.media?.playing)await v.play()}catch{toast('Não foi possível reproduzir. Verifique se o link aponta para um vídeo compatível.')}}state.watchRtc.screenSoundMuted=false;refreshWatchScreenStage();try{await $('watchScreenAudio')?.play()}catch{}if(stage?.querySelector('iframe[data-watch-drive]'))toast('No Drive, toque em Play dentro do vídeo.');});

async function renderPublicBadge(uid){let badge=$('publicEarnedBadge');if(!badge){badge=document.createElement('p');badge.id='publicEarnedBadge';badge.className='profile-badge';$('publicProfileName')?.after(badge)}badge.hidden=true;try{const id=(await get(ref(db,`profileEquippedBadge/${uid}`))).val();if(!id)return;const b=(await get(ref(db,`profileBadges/${uid}/${id}`))).val();if(b&&currentPublicProfile?.uid===uid){badge.textContent=`${b.icon} ${b.name}`;badge.hidden=false}}catch{}}

// Consultas e moderações restritas ao dono: somente o Bridge vê o Firebase Admin SDK.
function adminSecurityOutput(text=''){
  const el=$('adminSecurityResult');if(el)el.textContent=String(text);
}
function adminSelectedUidForSecurity(){
  if(!isSiteAdmin())throw new Error('Acesso restrito ao administrador.');
  return requireAdminSelectedUid();
}
function adminFormatDate(when){
  if(!when)return '—';
  const ts=typeof when==='number'?when:Date.parse(String(when));
  return Number.isFinite(ts)?new Date(ts).toLocaleString('pt-BR'):'—';
}
$('adminInspectUserBtn')?.addEventListener('click',async()=>{
  const button=$('adminInspectUserBtn');
  try{
    const targetUid=adminSelectedUidForSecurity();button.disabled=true;adminSecurityOutput('Consultando usuário no Firebase Auth...');
    const {user:u,backup}=await bridgeRequest('admin_user_inspect',{targetUid},35000,false);
    if(!u)throw new Error('O servidor não retornou a conta.');
    adminSecurityOutput([
      `Nome: ${u.name||'—'}`,
      `Usuário: ${u.username?'@'+u.username:'Não definido'}`,
      `UID: ${u.uid}`,
      `E-mail: ${u.email||'—'} | Verificado: ${u.emailVerified?'sim':'não'}`,
      `Cadastro: ${adminFormatDate(u.createdAt)}`,
      `Último login: ${adminFormatDate(u.lastSignInAt)}`,
      `Conta bloqueada no Auth: ${u.disabled?'sim':'não'}`,
      `Vinculada à Charlotte: ${u.linked?'sim':'não'}`,
      `Premium: ${u.premium?'ativo':'não ativo'}`,
      `Rúpias (projeção): ₹${formatNumber(u.balance)}`,
      `Saldo pendente de conciliação: ${u.walletVersion>u.walletSyncedVersion?'SIM - não altere valores':'não'}`,
      `Banida no site: ${u.ban?.active?'sim':'não'}`,
      `Compras: ${u.purchaseCount||0} | Revisão: ${u.purchasesPending||0}`,
      `Último backup: ${adminFormatDate(backup?.lastSuccessAt)}`
    ].join('\n'));
  }catch(e){adminSecurityOutput(e.message||'Falha ao consultar conta.')}finally{button.disabled=false}
});
$('adminReviewPurchasesBtn')?.addEventListener('click',async()=>{
  const button=$('adminReviewPurchasesBtn');
  try{
    const targetUid=adminSelectedUidForSecurity();button.disabled=true;adminSecurityOutput('Conferindo recibos oficiais...');
    const result=await bridgeRequest('admin_purchase_review',{targetUid},35000,false);
    const rows=Array.isArray(result.orders)?result.orders:[];
    adminSecurityOutput(rows.length?rows.map(x=>[
      `${adminFormatDate(x.createdAt)} | ${x.productId||'Gift Card'}`,
      `Pedido ${x.purchaseId||'—'} | ₹${formatNumber(x.price)}`,
      `Status ${x.status||'—'} | Recibo ${x.receiptStatus||'—'}`
    ].join('\n')).join('\n\n'):'Nenhum pedido para esta conta.');
  }catch(e){adminSecurityOutput(e.message||'Falha na consulta de compras.')}finally{button.disabled=false}
});
$('adminSyncSelectedBtn')?.addEventListener('click',async()=>{
  const button=$('adminSyncSelectedBtn');
  try{
    const targetUid=adminSelectedUidForSecurity();button.disabled=true;
    const result=await bridgeRequest('admin_sync_user',{targetUid},35000,false);
    adminSecurityOutput(`Sincronização concluída para ${targetUid}.\nRúpias: ₹${formatNumber(result.account?.balance)}\nPremium: ${result.account?.premium?'ativo':'não ativo'}`);
    toast('Conta sincronizada com a Charlotte.');
  }catch(e){adminSecurityOutput(e.message||'Falha ao sincronizar conta.')}finally{button.disabled=false}
});
$('adminRecentAuditBtn')?.addEventListener('click',async()=>{
  const button=$('adminRecentAuditBtn');
  try{
    button.disabled=true;adminSecurityOutput('Consultando registro de moderações...');
    const result=await bridgeRequest('admin_audit_recent',{},35000,false);
    adminSecurityOutput((result.events||[]).map(e=>`${adminFormatDate(e.at)} | ${e.type||'ação'}\nResponsável: ${e.actorUid||'—'} | Conta: ${e.targetUid||'—'}${e.reason?'\nMotivo: '+e.reason:''}`).join('\n\n')||'Nenhuma ação registrada ainda.');
  }catch(e){adminSecurityOutput(e.message||'Falha na auditoria.')}finally{button.disabled=false}
});
$('adminModerateNameBtn')?.addEventListener('click',async()=>{
  const button=$('adminModerateNameBtn');
  try{
    const targetUid=adminSelectedUidForSecurity(),reason=String($('adminModerateNameReason')?.value||'').trim();
    if(reason.length<8)throw new Error('Informe um motivo com 8 caracteres ou mais.');
    if(!confirm(`Moderar o nome público de ${targetUid}?\nA conta continuará ativa e o nome atual será substituído.`))return;
    button.disabled=true;
    const result=await bridgeRequest('admin_moderate_username',{targetUid,reason},35000,false);
    adminSecurityOutput(`Conta ${result.targetUid} marcada para regularização. O nome público foi substituído sem alterar os dados da Charlotte.`);
    toast('Nome moderado com registro administrativo.');await loadAdminDashboard();
  }catch(e){adminSecurityOutput(e.message||'Falha ao moderar nome.')}finally{button.disabled=false}
});

$('adminVerifyEmail')?.addEventListener('click',async()=>{try{if(auth.currentUser?.emailVerified)return toast('Seu e-mail já está confirmado.');await sendEmailVerification(auth.currentUser);toast('Confirme o e-mail pelo link recebido; depois saia e entre novamente.')}catch(e){toast(e.message)}});
// Correio de gift cards: apenas leitura no navegador. Código, preço e prêmio nascem no Bridge.
let giftInboxUnsub=null;
function renderEmailSafety(){const el=$('accountEmailVerificationStatus'),btn=$('accountVerifyEmailBtn'),user=auth.currentUser;if(!el||!btn)return;el.textContent=!user?'Entre na conta para verificar seu e-mail.':user.emailVerified?'E-mail verificado: '+user.email:'Pendente: '+(user.email||'');btn.hidden=!user||!!user.emailVerified;}
$('accountVerifyEmailBtn')?.addEventListener('click',async()=>{const b=$('accountVerifyEmailBtn');try{b.disabled=true;await auth.currentUser?.reload();if(auth.currentUser?.emailVerified)return renderEmailSafety();await sendEmailVerification(auth.currentUser);toast('Enviamos um link de confirmação ao seu e-mail. Verifique também o spam.');renderEmailSafety();}catch(e){toast(e.message)}finally{b.disabled=false}});
function giftLabel(item){if(item.title)return String(item.title);if(item.kind==='xp')return `${item.xp||0} XP do site`;if(Number(item.minutes||0)&&Number(item.minutes)<1440)return `Premium de ${item.minutes} minutos`;return `Premium de ${item.days||7} dias`;}
function giftPendingKey(productId){return 'gremory:giftPending:'+String(state.user?.uid||'')+':'+productId;}
function findGiftPending(){if(!state.user)return null;for(let i=0;i<sessionStorage.length;i++){const k=sessionStorage.key(i);if(k?.startsWith('gremory:giftPending:'+state.user.uid+':')){const val=sessionStorage.getItem(k);if(val)return {key:k,originJobId:val}}}return null;}
function refreshGiftRecovery(){const el=$('giftRecoverLastBtn');if(el)el.textContent=findGiftPending()?'Verificar compra pendente':'Recuperar minhas compras';}
function renderGiftCards(rows){const box=$('giftInbox');if(!box)return;box.replaceChildren();const entries=Object.values(rows||{}).sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0));if(!entries.length){const p=document.createElement('p');p.textContent='Nenhum gift card ainda. Seus códigos aparecerão aqui.';p.className='muted';box.append(p);return;}
 for(const item of entries){if(!/^GREM-(?:[A-F0-9]{8}-){3}[A-F0-9]{8}$/.test(String(item.code||'')))continue;
 const wrap=document.createElement('article');wrap.className='gift-message';const title=document.createElement('strong');title.textContent='✦ Charlotte · '+giftLabel(item);const badge=document.createElement('small');badge.textContent=item.status==='redeemed'?'✓ Resgatado':item.status==='claiming'?'⏳ Em processamento':item.status==='review'?'⚠️ Em revisão':'Código recebido • pronto para resgatar';const receipt=document.createElement('small');receipt.className='gift-receipt';receipt.textContent='Recibo: '+String(item.id||item.purchaseId||'não informado');const code=document.createElement('code');code.textContent='GREM-••••••••-••••••••-••••••••-••••••••';code.className='gift-hidden-code';const row=document.createElement('div');row.className='gift-message-actions';const reveal=document.createElement('button');reveal.className='btn';reveal.type='button';reveal.textContent='◉ Revelar';let shown=false;reveal.onclick=()=>{shown=!shown;code.textContent=shown?item.code:'GREM-••••••••-••••••••-••••••••-••••••••';reveal.textContent=shown?'Ocultar':'◉ Revelar'};
 const copy=document.createElement('button');copy.type='button';copy.className='btn primary';copy.textContent='Copiar e resgatar';copy.disabled=item.status==='redeemed';copy.onclick=async()=>{try{await navigator.clipboard.writeText(item.code);toast('Código copiado!');}catch(e){toast('Código preenchido. Se precisar copiar, toque em Revelar.');}const input=$('giftRedeemCode');input.value=item.code;navigate('charlotte');input.scrollIntoView({behavior:'smooth',block:'center'});input.focus();};
 const restore=document.createElement('button');restore.type='button';restore.className='btn';restore.textContent='Verificar código';restore.onclick=async()=>{restore.disabled=true;try{const r=await bridgeRequest('gift_card_verify',{code:item.code},25000,true);const labels={available:'Disponível para resgate',redeemed:'Já resgatado',processing:'Resgate em processamento',expired:'Expirado',not_found:'Não encontrado',review:'Em revisão'};toast(labels[r.status]||'Estado indisponível.');}catch(e){toast(e.message)}finally{restore.disabled=false}};
 row.append(reveal,copy,restore);wrap.append(title,badge,receipt,code,row);box.append(wrap);}
}
onAuthStateChanged(auth,user=>{try{shopUi?.userChanged(user)}catch{}});
onAuthStateChanged(auth,user=>{giftInboxUnsub?.();giftInboxUnsub=null;renderGiftCards({});renderEmailSafety();refreshGiftRecovery();if(user)giftInboxUnsub=onValue(ref(db,`siteGiftInbox/${user.uid}`),sn=>renderGiftCards(sn.val()||{}),err=>{const n=$('giftInbox');if(n)n.textContent='Não foi possível abrir seus presentes: '+err.message});});
$('gremoriumNotificationsBtn')?.addEventListener('click',()=>{$('notificationBtn')?.click();});
$('giftshopCatalog')?.addEventListener('click',async e=>{const b=e.target.closest('[data-gift-product]');if(!b)return;const sku=b.dataset.giftProduct;const card=b.closest('.giftshop-sku');const price=card?.querySelector('.giftshop-price')?.textContent||'';const label=card?.querySelector('strong')?.textContent||sku;const out=$('giftBuyStatus');if(!confirm(`Comprar ${label} por ${price}? O valor será debitado somente pela Charlotte.`))return;const key=giftPendingKey(sku);let originJobId=sessionStorage.getItem(key);if(!originJobId){originJobId='giftjob_'+crypto.randomUUID().replace(/-/g,'');sessionStorage.setItem(key,originJobId);}refreshGiftRecovery();try{b.disabled=true;out.textContent='Confirmando compra no servidor…';const r=await bridgeRequest('gift_card_buy',{productId:sku},45000,true,originJobId);sessionStorage.removeItem(key);refreshGiftRecovery();out.textContent='Compra confirmada! Seu código está no correio privado.';toast('Gift card recebido.');}catch(err){out.textContent=err.pending?'Operação pendente: use “Verificar última compra” antes de comprar de novo.':err.message;if(!err.pending&&!/pendente|análise|revisão|confirm|pagamento|cobrança|saldo/i.test(err.message||''))sessionStorage.removeItem(key);refreshGiftRecovery();toast(err.message)}finally{b.disabled=false}});
$('giftRecoverLastBtn')?.addEventListener('click',async()=>{const info=findGiftPending();const b=$('giftRecoverLastBtn'),out=$('giftBuyStatus');try{b.disabled=true;out.textContent='Conferindo recibos de compra sem descontar novamente…';const r=await bridgeRequest('gift_card_recover',info?{originJobId:info.originJobId}:{},30000,true);if(info)sessionStorage.removeItem(info.key);refreshGiftRecovery();out.textContent=info?`Compra consultada: ${r.status||'em análise'}. Confira seu correio.`:`Pedidos conferidos: ${r.recovered||0}. Em análise: ${r.review||0}.`;toast('Consulta finalizada sem novo débito.');}catch(err){out.textContent=err.message;toast(err.message)}finally{b.disabled=false}});
$('giftRedeemForm')?.addEventListener('submit',async e=>{e.preventDefault();const btn=e.currentTarget.querySelector('button[type=submit]'),out=$('giftRedeemStatus');try{btn.disabled=true;out.textContent='Confirmando código no servidor…';const code=$('giftRedeemCode').value.trim().toUpperCase();const r=await bridgeRequest('gift_card_redeem',{code},35000,true);out.textContent=r.kind==='xp'?`${Number(r.xp||0)} XP creditados no seu progresso. Nível: ${r.level||'atualizado'}.`:`Premium ativado por ${Number(r.minutes||10080)} minutos!`;toast(r.alreadyRedeemed?'Esse presente já foi resgatado por você.':'Presente resgatado!');if(r.kind!=='xp')await requestAccountSync().catch(()=>{});}catch(err){out.textContent=err.message;toast(err.message)}finally{btn.disabled=false}});



// Só inicia Auth depois que todos os módulos, handlers e constantes estão definidos.
await withTimeout(initialAuthPolicy(),7000,'PERSISTENCE_TIMEOUT').catch(e=>console.warn('[GREMORY AUTH] Inicialização de persistência não bloqueante:',e?.message||e));
onAuthStateChanged(auth,user=>{
  document.body.classList.remove('auth-loading');
  const previousUid=state.user?.uid;state.user=user||null;
  nightmareUi?.authChanged();sanatorioUi?.authChanged();
  if(previousUid!==user?.uid){charlotteLinkDraft=null;charlotteLinkPending=null;$('createLinkCodeBtn').disabled=false;$('createLinkCodeBtn').textContent='Gerar código';$('linkCodeValue').textContent='------';$('linkCodeBox').hidden=true;$('openCharlotteLinkBtn').hidden=true;}
  imageResolver.reset();
  if(state.profile?.uid!==user?.uid){state.profileRevision=(state.profileRevision||0)+1;state.profile=null;state.privateData={};profileFormDirty=false;}

  if(!user){
    document.body.classList.remove('authenticated');
    $('appShell').setAttribute('aria-hidden','true');
    const reason=sessionStorage.getItem('gremory:banReason');
    if(reason){$('authStatus').textContent=`Conta suspensa: ${reason}`;sessionStorage.removeItem('gremory:banReason')}
    clearUserSubscriptions();
    return;
  }

  // Abre o site imediatamente após o Auth. Dados complementares carregam em seguida.
  document.body.classList.add('authenticated');
  $('appShell').setAttribute('aria-hidden','false');
  setTimeout(()=>{const gif=$('authGif');if(gif)gif.removeAttribute('src')},250);

  if(!state.profile){
    state.profile={
      uid:user.uid,
      nome:user.displayName||user.email?.split('@')[0]||'Usuário',
      username:'',avatar:user.photoURL||'',bio:'',favoriteAnime:'',email:user.email||'',
      raidWhatsappNotify:false,createdAt:user.metadata?.creationTime||nowIso()
    };
  }
  renderAccount();
  renderAdminAccess();
  startUserSubscriptions();

  readUserData(user).then(()=>{
    if(state.user?.uid!==user.uid)return;
    renderAccount();
    if(!state.profile?.username)setTimeout(()=>{toast('Escolha seu nome de usuário para completar a conta.',5000);setDrawer(true)},700);
  }).catch(e=>{
    if(state.user?.uid!==user.uid)return;
    console.warn('[GREMORY AUTH] Falha ao carregar perfil:',e?.code||'unknown');
    profileLoadStatus(profileDataError(e),true);
    toast('O login funcionou, mas houve falha ao carregar o perfil. Abra Conta para tentar novamente.',6000);
  });

  state.ttt.lastResultId=localStorage.getItem(`gremory:tttSeen:${user.uid}`)||'';
  loadPokemonSources().catch(()=>{});

  const params=new URLSearchParams(location.search);
  const watchInvite=params.get('watch');
  const rpgInvite=params.get('rpg');
  const scInvite=params.get('sc');
  if(scInvite){params.delete('sc');history.replaceState(null,'',`${location.pathname}${params.size?'?'+params:''}${location.hash}`);openStreetChavesInvite(scInvite)}
  else if(params.get('juntos')){const id=params.get('juntos'),title=params.get('titulo')||'';history.replaceState(null,'',location.pathname+'#watch');watchTogether({id,title}).catch(e=>toast(permissionMessage(e)))}
  else if(watchInvite){navigate('watch');joinWatchRoom(watchInvite.toUpperCase()).catch(()=>{})}
  else if(rpgInvite){navigate('rpg');joinRoom(rpgInvite.toUpperCase()).catch(()=>{})}
});


// Progressão do site: sempre autenticada e processada no backend. Nunca calcular ou armazenar XP no navegador.
function renderSiteProgress(){
  const row=state.siteProgress||{},xp=Number(row.xp||0),level=Math.max(1,Number(row.level||1));
  if($('siteProgressLevel'))$('siteProgressLevel').textContent=`Nível ${level}`;
  if($('siteProgressXp'))$('siteProgressXp').textContent=`${formatNumber(xp)} XP`;
  const base=(level-1)**2*100,next=level**2*100;
  if($('siteProgressBar'))$('siteProgressBar').style.width=`${Math.min(100,Math.round(100*(xp-base)/Math.max(1,next-base)))}%`;
  if($('profileSiteXp'))$('profileSiteXp').textContent=`${formatNumber(xp)} XP • Nível ${level}`;
  const badges=$('profileSiteBadges');if(badges){badges.replaceChildren();Object.values(row.achievements||{}).forEach(a=>{const badge=document.createElement('span');badge.className='pill';badge.textContent=`${a.icon||'✦'} ${a.title||'Conquista'}`;badge.title=a.description||'';badges.appendChild(badge)})}
  const result=$('siteProgressCollection');
  if(result){
    result.replaceChildren();
    const prices={fish:{'Lambari':2,'Tilápia':4,'Traíra':7,'Peixe-dourado':13,'Carpa-lendária':30},ore:{'Pedra':1,'Cobre':3,'Ferro':5,'Prata':9,'Cristal raro':24}};
    for(const kind of ['fish','ore'])for(const [item,amount] of Object.entries(row.inventory?.[kind]||{})){
      if(Number(amount)<=0)continue;
      const wrap=document.createElement('span');wrap.className='sell-item';
      const name=document.createElement('span');name.className='pill';name.textContent=`${kind==='fish'?'🐟':'◆'} ${item} × ${Number(amount)||0}`;wrap.appendChild(name);
      if(prices[kind][item]){const btn=document.createElement('button');btn.className='btn';btn.type='button';btn.textContent=`Vender 1 · ₹${prices[kind][item]}`;
        btn.onclick=async()=>{if(!state.charlottePublic||state.charlottePublic.status!=='linked')return toast('Vincule sua Charlotte para receber Rúpias.');if(btn.disabled)return;btn.disabled=true;btn.textContent='Vendendo…';try{const sale=await bridgeRequest('site_progress',{action:'sell',kind,itemId:item},25000,false);$('siteActivityResult').textContent=`${sale.sold||item} vendido por ₹${sale.rupias||0}. Crédito registrado pela Charlotte.`;playGameSfx('purchase')}catch(e){toast(e.message,5000);btn.disabled=false;btn.textContent=`Vender 1 · ₹${prices[kind][item]}`}};
        wrap.appendChild(btn);
      }result.appendChild(wrap);
    }
    if(!result.children.length)result.textContent='Sua coleção está vazia. Comece pescando ou minerando.';
  }
  for(const kind of ['fish','mine']){const target=$(kind==='fish'?'siteFishEnergy':'siteMineEnergy');if(!target)continue;const e=row.energy?.[kind]||{},refill=Number(e.startedAt||0)+86400000,used=Date.now()>=refill?0:Number(e.used||0),max=accountSnapshot().premium?8:6;target.textContent=`Energia: ${Math.max(0,max-used)}/${max}${used>0?' • renova em '+new Date(refill).toLocaleString('pt-BR'):''}`}
}
const SITE_RACERS={horse:['Pernas Velozes','Trovão','Cometa','Ventania','Faísca','Estrela'],car:['Azul','Amarelo','Rosa','Verde','Vermelho','Roxo']};
// Sprites SVG originais recoloridos por CSS, sem imagens externas, sem cálculos de vitória no cliente.
const SITE_RACE_COLORS=['#4295f5','#f1bf34','#ed65a1','#45bc86','#ef645f','#9a75e7'];
const SITE_SPRITES={
  car:`<svg viewBox="0 0 86 48" width="66" height="38" aria-hidden="true"><g class="race-car-svg"><path d="M8 30h6l10-17q2-4 7-4h25q5 0 8 5l9 16h6q4 0 4 4v7H5v-7q0-4 3-4Z" fill="var(--race-color)" stroke="#111726" stroke-width="2.6"/><path d="M30 15h25l7 15H21Z" fill="#c3e4fa" stroke="#1b2437" stroke-width="2"/><path d="M42 15v15" stroke="#1b2437" stroke-width="3"/><path d="M10 32h10m44 0h13" stroke="#fff3" stroke-width="3"/><circle class="race-wheel" cx="22" cy="40" r="8" fill="#17212f" stroke="#c1c5d3" stroke-width="3"/><circle class="race-wheel" cx="65" cy="40" r="8" fill="#17212f" stroke="#c1c5d3" stroke-width="3"/><circle cx="22" cy="40" r="2" fill="white"/><circle cx="65" cy="40" r="2" fill="white"/></g></svg>`,
  horse:`<svg viewBox="0 0 95 65" width="68" height="48" aria-hidden="true"><path class="race-horse-tail" d="M22 24q-15-16-18-4q7 1 10 11" fill="none" stroke="#352034" stroke-width="8" stroke-linecap="round"/><g class="race-horse-body"><path d="M26 20q8-11 29-7l12-4 6-7 5 5 5-2 3 10-4 13-14 6-7 15-33-3-9-15Z" fill="var(--race-color)" stroke="#392b39" stroke-width="2.5"/><path d="M67 7l5-6 4 10m-15 1 6-8" stroke="#382030" stroke-width="4" fill="none"/><path d="M75 14h3" stroke="#111" stroke-width="3" stroke-linecap="round"/><path d="M25 27q17 6 28 1" fill="none" stroke="#fff5" stroke-width="3"/></g><g class="race-horse-legs"><path d="M29 39l-8 16-10 2m41-16 10 15 10-5" stroke="#392b39" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M29 39l-8 16-10 2m41-16 10 15 10-5" stroke="var(--race-color)" stroke-width="5" fill="none" stroke-linecap="round"/></g></svg>`
};

function activityStage(kind){
  const stage=$('siteActivityStage');if(!stage)return null;stage.hidden=false;stage.replaceChildren();
  if(kind==='fish'||kind==='mine'){
    const scene=document.createElement('div');scene.className=kind==='fish'?'fishing-animation':'mining-animation';
    if(kind==='fish'){
      // Cena desenhada: pescador, vara, boia e ondulações (sem assets remotos).
      scene.innerHTML=`<svg class="gremory-fish-scene" viewBox="0 0 420 154" role="img" aria-label="Pescador lançando a vara no lago"><defs><linearGradient id="gmLake" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#5a9dd3"/><stop offset="1" stop-color="#293c7c"/></linearGradient></defs><rect y="97" width="420" height="57" rx="10" fill="url(#gmLake)"/><path d="M0 99Q45 88 85 99T170 99T260 99T355 99T420 98" fill="none" stroke="#badcff" stroke-width="3"/><path d="M0 101h123" stroke="#c6cacc" stroke-width="7"/><circle cx="68" cy="49" r="15" fill="#f9ca9e"/><path d="M54 40Q68 21 83 39" fill="#5b4250"/><path d="M60 63l-7 37 32 0-3-33Z" fill="#a783cc"/><path d="M64 99l-17 6m28-6 17 6" stroke="#424656" stroke-width="8"/><path class="gremory-fish-rod" d="M80 78Q118 54 146 29l40-15" fill="none" stroke="#f3d9aa" stroke-width="5" stroke-linecap="round"/><path class="gremory-fish-line" d="M185 15Q235 38 253 103" fill="none" stroke="#e3f5ff" stroke-width="1.5"/><circle class="gremory-fish-bob" cx="253" cy="103" r="6" fill="#f67c92" stroke="#fff" stroke-width="2"/><ellipse class="gremory-fish-ripple" cx="253" cy="108" rx="25" ry="5" fill="none" stroke="#d9faff" stroke-width="2"/><path class="gremory-fish-shadow" d="M305 121q16-12 30 0l10-8 0 17-10-7q-14 12-30 0" fill="#a2c9e7" opacity=".65"/></svg>`;
    }else{
      scene.innerHTML=`<svg class="gremory-mine-scene" viewBox="0 0 420 154" role="img" aria-label="Minerador golpeando rocha de cristais"><rect y="128" width="420" height="25" rx="7" fill="#514762"/><circle cx="96" cy="45" r="16" fill="#f8caa5"/><path d="M73 36h46l-6-14H81Z" fill="#d8b56d"/><path d="M87 63l-15 63h54l-14-63Z" fill="#728bb8"/><path d="M85 88l-32 19m59-19 25 0" stroke="#f8caa5" stroke-width="9"/><path class="gremory-pickaxe" d="M135 90L171 31 M147 34q33-24 56 2" fill="none" stroke="#c4a67d" stroke-width="7" stroke-linecap="round"/><path d="M259 64l44-20 48 26 7 51-76 16-42-29Z" fill="#657292" stroke="#293a55" stroke-width="4"/><path class="gremory-rock-crack" d="M293 49l-3 38 22 7-15 30M344 71l-34 21" fill="none" stroke="#b9c7e5" stroke-width="3" stroke-linejoin="round"/><path d="M296 57l10 12-10 22-10-8Z" fill="#b493f2" opacity=".8"/></svg>`;
      scene.title='Toque na rocha para acelerar a animação (não altera a recompensa).';
      scene.addEventListener('click',()=>{scene.classList.remove('gremory-mine-tap');void scene.offsetWidth;scene.classList.add('gremory-mine-tap');});
    }
    stage.appendChild(scene);return stage;
  }
  const lanes=[];
  SITE_RACERS[kind].forEach((name,i)=>{
    const lane=document.createElement('div');lane.className='race-lane';const label=document.createElement('span');label.className='runner-name';label.textContent=`${i+1} · ${name}`;
    const track=document.createElement('div');track.className='race-track';const runner=document.createElement('span');runner.className='runner';
    runner.innerHTML=SITE_SPRITES[kind];runner.style.setProperty('--race-color',SITE_RACE_COLORS[i]);
    lane.dataset.raceKind=kind;lane.style.setProperty('--race-color',SITE_RACE_COLORS[i]);
    if(Number($(kind==='horse'?'siteHorseChoice':'siteCarChoice')?.value||1)===i+1)lane.classList.add('race-picked');
    track.append(runner);lane.append(label,track);stage.append(lane);lanes.push({lane,track,runner});
  });return lanes;
}
async function animateRace(lanes,winner){
  if(!Array.isArray(lanes))return;
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  for(const [i,entry] of lanes.entries()){
    // A posição final é apenas visual. O vencedor já foi decidido no servidor.
    const width=Math.max(0,entry.track.clientWidth-entry.runner.clientWidth-5);
    const ratio=i+1===winner?1:0.55+((i*7+winner*3)%32)/100;
    entry.runner.style.transform=`translateX(${Math.round(width*ratio)}px)`;
    if(i+1===winner)entry.lane.classList.add('winner');
  }
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)await new Promise(r=>setTimeout(r,2150));
}
async function runSiteActivity(kind,button){
  if(!state.user)return toast('Entre na conta primeiro.');if(button?.disabled)return;
  const message=$('siteActivityResult'),label=button?.textContent||'';
  const choice=['horse','car'].includes(kind)?Number($(kind==='horse'?'siteHorseChoice':'siteCarChoice')?.value||1):undefined;
  if(button)button.disabled=true;
  const visual=activityStage(kind);
  if(message)message.textContent=kind==='fish'?'Lançando a isca…':kind==='mine'?'Procurando minério…':'Preparando a corrida…';
  try{
    const r=await bridgeRequest('site_progress',{action:kind,...(choice?{choice}:{})},22000,false);
    if(['horse','car'].includes(kind)){
      if(message)message.textContent='A corrida começou!';await animateRace(visual,Number(r.raceWinner));
      const name=SITE_RACERS[kind][Number(r.raceWinner)-1]||`Nº ${r.raceWinner}`;
      if(message)message.textContent=`🏁 ${name} venceu! ${Number(r.choice)===Number(r.raceWinner)?`Seu palpite acertou! ${r.prize?`+₹${r.prize} pela Charlotte.`:'Vincule Charlotte para receber prêmios.'}`:'Seu palpite não venceu desta vez.'} +${r.xp||0} XP.`;
      if(r.prize)playGameSfx('purchase');
      else if(Number(r.choice)===Number(r.raceWinner))playGameSfx('correct');
    }else{
      if(message)message.textContent=`${r.loot?`${r.loot.label} encontrado!`:(kind==='fish'?'A isca voltou vazia. Nenhum peixe desta vez.':'Nada encontrado desta vez.')} +${r.xp||0} XP • Nível ${r.level||1}.`;
      if(r.loot)playGameSfx('correct');
    }
  }catch(e){if(message)message.textContent=e.message;toast(e.message,5000)}
  finally{if(button){button.disabled=false;button.textContent=label}}
}
for(const [id,kind] of [['siteFishBtn','fish'],['siteMineBtn','mine'],['siteHorseBtn','horse'],['siteCarBtn','car']])$(id)?.addEventListener('click',()=>runSiteActivity(kind,$(id)));
let siteXpHeartbeatBusy=false;
setInterval(()=>{
  if(siteXpHeartbeatBusy||!state.user||document.visibilityState!=='visible'||state.route==='auth')return;
  siteXpHeartbeatBusy=true;
  bridgeRequest('site_progress',{action:'heartbeat'},18000,false).catch(()=>{}).finally(()=>siteXpHeartbeatBusy=false);
},300000);

// Atividades são comprovadas pelo servidor (postagem, comentário e curtida).
window.addEventListener('gremory:social',event=>{
  const detail=event.detail||{};if(!state.user||!['post','comment','like'].includes(detail.action))return;
  bridgeRequest('site_progress',{action:detail.action,itemId:detail.itemId},18000,false).catch(e=>console.warn('[SITE XP] recompensa social:',e.message));
});

// Organize existing authorized tools without changing their backend permissions.
$$('[data-admin-area]').forEach(button=>button.addEventListener('click',()=>{
  const area=button.dataset.adminArea;let shown=0;
  $$('.admin-panel[data-admin-category]').forEach(panel=>{const visible=area==='all'||panel.dataset.adminCategory.split(' ').includes(area);panel.hidden=!visible;if(visible)shown++});
  $$('[data-admin-area]').forEach(other=>{const active=other===button;other.classList.toggle('active',active);other.setAttribute('aria-pressed',String(active))});
  if($('adminAreaStatus'))$('adminAreaStatus').textContent=`${button.textContent}: ${shown} ferramentas disponíveis. Operações sensíveis continuam exigindo autorização no servidor.`;
}));

