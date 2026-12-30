const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
export async function showDiscovery(container) {
  const filters = el("div"),
    query = el("input"),
    kind = el("select"),
    grid = el("div"),
    status = el("p"),
    more = el("button", "Mostrar mais");
  filters.className = "cine-chips";
  grid.className = "cine-grid";
  more.className = "btn";
  more.type = "button";
  query.type = "search";
  query.placeholder = "Buscar nos títulos carregados";
  query.setAttribute("aria-label", "Filtrar catálogo");
  for (const [value, label] of [
    ["", "Todas as categorias"],
    ["filme", "Filmes"],
    ["serie", "Séries"],
    ["anime", "Animes"],
    ["dorama", "Doramas"],
    ["infantil", "Desenhos"],
  ])
    kind.add(new Option(label, value));
  kind.setAttribute("aria-label", "Categoria");
  filters.append(query, kind);
  container.replaceChildren(filters, status, grid, more);
  const items = [],
    ids = new Set();
  let next = "",
    busy = false;
  function draw() {
    grid.replaceChildren();
    const needle = query.value.toLocaleLowerCase("pt-BR");
    for (const item of items.filter(
      (row) =>
        (!kind.value || row.k === kind.value) &&
        row.t.toLocaleLowerCase("pt-BR").includes(needle),
    )) {
      const card = el("button");
      card.type = "button";
      card.className = "cine-card";
      if (item.poster?.startsWith("https://")) {
        const image = el("img");
        image.src = item.poster;
        image.alt = "";
        image.loading = "lazy";
        card.append(image);
      }
      card.append(
        el("strong", item.t),
        el("small", item.src + " · Somente catálogo"),
      );
      card.onclick = () => openDetails(item);
      grid.append(card);
    }
  }
  async function load() {
    if (busy) return;
    busy = true;
    more.disabled = true;
    status.textContent = "Buscando títulos…";
    try {
      const response = await fetch(
        "/api/streaming-catalog" +
          (next ? "?after=" + encodeURIComponent(next) : ""),
        { signal: AbortSignal.timeout(10000) },
      );
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      for (const item of data.items || [])
        if (!ids.has(item.id)) {
          ids.add(item.id);
          items.push(item);
        }
      next = data.next;
      more.hidden = !next;
      status.textContent =
        "Metadados: " +
        items.length +
        " títulos carregados. A reprodução depende de uma fonte autorizada.";
      draw();
    } catch (error) {
      status.textContent = error.message || "Catálogo indisponível.";
    } finally {
      busy = false;
      more.disabled = false;
    }
  }
  async function openDetails(item) {
    const dialog = el("dialog");
    dialog.className = "cine-title";
    const copy = el("div");
    copy.className = "cine-side";
    const attribution = el("a", item.src || "Fonte dos metadados");
    if (
      /^https:\/\/(www\.tvmaze\.com|myanimelist\.net|www\.themoviedb\.org)\//.test(
        item.link || "",
      )
    ) {
      attribution.href = item.link;
      attribution.target = "_blank";
      attribution.rel = "noopener noreferrer";
    }
    const close = el("button", "×");
    close.type = "button";
    close.className = "cine-close";
    close.setAttribute("aria-label", "Fechar");
    close.onclick = () => {
      dialog.close();
      dialog.remove();
    };
    copy.append(
      el("h2", item.t),
      el("p", item.description || "Sinopse indisponível."),
      el("p", (item.g || []).join(" · ")),
      el("small", item.src),
    );
    const episodes = el("div");
    episodes.className = "cine-eps";
    copy.append(episodes);
    dialog.append(close, copy);
    copy.append(attribution);
    document.body.append(dialog);
    dialog.showModal();
    dialog.addEventListener("cancel", () => dialog.remove(), { once: true });
    try {
      const response = await fetch(
        "/api/streaming-catalog?id=" + encodeURIComponent(item.id),
        { signal: AbortSignal.timeout(10000) },
      );
      if (!response.ok) return;
      const data = await response.json();
      for (const row of data.episodes || [])
        episodes.append(
          el(
            "p",
            "Temporada " +
              row.season +
              " · Episódio " +
              row.number +
              " · " +
              row.title,
          ),
        );
    } catch {}
  }
  query.oninput = draw;
  kind.onchange = draw;
  more.onclick = load;
  await load();
}
