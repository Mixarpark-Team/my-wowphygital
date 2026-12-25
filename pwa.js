/* Приложение «Мой мир»: подключает sw.js и помогает поставить сайт на экран. window.PWA: {can, installed, ask(показать)} */
(function(){
'use strict';
const nav=navigator,ios=/iPad|iPhone|iPod/.test(nav.userAgent)||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1),mm=q=>{try{return matchMedia(q).matches}catch(e){return false}};
let ev=null,hid=0;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e});
window.addEventListener('appinstalled',()=>{ev=null});
window.PWA={
 installed:()=>nav.standalone===true||mm('(display-mode: standalone)'),
 /* шаги для этого устройства, если браузер не умеет ставить сам */
 steps:()=>ios?['Откройте my.wowphygital.ru в Safari.','Нажмите «Поделиться», квадрат со стрелкой вверх.','Выберите «На экран „Домой“», затем «Добавить».']
  :/Android/.test(nav.userAgent)?['Откройте my.wowphygital.ru в Chrome.','Нажмите три точки справа вверху.','Выберите «Установить приложение» или «Добавить на главный экран».']
  :/Macintosh/.test(nav.userAgent)&&!/Chrome|Firefox/.test(nav.userAgent)?['Откройте my.wowphygital.ru в Safari.','В меню вверху экрана выберите «Файл».','Нажмите «Добавить в Dock».']
  :['Откройте my.wowphygital.ru в Chrome или Edge.','Нажмите значок установки в конце адресной строки или откройте меню с тремя точками.','Выберите «Установить».'],
 /* true, если браузер показал своё окно установки */
 async ask(){if(!ev)return false;const e=ev;ev=null;try{await e.prompt();return true}catch(x){return false}}};
if(!('serviceWorker' in nav)||!window.isSecureContext)return;
window.addEventListener('load',()=>{nav.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{})});
/* приложение на телефоне может неделями не закрываться: после долгого перерыва берём свежий сайт, если на экране нет начатого текста */
document.addEventListener('visibilitychange',()=>{if(document.hidden){hid=Date.now();return}
 if(nav.serviceWorker.ready)nav.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{});
 if(hid&&Date.now()-hid>6*36e5&&nav.onLine&&![...document.querySelectorAll('textarea,input[type=text]')].some(e=>e.value&&e.offsetParent!==null))location.reload()});
})();
