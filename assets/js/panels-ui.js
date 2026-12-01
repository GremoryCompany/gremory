// Melhorias visuais de Suporte, Admin e Ferramentas (só interface; não muda permissões nem envios).
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();

const FAQ=[
  ['Esqueci minha senha','Na tela de entrada toque em “Esqueci minha senha”, digite o e-mail da conta e siga o link que chegar (confira também o spam).'],
  ['Como vinculo a Charlotte?','Abra a aba Charlotte, toque em “Vincular Charlotte” e envie o comando /vincular que aparece para o bot no WhatsApp. Depois disso as Rúpias, Pokémon e o Premium ficam sincronizados.'],
  ['Comprei algo e não apareceu','Espere 1 ou 2 minutos e toque em Atualizar na aba da compra. Se continuar faltando, mande no chat abaixo o item, o horário e um print da compra.'],
  ['Como instalo o app no celular?','Vá em Downloads e toque em “Baixar APK”. Abra o arquivo baixado e, se o Android pedir, permita instalar apps desta fonte.'],
  ['Fui banido, e agora?','Escreva no chat abaixo explicando o que aconteceu. A equipe confere o motivo e responde por aqui.'],
  ['O site está lento ou travado','Feche e abra a página de novo. Se não resolver, limpe o cache do navegador ou reinstale o app e conte no chat em qual aba aconteceu.']
];

function support(){
  const view=$('[data-view="support"]');if(!view||$('.sp-hero',view))return;
  const head=$('.section-head',view);
  const hero=document.createElement('div');hero.className='sp-hero panel';
  hero.innerHTML=`<div class="sp-hero-copy"><h3>Como podemos ajudar?</h3><p class="muted">Procure nas dúvidas rápidas ou fale direto com a equipe no chat.</p>
    <label class="sp-search"><span>⌕</span><input type="search" placeholder="Ex.: senha, vincular, compra…" aria-label="Buscar dúvida"></label></div>
    <div class="sp-hero-art" aria-hidden="true"><i></i><i></i><i></i><b>?</b></div>`;
  head.after(hero);
  const faq=document.createElement('section');faq.className='sp-faq';
  faq.innerHTML=`<div class="panel-head"><h3>Dúvidas rápidas</h3></div>`+FAQ.map(([q,a],i)=>`<details class="sp-q" style="--i:${i}"><summary>${q}</summary><p>${a}</p></details>`).join('')+`<div class="sp-empty" hidden>Nada encontrado. Pergunte no chat abaixo 👇</div>`;
  const grid=$('.support-grid',view);(grid||hero).after(faq);
  const input=$('input',hero);
  input.addEventListener('input',()=>{
    const q=norm(input.value).trim();let shown=0;
    $$('.sp-q',faq).forEach(d=>{const ok=!q||norm(d.textContent).includes(q);d.hidden=!ok;if(ok)shown++;if(q&&ok)d.open=true;if(!q)d.open=false});
    $('.sp-empty',faq).hidden=shown>0;
  });
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const first=$$('.sp-q',faq).find(d=>!d.hidden);if(first){first.open=true;first.scrollIntoView({behavior:'smooth',block:'center'})}else $('#supportChatInput')?.focus()}});
  $$('.sp-q',faq).forEach(d=>d.addEventListener('toggle',()=>{if(d.open)$$('.sp-q',faq).forEach(o=>{if(o!==d&&!input.value)o.open=false})}));
}

const STAT_ICONS={adminOpenReports:'⚑',adminUpdateCount:'✎',adminUserCount:'◉'};
function countUp(el){
  const target=Number(String(el.textContent).replace(/\D/g,''))||0,prev=Number(el.dataset.shown||0);
  if(target===prev)return;el.dataset.shown=String(target);
  const t0=performance.now(),dur=650;
  const step=t=>{const k=Math.min(1,(t-t0)/dur),v=Math.round(prev+(target-prev)*(1-Math.pow(1-k,3)));el.dataset.lock='1';el.textContent=String(v);el.dataset.lock='';if(k<1)requestAnimationFrame(step)};
  requestAnimationFrame(step);
}
function admin(){
  const view=$('[data-view="admin"]');if(!view||view.dataset.ui)return;view.dataset.ui='1';
  const nav=$('.admin-workspace-nav',view),status=$('#adminAreaStatus',view),stats=$('.admin-summary-grid',view);
  if(stats&&status)status.after(stats);
  $$('.admin-stat',view).forEach(card=>{const s=$('strong',card);if(!s)return;card.dataset.icon=STAT_ICONS[s.id]||'✦';if(s.id==='adminOpenReports')card.classList.add('alert');
    new MutationObserver(()=>{if(!s.dataset.lock){card.classList.toggle('hot',s.id==='adminOpenReports'&&Number(s.textContent)>0);countUp(s)}}).observe(s,{childList:true,characterData:true,subtree:true})});
  if(nav){
    const icons={all:'◈',accounts:'◉',moderation:'⚑',economy:'₹',operation:'⚙',support:'✉'};
    $$('[data-admin-area]',nav).forEach(b=>{if(!b.querySelector('.ad-ico'))b.insertAdjacentHTML('afterbegin',`<span class="ad-ico">${icons[b.dataset.adminArea]||'•'}</span>`)});
    const search=document.createElement('label');search.className='ad-search';
    search.innerHTML='<span>⌕</span><input type="search" placeholder="Buscar ferramenta (ex.: banir, rúpias, vínculo)" aria-label="Buscar ferramenta">';
    nav.after(search);
    const input=$('input',search);
    input.addEventListener('input',()=>{
      const q=norm(input.value).trim();
      if(q){const all=$('[data-admin-area="all"]',nav);if(all&&!all.classList.contains('active'))all.click()}
      let shown=0;
      $$('.admin-panel[data-admin-category]',view).forEach(p=>{const ok=!q||norm(p.textContent).includes(q);p.classList.toggle('ad-filtered',!ok);if(ok)shown++});
      if(status)status.textContent=q?`${shown} ferramenta${shown===1?'':'s'} para “${input.value.trim()}”.`:'Selecione uma área para encontrar as ferramentas.';
    });
  }
  $$('.admin-panel',view).forEach((p,i)=>p.style.setProperty('--i',String(Math.min(i,10))));
}

function studio(){
  const view=$('[data-view="studio"]');if(!view||view.dataset.ui)return;view.dataset.ui='1';
  // Arrastar arquivo em cima de qualquer campo de arquivo destaca a área.
  $$('input[type="file"]',view).forEach(inp=>{
    const box=inp.closest('label')||inp.parentElement;if(!box)return;box.classList.add('st-drop');
    ['dragenter','dragover'].forEach(ev=>box.addEventListener(ev,()=>box.classList.add('over')));
    ['dragleave','drop'].forEach(ev=>box.addEventListener(ev,()=>box.classList.remove('over')));
    inp.addEventListener('change',()=>{const n=inp.files?.length||0;box.dataset.picked=n?(n===1?inp.files[0].name:`${n} arquivos`):'';box.classList.toggle('picked',!!n)});
  });
}

function boot(){support();admin();studio()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
