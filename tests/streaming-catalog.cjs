'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function harness({adminError,queryError,rows={}}={}){
 const calls={admin:0,start:[],sync:0};const source=fs.readFileSync(path.join(__dirname,'../database/streaming-catalog.js'),'utf8');
 const query={orderByKey(){return this;},startAt(value){if(!value)throw Error('Cursor vazio');calls.start.push(value);return this;},limitToFirst(){return this;},once:async()=>{if(queryError)throw queryError;return {val:()=>rows};}};
 const module={exports:{}};vm.runInNewContext(source,{module,URL,Date,Map,Set,console:{error(){}},process:{env:{}},require(name){
  if(name==='../api/site-wallet')return {getAdmin(){calls.admin++;if(adminError)throw adminError;return {db:{ref:()=>query}};}};
  if(name==='./streaming-catalog-service')return {details:async()=>({episodes:[],playable:false}),sync:async()=>{calls.sync++;return {skipped:true};}};
  throw Error(name);
 }});
 return {calls,async get(url){let result,status;await module.exports({method:'GET',url,headers:{}},{setHeader(){},set statusCode(value){status=value;},end(text){result=JSON.parse(text);}});return {status,result};}};
}
test('primeira página do catálogo não envia cursor vazio ao Firebase',async()=>{
 const h=harness({rows:{manual_one:{t:'Um'}}});const r=await h.get('/?manual=1');assert.equal(r.status,200);assert.equal(r.result.items[0].id,'manual_one');assert.deepEqual(h.calls.start,[]);
});
test('paginação usa somente o cursor válido e preserva próxima página',async()=>{
 const rows=Object.fromEntries(Array.from({length:41},(_,i)=>['manual_'+String(i).padStart(3,'0'),{t:String(i)}]));
 const h=harness({rows});const r=await h.get('/?manual=1&after=manual_001');assert.equal(r.result.items.length,40);assert.equal(r.result.next,'manual_040');assert.deepEqual(h.calls.start,['manual_001']);
});
test('detalhes públicos não exigem conexão com Firebase',async()=>{
 const h=harness({adminError:Error('Não acessar credenciais')});assert.equal((await h.get('/?id=tvmaze_1')).status,200);assert.equal(h.calls.admin,0);
});
test('erro de configuração é identificável sem expor credenciais',async()=>{
 const h=harness({adminError:Object.assign(Error('credencial-privada-nao-expor'),{code:'FIREBASE_ADMIN_MISSING'})});const r=await h.get('/?manual=1');assert.equal(r.status,503);assert.equal(r.result.code,'FIREBASE_ADMIN_MISSING');assert.ok(!JSON.stringify(r).includes('credencial-privada'));
});
test('falhas desconhecidas também não vazam mensagem ou códigos externos',async()=>{
 const h=harness({queryError:Object.assign(Error('dados-privados'),{code:'token-privado'})});const r=await h.get('/?manual=1');assert.equal(r.result.code,'STREAMING_CATALOG_ERROR');assert.ok(!JSON.stringify(r).includes('privado'));
});
