/* Страницы нового меню (24.12.2026): «Мой портрет» (как человек, как эксперт), «Мое время», «Мои медиа», «Мой статус».
   Своих данных не хранят: показывают то, что уже есть в кабинете (getHabitat, getMyPath, getCabinet, listMaterials, getStatus, getLevels).
   Где данных нет, так и написано. Файл подключается до основного скрипта index.html и во время работы берёт из него K, api, esc и другие помощники.
   Страница вызывает: MyPages.open(режим) при входе, MyPages.draw() при перерисовке, MyPages.drop() при выходе. */
(function(){
'use strict';
/* темы «Разговора», которые живут здесь, а не в «Модели среды» */
const SLOT={me:['style','geo','priorities','goals'],exp:['competence','experience','give','requests','potential','strategy'],time:['time']},OWN=Object.values(SLOT).flat();
const fresh=()=>({path:'',med:null,all:false,stt:null}),S=fresh();
const go=(m,t,c='q')=>`<button type="button" class="btn ${c}" data-pg="go" data-v="${m}">${t}</button>`;
const act=(a,t,c='q',x='')=>`<button type="button" class="btn ${c}" data-pg="${a}" ${x}>${t}</button>`;
const box=(h,b,c='')=>`<section class="panel ${c}"><h2>${h}</h2>${b}</section>`,wait=t=>`<p class="mut">${t}</p>`,bad=(t,a)=>`<p class="err">${esc(t)}</p><div class="row">${act(a,'Попробовать ещё раз')}</div>`;
const st=(l,v)=>`<div class="st"><span>${l}</span><b>${v}</b></div>`;
const core=()=>window.MyPath&&MyPath.core;

/* ---------- что уже известно: ответы из «Разговора» и карта из «Моего пути» ---------- */
function facts(page,none){const m=K.model;if(!m||m.loading)return wait('Открываю ваши ответы…');if(m.error)return bad(m.error,'model');
 const l=(m.core||[]).filter(s=>SLOT[page].includes(s.slot)&&s.facts&&s.facts.length);
 return (l.length?factList(l):wait(none))+`<div class="row">${go('talk',l.length?'Дополнить в «Разговоре»':'Рассказать в «Разговоре»')}</div>`}
/* f получает карты, у которых есть цель: [{map, i}] */
function paths(f){const X=core()&&core().X;if(!X||X.st==='old')return wait('Цели появятся после обновления сервера кабинета.');
 if(X.st==='err')return bad(X.err,'path');if(X.st!=='ready')return wait('Открываю ваши цели…');
 return f(X.paths.map((p,i)=>({map:p.map,i})).filter(p=>p.map.s.t))}
async function loadPath(){const C=core();if(!C||S.path)return;S.path='load';
 try{if(C.X.st==='err')await C.load();else await MyPath.peek($('c-way'),wayOpt());for(let i=0;i<100&&C.X.st==='load';i++)await new Promise(r=>setTimeout(r,150))}catch(e){}
 S.path='';draw()}
const norm=s=>String(s||'').trim(),uniq=l=>[...new Set(l.map(norm).filter(Boolean))],gname=m=>norm(m.s.S)||norm(m.s.t);

/* ---------- Мой портрет ---------- */
function me(){const m=K.model,an=m&&m.analysis,X=core()&&core().X,about=X&&X.st==='ready'?norm(X.me.about):'';
 const por=!m||m.loading?wait('Открываю портрет…'):m.error?bad(m.error,'model'):an&&an.portrait?`<p>${esc(an.portrait)}</p><p class="mut sm">Составлен по вашим ответам ${esc(an.date)}</p>`:wait(K.mbusy?'Строю портрет, это до минуты…':'Портрета ещё нет. Он построится сам, когда вы расскажете о себе в «Разговоре».');
 return `<div class="mgrid"><section class="panel"><div class="pg-who"><span class="pg-ava" aria-hidden="true"><span>${esc(K.mine.core)}</span></span><div><h2>${esc(K.name||'Имя не указано')}</h2>${about?`<p class="mut">${esc(about)}</p>`:''}</div></div>${por}
  ${m&&m.ok?`<div class="row">${act('an',K.mbusy?'Обновляю…':an?'Обновить портрет':'Построить портрет','a',K.mbusy?'disabled':'')}</div>${K.mmsg?`<p class="sm">${esc(K.mmsg)}</p>`:''}`:''}</section>
 ${box('Цели жизни',paths(l=>{const v=uniq(l.map(p=>p.map.lf));return (v.length?`<ul class="pg-l">${v.map(x=>`<li>${core().ic('life')}<b>${esc(x)}</b></li>`).join('')}</ul>`:wait('Цель жизни ещё не названа. О ней спрашивает диалог в «Моём пути».'))+`<div class="row">${go(l.length?'goals':'way',l.length?'Открыть «Цели»':'Открыть «Мой путь»')}</div>`}))}
 ${box('Рассказать о себе','<p>30 вопросов о личном, вашем деле и целях, голосом или текстом. Фигура человека заполняется по мере ответов, в конце собирается описание по направлениям. То, что уже есть в кабинете, остаётся.</p><div class="row">'+act('first',firstUsed()?'Открыть ответы и описание':'Пройти первый вход','a')+'</div>')}
 ${box('Факты о вас',facts('me','Фактов пока нет. Они появятся из ваших ответов.'),'wide')}</div>`}

/* образ — роль, в которой человек идёт к цели; цели с одинаковой ролью собираются вместе */
function roles(l){const o=[];l.forEach(p=>{const n=norm(p.map.role),k=n.toLowerCase();let r=o.find(x=>x.k===k);if(!r)o.push(r={k,n,i:p.i,l:[]});r.l.push(p)});return o.sort((a,b)=>!a.k-!b.k)}
function exp(){const row=(l,v)=>`<div class="pg-r"><span class="mut sm">${l}</span><span>${v||'<span class="mut">ещё не задано</span>'}</span></div>`;
 return `<div class="mgrid">${box('Ваши образы',paths(l=>l.length?`<p class="mut sm">Образ показывает, в какой роли вы идёте к цели. Ответы берутся из «Моего пути».</p><div class="pg-roles">${roles(l).map(r=>`<article>${core().ic('person')}<div><h3>${r.n?esc(r.n):'Образ не назван'}</h3>
  ${row('Как вы представляетесь',uniq(r.l.map(p=>p.map.bio)).map(esc).join('<br>'))}${row('Экспертная цель',uniq(r.l.map(p=>p.map.xp)).map(esc).join('<br>'))}${row(r.l.length>1?'Цели на платформе':'Цель на платформе',r.l.map(p=>esc(gname(p.map))).join('<br>'))}
  <div class="row">${act('q',r.n?'Изменить образ':'Назвать образ','q',`data-v="${r.i}.rl"`)}${act('q','Изменить представление','q',`data-v="${r.i}.bi"`)}</div></div></article>`).join('')}</div>`
  :wait('Образов пока нет. Назовите цель в «Моём пути», и диалог спросит, в каком образе вы к ней идёте.')+`<div class="row">${go('way','Открыть «Мой путь»','a')}</div>`),'wide')}
 ${box('Опыт и предложения',facts('exp','Здесь будет то, что вы рассказали о навыках, проектах и о том, что можете дать другим.'),'wide')}
 ${box('Анкета эксперта','<p>Фото, ссылки и контакты эксперта пока хранятся в отдельном кабинете.</p><div class="row">'+act('expert','Кабинет эксперта')+'</div>','wide')}</div>`}

/* ---------- Мое время ---------- */
function dates(l){const C=core(),o=[];l.forEach(p=>C.at(p.i,()=>{const g=gname(p.map);
  if(window.MyGoals)MyGoals._.points().forEach(x=>{if(!x.skip&&!x.done&&x.d)o.push({d:x.d,n:x.k.n||'Точка '+x.i,g})});const e=C.endD();if(e)o.push({d:e,n:'Цель',g})}));
 return o.sort((a,b)=>a.d-b.d)}
function time(){return `<div class="mgrid">${box('Сколько времени у вас есть',facts('time','Вы ещё не говорили, сколько часов в неделю готовы отдавать новым проектам и людям и когда вам удобно.'))}
 ${box('Ближайшие сроки',paths(l=>{const v=dates(l),t=core().now();return (v.length?`<ul class="list">${v.slice(0,6).map(x=>`<li><span class="who"><b>${esc(x.n)}</b><span class="mut sm">${esc(core().cut(x.g,90))}</span></span><span class="${x.d<t?'err':''}">${core().D(x.d)}${x.d<t?', срок прошёл':''}</span></li>`).join('')}</ul>${v.length>6?`<p class="mut sm">Показаны 6 из ${v.length}.</p>`:''}`:wait(l.length?'У ваших целей пока нет сроков.':'Сроков пока нет. Они появятся из целей и точек «Моего пути».'))+`<div class="row">${go(l.length?'goals':'way',l.length?'Открыть «Цели»':'Открыть «Мой путь»')}</div>`}))}
 ${box('Тайм-менеджер','<p>Свободные окна, запросы и договорённости появятся здесь, когда к кабинету подключат тайм-менеджер. Сейчас он ещё не подключён, данных нет.</p>','wide')}</div>`}

/* ---------- Мои медиа ---------- */
async function loadMed(){const t=K.token;S.med=Object.assign({},S.med,{busy:true,err:''});draw();let a,b;
 try{[a,b]=await Promise.all([api('getCabinet',T()),api('listMaterials',T(),200)])}catch(e){a={ok:false,error:e.message}}
 if(!t||K.token!==t)return;const er=!a.ok?a.error:!b.ok?b.error:'';
 S.med=er?{err:'Медиа не открылись: '+er}:{ch:(a.sources||[]).filter(x=>x.status==='подключён'&&(x.type==='Telegram'||x.type==='ВК')),items:(b.items||[]).filter(x=>x.url||['файл','ссылка','видео'].includes(x.kind)),cap:(b.items||[]).length>=200};draw()}
function media(){const m=S.med,ld=!m||m.busy&&!m.items,w=ld?wait('Открываю ваши медиа…'):m.err?bad(m.err,'med'):'';
 const li=x=>{const u=safeUrl(x.url),k=x.url&&x.kind==='текст'?'пост':x.kind;return `<li><span class="who"><b>${esc(x.title||'Без названия')}</b><span class="mut sm">${esc([k,x.date,x.face].filter(Boolean).join(' · '))}</span></span>${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">Открыть</a>`:''}</li>`};
 return `<div class="mgrid">${box('Мои каналы',w||(m.ch.length?`<ul class="list">${m.ch.map(x=>`<li><span class="who"><b>${x.type==='ВК'?'ВКонтакте':'Telegram'}</b><span class="mut sm">${esc(x.address)}${x.since?' · подключён '+esc(x.since):''}</span></span>${safeUrl(x.address)?`<a href="${esc(safeUrl(x.address))}" target="_blank" rel="noopener noreferrer">Открыть</a>`:''}</li>`).join('')}</ul>`:wait('Каналы ещё не подключены.'))+`<div class="row">${act('src',m&&m.ch&&m.ch.length?'Изменить каналы':'Подключить канал')}</div>`)}
 ${box('Публикации эксперта','<p>Работы, которые вы публикуете в кабинете эксперта и лаборатории, сюда пока не передаются.</p><div class="row">'+act('expert','Кабинет эксперта')+'</div>')}
 ${box('Посты, файлы и ссылки',w||((m.items.length?`<ul class="list">${m.items.slice(0,S.all?200:15).map(li).join('')}</ul>${m.items.length>15&&!S.all?`<div class="row">${act('all','Показать все: '+m.items.length)}</div>`:''}${m.cap?'<p class="mut sm">Просмотрены последние 200 записей, более ранние есть в «Базе».</p>':''}`:wait('Здесь появятся посты из подключённых каналов, загруженные файлы и ссылки.'))+`<div class="row">${act('up','Загрузить материал')}</div>`),'wide')}</div>`}

/* ---------- Мой статус ---------- */
async function loadStt(){const t=K.token;S.stt=Object.assign({},S.stt,{busy:true,err:''});draw();let r;try{r=await api('getStatus',T())}catch(e){r={ok:false,error:e.message}}
 if(!t||K.token!==t)return;S.stt=r.ok?r:{err:r.error==='unknown_fn'?'Статусы заработают после обновления сервера кабинета.':'Статус не открылся: '+r.error};draw()}
const Up=s=>{s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1)};
const STAR='<path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"/>';
const star=on=>`<svg class="mp-ic" viewBox="-2 -2 28 28" aria-hidden="true"><g class="${on?'c':'f'}"${on?' transform="translate(1.4 1.4)"':' transform="translate(12 12) scale(.5) translate(-12 -12)"'}>${STAR}</g><g class="l"${on?'':' stroke-dasharray="2.5 3"'}>${STAR}</g></svg>`;
function status(){const s=S.stt,all=s&&s.all||[];
 return `<div class="mgrid">${box('Сейчас вы',!s||s.busy&&!s.ok?wait('Открываю статус…'):s.err?bad(s.err,'stt'):`<p class="pg-big">${esc(Up(s.status))}</p>${st('Кредиты',esc(s.balance))}<p class="mut sm">Новый статус сейчас присваивает администратор.</p>`)}
 ${s&&s.ok?box('Все статусы',`<ul class="pg-l">${all.map(x=>`<li${x===s.status?' aria-current="true"':''}>${star(x===s.status)}<span><b>${esc(Up(x))}</b><span class="mut sm">${x===s.status?'ваш статус':'не присвоен'}</span></span></li>`).join('')}</ul>`):''}
 ${K.lev?levelsPanel():''}</div>`}

/* ---------- страница ---------- */
const VIEW={me,exp,time,media,status};
function draw(){const f=VIEW[K.mode];if(!f||K.screen!=='main')return;const el=$('c-'+K.mode);if(!el)return;if(!el.pg){el.pg=true;el.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-pg]');if(b&&!b.disabled&&A[b.dataset.pg])A[b.dataset.pg](b.dataset.v)})}
 el.innerHTML=f();if(K.mode==='status')bindLevels();else bindReview()}
const A={go:v=>setMode(v),model:()=>loadModel(),path:()=>loadPath(),med:()=>loadMed(),stt:()=>loadStt(),an:()=>runAnalysis(false),expert:()=>openExpert(),first:()=>{window.location.href='first.html'},all:()=>{S.all=true;draw()},
 up:()=>openMats(),src:()=>{setMode('base');const e=$('mats');if(e&&e.scrollIntoView)e.scrollIntoView()},
 /* вопрос в «Моём пути»: номер карты и вопрос */
 q:v=>{const [i,q]=v.split('.'),C=core();setMode('way');if(C.X.i!==+i)C.A.path(+i);C.A.ed(q)}};
function open(m){if(!VIEW[m])return;
 if(m==='me'||m==='exp'||m==='time'){if(!K.model)loadModel();else autoAnalysis();if(core()&&core().X.st!=='ready')loadPath()}
 if(m==='media')loadMed();if(m==='status'){loadStt();if(!K.lev)loadLevels()}}
window.MyPages={open,draw,drop(){Object.assign(S,fresh());Object.keys(VIEW).forEach(k=>{const e=$('c-'+k);if(e)e.innerHTML=''})},has:s=>OWN.includes(s),SLOT};
})();
