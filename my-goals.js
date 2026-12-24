/* Страница «Цели»: описание целей, показатели, статус движения, предложения системы и альтернативные пути.
   Своих данных не хранит: читает и меняет ту же карту, что «Мой путь» (my-path.js), и сохраняет её той же командой saveMyPath.
   Страница подключает блок так: MyGoals.open(элемент, {way, api, token, toast, go}); при выходе — MyGoals.drop().
   Служебные отметки лежат в карте рядом с состоянием диалога (map.dq), сервер их уже принимает:
     f:<id точки>:<ггммдд>           — когда человек последний раз отметил факт;
     x<правило>:<id>:<ггммдд>        — предложение отложено, скрыто до следующего срока проверки.
   Каждое предложение считается из ответов человека, показывает основание и ничего не меняет без нажатия «Принять». */
(function(){
'use strict';
const M=window.MyPath.core,{X,A,esc,ic,cut,plur,day,now,nm,nid,kd,endD,skipN,sg,backI,altOn,sh,dn,rd,lackP,goalName,last,LT}=M;
const S={el:null,o:null,on:false,p:null,ask:'',open:'',more:false,full:false,undo:null};
const DAY=864e5,FR={'неделя':7,'две недели':14,'месяц':30},FRN={'неделя':'неделю','две недели':'две недели','месяц':'месяц'};
const G=()=>X.paths[X.i].map,per=()=>FR[G().freq]||7;
const num=v=>v!==''&&v!=null&&isFinite(+v)?+v:null;
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const code=d=>ymd(d).slice(2).replace(/-/g,''),decode=c=>day(`20${c.slice(0,2)}-${c.slice(2,4)}-${c.slice(4,6)}`);
const days=(a,b)=>Math.round((b-a)/DAY),nd=n=>plur(n,'день','дня','дней');
const DS=d=>d?d.toLocaleDateString('ru-RU',{day:'numeric',month:'long'})+(d.getFullYear()===now().getFullYear()?'':` ${d.getFullYear()} года`):'срок не задан';
const when=d=>{const n=days(now(),d);return n===0?'сегодня':n>0?'через '+nd(n):nd(-n)+' назад'};
const b=(a,t,c='',x='')=>`<button type="button" class="mp-b ${c}" data-ga="${a}" ${x}>${t}</button>`;
const none='<span class="mut">ещё не задано</span>';

/* ---------- отметки в карте ---------- */
const markOf=id=>{const k=Object.keys(G().dq).filter(x=>x.startsWith('f:'+id+':')).sort().pop();return k?decode(k.split(':')[2]):null};
function setMark(id){const q=G().dq;Object.keys(q).forEach(k=>{if(k.startsWith('f:'+id+':'))delete q[k]});q[`f:${id}:${code(now())}`]='ok'}
const hidden=k=>Object.keys(G().dq).some(x=>x.startsWith(k+':')&&days(decode(x.split(':')[2]),now())<per());
/* сервер хранит до 80 отметок: истёкшие и осиротевшие убираем сами */
function tidy(){const g=G(),q=g.dq,ids=new Set(['goal',...['kpi','gaps','trig','res'].flatMap(k=>g[k].map(x=>x.id))]);
 Object.keys(q).forEach(k=>{const m=/^(f|x[a-z]):([^:]+):(\d{6})$/.exec(k);if(m&&(!ids.has(m[2])||m[1]!=='f'&&days(decode(m[3]),now())>=per()))delete q[k]})}

/* ---------- где человек на пути. Только из его чисел и дат ---------- */
function points(){const g=G(),t0=now(),o=[];let prev=null;
 g.kpi.forEach((k,j)=>{const i=j+1,need=num(k.v),fact=num(k.now)||0,mark=markOf(k.id),d=kd(i)||null,skip=skipN(i),has=!!mark||fact!==0,done=!skip&&need!==null&&has&&fact>=need;
  const part=need>0?Math.max(0,Math.min(1,fact/need)):done?1:0,p={i,k,need,fact,mark,d,skip,has,done,part,prev,exp:null,st:''};
  if(prev&&d&&d>prev&&t0>prev)p.exp=Math.min(1,(t0-prev)/(d-prev));
  p.st=skip?'skip':done?'done':d&&d<t0?'late':need===null||!d?'nodata':has&&p.exp!==null&&p.exp-part>=.25?'slow':'wait';
  if(d&&!skip)prev=d;o.push(p)});
 const n=o.find(p=>!p.skip&&!p.done);if(n)n.near=true;return o}
const SW={done:'пройдена',late:'срок прошёл',slow:'идёт медленнее плана',nodata:'не хватает данных',skip:'пропускаем',wait:'впереди'};
const stw=p=>p.st==='wait'&&p.near?(p.has?'в работе':'факт не отмечен'):SW[p.st];
function motion(P){const act=P.filter(p=>!p.skip),done=act.filter(p=>p.done),late=act.filter(p=>p.st==='late'),slow=act.filter(p=>p.st==='slow'),e=endD(),t0=now(),near=act.find(p=>p.near);
 const r={act,done,late,slow,near,e,bad:false};
 if(!act.length)return{...r,h:'Точек на пути ещё нет',x:'Статус появится, когда на карте будет хотя бы одна точка с числом и сроком.'};
 if(done.length===act.length)return{...r,h:'Все точки пройдены',x:G().s.M?`Сверьтесь с тем, как вы решили понять, что цель достигнута: ${G().s.M}.`:'Проверьте, достигнута ли сама цель.'};
 if(e&&e<t0)return{...r,bad:true,h:'Срок цели прошёл',x:`Цель была на ${DS(e)}, пройдено ${done.length} из ${plur(act.length,'точки','точек','точек')}.`};
 if(late.length)return{...r,bad:true,h:'Есть отставание',x:`${late.length===1?'Прошёл срок точки':'Прошёл срок у точек'}: ${late.map(p=>`«${p.k.n||'Точка '+p.i}»`).join(', ')}.`};
 if(slow.length)return{...r,bad:true,h:'Темп ниже плана',x:slow.map(p=>`«${p.k.n||'Точка '+p.i}»: сделано ${Math.round(p.part*100)}%, а времени до срока прошло ${Math.round(p.exp*100)}%`).join('. ')+'.'};
 if(!act.some(p=>p.has))return{...r,h:'Движение ещё не отмечено',x:'Запишите, сколько уже сделано по ближайшей точке, и статус начнёт считаться.'};
 return{...r,h:'Отставания не видно',x:act.some(p=>p.st==='nodata')?'Часть точек без числа или срока, по ним сказать нельзя.':'Ни у одной точки срок не прошёл, темп не ниже плана.'}}

/* ---------- предложения системы: правило → основание → что изменится ---------- */
const kn=p=>p.k.n||'Точка '+p.i;
function proposals(P){const g=G(),t0=now(),o=[],e=endD(),K=g.kpi.length,near=P.find(p=>p.near),seg=near?near.i-1:K,add=(r,id,x)=>o.push({key:`x${r}:${id}`,...x});
 if(!g.dq.all&&!K){add('m','goal',{t:'Постройте карту до конца',w:'Цель названа, но нет дел и точек. Без них не видно, как вы движетесь.',go:['dlg','','Ответить на вопросы']});return o}
 P.forEach(p=>{if(p.st!=='late')return;const n=days(p.d,t0),to=new Date(+t0+Math.max(7,n)*DAY),ti=g.trig.findIndex(t=>!t.on&&t.k!=='+'&&t.a&&sg(+t.p)<p.i&&backI(t)>=p.i);
  add('l',p.k.id,{t:`Назначьте новый срок точке «${kn(p)}»`,w:`Срок был ${DS(p.d)}, ${when(p.d)}. ${p.has?`Отмечено ${p.fact}${p.need===null?'':' из '+p.need}`:'Отметок о сделанном нет: если точка уже пройдена, сначала запишите это'}.${ti>=0?` К этому отрезку у вас готов запасной путь: «${g.trig[ti].a}».`:''}`,date:to,set:['kpi',p.i],min:t0,alt:ti,fact:p.has||p.need===null?0:p.i})});
 P.forEach(p=>{if(p.st!=='slow')return;const el=days(p.prev,t0),al=days(p.prev,p.d),f=p.part>0?new Date(+p.prev+el/p.part*DAY):null,far=f&&days(t0,f)>1095,w=`С ${DS(p.prev)} прошло ${el} из ${plur(al,'дня','дней','дней')}, сделано ${p.fact} из ${p.need}.`;
  add('s',p.k.id,f&&!far?{t:`Сверьте срок точки «${kn(p)}» с темпом`,w:`${w} Если темп не изменится, ${p.need} будет к ${DS(f)}, а срок стоит ${DS(p.d)}.`,date:f,set:['kpi',p.i],min:t0,go:['edit','a'+(p.i-1),'Изменить действие']}:{t:`Пересмотрите действие к точке «${kn(p)}»`,w:`${w} Таким темпом к сроку не прийти.`,go:['edit','a'+(p.i-1),'Изменить действие']})});
 if(e&&e<t0&&P.some(p=>!p.skip&&!p.done))add('e','goal',{t:'Назначьте цели новый срок',w:`Срок цели был ${DS(e)}, ${when(e)}. Пройдены не все точки.`,date:new Date(Math.max(+t0+30*DAY,...P.filter(p=>p.d&&!p.skip).map(p=>+p.d))),set:['goal'],min:t0});
 const live=P.filter(p=>!p.skip&&p.d),over=live.filter(p=>e&&p.d>e).sort((a,c)=>c.d-a.d)[0];
 if(over)add('o','goal',{t:'Точка стоит позже самой цели',w:`«${kn(over)}» назначена на ${DS(over.d)}, а цель на ${DS(e)}. Можно сдвинуть цель до этой точки или поправить точку.`,date:over.d,set:['goal'],min:over.d,go:['edit','n'+over.i,'Поправить точку']});
 for(let j=1;j<live.length;j++)if(live[j].d<live[j-1].d&&!live[j].done){const a=live[j-1],c=live[j];add('o',c.k.id,{t:`Проверьте порядок: «${kn(a)}» и «${kn(c)}»`,w:`Точка ${a.i} назначена на ${DS(a.d)}, а следующая за ней точка ${c.i} раньше, на ${DS(c.d)}.`,go:['edit','n'+c.i,'Поправить сроки']});break}
 if(near&&near.st!=='nodata'&&!(near.st==='late'&&!near.has)&&(!near.has||near.mark&&days(near.mark,t0)>=per()||!near.mark))add('f',near.k.id,{t:`Отметьте, сколько сделано: «${kn(near)}»`,w:near.mark?`Последняя отметка ${DS(near.mark)}, ${when(near.mark)}. Отмечаем раз в ${FRN[g.freq]||'неделю'}.`:near.has?`Сейчас записано ${near.fact} из ${near.need}, но неизвестно, когда это было отмечено.`:'По ближайшей точке ещё нет ни одной отметки, поэтому темп посчитать нельзя.',fact:near.i});
 g.trig.forEach((t,i)=>{if(t.on||!t.t)return;const s=sg(+t.p),pl=s===seg?'на отрезке, по которому вы идёте сейчас':`на отрезке к точке «${nm(nid(s+1))}»`;
  if(!t.a)add('t',t.id,{t:`Придумайте, что делать, если «${cut(t.t,80)}»`,w:`${t.k==='+'?'Шанс':'Риск'} стоит ${pl}, запасного пути у него нет.`,go:['trig','t'+i,'Описать путь']});
  else if(s>=seg&&s<=seg+1&&(lackP(t).length||!t.prep.length&&!t.pok))add('t',t.id,{t:`Подготовьте запасной путь «${cut(t.a,80)}»`,w:`Он может понадобиться ${pl}. ${lackP(t).length?`Нет плана, откуда взять: ${lackP(t).map(x=>x.t.toLowerCase()).join(', ')}`:'Какие ресурсы для него нужны, вы ещё не отметили'}.`,go:['trig','t'+i,'Подготовить']})});
 if(near){const r=g.res.filter(x=>+x.sg===seg&&x.h!=='есть'&&!x.p);if(r.length)add('r',r[0].id,{t:`Решите, откуда взять: ${r.map(x=>x.t.toLowerCase()).join(', ')}`,w:`Это нужно для дела «${cut(nm('a'+seg),80)}», которым вы заняты сейчас. Плана по ${r.length===1?'этому ресурсу':'этим ресурсам'} нет.`,go:['edit','a'+seg,'Дополнить']})}
 const ms=[];if(!g.s.T)ms.push('срок цели');if(!g.s.M)ms.push('как поймёте, что цель достигнута');P.filter(p=>!p.skip&&!p.done).forEach(p=>{const a=[p.need===null?'числа':'',p.d?'':'срока'].filter(Boolean);if(a.length)ms.push(`у точки «${kn(p)}» нет ${a.join(' и ')}`)});
 const fi=P.find(p=>!p.skip&&!p.done&&(p.need===null||!p.d));if(ms.length)add('m','goal',{t:'Дополните цель, чтобы движение было видно',w:`Не хватает: ${ms.slice(0,4).join('; ')}${ms.length>4?` и ещё ${ms.length-4}`:''}.`,go:['edit',fi?'n'+fi.i:'','Дополнить']});
 if(!g.trig.length&&K)add('n','goal',{t:'Добавьте хотя бы один возможный поворот',w:'На карте нет ни рисков, ни шансов, поэтому запасных путей тоже нет.',go:['trig','','Добавить поворот']});
 if(!g.xp||!g.lf)add('h','goal',{t:'Свяжите цель с целью повыше',w:`Не задано: ${[g.xp?'':'экспертная цель',g.lf?'':'цель жизни'].filter(Boolean).join(' и ')}. Без этого не видно, ради чего эта цель.`,go:['q',g.xp?'lf':'xp','Ответить']});
 const low=s=>String(s||'').trim().toLowerCase(),tw=X.paths.map(p=>p.map).find(m=>m!==g&&m.s.t&&low(m.role)&&low(m.role)===low(g.role)&&low(m.xp)&&low(g.xp)&&low(m.xp)!==low(g.xp));
 if(tw)add('d','goal',{t:`Сверьте цели образа «${cut(g.role,60)}»`,w:`Здесь экспертная цель «${cut(g.xp,90)}», а у цели «${cut(tw.s.S||tw.s.t,60)}» она записана как «${cut(tw.xp,90)}». Возможно, это одно и то же разными словами, а возможно, образ тянет в две стороны.`,go:['q','xp','Поправить']});
 return o}

/* ---------- блоки страницы ---------- */
const mk=p=>{const d='M12 3 21 12l-9 9-9-9z',c=p.st==='done'?'c':'f',big=p.near||p.st==='done';return `<svg class="mp-ic" viewBox="-2 -2 28 28" aria-hidden="true"><path class="${c}" transform="${big?`translate(${p.i%2?'1.4 1.4':'-1.4 1.4'})`:'translate(12 12) scale(.6) translate(-12 -12)'}" d="${d}"/><path class="l" d="${d}"${p.skip?' stroke-dasharray="2.5 3"':''}/>${p.st==='done'?'<path class="l" d="m8 12 3 3 5-6"/>':p.st==='late'||p.st==='slow'?'<path class="l" d="M12 8v5M12 16v.2"/>':''}</svg>`};
const bar=v=>`<span class="mp-pr" aria-hidden="true">${[...Array(10)].map((_,i)=>`<i class="${v*10>i+.001?'y':''}"></i>`).join('')}</span>`;
const row=(l,v,i)=>`<li class="mg-row">${ic(i)}<span><span class="sm mut">${l}</span><b>${v?esc(v):none}</b></span></li>`;
function descr(){const g=G(),s=g.s;return `<section class="mg-1"><div class="mp-r mp-top"><h2>Описание цели</h2>${b('go','Изменить','','data-v="edit"')}</div>
 <p class="mg-goal">${esc(goalName())}</p><ul class="mg-rows">${row('Срок',day(s.T)?DS(endD())+(sh(last())?`, было ${DS(day(s.T))}`:''):'','way')}${row('Как поймёте, что достигли',s.M,'point')}${row('Достижимо ли, по вашей оценке',s.A,'star')}</ul>
 <details${S.full?' open':''} data-gd="full"><summary><b>Откуда эта цель и где вы сейчас</b></summary><ul class="mg-rows">${row('Цель жизни',g.lf,'life')}${row('Экспертная цель, часть жизненной',g.xp,'star')}${row('Образ, работает на экспертную цель',g.role,'person')}${s.R&&s.R!==g.xp?row('Зачем это вам',s.R,'talk'):''}${row('Где вы сейчас',g.start,'way')}</ul></details></section>`}
function kpis(P){return `<section class="mg-2"><h2>Показатели</h2>${P.length?`<ol class="mg-list">${P.map(p=>{const op=S.open===p.k.id||p.near&&p.need!==null;
  return `<li class="${p.near?'near':''}" data-gk="${p.i}">${mk(p)}<div><div class="mg-t"><b>${p.i}. ${esc(kn(p))}</b><span class="sm${p.st==='late'||p.st==='slow'?' mp-minus':' mut'}">${stw(p)}</span></div>
  <p class="sm mut">${p.skip?'Идём запасным путём, эта точка не нужна.':`${p.need===null?'Нужное число не задано':p.has?`Сделано ${p.fact} из ${p.need}`:`Нужно ${p.need}`}. ${p.d?`Срок: ${DS(p.d)}`:'Срок не задан'}${p.d&&!p.done?`, ${when(p.d)}`:''}${p.k.h==='гипотеза'?'. Число пока гипотеза':''}.${p.mark?` Отмечено ${DS(p.mark)}.`:''}`}</p>
  ${!p.skip&&p.need!==null&&p.has?bar(p.part):''}
  ${p.skip?'':p.need===null?`<div class="mp-r">${b('go','Задать число','',`data-v="edit" data-s="n${p.i}"`)}</div>`:op?`<div class="mg-f"><label for="mg-n${p.i}">Сколько сделано<input id="mg-n${p.i}" type="number" inputmode="decimal" min="0" step="any" value="${p.has?p.fact:''}" placeholder="из ${p.need}"></label>${b('fact','Записать',p.near?'p':'',`data-v="${p.i}"`)}</div>`:`<div class="mp-r">${b('openk','Отметить факт','',`data-v="${p.k.id}"`)}</div>`}</div></li>`}).join('')}</ol>
  <label class="mg-fr" for="mg-fr">Проверять движение раз в<select id="mg-fr">${Object.keys(FR).map(k=>`<option value="${k}"${G().freq===k?' selected':''}>${FRN[k]}</option>`).join('')}</select></label>`:`<p class="mut">Показателей пока нет. Они появятся из точек на карте пути.</p>${b('go','Добавить точки','',`data-v="${G().dq.all?'edit':'dlg'}"`)}`}</section>`}
function status(P,m){const f=m.done.length,all=m.act.length,e=m.e;return `<section class="mg-3"><h2>Статус движения</h2><p class="mg-st${m.bad?' bad':''}">${m.h}</p><p>${esc(m.x)}</p>
 ${P.length?`<ol class="mg-steps${P.length>6?' many':''}" aria-label="Точки пути">${P.map(p=>`<li><span class="sr">${esc(kn(p))}: ${stw(p)}</span>${mk(p)}</li>`).join('')}<li><span class="sr">Цель</span>${ic('goal')}</li></ol>
 <ul class="mg-facts"><li><span class="sm mut">Пройдено</span><b>${f} из ${all}</b></li>${m.near?`<li><span class="sm mut">Ближайшая точка</span><b>${esc(kn(m.near))}</b><span class="sm">${m.near.d?`${DS(m.near.d)}, ${when(m.near.d)}`:'срок не задан'}</span></li>`:''}<li><span class="sm mut">До цели</span><b>${e?e<now()?'срок прошёл':nd(days(now(),e)):'срок не задан'}</b>${e?`<span class="sm">${DS(e)}</span>`:''}</li></ul>`:''}</section>`}
function sugg(P){const all=proposals(P),v=all.filter(x=>!hidden(x.key)),h=all.length-v.length,l=S.more?v:v.slice(0,3);S.list=all;
 return `<section class="mg-4"><h2>Предложения системы</h2><p class="sm mut">Считаются по вашим датам, числам и ответам. Карта меняется только после вашего согласия.</p>
 ${S.undo&&S.undo.p===X.paths[X.i]?`<div class="mp-guide" role="status"><p style="margin:0 0 8px"><b>Принято.</b> ${esc(S.undo.t)}</p>${b('undo','Отменить')}</div>`:''}
 ${l.length?`<ol class="mg-sg">${l.map(x=>{const i=all.indexOf(x);return `<li data-key="${x.key}"><h3>${esc(x.t)}</h3><p class="sm"><b>Почему:</b> ${esc(x.w)}</p>
  ${x.date?`<div class="mg-f"><label for="mg-d${i}">${x.set[0]==='goal'?'Новый срок цели':'Новый срок точки'}<input id="mg-d${i}" type="date" min="${ymd(x.min)}" value="${ymd(x.date)}"></label>${b('take','Принять','p',`data-v="${i}"`)}</div>`:''}
  <div class="mp-r">${x.fact?b('tofact','Отметить',x.date?'':'p',`data-v="${x.fact}"`):''}${x.alt>=0?b('toalt','Посмотреть запасной путь','',`data-v="${x.alt}"`):''}${x.go?b('go',x.go[2],x.date?'':'p',`data-v="${x.go[0]}" data-s="${x.go[1]}"`):''}${b('later','Не сейчас','',`data-v="${x.key}"`)}</div></li>`}).join('')}</ol>`:`<p>${h?'Новых предложений нет.':'Сейчас менять ничего не нужно: противоречий в сроках и просрочек нет.'}</p>`}
 ${v.length>3?`<div class="mp-r">${b('more',S.more?'Показать главные':`Показать ещё ${v.length-3}`)}</div>`:''}${h?`<div class="mp-r mg-h"><span class="sm mut">Отложено на ${FRN[G().freq]||'неделю'}: ${h}</span>${b('back','Вернуть')}</div>`:''}</section>`}
function alts(){const g=G(),e=endD(),way=[];for(let i=0;i<last();i++){const t=altOn(i);if(t>=0){if(way[way.length-1]!==g.trig[t].a)way.push(g.trig[t].a||g.trig[t].t)}else if(g.gaps[i]?.t)way.push(g.gaps[i].t)}
 const li=(l,v)=>v?`<li><span class="sm mut">${l}</span><span>${v}</span></li>`:'';
 return `<section class="mg-5"><div class="mp-r mp-top"><h2>Альтернативные пути</h2>${g.kpi.length?b('go','Добавить','','data-v="trig"'):''}</div>${way.length?`<p><span class="sm mut">Сейчас основной путь</span><br>${way.map(esc).join(' <span aria-hidden="true">→</span><span class="sr">, затем</span> ')}</p>`:''}
 ${g.trig.length?`<ol class="mg-list">${g.trig.map((t,i)=>{const s=sg(+t.p),to=backI(t),dd=+t.dd||0,old=[];for(let j=s;j<to;j++)if(g.gaps[j]?.t)old.push(g.gaps[j].t);const as=S.ask===t.id,lt=LT[i%12];
  return `<li data-gt="${i}">${ic('trig')}<div><div class="mg-t"><b>${lt}. ${esc(t.a||'Путь ещё не описан')}</b><span class="sm ${t.on?'mp-plus':'mut'}">${t.on?'основной путь':'запасной'}</span></div>
  <ul class="mg-cmp">${li(t.k==='+'?'Если появится шанс':'Если случится',esc(t.t||'событие не описано'))}${li('Вместо',old.map(esc).join('; '))}${li('Возвращаемся',`«${esc(nm(nid(to)))}»`)}${li('Срок цели',dd?`${dn(dd)}${e?t.on?`, сейчас ${DS(e)}`:`, станет ${DS(new Date(+e+dd*DAY))}`:''}`:'не меняется')}${li('Деньги',t.m!==''&&t.m!=null?`${esc(t.m)} тыс. ₽`:'')}${li('Готовность',esc(rd(t)))}</ul>
  ${as?`<div class="mp-ask"><p><b>${t.k==='+'?'Шанс появился':'Это случилось'}. Согласуем изменения?</b></p><p>${t.a?`Путь «${esc(t.a)}» станет основным${dd?`, срок цели сдвинется: ${dn(dd)}`:', срок цели не изменится'}. Прежний путь сохранится, к нему можно вернуться.`:'Сначала опишите, что делаете теперь.'}</p><div class="mp-r">${t.a?b('fok','Согласовать, сделать основным','p',`data-v="${i}"`):b('go','Описать путь','p',`data-v="trig" data-s="t${i}"`)}${b('fno','Остаться на прежнем')}</div></div>`
  :`<div class="mp-r">${t.on?b('foff','Вернуть прежний путь','',`data-v="${i}"`):b('fire','Это случилось','',`data-v="${t.id}"`)}${b('go','Изменить','',`data-v="trig" data-s="t${i}"`)}</div>`}</div></li>`}).join('')}</ol>`:'<p class="mut">Запасных путей пока нет. Они появятся из поворотов: что может измениться и что вы тогда сделаете.</p>'}</section>`}

const named=()=>X.paths.map((p,i)=>[p,i]).filter(([p])=>p.map.s.t);
function overview(L,cur){const low=s=>String(s||'').trim(),gr=[];L.forEach(([p,i])=>{const k=low(p.map.lf)+'\n'+low(p.map.xp);let q=gr.find(x=>x.k===k);if(!q)gr.push(q={k,lf:low(p.map.lf),xp:low(p.map.xp),l:[]});q.l.push([p,i])});
 return `${L.length>1?gr.map(q=>`<div class="mg-gr"><p class="sm"><span class="mut">Цель жизни:</span> ${q.lf?esc(cut(q.lf,120)):none}<br><span class="mut">Экспертная цель:</span> ${q.xp?esc(cut(q.xp,120)):none}</p><div class="mg-cards">${q.l.map(([p,i])=>M.at(i,()=>{const m=motion(points()),e=m.e;return `<button type="button" class="mp-b mg-card" data-ga="pick" data-v="${i}" aria-pressed="${p===cur}"><b>${esc(cut(goalName(),90))}</b><span class="sm${m.bad?' mp-minus':''}">${m.h}</span><span class="sm">${m.act.length?`пройдено ${m.done.length} из ${m.act.length}, `:''}${e?DS(e):'срок не задан'}</span></button>`})).join('')}</div></div>`).join(''):''}`}
const free=()=>X.goals.length?`<section class="mg-free"><h2>Цели без карты</h2><p class="sm mut">Вы назвали их раньше, в «Разговоре» или анкете. Постройте путь, и здесь появятся показатели и статус.</p><ul class="mg-rows">${X.goals.map(x=>`<li class="mg-row">${ic('goal')}<span><b>${esc(x.t)}</b><span class="sm mut">${[x.M&&'как измерить: '+x.M,x.T&&'срок: '+x.T].filter(Boolean).map(esc).join('; ')||'число и срок не заданы'}</span></span>${b('build','Построить путь','',`data-v="${esc(x.id)}"`)}</li>`).join('')}</ul></section>`:'';
const saveT=()=>X.save==='conflict'?`<span class="mp-st bad">Карту изменили в другом окне.</span> ${b('reload','Открыть свежую')}`:X.saveErr?`<span class="mp-st bad">${esc(X.saveErr)}</span> ${b('retry','Сохранить ещё раз')}`:`<span class="mp-st">${X.busy||X.dirty?'Сохраняю…':'Сохранено'}</span>`;

function draw(){const el=S.el;if(!el||!S.on)return;const box=h=>{el.innerHTML=`<div class="mg"><section>${h}</section></div>`};
 if(X.st==='load'){el.innerHTML='<p class="mut">Открываю ваши цели…</p>';return}
 if(X.st==='old')return box('<h2>Цели</h2><p>Эта страница заработает, когда на сервер кабинета поставят пакет «мой-путь». Остальной кабинет работает как раньше.</p>');
 if(X.st==='err')return box(`<h2>Цели</h2><p class="err">${esc(X.err)}</p>${b('reload','Попробовать ещё раз')}`);
 if(X.st!=='ready'){el.innerHTML='';return}
 if(!X.consent)return box(`<h2>Цели</h2><p>Здесь будут ваши цели, показатели и движение по ним. Чтобы их записывать, кабинету нужно ваше согласие. Его дают один раз в «Моём пути».</p>${b('way','Открыть «Мой путь»','p')}`);
 const L=named();if(!L.length){el.innerHTML=`<div class="mg"><section><h2>Целей пока нет</h2><p>Назовите цель в «Моём пути» и ответьте на несколько вопросов. Показатели, статус движения и альтернативные пути появятся здесь сами, второй раз вводить ничего не придётся.</p>${b('way','Назвать цель','p')}</section>${free()}</div>`;return}
 if(!L.some(([p])=>p===S.p))S.p=(L.find(([,i])=>i===X.i)||L[0])[0];
 const i=X.paths.indexOf(S.p);
 M.at(i,()=>{const P=points(),m=motion(P);el.innerHTML=`<div class="mg"><div class="mp-r mp-top"><h2 class="mg-h1">${L.length>1?'Ваши цели':'Ваша цель'}</h2><span class="mp-r"><span id="mg-save" class="mp-r" role="status">${saveT()}</span>${X.paths.length<10?b('new','Новая цель'):''}</span></div>${overview(L,S.p)}<div class="mg-2c"><div>${descr()}${kpis(P)}${alts()}</div><div>${status(P,m)}${sugg(P)}</div></div>${free()}</div>`})}
function hook(full){if(!S.on)return;const e=document.getElementById('mg-save');if(full||!e||X.st!=='ready')draw();else e.innerHTML=saveT()}

/* ---------- действия ---------- */
const cur=()=>X.paths.indexOf(S.p),jump=(q,f)=>{const e=S.el.querySelector(q);if(!e)return;e.scrollIntoView?.({block:'center',behavior:'smooth'});if(f)e.querySelector(f)?.focus({preventScroll:true})};
/* любая правка: снять копию для отмены, изменить карту, сохранить общей очередью «Моего пути» */
function edit(fn,undoText){const p=S.p,was=JSON.stringify(p.map);M.at(cur(),()=>{fn(G());tidy();M.changed()});S.undo=undoText?{p,was,t:undoText}:null;draw()}
function toWay(view,sel){const i=S.p?cur():X.i;S.o.go('way');if(i>=0&&X.i!==i)A.path(i);
 if(view==='q'){A.ed(sel);return}if(!sel){A.view(view==='edit'&&!X.paths[X.i].map.dq.all&&!X.paths[X.i].map.kpi.length?'dlg':view);X.el.scrollIntoView?.({block:'start'});return}
 if(view==='trig')A.fed(sel.slice(1));else A.edit(sel)}
const B={
 pick:v=>{S.p=X.paths[+v];S.ask=S.open='';S.more=false;S.undo=null;draw();jump('.mg-2c')},
 go:(v,e)=>toWay(v,e.dataset.s||''),way:()=>S.o.go('way'),
 new:()=>{S.o.go('way');const i=X.paths.findIndex(p=>!p.map.s.t);if(i>=0)A.path(i);else A.new()},
 build:v=>{B.new();A.goal(v)},
 openk:v=>{S.open=v;draw();const e=S.el.querySelector('[data-gk] #mg-n'+(S.p.map.kpi.findIndex(k=>k.id===v)+1));e?.focus()},
 fact:v=>{const e=document.getElementById('mg-n'+v),n=num(e.value.trim()),k=S.p.map.kpi[+v-1];if(n===null||n<0){S.o.toast('Напишите число: сколько уже сделано');e.focus();return}
  const w=num(k.now)||0;edit(g=>{g.kpi[+v-1].now=n;setMark(k.id)},`«${k.n||'Точка '+v}»: было ${w}, стало ${n}.`);S.open='';draw();S.o.toast('Записано')},
 tofact:v=>{S.open=S.p.map.kpi[+v-1].id;draw();jump(`[data-gk="${v}"]`,'input')},toalt:v=>{S.ask=S.p.map.trig[+v].id;draw();jump(`[data-gt="${v}"]`)},
 take:v=>{const x=S.list[+v],e=document.getElementById('mg-d'+v),d=day(e.value);if(!d||d<x.min){S.o.toast('Выберите дату не раньше '+DS(x.min));e.focus();return}
  /* сдвиг от запасных путей уже учтён в показанной дате, в карту пишем дату без него */
  if(x.set[0]==='goal'){const w=M.at(cur(),endD);edit(g=>{const z=new Date(d);z.setDate(z.getDate()-sh(last()));g.s.T=ymd(z)},`Срок цели: было ${w?DS(w):'не задано'}, стало ${DS(d)}.`)}
  else{const i=x.set[1],w=M.at(cur(),()=>kd(i)),k=S.p.map.kpi[i-1];edit(g=>{const z=new Date(d);z.setDate(z.getDate()-sh(i));g.kpi[i-1].d=ymd(z)},`Срок точки «${k.n||'Точка '+i}»: было ${DS(w)}, стало ${DS(d)}.`)}
  S.o.toast('Принято, карта пути обновлена')},
 undo:()=>{const u=S.undo;if(!u)return;S.undo=null;M.at(X.paths.indexOf(u.p),()=>{u.p.map=M.norm(JSON.parse(u.was));M.changed()});draw();S.o.toast('Вернул как было')},
 later:v=>edit(g=>{g.dq[`${v}:${code(now())}`]='later'}),back:()=>edit(g=>{Object.keys(g.dq).forEach(k=>{if(/^x[a-z]:/.test(k))delete g.dq[k]})}),
 more:()=>{S.more=!S.more;draw()},
 fire:v=>{S.ask=v;draw()},fno:()=>{S.ask='';draw()},
 fok:v=>{S.ask='';const t=S.p.map.trig[+v];edit(g=>{g.trig[+v].on=true},`Основной путь теперь: «${t.a}».`);S.o.toast('Новый путь стал основным, сроки пересчитаны')},
 foff:v=>{edit(g=>{g.trig[+v].on=false},'Вернулись на прежний путь.');S.o.toast('Прежний путь снова основной')},
 retry:()=>M.flush(),reload:()=>{S.p=null;S.undo=null;M.load()}};
function bind(el){el.addEventListener('click',e=>{const t=e.target.closest?.('[data-ga]');if(t&&!t.disabled&&B[t.dataset.ga])B[t.dataset.ga](t.dataset.v,t)});
 el.addEventListener('keydown',e=>{const m=e.key==='Enter'&&/^mg-n(\d+)$/.exec(e.target.id||'');if(m){e.preventDefault();B.fact(m[1])}});
 el.addEventListener('change',e=>{if(e.target.id==='mg-fr'){const v=e.target.value;edit(g=>{g.freq=v})}});
 el.addEventListener('toggle',e=>{if(e.target.dataset?.gd==='full')S.full=e.target.open},true)}

window.MyGoals={
 open(el,o){if(S.el!==el){S.el=el;bind(el)}S.o=o;S.on=true;X.on=hook;const r=window.MyPath.open(o.way,o);draw();return r},
 leave(){S.on=false;S.undo=null;S.ask=S.open='';window.MyPath.leave()},
 drop(){Object.assign(S,{on:false,p:null,ask:'',open:'',more:false,full:false,undo:null,list:null});if(S.el)S.el.innerHTML=''},
 _:{points,motion,proposals}};
})();
