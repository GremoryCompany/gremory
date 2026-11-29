const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{test}=require('node:test');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');

test('Gremory Racing: página carrega hub, CSS e módulo',()=>{
  const html=read('index.html');
  assert.match(html,/id="grHub"/);
  assert.match(html,/\/assets\/css\/racing\.css/);
  assert.match(html,/<script type="module" src="\/assets\/js\/racing\.js/);
});

test('Gremory Racing: regras protegem garagem, salas e convites',()=>{
  const r=JSON.parse(read('firebase.rules.production.json')).rules;
  assert.match(r.raceGarage.$uid['.write'],/auth\.uid === \$uid/);
  assert.match(r.raceGarage.$uid['.validate'],/credits/);
  assert.match(r.raceRooms.$code['.write'],/host/);
  assert.match(r.raceRooms.$code.players.$uid['.write'],/auth\.uid === \$uid/);
  assert.match(r.raceRooms.$code.state.$uid['.write'],/players/);
  assert.match(r.raceInvites.$targetUid.$code['.write'],/friends/);
  assert.equal(r.raceInvites.$targetUid['.read'],'auth != null && auth.uid === $targetUid');
});

test('Gremory Racing: garagem não usa Rúpias nem o bridge da Charlotte',()=>{
  const js=read('assets/js/racing.js');
  assert.doesNotMatch(js,/siteBridgeJobs|siteWallets|bridgeRequest/);
  assert.match(js,/raceGarage\/\$\{S\.uid\}/);
});
