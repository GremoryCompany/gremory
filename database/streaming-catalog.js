'use strict';
const {getAdmin}=require('../api/site-wallet');
const crypto=require('node:crypto');
const text=(v,max=160)=>String(v||'').replace(/<[^>]*>/g,'').replace(/[\u0000-\u001f]/g,' ').slice(0,max);
async function json(url){
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(8000),headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('Fonte indisponível: HTTP '+response.status);
  if(Number(response.headers.get('content-length'))>2000000)throw Error('Resposta grande demais.');
  let size=0;const chunks=[];for await(const chunk of response.body){size+=chunk.length;if(size>2000000)throw Error('Resposta grande demais.');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString());
}
function tvmaze(row){
  const country=row.network?.country?.code||row.webChannel?.country?.code;
  return{id:'tvmaze_'+row.id,provider:'tvmaze',externalId:row.id,t:text(row.name),k:row.type==='Animation'?'infantil':country==='KR'||country==='CN'||country==='JP'?'dorama':'serie',description:text(row.summary,2000),poster:row.image?.medium||'',banner:row.image?.original||'',g:row.genres||[],ano:String(row.premiered||'').slice(0,4),src:'TVmaze · CC BY-SA',link:row.url,eps:[],playable:false};
}
function jikan(row){return{id:'jikan_'+row.mal_id,provider:'jikan',externalId:row.mal_id,t:text(row.title),k:'anime',description:text(row.synopsis,2000),poster:row.images?.jpg?.image_url||'',g:(row.genres||[]).map(g=>g.name),ano:row.year||'',src:'Jikan / MyAnimeList',link:row.url,eps:[],playable:false};}
async function sync(db){
  const now=Date.now(),lock=db.ref('streamingSync/lease'),owner=crypto.randomUUID();
  const claim=await lock.transaction(v=>v?.until>now?undefined:{owner,until:now+60000},undefined,false);
  if(!claim.committed)return{busy:true};
  try{
    const last=(await db.ref('streamingSync/state').once('value')).val()||{};
    if(now-Number(last.at||0)<6*3600000)return{skipped:true,nextAt:last.at+6*3600000};
    const page=Number(last.tvPage||0)%1000;
    const results=await Promise.allSettled([json('https://api.tvmaze.com/shows?page='+page),json('https://api.jikan.moe/v4/seasons/now?limit=20&page=1')]);
    const patch={},errors=[];
    if(results[0].status==='fulfilled')for(const row of results[0].value.slice(0,250)){const item=tvmaze(row);patch['streamingImported/'+item.id]=item;}
    else errors.push({provider:'tvmaze',message:String(results[0].reason.message),at:now});
    if(results[1].status==='fulfilled')for(const row of results[1].value.data||[]){const item=jikan(row);patch['streamingImported/'+item.id]=item;}
    else errors.push({provider:'jikan',message:String(results[1].reason.message),at:now});
    if(!Object.keys(patch).length)throw Error('Todas as fontes estão indisponíveis.');
    patch['streamingSync/state']={at:now,tvPage:results[0].status==='fulfilled'?page+1:page,errors,count:Object.keys(patch).length};
    await db.ref().update(patch);return patch['streamingSync/state'];
  }finally{await lock.transaction(v=>v?.owner===owner?null:undefined,undefined,false);}
}
module.exports=async(req,res)=>{
  res.setHeader('Content-Type','application/json');const send=(n,x)=>{res.statusCode=n;res.end(JSON.stringify(x));};
  try{
    const url=new URL(req.url,'https://localhost'),{db,auth}=getAdmin();
    if(url.searchParams.get('sync')==='1'){
      const secret=process.env.STREAMING_SYNC_SECRET;
      if(req.method!=='POST'||!secret||req.headers.authorization!=='Bearer '+secret)return send(401,{error:'Não autorizado.'});
      return send(200,await sync(db));
    }
    if(req.method!=='GET')return send(405,{error:'Método inválido.'});
    const page=Math.max(0,Math.min(1000,Number(url.searchParams.get('page'))||0));
    const query=db.ref('streamingImported').orderByKey().startAt(url.searchParams.get('after')||'').limitToFirst(41);
    const rows=Object.entries((await query.once('value')).val()||{});
    res.setHeader('Cache-Control','public, s-maxage=900, stale-while-revalidate=3600');
    return send(200,{items:rows.slice(0,40).map(([,row])=>row),next:rows.length>40?rows[40][0]:null,page});
  }catch{return send(503,{error:'O catálogo externo está indisponível. Os títulos cadastrados continuam disponíveis.'});}
};
module.exports.sync=sync;module.exports.tvmaze=tvmaze;module.exports.jikan=jikan;
