'use strict';
const crypto=require('node:crypto');
const {getAdmin}=require('../api/site-wallet');
const {PLANS,quote,entitlement}=require('../database/streaming-plans');
const {mercado,verifyWebhook,reconcile}=require('../database/streaming-payments');
const safeId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(v);
async function bodyOf(req){
  if(req.body&&typeof req.body==='object'){if(Buffer.byteLength(JSON.stringify(req.body))>32768)throw Error('Pedido grande demais.');return req.body;}
  let data='';for await(const part of req){data+=part;if(Buffer.byteLength(data)>32768)throw Error('Pedido grande demais.');}return JSON.parse(data||'{}');
}
async function limit(db,uid,kind,max){
  const minute=Math.floor(Date.now()/60000);
  const result=await db.ref('streamingLimits/'+uid+'/'+kind).transaction(v=>v?.minute===minute?(v.count>=max?undefined:{minute,count:v.count+1}):{minute,count:1},undefined,false);
  if(!result.committed)throw Object.assign(Error('Aguarde um minuto antes de repetir.'),{status:429});
}
function publicOrder(row){return {id:row.id,plan:row.plan,name:row.name,cents:row.cents,days:row.days,status:row.status,createdAt:row.createdAt,expiresAt:row.expiresAt,paymentId:row.paymentId||null};}
async function handler(req,res){
  res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
  const send=(status,value)=>{res.statusCode=status;res.end(JSON.stringify(value));};
  try{
    if(req.method!=='POST')return send(405,{error:'Método inválido.'});
    const body=await bodyOf(req),{auth,db}=getAdmin();
    if(body.action==='webhook')return send(400,{error:'Use a URL de webhook configurada.'});
    const url=new URL(req.url,'https://localhost');
    if(url.searchParams.get('webhook')==='1'){
      const id=url.searchParams.get('data.id')||'';
      if(String(body.data?.id)!==id||!verifyWebhook(req.headers,id,process.env.MP_WEBHOOK_SECRET))return send(401,{error:'Assinatura inválida.'});
      const payment=await mercado('/'+id),reference=payment.external_reference;
      if(!safeId(reference))return send(200,{ignored:true});
      const uid=(await db.ref('streamingPaymentIndex/'+reference).once('value')).val();
      if(!safeId(uid))return send(200,{ignored:true});
      const order=(await db.ref('streamingOrders/'+uid+'/'+reference).once('value')).val();
      if(!order)return send(200,{ignored:true});
      await reconcile(db,payment,order);return send(200,{ok:true});
    }
    const token=String(body.idToken||'');if(!token||token.length>10000)return send(401,{error:'Entre na sua conta.'});
    let user;try{user=await auth.verifyIdToken(token,true);}catch{return send(401,{error:'Sessão expirada. Entre novamente.'});}
    const uid=user.uid;if(!safeId(uid))return send(401,{error:'Conta inválida.'});
    const ban=(await db.ref('siteBans/'+uid).once('value')).val();if(ban?.active&&(!ban.expiresAt||ban.expiresAt>Date.now()))return send(403,{error:'Conta suspensa.'});
    await limit(db,uid,'requests',60);
    const config=(await db.ref('streamingConfig').once('value')).val()||{};
    const action=body.action||'status';
    if(action==='status'){
      const [account,sync,orders]=await Promise.all(['streamingAccounts/'+uid,'charlotteSync/'+uid+'/account','streamingOrders/'+uid].map(p=>db.ref(p).once('value')));
      return send(200,{plans:config.plans||PLANS,donation:config.donation||{centsPerDay:0,maxDays:90},premium:entitlement(account.val()),legacyPremium:sync.val()?.premium===true,orders:Object.values(orders.val()||{}).sort((a,b)=>b.createdAt-a.createdAt).slice(0,50).map(publicOrder),paymentsEnabled:config.paymentsEnabled===true,trialClaimed:!!account.val()?.trialClaimed});
    }
    if(action==='trial'){
      const record=await auth.getUser(uid);
      const createdAt=Date.parse(record.metadata.creationTime);
      if(!user.email_verified||!Number.isFinite(createdAt)||Date.now()-createdAt>7*86400000)return send(403,{error:'Teste disponível para contas novas com e-mail verificado.'});
      const tx=await db.ref('streamingAccounts/'+uid).transaction(v=>{
        const account=v||{};if(account.trialClaimed)return;
        account.trialClaimed=Date.now();account.grants=account.grants||{};account.grants.trial={days:3,at:Date.now(),revoked:false};return account;
      },undefined,false);
      return send(200,{premium:entitlement(tx.snapshot.val()),alreadyClaimed:!tx.committed});
    }
    if(action==='quote')return send(200,{quote:quote(body.plan,body.cents,config)});
    if(action==='checkout'){
      await limit(db,uid,'checkout',4);
      if(!config.paymentsEnabled||process.env.STREAMING_PAYMENTS_VALIDATED!=='true')return send(503,{error:'Pagamentos aguardam validação financeira. Nenhuma cobrança foi criada.'});
      if(!user.email_verified)return send(403,{error:'Verifique seu e-mail antes de pagar.'});
      if(!/^(sandbox|production)$/.test(process.env.STREAMING_PAYMENT_MODE||'')||!process.env.MP_COLLECTOR_ID||!process.env.MP_WEBHOOK_SECRET)throw Error('Configuração financeira incompleta.');
      if(!/^[a-f0-9-]{36}$/.test(body.requestId||''))return send(400,{error:'Identificação inválida.'});
      const item=quote(body.plan,body.cents,config),id='gs_'+crypto.createHash('sha256').update(uid+':'+body.requestId).digest('hex').slice(0,40);
      const ref=db.ref('streamingOrders/'+uid+'/'+id),createdAt=Date.now();
      const reservation=await ref.transaction(v=>v?undefined:{...item,id,uid,status:'creating',createdAt,expiresAt:createdAt+30*60000},undefined,false);
      const order=reservation.snapshot.val();if(order.cents!==item.cents||order.days!==item.days||order.plan!==item.plan)return send(409,{error:'Reutilize o pedido original ou gere outro identificador.'});
      await db.ref('streamingPaymentIndex/'+id).set(uid);
      const origin=process.env.GREMORY_SITE_ORIGIN;if(!origin||!/^https:\/\/[^/]+$/.test(origin))throw Error('Configure a origem HTTPS do site.');
      const payment=order.paymentId?await mercado('/'+order.paymentId):await mercado('',{transaction_amount:order.cents/100,description:order.name+' — Gremory',payment_method_id:'pix',payer:{email:user.email},external_reference:id,metadata:{uid},date_of_expiration:new Date(order.expiresAt).toISOString(),notification_url:origin+'/api/streaming?webhook=1'},id);
      const premium=await reconcile(db,payment,order);
      const pix=payment.point_of_interaction?.transaction_data||{};
      return send(200,{order:publicOrder({...order,status:payment.status}),premium,pix:{copy:pix.qr_code||'',qr:pix.qr_code_base64||''}});
    }
    if(action==='payment_status'){
      if(!safeId(body.orderId))return send(400,{error:'Pedido inválido.'});
      const order=(await db.ref('streamingOrders/'+uid+'/'+body.orderId).once('value')).val();if(!order)return send(404,{error:'Pedido não encontrado.'});
      const premium=order.paymentId?await reconcile(db,await mercado('/'+order.paymentId),order):null;
      return send(200,{order:publicOrder((await db.ref('streamingOrders/'+uid+'/'+body.orderId).once('value')).val()),premium});
    }
    if(action==='history'){
      const rows=(await db.ref('streamingHistory/'+uid).orderByChild('updatedAt').limitToLast(40).once('value')).val()||{};return send(200,{items:rows});
    }
    if(action==='progress'){
      if(!safeId(body.titleId)||!Number.isFinite(body.position)||body.position<0||body.position>86400||!Number.isInteger(body.episode)||body.episode<0||body.episode>2000)return send(400,{error:'Progresso inválido.'});
      await db.ref('streamingHistory/'+uid+'/'+body.titleId).set({episode:body.episode,position:Math.floor(body.position),updatedAt:Date.now()});return send(200,{ok:true});
    }
    if(action.startsWith('admin_')){
      if(user.email!=='losermodder@gmail.com'||!user.email_verified)return send(403,{error:'Acesso administrativo necessário.'});
      if(action==='admin_config'){
        const patch={};if(typeof body.paymentsEnabled==='boolean')patch.paymentsEnabled=body.paymentsEnabled;
        if(body.plans){for(const key of Object.keys(PLANS))quote(key,0,{plans:body.plans});patch.plans=body.plans;}
        if(body.donation){const d=body.donation;if(!Number.isInteger(d.centsPerDay)||d.centsPerDay<0||!Number.isInteger(d.maxDays)||d.maxDays<0||d.maxDays>365)throw Error('Regra de doação inválida.');patch.donation=d;}
        await db.ref('streamingConfig').update(patch);
      }else if(action==='admin_premium'){
        if(!safeId(body.uid)||!Number.isInteger(body.days)||body.days<0||body.days>365)throw Error('Usuário ou dias inválidos.');
        await db.ref('streamingAccounts/'+body.uid).transaction(v=>{const a=v||{};a.grants=a.grants||{};if(body.remove){for(const g of Object.values(a.grants))g.revoked=true;}else a.grants['admin_'+crypto.randomUUID()]={days:body.days,at:Date.now(),revoked:false};return a;},undefined,false);
      }else if(action==='admin_payments'){
        if(!safeId(body.uid))throw Error('Usuário inválido.');const rows=(await db.ref('streamingOrders/'+body.uid).once('value')).val()||{};return send(200,{orders:Object.values(rows).map(publicOrder)});
      }else return send(400,{error:'Ação administrativa inválida.'});
      await db.ref('streamingAudit').push({uid,action,at:Date.now()});return send(200,{ok:true});
    }
    return send(400,{error:'Ação inválida.'});
  }catch(error){return send(error.status||503,{error:error.message&&/Plano|Contribua|inválid|configur|divergente|Mercado Pago/.test(error.message)?error.message:'Operação indisponível. Consulte o histórico antes de repetir.'});}
}
module.exports=handler;
module.exports.bodyOf=bodyOf;
