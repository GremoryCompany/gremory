"use strict";
const crypto = require("node:crypto");
const CATEGORIES = new Set(["filme", "serie", "anime", "dorama", "infantil"]);
const text = (v, max = 160) =>
  String(v || "")
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001f]/g, " ")
    .slice(0, max);
function safeImage(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
async function json(url, headers = {}) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    headers: { Accept: "application/json", ...headers },
  });
  if (!response.ok)
    throw Object.assign(Error("Fonte indisponível: HTTP " + response.status), {
      status: response.status,
    });
  if (Number(response.headers.get("content-length")) > 2000000)
    throw Error("Resposta grande demais.");
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 2000000) throw Error("Resposta grande demais.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
function tvmaze(row) {
  const country = row.network?.country?.code || row.webChannel?.country?.code;
  return {
    id: "tvmaze_" + row.id,
    provider: "tvmaze",
    externalId: row.id,
    t: text(row.name),
    k:
      row.type === "Animation"
        ? "infantil"
        : ["KR", "CN", "JP"].includes(country)
          ? "dorama"
          : "serie",
    description: text(row.summary, 2000),
    poster: safeImage(row.image?.medium),
    banner: safeImage(row.image?.original),
    g: (row.genres || []).map((v) => text(v, 40)).slice(0, 15),
    ano: String(row.premiered || "").slice(0, 4),
    src: "TVmaze · CC BY-SA",
    link: "https://www.tvmaze.com/shows/" + row.id,
    eps: [],
    playable: false,
  };
}
function jikan(row) {
  return {
    id: "jikan_" + row.mal_id,
    provider: "jikan",
    externalId: row.mal_id,
    t: text(row.title),
    k: "anime",
    description: text(row.synopsis, 2000),
    poster: safeImage(row.images?.jpg?.image_url),
    g: (row.genres || []).map((g) => text(g.name, 40)),
    ano: row.year || "",
    src: "Jikan / MyAnimeList",
    link: "https://myanimelist.net/anime/" + row.mal_id,
    eps: [],
    playable: false,
  };
}
function tmdb(row) {
  return {
    id: "tmdb_" + row.id,
    provider: "tmdb",
    externalId: row.id,
    t: text(row.title || row.name),
    k: "filme",
    description: text(row.overview, 2000),
    poster: row.poster_path
      ? "https://image.tmdb.org/t/p/w342" + row.poster_path
      : "",
    g: [],
    ano: String(row.release_date || "").slice(0, 4),
    src: "TMDB",
    link: "https://www.themoviedb.org/movie/" + row.id,
    eps: [],
    playable: false,
  };
}
function duplicateKey(item) {
  return (
    text(item.t)
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "") +
    ":" +
    String(item.ano || "")
  );
}
function manualTitle(value) {
  if (!value || !CATEGORIES.has(value.k) || !text(value.t))
    throw Error("Título ou categoria inválidos.");
  const episodes = (value.episodes || []).slice(0, 500).map((row) => {
    if (
      !/^[A-Za-z0-9_-]{11}$/.test(row.videoId || "") ||
      !Number.isInteger(row.season) ||
      row.season < 1 ||
      row.season > 100 ||
      !Number.isInteger(row.number) ||
      row.number < 1 ||
      row.number > 2000 ||
      !Number.isInteger(row.duration) ||
      row.duration < 1 ||
      row.duration > 86400
    )
      throw Error("Episódio inválido.");
    return {
      videoId: row.videoId,
      season: row.season,
      number: row.number,
      duration: row.duration,
      language: text(row.language || "Não informado", 40),
      subtitle: text(row.subtitle || "Não informado", 40),
    };
  });
  const keys = new Set();
  for (const row of episodes) {
    const key = row.season + ":" + row.number;
    if (keys.has(key)) throw Error("Episódio duplicado.");
    keys.add(key);
  }
  episodes.sort((a, b) => a.season - b.season || a.number - b.number);
  const rightsProof = safeImage(value.rightsProof);
  if (episodes.length && !rightsProof)
    throw Error("Registre a comprovação de autorização para reproduzir.");
  return {
    t: text(value.t),
    k: value.k,
    description: text(value.description, 2000),
    poster: safeImage(value.poster),
    ano: text(value.ano, 4),
    g: (value.g || []).map((v) => text(v, 40)).slice(0, 15),
    src: text(value.src || "Cadastro manual"),
    episodes,
    eps: episodes.map((row) => [row.videoId, row.duration]),
    rightsProof,
    playable: episodes.length > 0,
    provider: "manual",
    dub: value.dub === true,
    updatedAt: Date.now(),
  };
}
async function sync(db, { force = false } = {}) {
  const now = Date.now(),
    lock = db.ref("streamingSync/lease"),
    owner = crypto.randomUUID();
  const claim = await lock.transaction(
    (v) => (v?.until > now ? undefined : { owner, until: now + 60000 }),
    undefined,
    false,
  );
  if (!claim.committed) return { busy: true };
  try {
    const last =
      (await db.ref("streamingSync/state").once("value")).val() || {};
    if (!force && now - Number(last.at || 0) < 6 * 3600000)
      return { skipped: true, nextAt: last.at + 6 * 3600000 };
    const failure = (await db.ref('streamingSync/failure').once('value')).val();
    if (!force && failure?.at > Number(last.at || 0) && now - failure.at < 900000)
      return {skipped:true, nextAt:failure.at + 900000};
    const config = (await db.ref("streamingConfig").once("value")).val() || {};
    const page = Number(last.tvPage || 0) % 1000;
    const jobs = [];
    if (config.sources?.tvmaze !== false)
      jobs.push([
        "tvmaze",
        () => json("https://api.tvmaze.com/shows?page=" + page),
        (rows) => rows.filter((row) => row.id && row.name).map(tvmaze),
      ]);
    if (config.sources?.jikan !== false)
      jobs.push([
        "jikan",
        () => json("https://api.jikan.moe/v4/seasons/now?limit=20&page=1"),
        (data) =>
          (data.data || [])
            .filter((row) => !/^Rx|^R\+/.test(row.rating || ""))
            .map(jikan),
      ]);
    if (
      config.sources?.tmdb === true &&
      config.tmdbLicenseConfirmed === true &&
      process.env.TMDB_READ_TOKEN
    )
      jobs.push([
        "tmdb",
        () =>
          json(
            "https://api.themoviedb.org/3/movie/now_playing?language=pt-BR&page=1",
            { Authorization: "Bearer " + process.env.TMDB_READ_TOKEN },
          ),
        (data) => (data.results || []).filter((row) => !row.adult).map(tmdb),
      ]);
    const results = await Promise.allSettled(
      jobs.map(async ([provider, load, normalize]) => ({
        provider,
        items: normalize(await load()),
      })),
    );
    const patch = {},
      errors = [];
    let tvSuccess = false;
    for (let index = 0; index < results.length; index++) {
      const response = results[index],
        provider = jobs[index][0];
      if (response.status === "rejected") {
        errors.push({
          provider,
          message: text(response.reason.message, 150),
          at: now,
        });
        continue;
      }
      if (provider === "tvmaze") tvSuccess = true;
      for (const item of response.value.items.slice(0, 250)) {
        item.updatedAt = now;
        item.duplicateKey = duplicateKey(item);
        patch["streamingImported/" + item.id] = item;
      }
    }
    if (!Object.keys(patch).length) {
      await db.ref("streamingSync/failure").set({ at: now, errors });
      throw Error(
        "Nenhuma fonte retornou dados. Os cadastros atuais foram preservados.",
      );
    }
    const state = {
      at: now,
      tvPage: tvSuccess ? page + 1 : page,
      errors,
      count: Object.keys(patch).length,
    };
    patch["streamingSync/state"] = state;
    await db.ref().update(patch);
    const manual = Object.entries(
      (
        await db
          .ref("streamingManual")
          .orderByKey()
          .limitToFirst(100)
          .once("value")
      ).val() || {},
    );
    let checked = 0;
    for (const [id, item] of manual) {
      if (checked >= 5) break;
      if (now - Number(item.checkedAt || 0) < 86400000) continue;
      const video = item.eps?.[0]?.[0];
      if (!/^[A-Za-z0-9_-]{11}$/.test(video || "")) continue;
      checked++;
      try {
        await json(
          "https://www.youtube.com/oembed?format=json&url=" +
            encodeURIComponent("https://www.youtube.com/watch?v=" + video),
        );
        await db
          .ref("streamingManual/" + id)
          .update({ checkedAt: now, availability: "available" });
      } catch (error) {
        await db
          .ref("streamingManual/" + id)
          .update({
            checkedAt: now,
            availability: error.status === 404 ? "unavailable" : "unknown",
          });
      }
    }
    return state;
  } finally {
    await lock.transaction(
      (v) => (v?.owner === owner ? null : undefined),
      undefined,
      false,
    );
  }
}
async function details(id) {
  const match = /^(tvmaze|jikan)_([1-9]\d{0,8})$/.exec(id || "");
  if (/^tmdb_[1-9]\d{0,8}$/.test(id || ""))
    return { episodes: [], playable: false };
  if (!match) throw Error("Título inválido.");
  const [, , number] = match;
  if (match[1] === "tvmaze") {
    const rows = await json(
      "https://api.tvmaze.com/shows/" + number + "/episodes",
    );
    return {
      episodes: rows
        .slice(0, 1000)
        .map((row) => ({
          season: row.season,
          number: row.number,
          title: text(row.name),
          description: text(row.summary, 600),
          airdate: row.airdate || "",
        })),
      playable: false,
    };
  }
  const data = await json(
    "https://api.jikan.moe/v4/anime/" + number + "/episodes?page=1",
  );
  return {
    episodes: (data.data || [])
      .slice(0, 100)
      .map((row) => ({
        season: 1,
        number: row.mal_id,
        title: text(row.title),
      })),
    playable: false,
    hasMore: data.pagination?.has_next_page === true,
  };
}
module.exports = {
  sync,
  tvmaze,
  jikan,
  tmdb,
  manualTitle,
  duplicateKey,
  details,
  text,
  json,
};
