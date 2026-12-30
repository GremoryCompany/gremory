"use strict";
const { getAdmin } = require("../api/site-wallet");
const service = require("./streaming-catalog-service");
const detailsCache = new Map();
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  const send = (status, value) => {
    res.statusCode = status;
    res.end(JSON.stringify(value));
  };
  try {
    const url = new URL(req.url, "https://localhost");
    if (url.searchParams.get("sync") === "1") {
      const secret = process.env.STREAMING_SYNC_SECRET;
      if (
        req.method !== "POST" ||
        !secret ||
        req.headers.authorization !== "Bearer " + secret
      )
        return send(401, { error: "Não autorizado." });
      return send(200, await service.sync(getAdmin().db));
    }
    if (req.method !== "GET") return send(405, { error: "Método inválido." });
    const id = url.searchParams.get("id");
    if (id) {
      let item = detailsCache.get(id);
      if (!item || item.until < Date.now()) {
        const data = await service.details(id);
        item = { data, until: Date.now() + 900000 };
        if (detailsCache.size >= 200)
          detailsCache.delete(detailsCache.keys().next().value);
        detailsCache.set(id, item);
      }
      res.setHeader(
        "Cache-Control",
        "public, s-maxage=900, stale-while-revalidate=3600",
      );
      return send(200, item.data);
    }
    const after = url.searchParams.get("after") || "";
    if (after && !/^[a-z0-9_-]{1,100}$/.test(after))
      return send(400, { error: "Página inválida." });
    const manual = url.searchParams.get("manual") === "1";
    const {db} = getAdmin();
    // O intervalo e a lease protegem a importação disparada pela descoberta.
    if (!manual && !after) {
      try { await service.sync(db); }
      catch { /* Falha externa não esconde títulos já cadastrados. */ }
    }
    let query = db.ref(manual ? "streamingManual" : "streamingImported").orderByKey();
    if(after)query=query.startAt(after);
    const rows = Object.entries((await query.limitToFirst(41).once('value')).val() || {});
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=900, stale-while-revalidate=3600",
    );
    return send(200, {
      items: rows.slice(0, 40).map(([id, row]) => ({ ...row, id })),
      next: rows.length > 40 ? rows[40][0] : null,
    });
  } catch (error) {
    const allowedCodes = new Set(['FIREBASE_ADMIN_MISSING','FIREBASE_ADMIN_JSON_INVALID','FIREBASE_ADMIN_INVALID','PERMISSION_DENIED','ETIMEDOUT']);
    const code = allowedCodes.has(error.code) ? error.code : 'STREAMING_CATALOG_ERROR';
    console.error('[STREAMING CATALOG]',code);
    return send(503, {
      code,
      error:
        "O catálogo externo está indisponível. Os cadastros existentes foram preservados.",
    });
  }
};
module.exports.sync = service.sync;
module.exports.tvmaze = service.tvmaze;
module.exports.jikan = service.jikan;
