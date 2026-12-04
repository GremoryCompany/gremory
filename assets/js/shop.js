// Loja Gremory: seguidores, curtidas e views (Instagram/TikTok).
// O site só LÊ catálogo, carteira e pedidos. Preço, cobrança, saldo e estornos são do servidor (Charlotte).
import { ref, onValue, query, orderByChild, limitToLast } from 'https://www.gstatic.com/firebasejs/12.10.0/firebase-database.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = c => 'R$ ' + (Number(c || 0) / 100).toFixed(2).replace('.', ',');
const CART_KEY = 'gremoryShopCart';
const PLAT = { instagram: 'Instagram', tiktok: 'TikTok' };
const KINDS = [['all', 'Tudo'], ['combo', 'Combos −%'], ['seguidores', 'Seguidores'], ['curtidas', 'Curtidas'], ['views', 'Views'], ['outros', 'Outros']];
const LINK_HINT = {
  profile: { instagram: '@seuperfil ou instagram.com/seuperfil', tiktok: '@seuperfil ou tiktok.com/@seuperfil' },
  post: { instagram: 'instagram.com/p/... ou /reel/...', tiktok: 'tiktok.com/@perfil/video/...' },
  live: { instagram: 'Link do perfil', tiktok: 'Link da live ou @perfil (live aberta)' }
};
const STATUS = { placing: ['Enviando', 'wait'], pending: ['Na fila', 'wait'], in_progress: ['Entregando', 'run'], completed: ['Entregue', 'ok'], partial: ['Parcial · estornado', 'warn'], canceled: ['Cancelado · estornado', 'warn'], failed: ['Falhou · estornado', 'warn'], review: ['Em análise', 'wait'] };
const OPS = { topup: 'Recarga', payment: 'Pagamento recebido', purchase: 'Compra', refund: 'Estorno' };

export function initShop({ db, getUser, isAdmin, toast, bridgeRequest }) {
  const view = $('[data-view="shop"]');
  if (!view) return { open() {} };
  const st = { catalog: null, platform: 'instagram', kind: 'all', cart: load(), wallet: { balance: 0, ops: {} }, orders: {}, carts: {}, uid: null, unsubs: [] };

  function load() { try { const v = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); return Array.isArray(v) ? v.slice(0, 10) : []; } catch { return []; } }
  function save() { try { localStorage.setItem(CART_KEY, JSON.stringify(st.cart)); } catch {} }

  view.innerHTML = `
    <div class="section-head"><div><span class="tag">LOJA</span><h2>Impulsione suas redes</h2></div>
      <div class="shop-wallet"><span>Carteira</span><strong id="shopWalletBal">R$ 0,00</strong><button class="btn mini-btn" type="button" data-shop="topup">Recarregar</button></div></div>
    <div class="shop-perks"><span>⚡ Entrega automática</span><span>↩️ Entregou menos? A diferença volta para a carteira</span><span>🏷️ 10% off no site + combos</span></div>
    <div class="shop-closed panel" hidden><strong>Loja em preparação</strong><p class="muted">Os pacotes aparecem aqui assim que a loja abrir.</p></div>
    <div class="shop-pending" hidden></div>
    <div class="shop-layout">
      <div class="shop-main">
        <div class="shop-tabs" role="tablist">${Object.entries(PLAT).map(([k, v]) => `<button type="button" role="tab" data-plat="${k}" class="${k}">${k === 'instagram' ? '📸' : '🎵'} ${v}</button>`).join('')}</div>
        <div class="shop-kinds">${KINDS.map(([k, v]) => `<button type="button" data-kind="${k}">${v}</button>`).join('')}</div>
        <div class="shop-grid" id="shopGrid"></div>
        <details class="shop-rules panel"><summary>Antes de comprar (importante)</summary><ul>
          <li>O perfil precisa estar <b>público</b> e o @ não pode mudar até a entrega terminar.</li>
          <li>Seguidores e curtidas não garantem comentários nem vendas. Alguns serviços podem ter pequena queda com o tempo (indicado no pacote).</li>
          <li>Se o painel entregar menos ou cancelar, o valor proporcional volta <b>automaticamente</b> para a sua carteira da loja.</li>
          <li>A carteira é em reais e serve só para a loja (não vira Rúpias). Recargas não são sacáveis.</li>
          <li>Instagram e TikTok têm regras próprias; use com moderação.</li></ul></details>
      </div>
      <aside class="shop-side">
        <section class="panel shop-cart"><div class="panel-head"><h3>Carrinho</h3><span class="pill" id="shopCartCount">0</span></div>
          <div id="shopCartList" class="shop-cart-list"></div>
          <div class="shop-cart-total"><span>Total</span><strong id="shopCartTotal">R$ 0,00</strong></div>
          <p class="muted shop-cart-hint" id="shopCartHint"></p>
          <button class="btn primary" type="button" data-shop="checkout" id="shopCheckoutBtn" disabled>Finalizar compra</button>
          <p class="form-status" id="shopStatus" role="status"></p></section>
        <section class="panel shop-orders"><div class="panel-head"><h3>Meus pedidos</h3><button class="btn mini-btn" type="button" data-shop="refresh">Atualizar</button></div><div id="shopOrders" class="shop-orders-list"></div></section>
        <section class="panel shop-ext"><div class="panel-head"><h3>Extrato</h3></div><div id="shopOps" class="shop-ops"></div></section>
      </aside>
    </div>
    <dialog class="shop-dialog" id="shopDialog"><form method="dialog" id="shopDialogForm"></form></dialog>`;

  const grid = $('#shopGrid', view), dlg = $('#shopDialog', view), form = $('#shopDialogForm', view);

  // ---------- Catálogo ----------
  function items() {
    const c = st.catalog || {};
    const pk = Object.entries(c.packages || {}).map(([id, p]) => ({ id, ...p, type: 'pkg' }));
    const co = Object.entries(c.combos || {}).map(([id, p]) => ({ id, ...p, type: 'combo', kind: 'combo' }));
    return [...co, ...pk].filter(x => x.platform === st.platform).filter(x => {
      if (st.kind === 'all') return true;
      if (st.kind === 'outros') return !['combo', 'seguidores', 'curtidas', 'views'].includes(x.kind);
      return x.kind === st.kind;
    }).sort((a, b) => (a.type === b.type ? a.order - b.order : a.type === 'combo' ? -1 : 1));
  }
  function renderGrid() {
    view.querySelectorAll('[data-plat]').forEach(b => b.classList.toggle('active', b.dataset.plat === st.platform));
    view.querySelectorAll('[data-kind]').forEach(b => b.classList.toggle('active', b.dataset.kind === st.kind));
    const open = !!st.catalog?.open;
    $('.shop-closed', view).hidden = open || !st.catalog;
    const list = items();
    if (!st.catalog) { grid.innerHTML = '<p class="muted">Carregando pacotes…</p>'; return; }
    grid.innerHTML = list.map(x => {
      const price = x.type === 'combo' ? x.price : x.sitePrice;
      const old = x.type === 'combo' ? x.full : x.price;
      const off = old > price ? Math.round((1 - price / old) * 100) : 0;
      const ok = open && x.available;
      return `<article class="shop-card ${x.type === 'combo' ? 'combo' : ''} ${ok ? '' : 'off'}">
        <span class="tag">${x.type === 'combo' ? 'COMBO SÓ NO SITE' : esc(String(x.kind).toUpperCase())}</span>
        <strong>${esc(x.name)}</strong><small>${esc(x.note || '')}</small>
        <div class="shop-price">${off ? `<s>${brl(old)}</s>` : ''}<b>${brl(price)}</b>${off ? `<em>−${off}%</em>` : ''}</div>
        <button class="btn ${x.type === 'combo' ? 'primary' : ''}" type="button" data-add="${esc(x.id)}" ${ok ? '' : 'disabled'}>${ok ? 'Adicionar' : 'Indisponível'}</button></article>`;
    }).join('') || (open ? '<p class="muted">Nada nessa categoria.</p>' : '');
  }

  // ---------- Carrinho ----------
  function lineInfo(l) {
    const c = st.catalog || {};
    if (c.combos?.[l.id]) return { name: c.combos[l.id].name, price: c.combos[l.id].price, platform: c.combos[l.id].platform };
    const p = c.packages?.[l.id]; return p ? { name: p.name, price: p.sitePrice, platform: p.platform } : null;
  }
  function renderCart() {
    st.cart = st.cart.filter(l => lineInfo(l));
    const rows = st.cart.map((l, i) => { const x = lineInfo(l); return `<div class="shop-line"><div><b>${esc(x.name)}</b><small>${esc(PLAT[x.platform])} · ${esc(l.link)}${l.postLink ? ' · ' + esc(l.postLink) : ''}</small></div><span>${brl(x.price)}</span><button type="button" class="shop-x" data-del="${i}" aria-label="Remover">×</button></div>`; });
    $('#shopCartList', view).innerHTML = rows.join('') || '<p class="muted">Seu carrinho está vazio.</p>';
    const total = st.cart.reduce((s, l) => s + (lineInfo(l)?.price || 0), 0), bal = Number(st.wallet.balance || 0);
    $('#shopCartCount', view).textContent = String(st.cart.length);
    $('#shopCartTotal', view).textContent = brl(total);
    $('#shopCartHint', view).textContent = !total ? '' : bal >= total ? `Pago com a carteira (${brl(bal)}). Sem sair do site.` : bal > 0 ? `Você usa ${brl(bal)} da carteira e paga ${brl(Math.max(100, total - bal))} no Mercado Pago (Pix ou cartão).` : 'Pagamento seguro no Mercado Pago (Pix ou cartão).';
    $('#shopCheckoutBtn', view).disabled = !st.cart.length || !st.catalog?.open;
    $('#shopCheckoutBtn', view).textContent = total && bal >= total ? `Pagar ${brl(total)} com a carteira` : 'Finalizar compra';
    save();
  }

  function askLink(id) {
    const c = st.catalog || {}, combo = c.combos?.[id], p = c.packages?.[id];
    const platform = (combo || p).platform;
    const needsPost = combo ? combo.items.some(x => c.packages?.[x]?.link === 'post') : p.link === 'post';
    const needsProfile = combo ? combo.items.some(x => c.packages?.[x]?.link !== 'post') : p.link !== 'post';
    const kind = p ? p.link : 'profile';
    form.innerHTML = `<h3>${esc((combo || p).name)}</h3><p class="muted">${esc(PLAT[platform])} · perfil público</p>
      ${needsProfile ? `<label>${kind === 'live' ? 'Link da live ou @' : 'Perfil'}<input name="link" required placeholder="${esc(LINK_HINT[kind === 'post' ? 'profile' : kind][platform])}" autocomplete="off"></label>` : ''}
      ${needsPost ? `<label>${combo ? 'Publicação/vídeo para curtidas e views' : (platform === 'tiktok' ? 'Link do vídeo' : 'Link da publicação')}<input name="post" required placeholder="${esc(LINK_HINT.post[platform])}" autocomplete="off"></label>` : ''}
      <p class="form-status" data-err></p>
      <div class="shop-dialog-actions"><button class="btn" value="cancel" type="button" data-close>Cancelar</button><button class="btn primary" value="ok">Adicionar ao carrinho</button></div>`;
    form.onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(form), link = String(fd.get('link') || '').trim(), post = String(fd.get('post') || '').trim();
      const err = check(platform, needsProfile ? link : '', needsPost ? post : '');
      if (err) { form.querySelector('[data-err]').textContent = err; return; }
      if (st.cart.length >= 10) { form.querySelector('[data-err]').textContent = 'Máximo de 10 itens por compra.'; return; }
      st.cart.push(combo ? { id, link: link || post, postLink: post || undefined } : { id, link: needsPost ? post : link });
      dlg.close(); renderCart(); toast('Adicionado ao carrinho.');
    };
    form.querySelector('[data-close]').onclick = () => dlg.close();
    dlg.showModal(); form.querySelector('input')?.focus();
  }
  function check(platform, profile, post) {
    const host = platform === 'instagram' ? /instagram\.com/i : /tiktok\.com/i;
    if (profile && !/^@[A-Za-z0-9._]{2,30}$/.test(profile) && !host.test(profile)) return `Use o @ ou um link do ${PLAT[platform]}.`;
    if (post && !host.test(post)) return `Cole o link do ${PLAT[platform]}.`;
    if (post && platform === 'instagram' && !/\/(p|reel|reels|tv)\//i.test(post)) return 'Cole o link da publicação ou do Reels.';
    return '';
  }

  // ---------- Pagamento ----------
  async function checkout() {
    const out = $('#shopStatus', view), btn = $('#shopCheckoutBtn', view);
    if (!getUser()) { toast('Entre na sua conta.'); return; }
    if (!st.cart.length) return;
    btn.disabled = true; out.textContent = 'Conferindo pacotes e estoque…';
    try {
      const items = st.cart.map(l => ({ id: l.id, link: l.link, ...(l.postLink ? { postLink: l.postLink } : {}) }));
      const r = await bridgeRequest('shop_checkout', { items }, 45000, false);
      st.cart = []; renderCart();
      if (r.paidWithWallet) { out.textContent = `Pago com a carteira! ${r.placed || 0} pedido(s) enviado(s).`; toast('Pedido enviado!'); }
      else if (r.checkoutUrl) { out.textContent = 'Abrindo o Mercado Pago… Assim que o pagamento cair, os pedidos são enviados sozinhos.'; window.open(r.checkoutUrl, '_blank', 'noopener,noreferrer'); }
    } catch (e) { out.textContent = e.pending ? 'O servidor ainda não respondeu. Confira "Meus pedidos" antes de tentar de novo.' : e.message; toast(e.message); }
    finally { renderCart(); }
  }
  function topup() {
    form.innerHTML = `<h3>Recarregar carteira</h3><p class="muted">Use o saldo nas próximas compras. O que sobrar fica guardado.</p>
      <div class="shop-topups">${[500, 1000, 2000, 5000].map(v => `<button type="button" class="btn" data-v="${v}">${brl(v)}</button>`).join('')}</div>
      <label>Outro valor (R$ ${(st.catalog?.minTopup || 500) / 100} a ${(st.catalog?.maxTopup || 50000) / 100})<input name="v" type="number" min="5" max="500" step="1" inputmode="numeric"></label>
      <p class="form-status" data-err></p>
      <div class="shop-dialog-actions"><button class="btn" type="button" data-close>Cancelar</button><button class="btn primary">Pagar no Mercado Pago</button></div>`;
    const go = async cents => {
      const err = form.querySelector('[data-err]');
      if (!(cents >= 500 && cents <= 50000)) { err.textContent = 'Escolha entre R$ 5 e R$ 500.'; return; }
      err.textContent = 'Criando pagamento…';
      try { const r = await bridgeRequest('shop_checkout', { topup: cents }, 45000, false); dlg.close(); if (r.checkoutUrl) window.open(r.checkoutUrl, '_blank', 'noopener,noreferrer'); toast('Pague no Mercado Pago; o saldo entra sozinho.'); }
      catch (e) { err.textContent = e.message; }
    };
    form.querySelectorAll('[data-v]').forEach(b => b.onclick = () => go(Number(b.dataset.v)));
    form.onsubmit = e => { e.preventDefault(); go(Math.round(Number(new FormData(form).get('v') || 0) * 100)); };
    form.querySelector('[data-close]').onclick = () => dlg.close();
    dlg.showModal();
  }
  async function refresh() {
    try { const r = await bridgeRequest('shop_refresh', {}, 30000, false); toast(r.confirmed ? 'Pagamento confirmado!' : 'Nenhum pagamento novo ainda.'); }
    catch (e) { toast(e.message); }
  }

  // ---------- Pedidos, extrato e pendências ----------
  function renderOrders() {
    const list = Object.entries(st.orders || {}).map(([id, o]) => ({ id, ...o })).sort((a, b) => b.createdAt - a.createdAt);
    $('#shopOrders', view).innerHTML = list.map(o => {
      const [label, cls] = STATUS[o.status] || [o.status, 'wait'];
      const done = o.status === 'completed' ? o.qty : Math.max(0, Number(o.qty || 0) - Number(o.remains ?? o.qty));
      const pct = o.status === 'completed' ? 100 : o.remains != null && o.status === 'in_progress' ? Math.round(done / o.qty * 100) : 0;
      return `<div class="shop-order"><div><b>${esc(o.name)}</b><small>${new Date(o.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · ${esc(o.link)}</small>
        ${pct ? `<i class="shop-bar"><span style="width:${pct}%"></span></i>` : ''}</div><span class="shop-st ${cls}">${esc(label)}${o.refunded ? ` · ${brl(o.refunded)}` : ''}</span></div>`;
    }).join('') || '<p class="muted">Seus pedidos aparecem aqui.</p>';
  }
  function renderWallet() {
    $('#shopWalletBal', view).textContent = brl(st.wallet.balance);
    const ops = Object.values(st.wallet.ops || {}).sort((a, b) => b.at - a.at).slice(0, 12);
    $('#shopOps', view).innerHTML = ops.map(o => `<div class="shop-op"><span>${esc(OPS[o.kind] || o.kind)}<small>${new Date(o.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small></span><b class="${o.amount > 0 ? 'in' : 'out'}">${o.amount > 0 ? '+' : ''}${brl(o.amount)}</b></div>`).join('') || '<p class="muted">Sem movimentações.</p>';
    renderCart();
  }
  function renderPending() {
    const box = $('.shop-pending', view);
    const pend = Object.entries(st.carts || {}).map(([id, c]) => ({ id, ...c })).filter(c => c.status === 'awaiting_payment' && c.checkoutUrl && Number(c.expiresAt || 0) > Date.now()).sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
    box.hidden = !pend.length;
    box.innerHTML = pend.map(c => `<div class="panel shop-pend"><div><b>Pagamento pendente · ${brl(c.charge)}</b><small>${c.topup ? 'Recarga da carteira' : `${(c.lines || []).length} item(ns)`} · confirmação automática após pagar</small></div><a class="btn" href="${esc(c.checkoutUrl)}" target="_blank" rel="noopener noreferrer">Pagar agora</a><button class="btn mini-btn" type="button" data-shop="refresh">Já paguei</button></div>`).join('');
  }

  function watch(uid) {
    st.unsubs.forEach(u => { try { u(); } catch {} }); st.unsubs = [];
    st.wallet = { balance: 0, ops: {} }; st.orders = {}; st.carts = {}; st.uid = uid;
    renderWallet(); renderOrders(); renderPending();
    if (!uid) return;
    const fail = () => {};
    st.unsubs.push(onValue(ref(db, `shopWallets/${uid}`), s => { st.wallet = s.val() || { balance: 0, ops: {} }; renderWallet(); }, fail));
    st.unsubs.push(onValue(query(ref(db, `shopOrders/${uid}`), orderByChild('createdAt'), limitToLast(30)), s => { st.orders = s.val() || {}; renderOrders(); }, fail));
    st.unsubs.push(onValue(query(ref(db, `shopCarts/${uid}`), orderByChild('createdAt'), limitToLast(10)), s => { st.carts = s.val() || {}; renderPending(); }, fail));
  }

  onValue(ref(db, 'shopCatalog'), s => { st.catalog = s.val() || { open: false }; renderGrid(); renderCart(); }, () => { st.catalog = { open: false }; renderGrid(); });

  view.addEventListener('click', e => {
    const t = e.target.closest('button,[data-shop]'); if (!t) return;
    if (t.dataset.plat) { st.platform = t.dataset.plat; renderGrid(); }
    else if (t.dataset.kind) { st.kind = t.dataset.kind; renderGrid(); }
    else if (t.dataset.add) { if (!getUser()) return toast('Entre na sua conta para comprar.'); askLink(t.dataset.add); }
    else if (t.dataset.del != null) { st.cart.splice(Number(t.dataset.del), 1); renderCart(); }
    else if (t.dataset.shop === 'checkout') checkout();
    else if (t.dataset.shop === 'topup') { if (!getUser()) return toast('Entre na sua conta.'); topup(); }
    else if (t.dataset.shop === 'refresh') refresh();
  });
  renderGrid(); renderCart();

  // ---------- Admin: saldo do painel e lucro ----------
  const adminBox = document.getElementById('adminShopPanel');
  async function loadAdmin() {
    if (!adminBox || !isAdmin()) return;
    const out = adminBox.querySelector('[data-out]'); out.innerHTML = '<p class="muted">Consultando painel…</p>';
    try {
      const r = await bridgeRequest('admin_shop_overview', {}, 30000, false);
      const days = Object.entries(r.days || {}).sort(([a], [b]) => b.localeCompare(a));
      const sum = (n, f) => days.slice(0, n).reduce((s, [, d]) => s + f(d), 0);
      const profit = d => Number(d.revenue || 0) - Number(d.refunds || 0) - Number(d.cost || 0);
      const low = r.panelBalance != null && r.panelBalance < r.lowAlert;
      out.innerHTML = `<div class="shop-admin-grid">
        <div class="${low ? 'bad' : ''}"><span>Saldo do painel</span><strong>${r.panelBalance == null ? '—' : brl(r.panelBalance)}</strong><small>${r.balanceError ? esc(r.balanceError) : low ? 'Baixo! Recarregue o painel.' : 'ok'}</small></div>
        <div><span>Lucro hoje</span><strong>${brl(sum(1, profit))}</strong><small>vendas ${brl(sum(1, d => d.revenue || 0))}</small></div>
        <div><span>Lucro 7 dias</span><strong>${brl(sum(7, profit))}</strong><small>custo ${brl(sum(7, d => d.cost || 0))}</small></div>
        <div><span>Lucro 30 dias</span><strong>${brl(sum(30, profit))}</strong><small>${sum(30, d => d.orders || 0)} pedidos</small></div>
        <div><span>Saldo dos clientes</span><strong>${brl(r.liability)}</strong><small>${r.customers} carteira(s) — reserve esse valor</small></div>
        <div><span>Em andamento</span><strong>${r.openOrders}</strong><small>${r.openPayments} pagamento(s) aguardando</small></div></div>
        ${!r.configured?.smm || !r.configured?.mp ? `<p class="form-status error">Falta configurar no Railway: ${!r.configured.smm ? 'SMM_API_KEY ' : ''}${!r.configured.mp ? 'MP_ACCESS_TOKEN' : ''}</p>` : ''}`;
    } catch (e) { out.innerHTML = `<p class="form-status error">${esc(e.message)}</p>`; }
  }
  adminBox?.querySelector('[data-load]')?.addEventListener('click', loadAdmin);

  return {
    open() { if (getUser()?.uid !== st.uid) watch(getUser()?.uid || null); renderGrid(); renderCart(); },
    userChanged(user) { watch(user?.uid || null); },
    loadAdmin
  };
}
