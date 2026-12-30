"use strict";
// O site autentica; a Charlotte continua criando e confirmando o pagamento.
const crypto = require("node:crypto");
const { getAdmin } = require("../api/site-wallet");
const { PLANS, quote } = require("./streaming-plans");
const { NEW_PIX_ENABLED } = require('./streaming-release');
const safeId = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(v);
async function bodyOf(req) {
  if (req.body && typeof req.body === "object") {
    if (Buffer.byteLength(JSON.stringify(req.body)) > 32768)
      throw Error("Pedido grande demais.");
    return req.body;
  }
  let text = "";
  for await (const chunk of req) {
    text += chunk;
    if (Buffer.byteLength(text) > 32768) throw Error("Pedido grande demais.");
  }
  return JSON.parse(text || "{}");
}
async function limit(db, uid, kind, max) {
  const minute = Math.floor(Date.now() / 60000);
  const tx = await db
    .ref("streamingLimits/" + uid + "/" + kind)
    .transaction(
      (v) =>
        v?.minute === minute
          ? v.count >= max
            ? undefined
            : { minute, count: v.count + 1 }
          : { minute, count: 1 },
      undefined,
      false,
    );
  if (!tx.committed)
    throw Object.assign(Error("Aguarde um minuto antes de repetir."), {
      status: 429,
    });
}
function publicOrder(row) {
  const {
    id,
    plan,
    name,
    cents,
    days,
    status,
    createdAt,
    expiresAt,
    paymentId,
    refundCents = 0,
  } = row;
  return {
    id,
    plan,
    name,
    cents,
    days,
    status,
    createdAt,
    expiresAt,
    paymentId: paymentId || null,
    refundCents,
  };
}
async function bridgeJob(db, uid, type, data, key) {
  const id =
    "stream_" +
    crypto
      .createHash("sha256")
      .update(uid + ":" + type + ":" + key)
      .digest("hex")
      .slice(0, 40);
  const result = (
    await db.ref("siteBridgeResults/" + uid + "/" + id).once("value")
  ).val();
  if (result) return { jobId: id, result };
  await db
    .ref("siteBridgeJobs/" + uid + "/" + id)
    .transaction(
      (v) =>
        v ? undefined : { ...data, type, createdAt: new Date().toISOString() },
      undefined,
      false,
    );
  return { jobId: id, pending: true };
}
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  const send = (status, value) => {
    res.statusCode = status;
    res.end(JSON.stringify(value));
  };
  try {
    if (req.method !== "POST") return send(405, { error: "Método inválido." });
    const body = await bodyOf(req),
      token = String(body.idToken || "");
    if (!token || token.length > 10000)
      return send(401, { error: "Entre na sua conta." });
    const { db, auth } = getAdmin();
    let user;
    try {
      user = await auth.verifyIdToken(token, true);
    } catch {
      return send(401, { error: "Sessão expirada. Entre novamente." });
    }
    const uid = user.uid;
    if (!safeId(uid)) return send(401, { error: "Conta inválida." });
    const [ban, deletion] = await Promise.all(
      ["siteBans/" + uid, "siteAccountDeletions/" + uid + "/status"].map((p) =>
        db.ref(p).once("value"),
      ),
    );
    if (
      deletion.val() ||
      (ban.val()?.active &&
        (!ban.val().expiresAt || ban.val().expiresAt > Date.now()))
    )
      return send(403, { error: "Conta desativada." });
    await limit(db, uid, "requests", 60);
    const config = (await db.ref("streamingConfig").once("value")).val() || {},
      action = body.action || "status";
    if (action === "status") {
      const [account, orders, trial] = await Promise.all([
        db.ref("charlotteSync/" + uid + "/account").once("value"),
        db
          .ref("streamingOrders/" + uid)
          .orderByChild("createdAt")
          .limitToLast(50)
          .once("value"),
        db.ref("premiumTrials/" + uid).once("value"),
      ]);
      const row = account.val() || {},
        expiresAt = Number(row.premiumExpiresAt) || 0;
      return send(200, {
        plans: config.plans || PLANS,
        donation: config.donation || { centsPerDay: 0, maxDays: 90 },
        premium: {
          active: expiresAt > Date.now(),
          expiresAt,
          daysRemaining: Math.max(
            0,
            Math.ceil((expiresAt - Date.now()) / 86400000),
          ),
        },
        legacyPremium: row.premium === true,
        orders: Object.values(orders.val() || {})
          .map(publicOrder)
          .reverse(),
        paymentsEnabled: NEW_PIX_ENABLED && config.paymentsEnabled === true,
        trialClaimed: !!trial.val(),
        linked: !!account.val(),
        isAdmin: user.email_verified && user.email === "losermodder@gmail.com",
      });
    }
    if (action === "quote")
      return send(200, { quote: quote(body.plan, body.cents, config) });
    if (action === "job_result") {
      if (!/^stream_[a-f0-9]{40}$/.test(body.jobId || ""))
        return send(400, { error: "Pedido inválido." });
      const result = (
        await db
          .ref("siteBridgeResults/" + uid + "/" + body.jobId)
          .once("value")
      ).val();
      return send(
        200,
        result
          ? { jobId: body.jobId, result }
          : { jobId: body.jobId, pending: true },
      );
    }
    if (["checkout", "payment_status", "trial"].includes(action)) {
      const jid = (
        await db.ref("charlottePrivate/" + uid + "/whatsappJid").once("value")
      ).val();
      if (!jid)
        return send(409, {
          error:
            "Vincule a Charlotte para usar seu pagamento e Premium existentes.",
        });
      if (action === "checkout") {
        await limit(db, uid, "checkout", 4);
        if (!NEW_PIX_ENABLED || !config.paymentsEnabled)
          return send(503, {
            error:
              "Pagamentos aguardam validação. Nenhuma cobrança foi criada.",
          });
        if (!/^[a-f0-9-]{36}$/.test(body.requestId || ""))
          return send(400, { error: "Identificador inválido." });
        quote(body.plan, body.cents, config);
        return send(
          202,
          await bridgeJob(
            db,
            uid,
            "streaming_checkout",
            {
              plan: body.plan,
              ...(body.plan === "doacao" ? { cents: body.cents } : {}),
              requestId: body.requestId,
            },
            body.requestId,
          ),
        );
      }
      if (action === "payment_status") {
        if (!safeId(body.orderId))
          return send(400, { error: "Pedido inválido." });
        return send(
          202,
          await bridgeJob(
            db,
            uid,
            "streaming_payment_status",
            { orderId: body.orderId },
            body.orderId + ":" + Math.floor(Date.now() / 30000),
          ),
        );
      }
      return send(202, await bridgeJob(db, uid, "streaming_trial", {}, "once"));
    }
    if (action === "history")
      return send(200, {
        items:
          (
            await db
              .ref("streamingHistory/" + uid)
              .orderByChild("updatedAt")
              .limitToLast(40)
              .once("value")
          ).val() || {},
      });
    if (action === "progress") {
      if (
        !safeId(body.titleId) ||
        !Number.isFinite(body.position) ||
        body.position < 0 ||
        body.position > 86400 ||
        !Number.isInteger(body.episode) ||
        body.episode < 0 ||
        body.episode > 2000
      )
        return send(400, { error: "Progresso inválido." });
      await db
        .ref("streamingHistory/" + uid + "/" + body.titleId)
        .update({
          episode: body.episode,
          position: Math.floor(body.position),
          updatedAt: Date.now(),
        });
      return send(200, { ok: true });
    }
    if (action === "playback_start") {
      if (!safeId(body.titleId))
        return send(400, { error: "Título inválido." });
      const legacy = require("../assets/data/cine.json").items.some(
        (item) => item.id === body.titleId,
      );
      const manual = legacy
        ? null
        : (await db.ref("streamingManual/" + body.titleId).once("value")).val();
      if (!legacy && !manual?.playable)
        return send(400, { error: "Título indisponível." });
      const now = Date.now(),
        day = new Date(now).toISOString().slice(0, 10);
      // Uma visualização por conta/título em seis horas evita inflar o relatório
      // ao trocar de episódio ou reabrir o player.
      await db
        .ref("streamingViews/" + day + "/" + body.titleId + "/" + uid)
        .transaction(
          (value) =>
            value && now - value.at < 6 * 3600000 ? undefined : { at: now },
          undefined,
          false,
        );
      return send(200, { ok: true });
    }
    if (action.startsWith("admin_")) {
      if (user.email !== "losermodder@gmail.com" || !user.email_verified)
        return send(403, { error: "Acesso administrativo necessário." });
      if (action === "admin_config") {
        if (body.paymentsEnabled === true && !NEW_PIX_ENABLED)
          return send(409, {error:'O Pix novo está suspenso nesta publicação.'});
        const patch = {};
        if (typeof body.paymentsEnabled === "boolean")
          patch.paymentsEnabled = body.paymentsEnabled;
        if (body.plans) {
          for (const key of Object.keys(PLANS))
            quote(key, 0, { plans: body.plans });
          patch.plans = Object.fromEntries(
            Object.keys(PLANS).map((key) => [
              key,
              quote(key, 0, { plans: body.plans }),
            ]),
          );
        }
        if (body.donation) {
          const d = body.donation;
          if (
            !Number.isInteger(d.centsPerDay) ||
            d.centsPerDay < 0 ||
            !Number.isInteger(d.maxDays) ||
            d.maxDays < 0 ||
            d.maxDays > 365
          )
            throw Error("Regra de doação inválida.");
          patch.donation = { centsPerDay: d.centsPerDay, maxDays: d.maxDays };
        }
        if (body.sources) {
          patch.sources = {};
          for (const source of ["tvmaze", "jikan", "tmdb"])
            if (typeof body.sources[source] === "boolean")
              patch.sources[source] = body.sources[source];
        }
        if (typeof body.tmdbLicenseConfirmed === "boolean")
          patch.tmdbLicenseConfirmed = body.tmdbLicenseConfirmed;
        await db.ref("streamingConfig").update(patch);
      } else if (action === "admin_payments") {
        if (!safeId(body.uid)) throw Error("Usuário inválido.");
        const rows =
          (
            await db
              .ref("streamingOrders/" + body.uid)
              .orderByChild("createdAt")
              .limitToLast(50)
              .once("value")
          ).val() || {};
        return send(200, { orders: Object.values(rows).map(publicOrder) });
      } else if (action === "admin_premium") {
        if (
          !safeId(body.uid) ||
          !Number.isInteger(body.days) ||
          body.days < 0 ||
          body.days > 365
        )
          throw Error("Usuário ou dias inválidos.");
        return send(
          202,
          await bridgeJob(
            db,
            uid,
            "streaming_admin_premium",
            {
              targetUid: body.uid,
              days: body.days,
              remove: body.remove === true,
            },
            crypto.randomUUID(),
          ),
        );
      } else if (action === "admin_sync") {
        return send(200, await require('./streaming-catalog-service').sync(db, {force:true}));
      } else if (action === "admin_catalog") {
        const catalog = require("./streaming-catalog-service"),
          id = body.titleId || "manual_" + crypto.randomUUID();
        if (!/^manual_[A-Za-z0-9_-]{1,100}$/.test(id))
          throw Error("Título inválido.");
        if (body.remove === true)
          await db.ref("streamingManual/" + id).remove();
        else
          await db
            .ref("streamingManual/" + id)
            .set({ ...catalog.manualTitle(body.title), id, by: uid });
        return send(200, { ok: true, id });
      } else if (action === "admin_catalog_status") {
        const [state, imported, manual, failure, views] = await Promise.all([
          db.ref("streamingSync/state").once("value"),
          db
            .ref("streamingImported")
            .orderByKey()
            .limitToFirst(1000)
            .once("value"),
          db.ref("streamingManual").once("value"),
          db.ref("streamingSync/failure").once("value"),
          db.ref("streamingViews").orderByKey().limitToLast(7).once("value"),
        ]);
        const groups = {};
        for (const item of Object.values(imported.val() || {}))
          if (item.duplicateKey)
            (groups[item.duplicateKey] ||= []).push({
              id: item.id,
              title: item.t,
            });
        const statistics = {};
        for (const [day, titles] of Object.entries(views.val() || {}))
          statistics[day] = Object.fromEntries(
            Object.entries(titles).map(([id, users]) => [
              id,
              Object.keys(users).length,
            ]),
          );
        return send(200, {
          state: state.val(),
          failure: failure.val(),
          statistics,
          config,
          manual: manual.val() || {},
          duplicates: Object.values(groups).filter((group) => group.length > 1),
          truncated: Object.keys(imported.val() || {}).length === 1000,
        });
      } else return send(400, { error: "Ação administrativa inválida." });
      await db.ref("streamingAudit").push({ uid, action, at: Date.now() });
      return send(200, { ok: true });
    }
    return send(400, { error: "Ação inválida." });
  } catch (error) {
    return send(error.status || 503, {
      error: /Plano|Contribua|inválid|Aguarde/.test(error.message || "")
        ? error.message
        : "Operação indisponível. Consulte o histórico antes de repetir.",
    });
  }
};
module.exports.bodyOf = bodyOf;
module.exports.bridgeJob = bridgeJob;
