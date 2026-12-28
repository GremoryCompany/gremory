'use strict';
const crypto=require('node:crypto');
const {entitlement}=require('./streaming-plans');
const STATES=new Set(['pending','in_process','approved','cancelled','rejected','refunded','charged_back']);
function verifyWebhook(headers,id,secret,now=Date.now()) {
  const parts=Object.fromEntries(String(headers['x-signature']||'').split(',').map(p=>p.trim().split('=')));
  const timestamp=Number(parts.ts),ms=timestamp<1e12?timestamp*1000:timestamp;
  if(!secret||!/^\d{1,20}$/.test(id)||!Number.isFinite(ms)||Math.abs(now-ms)>300000||!headers['x-request-id']||! /^[a-f0-9]{64}$/.test(parts.v1||''))return false;
  const manifest='id:'+id+';request-id:'+headers['x-request-id']+';ts:'+parts.ts+';';
  const expected=crypto.createHmac('sha256',secret).update(manifest).digest();
  return crypto.timingSafeEqual(expected,Buffer.from(parts.v1,'hex'));
}
async function mercado(path,body,key) {
  const token=process.env.MP_ACCESS_TOKEN||process.env.MERCADO_PAGO_ACCESS_TOKEN;
  if(!token)throw Error('Mercado Pago ainda não configurado no servidor.');
  const response=await fetch('https://api.mercadopago.com/v1/payments'+path,{
    method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(key?{'X-Idempotency-Key':key}:{})},
    ...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(12000)
  });
  if(!response.ok)throw Error('Mercado Pago indisponível. Consulte seu histórico antes de tentar novamente.');
  return response.json();
}
function validatePayment(payment,order) {
  if(!STATES.has(payment.status)||payment.external_reference!==order.id||payment.metadata?.uid!==order.uid||
    payment.currency_id!=='BRL'||Math.round(Number(payment.transaction_amount)*100)!==order.cents||
    payment.payment_method_id!=='pix'||String(payment.collector_id)!==String(process.env.MP_COLLECTOR_ID))throw Error('Pagamento divergente. Revisão necessária.');
  const live=process.env.STREAMING_PAYMENT_MODE==='production';
  if(payment.live_mode!==live)throw Error('Ambiente financeiro divergente.');
}
async function reconcile(db,payment,order) {
  validatePayment(payment,order);
  // Recibo e dias pertencem à mesma transação: repetir webhook nunca duplica dias.
  const tx=await db.ref('streamingAccounts/'+order.uid).transaction(value=>{
    const account=value||{};account.grants=account.grants||{};
    const previous=account.grants[order.id];
    if(payment.status==='approved'&&!previous) account.grants[order.id]={days:order.days,at:Date.now(),paymentId:String(payment.id),revoked:false};
    if((['refunded','charged_back'].includes(payment.status)||Number(payment.transaction_amount_refunded)>0)&&previous)previous.revoked=true;
    return account;
  },undefined,false);
  const premium=entitlement(tx.snapshot.val());
  await db.ref('streamingOrders/'+order.uid+'/'+order.id).update({status:payment.status,paymentId:String(payment.id),refundCents:Math.round(Number(payment.transaction_amount_refunded||0)*100),updatedAt:Date.now()});
  return premium;
}
module.exports={verifyWebhook,mercado,validatePayment,reconcile};
