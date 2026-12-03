'use strict';
// Chromium executa os módulos reais; Firebase fica isolado por interceptação.
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {spawn}=require('node:child_process');
const root=path.resolve(__dirname,'../..'),shots=path.resolve(process.env.RACING_SCREENSHOTS||path.join(root,'../racing-browser-shots'));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function connect(url) {
  const socket = new WebSocket(url), pending = new Map(), handlers = new Map();
  let sequence = 0;
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const callback = pending.get(message.id);
      pending.delete(message.id);
      clearTimeout(callback?.timer);
      if (message.error) callback?.reject(new Error(message.error.message));
      else callback?.resolve(message.result);
    } else handlers.get(message.method)?.(message.params);
  });
  socket.addEventListener('close', () => {
    for (const callback of pending.values()) { clearTimeout(callback.timer); callback.reject(new Error('Chromium fechou durante '+callback.method)); }
    pending.clear();
  });
  return {
    on(method, callback) { handlers.set(method, callback); },
    send(method, params = {}) {
      const id = ++sequence;
      return new Promise((resolve, reject) => {
        const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Tempo limite em '+method));},10000);
        pending.set(id, { resolve, reject, timer, method });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
    close() { socket.close(); }
  };
}

async function main(){
 await fs.mkdir(shots,{recursive:true});
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'gremory-racing-test-'));
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'){
   res.setHeader('Content-Type','text/html; charset=utf-8');
   return res.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/css/app.css"><link rel="stylesheet" href="/assets/css/racing.css"><body><main><div id="grHub"></div></main><div id="toastRoot"></div><script type="module" src="/assets/js/racing.js"></script></body></html>');
  }
  const target=path.resolve(root,'.'+decodeURIComponent(url.pathname));
  if(!target.startsWith(root+path.sep)){res.statusCode=403;return res.end()}
  try{
   let data=await fs.readFile(target);
   if(target.endsWith(path.join('assets','js','racing.js')))data=Buffer.from(data.toString().replace('window.__gr={S,Race,input,startRace}','window.__gr={S,Race,input,startRace,Sound,closeRace,renderHub,C3:()=>C3}'));
   res.setHeader('Content-Type',target.endsWith('.js')?'application/javascript':target.endsWith('.css')?'text/css':'application/octet-stream');res.end(data);
  }catch{res.statusCode=404;res.end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=spawn(process.env.CHROMIUM_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',[
  '--headless=new','--mute-audio','--autoplay-policy=no-user-gesture-required','--no-sandbox','--no-first-run','--no-default-browser-check','--use-angle=swiftshader','--enable-unsafe-swiftshader',
  '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'
 ],{windowsHide:true,stdio:['ignore','ignore','pipe']});
 let log='',client;const errors=[];
 browser.stderr.on('data',chunk=>log+=chunk);
 try{
  let port;
  for(let i=0;i<100;i++){try{port=Number((await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break}catch{await delay(100)}}
  assert.ok(port,'Chromium aberto');
  const targets=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  client=await connect(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  client.on('Runtime.exceptionThrown',event=>errors.push(event.exceptionDetails.exception?.description||event.exceptionDetails.text));
  client.on('Fetch.requestPaused',async event=>{
   const url=new URL(event.request.url);let source;
   if(url.pathname.endsWith('firebase-app.js'))source='export const getApps=()=>[{}],getApp=()=>({}),initializeApp=()=>({});';
   else if(url.pathname.endsWith('firebase-auth.js'))source='export const getAuth=()=>null,onAuthStateChanged=(auth,callback)=>{queueMicrotask(()=>callback(null));return()=>{}};';
   else source='export const getDatabase=()=>null,ref=()=>null,onValue=()=>()=>{},get=async()=>({val:()=>null,exists:()=>false}),set=async()=>{throw Error("Teste não grava produção")},update=set,remove=set,onDisconnect=()=>({remove(){}});';
   await client.send('Fetch.fulfillRequest',{requestId:event.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/javascript'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(source).toString('base64')});
  });
  await client.send('Runtime.enable');await client.send('Page.enable');
  await client.send('Fetch.enable',{patterns:[{urlPattern:'https://www.gstatic.com/firebasejs/*'}]});
  const evaluate=async expression=>{
   const result=await client.send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
   if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
   return result.result.value;
  };
  const wait=async expression=>{
   for(let i=0;i<160;i++){if(await evaluate(expression))return;await delay(100)}
   throw Error('Tempo limite: '+expression);
  };
  const screenshot=async name=>{
   const result=await client.send('Page.captureScreenshot',{format:'png'});
   await fs.writeFile(path.join(shots,name+'.png'),Buffer.from(result.data,'base64'));
  };
  await client.send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
  await client.send('Page.navigate',{url:origin+'/?grdebug=1'});
  await wait('Boolean(window.__gr?.S.garage && window.__gr.C3())');
  console.log('Garagem inicial e WebGL disponíveis');
  await evaluate('__gr.S.view="garage";__gr.renderHub()');
  const cars=['celta','gol','uno','monza','marea','supra'];
  for(const id of cars){
   await evaluate('__gr.S.garageModel='+JSON.stringify(id)+';__gr.renderHub()');
   await delay(500);
   assert.ok(await evaluate('Boolean(document.querySelector("#grPreview3d canvas"))'));
   await screenshot('garagem-'+id);
  }
  console.log('Seis modelos renderizados na garagem');
  const sounds=await evaluate('(async()=>{const sound=__gr.Sound;sound.init();await sound.ctx.resume();const output=[];for(const id of ["celta","gol","uno","monza","marea","supra"]){sound.engine(.6,true,false,false,id);output.push({id,model:sound.engineModel,wave:sound.o1.type})}sound.silence();return output})()');
  assert.ok(sounds.every(s=>s.model===s.id&&s.wave==='custom'));
  console.log('Seis timbres aplicados pelo Web Audio real');
  for(const [index,track] of ['neon','serra','orla'].entries()){
   await evaluate('__gr.closeRace(false);__gr.startRace({mode:"solo",track:'+JSON.stringify(track)+',laps:2,bots:2,diff:"normal",seed:"racing-test",grid:["me"],me:{id:"me",name:"Teste",model:'+JSON.stringify(cars[index+3])+',look:{paint:"#d5455f"},upgrades:{}}})');
   await wait('Boolean(__gr.S.race?.r3d)');
   await evaluate('__gr.S.race.t=1;__gr.input.up=true');
   await delay(600);await screenshot('pista-'+track);
   assert.ok(await evaluate('Boolean(document.querySelector("#grGl")&&window.__r3d.scene.children.length>50)'));
  }
  const nitro=await evaluate('(()=>{const race=__gr.S.race;race.paused=true;race.t=1;race.bots=[];race.p.z=1000;race.p.speed=6000;__gr.input.up=true;__gr.input.nitro=true;let active=0;for(let i=0;i<1200;i++){race.p.x=0;race.p.speed=6000;race.update(1/60);if(race.p.boost)active++}const result={active,charge:race.p.nitro,boost:race.p.boost,release:race.p.nitroNeedsRelease};__gr.input.nitro=false;return result})()');
  assert.ok(nitro.active>180&&nitro.active<250,JSON.stringify(nitro));
  assert.equal(nitro.boost,false);assert.equal(nitro.charge,0);assert.equal(nitro.release,true);
  console.log('Nitro validado na física original: '+JSON.stringify(nitro));
  await client.send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
  await client.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await evaluate('__gr.S.race.paused=false;window.dispatchEvent(new Event("resize"))');
  await delay(300);await screenshot('corrida-celular');
  await evaluate('__gr.closeRace(true)');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log(JSON.stringify({passed:true,nitro,sounds:sounds.map(s=>s.id),runtimeErrors:errors.length,productionWrites:0},null,2));
 }catch(error){console.error(log.slice(-1500));throw error}
 finally{
  if(client){try{await client.send('Browser.close')}catch{}client.close()}
  browser.kill();server.close();
  const resolved=path.resolve(profile),temporary=path.resolve(os.tmpdir())+path.sep;
  if(resolved.startsWith(temporary)&&path.basename(resolved).startsWith('gremory-racing-test-'))
   await fs.rm(resolved,{recursive:true,force:true,maxRetries:5,retryDelay:200}).catch(()=>{});
 }
}
main().catch(error=>{console.error(error);process.exitCode=1});
