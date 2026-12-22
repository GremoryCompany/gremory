const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
const mod=import('data:text/javascript;base64,'+Buffer.from(read('assets/js/store-items.js')).toString('base64'));
const app=read('assets/js/app.js'),fixed=()=>Function('return '+app.match(/const STORE_CATALOG=(\{[\s\S]*?\n\});/)[1])();
test('todo item novo tem preço, categoria e visual',async()=>{
  const{STORE_ITEMS,STORE_SLOTS}=await mod,css=read('assets/css/loja.css'),js=read('assets/js/loja.js'),old=fixed();
  for(const[id,i]of Object.entries(STORE_ITEMS)){
    assert.ok(!old[id],id+' repetido');assert.ok(i.price>=600&&i.name&&STORE_SLOTS.includes(i.slot),id);const c=id.replaceAll('_','-');
    if(i.slot==='cover'){const s=read(`assets/img/banners/${i.art}.svg`);assert.ok(s.length<80000&&!/<script|https?:\/\/(?!www\.w3\.org)/.test(s),id)}
    else if(i.slot==='effect')assert.match(js,new RegExp(`${id.slice(7)}:\\[`));
    else assert.ok(css.includes({frame:'fx-',title:'pf-',bubble:'chat-'}[i.slot]+c),id);
  }
});
test('pacotes só têm itens que existem e cobram só o que falta',async()=>{
  const{STORE_ITEMS,STORE_BUNDLES,bundleQuote}=await mod,cat={...fixed(),...STORE_ITEMS};
  for(const[id,p]of Object.entries(STORE_BUNDLES)){assert.ok(p.items.every(x=>cat[x]),id);assert.equal(new Set(p.items.map(x=>cat[x].slot)).size,p.items.length,id+' repete categoria');
    const all=bundleQuote(cat,id),less=bundleQuote(cat,id,x=>x===p.items[0]);assert.ok(all.price<all.full&&less.price<all.price);assert.equal(bundleQuote(cat,id,()=>true).price,0)}
});
test('ofertas trocam à meia-noite de Brasília e variam',async()=>{
  const{STORE_ITEMS,dailyOffers,priceToday,nextOfferAt}=await mod,cat={...fixed(),...STORE_ITEMS},t=Date.parse('2026-12-22T23:59:59-03:00'),seen=new Set();
  assert.deepEqual(dailyOffers(cat,t),dailyOffers(cat,Date.parse('2026-12-22T00:00:00-03:00')));assert.notDeepEqual(dailyOffers(cat,t),dailyOffers(cat,t+1000));assert.equal(nextOfferAt(t),t+1000);
  for(let d=0;d<60;d++){const o=dailyOffers(cat,t+d*864e5);assert.equal(new Set(o).size,4);o.forEach(x=>{seen.add(x);assert.ok(priceToday(cat,x,t+d*864e5)<cat[x].price)})}assert.ok(seen.size>45,'variedade '+seen.size);
});
test('bot e site têm a mesma tabela',{skip:!fs.existsSync(path.join(root,'../Charlotte-Bot/database/site_store_items.js'))},async()=>{
  const m=await mod,bot=require('../../Charlotte-Bot/database/site_store_items.js');for(const k of['STORE_ITEMS','STORE_SLOTS','STORE_BUNDLES'])assert.deepEqual(bot[k],m[k]);
  const src=fs.readFileSync(path.join(root,'../Charlotte-Bot/database/gremory_site_bridge.js'),'utf8'),cat=Function('STORE_ITEMS','return '+src.match(/const CUSTOMIZATION_CATALOG=(\{[\s\S]*?\n\});/)[1])(bot.STORE_ITEMS),site={...fixed(),...m.STORE_ITEMS};
  assert.deepEqual(Object.keys(cat).sort(),Object.keys(site).sort());for(const id in cat)assert.deepEqual([cat[id].price,cat[id].slot],[site[id].price,site[id].slot],id);
  for(let d=0;d<30;d++)assert.deepEqual(bot.dailyOffers(cat,d*864e5),m.dailyOffers(site,d*864e5));
});
