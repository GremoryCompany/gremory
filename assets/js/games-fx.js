// Efeitos visuais do Salão de jogos. Só mexe na aparência: regras, apostas e
// resultados continuam vindo do app.js / servidor.
const $=id=>document.getElementById(id);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- áudio sintetizado (ambiente do 21 Pesadelo) ----------
let ctx=null;
const audio=()=>{if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ctx=new C()}if(ctx.state==='suspended')ctx.resume().catch(()=>{});return ctx};
function tone(freq,dur,{type='sine',gain=.08,at=0,slide=0}={}){const a=audio();if(!a)return;const t=a.currentTime+at,o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq*slide),t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(a.destination);o.start(t);o.stop(t+dur+.05)}
function noiseBurst(dur=.25,{gain=.12,freq=900,q=.8,at=0}={}){const a=audio();if(!a)return;const len=Math.floor(a.sampleRate*dur),buf=a.createBuffer(1,len,a.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();s.buffer=buf;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;g.gain.value=gain;s.connect(f).connect(g).connect(a.destination);s.start(a.currentTime+at)}
const sfx={
 deal:()=>noiseBurst(.09,{gain:.09,freq:2400,q:1.4}),
 flip:()=>{noiseBurst(.06,{gain:.08,freq:3200});tone(880,.06,{type:'triangle',gain:.03})},
 mark:()=>tone(420,.12,{type:'triangle',gain:.07,slide:1.6}),
 win:()=>[523,659,784,1046].forEach((f,i)=>tone(f,.22,{type:'triangle',gain:.07,at:i*.09})),
 reelStop:i=>{noiseBurst(.07,{gain:.1,freq:700});tone(180+i*40,.09,{type:'square',gain:.03})},
 coin:()=>{tone(1320,.08,{type:'square',gain:.035});tone(1760,.12,{type:'square',gain:.03,at:.06})},
 heartbeat:(g=.5)=>{tone(55,.16,{gain:.35*g,slide:.6});tone(48,.2,{gain:.28*g,at:.18,slide:.6})},
 sting:()=>{tone(90,1.2,{type:'sawtooth',gain:.06,slide:.5});noiseBurst(.6,{gain:.2,freq:300,q:.4});tone(1400,.5,{type:'sawtooth',gain:.025,slide:.7})},
 creak:()=>{const a=audio();if(!a)return;tone(140+Math.random()*80,.9,{type:'sawtooth',gain:.018,slide:1.4})},
 hang:()=>{noiseBurst(.12,{gain:.12,freq:400});tone(120,.25,{type:'square',gain:.04,slide:.7})}
};
window.GremoryFX={sfx};

// ---------- utilitários ----------
function observe(el,fn,opts={childList:true,subtree:true,characterData:true}){if(!el)return;const mo=new MutationObserver(()=>{mo.disconnect();try{fn()}catch(e){console.warn('[GAMES FX]',e)}finally{mo.takeRecords();mo.observe(el,opts)}});mo.observe(el,opts);try{fn()}catch(e){console.warn('[GAMES FX]',e)}}
function burst(host,{count=26,chars=['✦','₹','★','◆'],colors=['#efc982','#ff6b82','#fff']}={}){if(reduce||!host)return;const r=host.getBoundingClientRect();const layer=document.createElement('div');layer.className='gfx-burst';layer.style.left=r.left+r.width/2+'px';layer.style.top=r.top+r.height/2+'px';for(let i=0;i<count;i++){const s=document.createElement('i');s.textContent=chars[i%chars.length];s.style.color=colors[i%colors.length];const ang=Math.random()*Math.PI*2,dist=80+Math.random()*180;s.style.setProperty('--dx',Math.cos(ang)*dist+'px');s.style.setProperty('--dy',(Math.sin(ang)*dist-60)+'px');s.style.setProperty('--r',(Math.random()*720-360)+'deg');s.style.animationDelay=Math.random()*.12+'s';layer.append(s)}document.body.append(layer);setTimeout(()=>layer.remove(),1600)}

// ---------- Jogo da velha ----------
const TTT_LINES=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const markSvg=v=>v==='O'?'<svg viewBox="0 0 100 100" class="ttt-mark o"><circle cx="50" cy="50" r="30"/></svg>':'<svg viewBox="0 0 100 100" class="ttt-mark x"><path d="M24 24 76 76"/><path d="M76 24 24 76"/></svg>';
let tttPrev=[];
function enhanceTtt(){const board=$('tttBoard');if(!board)return;const cells=[...board.querySelectorAll('.ttt-cell')];if(cells.length!==9){tttPrev=[];return}
 const vals=cells.map(c=>c.dataset.v??(c.textContent||'').trim());let fresh=false;
 cells.forEach((c,i)=>{const v=vals[i];c.dataset.v=v;if(v&&!c.querySelector('svg')){c.innerHTML=markSvg(v);c.setAttribute('aria-label',`Casa ${i+1}: ${v}`);if(tttPrev.length&&!tttPrev[i]){c.classList.add('ttt-new');fresh=true}else c.classList.add('ttt-static')}else if(!v)c.setAttribute('aria-label',`Casa ${i+1} vazia`)});
 if(fresh)sfx.mark();
 const line=TTT_LINES.find(l=>vals[l[0]]&&l.every(k=>vals[k]===vals[l[0]]));board.querySelector('.ttt-winline')?.remove();board.classList.toggle('ttt-won',!!line);
 if(line){line.forEach(k=>cells[k].classList.add('ttt-win'));const a=line[0],b=line[2],cx=k=>(k%3)*33.33+16.66,cy=k=>Math.floor(k/3)*33.33+16.66;const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('class','ttt-winline');svg.innerHTML=`<line x1="${cx(a)}" y1="${cy(a)}" x2="${cx(b)}" y2="${cy(b)}"/>`;board.append(svg);if(!tttPrev.length||TTT_LINES.every(l=>!(tttPrev[l[0]]&&l.every(k=>tttPrev[k]===tttPrev[l[0]]))))sfx.win()}
 tttPrev=vals;}

// ---------- Forca ----------
const GALLOWS=['<path class="g-base" d="M10 112h70"/><path class="g-base" d="M30 112V10h50v14"/>','<circle class="g-part" cx="80" cy="34" r="10"/>','<path class="g-part" d="M80 44v30"/>','<path class="g-part" d="M80 52 66 64"/>','<path class="g-part" d="M80 52l14 12"/>','<path class="g-part" d="M80 74 68 94"/>','<path class="g-part" d="M80 74l12 20"/>'];
let hangPrevMiss=-1,hangPrevMask='';
function enhanceHangman(){const panel=$('hangmanGamePanel');if(!panel)return;
 let fig=$('hangmanGallows');if(!fig){fig=document.createElement('div');fig.id='hangmanGallows';fig.className='hangman-gallows';const word=$('hangmanWord');word?.parentNode.insertBefore(fig,word)}
 const lives=String($('hangmanLives')?.textContent||''),max=Number(panel.dataset.max||6),miss=Number(panel.dataset.misses||0);
 const parts=Math.min(6,Math.round(miss*6/Math.max(1,max)));
 if(miss!==hangPrevMiss){fig.innerHTML=`<svg viewBox="0 0 110 120" aria-label="${miss} erro(s) de ${max}">${GALLOWS[0]}${GALLOWS.slice(1,parts+1).map((p,i)=>p.replace('class="g-part"',`class="g-part${i===parts-1&&miss>hangPrevMiss&&hangPrevMiss>=0?' g-new':''}"`)).join('')}</svg><div class="hangman-hearts">${Array.from({length:max},(_,i)=>`<i class="${i<max-miss?'on':''}">♥</i>`).join('')}</div>`;if(miss>hangPrevMiss&&hangPrevMiss>=0){sfx.hang();panel.classList.remove('hang-shake');void panel.offsetWidth;panel.classList.add('hang-shake')}hangPrevMiss=miss}
 const w=$('hangmanWord');if(w&&!w.querySelector('.hw-tile')){const mask=String(panel.dataset.mask||w.textContent.replace(/\s/g,''));const prev=hangPrevMask;w.innerHTML='';[...mask].forEach((ch,i)=>{if(ch===' '){w.append(Object.assign(document.createElement('span'),{className:'hw-gap'}));return}const t=document.createElement('span');t.className='hw-tile'+(ch!=='_'?' on':'');t.textContent=ch==='_'?'':ch;if(ch!=='_'&&prev&&prev[i]==='_'){t.classList.add('hw-new');t.style.animationDelay=(i*.05)+'s'}w.append(t)});if(prev&&mask!==prev&&mask.replace(/_/g,'').length>prev.replace(/_/g,'').length)sfx.flip();hangPrevMask=mask}
 void lives;}

// ---------- 21 / 21 Pesadelo ----------
let bjCounts={me:0,op:0},ambience=null;
function startAmbience(){if(ambience||localStorage.getItem('gremory:nightmareMute')==='1')return;const a=audio();if(!a)return;const master=a.createGain();master.gain.value=0;master.gain.linearRampToValueAtTime(.05,a.currentTime+2);master.connect(a.destination);
 const lp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=160;lp.connect(master);const oscs=[41,41.7,61.5].map(f=>{const o=a.createOscillator();o.type='sawtooth';o.frequency.value=f;o.connect(lp);o.start();return o});
 const lfo=a.createOscillator(),lg=a.createGain();lfo.frequency.value=.07;lg.gain.value=60;lfo.connect(lg).connect(lp.frequency);lfo.start();
 let beat=0;const timer=setInterval(()=>{if(!document.querySelector('[data-view="games"].active')||$('blackjackGamePanel')?.hidden){stopAmbience();return}const score=Number($('blackjackPlayerScore')?.textContent)||0;const fast=score>=17?2:score>=13?1:0;beat++;if(beat%(fast===2?1:fast===1?2:3)===0)sfx.heartbeat(fast===2?.9:.55);if(Math.random()<.06)sfx.creak()},520);
 ambience={stop(){clearInterval(timer);master.gain.cancelScheduledValues(a.currentTime);master.gain.setValueAtTime(master.gain.value,a.currentTime);master.gain.linearRampToValueAtTime(0,a.currentTime+.8);setTimeout(()=>{oscs.forEach(o=>o.stop());lfo.stop();master.disconnect()},900)}}}
function stopAmbience(){ambience?.stop();ambience=null}
function enhanceBlackjack(){const card=$('blackjackCard'),stage=$('blackjackGamePanel');if(!card)return;
 const gamesOn=!!document.querySelector('[data-view="games"].active')&&!document.hidden;const nightmare=(stage&&!stage.hidden)?card.dataset.mode==='nightmare':$('blackjackMode')?.value==='nightmare';
 card.classList.toggle('bj-nightmare',!!nightmare);card.classList.toggle('bj-playing',!!(stage&&!stage.hidden));
 if(gamesOn&&nightmare&&stage&&!stage.hidden)startAmbience();else stopAmbience();
 const mine=$('blackjackPlayer'),op=$('blackjackDealer');
 const tag=(box,key)=>{const cards=[...(box?.children||[])];if(cards.length<bjCounts[key])bjCounts[key]=0;cards.forEach((c,i)=>{c.style.setProperty('--k',i);if(i>=bjCounts[key]&&bjCounts[key]>=0&&!c.classList.contains('dealt')){c.classList.add('deal-in');c.style.animationDelay=((i-bjCounts[key])*.12)+'s';setTimeout(sfx.deal,(i-bjCounts[key])*120)}c.classList.add('dealt')});bjCounts[key]=cards.length};
 tag(mine,'me');tag(op,'op');
 const score=Number($('blackjackPlayerScore')?.textContent);card.classList.toggle('bj-danger',score>=18&&score<=21);card.classList.toggle('bj-bust',score>21||/Estourou/.test($('blackjackMyState')?.textContent||''));
 let mute=$('bjAmbienceBtn');if(!mute&&stage){mute=document.createElement('button');mute.id='bjAmbienceBtn';mute.type='button';mute.className='btn mini-btn bj-ambience';stage.querySelector('.big-game-title')?.append(mute);mute.onclick=()=>{const off=localStorage.getItem('gremory:nightmareMute')==='1';localStorage.setItem('gremory:nightmareMute',off?'0':'1');if(off)startAmbience();else stopAmbience();mute.textContent=off?'🔊 Ambiente':'🔇 Ambiente'}}
 if(mute){mute.hidden=!nightmare;mute.textContent=localStorage.getItem('gremory:nightmareMute')==='1'?'🔇 Ambiente':'🔊 Ambiente'}}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-nightmare-card]');if(!b||b.disabled)return;const card=$('blackjackCard');sfx.sting();if(!reduce&&card){card.classList.remove('bj-jolt');void card.offsetWidth;card.classList.add('bj-jolt')}},true);
$('blackjackMode')?.addEventListener('change',enhanceBlackjack);

// ---------- Slots ----------
function enhanceSlots(){const reels=[1,2,3].map(i=>$('slotReel'+i)).filter(Boolean);if(!reels.length)return;const machine=reels[0].parentElement;
 const spinning=reels.some(r=>r.classList.contains('spinning'));
 if(!spinning&&machine.dataset.wasSpinning==='1'){reels.forEach((r,i)=>{r.classList.remove('reel-stop');void r.offsetWidth;r.style.animationDelay=(i*.14)+'s';r.classList.add('reel-stop');setTimeout(()=>sfx.reelStop(i),i*140)})}
 machine.dataset.wasSpinning=spinning?'1':'0';machine.classList.toggle('is-spinning',spinning);
 const status=String($('slotsStatus')?.textContent||'');const win=/ganhou|JACKPOT/i.test(status);
 if(win&&machine.dataset.lastStatus!==status+($('slotsLastWin')?.textContent||'')){machine.classList.remove('slot-win');void machine.offsetWidth;machine.classList.add('slot-win');setTimeout(()=>{burst(machine,{count:/JACKPOT/.test(status)?60:24});sfx.coin()},420)}
 machine.dataset.lastStatus=win?status+($('slotsLastWin')?.textContent||''):'';}

// ---------- Corridas / atividades ----------
function enhanceActivities(){const stage=$('siteActivityStage');if(!stage||stage.hidden)return;stage.querySelectorAll('.race-lane').forEach((lane,i)=>{if(lane.querySelector('.lane-finish'))return;const f=document.createElement('i');f.className='lane-finish';lane.querySelector('.race-track')?.append(f);lane.style.setProperty('--lane',i)})}

// ---------- Hub do salão ----------
function buildHub(){const view=document.querySelector('[data-view="games"]');if(!view||view.querySelector('.gh-hub'))return;const head=view.querySelector('.games-page-head');const hub=document.createElement('nav');hub.className='gh-hub';hub.setAttribute('aria-label','Jogos');
 const items=[['grHub','🏎','Gremory Racing','Corrida online 3D'],['tttLobby','✕','Jogo da velha','Contra amigos'],['blackjackCard','🂡','21 e 21 Pesadelo','Cartas e terror'],['hangmanCard','A','Forca','Duelo de letras'],['slotsBalance','7','Slots','Rúpias'],['siteFishBtn','🎣','Pesca e mineração','XP e coleção'],['siteHorseChoice','🐎','Corrida de cavalos','Aposte no vencedor']];
 for(const [target,icon,title,sub] of items){const el=$(target);if(!el)continue;const b=document.createElement('button');b.type='button';b.className='gh-tile';b.innerHTML=`<span class="gh-icon">${icon}</span><b>${title}</b><small>${sub}</small>`;b.onclick=()=>{const box=el.closest('article,.gr-hub,.panel')||el;box.scrollIntoView({behavior:'smooth',block:'start'});box.classList.remove('gh-flash');void box.offsetWidth;box.classList.add('gh-flash')};hub.append(b)}
 head?.after(hub)}

function init(){buildHub();observe($('tttBoard'),enhanceTtt);observe($('hangmanGamePanel'),enhanceHangman,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-misses','data-mask','hidden']});
 const bj=$('blackjackCard');observe(bj,enhanceBlackjack,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','data-mode']});
 const slot=document.querySelector('.slots-card');observe(slot,enhanceSlots,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']});
 observe($('siteActivityStage'),enhanceActivities,{childList:true,attributes:true,attributeFilter:['hidden']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAmbience();else enhanceBlackjack()});
 const games=document.querySelector('[data-view="games"]');if(games)new MutationObserver(()=>enhanceBlackjack()).observe(games,{attributes:true,attributeFilter:['class']});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
