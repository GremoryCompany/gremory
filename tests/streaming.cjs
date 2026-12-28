'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {PLANS,quote,entitlement}=require('../database/streaming-plans');
const {verifyWebhook,reconcile,validatePayment}=require('../database/streaming-payments');
const DAY=86400000;
test('planos usam os valores solicitados e ignoram preços enviados pelo cliente',()=>{
  assert.deepEqual(Object.values(PLANS).map(p=>[p.cents,p.days]),[[200,7],[400,15],[800,30],[1500,60],[2500,90]]);
  assert.equal(quote('prata',1).cents,800);assert.throws(()=>quote('inexistente',200));
  assert.equal(quote('doacao',1000).days,0);assert.equal(quote('doacao',1000,{donation:{centsPerDay:100,maxDays:7}}).days,7);
  assert.throws(()=>quote('doacao',1));
});
test('dias se acumulam sobre o vencimento e estorno remove somente a contribuição',()=>{
  const at=1700000000000;
  const account={baseUntil:at+DAY,grants:{one:{at,days:7},two:{at:at+DAY,days:30}}};
  assert.equal(entitlement(account,at).expiresAt,at+38*DAY);
  account.grants.one.revoked=true;assert.equal(entitlement(account,at).expiresAt,at+31*DAY);
  assert.equal(entitlement(account,at+40*DAY).active,false);
});
test('webhook exige assinatura, timestamp e identificador corretos',()=>{
  const now=1700000000000,ts=String(now/1000),id='1234',secret='fixture-not-a-real-secret';
  const v1=crypto.createHmac('sha256',secret).update('id:1234;request-id:request;ts:'+ts+';').digest('hex');
  const headers={'x-signature':'ts='+ts+',v1='+v1,'x-request-id':'request'};
  assert.equal(verifyWebhook(headers,id,secret,now),true);
  assert.equal(verifyWebhook(headers,'9999',secret,now),false);
  assert.equal(verifyWebhook(headers,id,secret,now+600000),false);
  assert.equal(verifyWebhook({},id,secret,now),false);
});
test('pagamento com valor, identidade ou ambiente divergentes é rejeitado',()=>{
  const old=process.env.MP_COLLECTOR_ID,mode=process.env.STREAMING_PAYMENT_MODE;
  process.env.MP_COLLECTOR_ID='12';process.env.STREAMING_PAYMENT_MODE='sandbox';
  const order={id:'order',uid:'alice',cents:800};
  const payment={status:'approved',external_reference:'order',metadata:{uid:'alice'},currency_id:'BRL',transaction_amount:8,payment_method_id:'pix',collector_id:12,live_mode:false};
  try{validatePayment(payment,order);for(const patch of [{transaction_amount:1},{metadata:{uid:'bob'}},{live_mode:true},{collector_id:99}])assert.throws(()=>validatePayment({...payment,...patch},order));}
  finally{if(old===undefined)delete process.env.MP_COLLECTOR_ID;else process.env.MP_COLLECTOR_ID=old;if(mode===undefined)delete process.env.STREAMING_PAYMENT_MODE;else process.env.STREAMING_PAYMENT_MODE=mode;}
});
test('webhooks duplicados concedem dias uma vez e reembolso revoga o recibo',async()=>{
  const old=process.env.MP_COLLECTOR_ID;process.env.MP_COLLECTOR_ID='12';let account=null;
  const db={ref:path=>({transaction:async fn=>{account=fn(account);return{snapshot:{val:()=>account}};},update:async()=>{}})};
  const order={id:'order',uid:'alice',cents:800,days:30};
  const payment={id:100,status:'approved',external_reference:'order',metadata:{uid:'alice'},currency_id:'BRL',transaction_amount:8,payment_method_id:'pix',collector_id:12,live_mode:false};
  try{await reconcile(db,payment,order);await reconcile(db,payment,order);assert.equal(Object.keys(account.grants).length,1);assert.equal(account.grants.order.days,30);await reconcile(db,{...payment,status:'refunded'},order);assert.equal(entitlement(account).active,false);}
  finally{if(old===undefined)delete process.env.MP_COLLECTOR_ID;else process.env.MP_COLLECTOR_ID=old;}
});
