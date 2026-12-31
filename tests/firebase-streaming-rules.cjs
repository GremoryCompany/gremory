'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {mergeStreamingRules,publishRules,STREAMING_NODES,hash}=require('../scripts/firebase-streaming-rules.cjs');
const desired={rules:Object.fromEntries(STREAMING_NODES.map(name=>[name,{'.read':false,'.write':false}]))};
const current={rules:{'.read':false,'.write':false,profiles:{$uid:{'.read':'auth.uid === $uid'}},oldFeature:{'.read':false}}};
function fixture(){
 let rules=structuredClone(current),puts=0,backups=0,marked=false;
 const options={desired,credential:{getAccessToken:async()=>({access_token:'fixture-no-real-token'})},databaseURL:'https://gremory-e4313-default-rtdb.firebaseio.com',
 db:{ref:()=>({push:()=>({key:'backup',set:async()=>{backups++;},update:async()=>{marked=true;}})})},
 request:async(url,options)=>{if(options.method==='PUT'){puts++;rules=JSON.parse(options.body);}return {ok:true,status:200,json:async()=>structuredClone(rules)};}};
 return {options,state:()=>({rules,puts,backups,marked})};
}
test('regras novas preservam integralmente os caminhos existentes',()=>{
 const merged=mergeStreamingRules(current,desired);assert.deepEqual(merged.rules.profiles,current.rules.profiles);assert.deepEqual(merged.rules.oldFeature,current.rules.oldFeature);assert.equal(Object.keys(merged.rules).length,Object.keys(current.rules).length+12);assert.equal(current.rules.streamingConfig,undefined);
});
test('recusa abrir acesso ou publicar em outro banco',async()=>{
 assert.throws(()=>mergeStreamingRules({...current,rules:{...current.rules,'.read':true}},desired));
 assert.throws(()=>mergeStreamingRules(current,{rules:{...desired.rules,streamingOrders:{'.read':true,'.write':false}}}));
 const f=fixture();await assert.rejects(publishRules({...f.options,databaseURL:'https://outro.firebaseio.com',apply:true}),/Banco diferente/);assert.equal(f.state().puts,0);
});
test('conferência sem --apply não grava regras nem backup',async()=>{
 const f=fixture(),result=await publishRules(f.options);assert.equal(result.status,'checked');assert.equal(f.state().puts,0);assert.equal(f.state().backups,0);
});
test('publicação faz backup e confirma resultado; repetição não regrava',async()=>{
 const f=fixture();const result=await publishRules({...f.options,apply:true});assert.equal(result.status,'applied');assert.equal(f.state().backups,1);assert.equal(f.state().puts,1);assert.equal(f.state().marked,true);assert.equal(hash(f.state().rules),result.after);
 assert.equal((await publishRules({...f.options,apply:true})).status,'already-current');assert.equal(f.state().puts,1);
});
test('alteração concorrente interrompe publicação sem sobrescrever regras',async()=>{
 const f=fixture(),request=f.options.request;let calls=0;
 f.options.request=async(url,options)=>{const response=await request(url,options);calls++;if(calls===2)return {ok:true,json:async()=>({rules:{...current.rules,newer:{'.read':false}}})};return response;};
 await assert.rejects(publishRules({...f.options,apply:true}),/mudaram/);assert.equal(f.state().puts,0);
});
