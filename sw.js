/* Приложение «Мой мир»: страницы сайта открываются и без связи.
   Сначала всегда сеть, копия только если сети нет: обновление сайта приходит при следующем открытии.
   В копии лежат только файлы из списка FILES. Ответы кабинета, запись голоса и любые личные данные сюда не попадают: запросы к серверу этот файл не трогает.
   Если файл убрать с сайта, старая копия у людей продолжит брать страницы из сети и ничему не помешает. */
const CACHE='moj-mir-1';
const FILES=['index.html','first.html','config.js','pwa.js','my-path.js','my-path.css','my-goals.js','my-goals.css','my-pages.js','manifest.webmanifest','favicon.svg','favicon.ico','icon-192.png','apple-touch-icon.png'];
const BASE=new URL('./',self.location).pathname;
/* имя файла из списка или пусто: адрес без параметров, корень сайта это index.html */
const nameOf=u=>{if(u.origin!==self.location.origin||!u.pathname.startsWith(BASE))return '';const n=u.pathname.slice(BASE.length)||'index.html';return FILES.includes(n)?n:''};
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.all(FILES.map(f=>fetch(f,{cache:'no-cache'}).then(r=>r.ok?c.put(f,r):0).catch(()=>0)))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('moj-mir-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;const n=nameOf(new URL(q.url));if(!n)return;
 const net=fetch(q.url,{cache:'no-cache',credentials:'same-origin'}).then(r=>{if(r.ok&&!r.redirected&&r.type==='basic'){const x=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(n,x)))}return r});
 const old=()=>caches.open(CACHE).then(c=>c.match(n));
 /* сеть молчит дольше восьми секунд: показываем копию, если она есть */
 e.respondWith(new Promise((ok,no)=>{let done=false;const fin=r=>{if(!done&&r){done=true;ok(r)}};const t=setTimeout(()=>old().then(fin),8000);
  net.then(r=>{clearTimeout(t);if(r.status>=500)old().then(c=>fin(c||r));else fin(r)},x=>{clearTimeout(t);old().then(c=>c?fin(c):done||no(x))})}))});
