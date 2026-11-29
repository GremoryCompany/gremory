import { deadline } from './upload-flow.js';
import { saveDatabaseImage, mediaPath, mediaError } from './database-media.js';
import { initPublications } from './publications.js';
import { profileDetails } from './profile-details.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js';
import {ref,get,set,push,remove,onValue,query,orderByChild,limitToLast,serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';

// Momentos (antigo Grémorium): stories no topo, feed no meio, perfil em grade.
export function initCommunity({app,db,getUser,isAdmin,toast,getSelectedUid,bridgeRequest}){
 const $=id=>document.getElementById(id);
 const publications=initPublications({app,db,getUser,isAdmin,toast});
 const deleteImage=async url=>{const path=mediaPath(url);if(path)await remove(ref(db,`siteMedia/${path}`));};
 let posts={},stories={},following={},saved={},directory={},communityTab='home',searchTerm='',onlyFollowing=false,limit=20,subscriptions=[],postSub=null,rowSubs=[],busy=false,upload=null,storyUpload=null,epoch=0;
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const button=(text,action,cls='btn')=>{const b=node('button',text,cls);b.type='button';b.onclick=ev=>{ev?.stopPropagation?.();Promise.resolve().then(action).catch(e=>toast(e.message))};return b};
 const name=uid=>uid==='charlotte'?'Charlotte':directory[uid]?.nome||directory[uid]?.name||'Participante';
 const handle=uid=>directory[uid]?.username?'@'+directory[uid].username:'';
 const safeUrl=value=>{if(mediaPath(value))return value;try{const u=new URL(value);return u.protocol==='https:'?u.href:''}catch{return ''}};
 const avatarOf=uid=>safeUrl(directory[uid]?.avatar)||'/assets/img/profile.jpg';
 const ICON={
  heart:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3 4.9 13.4A4.7 4.7 0 0 1 12 7.2a4.7 4.7 0 0 1 7.1 6.2Z"/></svg>',
  comment:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.6a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.6-4.5A8.4 8.4 0 1 1 20.5 11.6Z"/></svg>',
  share:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 3-9.4 9.4M21 3l-6.2 18-3.2-8.6L3 9.2Z"/></svg>',
  save:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.5 21 12 15.6 5.5 21V4.5a1.5 1.5 0 0 1 1.5-1.5h10a1.5 1.5 0 0 1 1.5 1.5Z"/></svg>',
  more:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>'
 };
 const iconButton=(icon,label,action,cls='')=>{const b=button('',action,'mo-act '+cls);b.innerHTML=ICON[icon];b.setAttribute('aria-label',label);b.title=label;return b};
 function ago(ts){const t=Number(ts)||0;if(!t)return '';const s=Math.max(0,(Date.now()-t)/1000);if(s<60)return 'agora';if(s<3600)return Math.floor(s/60)+' min';if(s<86400)return Math.floor(s/3600)+' h';if(s<604800)return Math.floor(s/86400)+' d';return new Date(t).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'})}
 const expiredCleanup=new Set();
 async function cleanupExpiredStories(uid){for(const [id,story] of Object.entries(stories[uid]||{}).filter(([,story])=>Number(story.expiresAt)>0&&Number(story.expiresAt)<=Date.now()).slice(0,100)){const key=`${uid}/${id}`;if(expiredCleanup.has(key))continue;expiredCleanup.add(key);try{const path=mediaPath(story.mediaUrl);if(path===`stories/${uid}/${id}`)await remove(ref(db,`siteMedia/${path}`));await remove(ref(db,`communityStories/${key}`));}catch{expiredCleanup.delete(key);}}}
 const cleanupRows=()=>{rowSubs.splice(0).forEach(fn=>fn())};

 // ---------- Stories ----------
 const SEEN_KEY='gremory:storiesSeen';
 const seen=(()=>{try{return JSON.parse(localStorage.getItem(SEEN_KEY)||'{}')}catch{return{}}})();
 const markSeen=(owner,id)=>{seen[owner+'/'+id]=Date.now();try{const cut=Date.now()-2*86400000;for(const k of Object.keys(seen))if(seen[k]<cut)delete seen[k];localStorage.setItem(SEEN_KEY,JSON.stringify(seen))}catch{}};
 function activeStories(){const now=Date.now();return Object.entries(stories).flatMap(([owner,items])=>Object.entries(items||{}).filter(([,st])=>Number(st.expiresAt)>now&&Number(st.createdAt)<=now+60000).map(([id,st])=>({owner,id,...st})))}
 function storyGroups(){
  const groups=new Map();for(const st of activeStories().sort((a,b)=>a.createdAt-b.createdAt)){if(!groups.has(st.owner))groups.set(st.owner,[]);groups.get(st.owner).push(st)}
  const me=getUser()?.uid;
  return [...groups.entries()].map(([owner,items])=>({owner,items,unseen:items.some(st=>!seen[owner+'/'+st.id]),last:items[items.length-1].createdAt})).sort((a,b)=>(b.owner===me)-(a.owner===me)||(b.unseen-a.unseen)||(b.last-a.last));
 }
 const hasStory=uid=>activeStories().some(st=>st.owner===uid);
 function renderStories(){
  const strip=$('feedStories');if(!strip)return;strip.replaceChildren();const me=getUser()?.uid,groups=storyGroups(),mine=groups.find(g=>g.owner===me);
  const own=node('button',null,'feed-story-person mo-story-bubble mine'+(mine?(mine.unseen?' ring':' ring seen'):''));own.type='button';
  const ownImg=node('img');ownImg.alt='';ownImg.src=avatarOf(me);const ownFace=node('span',null,'mo-ring');ownFace.append(ownImg);if(!mine)ownFace.append(node('b','+','mo-plus'));own.append(ownFace,node('span',mine?'Seu story':'Criar story'));
  own.onclick=()=>{if(mine)openStories(groups.indexOf(mine));else $('feedStoryFile')?.click()};strip.append(own);
  if(mine){const add=node('button',null,'feed-story-person mo-story-bubble add');add.type='button';add.setAttribute('aria-label','Adicionar outro story');const f=node('span',null,'mo-ring');f.append(node('b','+','mo-plus big'));add.append(f,node('span','Adicionar'));add.onclick=()=>$('feedStoryFile')?.click();strip.append(add)}
  groups.forEach((g,index)=>{if(g.owner===me)return;const item=node('button',null,'feed-story-person mo-story-bubble ring'+(g.unseen?'':' seen'));item.type='button';const img=node('img');img.alt='';img.loading='lazy';img.src=avatarOf(g.owner);const face=node('span',null,'mo-ring');face.append(img);item.append(face,node('span',name(g.owner)));item.onclick=()=>openStories(index);strip.append(item)});
  if(groups.filter(g=>g.owner!==me).length===0)strip.append(node('small','Sem stories nas últimas 24 h. Seja o primeiro!','muted mo-story-empty'));
 }
 const viewer={groups:[],g:0,i:0,timer:0,start:0,paused:false,elapsed:0,DUR:5200};
 function openStories(groupIndex){viewer.groups=storyGroups();viewer.g=Math.max(0,groupIndex);viewer.i=Math.max(0,viewer.groups[viewer.g]?.items.findIndex(st=>!seen[st.owner+'/'+st.id])??0);if(viewer.i<0)viewer.i=0;$('feedStoryViewer').hidden=false;document.body.classList.add('mo-lock');showStory()}
 function closeStories(){cancelAnimationFrame(viewer.timer);$('feedStoryViewer').hidden=true;document.body.classList.remove('mo-lock');renderStories()}
 function showStory(){
  cancelAnimationFrame(viewer.timer);const group=viewer.groups[viewer.g];if(!group)return closeStories();const story=group.items[viewer.i];if(!story)return closeStories();
  markSeen(story.owner,story.id);const bars=$('feedStoryBars');bars.replaceChildren();group.items.forEach((_,k)=>{const bar=node('span');const fill=node('i');fill.style.width=k<viewer.i?'100%':'0%';bar.append(fill);bars.append(bar)});
  const head=$('feedStoryHead');head.replaceChildren();const av=node('img');av.src=avatarOf(story.owner);av.alt='';const who=node('button',name(story.owner),'mo-story-name');who.type='button';who.onclick=()=>{closeStories();showProfile(story.owner).catch(e=>toast(e.message))};head.append(av,who,node('small',ago(story.createdAt)));
  const body=$('feedStoryViewerContent');body.replaceChildren();const photo=node('img');photo.src=safeUrl(story.mediaUrl)||'/assets/img/profile.jpg';photo.alt=`Story de ${name(story.owner)}`;photo.className='mo-story-img';body.append(photo);
  const foot=$('feedStoryFoot');foot.replaceChildren();if(story.owner===getUser()?.uid||isAdmin())foot.append(button('Excluir story',async()=>{if(!confirm('Excluir este story?'))return;await remove(ref(db,`communityStories/${story.owner}/${story.id}`));await deleteImage(story.mediaUrl);closeStories();toast('Story excluído.')},'btn mo-story-del'));
  viewer.elapsed=0;viewer.start=performance.now();viewer.paused=false;
  const fill=bars.children[viewer.i]?.firstChild;
  const tick=now=>{if(!viewer.paused){const p=Math.min(1,(viewer.elapsed+(now-viewer.start))/viewer.DUR);if(fill)fill.style.width=(p*100)+'%';if(p>=1)return nextStory()}viewer.timer=requestAnimationFrame(tick)};viewer.timer=requestAnimationFrame(tick);
 }
 function nextStory(){const group=viewer.groups[viewer.g];if(group&&viewer.i<group.items.length-1)viewer.i++;else{viewer.g++;viewer.i=0}if(!viewer.groups[viewer.g])return closeStories();showStory()}
 function prevStory(){if(viewer.i>0)viewer.i--;else if(viewer.g>0){viewer.g--;viewer.i=viewer.groups[viewer.g].items.length-1}showStory()}
 const pause=on=>{if(on&&!viewer.paused){viewer.elapsed+=performance.now()-viewer.start;viewer.paused=true}else if(!on&&viewer.paused){viewer.start=performance.now();viewer.paused=false}};
 $('feedStoryClose')?.addEventListener('click',closeStories);
 $('feedStoryNext')?.addEventListener('click',nextStory);$('feedStoryPrev')?.addEventListener('click',prevStory);
 for(const id of ['feedStoryNext','feedStoryPrev']){const el=$(id);el?.addEventListener('pointerdown',()=>pause(true));el?.addEventListener('pointerup',()=>pause(false));el?.addEventListener('pointerleave',()=>pause(false))}
 $('feedStoryViewer')?.addEventListener('click',event=>{if(event.target.id==='feedStoryViewer')closeStories()});
 document.addEventListener('keydown',e=>{if($('feedStoryViewer')?.hidden!==false)return;if(e.key==='Escape')closeStories();else if(e.key==='ArrowRight')nextStory();else if(e.key==='ArrowLeft')prevStory()});
 $('feedStoryFile')?.addEventListener('change',async event=>{
  const user=getUser(),file=event.target.files?.[0],status=$('feedStoryStatus'),version=epoch;if(!user||!file)return;
  if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type)||file.size>5*1024*1024){status.textContent='Story aceita JPG, PNG, GIF ou WebP até 5 MB.';event.target.value='';return}
  const id=push(ref(db,`communityStories/${user.uid}`)).key,storagePath=`stories/${user.uid}/${id}`,key=`siteMedia/${storagePath}`;let storyPublicationStarted=false;
  try{
    event.target.disabled=true;const controller=new AbortController();storyUpload={cancel:()=>controller.abort()};
    const result=await saveDatabaseImage(file,{kind:'stories',uid:user.uid,id,expiresAt:Date.now()+86400000,signal:controller.signal,write:(path,value)=>set(ref(db,path),value),onStage:message=>{if(version===epoch)status.textContent=message}});
    const mediaUrl=result.reference;if(version!==epoch)throw Object.assign(new Error('Sessão alterada'),{code:'storage/canceled'});storyPublicationStarted=true;await deadline(set(ref(db,`communityStories/${user.uid}/${id}`),{uid:user.uid,mediaUrl,storagePath:'rtdb:'+storagePath,createdAt:Date.now(),expiresAt:Date.now()+86400000}),15000,'upload/publish-timeout');status.textContent='Story publicado! Fica visível por 24 horas.';setTimeout(()=>{if(status.textContent.startsWith('Story publicado'))status.textContent=''},5000);
  }catch(e){if(!storyPublicationStarted)await deadline(remove(ref(db,key)),5000,'upload/cleanup-timeout').catch(()=>{});if(version===epoch){status.textContent=mediaError(e);toast(mediaError(e))}}finally{storyUpload=null;event.target.disabled=false;event.target.value=''}
 });

 // ---------- Navegação ----------
 function subscribePosts(){postSub?.();postSub=onValue(query(ref(db,'communityPosts'),orderByChild('createdAt'),limitToLast(limit)),sn=>{posts=sn.val()||{};render()},e=>{$('feedList').textContent='Não foi possível carregar o feed. Verifique as regras do Firebase.';toast(e.message)})}
 function openComposer(open){const sheet=$('feedComposer');if(!sheet)return;sheet.hidden=!open;document.body.classList.toggle('mo-lock',open);if(open)setTimeout(()=>$('feedText')?.focus({preventScroll:true}),60)}
 function setCommunityTab(tab){
  if(tab==='create'){openComposer(true);return}
  communityTab=tab;const view=document.querySelector('.community-view');view?.setAttribute('data-community-view',tab);document.querySelectorAll('[data-community-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.communityTab===tab);b.setAttribute('aria-pressed',String(b.dataset.communityTab===tab))});
  const explore=$('feedDiscover');if(explore)explore.hidden=tab!=='explore';
  if(tab!=='explore'){searchTerm='';if($('feedDiscoverQuery'))$('feedDiscoverQuery').value='';}
  if(tab==='explore')setTimeout(()=>$('feedDiscoverQuery')?.focus({preventScroll:true}),50);
  if(tab==='profile')showProfile(getUser()?.uid).catch(e=>toast(e.message));else closeProfile();
  render();renderDiscover();
 }
 function closeProfile(){const box=$('feedProfile');if(box)box.hidden=true;document.querySelector('.community-view')?.classList.remove('mo-viewing-profile')}
 function renderDiscover(){const box=$('feedDiscoverResults');if(!box)return;box.replaceChildren();if(communityTab!=='explore')return;
  const term=searchTerm.replace(/^[@#]/,'').toLocaleLowerCase('pt-BR');if(!term){box.append(node('p','Pesquise pelo nome, arroba ou por um assunto das publicações.','muted'));return}
  for(const [uid,person] of Object.entries(directory).filter(([uid,v])=>[v.nome,v.username,v.name].some(n=>String(n||'').toLowerCase().includes(term))).slice(0,20)){
   const b=node('button',null,'gremorium-person-result mo-person');b.type='button';const im=node('img');im.src=avatarOf(uid);im.alt='';im.loading='lazy';const t=node('span');t.append(node('b',person.nome||person.name||'Participante'),node('small',person.username?'@'+person.username:''));b.append(im,t);b.onclick=()=>showProfile(uid).catch(e=>toast(e.message));box.append(b);
  }
  if(!box.children.length)box.append(node('p','Nenhum perfil encontrado.','muted'));
 }
 function richCaption(container,text){const re=/(#[\p{L}\p{N}_]{2,50}|@[a-z][a-z0-9_]{2,19})/giu;let last=0;for(const hit of String(text||'').matchAll(re)){const at=hit.index;container.append(document.createTextNode(text.slice(last,at)));const term=hit[0],b=button(term,()=>{if(term.startsWith('#')){setCommunityTab('explore');$('feedDiscoverQuery').value=term;searchTerm=term.toLowerCase();render();renderDiscover();}else{const user=Object.entries(directory).find(([,p])=>String(p.username||'').toLowerCase()===term.slice(1).toLowerCase());if(user)showProfile(user[0]);else toast('Perfil não encontrado.')}});b.className='gremorium-caption-link';container.append(b);last=at+term.length;}container.append(document.createTextNode(text.slice(last)));}
 $('feedCreateBtn')?.addEventListener('click',()=>openComposer(true));
 $('feedComposerClose')?.addEventListener('click',()=>openComposer(false));
 $('feedComposer')?.addEventListener('click',e=>{if(e.target.id==='feedComposer')openComposer(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('feedComposer')?.hidden===false)openComposer(false)});
 document.querySelectorAll('[data-community-tab]').forEach(b=>b.addEventListener('click',()=>setCommunityTab(b.dataset.communityTab)));
 $('feedDiscoverQuery')?.addEventListener('input',e=>{searchTerm=String(e.target.value||'').trim().toLowerCase();renderDiscover();render()});
 let previewUrl='';
 $('feedFile')?.addEventListener('change',e=>{const f=e.target.files?.[0],img=$('feedFilePreview');if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl='';if(f&&/^image\//.test(f.type)){previewUrl=URL.createObjectURL(f);img.src=previewUrl;img.hidden=false;$('feedDrop')?.classList.add('has-file')}else{img.hidden=true;img.removeAttribute('src');$('feedDrop')?.classList.remove('has-file')}});

 // ---------- Feed ----------
 function heartBurst(target){const h=node('span',null,'mo-burst');h.innerHTML=ICON.heart;target.append(h);setTimeout(()=>h.remove(),900)}
 function postCard(id,p){
  const card=node('article',null,'feed-post mo-post'),head=node('header',null,'feed-post-head mo-post-head');
  const face=node('button',null,'mo-face'+(hasStory(p.uid)?' ring':''));face.type='button';face.setAttribute('aria-label','Perfil de '+name(p.uid));const avatar=node('img');avatar.src=avatarOf(p.uid);avatar.alt='';avatar.loading='lazy';avatar.className='feed-post-avatar';face.append(avatar);face.onclick=()=>showProfile(p.uid).catch(e=>toast(e.message));
  const author=node('div',null,'feed-author mo-author');const nm=button(name(p.uid),()=>showProfile(p.uid),'mo-name');author.append(nm);const meta=node('small',[handle(p.uid),ago(p.createdAt)].filter(Boolean).join(' · '));meta.title=new Date(p.createdAt).toLocaleString('pt-BR');author.append(meta);
  head.append(face,author);
  const own=p.uid===getUser()?.uid,admin=isAdmin();
  const more=iconButton('more','Mais opções',()=>{menu.hidden=!menu.hidden},'mo-more-btn');const menu=node('div',null,'mo-menu');menu.hidden=true;
  menu.append(button('Copiar link',async()=>{await navigator.clipboard.writeText(location.origin+'/#feed');toast('Link copiado.');menu.hidden=true},'mo-menu-item'));
  if(p.uid!==getUser()?.uid&&p.uid!=='charlotte')menu.append(button(following[p.uid]?'Deixar de seguir':'Seguir',async()=>{const r=ref(db,`communityFollowing/${getUser().uid}/${p.uid}`);await(following[p.uid]?remove(r):set(r,true));menu.hidden=true},'mo-menu-item'));
  if(admin)menu.append(button('Compartilhar nos canais',()=>{menu.hidden=true;publications.choose(id)},'mo-menu-item'));
  if(own||admin)menu.append(button('Excluir publicação',async()=>{if(!confirm('Excluir esta publicação?'))return;await remove(ref(db,`communityPosts/${id}`));await deleteImage(p.mediaUrl)},'mo-menu-item danger'));
  head.append(more,menu);card.append(head);
  let liked=false,likeCount=0;
  const doLike=async(force)=>{if(!getUser())return;if(force&&liked)return;const path=ref(db,`communityLikes/${id}/${getUser().uid}`),wasLiked=liked;like.disabled=true;try{await(wasLiked?remove(path):set(path,true));if(!wasLiked)window.dispatchEvent(new CustomEvent('gremory:social',{detail:{action:'like',itemId:`${id}_like_${getUser().uid}`}}))}finally{like.disabled=false}};
  const url=safeUrl(p.mediaUrl);
  if(url){const wrap=node('div',null,'mo-media');const media=node(p.mediaKind==='video'?'video':'img');media.className='feed-media';media.src=url;if(p.mediaKind==='video'){media.controls=true;media.playsInline=true;media.preload='metadata';media.addEventListener('play',()=>{document.querySelectorAll('#feedList video').forEach(other=>{if(other!==media)other.pause()})})}else{media.loading='lazy';media.alt='Imagem da publicação';media.decoding='async';media.addEventListener('load',()=>{if(!mediaPath(media.getAttribute('src')))wrap.classList.add('loaded')})}media.onerror=()=>{wrap.replaceChildren(node('p','Mídia indisponível. O link pode ter expirado.','muted mo-media-missing'))};wrap.append(media);
   let lastTap=0;wrap.addEventListener('pointerup',ev=>{if(p.mediaKind==='video')return;const now=Date.now();if(now-lastTap<320){heartBurst(wrap);doLike(true).catch(e=>toast(e.message));lastTap=0}else lastTap=now});wrap.addEventListener('dblclick',e=>e.preventDefault());card.append(wrap)}
  else if(p.text){const t=node('div',null,'mo-textpost');richCaption(t,p.text);card.append(t)}
  const actions=node('div',null,'feed-actions mo-actions');
  const like=iconButton('heart','Curtir',()=>doLike(false),'mo-like');
  const comment=iconButton('comment','Comentários',()=>toggleComments(true));
  const share=iconButton('share','Compartilhar',async()=>{const link=location.origin+'/#feed';const title='Publicação de '+name(p.uid);if(navigator.share)await navigator.share({title,text:String(p.text||'').slice(0,160),url:link}).catch(()=>{});else{await navigator.clipboard.writeText(link);toast('Link da comunidade copiado.')}});
  const save=iconButton('save',saved[id]?'Remover dos salvos':'Salvar',async()=>{const r=ref(db,`communitySaved/${getUser().uid}/${id}`);await(saved[id]?remove(r):set(r,true));toast(saved[id]?'Removido dos salvos.':'Publicação salva.');},'mo-save'+(saved[id]?' on':''));
  actions.append(like,comment,share,node('span',null,'mo-spacer'),save);card.append(actions);
  const likes=node('strong','Seja o primeiro a curtir','mo-likes');card.append(likes);
  rowSubs.push(onValue(ref(db,`communityLikes/${id}`),sn=>{const all=sn.val()||{};const was=liked;liked=!!all[getUser()?.uid];likeCount=Object.keys(all).length;like.classList.toggle('on',liked);if(liked&&!was)like.classList.add('pop'),setTimeout(()=>like.classList.remove('pop'),400);like.setAttribute('aria-pressed',String(liked));likes.textContent=likeCount?`${likeCount} curtida${likeCount>1?'s':''}`:'Seja o primeiro a curtir'}));
  if(url&&p.text){const caption=node('p',null,'feed-post-text mo-caption');const who=button(name(p.uid),()=>showProfile(p.uid),'mo-name');caption.append(who,document.createTextNode(' '));const body=node('span');richCaption(body,p.text);caption.append(body);if(String(p.text).length>180){caption.classList.add('clamp');const moreTxt=button('mais',()=>{caption.classList.remove('clamp');moreTxt.remove()},'mo-link');card.append(caption,moreTxt)}else card.append(caption)}
  const comments=node('div',null,'feed-comments mo-comments');let commentSub=null,opened=false;
  const toggle=button('Ver comentários',()=>toggleComments(),'mo-link mo-comments-toggle');
  const list=node('div',null,'mo-comment-list'),form=node('form',null,'feed-comment-form mo-comment-form'),input=node('input');input.required=true;input.maxLength=500;input.placeholder='Adicione um comentário…';input.setAttribute('aria-label','Comentário');const send=node('button','Publicar','mo-link strong');send.type='submit';form.append(input,send);comments.append(list);
  function toggleComments(focus=false){if(opened&&!focus){opened=false;list.hidden=true;toggle.textContent='Ver comentários';commentSub?.();commentSub=null;return}if(!opened){opened=true;list.hidden=false;toggle.textContent='Ocultar comentários';commentSub=onValue(query(ref(db,`communityComments/${id}`),orderByChild('createdAt'),limitToLast(30)),sn=>{list.replaceChildren();const all=Object.entries(sn.val()||{});if(!all.length)list.append(node('small','Nenhum comentário ainda.','muted'));for(const [cid,c] of all){const row=node('div',null,'feed-comment mo-comment');const im=node('img');im.src=avatarOf(c.uid);im.alt='';im.loading='lazy';const txt=node('p');txt.append(button(name(c.uid),()=>showProfile(c.uid),'mo-name'),document.createTextNode(' '+(c.text||'')));const tm=node('small',ago(c.createdAt));row.append(im,txt,tm);if(c.uid===getUser()?.uid||isAdmin())row.append(button('Apagar',()=>remove(ref(db,`communityComments/${id}/${cid}`)),'mo-link danger'));list.append(row)}});rowSubs.push(()=>commentSub?.())}if(focus)input.focus()}
  form.onsubmit=async e=>{e.preventDefault();if(!input.value.trim())return;send.disabled=true;try{const c=await push(ref(db,`communityComments/${id}`),{uid:getUser().uid,text:input.value.trim(),createdAt:serverTimestamp()});window.dispatchEvent(new CustomEvent('gremory:social',{detail:{action:'comment',itemId:`${id}_comment_${c.key}`}}));input.value='';if(!opened)toggleComments()}catch(err){toast(err.message)}finally{send.disabled=false}};
  card.append(toggle,comments,form);
  return card;
 }
 function render(){
  cleanupRows();const box=$('feedList');box.replaceChildren();
  const term=searchTerm.replace(/^[#@]/,'');
  const rows=Object.entries(posts).filter(([id,p])=>(communityTab!=='saved'||saved[id])&&(communityTab!=='videos'||p.mediaKind==='video')&&(!onlyFollowing||following[p.uid]||p.uid===getUser()?.uid)&&(communityTab!=='explore'||!searchTerm||String(p.text||'').toLowerCase().includes(term)||String(directory[p.uid]?.username||'').toLowerCase().includes(term))).sort((a,b)=>b[1].createdAt-a[1].createdAt);
  rows.forEach(([id,p],index)=>{const card=postCard(id,p);card.style.setProperty('--i',String(Math.min(index,8)));box.append(card)});
  if(!rows.length){const empty=node('div',null,'empty-state mo-empty');empty.append(node('b',communityTab==='saved'?'☆':communityTab==='videos'?'▶':'◇'),node('p',communityTab==='saved'?'Você ainda não salvou publicações.':communityTab==='videos'?'Nenhum vídeo por aqui ainda.':onlyFollowing?'Nenhuma publicação de quem você segue. Explore e siga mais pessoas!':'Nenhuma publicação encontrada.'));if(communityTab==='home')empty.append(button('Criar a primeira publicação',()=>openComposer(true),'btn primary'));box.append(empty)}
  $('feedMore').hidden=Object.keys(posts).length<limit;
 }

 // ---------- Perfil ----------
 async function showProfile(uid){
  if(!uid)return;const box=$('feedProfile'),view=document.querySelector('.community-view');box.hidden=false;view?.classList.add('mo-viewing-profile');box.replaceChildren(node('div','Carregando perfil…','mo-profile-loading'));const version=epoch;
  window.scrollTo({top:Math.max(0,(view?.getBoundingClientRect().top||0)+scrollY-90),behavior:'smooth'});
  const [badgesSn,equippedSn,followingSn]=await Promise.all([get(ref(db,`profileBadges/${uid}`)),get(ref(db,`profileEquippedBadge/${uid}`)),get(ref(db,`communityFollowing/${uid}`))]);if(version!==epoch)return;
  const badges=badgesSn.val()||{},equipped=equippedSn.val(),mine=uid===getUser()?.uid,person=directory[uid]||{};
  const details=profileDetails(person.details);box.dataset.profileAccent=details.accent;box.replaceChildren();
  const top=node('div',null,'mo-profile-top');top.append(button('‹ Voltar',()=>{if(communityTab==='profile')setCommunityTab('home');else closeProfile()},'btn mo-back'));box.append(top);
  const banner=node('div',null,'mo-banner');const bUrl=safeUrl(person.banner);if(bUrl){const bi=node('img');bi.src=bUrl;bi.alt='';banner.append(bi)}else banner.classList.add('empty');box.append(banner);
  const header=node('div',null,'feed-profile-header mo-profile-head');const face=node('span',null,'mo-face big'+(hasStory(uid)?' ring':''));const photo=node('img');photo.src=avatarOf(uid);photo.alt='';photo.className='feed-post-avatar';face.append(photo);if(hasStory(uid)){face.role='button';face.tabIndex=0;face.onclick=()=>{const groups=storyGroups();openStories(groups.findIndex(g=>g.owner===uid))}}
  const own=Object.values(posts).filter(post=>post.uid===uid);
  const stats=node('div',null,'mo-stats');for(const [n,l] of [[own.length,'publicações'],[Object.keys(followingSn.val()||{}).length,'seguindo']]){const s=node('div');s.append(node('b',String(n)),node('span',l));stats.append(s)}
  header.append(face,stats);box.append(header);
  const identity=node('div',null,'mo-identity');identity.append(node('h3',name(uid)),node('p',handle(uid)||'@participante','muted'));if(badges[equipped])identity.append(node('span',`${badges[equipped].icon} ${badges[equipped].name}`,'profile-badge mo-badge'));identity.append(node('p',person.bio||'Nenhuma biografia adicionada.','mo-bio'));
  const extra=node('div',null,'social-profile-chips mo-chips');for(const [key,label]of [['pronouns','Pronomes'],['favoriteGame','Joga'],['interests','Curte'],['lookingFor','Bora?']])if(details[key])extra.append(node('span',label+': '+details[key]));if(details.website){const link=node('a','Meu link ↗','mini-btn');link.href=details.website;link.target='_blank';link.rel='noopener noreferrer';extra.append(link)}if(extra.children.length)identity.append(extra);box.append(identity);
  const acts=node('div',null,'mo-profile-actions');
  if(mine){acts.append(button('Editar perfil',()=>window.dispatchEvent(new CustomEvent('gremory:open-profile')),'btn'),button('＋ Story',()=>$('feedStoryFile')?.click(),'btn'))}
  else if(uid!=='charlotte'){const f=!!following[uid];acts.append(button(f?'Seguindo ✓':'Seguir',async()=>{const r=ref(db,`communityFollowing/${getUser().uid}/${uid}`);await(following[uid]?remove(r):set(r,true));following[uid]=!f||undefined;await showProfile(uid)},f?'btn':'btn primary'),button('Mensagem',()=>document.querySelector('[data-route="friends"]')?.click(),'btn'))}
  box.append(acts);
  const grid=node('div',null,'feed-profile-gallery mo-grid');
  for(const [pid,post] of Object.entries(posts).filter(([,post])=>post.uid===uid).sort((a,b)=>b[1].createdAt-a[1].createdAt).slice(0,30)){
    const tile=node('button',null,'mo-tile');tile.type='button';const u=safeUrl(post.mediaUrl);
    if(u&&post.mediaKind==='image'){const im=node('img');im.src=u;im.alt=post.text||'Foto publicada';im.loading='lazy';tile.append(im)}else if(u){tile.append(node('span','▶','mo-tile-video'))}else tile.append(node('span',String(post.text||'').slice(0,90),'mo-tile-text'));
    tile.onclick=()=>{const view=document.createElement('div');view.className='mo-sheet';view.setAttribute('role','dialog');view.setAttribute('aria-modal','true');const cardBox=node('div',null,'mo-sheet-card mo-post-sheet');const close=button('✕',()=>{view.remove();document.body.classList.remove('mo-lock')},'btn mo-icon-btn mo-sheet-x');close.setAttribute('aria-label','Fechar');cardBox.append(close,postCard(pid,post));view.append(cardBox);view.onclick=e=>{if(e.target===view)close.click()};document.body.append(view);document.body.classList.add('mo-lock')};
    grid.append(tile);
  }
  box.append(node('div','▦ Publicações','mo-grid-title'),grid);if(!grid.children.length)box.append(node('p',mine?'Você ainda não publicou nada. Que tal começar agora?':'Nenhuma publicação recente.','muted mo-grid-empty'));
  if(mine){const det=node('details',null,'mo-badges');det.append(node('summary','Emblemas e conquistas'));const list=node('div',null,'mo-badge-list');for(const [id,badge] of Object.entries(badges)){list.append(button(`${badge.icon} ${badge.name}${id===equipped?' • equipado':''}`,async()=>{await set(ref(db,`profileEquippedBadge/${uid}`),id);await showProfile(uid)}))}if(!Object.keys(badges).length)list.append(node('p','Você ainda não recebeu emblemas.','muted'));else list.append(button('Remover emblema equipado',async()=>{await remove(ref(db,`profileEquippedBadge/${uid}`));await showProfile(uid)}));det.append(list);box.append(det);
   det.addEventListener('toggle',async()=>{if(!det.open||det.dataset.loaded)return;det.dataset.loaded='1';const ach=(await get(ref(db,`charlotteSync/${uid}/achievements`))).val()||{};if(version!==epoch)return;for(const a of Array.isArray(ach.unlocked)?ach.unlocked:[]){list.append(button(`${a.emoji||'🏆'} Equipar ${a.name||a.id}`,async()=>{await bridgeRequest('equip_achievement',{achievementId:String(a.id)},25000,false);await showProfile(uid)}))}});
  }
 }

 // ---------- Publicar ----------
 $('feedForm').onsubmit=async e=>{
  e.preventDefault();if(busy||!getUser())return;const text=$('feedText').value.trim(),file=$('feedFile').files[0];let mediaUrl=safeUrl($('feedUrl').value.trim()),mediaKind=$('feedKind').value,storagePath='';
  if($('feedUrl').value.trim()&&!mediaUrl)return toast('Use um link HTTPS válido.');if(!text&&!file&&!mediaUrl)return toast('Escreva algo ou selecione uma mídia.');
  const destinations=publications.selected();const uid=getUser().uid,version=epoch,post=push(ref(db,'communityPosts'));let publicationStarted=false;busy=true;const submit=e.target.querySelector('button[type="submit"]');submit.disabled=true;
  try{
   if(file){
    mediaKind='image';storagePath=`community/${uid}/${post.key}`;
    const controller=new AbortController();upload={cancel:()=>controller.abort()};
    const result=await saveDatabaseImage(file,{kind:'community',uid,id:post.key,signal:controller.signal,write:(path,value)=>set(ref(db,path),value),onStage:message=>{if(version===epoch)$('feedProgress').textContent=message}});
    mediaUrl=result.reference;
   }
   if(version!==epoch)throw new Error('Sessão alterada. Entre novamente.');publicationStarted=true;$('feedProgress').textContent='Arquivo enviado. Confirmando publicação…';await deadline(set(post,{uid,text,mediaUrl,mediaKind,storagePath,createdAt:serverTimestamp()}),15000,'upload/publish-timeout');window.dispatchEvent(new CustomEvent('gremory:social',{detail:{action:'post',itemId:post.key}}));let deliveryWarning='';if(destinations.length){try{await publications.enqueue(post.key,destinations)}catch{deliveryWarning=' A publicação foi salva, mas o envio externo não foi confirmado. Confira o histórico na Administração.';}}e.target.reset();$('feedFile').dispatchEvent(new Event('change'));$('feedProgress').textContent='';openComposer(false);setCommunityTab('home');toast(deliveryWarning||'Publicado no Momentos!');
  }catch(err){if(storagePath&&!publicationStarted)await deadline(remove(ref(db,`siteMedia/${storagePath}`)),5000,'upload/cleanup-timeout').catch(()=>{});if(version===epoch){$('feedProgress').textContent=err.code?mediaError(err):err.message;toast(err.code?mediaError(err):err.message)}}finally{busy=false;submit.disabled=false;upload=null}
 };
 $('feedAll').onclick=()=>{onlyFollowing=false;$('feedAll').classList.add('active');$('feedFollowing').classList.remove('active');render()};$('feedFollowing').onclick=()=>{onlyFollowing=true;$('feedFollowing').classList.add('active');$('feedAll').classList.remove('active');render()};$('feedRefresh').onclick=()=>{subscribePosts();toast('Feed atualizado.')};$('feedMore').onclick=()=>{limit+=20;subscribePosts()};
 $('adminBadgeForm').onsubmit=async e=>{e.preventDefault();if(!isAdmin())return;const uid=getSelectedUid(),id=$('adminBadgeId').value.trim();if(!uid)return toast('Localize o usuário primeiro.');try{await set(ref(db,`profileBadges/${uid}/${id}`),{name:$('adminBadgeName').value.trim(),icon:$('adminBadgeIcon').value.trim()});toast('Emblema concedido.')}catch(e){toast(e.message)}};
 $('adminBadgeRevoke').onclick=async()=>{if(!isAdmin()||!getSelectedUid())return;const id=$('adminBadgeId').value.trim();if(!/^[a-z0-9_-]{3,40}$/.test(id))return toast('Informe um ID válido.');try{await remove(ref(db,`profileBadges/${getSelectedUid()}/${id}`));toast('Emblema revogado.')}catch(e){toast(e.message)}};
 setInterval(()=>{if(document.querySelector('.community-view.active')&&!document.hidden)renderStories()},60000);
 onAuthStateChanged(getAuth(app),user=>{epoch++;upload?.cancel();storyUpload?.cancel();postSub?.();subscriptions.splice(0).forEach(fn=>fn());cleanupRows();posts={};stories={};directory={};following={};saved={};communityTab='home';searchTerm='';limit=20;openComposer(false);document.querySelectorAll('[data-community-tab]').forEach(b=>b.classList.toggle('active',b.dataset.communityTab==='home'));closeProfile();$('feedList').replaceChildren();if(!user)return;subscriptions.push(onValue(ref(db,'directory'),sn=>{directory=sn.val()||{};render();renderStories()}));subscriptions.push(onValue(ref(db,'communityStories'),sn=>{stories=sn.val()||{};renderStories();cleanupExpiredStories(user.uid)},e=>{console.warn('[STORIES]',e?.message);$('feedStories').textContent='Stories indisponíveis. Verifique as regras Firebase.'}));subscriptions.push(onValue(ref(db,`communityFollowing/${user.uid}`),sn=>{following=sn.val()||{};render()}));subscriptions.push(onValue(ref(db,`communitySaved/${user.uid}`),sn=>{saved=sn.val()||{};render()},e=>console.warn('[MOMENTOS SALVOS]',e.message)));subscribePosts()});
}
