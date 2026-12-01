// 21: mesa de feltro no centro, adversário sentado do outro lado e você de costas na frente.
// Só visual: as cartas, pontos e botões continuam sendo os mesmos elementos do app.js.
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));

// Bonequinho de frente (adversário). Cores via CSS: --skin, --hair, --shirt.
const FRONT=`<svg class="bjt-fig" viewBox="0 0 160 170" aria-hidden="true">
  <rect class="chair" x="30" y="62" width="100" height="100" rx="26"/>
  <path class="body" d="M42 168 C42 118 54 104 80 104 C106 104 118 118 118 168 Z"/>
  <path class="collar" d="M66 106 L80 122 L94 106 Z"/>
  <g class="arm arm-l"><path d="M50 118 C36 130 34 150 46 168" /><circle class="hand" cx="47" cy="166" r="9"/></g>
  <g class="arm arm-r"><path d="M110 118 C124 130 126 150 114 168" /><circle class="hand" cx="113" cy="166" r="9"/></g>
  <rect class="neck" x="72" y="88" width="16" height="18" rx="6"/>
  <g class="head">
    <path class="hair-back" d="M38 58 C36 20 124 20 122 58 L124 92 C112 96 108 80 108 70 L52 70 C52 80 48 96 36 92 Z"/>
    <circle class="face" cx="80" cy="58" r="34"/>
    <path class="hair-front" d="M43 58 C40 18 120 14 117 58 C110 44 100 48 94 34 C86 50 68 44 60 34 C58 46 50 50 43 58 Z"/>
    <g class="eyes"><g class="eye"><ellipse cx="67" cy="60" rx="5.5" ry="7"/><circle class="shine" cx="69" cy="57" r="1.8"/></g><g class="eye"><ellipse cx="93" cy="60" rx="5.5" ry="7"/><circle class="shine" cx="95" cy="57" r="1.8"/></g></g>
    <g class="xeyes"><path d="M61 54 L73 66 M73 54 L61 66"/><path d="M87 54 L99 66 M99 54 L87 66"/></g>
    <ellipse class="blush" cx="58" cy="72" rx="6" ry="3.5"/><ellipse class="blush" cx="102" cy="72" rx="6" ry="3.5"/>
    <path class="m m-smile" d="M71 76 Q80 84 89 76"/>
    <path class="m m-grin" d="M69 74 Q80 90 91 74 Z"/>
    <ellipse class="m m-o" cx="80" cy="79" rx="4.5" ry="5.5"/>
    <path class="m m-sad" d="M71 82 Q80 74 89 82"/>
    <path class="sweat" d="M112 40 C108 48 108 52 112 54 C116 52 116 48 112 40 Z"/>
  </g>
</svg>`;
// Você, de costas: cabeça, ombros e braços indo para a mesa.
const BACK=`<svg class="bjt-fig back" viewBox="0 0 200 130" aria-hidden="true">
  <g class="arm arm-l"><path d="M60 100 C48 84 52 62 70 46"/><circle class="hand" cx="72" cy="44" r="10"/></g>
  <g class="arm arm-r"><path d="M140 100 C152 84 148 62 130 46"/><circle class="hand" cx="128" cy="44" r="10"/></g>
  <path class="body" d="M36 132 C36 96 60 84 100 84 C140 84 164 96 164 132 Z"/>
  <rect class="neck" x="90" y="66" width="20" height="22" rx="8"/>
  <g class="head"><circle class="face" cx="100" cy="52" r="34"/><path class="hair-back" d="M64 56 C60 14 140 14 136 56 C136 70 128 84 100 86 C72 84 64 70 64 56 Z"/><path class="ear" d="M64 54 C58 52 58 64 65 64 Z"/><path class="ear" d="M136 54 C142 52 142 64 135 64 Z"/></g>
</svg>`;

let built=false,last={me:0,op:0,res:'',myState:'',opState:''};
function build(){
  const panel=$('blackjackGamePanel'),table=panel?.querySelector('.card-table-pvp');if(!panel||!table||built)return;built=true;
  const op=table.querySelector('.opponent-seat'),me=table.querySelector('.my-seat');
  const scene=document.createElement('div');scene.className='bjt-scene';
  scene.innerHTML=`
    <div class="bjt-player bjt-op" data-who="op"><div class="bjt-bubble" hidden></div>${FRONT}<div class="bjt-tag"><b class="bjt-name">Adversário</b><i class="bjt-turn">pensando…</i></div></div>
    <div class="bjt-table">
      <div class="bjt-felt">
        <div class="bjt-zone bjt-zone-op"></div>
        <div class="bjt-center"><div class="bjt-deck"><i></i><i></i><i></i></div><div class="bjt-logo">GREMORY <b>21</b></div><div class="bjt-pot" hidden><span class="bjt-chips"><i></i><i></i><i></i></span><b class="bjt-pot-val"></b></div></div>
        <div class="bjt-zone bjt-zone-me"></div>
      </div>
    </div>
    <div class="bjt-player bjt-me" data-who="me"><div class="bjt-bubble" hidden></div>${BACK}<div class="bjt-tag"><b class="bjt-name">Você</b><i class="bjt-turn">sua vez!</i></div></div>`;
  table.before(scene);
  // As áreas de cartas (com os mesmos ids) vão para cima do feltro.
  scene.querySelector('.bjt-zone-op').appendChild(op);scene.querySelector('.bjt-zone-me').appendChild(me);
  table.hidden=true;
}
function bubble(who,text,ms=1800){const b=document.querySelector(`.bjt-${who} .bjt-bubble`);if(!b)return;b.textContent=text;b.hidden=false;b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');clearTimeout(b._t);b._t=setTimeout(()=>{b.hidden=true},ms)}
const setText=(el,t)=>{if(el&&el.textContent!==t)el.textContent=t};
function pulse(el,cls,ms){if(!el)return;el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);clearTimeout(el['_'+cls]);el['_'+cls]=setTimeout(()=>el.classList.remove(cls),ms)}
function sync(){
  const card=$('blackjackCard'),panel=$('blackjackGamePanel');if(!card||!panel||panel.hidden)return;build();
  const scene=panel.querySelector('.bjt-scene');if(!scene)return;
  const d=card.dataset,opEl=scene.querySelector('.bjt-op'),meEl=scene.querySelector('.bjt-me');
  setText(scene.querySelector('.bjt-op .bjt-name'),d.opName||'Adversário');
  setText(scene.querySelector('.bjt-me .bjt-name'),d.meName||'Você');
  const active=d.status==='active';
  opEl.classList.toggle('turn',active&&d.turn==='op');meEl.classList.toggle('turn',active&&d.turn==='me');
  const bet=Number(d.bet||0),pot=scene.querySelector('.bjt-pot');if(pot.hidden!==!(bet>0))pot.hidden=!(bet>0);if(bet>0)setText(scene.querySelector('.bjt-pot-val'),'₹'+(bet*2).toLocaleString('pt-BR'));
  const myState=$('blackjackMyState')?.textContent||'',opState=$('blackjackOpponentState')?.textContent||'';
  const meN=Number(d.meCards||0),opN=Number(d.opCards||0);
  if(meN>last.me&&last.me>0){pulse(meEl,'reach',650)}
  if(opN>last.op&&last.op>0){pulse(opEl,'reach',650);if(opState==='Jogando')bubble('op',['Mais uma!','Vem carta…','Hmm…'][opN%3],1300)}
  for(const [who,el,st,prev] of [['me',meEl,myState,last.myState],['op',opEl,opState,last.opState]]){
    el.classList.toggle('bust',st==='Estourou');el.classList.toggle('stood',st==='Parou');
    if(st!==prev&&prev){if(st==='Estourou'){pulse(el,'shake',700);bubble(who,'Estourei!',2200)}else if(st==='Parou')bubble(who,'Parei.',1600)}
  }
  const score=Number($('blackjackPlayerScore')?.textContent);meEl.classList.toggle('nervous',active&&score>=18&&score<=21);
  const res=d.result||'';
  for(const el of [meEl,opEl])el.classList.remove('win','lose','draw');
  if(res){const meRes=res,opRes=res==='win'?'lose':res==='lose'?'win':'draw';meEl.classList.add(meRes);opEl.classList.add(opRes);
    if(res!==last.res){if(res==='win'){bubble('me','Ganhei! 🎉',3000);bubble('op','Ahh não…',3000);confetti(scene)}else if(res==='lose'){bubble('op','Ganhei! 😎',3000);bubble('me','Ah…',2500)}else{bubble('me','Empate!',2500);bubble('op','Empate!',2500)}}}
  last={me:meN,op:opN,res,myState,opState};
}
function confetti(scene){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const box=scene.querySelector('.bjt-felt');const cols=['#efc982','#ff6b82','#66e8e0','#ffffff','#b363ff'];for(let i=0;i<40;i++){const c=document.createElement('i');c.className='bjt-confetti';c.style.left=Math.random()*100+'%';c.style.background=cols[i%cols.length];c.style.setProperty('--dx',(Math.random()*160-80)+'px');c.style.setProperty('--r',(Math.random()*720-360)+'deg');c.style.animationDelay=Math.random()*.3+'s';box.appendChild(c);setTimeout(()=>c.remove(),2200)}}

function boot(){
  const card=$('blackjackCard');if(!card)return;
  new MutationObserver(sync).observe(card,{attributes:true,subtree:true,childList:true,characterData:true,attributeFilter:['hidden','data-turn','data-status','data-result','data-me-cards','data-op-cards']});
  sync();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
