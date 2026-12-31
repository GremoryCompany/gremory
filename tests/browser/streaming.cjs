"use strict";
// Exercita os módulos reais com identidade e respostas financeiras fictícias.
// O navegador não acessa Firebase, Mercado Pago ou vídeos externos.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const { spawn } = require("node:child_process");
const root = path.resolve(__dirname, "../..");
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const screenshots = path.resolve(root, "../streaming-browser-shots");

async function connect(url) {
  const socket = new WebSocket(url),
    pending = new Map();
  let sequence = 0;
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data),
      callback = pending.get(message.id);
    if (!callback) return;
    pending.delete(message.id);
    clearTimeout(callback.timer);
    if (message.error) callback.reject(Error(message.error.message));
    else callback.resolve(message.result);
  });
  return {
    send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(Error(method + " expirou"));
        }, 30000);
        pending.set(id, { resolve, reject, timer });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
    close() {
      socket.close();
    },
  };
}

async function main() {
  const requests = [],
    errors = [],
    profile = await fs.mkdtemp(
      path.join(os.tmpdir(), "gremory-streaming-browser-"),
    );
  const authFixture = `
    const callbacks=[];
    const user=uid=>({uid,getIdToken:async()=>uid});
    const auth={currentUser:user('alice'),authStateReady:async()=>{}};
    export const getAuth=()=>auth;
    export const onAuthStateChanged=(a,fn)=>{callbacks.push(fn);queueMicrotask(()=>fn(a.currentUser));return()=>{};};
    window.switchAccount=uid=>{auth.currentUser=uid?user(uid):null;callbacks.forEach(fn=>fn(auth.currentUser));};
  `;
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const send = (data) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(data));
    };
    if (url.pathname === "/api/streaming") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks));
      requests.push(body);
      if (body.action === "status")
        return send({
          plans: require("../../database/streaming-plans").PLANS,
          paymentsEnabled: true,
        premium: {
            active: true,
            expiresAt: Date.now() + 86400000,
            daysRemaining: 1,
          },
          orders: [],
          linked: true,
          trialClaimed: true,
        });
      if (body.action === "history")
        return send({
          items:
            body.idToken === "alice"
              ? {
                  manual_fixture: {
                    episode: 0,
                    position: 30,
                    updatedAt: Date.now(),
                  },
                }
              : {},
        });
      if (body.action === "quote")
        return send({
          quote: require("../../database/streaming-plans").quote(
            body.plan,
            body.cents,
          ),
        });
      if (body.action === "checkout")
        return send({ pending: true, jobId: "stream_fixture" });
      if (body.action === "job_result")
        return send({
          result: {
            ok: true,
            order: { id: "fixture" },
            pix: { copy: "PIX-FICTICIO-SEM-VALOR", qr: "" },
          },
        });
      return send({ ok: true, order: { status: "approved" } });
    }
    if (url.pathname === "/api/streaming-catalog")
      return send({
        items: [
          {
            id: "manual_fixture",
            t: "Título autorizado de teste",
            k: "serie",
            src: "Fixture",
            playable: true,
            episodes: [
              { season: 1, number: 1 },
              { season: 2, number: 1 },
            ],
            eps: [
              ["aaaaaaaaaaa", 120],
              ["bbbbbbbbbbb", 120],
            ],
          },
        ],
        next: null,
      });
    if (url.pathname === "/firebase-app.js") {
      res.setHeader("Content-Type", "application/javascript");
      return res.end(
        "export const getApps=()=>[{}];export const getApp=()=>({});export const initializeApp=()=>({});",
      );
    }
    if (url.pathname === "/firebase-auth.js") {
      res.setHeader("Content-Type", "application/javascript");
      return res.end(authFixture);
    }
    if (url.pathname === "/") {
      res.setHeader("Content-Type", "text/html;charset=utf-8");
      return res.end(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <link rel="stylesheet" href="/assets/css/app.css"><link rel="stylesheet" href="/assets/css/cine.css">
        <script type="importmap">{"imports":{"https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js":"/firebase-app.js","https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js":"/firebase-auth.js"}}</script>
        <main style="padding:16px"><section data-view="cine"><div id="cineRoot"></div></section>
        <section data-view="premium" hidden><h3 id="premiumShopTitle"></h3><div class="plans-grid"></div></section></main>
        <script type="module">import {mountCine} from '/assets/js/cine.js';import '/assets/js/streaming-account.js';window.cinema=mountCine(document.querySelector('#cineRoot'));await cinema.open();window.ready=true;</script></html>`);
    }
    const file = path.resolve(root, "." + decodeURIComponent(url.pathname));
    if (!file.startsWith(root + path.sep)) {
      res.statusCode = 403;
      return res.end();
    }
    try {
      res.setHeader(
        "Content-Type",
        file.endsWith(".js")
          ? "application/javascript"
          : file.endsWith(".css")
            ? "text/css"
            : file.endsWith(".json")
              ? "application/json"
              : "application/octet-stream",
      );
      res.end(await fs.readFile(file));
    } catch {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  const binary =
    process.env.CHROMIUM_PATH ||
    "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const browser = spawn(
    binary,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=0",
      "--user-data-dir=" + profile,
      "about:blank",
    ],
    { windowsHide: true, stdio: "ignore" },
  );
  let client;
  try {
    let port;
    for (let i = 0; i < 100; i++) {
      try {
        port = Number(
          (
            await fs.readFile(path.join(profile, "DevToolsActivePort"), "utf8")
          ).split("\n")[0],
        );
        break;
      } catch {
        await delay(100);
      }
    }
    assert.ok(port, "Chromium deve iniciar");
    const targets = await (
      await fetch("http://127.0.0.1:" + port + "/json/list")
    ).json();
    client = await connect(
      targets.find((t) => t.type === "page").webSocketDebuggerUrl,
    );
    await client.send("Runtime.enable");
    await client.send("Page.enable");
    await client.send("Network.enable");
    await client.send("Network.setBlockedURLs", {
      urls: ["https://*", "http://*.google*"],
    });
    await client.send("Page.addScriptToEvaluateOnNewDocument", {
      source:
        'window.browserErrors=[];addEventListener("error",e=>{if(e.message)browserErrors.push(e.message)});addEventListener("unhandledrejection",e=>browserErrors.push(String(e.reason)));',
    });
    const evaluate = async (expression) => {
      const value = await client.send("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (value.exceptionDetails)
        throw Error(
          value.exceptionDetails.exception?.description ||
            value.exceptionDetails.text,
        );
      return value.result.value;
    };
    const wait = async (expression) => {
      for (let i = 0; i < 100; i++) {
        if (await evaluate(expression)) return;
        await delay(80);
      }
      throw Error("Tempo limite: " + expression);
    };
    await client.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await client.send("Page.navigate", { url: origin });
    await wait('window.ready&&window.gremoryStreamingUid==="alice"');
    assert.ok(
      await evaluate('document.querySelectorAll(".cine-card").length>10'),
    );
    await evaluate('document.querySelector(".cine-tabs [data-k=serie]").click()');
    await wait('document.querySelectorAll(".cine-grid .cine-card").length>1');
    await evaluate('document.querySelector(".cine-tabs [data-k=inicio]").click()');
    await evaluate('cinema.openId("manual_fixture")');
    await wait('document.querySelector("dialog.cine-title iframe")');
    assert.ok(
      await evaluate(
        'document.querySelector("dialog iframe").src.includes("start=30")',
      ),
      "retoma o histórico da conta",
    );
    assert.equal(
      await evaluate('document.querySelector("dialog select").options.length'),
      2,
    );
    await evaluate(
      'document.querySelector("dialog select").value="2";document.querySelector("dialog select").dispatchEvent(new Event("change"))',
    );
    assert.equal(
      await evaluate(
        '[...document.querySelectorAll("dialog .cine-eps button")].filter(b=>!b.hidden).length',
      ),
      1,
    );
    await fs.mkdir(screenshots, { recursive: true });
    let shot = await client.send("Page.captureScreenshot", { format: "png" });
    await fs.writeFile(
      path.join(screenshots, "desktop-player.png"),
      Buffer.from(shot.data, "base64"),
    );
    await evaluate('switchAccount("bob")');
    await wait(
      '!document.querySelector("dialog.cine-title")&&gremoryStreamingUid==="bob"',
    );
    assert.equal(
      await evaluate('localStorage.getItem("gremory:cine:pos:bob")'),
      "{}",
      "histórico da Alice não aparece no Bob",
    );
    await evaluate('cinema.openId("manual_fixture")');
    await wait('document.querySelector("dialog iframe")');
    assert.ok(
      await evaluate(
        'document.querySelector("dialog iframe").src.includes("start=0")',
      ),
    );
    await evaluate(
      'document.querySelector("dialog .cine-close").click();document.querySelector("[data-view=cine]").hidden=true;document.querySelector("[data-view=premium]").hidden=false',
    );
    await wait('document.querySelectorAll(".plan-card").length===6');
    await evaluate(
      'document.querySelector(".plan-card.featured button").click()',
    );
    await wait(
      '[...document.querySelectorAll("button")].some(b=>b.textContent==="Confirmar e gerar Pix")',
    );
    await evaluate(
      '[...document.querySelectorAll("button")].find(b=>b.textContent==="Confirmar e gerar Pix").click()',
    );
    await wait('document.querySelector("textarea[aria-label]")');
    assert.equal(
      await evaluate('document.querySelector("textarea[aria-label]").value'),
      "PIX-FICTICIO-SEM-VALOR",
    );
    await client.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    assert.ok(
      await evaluate("document.documentElement.scrollWidth<=innerWidth+1"),
      "apoio sem rolagem horizontal no celular",
    );
    shot = await client.send("Page.captureScreenshot", { format: "png" });
    await fs.writeFile(
      path.join(screenshots, "celular-apoio.png"),
      Buffer.from(shot.data, "base64"),
    );
    await evaluate("switchAccount(null)");
    await wait('!document.querySelector("textarea[aria-label]")');
    await evaluate('cinema.openId("manual_fixture")');
    await wait('location.hash==="#watch"');
    assert.equal(
      await evaluate('document.querySelector("dialog.cine-title")'),
      null,
      "anônimo não abre o player",
    );
    errors.push(...(await evaluate("browserErrors")));
    assert.deepEqual(errors, []);
    assert.equal(requests.filter((r) => r.action === "checkout").length, 1);
    assert.ok(requests.some((r) => r.action === "playback_start"));
    console.log(
      JSON.stringify({
        ok: true,
        checks: [
          "cinema existente",
          "retomar por conta",
          "temporadas",
          "troca de conta",
          "cotação e Pix pela fila",
          "390px sem overflow",
          "logout limpa Pix",
          "cadastro obrigatório",
        ],
        screenshots,
      }),
    );
  } finally {
    if (client) {
      try {
        await client.send("Browser.close");
      } catch {}
      client.close();
    }
    browser.kill();
    server.close();
    if (
      path.resolve(profile).startsWith(path.resolve(os.tmpdir()) + path.sep) &&
      path.basename(profile).startsWith("gremory-streaming-browser-")
    )
      await fs
        .rm(profile, {
          recursive: true,
          force: true,
          maxRetries: 5,
          retryDelay: 200,
        })
        .catch(() => {});
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
