import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js';
import {ref,onValue,set,update,query,limitToLast} from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';
import {deadline} from './upload-flow.js';
const ADMIN='losermodder@gmail.com';
export function initPublications({app,db,getUser,isAdmin,toast}){
 const $=id=>document.getElementById(id);let targets={},receipts={},unsubs=[],epoch=0,administrator=false;
 const statuses={pending:'Aguardando o bot',preparing:'Preparando',sending:'Enviando',sent:'Enviado',failed:'Falha antes do envio',review:'Confira o destino antes de repetir'};
 function render(){
  const box=$('feedPublicationTargets');if(!box)return;const checked=new Set(selected());box.replaceChildren();$('feedPublicationOptions').hidden=!administrator;
  for(const [id,target]of Object.entries(targets).filter(([,v])=>v.enabled)){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=id;input.name='publicationTarget';input.checked=checked.has(id);label.append(input,document.createTextNode(' '+target.label+' · '+(target.platform==='discord'?'Discord':'WhatsApp')));box.append(label);}
  if(!box.children.length)box.textContent='Cadastre os destinos em Administração → Publicações.';
  const list=$('publicationDestinationList');list?.replaceChildren();
  for(const [id,target]of Object.entries(targets)){const row=document.createElement('div');row.className='admin-row-actions';const text=document.createElement('span');text.textContent=target.label+' · '+target.platform+' · '+(target.enabled?'ativo':'pausado');const button=document.createElement('button');button.type='button';button.className='btn';button.textContent=target.enabled?'Pausar':'Ativar';button.onclick=()=>update(ref(db,`publicationDestinations/${id}`),{enabled:!target.enabled}).catch(error=>toast(error.message));row.append(text,button);list?.append(row);}
  const history=$('publicationDeliveryList');history?.replaceChildren();
  for(const [platform,items]of Object.entries(receipts))for(const [jobId,job] of Object.entries(items||{}).sort((a,b)=>b[1].createdAt-a[1].createdAt).slice(0,30)){const line=document.createElement('p');line.textContent=new Date(job.createdAt).toLocaleString('pt-BR')+' · '+(targets[job.destinationId]?.label||job.destinationId)+' · '+(statuses[job.status]||job.status)+(job.error?' — '+job.error:'');if(job.status==='failed'){const retry=document.createElement('button');retry.type='button';retry.className='btn';retry.textContent='Tentar envio novamente';retry.onclick=async()=>{retry.disabled=true;try{await update(ref(db,`publicationOutbox/${platform}/${jobId}`),{status:'pending',owner:null,error:null,startedAt:null,finishedAt:null,destinationAddress:targets[job.destinationId]?.address||'',destinationGuildId:targets[job.destinationId]?.guildId||''});}catch{toast('Não foi possível reenviar. Confira se o destino está ativo.');}finally{retry.disabled=false;}};line.append(' ',retry);}history?.append(line);}
 }
 function selected(){return [...document.querySelectorAll('#feedPublicationTargets input:checked')].map(input=>input.value);}
 async function enqueue(postId,ids=selected()){
  if(!ids.length)return 0;if(!isAdmin())throw Error('Publicação externa restrita ao administrador.');
  const uid=getUser()?.uid;if(!uid)throw Error('Entre na sua conta.');const patch={};
  for(const id of [...new Set(ids)]){const target=targets[id];if(!target?.enabled)throw Error('Um dos destinos está pausado.');patch[`publicationOutbox/${target.platform}/${postId}_${id}`]={postId,destinationId:id,requestedBy:uid,createdAt:Date.now(),status:'pending',destinationAddress:target.address,destinationGuildId:target.guildId||''};}
  // A permanent deterministic ID prevents a second click from sending the same post twice.
  await deadline(update(ref(db),patch),15000,'PUBLICATION_TIMEOUT');return ids.length;
 }
 async function choose(postId){
  if(!isAdmin())return;const available=Object.entries(targets).filter(([,target])=>target.enabled);if(!available.length)return toast('Cadastre os destinos em Administração → Publicações.');
  const dialog=$('publicationChooseDialog'),list=$('publicationChooseList'),status=$('publicationChooseStatus');list.replaceChildren();status.textContent='Selecione os destinos para esta publicação.';
  for(const [id,target]of available){const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=id;label.append(input,document.createTextNode(' '+target.label+' · '+target.platform));list.append(label);}
  dialog.showModal();$('publicationChooseCancel').onclick=()=>dialog.close();$('publicationChooseSend').onclick=async()=>{const ids=[...list.querySelectorAll('input:checked')].map(input=>input.value);if(!ids.length){status.textContent='Escolha pelo menos um destino.';return;}const button=$('publicationChooseSend');button.disabled=true;try{await enqueue(postId,ids);dialog.close();toast('Envio agendado. Acompanhe por destino na Administração.');}catch(error){status.textContent=error.code==='PUBLICATION_TIMEOUT'?'O banco ainda não confirmou. Confira o histórico antes de repetir.':'Não foi possível agendar. Confira se esta publicação já foi enviada a esse destino.';}finally{button.disabled=false;}};
 }
 // Formulário de destino: escolhe a plataforma, cola o ID e pronto. Detecta a plataforma pelo
 // que foi colado, mostra o erro na tela (antes o navegador bloqueava em silêncio) e cria o apelido sozinho.
 const form=$('publicationDestinationForm'),formStatus=$('publicationFormStatus');
 const say=(msg,bad=false)=>{if(formStatus){formStatus.textContent=msg;formStatus.classList.toggle('error',bad)}};
 const slug=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,34);
 function syncPlatform(){
  const discord=$('publicationPlatform').value==='discord';
  $('publicationGuildField').hidden=!discord;
  $('publicationAddressLabel').textContent=discord?'ID do canal do Discord':'ID do grupo ou canal do WhatsApp';
  $('publicationAddress').placeholder=discord?'ID numérico do canal (17 a 22 dígitos)':'120363000000000000@g.us';
  $('publicationAddressHint').innerHTML=discord
   ?'No Discord, ative o <b>Modo desenvolvedor</b> e clique com o botão direito no canal → <b>Copiar ID</b>. Faça o mesmo no servidor.'
   :'No WhatsApp, mande <b>/idgrupo</b> no grupo e copie o código que termina em <b>@g.us</b>. Canais terminam em <b>@newsletter</b>.';
 }
 function cleanAddress(raw){return String(raw||'').trim().replace(/\s+/g,'').replace(/^<#?|>$/g,'')}
 $('publicationPlatform').addEventListener('change',()=>{syncPlatform();say('')});
 $('publicationAddress').addEventListener('input',()=>{
  const v=cleanAddress($('publicationAddress').value);
  if(/@(g\.us|newsletter)$/i.test(v)&&$('publicationPlatform').value!=='whatsapp'){$('publicationPlatform').value='whatsapp';syncPlatform();say('Detectei um ID do WhatsApp e troquei a plataforma.')}
  else if(/^\d{17,22}$/.test(v)&&$('publicationPlatform').value!=='discord'){$('publicationPlatform').value='discord';syncPlatform();say('Detectei um ID do Discord e troquei a plataforma.')}
  else if(/chat\.whatsapp\.com\//i.test(v))say('Esse é o link de convite. Mande /idgrupo no grupo e cole o código que termina em @g.us.',true);
 });
 syncPlatform();
 form?.addEventListener('submit',async event=>{
  event.preventDefault();if(!isAdmin())return say('Somente o administrador pode salvar destinos.',true);
  const platform=$('publicationPlatform').value,address=cleanAddress($('publicationAddress').value),guildId=cleanAddress($('publicationGuild').value);
  const label=$('publicationLabel').value.trim()||(platform==='discord'?'Canal Discord':'Grupo WhatsApp');
  let id=$('publicationDestinationId').value.trim().toLowerCase()||`${platform==='discord'?'dc':'wa'}-${slug(label)||Date.now().toString(36)}`;
  if(!/^[a-z0-9_-]{3,40}$/.test(id))return say('Apelido inválido: use só letras minúsculas, números, hífen ou sublinhado (3 a 40).',true);
  if(platform==='discord'&&!/^\d{17,22}$/.test(address))return say('O ID do canal do Discord tem só números (17 a 22 dígitos).',true);
  if(platform==='discord'&&!/^\d{17,22}$/.test(guildId))return say('Falta o ID do servidor do Discord (só números).',true);
  if(platform==='whatsapp'&&!/^(?:[0-9-]{5,40}@g\.us|[0-9]{5,40}@newsletter)$/.test(address))return say('O ID do WhatsApp precisa terminar em @g.us (grupo) ou @newsletter (canal). Mande /idgrupo no grupo.',true);
  const button=form.querySelector('button[type="submit"]');button.disabled=true;say('Salvando…');
  try{
   await deadline(set(ref(db,`publicationDestinations/${id}`),{label,platform,address,guildId:platform==='discord'?guildId:'',enabled:true}),15000,'PUBLICATION_TIMEOUT');
   say(`✅ Destino "${label}" salvo. Ele já aparece ao publicar no Momentos.`);toast('Destino salvo.');
   $('publicationAddress').value='';$('publicationGuild').value='';$('publicationLabel').value='';$('publicationDestinationId').value='';
  }catch(error){say(error?.code==='PUBLICATION_TIMEOUT'?'O banco demorou para responder. Confira a lista abaixo antes de tentar de novo.':'Não foi possível salvar. Confira a conexão e as regras do Firebase.',true)}
  finally{button.disabled=false}
 });
 onAuthStateChanged(getAuth(app),user=>{epoch++;unsubs.splice(0).forEach(fn=>fn());targets={};receipts={};administrator=!!user&&user.email===ADMIN&&user.emailVerified;$('feedPublicationOptions').hidden=true;$('publicationChooseDialog')?.close();if(!user||user.email!==ADMIN||!user.emailVerified)return;const version=epoch;unsubs.push(onValue(ref(db,'publicationDestinations'),snapshot=>{if(version!==epoch)return;targets=snapshot.val()||{};render()},()=>{if(version===epoch)$('feedPublicationTargets').textContent='Publique as regras atualizadas para configurar os destinos.'}));for(const platform of ['discord','whatsapp'])unsubs.push(onValue(query(ref(db,`publicationOutbox/${platform}`),limitToLast(40)),snapshot=>{if(version!==epoch)return;receipts[platform]=snapshot.val()||{};render()},()=>{}));});
 return{selected,enqueue,choose};
}
