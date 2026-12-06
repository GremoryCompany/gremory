'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

const root = path.resolve(__dirname, '../..');
const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.gif': 'image/gif', '.png': 'image/png', '.webp': 'image/webp',
};
const firebase = {
  'firebase-app.js': 'export const initializeApp=()=>({}),getApps=()=>[{}],getApp=()=>({});',
  'firebase-auth.js': `
    const uid=new URLSearchParams(location.search).get('fixturePlayer') || 'player';
    const user={uid,email:uid+'@example.test',displayName:uid==='guest'?'Amiga':'Jogador',emailVerified:true};
    export const getAuth=()=>({currentUser:user}),onAuthStateChanged=(_,callback)=>{queueMicrotask(()=>callback(user));return()=>{}};
    export const setPersistence=async()=>{}, browserLocalPersistence={}, inMemoryPersistence={};
    export const createUserWithEmailAndPassword=setPersistence,signInWithEmailAndPassword=setPersistence,
      sendPasswordResetEmail=setPersistence,signOut=setPersistence,updateProfile=setPersistence,sendEmailVerification=setPersistence;
  `,
  'firebase-database.js': `
    const fixtureUser=new URLSearchParams(location.search).get('fixturePlayer') || 'player';
    const snapshots=new Map([['profiles/'+fixtureUser,{uid:fixtureUser,nome:fixtureUser==='guest'?'Amiga':'Jogador',username:fixtureUser,email:fixtureUser+'@example.test'}]]);
    const listeners=new Map();
    const snapshot=(key)=>({val:()=>snapshots.get(key)??null,exists:()=>snapshots.has(key)});
    const wrapped=value=>({val:()=>value,exists:()=>value!=null});
    const online=key=>key.startsWith('nightmareRooms/');
    async function remote(key,method='GET',value) {
      const response=await fetch('/_test-db?key='+encodeURIComponent(key),{method,...(value===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(value)})});
      if(!response.ok)throw Error('Banco de teste indisponível.');
      return response.json();
    }
    window.publishMockFirebase=(key,value)=>{
      snapshots.set(key,value);
      listeners.get(key)?.forEach(callback=>callback(snapshot(key)));
    };
    export const getDatabase=()=>({}),ref=(_,key='')=>key,get=async key=>online(key)?wrapped(await remote(key)):snapshot(key),query=key=>key;
    export const orderByChild=()=>{},limitToLast=()=>{},serverTimestamp=()=>Date.now();
    export const onValue=(key,callback)=>{
      if(online(key)){
        let closed=false,last='',timer;
        const poll=async()=>{
          const value=await remote(key).catch(()=>null), serialized=JSON.stringify(value);
          if(closed)return;
          if(serialized!==last){last=serialized;callback(wrapped(value));}
          if(!closed)timer=setTimeout(poll,55);
        };
        void poll();
        return()=>{closed=true;clearTimeout(timer);};
      }
      if(!listeners.has(key))listeners.set(key,new Set());
      const callbacks=listeners.get(key);
      callbacks.add(callback);
      queueMicrotask(()=>callback(snapshot(key)));
      return()=>callbacks.delete(callback);
    };
    export const onChildAdded=()=>()=>{},onDisconnect=()=>({remove:async()=>{},cancel:async()=>{}});
    export const set=async(key,value)=>online(key)?remote(key,'PUT',value):undefined,update=set;
    export const remove=async key=>online(key)?remote(key,'DELETE'):undefined,push=()=>({key:'mock'});
    export const runTransaction=async (key,edit)=>{
      if(!online(key))return {committed:true};
      const value=edit(await remote(key));
      return {committed:value!==undefined && await remote(key,'POST',value)};
    };
  `,
};

async function main() {
  const roomData = Object.create(null);
  const getRoomField = keys => keys.reduce((data, key) => data?.[key], roomData) ?? null;
  function setRoomField(keys,value) {
    const parent=keys.slice(0,-1).reduce((data,key)=>(data[key] ||= {}),roomData), field=keys.at(-1);
    if(value===null)delete parent[field];else parent[field]=value;
  }
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    if(url.pathname==='/_test-db'){
      const keys=(url.searchParams.get('key')||'').split('/');
      if(keys[0]!=='nightmareRooms'||keys.some(key=>!/^[\w-]+$/.test(key)))return response.writeHead(400).end();
      if(request.method!=='GET'&&keys.length>2&&!getRoomField(keys.slice(0,2)))return response.writeHead(403).end();
      let result;
      if(request.method==='GET') result=getRoomField(keys);
      else if(request.method==='DELETE'){setRoomField(keys,null);result=true;}
      else {
        let input='';for await(const chunk of request)input+=chunk;
        const value=JSON.parse(input);
        result=request.method!=='POST'||getRoomField(keys)===null;
        if(result)setRoomField(keys,value);
      }
      response.setHeader('Content-Type','application/json');return response.end(JSON.stringify(result));
    }
    const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
    if (!file.startsWith(root + path.sep)) return response.writeHead(403).end();
    try {
      const body = await fs.readFile(file);
      response.setHeader('Content-Type', contentTypes[path.extname(file)] || 'application/octet-stream');
      response.end(body);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const executablePath = process.env.CHROMIUM_PATH || (process.platform === 'win32'
    ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/chromium');
  let browser;
  try {
    browser = await chromium.launch({ executablePath, args: ['--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
    const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 800 } });
    await context.addInitScript(() => localStorage.setItem('gremory:remember', '1'));
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      const source = url.hostname === 'www.gstatic.com' && firebase[url.pathname.split('/').at(-1)];
      return source ? route.fulfill({ body: source, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' } }) : route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const gallery = category => page.locator(`[data-game-gallery="${category}"]`);
    const catalog = page.locator('#gameLibraryCatalog');
    const tabs = page.getByRole('navigation', { name: 'Catálogo de entretenimento' });
    const back = page.locator('#gameLibraryBack');
    async function checkGame(id, category) {
      await page.locator(`[data-game-page="${id}"]`).waitFor({ state: 'visible' });
      assert.equal(new URL(page.url()).hash, `#${category}/${id}`);
      assert.equal(await catalog.isVisible(), false);
      assert.equal(await page.locator('[data-game-page]:visible').count(), 1);
      assert.equal(await back.isVisible(), true);
    }
    async function checkCatalog(category) {
      await gallery(category).waitFor({ state: 'visible' });
      assert.equal(await page.locator('[data-game-gallery]:visible').count(), 1);
      assert.equal(await page.locator('[data-game-page]:visible').count(), 0);
      assert.equal(await tabs.locator('[aria-current="page"]').getAttribute('data-route'), category);
    }

    await page.goto(origin + '/#games');
    await checkCatalog('games');
    await gallery('games').getByRole('button', { name: 'Jogar corrida' }).click();
    await checkGame('racing', 'games');
    await page.locator('#grHub .gr-panel').waitFor({ state: 'visible' });
    await back.click();
    await checkCatalog('games');

    await tabs.getByRole('button', { name: 'Minigames', exact: true }).click();
    await checkCatalog('minigames');
    for (const id of ['jogo-da-velha', 'vinte-e-um', 'forca', 'slots', 'atividades']) {
      const card = gallery('minigames').locator(`[data-open-game="${id}"]`);
      await card.click();
      await checkGame(id, 'minigames');
      await back.click();
      await checkCatalog('minigames');
      assert.equal(await card.evaluate(element => element === document.activeElement), true);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await gallery('minigames').locator('[data-open-game="forca"]').click();
    await checkGame('forca', 'minigames');
    await page.goBack();
    await checkCatalog('minigames');
    await page.goForward();
    await checkGame('forca', 'minigames');
    await page.reload();
    await checkGame('forca', 'minigames');
    await back.click();
    await checkCatalog('minigames');

    await page.evaluate(() => {
      const id = 'invite-match';
      window.publishMockFirebase(`ticTacToeGames/${id}`, {
        id, status: 'active', turnUid: 'player', board: Array(9).fill(''),
        players: { player: { uid: 'player', name: 'Jogador', symbol: 'X' }, friend: { uid: 'friend', name: 'Amigo', symbol: 'O' } },
      });
      window.publishMockFirebase('ticTacToeIndex/player', { [id]: { id, status: 'active', createdAt: Date.now() } });
    });
    await checkGame('jogo-da-velha', 'minigames');
    await page.locator('#tttGamePanel').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#tttBoard .ttt-cell').count(), 9);
    await back.click();
    await checkCatalog('minigames');

    await tabs.getByRole('button', { name: 'Jogos', exact: true }).click();
    await page.setViewportSize({width:1280,height:900});
    await gallery('games').getByRole('button', { name: 'Jogar Entre Pesadelos' }).click();
    await checkGame('entre-pesadelos', 'games');
    const nightmare=page.locator('[data-game-page="entre-pesadelos"]');
    await nightmare.getByRole('button', {name:'Criar sala privada'}).click();
    const codeLabel=nightmare.locator('[data-nm="roomCode"]');
    await codeLabel.waitFor({state:'visible'});
    const code=(await codeLabel.textContent()).trim();
    assert.match(code,/^[23456789A-HJ-NP-Z]{12}$/);
    assert.equal(await nightmare.getByRole('button',{name:'Iniciar partida'}).isEnabled(),false);

    const guest=await context.newPage();
    guest.on('pageerror',error=>errors.push(error.message));
    await guest.setViewportSize({width:390,height:844});
    await guest.goto(origin+'/?fixturePlayer=guest&nightmare='+code+'#games/entre-pesadelos');
    const guestGame=guest.locator('[data-game-page="entre-pesadelos"]');
    await guestGame.getByRole('button',{name:'Entrar',exact:true}).waitFor({state:'visible'});
    await guest.waitForFunction(code=>document.querySelector('[data-nm="codeInput"]').value===code,code);
    assert.equal(await guestGame.getByLabel('Código da sala').inputValue(),code);
    await guestGame.getByRole('button',{name:'Entrar',exact:true}).click();
    await nightmare.getByText('Amiga',{exact:true}).waitFor({state:'visible'});
    await nightmare.getByRole('button',{name:'Iniciar partida'}).click();
    const desktopCanvas=nightmare.locator('[data-nm="canvas"]');
    const guestCanvas=guestGame.locator('[data-nm="canvas"]');
    await guestCanvas.waitFor({state:'visible'});
    await page.waitForFunction(()=>{const canvas=document.querySelector('[data-nm="canvas"]');return canvas.width>300&&Boolean(canvas.getContext('webgl2'));});
    assert.equal(await guestCanvas.evaluate(canvas=>canvas.width>300&&Boolean(canvas.getContext('webgl2'))),true);
    await nightmare.getByRole('button',{name:'Clique para mirar'}).click();
    await nightmare.locator('[data-nm="aimPrompt"]').waitFor({state:'hidden'});
    assert.equal(await guestGame.getByRole('button',{name:'Atirar',exact:true}).isVisible(),true);
    const guestSound=guestGame.getByRole('button',{name:'Som desligado'});
    await guestSound.click();
    await guestGame.getByRole('button',{name:'Som ligado'}).waitFor({state:'visible'});
    await guestCanvas.focus();
    const gameState=()=>JSON.parse(roomData.nightmareRooms[code].snapshot);
    const initial=gameState().players.find(p=>p.id==='guest').x;
    await guest.keyboard.down('d');
    await guest.waitForTimeout(550);
    await guest.keyboard.up('d');
    await guest.waitForTimeout(150);
    assert.ok(gameState().players.find(p=>p.id==='guest').x > initial+20);
    const guestBefore=gameState().players.find(p=>p.id==='guest').angle;
    const arenaBounds=await guestCanvas.boundingBox();
    await guest.mouse.move(arenaBounds.x+arenaBounds.width*.51,arenaBounds.y+arenaBounds.height*.35);
    await guest.mouse.down();
    await guest.mouse.move(arenaBounds.x+arenaBounds.width*.66,arenaBounds.y+arenaBounds.height*.39,{steps:5});
    await guest.mouse.up();
    await guest.waitForTimeout(260);
    assert.ok(Math.abs(gameState().players.find(p=>p.id==='guest').angle-guestBefore)>.15);
    const guestSurvivor=()=>gameState().players.find(p=>p.id==='guest');
    await guestCanvas.focus();
    await guest.keyboard.press('Space');
    await expectState(()=>guestSurvivor().jumpHeight>.13,'pulo do convidado');
    await guest.keyboard.down('Shift'); await guest.keyboard.down('w');
    await expectState(()=>guestSurvivor().sprint&&guestSurvivor().stamina<.99,'corrida do convidado');
    await guest.keyboard.up('w'); await guest.keyboard.up('Shift');
    await guestGame.getByRole('button',{name:'Trocar de arma'}).click();
    await expectState(()=>guestSurvivor().weapon==='shotgun','arma do convidado');
    await guest.waitForFunction(()=>document.querySelector('[data-nm="swap"]').textContent==='Escopeta');
    await guestCanvas.focus();
    await guest.keyboard.press('x');
    await expectState(()=>guestSurvivor().boost>0&&guestSurvivor().syringes===0,'adrenalina do convidado');
    await nightmare.getByText('Onda 1/5',{exact:true}).waitFor({state:'visible'});
    const ammoBefore=gameState().players.find(p=>p.id==='player').ammo;
    await page.mouse.move(...await desktopCanvas.evaluate(canvas=>{
      const bounds=canvas.getBoundingClientRect();return [bounds.x+bounds.width*.68,bounds.y+bounds.height*.39];
    }));
    await page.mouse.down({button:'right'});
    await page.waitForFunction(()=>document.querySelector('[data-nm="canvas"]').dataset.aiming==='true');
    await page.mouse.down(); await page.waitForTimeout(400); await page.mouse.up();
    await page.mouse.up({button:'right'});
    await page.waitForTimeout(150);
    assert.ok(gameState().players.find(p=>p.id==='player').ammo<ammoBefore);
    if(process.env.NIGHTMARE_SCREENSHOT)await desktopCanvas.screenshot({path:process.env.NIGHTMARE_SCREENSHOT});
    await page.keyboard.press('r');
    await expectState(()=>gameState().players.find(p=>p.id==='player').reloadTime>.1,'recarga do anfitrião');
    await page.evaluate(()=>{if(document.pointerLockElement)document.exitPointerLock();});
    await nightmare.getByRole('button',{name:'Sair da partida'}).click();
    await guestGame.getByText('O anfitrião encerrou a sala.',{exact:true}).waitFor({state:'visible'});
    assert.deepEqual(errors, []);
    console.log('Catálogos e FPS 3D de Entre Pesadelos validados com dois jogadores no Chromium.');
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

async function expectState(predicate, description) {
  const deadline = Date.now()+4500;
  while (Date.now()<deadline) {
    if (predicate()) return;
    await new Promise(resolve=>setTimeout(resolve,45));
  }
  assert.fail('O estado não confirmou '+description);
}
