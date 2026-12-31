'use strict';
// Manutenção explícita das regras do streaming. Sem --apply, apenas confere.
// Executar no projeto gremory, com a credencial Admin que ele já utiliza.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DATABASE_HOST = 'gremory-e4313-default-rtdb.firebaseio.com';
const STREAMING_NODES = [
  'streamingConfig', 'streamingAccounts', 'streamingOrders', 'streamingPix',
  'streamingPaymentQueue', 'streamingHistory', 'streamingImported',
  'streamingManual', 'streamingSync', 'streamingLimits', 'streamingAudit', 'streamingViews'
];

function mergeStreamingRules(current, desired) {
  if (current?.rules?.['.read'] !== false || current.rules['.write'] !== false)
    throw Error('As regras atuais precisam manter acesso padrão privado. Nenhuma alteração aplicada.');
  const result = structuredClone(current);
  for (const name of STREAMING_NODES) {
    const rule = desired?.rules?.[name];
    if (rule?.['.read'] !== false || rule['.write'] !== false)
      throw Error('O bloco de streaming precisa ser privado: ' + name);
    result.rules[name] = structuredClone(rule);
  }
  return result;
}

function ordered(value) {
  if (Array.isArray(value)) return value.map(ordered);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, ordered(value[key])]));
  return value;
}
const hash = value => crypto.createHash('sha256').update(JSON.stringify(ordered(value))).digest('hex');

async function publishRules({db, credential, databaseURL, desired, apply = false, request = fetch}) {
  const url = new URL(databaseURL);
  if (url.protocol !== 'https:' || url.hostname !== DATABASE_HOST || url.username || url.password)
    throw Error('Banco diferente do Gremory. Operação cancelada.');
  url.pathname = '/.settings/rules.json';
  url.search = '';
  const token = await credential.getAccessToken();
  if (!token?.access_token) throw Error('Autenticação Admin indisponível.');
  const headers = {Authorization: 'Bearer ' + token.access_token, 'Content-Type': 'application/json'};
  async function readRules() {
    const response = await request(url, {headers, redirect:'error', signal:AbortSignal.timeout(20000)});
    if (!response.ok) throw Error('Leitura das regras recusada: HTTP ' + response.status);
    return response.json();
  }
  const current = await readRules();
  const merged = mergeStreamingRules(current, desired);
  const before = hash(current), after = hash(merged);
  if (before === after) return {status:'already-current', hash:after, privateNodes:STREAMING_NODES.length};
  if (!apply) return {status:'checked', before, after, privateNodes:STREAMING_NODES.length};

  // O backup fica no mesmo banco, em um caminho privado já reservado ao servidor.
  const backup = db.ref('streamingSync/rulesBackups').push();
  await backup.set({rules:current.rules, before, after, createdAt:Date.now()});
  if (hash(await readRules()) !== before)
    throw Error('As regras mudaram durante a conferência. Repita a revisão antes de publicar.');
  const response = await request(url, {
    method:'PUT', headers, body:JSON.stringify(merged), redirect:'error', signal:AbortSignal.timeout(20000)
  });
  if (!response.ok) throw Error('Publicação das regras recusada: HTTP ' + response.status);
  if (hash(await readRules()) !== after) throw Error('Não foi possível confirmar as regras publicadas.');
  await backup.update({appliedAt:Date.now()});
  return {status:'applied', before, after, backupId:backup.key, privateNodes:STREAMING_NODES.length};
}

async function main() {
  if (process.env.VERCEL_PROJECT_ID && process.env.VERCEL_PROJECT_ID !== 'prj_ij8BUTOF65FnTyi2YArfdqWf0Du9')
    throw Error('Este comando é exclusivo do projeto gremory (Gremory 1).');
  const {getAdmin} = require('../api/site-wallet');
  const {getApp, deleteApp} = require('firebase-admin/app');
  const {db} = getAdmin();
  const app = getApp('gremory-site-wallet');
  const desired = JSON.parse(fs.readFileSync(path.join(__dirname, '../firebase.rules.production.json'), 'utf8'));
  try {
    const result = await publishRules({
      db, desired, credential:app.options.credential, databaseURL:app.options.databaseURL,
      apply:process.argv.includes('--apply')
    });
    // Somente hashes e estado da operação; nunca imprimir token ou chave.
    console.log('[FIREBASE STREAMING RULES]', JSON.stringify(result));
  } finally { await deleteApp(app); }
}
if (require.main === module) main().catch(error => {
  console.error('[FIREBASE STREAMING RULES]', error.message);
  process.exitCode = 1;
});
module.exports = {mergeStreamingRules, publishRules, hash, STREAMING_NODES};
