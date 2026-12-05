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
    const user={uid:'player',email:'player@example.test',displayName:'Jogador',emailVerified:true};
    export const getAuth=()=>({currentUser:user}),onAuthStateChanged=(_,callback)=>{queueMicrotask(()=>callback(user));return()=>{}};
    export const setPersistence=async()=>{}, browserLocalPersistence={}, inMemoryPersistence={};
    export const createUserWithEmailAndPassword=setPersistence,signInWithEmailAndPassword=setPersistence,
      sendPasswordResetEmail=setPersistence,signOut=setPersistence,updateProfile=setPersistence,sendEmailVerification=setPersistence;
  `,
  'firebase-database.js': `
    const snapshots=new Map([['profiles/player',{uid:'player',nome:'Jogador',username:'jogador',email:'player@example.test'}]]);
    const listeners=new Map();
    const snapshot=(key)=>({val:()=>snapshots.get(key)??null,exists:()=>snapshots.has(key)});
    window.publishMockFirebase=(key,value)=>{
      snapshots.set(key,value);
      listeners.get(key)?.forEach(callback=>callback(snapshot(key)));
    };
    export const getDatabase=()=>({}),ref=(_,key='')=>key,get=async key=>snapshot(key),query=key=>key;
    export const orderByChild=()=>{},limitToLast=()=>{},serverTimestamp=()=>Date.now();
    export const onValue=(key,callback)=>{
      if(!listeners.has(key))listeners.set(key,new Set());
      const callbacks=listeners.get(key);
      callbacks.add(callback);
      queueMicrotask(()=>callback(snapshot(key)));
      return()=>callbacks.delete(callback);
    };
    export const onChildAdded=()=>()=>{},onDisconnect=()=>({remove:async()=>{},cancel:async()=>{}});
    export const set=async()=>{},update=set,remove=set,push=()=>({key:'mock'}),runTransaction=async()=>({committed:true});
  `,
};

async function main() {
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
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
    browser = await chromium.launch({ executablePath, args: ['--mute-audio'] });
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
    assert.deepEqual(errors, []);
    console.log('Catálogos, seis telas, retorno, histórico e partida sincronizada validados no Chromium.');
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
