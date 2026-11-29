const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{test}=require('node:test');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

test('Momentos substitui o Grémorium com stories, feed e criação em janela',()=>{
  const html=read('index.html'),js=read('assets/js/community.js');
  assert.doesNotMatch(html,/Grémorium/);
  assert.match(html,/\/assets\/css\/momentos\.css/);
  for(const id of ['feedStories','feedStoryBars','feedStoryPrev','feedStoryNext','feedComposerClose','feedFilePreview'])assert.match(html,new RegExp(`id="${id}"`),id);
  assert.match(js,/function openStories/);
  assert.match(js,/function postCard/);
  assert.match(js,/communityLikes\/\$\{id\}\/\$\{getUser\(\)\.uid\}/);
});

test('Perfil mostra só banner, foto, nome, @ e bio; o resto fica em Configurações',()=>{
  const html=read('index.html');
  const start=html.indexOf('data-pane="profile"'),end=html.indexOf('data-pane="settings"');
  assert.ok(start>0&&end>start);
  const profilePane=html.slice(start,end),settingsPane=html.slice(end,html.indexOf('</form>',end));
  for(const id of ['profileName','profileUsername','profileBio'])assert.match(profilePane,new RegExp(`id="${id}"`),id);
  for(const id of ['profilePronouns','profileFavoriteGame','profileRaidWhatsapp','profileLevel','logoutBtn'])assert.match(settingsPane,new RegExp(`id="${id}"`),id);
  assert.match(html,/id="profileBannerFile"/);
});

test('Banner é salvo no perfil e no diretório público',()=>{
  const app=read('assets/js/app.js');
  assert.match(app,/banner:safeBannerUrl\(\$\('profileBanner'\)\?\.value\)/);
  assert.match(app,/banner:p\.banner\|\|''/);
  assert.match(app,/kind:'community',uid:uploadUid,id:`banner_/);
});

test('Tinder saiu dos menus',()=>{
  assert.doesNotMatch(read('index.html'),/data-route="tinder"/);
});

test('Salão de jogos carrega os efeitos sem tocar nas regras',()=>{
  const html=read('index.html'),fx=read('assets/js/games-fx.js');
  assert.match(html,/\/assets\/js\/games-fx\.js/);
  assert.match(html,/\/assets\/css\/games-fx\.css/);
  assert.doesNotMatch(fx,/siteGameRequest|bridgeRequest|runTransaction|firebase/);
  assert.match(read('assets/js/app.js'),/\$\('blackjackCard'\)\.dataset\.mode=g\.mode/);
});
