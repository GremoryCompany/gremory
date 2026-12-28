import { streamingRequest } from "./streaming-account.js";
const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
function field(form, label, type = "text", value = "") {
  const wrapper = el("label", label),
    input = el(type === "textarea" ? "textarea" : "input");
  if (type !== "textarea") input.type = type;
  input.value = value;
  wrapper.append(input);
  form.append(wrapper);
  return input;
}
export function mountStreamingAdmin() {
  const page = document.querySelector('[data-view="admin"]');
  if (!page || page.querySelector("#streamingAdminPanel")) return;
  const panel = el("article");
  panel.className = "panel admin-panel";
  panel.id = "streamingAdminPanel";
  const status = el("p");
  status.setAttribute("role", "status");
  panel.append(el("h3", "Streaming e apoio"), status);
  page.append(panel);
  const run = async (task) => {
    try {
      status.textContent = "Processando…";
      const data = await task();
      status.textContent = "Operação concluída.";
      return data;
    } catch (error) {
      status.textContent = error.message;
      return null;
    }
  };
  const report = el("pre");
  report.style.whiteSpace = "pre-wrap";
  const refresh = el("button", "Consultar importação e erros");
  refresh.type = "button";
  refresh.className = "btn";
  refresh.onclick = () =>
    run(async () => {
      const data = await streamingRequest("admin_catalog_status");
      report.textContent = JSON.stringify(data, null, 2);
    });
  const sync = el("button", "Sincronizar agora");
  sync.type = "button";
  sync.className = "btn";
  sync.onclick = () => run(() => streamingRequest("admin_sync"));
  panel.append(refresh, sync, report);
  const settings = el("form");
  settings.className = "stack-form";
  settings.append(el("h4", "Planos e fontes"));
  const plans = field(settings, "Planos (nome, centavos e dias)", "textarea");
  const donation = field(
    settings,
    "Centavos por dia na doação (0 = sem recompensa)",
    "number",
    "0",
  );
  const maximum = field(settings, "Máximo de dias por doação", "number", "90");
  const enabled = field(
    settings,
    "Permitir gerar pagamentos com a Charlotte",
    "checkbox",
  );
  const sources = {};
  for (const id of ["tvmaze", "jikan", "tmdb"])
    sources[id] = field(settings, "Metadados " + id, "checkbox");
  const license = field(
    settings,
    "Licença e atribuição TMDB confirmadas",
    "checkbox",
  );
  const save = el("button", "Salvar configurações");
  save.className = "btn";
  settings.append(save);
  settings.onsubmit = (event) => {
    event.preventDefault();
    run(() =>
      streamingRequest("admin_config", {
        plans: JSON.parse(plans.value),
        donation: {
          centsPerDay: Number(donation.value),
          maxDays: Number(maximum.value),
        },
        paymentsEnabled: enabled.checked,
        sources: Object.fromEntries(
          Object.entries(sources).map(([id, input]) => [id, input.checked]),
        ),
        tmdbLicenseConfirmed: license.checked,
      }),
    );
  };
  panel.append(settings);
  run(async () => {
    const data = await streamingRequest("admin_catalog_status"),
      account = await streamingRequest("status");
    plans.value = JSON.stringify(account.plans, null, 2);
    donation.value = account.donation.centsPerDay;
    maximum.value = account.donation.maxDays;
    enabled.checked = account.paymentsEnabled;
    for (const [id, input] of Object.entries(sources))
      input.checked =
        id === "tmdb"
          ? data.config.sources?.tmdb === true
          : data.config.sources?.[id] !== false;
    license.checked = data.config.tmdbLicenseConfirmed === true;
  });
  const users = el("form");
  users.className = "stack-form";
  users.append(el("h4", "Premium e transações"));
  const uid = field(users, "UID da conta"),
    days = field(users, "Dias a conceder", "number", "30"),
    remove = field(users, "Remover Premium deste usuário", "checkbox");
  const grant = el("button", "Aplicar pela Charlotte");
  grant.className = "btn";
  users.append(grant);
  users.onsubmit = (event) => {
    event.preventDefault();
    run(() =>
      streamingRequest("admin_premium", {
        uid: uid.value.trim(),
        days: Number(days.value),
        remove: remove.checked,
      }),
    );
  };
  const payments = el("button", "Consultar pagamentos");
  payments.type = "button";
  payments.className = "btn";
  payments.onclick = () =>
    run(async () => {
      const data = await streamingRequest("admin_payments", {
        uid: uid.value.trim(),
      });
      report.textContent = JSON.stringify(data.orders, null, 2);
    });
  users.append(payments);
  panel.append(users);
  const manual = el("form");
  manual.className = "stack-form";
  manual.append(el("h4", "Cadastro manual autorizado"));
  const id = field(manual, "ID para editar (vazio cria um título)"),
    payload = field(manual, "Título e episódios", "textarea");
  payload.value = JSON.stringify(
    {
      t: "",
      k: "serie",
      description: "",
      ano: "",
      src: "Canal oficial",
      rightsProof: "https://",
      episodes: [
        {
          videoId: "",
          season: 1,
          number: 1,
          duration: 1200,
          language: "pt-BR",
          subtitle: "Não informado",
        },
      ],
    },
    null,
    2,
  );
  const erase = field(
    manual,
    "Excluir somente este cadastro manual",
    "checkbox",
  );
  const saveTitle = el("button", "Salvar título");
  saveTitle.className = "btn";
  manual.append(saveTitle);
  manual.onsubmit = (event) => {
    event.preventDefault();
    run(async () => {
      const data = await streamingRequest("admin_catalog", {
        titleId: id.value.trim() || undefined,
        title: JSON.parse(payload.value),
        remove: erase.checked,
      });
      id.value = data.id;
    });
  };
  panel.append(manual);
}
