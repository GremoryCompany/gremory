"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const { PLANS, quote, entitlement } = require("../database/streaming-plans");
const catalog = require("../database/streaming-catalog-service");
function database() {
  const data = {};
  const read = (p) =>
    p
      .split("/")
      .filter(Boolean)
      .reduce((v, k) => v?.[k], data) ?? null;
  const write = (p, v) => {
    const keys = p.split("/").filter(Boolean);
    let node = data;
    for (const k of keys.slice(0, -1)) node = node[k] ||= {};
    if (v === null) delete node[keys.at(-1)];
    else node[keys.at(-1)] = structuredClone(v);
  };
  const ref = (p) => ({
    once: async () => ({ val: () => structuredClone(read(p)) }),
    set: async (v) => write(p, v),
    update: async (patch) => {
      for (const [k, v] of Object.entries(patch)) write(p ? p + "/" + k : k, v);
    },
    remove: async () => write(p, null),
    transaction: async (fn) => {
      const value = fn(structuredClone(read(p)));
      if (value !== undefined) write(p, value);
      return {
        committed: value !== undefined,
        snapshot: { val: () => structuredClone(read(p)) },
      };
    },
    orderByKey() {
      return this;
    },
    orderByChild() {
      return this;
    },
    limitToFirst() {
      return this;
    },
    limitToLast() {
      return this;
    },
    push: async (value) => write(p + "/audit", value),
  });
  return { ref, read, write };
}
function apiHarness(
  user = { uid: "alice", email: "alice@example.test", email_verified: true },
  releaseEnabled = true,
) {
  const db = database(),
    module = { exports: {} };
  vm.runInNewContext(
    fs.readFileSync(
      path.join(__dirname, "../database/streaming-api.js"),
      "utf8",
    ),
    {
      Buffer,
      URL,
      Date,
      console,
      module,
      require(name) {
        if (name === "../api/site-wallet")
          return {
            getAdmin: () => ({
              db,
              auth: {
                verifyIdToken: async (token) => {
                  if (token !== "fixture") throw Error("invalid");
                  return user;
                },
              },
            }),
          };
        if (name === "./streaming-release") return {NEW_PIX_ENABLED:releaseEnabled};
        if (name === "./streaming-plans") return { PLANS, quote };
        if (name === "node:crypto") return require(name);
        if (name === "../assets/data/cine.json") return require(name);
        if (name === "./streaming-catalog-service") return {...catalog,sync:async()=>({count:2})};
        throw Error("Dependência inesperada: " + name);
      },
    },
  );
  const call = async (body) => {
    let status, result;
    const response = {
      setHeader() {},
      set statusCode(value) {
        status = value;
      },
      end(text) {
        result = JSON.parse(text);
      },
    };
    await module.exports(
      { method: "POST", body, headers: {}, url: "/" },
      response,
    );
    return { status, result };
  };
  return { db, call, bridgeJob: module.exports.bridgeJob };
}
test("planos e doação têm cotação no servidor, incluindo recompensa zero", () => {
  assert.deepEqual(
    Object.values(PLANS).map((p) => [p.cents, p.days]),
    [
      [200, 7],
      [400, 15],
      [800, 30],
      [1500, 60],
      [2500, 90],
    ],
  );
  assert.equal(quote("prata", 1).cents, 800);
  assert.equal(quote("doacao", 1000).days, 0);
  assert.throws(() => quote("doacao", 1));
  assert.throws(() => quote("fake", 200));
});
test("API exige identidade e nega administração para o usuário comum", async () => {
  const h = apiHarness();
  assert.equal((await h.call({ action: "checkout" })).status, 401);
  assert.equal(
    (await h.call({ idToken: "fake", action: "status" })).status,
    401,
  );
  assert.equal(
    (
      await h.call({
        idToken: "fixture",
        action: "admin_config",
        paymentsEnabled: true,
      })
    ).status,
    403,
  );
  assert.equal(h.db.read("streamingConfig"), null);
});
test("checkout só enfileira na Charlotte e descarta preços e dias forjados", async () => {
  const h = apiHarness();
  h.db.write("streamingConfig", { paymentsEnabled: true });
  h.db.write("charlottePrivate/alice/whatsappJid", "123@s.whatsapp.net");
  const body = {
    idToken: "fixture",
    action: "checkout",
    plan: "prata",
    requestId: "11111111-1111-4111-8111-111111111111",
    cents: 1,
    days: 900,
    premium: true,
  };
  const result = await h.call(body);
  assert.equal(result.status, 202);
  const job = h.db.read("siteBridgeJobs/alice/" + result.result.jobId);
  assert.equal(job.type, "streaming_checkout");
  assert.equal(job.plan, "prata");
  for (const key of ["cents", "days", "premium"])
    assert.equal(job[key], undefined);
  assert.equal(h.db.read("streamingAccounts"), null);
  const repeated = await h.call(body);
  assert.equal(repeated.result.jobId, result.result.jobId);
});
test("consulta de resultado fica restrita ao UID autenticado", async () => {
  const h = apiHarness(),
    id = "stream_" + "a".repeat(40);
  h.db.write("siteBridgeResults/bob/" + id, {
    ok: true,
    pix: { copy: "private" },
  });
  const result = await h.call({
    idToken: "fixture",
    action: "job_result",
    jobId: id,
  });
  assert.equal(result.result.pending, true);
  assert.equal(result.result.result, undefined);
});
test("pagamentos desativados e usuário sem vínculo não geram pedido", async () => {
  const h = apiHarness(),
    body = {
      idToken: "fixture",
      action: "checkout",
      plan: "prata",
      requestId: "11111111-1111-4111-8111-111111111111",
    };
  assert.equal((await h.call(body)).status, 409);
  h.db.write("charlottePrivate/alice/whatsappJid", "123@s.whatsapp.net");
  assert.equal((await h.call(body)).status, 503);
  assert.equal(h.db.read("siteBridgeJobs"), null);
});
test("metadados não são tratados como reprodução e cadastro manual exige autorização", () => {
  const title = catalog.tvmaze({
    id: 1,
    name: "Título",
    summary: "<script>bad</script>Texto",
    genres: [],
    network: { country: { code: "KR" } },
  });
  assert.equal(title.playable, false);
  assert.equal(title.k, "dorama");
  assert.ok(!title.description.includes("<"));
  const body = {
    t: "Manual",
    k: "serie",
    episodes: [
      { videoId: "abcdefghijk", season: 1, number: 1, duration: 1200 },
    ],
  };
  assert.throws(() => catalog.manualTitle(body), /autorização/);
  const approved = catalog.manualTitle({
    ...body,
    rightsProof: "https://example.test/licenca",
  });
  assert.equal(approved.playable, true);
  assert.throws(
    () =>
      catalog.manualTitle({
        ...body,
        rightsProof: "https://example.test/licenca",
        episodes: [...body.episodes, ...body.episodes],
      }),
    /duplicado/,
  );
});
test("sincronização atualiza IDs de provedor, preserva manual e respeita seis horas", async () => {
  const db = database(),
    oldFetch = global.fetch;
  db.write("streamingManual/manual_one", { t: "Não sobrescrever" });
  let calls = 0;
  global.fetch = async (url) => {
    calls++;
    return new Response(
      JSON.stringify(
        url.includes("tvmaze")
          ? [{ id: 1, name: "Show", genres: [] }]
          : { data: [{ mal_id: 2, title: "Anime", genres: [] }] },
      ),
      { status: 200 },
    );
  };
  try {
    const first = await catalog.sync(db);
    assert.equal(first.count, 2);
    assert.equal(db.read("streamingManual/manual_one").t, "Não sobrescrever");
    assert.equal(db.read("streamingImported/tvmaze_1").playable, false);
    assert.equal((await catalog.sync(db)).skipped, true);
    assert.equal(calls, 2);
    await catalog.sync(db, { force: true });
    assert.equal(Object.keys(db.read("streamingImported")).length, 2);
  } finally {
    global.fetch = oldFetch;
  }
});
test("falha de um provedor não remove o catálogo existente", async () => {
  const db = database(),
    oldFetch = global.fetch;
  db.write("streamingImported/old", { t: "Preservar" });
  global.fetch = async (url) =>
    url.includes("tvmaze")
      ? new Response("", { status: 503 })
      : new Response(
          JSON.stringify({ data: [{ mal_id: 2, title: "Anime", genres: [] }] }),
        );
  try {
    const result = await catalog.sync(db);
    assert.equal(result.errors.length, 1);
    assert.equal(db.read("streamingImported/old").t, "Preservar");
  } finally {
    global.fetch = oldFetch;
  }
});

test("admin configura preços e sincroniza no site", async () => {
  const h = apiHarness({
    uid: "admin",
    email: "losermodder@gmail.com",
    email_verified: true,
  });
  assert.equal(
    (
      await h.call({
        idToken: "fixture",
        action: "admin_config",
        plans: PLANS,
        donation: { centsPerDay: 100, maxDays: 0 },
        sources: { tvmaze: true, jikan: false },
        paymentsEnabled: false,
      })
    ).status,
    200,
  );
  assert.equal(quote("doacao", 1000, h.db.read("streamingConfig")).days, 0);
  const result = await h.call({ idToken: "fixture", action: "admin_sync" });
  assert.equal(result.status, 200);
  assert.equal(result.result.count, 2);
  assert.equal(h.db.read("siteBridgeJobs/admin"), null);
});
test("visualizações exigem título válido e repetição da mesma conta não infla estatística", async () => {
  const h = apiHarness();
  assert.equal(
    (
      await h.call({
        idToken: "fixture",
        action: "playback_start",
        titleId: "missing",
      })
    ).status,
    400,
  );
  h.db.write("streamingManual/manual_test", { playable: true });
  const body = {
    idToken: "fixture",
    action: "playback_start",
    titleId: "manual_test",
  };
  assert.equal((await h.call(body)).status, 200);
  const day = new Date().toISOString().slice(0, 10),
    first = h.db.read("streamingViews/" + day + "/manual_test/alice");
  await h.call(body);
  assert.deepEqual(
    h.db.read("streamingViews/" + day + "/manual_test/alice"),
    first,
  );
});
test("banimento e limite de requisições bloqueiam operações", async () => {
  const banned = apiHarness();
  banned.db.write("siteBans/alice", { active: true });
  assert.equal(
    (await banned.call({ idToken: "fixture", action: "status" })).status,
    403,
  );
  const h = apiHarness();
  for (let i = 0; i < 60; i++)
    await h.call({ idToken: "fixture", action: "quote", plan: "prata" });
  assert.equal(
    (await h.call({ idToken: "fixture", action: "quote", plan: "prata" }))
      .status,
    429,
  );
});

test('publicação mantém Pix suspenso mesmo se Firebase indicar habilitado',async()=>{
 assert.equal(require('../database/streaming-release').NEW_PIX_ENABLED,false);
 const h=apiHarness(undefined,false);h.db.write('streamingConfig',{paymentsEnabled:true});h.db.write('charlottePrivate/alice/whatsappJid','123@s.whatsapp.net');
 assert.equal((await h.call({idToken:'fixture',action:'status'})).result.paymentsEnabled,false);
 assert.equal((await h.call({idToken:'fixture',action:'checkout',plan:'prata',requestId:'11111111-1111-4111-8111-111111111111'})).status,503);
 assert.equal(h.db.read('siteBridgeJobs'),null);
 const admin=apiHarness({uid:'admin',email:'losermodder@gmail.com',email_verified:true},false);
 assert.equal((await admin.call({idToken:'fixture',action:'admin_config',paymentsEnabled:true})).status,409);
});
