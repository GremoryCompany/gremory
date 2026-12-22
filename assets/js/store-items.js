// Itens novos, pacotes e ofertas da loja. A Charlotte usa a MESMA tabela em
// Charlotte-Bot/database/site_store_items.js (gerada por tools/sync-store-items.mjs).
/* <dados> */
const STORE_ITEMS={
  banner_cidade:{name:'Cidade Neon',price:2600,slot:'cover',art:'cidade'},
  banner_lua:{name:'Lua de Sangue',price:2400,slot:'cover',art:'lua'},
  banner_aurora:{name:'Aurora',price:2200,slot:'cover',art:'aurora'},
  banner_oceano:{name:'Fundo do Mar',price:2300,slot:'cover',art:'oceano'},
  banner_sakura:{name:'Jardim Sakura',price:2700,slot:'cover',art:'sakura'},
  banner_estrada:{name:'Estrada Noturna',price:3000,slot:'cover',art:'estrada'},
  banner_castelo:{name:'Castelo Gremory',price:3400,slot:'cover',art:'castelo'},
  banner_espaco:{name:'Espaço Profundo',price:2500,slot:'cover',art:'espaco'},
  banner_vulcao:{name:'Vulcão',price:3200,slot:'cover',art:'vulcao'},
  banner_trem:{name:'Trem da Madrugada',price:3600,slot:'cover',art:'trem'},
  effect_leaves:{name:'Folhas de Outono',price:1700,slot:'effect'},
  effect_bubbles:{name:'Bolhas',price:1500,slot:'effect'},
  effect_code:{name:'Código Verde',price:2600,slot:'effect'},
  effect_notes:{name:'Notas Musicais',price:1800,slot:'effect'},
  effect_confetti:{name:'Confete',price:2100,slot:'effect'},
  effect_shooting:{name:'Estrelas Cadentes',price:2900,slot:'effect'},
  frame_galaxy:{name:'Galáxia',price:3300,slot:'frame'},
  frame_ice:{name:'Cristal de Gelo',price:2600,slot:'frame'},
  frame_fire:{name:'Anel de Fogo',price:3500,slot:'frame'},
  title_night:{name:'Dono da Madrugada',price:1400,slot:'title'},
  title_anime:{name:'Maratonista de Anime',price:900,slot:'title'},
  title_ice:{name:'Coração de Gelo',price:800,slot:'title'},
  title_race:{name:'Lenda da Pista',price:1800,slot:'title'},
  title_poke:{name:'Mestre Pokémon',price:2000,slot:'title'},
  title_asylum:{name:'Fugitivo do Sanatório',price:1900,slot:'title'},
  title_fighter:{name:'Rei do X1',price:2200,slot:'title'},
  title_rich:{name:'Barão das Rúpias',price:9000,slot:'title'},
  bubble_rose:{name:'Balão Rosa',price:700,slot:'bubble'},
  bubble_ice:{name:'Balão Glacial',price:900,slot:'bubble'},
  bubble_neon:{name:'Balão Neon',price:1300,slot:'bubble'},
  bubble_fire:{name:'Balão em Chamas',price:1600,slot:'bubble'},
  bubble_gold:{name:'Balão Dourado',price:2000,slot:'bubble'},
  bubble_galaxy:{name:'Balão Galáxia',price:2400,slot:'bubble'}
};
const STORE_SLOTS=['frame','name','aura','effect','theme','badge','cover','decor','title','bubble'];
// Pacote: leva só o que falta, com 20% de desconto sobre o preço normal.
const STORE_BUNDLES={
  pack_pista:{name:'Piloto da Noite',items:['banner_estrada','title_race','bubble_neon','frame_neon']},
  pack_gremory:{name:'Clã Gremory',items:['banner_castelo','effect_embers','bubble_fire','frame_fire']},
  pack_sakura:{name:'Primavera',items:['banner_sakura','effect_petals','bubble_rose','theme_sakura']},
  pack_gelo:{name:'Inverno Eterno',items:['banner_aurora','effect_snow','bubble_ice','frame_ice','title_ice']},
  pack_cosmos:{name:'Cosmos',items:['banner_espaco','effect_shooting','bubble_galaxy','frame_galaxy']}
};
const BUNDLE_OFF=.2,DAILY_OFF=.3,DAILY_COUNT=4,DAY_MS=864e5,BR_OFFSET=3*36e5;
const round10=n=>Math.max(10,Math.round(n/10)*10);
// O dia vira à meia-noite de Brasília.
const storeDay=(now=Date.now())=>Math.floor((now-BR_OFFSET)/DAY_MS);
const nextOfferAt=(now=Date.now())=>(storeDay(now)+1)*DAY_MS+BR_OFFSET;
// Mesmo sorteio no site e no bot: depende só do dia e da lista de itens.
function dailyOffers(catalog,now=Date.now()){
  const ids=Object.keys(catalog).filter(id=>!/^(gif|sprite)_profile_/.test(id)&&Number(catalog[id].price)>=600).sort();
  let s=(storeDay(now)*2654435761)>>>0;const out=[];
  while(out.length<DAILY_COUNT&&ids.length){s=(Math.imul(s^(s>>>15),2246822519)+0x9e3779b9)>>>0;out.push(ids.splice(s%ids.length,1)[0])}
  return out;
}
const offerPrice=price=>round10(Number(price)*(1-DAILY_OFF));
const priceToday=(catalog,id,now=Date.now())=>dailyOffers(catalog,now).includes(id)?offerPrice(catalog[id].price):Number(catalog[id].price);
function bundleQuote(catalog,bundleId,owned=()=>false){
  const pack=STORE_BUNDLES[bundleId];if(!pack)return null;
  const missing=pack.items.filter(id=>catalog[id]&&!owned(id)),full=missing.reduce((n,id)=>n+Number(catalog[id].price),0);
  return{id:bundleId,name:pack.name,missing,full,price:missing.length?round10(full*(1-BUNDLE_OFF)):0};
}
/* </dados> */
export{STORE_ITEMS,STORE_SLOTS,STORE_BUNDLES,storeDay,nextOfferAt,dailyOffers,offerPrice,priceToday,bundleQuote};
