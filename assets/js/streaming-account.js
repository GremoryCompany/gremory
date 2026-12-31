import {
  getApps,
  getApp,
  initializeApp,
} from "https://www.gstatic.com/firebasejs/12.10.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/12.10.0/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";
if (location.pathname.startsWith("/assistir") && !getApps().length)
  initializeApp(firebaseConfig);
const node = (tag, text) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
};
const activeUser = () =>
  getApps().length ? getAuth(getApp()).currentUser : null;
export async function streamingRequest(action, data = {}) {
  const user = activeUser();
  if (!user) throw Error("Entre ou cadastre-se gratuitamente para assistir.");
  const response = await fetch("/api/streaming", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...data, action, idToken: await user.getIdToken() }),
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Serviço indisponível.");
  if (activeUser()?.uid !== user.uid)
    throw Error("A conta mudou durante o pedido.");
  if (result.result) {
    if (result.result.ok === false)
      throw Error(result.result.error || "A Charlotte não confirmou o pedido.");
    return result.result;
  }
  if (result.pending && action !== "job_result") {
    for (let attempt = 0; attempt < 15; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      if (activeUser()?.uid !== user.uid)
        throw Error("A conta mudou durante o pedido.");
      const answer = await streamingRequest("job_result", {
        jobId: result.jobId,
      });
      if (!answer.pending) return answer;
    }
    throw Error(
      "A Charlotte ainda está processando. Consulte o histórico antes de repetir o pedido.",
    );
  }
  return result;
}
export async function requireStreamingLogin() {
  if (getApps().length) await getAuth(getApp()).authStateReady?.();
  if (getApps().length && getAuth(getApp()).currentUser) return true;
  location.href = "/#watch";
  return false;
}
function mount() {
  const section = document.querySelector('[data-view="premium"]');
  if (!section) return;
  const shop = section.querySelector(".plans-grid");
  if (!shop) return;
  if (section.dataset.streamingMounted) return;
  section.dataset.streamingMounted = '1';
  const status = node("p");
  status.setAttribute("role", "status");
  shop.after(status);
  const payment = node("div");
  payment.className = "panel";
  payment.hidden = true;
  status.after(payment);
  const title = section.querySelector("#premiumShopTitle");
  if (title) title.textContent = "Apoie a Gremory";
  const descriptions = {
    apoiador: ["Apoiador", 200, 7],
    bronze: ["Bronze", 400, 15],
    prata: ["Prata", 800, 30],
    ouro: ["Ouro", 1500, 60],
    diamante: ["Diamante", 2500, 90],
  };
  let config;
  const show = async () => {
    try {
      config = await streamingRequest("status");
      const p = config.premium;
      status.textContent = p.active
        ? "Premium até " +
          new Date(p.expiresAt).toLocaleDateString("pt-BR") +
          " · " +
          p.daysRemaining +
          " dias restantes"
        : config.legacyPremium
          ? "Premium Charlotte ativo"
          : "Acesso gratuito";
      trial.hidden = config.trialClaimed || p.active;
      render(config.plans);
      renderOrders(config.orders);
      if (config.isAdmin)
        (await import("./streaming-admin.js")).mountStreamingAdmin();
    } catch (error) {
      status.textContent = error.message;
    }
  };
  const history = node("details");
  history.className = "panel";
  history.append(node("summary", "Histórico de pagamentos"));
  status.after(history);
  const renderOrders = (orders) => {
    while (history.children.length > 1) history.lastChild.remove();
    for (const order of orders || []) {
      const row = node(
        "p",
        order.name +
          " · " +
          (order.cents / 100).toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
          }) +
          " · " +
          order.status,
      );
      const check = node("button", "Atualizar");
      check.type = "button";
      check.className = "btn";
      check.onclick = async () => {
        try {
          await streamingRequest("payment_status", { orderId: order.id });
          await show();
        } catch (error) {
          status.textContent = error.message;
        }
      };
      row.append(check);
      history.append(row);
    }
  };
  const render = (plans) => {
    shop.replaceChildren();
    const free = node("article");
    free.className = "plan-card";
    free.append(
      node("small", "Gratuito"),
      node("strong", "R$ 0,00"),
      node("span", "Acesso gratuito com cadastro"),
    );
    shop.append(free);
    for (const [id, fallback] of Object.entries(descriptions)) {
      const plan = plans?.[id] || {
        name: fallback[0],
        cents: fallback[1],
        days: fallback[2],
      };
      const card = node("article");
      card.className = "plan-card" + (id === "prata" ? " featured" : "");
      const button = node("button", "Apoiar com Pix");
      button.className = "btn" + (id === "prata" ? " primary" : "");
      button.type = "button";
      button.disabled = config?.paymentsEnabled !== true;
      if (button.disabled) button.textContent = "Pix temporariamente indisponível";
      button.onclick = () => checkout(id);
      card.append(
        node("small", plan.name + (id === "prata" ? " · PRINCIPAL" : "")),
        node(
          "strong",
          (plan.cents / 100).toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
          }),
        ),
        node("span", plan.days + " dias de Premium"),
        button,
      );
      shop.append(card);
    }
  };
  const checkout = async (plan, cents) => {
    if (config?.paymentsEnabled !== true) {
      status.textContent = 'O Pix novo está temporariamente desativado.';
      return;
    }
    try {
      const quote = await streamingRequest("quote", { plan, cents });
      payment.hidden = false;
      payment.replaceChildren(
        node(
          "p",
          quote.quote.name +
            ": R$ " +
            (quote.quote.cents / 100).toFixed(2) +
            " · " +
            quote.quote.days +
            " dias de Premium",
        ),
      );
      const confirm = node("button", "Confirmar e gerar Pix");
      confirm.className = "btn primary";
      confirm.type = "button";
      payment.append(confirm);
      const requestId = crypto.randomUUID();
      confirm.onclick = async () => {
        confirm.disabled = true;
        try {
          const result = await streamingRequest("checkout", {
            plan,
            cents,
            requestId,
          });
          const copy = node("textarea");
          copy.readOnly = true;
          copy.value = result.pix.copy;
          copy.setAttribute("aria-label", "Pix copia e cola");
          payment.append(copy);
          const copyButton = node("button", "Copiar Pix");
          copyButton.type = "button";
          copyButton.className = "btn";
          copyButton.onclick = async () => {
            try {
              await navigator.clipboard.writeText(copy.value);
              copyButton.textContent = "Pix copiado";
            } catch {
              copy.focus();
              copy.select();
              status.textContent = "Selecione e copie o código Pix acima.";
            }
          };
          payment.append(copyButton);
          confirm.textContent = "Pix gerado";
          if (
            /^[A-Za-z0-9+/=]+$/.test(result.pix.qr) &&
            result.pix.qr.length < 200000
          ) {
            const img = node("img");
            img.src = "data:image/png;base64," + result.pix.qr;
            img.alt = "QR Code Pix";
            img.width = 240;
            payment.append(img);
          }
          const check = node("button", "Verificar pagamento");
          check.className = "btn";
          check.onclick = async () => {
            try {
              const r = await streamingRequest("payment_status", {
                orderId: result.order.id,
              });
              status.textContent = "Pagamento: " + r.order.status;
              await show();
            } catch (e) {
              status.textContent = e.message;
            }
          };
          payment.append(check);
        } catch (e) {
          status.textContent = e.message;
          confirm.disabled = false;
        }
      };
    } catch (e) {
      status.textContent = e.message;
    }
  };
  render();
  const donate = node("form");
  donate.className = "panel";
  const label = node("label", "Doação personalizada (R$)");
  const amount = node("input");
  amount.type = "number";
  amount.min = "2";
  amount.max = "1000";
  amount.step = "0.01";
  amount.required = true;
  label.append(amount);
  const donateButton = node("button", "Ver recompensa");
  donateButton.className = "btn";
  donate.append(
    node("h3", "Doação"),
    node(
      "p",
      "A recompensa será apresentada antes de gerar o pagamento. Sem regra de recompensa, a doação não concede dias.",
    ),
    label,
    donateButton,
  );
  donate.onsubmit = (e) => {
    e.preventDefault();
    checkout("doacao", Math.round(Number(amount.value) * 100));
  };
  shop.after(donate);
  const trial = node("button", "Ativar meus 3 dias de teste");
  trial.className = "btn";
  trial.onclick = async () => {
    try {
      await streamingRequest("trial");
      await show();
    } catch (e) {
      status.textContent = e.message;
    }
  };
  status.after(trial);
  let attempts = 0;
  const hook = () => {
    if (getApps().length)
      onAuthStateChanged(getAuth(getApp()), () => {
        document.querySelector("#streamingAdminPanel")?.remove();
        payment.replaceChildren();
        payment.hidden = true;
        history.replaceChildren(node("summary", "Histórico de pagamentos"));
        show();
      });
    else if (++attempts < 30) setTimeout(hook, 500);
  };
  hook();
}
function bindHistory() {
  let attempts = 0;
  const hook = () => {
    if (!getApps().length) {
      if (++attempts < 30) setTimeout(hook, 500);
      return;
    }
    onAuthStateChanged(getAuth(getApp()), async (user) => {
      globalThis.gremoryStreamingUid = user?.uid || "anon";
      dispatchEvent(new CustomEvent("gremory:streaming-auth"));
      if (!user) return;
      try {
        const data = await streamingRequest("history");
        if (activeUser()?.uid !== user.uid) return;
        const key = "gremory:cine:pos:" + user.uid,
          local = JSON.parse(localStorage.getItem(key) || "{}");
        for (const [id, item] of Object.entries(data.items || {}))
          if (!local[id] || local[id].at < item.updatedAt)
            local[id] = {
              ep: item.episode,
              t: item.position,
              at: item.updatedAt,
            };
        localStorage.setItem(key, JSON.stringify(local));
        dispatchEvent(new CustomEvent("gremory:streaming-history"));
      } catch {}
    });
  };
  addEventListener("gremory:streaming-progress", (event) => {
    if (!activeUser()) return;
    streamingRequest("progress", event.detail).catch(() => {});
  });
  addEventListener("gremory:streaming-start", (event) => {
    if (!activeUser()) return;
    streamingRequest("playback_start", event.detail).catch(() => {});
  });
  hook();
}
bindHistory();
if (document.readyState === "loading")
  document.addEventListener("DOMContentLoaded", mount, { once: true });
else mount();
