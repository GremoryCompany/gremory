// Lista de amigos com botão "Convidar" — usada pelos jogos online do site.
// friends(): [{uid,name}] · onInvite(uid,name): Promise (cria a sala se preciso e manda o convite)
export function friendInviteList({ friends, onInvite, empty = 'Adicione amigos na aba Amigos para convidar.', sent = new Map() }) {
  const box = document.createElement('div');
  box.className = 'fi-list';
  function render() {
    const list = (friends?.() || []).filter(f => f?.uid).sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR'));
    box.replaceChildren();
    if (!list.length) { const p = document.createElement('p'); p.className = 'fi-empty'; p.textContent = empty; box.append(p); return; }
    for (const f of list) {
      const row = document.createElement('div'); row.className = 'fi-row';
      const av = document.createElement('span'); av.className = 'fi-av'; av.textContent = String(f.name || '?').replace(/^@/, '').slice(0, 1).toUpperCase();
      const name = document.createElement('b'); name.textContent = f.name || 'Amigo';
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn fi-btn';
      const st = sent.get(f.uid);
      btn.textContent = st === 'ok' ? '✓ Convidado' : st === 'busy' ? 'Enviando…' : 'Convidar';
      btn.disabled = st === 'busy';
      if (st === 'ok') btn.classList.add('fi-ok'); else btn.classList.add('primary');
      btn.onclick = async () => {
        sent.set(f.uid, 'busy'); render();
        try { await onInvite(f.uid, f.name || 'seu amigo'); sent.set(f.uid, 'ok'); }
        catch (e) { sent.delete(f.uid); box.dispatchEvent(new CustomEvent('fi-error', { detail: e })); }
        render();
      };
      row.append(av, name, btn); box.append(row);
    }
  }
  render();
  return { el: box, render, reset() { sent.clear(); render(); } };
}
