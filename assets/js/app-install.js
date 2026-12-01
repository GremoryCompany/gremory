// Cartão "Baixar o app Android" (Downloads + aviso no início para quem usa Android no navegador).
const APK_URL='https://github.com/GremoryCompany/gremory/releases/download/apk-latest/Gremory.apk';
const inApp=/GremoryApp\//.test(navigator.userAgent)||!!window.GremoryApp;
const isAndroid=/Android/i.test(navigator.userAgent);
const standalone=matchMedia('(display-mode: standalone)').matches;

function card(compact){
  const a=document.createElement('article');
  a.className='panel app-get'+(compact?' compact':'');
  a.innerHTML=`<div class="app-get-icon"><img src="/assets/icons/icon-192.png" alt=""></div>
    <div class="app-get-copy"><span class="tag">APP ANDROID</span><strong>Gremory no seu celular</strong><small>Tela cheia, ícone na tela inicial e tudo que o site tem. Atualiza sozinho junto com o site.</small></div>
    <div class="app-get-actions"><a class="btn primary" href="${APK_URL}" rel="noopener">Baixar APK</a>${compact?'<button class="text-button" type="button" data-app-dismiss>Agora não</button>':'<button class="text-button" type="button" data-app-help>Como instalar</button>'}</div>
    <ol class="app-get-help" hidden><li>Toque em <b>Baixar APK</b> e abra o arquivo quando terminar.</li><li>Se o Android avisar, permita <b>instalar apps desta fonte</b>.</li><li>Toque em <b>Instalar</b> e abra a Gremory pelo ícone do dragão.</li></ol>`;
  a.addEventListener('click',e=>{
    if(e.target.closest('[data-app-help]'))a.querySelector('.app-get-help').hidden^=1;
    if(e.target.closest('[data-app-dismiss]')){localStorage.setItem('gremory:appBannerHidden',String(Date.now()));a.classList.add('app-get-out');setTimeout(()=>a.remove(),250)}
  });
  return a;
}
function mount(){
  if(inApp){document.documentElement.classList.add('in-app');return}
  const dl=document.querySelector('[data-view="downloads"] .section-head');
  if(dl&&!document.querySelector('[data-view="downloads"] .app-get'))dl.after(card(false));
  const hidden=Number(localStorage.getItem('gremory:appBannerHidden')||0);
  const home=document.querySelector('[data-view="home"]');
  if(isAndroid&&!standalone&&home&&Date.now()-hidden>7*864e5&&!home.querySelector('.app-get')){
    const head=home.querySelector('.section-head')||home.firstElementChild;
    head?head.after(card(true)):home.prepend(card(true));
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
