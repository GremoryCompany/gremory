'use strict';
// Testa o módulo real em Chromium. Firebase é simulado, e as sprites são arquivos
// reais da PokéAPI guardados na fixture; nenhum dado de produção é lido ou gravado.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { spawn } = require('node:child_process');

const root = path.resolve(__dirname, '../..');
const screenshots = path.resolve(process.env.POKEMON_SCREENSHOTS || path.join(root, '../pokemon-browser-shots'));
const binary = process.env.CHROMIUM_PATH || (process.platform === 'win32'
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/chromium');
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const fixtures = {};
for (const dex of [1,4,7,19,25,133,150]) {
  for (const back of [false,true]) {
    const key=(back?'back/':'')+dex;
    fixtures[key]=require('node:fs').readFileSync(path.join(__dirname,'../fixtures/pokemon',key+'.png')).toString('base64');
  }
}
const errors = [], imageRequests = [], writes = [];
let fallbackTested = false;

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

async function main() {
  await fs.mkdir(screenshots, { recursive: true });
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'gremory-pokemon-browser-'));
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/') {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      return response.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8">'
        + '<meta name="viewport" content="width=device-width,initial-scale=1">'
        + '<link rel="stylesheet" href="/assets/css/app.css"><link rel="stylesheet" href="/assets/css/capture.css">'
        + '<body><main><section data-view="pokemon" class="active"><div class="section-head"><h2>Pokémon</h2></div></section></main>'
        + '<script type="module" src="/assets/js/capture.js"></script></body></html>');
    }
    const target = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    if (!target.startsWith(root + path.sep)) { response.statusCode = 403; return response.end(); }
    try {
      const content = await fs.readFile(target);
      response.setHeader('Content-Type', target.endsWith('.js') ? 'application/javascript' : target.endsWith('.css') ? 'text/css' : 'application/octet-stream');
      response.end(content);
    } catch { response.statusCode = 404; response.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = spawn(binary, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'
  ], { windowsHide: true, stdio: ['ignore','ignore','pipe'] });
  let browserLog='';
  browser.stderr.on('data',chunk=>{browserLog+=chunk;});
  let browserError;
  browser.on('error', error => { browserError = error; });
  let client;
  try {
    let port;
    for (let tries = 0; tries < 100; tries++) {
      if (browserError) throw browserError;
      try { port = Number((await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); break; }
      catch { await delay(150); }
    }
    assert.ok(port, 'Chromium deve abrir o canal de teste');
    console.log('Chromium iniciado');
    const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    client = await connect(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
    client.on('Runtime.exceptionThrown', event => errors.push(event.exceptionDetails.exception?.description || event.exceptionDetails.text));
    client.on('Fetch.requestPaused', async event => {
      try {
        const url = new URL(event.request.url);
        if (url.hostname === 'www.gstatic.com') {
          let source;
          if (url.pathname.endsWith('firebase-app.js')) source = 'export const getApps=()=>[];export const getApp=()=>null;';
          else if (url.pathname.endsWith('firebase-auth.js')) source = 'export const getAuth=()=>null;export const onAuthStateChanged=()=>()=>{};';
          else source = 'export const getDatabase=()=>null;export const ref=()=>null;export const get=async()=>({val:()=>null});export const set=async()=>{throw Error("Não gravar dados de produção");};';
          await client.send('Fetch.fulfillRequest', { requestId:event.requestId,responseCode:200,
            responseHeaders:[{name:'Content-Type',value:'application/javascript'},{name:'Access-Control-Allow-Origin',value:'*'}],
            body:Buffer.from(source).toString('base64') });
          return;
        }
        const match = url.pathname.match(/\/(back\/)?(?:shiny\/)?(\d+)\.png$/);
        imageRequests.push(url.pathname);
        if (match?.[2] === '19' && url.pathname.includes('versions/') && !fallbackTested) {
          fallbackTested = true;
          await client.send('Fetch.fulfillRequest', {requestId:event.requestId,responseCode:404,body:''});
          return;
        }
        const key = (match?.[1] || '') + match?.[2];
        const image = fixtures[key];
        if (!image) {
          await client.send('Fetch.fulfillRequest',{requestId:event.requestId,responseCode:404,body:''});
          return;
        }
        await client.send('Fetch.fulfillRequest', { requestId:event.requestId,responseCode:200,
          responseHeaders:[{name:'Content-Type',value:'image/png'},{name:'Access-Control-Allow-Origin',value:'*'}],body:image });
      } catch (error) { errors.push(error.message); }
    });
    await client.send('Runtime.enable');
    console.log('Runtime conectado');
    await client.send('Page.enable');
    await client.send('Fetch.enable', { patterns:[
      {urlPattern:'https://www.gstatic.com/firebasejs/*'},
      {urlPattern:'https://raw.githubusercontent.com/PokeAPI/sprites/*'},
      {urlPattern:'https://cdn.jsdelivr.net/gh/PokeAPI/sprites*'}
    ] });
    const evaluate = async expression => {
      const result = await client.send('Runtime.evaluate', { expression, returnByValue:true, awaitPromise:true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      return result.result.value;
    };
    const wait = async expression => {
      for (let tries = 0; tries < 100; tries++) {
        if (await evaluate(expression)) return;
        await delay(80);
      }
      throw new Error('Tempo limite: ' + expression);
    };
    const click = async selector => {
      await wait('(()=>{const b=document.querySelector('+JSON.stringify(selector)+');if(!b)return false;const r=b.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return Boolean(top&&(top===b||b.contains(top)))})()');
      const rect = await evaluate('(()=>{const r=document.querySelector(' + JSON.stringify(selector) + ').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()');
      await client.send('Input.dispatchMouseEvent', { type:'mousePressed', ...rect, button:'left', clickCount:1 });
      await client.send('Input.dispatchMouseEvent', { type:'mouseReleased', ...rect, button:'left', clickCount:1 });
    };
    const screenshot = async name => {
      const result = await client.send('Page.captureScreenshot', {format:'png'});
      await fs.writeFile(path.join(screenshots,name+'.png'),Buffer.from(result.data,'base64'));
    };
    const navigate = async () => {
      await client.send('Page.navigate',{url:origin+'/?cgdebug=1'});
      await wait('Boolean(window.__cg && document.querySelector("#cgPlayBtn"))');
    };

    await client.send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
    await navigate(); await click('#cgPlayBtn');
    console.log('Jogo aberto');
    await wait('document.querySelectorAll(".cg-starter-choice").length===3');
    await delay(200); await screenshot('desktop-inicial');
    await click('[data-dex="1"]');
    assert.equal(await evaluate('__cg.G.adventure.team[0].dex'),1);
    const startX = await evaluate('__cg.G.px');
    await client.send('Input.dispatchKeyEvent',{type:'keyDown',key:'d',code:'KeyD'});
    await delay(220);
    await client.send('Input.dispatchKeyEvent',{type:'keyUp',key:'d',code:'KeyD'});
    assert.ok(await evaluate('__cg.G.px') > startX,'teclado deve mover o treinador pelo fluxo normal');

    await evaluate('(()=>{let tile;for(let y=-30;y<=30&&!tile;y++)for(let x=-30;x<=30;x++)if(__cg.tileAt(x,y)==="tall"){tile={x,y};break}if(!tile)throw Error("Mato não encontrado");__cg.G.px=(tile.x+.5)*48;__cg.G.py=(tile.y+.5)*48;__cg.G.encounterCooldown=0;const random=Math.random;try{Math.random=()=>.001;__cg.checkGrassEncounter(48)}finally{Math.random=random}})()');
    await wait('Boolean(__cg.G.enc)');
    assert.equal(await evaluate('__cg.G.enc.battle.turn'),0);
    const beforeHp=await evaluate('__cg.G.enc.battle.wild.hp');
    await screenshot('desktop-encontro');
    await click('.cg-move');
    await click('.cg-move');
    assert.equal(await evaluate('__cg.G.enc.battle.turn'),1,'clique duplo não deve executar dois turnos');
    assert.ok(await evaluate('__cg.G.enc.battle.wild.hp') < beforeHp);
    await wait('!__cg.G.enc.busy');
    await screenshot('desktop-batalha');
    await evaluate('Math._originalRandom=Math.random;Math.random=()=>0');
    await click('#cgThrowBtn');
    await evaluate('Math.random=Math._originalRandom;delete Math._originalRandom');
    await wait('!__cg.G.enc');
    assert.equal(await evaluate('__cg.G.adventure.team.length'),2);
    await click('#cgDexBtn');
    assert.equal(await evaluate('document.querySelectorAll(".cg-dex-card").length'),151);
    await screenshot('desktop-pokedex');
    await click('#cgPanelClose');
    await click('#cgCloseBtn');
    await navigate(); await click('#cgPlayBtn');
    assert.equal(await evaluate('__cg.G.adventure.team.length'),2,'recarregar não pode apagar a equipe');
    assert.equal(await evaluate('document.querySelector("#cgStarter").hidden'),true);

    await evaluate('__cg.G.encounterCooldown=0;__cg.startEncounter({id:999,sp:__cg.SPECIES.find(p=>p.dex===19),x:0,y:0,level:4,shiny:false})');
    await delay(250);
    assert.ok(imageRequests.some(url=>url.endsWith('/pokemon/19.png')),'falha da sprite principal deve usar a alternativa');
    await evaluate('Math._originalRandom=Math.random;Math.random=()=>0');
    await click('#cgRunBtn');
    await evaluate('Math.random=Math._originalRandom;delete Math._originalRandom');
    await wait('!__cg.G.enc');

    await client.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
    await client.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    await navigate(); await click('#cgPlayBtn');
    await evaluate('__cg.G.encounterCooldown=0;__cg.startEncounter({id:1000,sp:__cg.SPECIES.find(p=>p.dex===25),x:0,y:0,level:8,shiny:false})');
    await delay(200);
    const controlsFit=await evaluate('[...document.querySelectorAll("#cgMoves button,#cgThrowBtn,#cgRunBtn,#cgSwitchBtn")].every(button=>{const r=button.getBoundingClientRect();return r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})');
    assert.ok(controlsFit,'botões da batalha devem caber no celular');
    await screenshot('mobile-batalha');
    await click('#cgSwitchBtn');
    await wait('!document.querySelector("#cgPanel").hidden');
    await screenshot('mobile-equipe');
    await click('#cgPanelClose');

    await client.send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
    await delay(200);
    assert.ok(await evaluate('[...document.querySelectorAll("#cgMoves button,#cgThrowBtn,#cgRunBtn,#cgSwitchBtn")].every(b=>{const r=b.getBoundingClientRect();return r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})'),'batalha deve caber em paisagem');
    await screenshot('mobile-paisagem');

    await evaluate('Math._originalRandom=Math.random;Math.random=()=>0');
    await click('#cgRunBtn');
    await evaluate('Math.random=Math._originalRandom;delete Math._originalRandom');
    await wait('!__cg.G.enc');
    await evaluate('__cg.G.adventure.team.forEach(p=>{p.hp=1});__cg.G.encounterCooldown=0;__cg.startEncounter({id:1001,sp:__cg.SPECIES.find(p=>p.dex===150),x:0,y:0,level:80,shiny:false})');
    const firstUid=await evaluate('__cg.G.enc.battle.player.uid');
    await click('.cg-move');
    await wait('__cg.G.enc&&!__cg.G.enc.busy&&__cg.G.enc.battle.player.uid!=='+JSON.stringify(firstUid));
    assert.equal(await evaluate('__cg.G.adventure.team.filter(p=>p.hp===0).length'),1);
    await click('.cg-move');
    await wait('!__cg.G.enc');
    assert.ok(await evaluate('__cg.G.px===0&&__cg.G.py===0&&__cg.G.adventure.team.every(p=>p.hp===p.maxHp)'),'derrota total devolve o treinador e cura a equipe');

    await evaluate('__cg.G.encounterCooldown=0;__cg.startEncounter({id:1002,sp:__cg.SPECIES.find(p=>p.dex===19),x:0,y:0,level:2,shiny:false});__cg.G.enc.battle.wild.hp=1');
    await click('.cg-move');
    await wait('!__cg.G.enc');
    assert.ok(await evaluate('__cg.G.adventure.team[0].xp>0'),'vencer deve salvar experiência');

    await evaluate('__cg.G.encounterCooldown=0;__cg.startEncounter({id:1003,sp:__cg.SPECIES.find(p=>p.dex===25),x:0,y:0,level:4,shiny:false})');
    const secondUid=await evaluate('__cg.G.adventure.team[1].uid');
    await click('#cgSwitchBtn');
    await click('.cg-dex-card:nth-child(2) button');
    assert.equal(await evaluate('__cg.G.enc.battle.player.uid'),secondUid);
    assert.equal(await evaluate('__cg.G.enc.battle.turn'),1);
    await wait('!__cg.G.enc.busy');
    await evaluate('Math._originalRandom=Math.random;Math.random=()=>0');
    await click('#cgThrowBtn');
    await evaluate('Math.random=Math._originalRandom;delete Math._originalRandom');
    assert.equal(await evaluate('JSON.parse(localStorage.getItem("gremory:pokemonAdventure:anon")).team.length'),3,'a captura deve estar salva antes da animação terminar');
    await evaluate('__cg.close()');
    await navigate();await click('#cgPlayBtn');
    assert.equal(await evaluate('__cg.G.adventure.team.length'),3);

    assert.equal(errors.length,0,errors.join('\n'));
    assert.ok(imageRequests.length>=7,'sprites reais devem ser carregadas no mapa e nas batalhas');
    assert.equal(writes.length,0);
    console.log(JSON.stringify({ok:true,checks:['inicial','movimento','encontro no mato','turno e clique duplo','captura','Pokédex','recarregar save','sprite alternativa','fuga','celular','paisagem','derrota e cura','vitória e XP','troca de Pokémon','captura salva antes da animação'],images:imageRequests.length,screenshots}));
  } catch(error) {
    console.error('Log do navegador:',browserLog.slice(-1800));
    throw error;
  } finally {
    if (client) { try { await client.send('Browser.close'); } catch {} client.close(); }
    browser.kill(); server.close();
    // O diretório foi criado exclusivamente para este teste, fora do perfil do usuário.
    const resolved=path.resolve(profile), temp=path.resolve(os.tmpdir())+path.sep;
    if (resolved.startsWith(temp)&&path.basename(resolved).startsWith('gremory-pokemon-browser-')) {
      await fs.rm(resolved,{recursive:true,force:true,maxRetries:5,retryDelay:200}).catch(()=>{});
    }
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});

