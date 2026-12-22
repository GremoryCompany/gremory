// Loja de personalização: ofertas do dia, pacotes, presentes e itens novos.
import{STORE_ITEMS,STORE_BUNDLES,dailyOffers,nextOfferAt,priceToday,bundleQuote}from'./store-items.js?v=20261222-01';
const LABEL={cover:'BANNER',effect:'EFEITO',frame:'MOLDURA',title:'TÍTULO',bubble:'BALÃO DE CHAT',name:'NOME',aura:'AURA',theme:'TEMA',badge:'SELO',decor:'SPRITE'};
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const money=n=>'₹'+Number(n||0).toLocaleString('pt-BR');

export const NEW_CATALOG=Object.fromEntries(Object.entries(STORE_ITEMS).map(([id,i])=>[id,{...i,className:'fx-'+id.replaceAll('_','-'),...(i.art?{mediaKind:'banner',mediaUrl:`/assets/img/banners/${i.art}.svg`}:{})}]));

// Efeitos que caem ou sobem na tela: símbolos e quantidade.
const AMBIENT={leaves:['🍂🍁',22],bubbles:['○◯',26],code:['01アカサ7ネ',46],notes:['♪♫♬',22],confetti:['■▲●',40],shooting:['',9],petals:['❀',24],snow:['❄',24],stars:['✦',24],embers:['•',34],nebula:['✧',18],fireflies:['●',28],rain:['│',60],hearts:['♥',24]};
export const ambientKind=ids=>ids.map(id=>/^effect_(\w+)$/.exec(id)?.[1]).find(k=>AMBIENT[k])||'';
export function ambientLayer(kind,{scale=1,cls='ambient-fx'}={}){
  const layer=el('div',`${cls} ambient-${kind}`),[glyphs,total]=AMBIENT[kind],chars=[...glyphs];layer.setAttribute('aria-hidden','true');
  for(let i=0,n=Math.ceil(total*scale);i<n;i++){const s=el('span','',chars.length?chars[i%chars.length]:'');const set=(k,v)=>s.style.setProperty(k,v);
    set('--left',Math.random()*100+'%');set('--top',Math.random()*55+'%');set('--delay',-Math.random()*12+'s');set('--dur',7+Math.random()*9+'s');set('--size',10+Math.random()*15+'px');set('--drift',-35+Math.random()*70+'px');set('--hue',Math.floor(Math.random()*360));layer.append(s)}
  return layer;
}
// Enfeites do cartão de perfil, vistos por qualquer visitante.
export function decorateProfile(card,cover,nameBox,ids){
  if(!card)return;card.querySelectorAll('.pf-title,.card-fx').forEach(x=>x.remove());
  const title=ids.find(id=>STORE_ITEMS[id]?.slot==='title');if(title&&nameBox)nameBox.append(titleChip(title));
  const kind=ambientKind(ids);if(kind&&cover)cover.append(ambientLayer(kind,{scale:.6,cls:'card-fx'}));
}
export const titleChip=id=>el('b','pf-title pf-'+id.replaceAll('_','-'),STORE_ITEMS[id].name);
export const bubbleClass=ids=>{const id=(Array.isArray(ids)?ids:Object.values(ids||{})).find(x=>STORE_ITEMS[x]?.slot==='bubble');return id?' chat-'+id.replaceAll('_','-'):''};

export function initLoja({catalog,state,owned,equipped,request,sync,toast,sfx,friends,preview,rerender,linked}){
  const $=id=>document.getElementById(id),grid=$('storeGrid');if(!grid)return{render(){}};
  const cards=new Map();let busy=false,offerDay='';
  const canPay=()=>{if(!linked())throw new Error('Vincule a Charlotte primeiro.')};
  const run=async(btn,fn)=>{if(busy)return;busy=true;btn.disabled=true;try{canPay();await fn()}catch(e){toast(e.message)}finally{busy=false;btn.disabled=false;rerender()}};
  const paid=text=>{sfx('purchase');toast(text);return sync().catch(()=>{})};

  function previewBox(id){const i=catalog[id],box=el('div','store-preview lj-prev lj-'+i.slot);
    if(i.mediaKind==='banner'){const img=el('img');img.src=i.mediaUrl;img.alt='';img.loading='lazy';img.decoding='async';box.append(img)}
    else if(i.slot==='title')box.append(titleChip(id));
    else if(i.slot==='bubble'){const m=el('div','watch-chat-message'+bubbleClass([id]));m.append(el('strong','','Você'),el('span','','Bora assistir?'));box.append(m)}
    else if(ambientKind([id]))box.append(ambientLayer(ambientKind([id]),{scale:.5,cls:'card-fx'}));
    else{box.classList.add(id.replaceAll('_','-'));box.append(el('i',i.className,i.slot==='name'?'Aa':'G'))}
    return box}

  const main=(id,btn)=>run(btn,async()=>{const i=catalog[id];
    if(equipped().has(id)){await request('unequip_customization',{slot:i.slot});sfx('select');toast('Item tirado do perfil.')}
    else if(owned(id)){await request('equip_customization',{itemId:id});sfx('select');toast('Personalização equipada.')}
    else{const r=await request('buy_customization',{itemId:id,expectedPrice:priceToday(catalog,id)},25000);await paid(`${i.name} comprado por ${money(r.price)}.`)}});

  function actions(id){const row=el('div','lj-actions'),see=el('button','mini-btn','Ver'),gift=el('button','mini-btn','🎁 Presentear');
    see.type=gift.type='button';see.onclick=()=>preview(id);gift.onclick=()=>openGift(id);row.append(see,gift);return row}

  function card(id){const i=catalog[id],c=el('article','store-item store-item-new lj-card'),info=el('div'),small=el('small','',LABEL[i.slot]+' '),b=el('button','btn');
    c.dataset.storeCategory=i.slot==='cover'?'banner':i.slot;c.dataset.ljItem=id;small.append(el('em','store-new','NOVO'));info.append(small,el('strong','',i.name),el('span','lj-price'));b.type='button';b.onclick=()=>main(id,b);c.append(previewBox(id),info,b,actions(id));return c}

  // Vitrine acima da grade
  const top=el('div','lj-top'),offers=el('section','lj-offers'),packs=el('section','lj-packs');top.append(offers,packs);
  document.querySelector('[data-view="personalize"] .store-toolbar')?.before(top);
  grid.prepend(...Object.keys(STORE_ITEMS).map(id=>{const c=card(id);cards.set(id,c);return c}));
  // Itens antigos também ganham "Ver" e "Presentear".
  grid.querySelectorAll('[data-store-item]').forEach(c=>c.append(actions(c.dataset.storeItem)));

  function priceNode(node,id){const full=catalog[id].price,now=priceToday(catalog,id);node.replaceChildren();if(now<full)node.append(el('s','',money(full)),' ');node.append(money(now))}
  const label=id=>equipped().has(id)?'Tirar':owned(id)?'Equipar':'Comprar';

  function renderOffers(){const ids=dailyOffers(catalog),key=ids.join();
    if(offerDay!==key){offerDay=key;const head=el('div','lj-head'),row=el('div','lj-row');head.append(el('h3','','Ofertas de hoje'),el('small','lj-timer'));
      row.append(...ids.map(id=>{const c=el('article','lj-offer'),b=el('button','btn primary'),info=el('div');b.type='button';b.onclick=()=>main(id,b);c.dataset.offer=id;info.append(el('small','',LABEL[catalog[id].slot]),el('strong','',catalog[id].name),el('span','lj-price'));c.append(previewBox(id),el('em','lj-off','-30%'),info,b);return c}));
      offers.replaceChildren(head,row)}
    offers.querySelectorAll('[data-offer]').forEach(c=>{const id=c.dataset.offer,b=c.querySelector('.btn');priceNode(c.querySelector('.lj-price'),id);if(!busy)b.textContent=label(id);b.classList.toggle('primary',!owned(id))});tick()}
  function tick(){const t=offers.querySelector('.lj-timer');if(!t)return;const m=Math.max(0,Math.ceil((nextOfferAt()-Date.now())/6e4));t.textContent=`trocam em ${Math.floor(m/60)}h ${String(m%60).padStart(2,'0')}min`}

  function renderPacks(){const head=el('div','lj-head'),row=el('div','lj-row');head.append(el('h3','','Pacotes'),el('small','','20% mais barato; você só paga o que ainda não tem'));
    row.append(...Object.entries(STORE_BUNDLES).map(([id,p])=>{const q=bundleQuote(catalog,id,owned),c=el('article','lj-pack'),img=el('img'),body=el('div'),price=el('span','lj-price'),b=el('button','btn'+(q.missing.length?' primary':''),q.missing.length?'Comprar pacote':'Completo ✓');
      img.src=catalog[p.items[0]].mediaUrl;img.alt='';img.loading='lazy';b.type='button';b.disabled=!q.missing.length;if(q.missing.length)price.append(el('s','',money(q.full)),' ',money(q.price));
      const list=el('p');p.items.forEach(x=>list.append(el('span',owned(x)?'have':'',catalog[x].name)));body.append(el('strong','',p.name),list,price);
      b.onclick=()=>run(b,async()=>{const r=await request('buy_bundle',{bundleId:id,expectedPrice:q.price},30000);await paid(`Pacote ${p.name} por ${money(r.price)}. Já está equipado.`)});c.append(img,body,b);return c}));
    packs.replaceChildren(head,row)}

  // Presente
  const modal=el('div','modal');modal.id='storeGiftModal';modal.setAttribute('aria-hidden','true');document.body.append(modal);
  const close=()=>{modal.classList.remove('open');modal.setAttribute('aria-hidden','true')};
  function openGift(id){const back=el('button','modal-backdrop'),box=el('div','modal-card lj-gift'),x=el('button','modal-close','×'),form=el('form','stack-form'),sel=el('select'),msg=el('input'),send=el('button','btn primary',`Enviar por ${money(priceToday(catalog,id))}`),list=friends();
    back.type=x.type='button';back.setAttribute('aria-label','Fechar');back.onclick=x.onclick=close;send.type='submit';msg.maxLength=100;msg.placeholder='Mensagem (opcional)';msg.setAttribute('aria-label','Mensagem');sel.setAttribute('aria-label','Amigo');
    list.forEach(f=>{const o=el('option','',f.nome);o.value=f.uid;sel.append(o)});
    box.append(x,el('span','tag','PRESENTE'),el('h2','',catalog[id].name),previewBox(id));
    if(list.length){form.append(sel,msg,send);form.onsubmit=ev=>{ev.preventDefault();const name=sel.selectedOptions[0].textContent;run(send,async()=>{const r=await request('gift_customization',{itemId:id,toUid:sel.value,message:msg.value,expectedPrice:priceToday(catalog,id)},25000);close();await paid(`Presente enviado para ${name} por ${money(r.price)}.`)})};box.append(form)}
    else box.append(el('p','muted','Adicione amigos no site para mandar presentes.'));
    modal.replaceChildren(back,box);modal.classList.add('open');modal.setAttribute('aria-hidden','false')}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('open'))close()});
  setInterval(()=>{if(document.querySelector('[data-view="personalize"].active'))renderOffers()},30000);

  return{render(){
    for(const[id,c]of cards){const b=c.querySelector('.btn'),on=equipped().has(id),have=owned(id),from=state.siteInventory?.items?.[id]?.giftName;c.classList.toggle('owned',have);c.classList.toggle('equipped',on);if(!b.disabled)b.textContent=label(id);b.classList.toggle('primary',!have);const p=c.querySelector('.lj-price');if(have)p.textContent=from?`🎁 de ${from}`:'Seu';else priceNode(p,id)}
    grid.querySelectorAll('[data-store-item]').forEach(c=>{const id=c.dataset.storeItem,p=c.querySelector('div:nth-child(2)>span');if(p&&catalog[id])priceNode(p,id)});
    renderOffers();renderPacks()}}
}
