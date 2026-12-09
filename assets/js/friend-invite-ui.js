// Lista de amigos com botão "Convidar" — usada pelos jogos online do site.
// friends(): [{uid,name,avatar?,seen?,playing?}] · onInvite(uid,name): Promise (cria a sala se preciso e manda o convite)
const ONLINE_MS = 4 * 60e3;
const GAME_NAMES = { nhac: 'Lumi & Nox', racing: 'Gremory Racing', 'street-chaves': 'Street Chaves', xadrez: 'Xadrez', damas: 'Damas', lig4: 'Lig 4', reversi: 'Reversi', 'jogo-da-velha': 'Jogo da velha', 'vinte-e-um': '21', forca: 'Forca', slots: 'Slots', sanatorio: 'Sanatório', 'entre-pesadelos': 'Entre Pesadelos' };
export function friendStatus(f, now = Date.now()) {
  const seen = Number(f?.seen || 0);
  if (seen && now - seen < ONLINE_MS) return { online: true, text: f.playing && GAME_NAMES[f.playing] ? `Jogando ${GAME_NAMES[f.playing]}` : 'Online agora' };
  if (!seen) return { online: false, text: '' };
  const min = Math.round((now - seen) / 60e3);
  return { online: false, text: min < 60 ? `Visto há ${min} min` : min < 1440 ? `Visto há ${Math.round(min / 60)} h` : `Visto há ${Math.round(min / 1440)} d` };
}
export function friendInviteList({ friends, onInvite, empty = 'Adicione amigos na aba Amigos para convidar.', sent = new Map() }) {
  const box = document.createElement('div');
  box.className = 'fi-wrap';
  const search = document.createElement('input');
  search.type = 'search'; search.className = 'fi-search'; search.placeholder = 'Procurar amigo…'; search.setAttribute('aria-label', 'Procurar amigo');
  const listEl = document.createElement('div'); listEl.className = 'fi-list';
  box.append(search, listEl);
  search.addEventListener('input', () => render());
  function render() {
    const now = Date.now();
    const all = (friends?.() || []).filter(f => f?.uid).map(f => ({ ...f, st: friendStatus(f, now) }));
    all.sort((a, b) => (b.st.online - a.st.online) || (Number(b.seen || 0) - Number(a.seen || 0)) || String(a.name).localeCompare(String(b.name), 'pt-BR'));
    search.hidden = all.length < 6;
    const term = search.value.trim().toLowerCase().replace(/^@/, '');
    const list = term ? all.filter(f => String(f.name || '').toLowerCase().includes(term)) : all;
    listEl.replaceChildren();
    if (!all.length) { const p = document.createElement('p'); p.className = 'fi-empty'; p.textContent = empty; listEl.append(p); return; }
    if (!list.length) { const p = document.createElement('p'); p.className = 'fi-empty'; p.textContent = 'Nenhum amigo com esse nome.'; listEl.append(p); return; }
    for (const f of list) {
      const row = document.createElement('div'); row.className = 'fi-row' + (f.st.online ? ' on' : '');
      const av = document.createElement('span'); av.className = 'fi-av';
      if (f.avatar) { const img = document.createElement('img'); img.src = f.avatar; img.alt = ''; img.loading = 'lazy'; img.onerror = () => { img.remove(); av.textContent = initial(f); }; av.append(img); }
      else av.textContent = initial(f);
      const dot = document.createElement('i'); dot.className = 'fi-dot'; av.append(dot);
      const txt = document.createElement('div'); txt.className = 'fi-txt';
      const name = document.createElement('b'); name.textContent = f.name || 'Amigo';
      txt.append(name);
      if (f.st.text) { const s = document.createElement('small'); s.textContent = f.st.text; txt.append(s); }
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn fi-btn';
      const st = sent.get(f.uid);
      btn.textContent = st === 'ok' ? '✓ Convidado' : st === 'busy' ? 'Enviando…' : 'Convidar';
      btn.disabled = st === 'busy';
      if (st === 'ok') { btn.classList.add('fi-ok'); btn.title = 'Mandar o convite de novo'; } else btn.classList.add('primary');
      btn.onclick = async () => {
        sent.set(f.uid, 'busy'); render();
        try { await onInvite(f.uid, f.name || 'seu amigo'); sent.set(f.uid, 'ok'); }
        catch (e) { sent.delete(f.uid); box.dispatchEvent(new CustomEvent('fi-error', { detail: e })); }
        render();
      };
      row.append(av, txt, btn); listEl.append(row);
    }
  }
  const initial = f => String(f.name || '?').replace(/^@/, '').slice(0, 1).toUpperCase();
  render();
  // atualiza quem está online de tempos em tempos enquanto a lista estiver na tela
  let shown = false;
  const timer = setInterval(() => {
    if (box.isConnected) { shown = true; if (document.activeElement !== search) render(); }
    else if (shown) clearInterval(timer); // a lista saiu da tela de vez (foi trocada por outra)
  }, 30e3);
  return { el: box, render, reset() { sent.clear(); render(); }, stop() { clearInterval(timer); } };
}
