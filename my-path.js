/* «Мой путь»: диалог о цели и карта движения (PEJM). Перенос из симулятора 0.3:
   https://github.com/Mixarpark-Team/spatial-ecosystem/tree/main/my-world/pejm-simulyator
   Страница подключает блок так: MyPath.open(элемент, {api, token, toast, consentText, onConsent}); при выходе — MyPath.drop().
   Сервер: команды getMyPath, saveMyPath, dropMyPath (пакет «мой-путь» в Apps Script). Ответы человека в разметку идут только через esc(). */
(function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10).padEnd(8,'0');
const fresh=()=>({s:{t:'',S:'',M:'',A:'',R:'',T:''},start:'',all:'',role:'',bio:'',xp:'',lf:'',freq:'неделя',kpi:[],gaps:[],trig:[],res:[],dq:{},pct:0});
const X={el:null,o:null,st:'',err:'',paths:[],goals:[],me:{},consent:true,i:0,view:'dlg',sel:'',cur:'',draft:null,pause:false,ask:'',save:'',saveErr:'',dirty:false,busy:false,tm:0,gen:0,rec:null};
const C=()=>X.paths[X.i],G=()=>C().map;

/* ---------- даты и числа из живой речи ---------- */
const day=s=>{const d=s instanceof Date?s:new Date(String(s||'')+'T00:00');return isNaN(d)?null:d};
const now=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const D=s=>{const d=day(s);return d?d.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}):'срок не задан'};
const cut=(s,n=46)=>{s=String(s||'');return s.length>n?s.slice(0,n).replace(/\s+\S*$/,'')+'…':s};
const plur=(n,a,b,c)=>{const x=Math.abs(n)%100,y=x%10;return n+' '+(x>10&&x<20?c:y===1?a:y>1&&y<5?b:c)};
const MON=['январ','феврал','март','апрел','ма(?:[йяею]|ем)(?![а-яё])','июн','июл','август','сентябр','октябр','ноябр','декабр'];
function pd(t){t=String(t||'');let q=/(\d{1,2})\.(\d{1,2})\.(20\d\d)/.exec(t);
 if(q)return +q[2]>=1&&+q[2]<=12&&+q[1]>=1&&+q[1]<=new Date(+q[3],+q[2],0).getDate()?`${q[3]}-${q[2].padStart(2,'0')}-${q[1].padStart(2,'0')}`:'';
 const m=MON.findIndex(x=>new RegExp('(^|[^а-яё])'+x,'i').test(t));let y=+(t.match(/20\d\d/)||[])[0]||0;if(!y&&m<0)return '';const n=now();
 q=m>=0&&new RegExp('(\\d{1,2})\\s+'+MON[m],'i').exec(t);if(!y)y=n.getFullYear()+(m<n.getMonth()?1:0);
 const mm=m<0?12:m+1,last=new Date(y,mm,0).getDate();return `${y}-${String(mm).padStart(2,'0')}-${String(q?Math.min(+q[1]||last,last):last).padStart(2,'0')}`}
const nodate=t=>String(t||'').replace(new RegExp(`(?:\\s+(?:к|до))?\\s+(?:\\d{1,2}\\s+)?(?:${MON.join('|')})[а-яё]*(?:\\s+20\\d\\d)?(?:\\s+года)?`,'gi'),'').replace(/(?:\s+(?:к|до))?\s+\d{1,2}\.\d{1,2}\.20\d\d/g,'').replace(/\s+(?:к|до)\s+(?:концу\s+)?20\d\d(?:\s+года)?/gi,'').trim();
const nums=t=>[...nodate(t).matchAll(/\d+\s+[а-яё]+(?:\s+[а-яё]+)?/gi)].map(x=>x[0].replace(/\s+(до|к|за|и|в|на|по|от)$/i,'')).join(', ');

/* ---------- карта: места точек, запасные пути, сдвиг дат ---------- */
const RT=['Деньги','Связи','Компетенции','Спрос','Время','Другое'],HV=['нет','частично','есть'],PROD=['Гайд','PDF-журнал','Карта пути клиента (CJM)','Форма или опрос','Встреча на платформе','Курс или мастер-класс','Свой продукт'];
const PREP={Деньги:'Сколько отложить и откуда?',Связи:'С кем договориться заранее?',Компетенции:'Кто это сделает и умеет ли?',Спрос:'Кому предложите и как проверите интерес?',Время:'Где взять это время?',Другое:'Что ещё подготовить?'};
const LT='АБВГДЕЖЗИКЛМ',last=()=>G().kpi.length+1,nid=i=>i>=last()?'goal':'n'+i;
const span=()=>{const t0=now(),e=day(G().s.T)||new Date(+t0+180*864e5);return{t0,len:Math.max(30,(e-t0)/864e5),end:new Date(Math.max(+e,+t0+30*864e5))}};
function pos(){const m=span(),k=G().kpi,n=k.length+1,o=[0];k.forEach((x,i)=>{const d=day(x.d);o.push(Math.min(1-.05*(n-1-i),Math.max(o[i]+.05,d?(d-m.t0)/864e5/m.len:(i+1)/n)))});o.push(1);return o}
const sg=p=>{const o=pos();let i=0;while(i<o.length-2&&p/100>=o[i+1])i++;return i};
const backI=t=>{const s=sg(+t.p)+1,b=t.back==='goal'?last():t.back===''||t.back==null?s:+t.back;return Math.min(last(),Math.max(s,b))};
const altOn=i=>G().trig.findIndex(t=>t.on&&sg(+t.p)<=i&&backI(t)>i),skipN=i=>G().trig.some(t=>t.on&&sg(+t.p)+1<=i&&backI(t)>i),sh=i=>G().trig.filter(t=>t.on&&backI(t)<=i).reduce((s,t)=>s+(+t.dd||0),0);
const kd=i=>{const d=day(G().kpi[i-1]?.d);return d?new Date(+d+sh(i)*864e5):''},endD=()=>day(G().s.T)?new Date(+day(G().s.T)+sh(last())*864e5):'',dn=x=>`${x>0?'+':'−'}${plur(Math.abs(x),'день','дня','дней')}`;
const goalName=()=>G().s.S||G().s.t||'Цель';
const nm=id=>{const g=G(),i=+id.slice(1);return id==='goal'?goalName():id[0]==='n'?(i?g.kpi[i-1]?.n||'Точка '+i:'Сейчас'):id[0]==='a'?g.gaps[i]?.t||`Путь к точке «${nm(nid(i+1))}»`:g.trig[i]?.t||'Поворот'};
const lackP=t=>t.prep.filter(x=>x.h!=='есть'&&!x.p);
const rd=t=>!t.a?'запасной путь не описан':!(t.prep.length||t.pok)?'ресурсы ещё не обсудили':lackP(t).length?'не подготовлено: '+lackP(t).map(x=>x.t.toLowerCase()).join(', '):t.prep.some(x=>x.h!=='есть')?'план подготовки есть':'всё готово';

/* ---------- пиктограммы: заливка внизу, линия поверх ---------- */
const P={goal:['<path d="M6 4h12l-3 4 3 4H6z"/>','<path d="M6 21V4"/>','c','translate(1.4 1.4)'],way:['<path d="m3 19 6-10 4 6 3-4 5 8z"/>','','f',''],point:['<path d="M12 4 20 12l-8 8-8-8z"/>','','f','translate(1.4 -1.4)'],work:['<rect x="4" y="7" width="16" height="13" rx="2"/>','<path d="M9 7V4h6v3M4 12h16"/>','c','translate(1.4 1.4)'],trig:['<path d="M12 3 22 20H2z"/>','<path d="M12 9v5M12 17v.2"/>','c',''],talk:['<path d="M4 5h16v11H9l-5 4z"/>','','c','translate(-1.4 1.4)'],star:['<path d="m2 9 10-5 10 5-10 5z"/>','<path d="M6 11v5c3 2 9 2 12 0v-5"/>','f','translate(-1.4 1.4)'],life:['<path d="M3 11 12 4l9 7v9H3z"/>','<path d="M10 20v-6h4v6"/>','c','translate(12 12) scale(.68) translate(-12 -12)'],person:['<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0z"/>','','f','']};
const ic=n=>`<svg class="mp-ic" viewBox="-2 -2 28 28" aria-hidden="true"><g class="${P[n][2]}"${P[n][3]?` transform="${P[n][3]}"`:''}>${P[n][0]}</g><g class="l">${P[n][0]}${P[n][1]}</g></svg>`;

/* ---------- элементы ---------- */
const act=(a,t,c='',x='')=>`<button type="button" class="mp-b ${c}" data-pa="${a}" ${x}>${t}</button>`;
const get=p=>p.split('.').reduce((o,k)=>o?.[k],G());
function put(p,v){const a=p.split('.'),l=a.pop();let o=G();for(const k of a)o=o[k];o[l]=v}
const inp=(p,l,ph='',type='text',x='')=>`<label for="mp-${p}">${l}<input id="mp-${p}" data-pp="${p}" type="${type}" value="${esc(get(p))}" placeholder="${esc(ph)}" ${x}></label>`;
const dat=(p,l)=>`<label for="mp-${p}">${l}<input id="mp-${p}" data-pp="${p}" type="date" style="width:100%;font:16px Manrope,sans-serif;color:var(--ink);background:var(--bg);border:1px solid var(--ln);border-radius:10px;padding:9px 12px;min-height:45px" value="${esc(get(p))}"></label>`;
const area=(p,l,ph='')=>`<label for="mp-${p}">${l}<textarea id="mp-${p}" data-pp="${p}" placeholder="${esc(ph)}">${esc(get(p))}</textarea></label>`;
const selc=(p,l,o)=>`<label for="mp-${p}">${l}<select id="mp-${p}" data-pp="${p}" data-pr="1">${o.map(x=>{const [v,t]=Array.isArray(x)?x:[x,x];return `<option value="${esc(v)}"${String(get(p)??'')===String(v)?' selected':''}>${esc(t)}</option>`}).join('')}</select></label>`;

/* ---------- рисунок карты ---------- */
const near=(a,b,r)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,k=Math.min(r,l/2.2)/l;return[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]};
const seg=(a,b,x,ra=15,rb=15)=>{const p=near(a,b,ra),q=near(b,a,rb);return `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" ${x}/>`};
const L0=24,W0=420;
function chart(){const g=G(),o=pos(),n=last(),T=34,B=236,sel=X.sel,X0=p=>L0+(W0-2*L0)*p,N=o.map((p,i)=>[X0(p),B-(B-T)*i/n]);
 const at=p=>{const i=sg(p),k=Math.max(0,Math.min(1,(p/100-o[i])/((o[i+1]-o[i])||1)));return[N[i][0]+(N[i+1][0]-N[i][0])*k,N[i][1]+(N[i+1][1]-N[i][1])*k]};
 const tr=g.trig.map((t,i)=>{const a=at(+t.p),e=N[backI(t)],s=t.k==='+'?-1:1,d=34+(i%3)*9,q=[(a[0]+e[0])/2+s*d*.75,(a[1]+e[1])/2+s*d*.75];return{t,i,a,e,q:[Math.max(14,Math.min(W0-14,q[0])),Math.max(14,Math.min(B+18,q[1]))]}});
 let fl='',ln='',ol='',tx='',ht='';const dia=(p,r)=>`M${p[0]} ${p[1]-r}l${r} ${r}l${-r} ${r}l${-r} ${-r}z`,tri=(p,r)=>`M${p[0]} ${p[1]-r}l${r} ${r*1.7}h${-2*r}z`;
 const shp=(d,id,col,dx,dy)=>{const s=sel===id;fl+=`<path d="${d}" fill="var(${s?'--clay':col})" transform="translate(${dx} ${dy})"/>`;ol+=`<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="${s?3:1.6}" stroke-linejoin="round"/>`};
 const hit=(p,id,l)=>ht+=`<circle cx="${p[0]}" cy="${p[1]}" r="21" fill="transparent" role="button" tabindex="0" data-pa="sel" data-v="${id}" aria-label="${esc(l)}" aria-pressed="${sel===id}"/>`;
 const add=X.view==='trig'&&g.trig.length<12;
 for(let i=0;i<n;i++){const st=[N[i],...tr.filter(z=>sg(+z.t.p)===i).map(z=>z.a).sort((a,b)=>a[0]-b[0]),N[i+1]],s=sel==='a'+i;
  for(let j=0;j<st.length-1;j++){const of=tr.some(z=>z.t.on&&backI(z.t)>i&&(sg(+z.t.p)<i||(sg(+z.t.p)===i&&st[j][0]>=z.a[0]-.01)));ln+=seg(st[j],st[j+1],`stroke="var(${s?'--acc':'--ink'})" stroke-width="${s?6:of?1.4:2.6}"${of?' stroke-dasharray="2 5"':''} stroke-linecap="round"`,14,14)}
  ht=`<line x1="${N[i][0]}" y1="${N[i][1]}" x2="${N[i+1][0]}" y2="${N[i+1][1]}" stroke="transparent" stroke-width="26" role="button" tabindex="0" data-pa="${add?'putp':'sel'}" data-v="a${i}" aria-label="${add?'Поставить поворот: ':'Действие: '}${esc(nm('a'+i))}"/>`+ht}
 tr.forEach(z=>{const s=sel==='t'+z.i,x=`stroke="var(--${s||z.t.on?'acc':'mut'})" stroke-width="${z.t.on?3.4:s?3:1.8}"${z.t.on?'':' stroke-dasharray="7 5"'} stroke-linecap="round"`;ln+=seg(z.a,z.q,x,13,12)+seg(z.q,z.e,x,12,16);
  shp(`M${z.q[0]-9} ${z.q[1]-7}h18v14h-18z`,'t'+z.i,'--clay',2,-2);hit(z.q,'t'+z.i,'Запасной путь: '+(z.t.a||'не описан'));tx+=`<text x="${z.q[0]}" y="${z.q[1]+4}" text-anchor="middle" style="font-size:10px">${LT[z.i%12]}2</text>`});
 tr.forEach(z=>{shp(tri(z.a,11),'t'+z.i,'--clay',-2,2);hit(z.a,'t'+z.i,(z.t.k==='+'?'Шанс: ':'Риск: ')+(z.t.t||'не описан'));tx+=`<text x="${z.a[0]}" y="${z.a[1]+5}" text-anchor="middle" style="font-size:10px">${LT[z.i%12]}</text>`});
 N.forEach((p,i)=>{const id=nid(i);if(i===n){shp(`M${p[0]-2} ${p[1]-13}h20l-4 7 4 7h-20z`,id,'--clay',2,2);ol+=`<path d="M${p[0]-2} ${p[1]-13}v28" stroke="var(--ink)" stroke-width="1.8" fill="none" stroke-linecap="round"/>`}else{shp(dia(p,13),id,'--fill',[2,-2,2][i%3],[2,2,-2][i%3]);tx+=`<text x="${p[0]}" y="${p[1]+4}" text-anchor="middle">${i||'•'}</text>`}hit(p,id,nm(id))});
 const e=endD();
 return `<svg class="mp-svg" viewBox="0 0 ${W0} 276" role="group" aria-label="Карта пути: нажмите точку, действие или поворот"><line x1="8" x2="${W0-8}" y1="258" y2="258" stroke="var(--ln)"/>${fl}${ln}${ol}<g pointer-events="none">${tx}<text x="8" y="274">сегодня</text><text x="${W0-8}" y="274" text-anchor="end">${e?e.toLocaleDateString('ru-RU',{month:'long',year:'numeric'}):'срок не задан'}</text></g>${ht}</svg>
 <p class="sm mut">${add?'Нажмите на линию там, где что-то может измениться.':'Нажмите точку, отрезок или треугольник: текст о них подсветится.'} ${g.trig.some(t=>t.on)?'Толстая цветная линия показывает новый основной путь, мелкий пунктир показывает прежний.':g.trig.length?'Пунктир показывает запасной путь.':''}</p>`}

/* поворот случился: напомнить путь, согласовать, сделать основным */
function fire(i){const g=G(),t=g.trig[i],s=sg(+t.p),b=backI(t),dd=+t.dd||0,e=endD(),old=[];for(let j=s;j<b;j++)if(g.gaps[j]?.t)old.push(g.gaps[j].t);
 if(t.on)return `<p class="sm"><b class="mp-plus">Это теперь основной путь.</b> Прежний остался на карте мелким пунктиром.</p><div class="mp-r">${act('fno','Вернуть прежний путь','',`data-v="${i}"`)}</div>`;
 if(X.ask!==t.id)return `<p class="sm"><b>Подготовка:</b> <span data-prd="${i}">${esc(rd(t))}</span></p><div class="mp-r">${act('fire','Это случилось','',`data-v="${i}"`)}${X.view==='trig'?'':act('fed','Изменить','',`data-v="${i}"`)}</div>`;
 return `<div class="mp-ask"><p><b>${t.k==='+'?'Появился шанс':'Поворот случился'}: ${esc(t.t||'без названия')}</b></p>${t.a?`<p>Напоминаю путь, который вы подготовили. Согласуем изменения?</p><p><b>Теперь делаем:</b> ${esc(t.a)}</p>${old.length?`<p><b>Вместо:</b> ${old.map(esc).join('; ')}</p>`:''}<p><b>Возвращаемся:</b> ${esc(nm(nid(b)))}</p><p><b>Срок цели:</b> ${dd&&e?`${D(e)} → ${D(new Date(+e+dd*864e5))} (${dn(dd)})`:dd?dn(dd):'не меняется'}</p>${t.m!==''?`<p><b>Деньги:</b> ${esc(t.m)} тыс. ₽</p>`:''}<p><b>Подготовка:</b> ${esc(rd(t))}</p>`:'<p>Запасной путь ещё не описан. Напишите, что делаете, и он появится на карте.</p>'}<div class="mp-r">${t.a?act('fok','Согласовать, сделать основным','p',`data-v="${i}"`):''}${act('fed',t.a?'Поправить путь':'Описать путь','',`data-v="${i}"`)}${act('fno','Остаться на прежнем','',`data-v="${i}"`)}</div></div>`}

function route(){const g=G(),li=(id,icn,t,s,sub='')=>`<li class="mp-li${X.sel===id?' hit':''}" data-pn="${id}"><button type="button" class="mp-ln" data-pa="sel" data-v="${id}" aria-pressed="${X.sel===id}">${ic(icn)}<span><b>${t}</b>${s?`<span class="sm mut">${s}</span>`:''}</span></button>${X.sel===id&&sub?`<div class="mp-sub">${sub}</div>`:''}</li>`;let h='';
 for(let i=0;i<=last();i++){const id=nid(i),k=g.kpi[i-1];h+=i===0?li(id,'way','Сейчас',esc(cut(g.start,160)||'стартовая точка появится здесь')):id==='goal'?li(id,'goal',esc(goalName()),D(endD())):li(id,'point',`${i}. ${esc(k.n||'Точка')}${k.v!==''?': '+esc(k.v):''}`,skipN(i)?'пропускаем: идём новым путём':D(kd(i))+(k.h==='гипотеза'?', гипотеза':''),act('edit','Изменить','',`data-v="n${i}"`));
  if(i===last())break;const q=g.gaps[i],rs=g.res.filter(x=>+x.sg===i&&x.h!=='есть');
  if(q?.t||rs.length)h+=li('a'+i,'work',esc(q?.t||'Действие не описано'),[altOn(i)>=0?'прежний путь после поворота '+LT[altOn(i)%12]:'',q?.p?esc(q.p):'',rs.length?'не хватает: '+rs.map(x=>esc(x.t.toLowerCase())).join(', '):''].filter(Boolean).join('; '),act('edit','Изменить','',`data-v="a${i}"`));
  g.trig.map((t,j)=>[t,j]).filter(([t])=>sg(+t.p)===i).sort((a,b)=>a[0].p-b[0].p).forEach(([t,j])=>h+=li('t'+j,'trig',`${LT[j%12]}. <span class="${t.k==='+'?'mp-plus':'mp-minus'}">${t.k==='+'?'Шанс':'Риск'}:</span> ${esc(t.t||'не описан')}`,`${t.on?'<b class="mp-plus">Основной путь теперь:</b>':'Запасной путь:'} ${esc(t.a||'не описан')}. Возврат: ${esc(nm(nid(backI(t))))}${+t.dd?`, ${dn(+t.dd)}`:''}.`,fire(j)))}
 return `<ol class="mp-list">${h}</ol>`}
function mapView(){const g=G(),on=g.trig.filter(t=>t.on),row=(i,l,v)=>`<li class="mp-ln" style="cursor:default">${ic(i)}<span><span class="sm mut">${l}</span><b>${v?esc(v):'<span class="mut">ещё не задано</span>'}</b></span></li>`;
 return `<div class="mp-r mp-top"><h2 style="margin:0">Карта пути</h2><div class="mp-r">${C().id&&X.paths.every(p=>p.id)&&X.paths.length<10?act('new','Новая цель'):''}${X.view==='map'?'':`<span class="mp-mo">${act('toform',{dlg:'К вопросам',edit:'К полям',trig:'К поворотам'}[X.view])}</span>`}</div></div>${g.s.t?chart():'<p class="mut">Карта начнёт рисоваться, как только появится цель.</p>'}${on.length?`<p class="sm"><b>Основной путь изменён:</b> ${on.map(t=>esc(t.a||t.t)).join('; ')}. Новый срок цели: ${D(endD())}.</p>`:''}${g.s.t?route()+`<h3>Откуда эта цель</h3><ul class="mp-list">${row('life','Цель жизни',g.lf)}${row('star','Экспертная цель, часть жизненной',g.xp)}${row('person','Образ, работает на экспертную цель',g.role)}</ul>`:''}`}

/* ---------- диалог: три больших ответа, затем уточнения ---------- */
function QS(){const g=G(),o=[],K=g.kpi.length,q=(id,t,h,x)=>o.push({id,q:t,h,...x}),other=k=>[...new Set(X.paths.map(p=>p.map[k]).filter(v=>v&&v!==g[k]))].slice(0,3);
 q('goal','К какой цели вы идёте?','Скажите как другу: что получится, сколько и к какому сроку.',{e:'Провести 3 авторских тура по 8 человек до 30 июня 2027 года',v:g.s.t,pick:C().id?[]:X.goals.map(x=>[x.id,x.t]),on:v=>{const T=pd(v)||'',M=nums(v);g.s={...g.s,t:v,S:nodate(v),T:T||g.s.T,M:M||g.s.M}}});
 q('start','Какое у вас существующее положение?','Что уже сделано, что есть на руках, чего точно нет.',{e:'Маршрут пройден дважды, в канале 600 подписчиков, оплаченных мест пока нет',v:g.start,on:v=>g.start=v});
 q('all','Опишите всё, что нужно для достижения цели','В любом порядке. Каждое дело с новой строки или отдельным предложением. Пропустили что-то, добавите позже.',{e:'Договориться о жилье. Выпустить гайд. Собрать заявки. Провести туры',v:g.all,big:1,on:v=>{
  const l=v.split(/[\n;]+|\.\s+|\.$/).map(x=>x.trim().replace(/^(?:[-–•*]|\d+[.)])\s*/,'')).filter(Boolean),t=l.slice(0,12),oldG=g.gaps,oldK=g.kpi,tailG=g.gaps.slice(g.kpi.length);if(l.length>12)return 'Получилось больше 12 дел. Объедините мелкие: карта должна читаться с одного взгляда';
  const same=oldK.length===t.length&&t.every((x,i)=>oldG[i]?.t===x);g.all=v;if(same)return;
  g.gaps=t.map(x=>oldG.find(y=>y.t===x)||{id:uid(),t:x,p:''});g.kpi=t.map((x,i)=>{const j=oldG.findIndex(y=>y.t===x);return j>=0&&oldK[j]?oldK[j]:{id:uid(),n:'Готово: '+cut(x,34),v:1,now:0,d:'',h:'гипотеза',src:''}});if(tailG[0]?.t)g.gaps.push(tailG[0]);
  g.res=g.res.map(r=>{const w=oldG[r.sg]?.id,j=g.gaps.findIndex(y=>y.id===w);return j<0?null:{...r,sg:j}}).filter(Boolean);
  g.trig.forEach(x=>{if(x.back!=='goal'&&x.back!==''){const w=oldK[+x.back-1]?.id,j=g.kpi.findIndex(y=>y.id===w);x.back=j<0?'':j+1}})}});
 if(!g.dq.all)return o;
 if(!g.s.T||g.dq.T)q('T','К какому сроку вы хотите дойти?','Можно примерно: месяц и год.',{e:'к 30 июня 2027',v:g.s.T?D(g.s.T):'',on:v=>{const d=pd(v);if(!d)return 'Не вижу здесь срока. Напишите, например: к маю 2027';if(day(d)<=now())return 'Этот срок уже прошёл. Напишите будущую дату';g.s.T=d}});
 if(!g.s.M||g.dq.M)q('M','Как вы поймёте, что цель достигнута?','Одно-два числа.',{e:'3 тура, 24 оплаченных места',v:g.s.M,on:v=>{g.s.M=v}});
 if(!g.s.A||g.dq.A)q('A','Насколько это достижимо, по-вашему?','Оцениваете вы: достижимо ли и почему.',{e:'Да, если к февралю договорюсь о жилье',v:g.s.A,on:v=>{g.s.A=v}});
 for(let i=0;i<K;i++){const a=g.gaps[i],k=g.kpi[i];if(a?.t)q('k:'+a.id,`Как поймёте, что сделано: «${a.t}»?`,'Результат и срок.',{n:'a'+i,e:'10 заявок к 1 марта',v:k.src,on:v=>{const t=nodate(v),m=/\d+/.exec(t);k.src=v;k.d=pd(v)||k.d;if(m)k.v=+m[0];const w=t.replace(/\d+\s*/,'').trim();if(w)k.n=w[0].toUpperCase()+w.slice(1)}})}
 for(let i=0;i<K;i++){const a=g.gaps[i];if(a?.t)q('r:'+a.id,`Чего не хватает, чтобы сделать: «${a.t}»?`,'Выберите главное. Остальное добавите в «Точках и действиях».',{n:'a'+i,cv:g.res.find(x=>+x.sg===i&&x.h!=='есть')?.t??(g.dq['r:'+a.id]==='ok'?'':null),ch:[['','Всё есть'],...RT.map(x=>[x,x])],on:v=>{const r=g.res.find(x=>+x.sg===i&&x.h!=='есть');if(!v)g.res=g.res.filter(x=>+x.sg!==i||x.h==='есть');else if(r)r.t=v;else g.res.push({id:uid(),sg:i,t:v,h:'нет',p:''})}})}
 const tr=g.trig[0];q('w','Что может пойти не так по дороге?','Одно событие, самое вероятное.',{e:'За месяц меньше 10 заявок',v:tr?.t,n:tr?'t0':'',on:v=>{if(tr)tr.t=v;else g.trig.push({id:uid(),p:50,k:'−',t:v,a:'',back:'',dd:0,m:'',pok:false,on:false,prep:[]})}});
 if(tr){const o2=pos();q('wp','Где на пути это вероятнее всего?',tr.t,{n:'t0',cv:g.dq.wp==='ok'?'a'+sg(+tr.p):null,ch:[...Array(last())].map((_,i)=>['a'+i,cut(nm('a'+i))]),on:v=>{const i=+v.slice(1);tr.p=Math.max(1,Math.min(99,Math.round(50*(o2[i]+o2[i+1]))));tr.back=''}});
  q('wa','Что сделаете, если это случится?','Из ответа на карте появится запасной путь.',{n:'t0',e:'Предложить тур двум клубам',v:tr.a,on:v=>{tr.a=v}});
  q('wr','Какой ресурс подготовить к этому пути заранее?',tr.a||'Выберите главное, остальное добавите в «Поворотах».',{n:'t0',cv:tr.prep[0]?.t??(tr.pok?'':null),ch:[['','Всё есть'],...RT.map(x=>[x,x])],on:v=>{tr.pok=!v;if(!v)tr.prep=[];else if(!tr.prep.some(x=>x.t===v))tr.prep.push({t:v,h:'нет',p:''})}});
  const pr=tr.prep[0];if(pr&&pr.h!=='есть')q('wh',PREP[pr.t],`Подготовка к пути: ${tr.a||'запасной путь'}.`,{n:'t0',e:'Написать руководителям клубов до 1 февраля',v:pr.p,on:v=>{pr.p=v}})}
 q('rl','В каком образе вы идёте к этой цели?','Роль, в которой вас увидят на платформе.',{e:'Автор туров',v:g.role,has:[X.me.role,...other('role')],on:v=>{g.role=v}});
 q('bi','Как вы представляетесь незнакомому человеку?','Одной фразой.',{e:'Вожу авторские походы по Сибири для небольших групп',v:g.bio,has:[X.me.about,...other('bio')],on:v=>{g.bio=v}});
 q('xp','Частью какой экспертной цели это служит?','Кем вы хотите стать в своём деле, не только на платформе.',{e:'Стать известным автором маршрутов по Алтаю к концу 2027 года',v:g.xp,has:other('xp'),on:v=>{g.xp=v}});
 q('lf','А какой цели в жизни служит дело?','Целей в жизни может быть несколько, начните с одной.',{e:'Полгода жить в горах и полгода с семьёй в городе',v:g.lf,has:other('lf'),on:v=>{g.lf=v}});
 return o}
const pct=()=>{const g=G(),q=QS(),n=q.filter(x=>g.dq[x.id]==='ok').length;return Math.round(100*n/(g.dq.all?q.length:Math.max(24,q.length)))};
function curQ(q){const g=G();return q.find(x=>x.id===X.cur)||q.find(x=>!g.dq[x.id])}
function dlg(){const g=G(),q=QS(),c=curQ(q),later=q.filter(x=>g.dq[x.id]==='later'),done=q.filter(x=>g.dq[x.id]==='ok').reverse(),pc=pct();
 const val=x=>x.ch?(x.ch.find(z=>z[0]===x.cv)||['',''])[1]:x.v;
 const hist=`${later.length?`<h3>Отложено: ${later.length}</h3><div class="mp-r">${later.map(x=>act('ed',esc(cut(x.q,60)),'',`data-v="${x.id}"`)).join('')}</div>`:''}${done.length?`<details${X.pause||!c?' open':''}><summary><b>Ваши ответы: ${done.length}</b></summary><ul class="mp-list">${(X.allA?done:done.slice(0,4)).map(x=>`<li><button type="button" class="mp-ln" data-pa="ed" data-v="${x.id}">${ic('talk')}<span><span class="sm mut">${esc(cut(x.q,90))}</span><b>${esc(cut(val(x),120))}</b></span><span class="sm" style="flex:none">Изменить</span></button></li>`).join('')}</ul>${done.length>4&&!X.allA?act('all','Показать все ответы'):''}</details>`:''}`;
 const top=`<div class="mp-guide"><b class="sm">Карта заполнена на ${pc}%</b><div class="mp-pr" aria-hidden="true">${[...Array(10)].map((_,i)=>`<i class="${pc>i*10?'y':''}"></i>`).join('')}</div><p>${!g.dq.all?'Сначала три больших ответа: цель, где вы сейчас и что нужно сделать. Дальше я спрашиваю по одному вопросу.':'Уточняю детали. Любой ответ можно изменить или отложить, проходить всё сразу не нужно.'}</p></div>`;
 if(X.pause||!c)return `${top}<h2>${c?'Остановились здесь':later.length?'Остались отложенные вопросы':'Карта собрана'}</h2><p>${c?`Ответы сохранены. В следующий раз начну с вопроса «${esc(c.q)}»`:'Посмотрите карту: в «Точках и действиях» можно поправить любое место, в «Поворотах» добавить запасные пути.'}</p><div class="mp-r">${c?act('go','Продолжить сейчас','p'):act('view','К поворотам','p','data-v="trig"')}</div>${hist}`;
 const has=(c.has||[]).filter(Boolean).filter(v=>v!==c.v),val0=X.draft??c.v??'';
 return `${top}<div data-q="${c.id}"><h2>${esc(c.q)}</h2><p class="mut">${esc(c.h)}</p>${c.ch?`<div class="mp-r">${c.ch.map(([v,l])=>act('ch',esc(l),'',`data-v="${esc(v)}" aria-pressed="${c.cv===v}"`)).join('')}</div>`
  :`<label for="mp-da">Ваш ответ<textarea id="mp-da"${c.big?' style="min-height:170px"':''}>${esc(val0)}</textarea></label><p class="sm mut" style="margin-top:6px">Например: ${esc(c.e)}</p>${has.length?`<div class="mp-r">${has.map(v=>act('use',esc(cut(v,100)),'',`data-v="${esc(v)}"`)).join('')}</div>`:''}${c.pick?.length&&!g.s.t?`<h3>Или продолжите цель, о которой уже рассказали</h3><div class="mp-r">${c.pick.map(([v,t])=>act('goal',esc(cut(t,90)),'',`data-v="${esc(v)}"`)).join('')}</div>`:''}`}
 <p class="err" id="mp-err" role="alert">${esc(X.err)}</p><div class="mp-r mp-nav">${c.ch?'':act('ok','Ответить','p')}${c.ch||!CAN_REC?'':act('mic',X.rec?(X.rec.wait?'Перевожу в текст…':'СТОП'):'Голосом','',`aria-pressed="${!!X.rec&&!X.rec.wait}"${X.rec?.wait?' disabled':''}`)}${['goal','start','all'].includes(c.id)||g.dq[c.id]==='ok'?'':act('later','Отложить')}${g.dq[c.id]?act('skip','Не менять'):act('stop','Продолжить потом')}</div></div>${hist}`}

/* ---------- правка карты ---------- */
const it=(id,h)=>`<div class="mp-it${X.sel===id?' hit':''}" data-pn="${id}">${h}</div>`;
function edit(){const g=G(),n=last();let h=`<h2>Точки и действия</h2><p>Действие ведёт к точке, точка показывает, что вы продвинулись.</p>${area('s.t','Цель своими словами')}<div class="mp-g2">${inp('s.M','Как поймёте, что достигли')}${dat('s.T','Срок цели')}</div>${area('s.A','Достижимо ли, по-вашему, и почему')}${area('start','Где вы сейчас')}`;
 for(let i=0;i<n;i++){const rs=g.res.map((r,j)=>[r,j]).filter(([r])=>+r.sg===i);if(!g.gaps[i])g.gaps[i]={id:uid(),t:'',p:''};
  h+=it('a'+i,`<h3 style="margin-top:0">Действие: ${esc(nm(nid(i)))} → ${esc(nm(nid(i+1)))}</h3>${area(`gaps.${i}.t`,'Что делаете')}${selc(`gaps.${i}.p`,'С помощью чего',[['','Без продукта'],...PROD])}${rs.map(([r,j])=>`<div class="mp-g3">${selc(`res.${j}.t`,'Ресурс',RT)}${selc(`res.${j}.h`,'Есть ли он',HV)}${act('del','Убрать ресурс','',`data-v="res.${j}"`)}</div>${inp(`res.${j}.p`,'Что сделаете, чтобы появился')}`).join('')}<div class="mp-r" style="margin-top:10px">${g.res.length<40?act('addr','Добавить ресурс','',`data-v="${i}"`):''}</div>`);
  if(i<n-1)h+=it('n'+(i+1),`<h3 style="margin-top:0">Точка ${i+1}</h3>${inp(`kpi.${i}.n`,'Что получится')}<div class="mp-g3">${inp(`kpi.${i}.now`,'Есть сейчас','0','number')}${inp(`kpi.${i}.v`,'Нужно','','number')}${dat(`kpi.${i}.d`,'Когда')}</div>${selc(`kpi.${i}.h`,'Насколько уверены',['гипотеза','знаю'])}<div class="mp-r" style="margin-top:10px">${act('del','Убрать точку и действие к ней','',`data-v="kpi.${i}"`)}</div>`)}
 return h+`<div class="mp-r mp-nav">${g.kpi.length<12?act('addk','Добавить точку','p'):''}</div>`}
function trig(){const g=G();return `<h2>Что может измениться по дороге?</h2><p>Нажмите на линию карты в нужном месте или добавьте поворот кнопкой. Напишите, что сделаете тогда, и подготовьте этот путь заранее.</p>${g.trig.map((k,i)=>{const s=sg(+k.p);return it('t'+i,`<h3 style="margin-top:0">${LT[i%12]}. ${k.k==='+'?'Шанс':'Риск'}</h3><div class="mp-g2">${selc(`trig.${i}.k`,'Это',[['−','Риск'],['+','Шанс']])}<label for="mp-trig.${i}.p">Где на пути<input type="range" min="1" max="99" id="mp-trig.${i}.p" data-pp="trig.${i}.p" value="${+k.p}"></label></div>${inp(`trig.${i}.t`,'Что случилось')}${inp(`trig.${i}.a`,'Что делаете тогда: запасной путь')}${selc(`trig.${i}.back`,'Где возвращаетесь',[['','В ближайшей точке'],...Array.from({length:last()-s},(_,j)=>{const id=nid(s+1+j);return[id==='goal'?'goal':s+1+j,cut(nm(id),90)]})])}<div class="mp-g2">${inp(`trig.${i}.dd`,'Сдвиг срока, дней','0','number')}${inp(`trig.${i}.m`,'Деньги на путь, тыс. ₽','','number')}</div>
 <p style="margin:14px 0 6px"><b class="sm">Какие ресурсы нужны, чтобы быть готовым к этому пути?</b></p><div class="mp-r">${act('prok','Всё есть','',`data-v="${i}" aria-pressed="${!!k.pok&&!k.prep.length}"`)}${RT.map(x=>act('prep',x,'',`data-v="${i}.${x}" aria-pressed="${k.prep.some(z=>z.t===x)}"`)).join('')}</div>${k.prep.map((x,j)=>`<div class="mp-g2">${selc(`trig.${i}.prep.${j}.h`,x.t+': есть ли',HV)}${inp(`trig.${i}.prep.${j}.p`,PREP[x.t])}</div>`).join('')}<div style="margin-top:12px">${fire(i)}</div><div class="mp-r" style="margin-top:8px">${act('del','Убрать поворот','',`data-v="trig.${i}"`)}</div>`)}).join('')}<div class="mp-r mp-nav">${g.trig.length<12?act('addt','Добавить поворот','p'):''}</div>`}

/* ---------- страница блока ---------- */
const CAN_REC=!!(typeof navigator!=='undefined'&&navigator.mediaDevices&&typeof MediaRecorder!=='undefined');
const stT=()=>X.saveErr?`<span class="mp-st bad">${esc(X.saveErr)}</span> ${act(X.save==='conflict'?'reload':'retry',X.save==='conflict'?'Открыть свежую':'Сохранить ещё раз')}`:`<span class="mp-st">${X.busy||X.dirty?(G().s.t?'Сохраняю…':'Сохранится после первого ответа'):C().id?'Сохранено':''}</span>`;
function render(top){const el=X.el;if(!el)return;X.on?.(1);
 if(X.st==='load'){el.innerHTML='<p class="mut">Открываю ваш путь…</p>';return}
 if(X.st==='old'){el.innerHTML='<div class="mp"><section><h2>Мой путь</h2><p>Эта вкладка заработает, когда на сервер кабинета поставят пакет «мой-путь». Остальной кабинет работает как раньше.</p></section></div>';return}
 if(X.st==='err'){el.innerHTML=`<p class="err">${esc(X.err)}</p>${act('reload','Попробовать ещё раз')}`;return}
 if(X.st!=='ready'){el.innerHTML='';return}
 if(!X.consent){el.innerHTML=`<div class="mp"><section><h2>Мой путь</h2><p>Здесь вы расскажете о цели, а система нарисует карту движения к ней. Чтобы записывать ответы, кабинету нужно ваше согласие. Его дают один раз, оно действует и для «Разговора».</p><div class="mp-guide"><p class="sm" style="margin:0">${esc(X.o.consentText||'')}</p></div><label class="mp-r" style="display:flex"><input type="checkbox" id="mp-cc" style="width:auto"> Согласен(на)</label><p class="err" role="alert">${esc(X.err)}</p>${act('agree','Дать согласие и продолжить','p',X.rec0?'disabled':'')}<p class="sm mut" style="margin-top:12px">Отозвать согласие можно в разделе «Моя среда» → «База», в блоке «Источники».</p></section></div>`;return}
 const V=[['dlg','Диалог'],['edit','Точки и действия'],['trig','Повороты'],['map','Карта пути']],many=X.paths.length>1,solo=X.view==='map';
 /* подкнопки раздела «Мой путь»: создание (диалог, точки, повороты) и выдача (карта); вид общий с подкнопками меню, .subs в index.html */
 el.innerHTML=`<div class="subs" role="group" aria-label="Мой путь">${V.map(([k,t])=>`<button type="button" class="chip" data-pa="view" data-v="${k}" aria-pressed="${X.view===k}"${k!=='dlg'&&!(k==='map'?G().s.t:G().dq.all)?' disabled':''}>${t}</button>`).join('')}</div>${many?`<div class="mp-r" style="margin-bottom:14px"><b class="sm">Ваши цели:</b>${X.paths.map((p,i)=>act('path',esc(cut(p.map.s.S||p.map.s.t||'Новая цель',40)),'',`data-v="${i}" aria-pressed="${i===X.i}"`)).join('')}</div>`:''}<div class="mp-r mp-sv"><span id="mp-save" class="mp-r" role="status">${stT()}</span></div><div class="mp${solo?' mp-solo':''}">${solo?'':`<section>${G().s.t?`<div class="mp-mo">${act('tomap','Показать карту')}</div>`:''}${{dlg,edit,trig}[X.view]()}${X.view==='edit'&&C().id?`<div class="mp-r mp-nav">${X.kill===C().id?`<span>Убрать карту «${esc(cut(goalName(),60))}»? В вашей таблице она останется с пометкой «убран».</span>${act('kill','Да, убрать')}${act('kill0','Оставить')}`:act('kill1','Убрать эту карту')}</div>`:''}</section>`}<aside id="mp-map" tabindex="-1">${mapView()}</aside></div>`;
 if(top)el.scrollIntoView?.({block:'start'})}
function live(){const m=document.getElementById('mp-map');if(m)m.innerHTML=mapView();mark();X.el.querySelectorAll('section [data-prd]').forEach(e=>{e.textContent=rd(G().trig[+e.dataset.prd])})}
function mark(){X.el.querySelectorAll('section [data-pn]').forEach(e=>e.classList.toggle('hit',e.dataset.pn===X.sel))}
function saveUI(){const e=document.getElementById('mp-save');if(e)e.innerHTML=stT();X.on?.(0)}

/* ---------- сохранение: одна отправка за раз, последняя версия побеждает только свою ---------- */
function changed(){X.dirty=true;C().dirty=true;clearTimeout(X.tm);X.tm=setTimeout(flush,1200);saveUI()}
async function flush(){clearTimeout(X.tm);if(X.busy||X.save==='conflict')return;const c=X.paths.find(p=>p.dirty&&p.map.s.t);if(!c){X.dirty=X.paths.some(p=>p.dirty);saveUI();return}
 const gen=X.gen;X.busy=true;c.dirty=false;X.saveErr='';X.save='';saveUI();
 const keep=X.i;X.i=X.paths.indexOf(c);c.map.pct=pct();X.i=keep;
 let r;try{r=await X.o.api('saveMyPath',X.o.token(),{id:c.id,goalId:c.goalId,rev:c.rev,map:JSON.parse(JSON.stringify(c.map))})}catch(e){r={ok:false,message:e.message}}
 if(gen!==X.gen)return;X.busy=false;
 if(r.ok){const first=!c.id;c.id=r.id;c.goalId=r.goalId;c.rev=r.rev;X.goals=X.goals.filter(g=>g.id!==r.goalId);X.dirty=X.paths.some(p=>p.dirty);if(X.dirty)X.tm=setTimeout(flush,300);if(first&&X.view==='dlg'&&!document.getElementById('mp-da')?.value)render();else saveUI();return}
 c.dirty=true;X.dirty=true;
 if(r.error==='no_consent'){X.consent=false;render();return}
 X.save=r.error==='conflict'?'conflict':'';X.saveErr=r.error==='conflict'?'Карту изменили в другом окне.':'Не сохранилось: '+(r.message||r.error||'кабинет не ответил')+'.';saveUI()}

/* ---------- ответ ---------- */
function answer(v){const g=G(),q=curQ(QS());if(!q)return;if(!q.ch){v=String(v).trim();if(!v){X.err='Напишите ответ или отложите вопрос';document.getElementById('mp-err').textContent=X.err;return}}
 const er=q.on(v);if(typeof er==='string'&&er&&!q.ch&&er!==v){X.err=er;X.draft=v;render();return}
 g.dq[q.id]='ok';X.err='';X.cur='';X.draft=null;const nx=curQ(QS());X.sel=nx?.n||'';changed();render();document.getElementById('mp-da')?.focus({preventScroll:true})}
function dropPoint(i){const g=G(),n=g.gaps[i]?.id;g.kpi.splice(i,1);g.gaps.splice(i,1);g.res=g.res.filter(r=>+r.sg!==i).map(r=>+r.sg>i?{...r,sg:r.sg-1}:r);g.trig.forEach(t=>{if(t.back!=='goal'&&t.back!==''){const b=+t.back;t.back=b===i+1?'':b>i+1?b-1:b}});if(n){delete g.dq['k:'+n];delete g.dq['r:'+n]}}
const newT=p=>({id:uid(),p,k:'−',t:'',a:'',back:'',dd:0,m:'',pok:false,on:false,prep:[]});
function jump(q){const e=X.el?.querySelector(q);e?.scrollIntoView?.({block:'start',behavior:'smooth'});e?.focus?.({preventScroll:true})}
function toSel(){setTimeout(()=>{const e=X.el?.querySelector(`section [data-pn="${X.sel}"]`);e?.scrollIntoView?.({block:'center',behavior:'smooth'});e?.querySelector?.('input[type=text],textarea')?.focus({preventScroll:true})},50)}
const A={
 ok:()=>answer(document.getElementById('mp-da').value),ch:v=>answer(v),use:v=>{X.draft=v;render();document.getElementById('mp-da')?.focus()},
 later:()=>{const q=curQ(QS());G().dq[q.id]='later';X.cur='';X.draft=null;X.err='';changed();render()},skip:()=>{X.cur='';X.draft=null;X.err='';render()},
 stop:()=>{X.pause=true;X.err='';render();if(X.dirty)flush()},go:()=>{X.pause=false;render()},ed:v=>{X.view='dlg';X.cur=v;X.pause=false;X.draft=null;X.err='';X.sel=QS().find(q=>q.id===v)?.n||'';render(1)},
 tomap:()=>jump('#mp-map'),toform:()=>jump('.mp>section'),all:()=>{X.allA=true;render()},
 view:v=>{X.view=v;X.err='';render()},sel:v=>{X.sel=X.sel===v?'':v;live();if(X.sel&&typeof innerWidth!=='undefined'&&innerWidth>880)X.el.querySelector(`section [data-pn="${X.sel}"]`)?.scrollIntoView?.({block:'nearest',behavior:'smooth'})},
 edit:v=>{X.view='edit';X.sel=v;render();toSel()},fed:v=>{X.view='trig';X.sel='t'+v;X.ask='';render();toSel()},
 fire:v=>{X.ask=G().trig[+v].id;X.sel='t'+v;render()},fok:v=>{G().trig[+v].on=true;X.ask='';changed();render();X.o.toast('Новый путь стал основным, сроки пересчитаны')},fno:v=>{const t=G().trig[+v];X.ask='';if(t.on){t.on=false;changed()}render()},
 putp:(v,b,e)=>{const i=+v.slice(1),o=pos(),s=b.closest('svg').getBoundingClientRect();let p=e.clientX&&s.width?100*((e.clientX-s.left)/s.width*W0-L0)/(W0-2*L0):50*(o[i]+o[i+1]);p=Math.round(Math.max(o[i]*100+1,Math.min(o[i+1]*100-1,p)));G().trig.push(newT(Math.max(1,Math.min(99,p))));X.sel='t'+(G().trig.length-1);changed();render();toSel()},
 addt:()=>{G().trig.push(newT(50));X.sel='t'+(G().trig.length-1);changed();render();toSel()},
 addk:()=>{const g=G();g.kpi.push({id:uid(),n:'',v:'',now:0,d:'',h:'гипотеза',src:''});if(!g.gaps[g.kpi.length-1])g.gaps[g.kpi.length-1]={id:uid(),t:'',p:''};X.sel='n'+g.kpi.length;changed();render();toSel()},
 addr:v=>{G().res.push({id:uid(),sg:+v,t:'Связи',h:'нет',p:''});changed();render()},
 del:v=>{const [k,i]=v.split('.');if(k==='kpi')dropPoint(+i);else G()[k].splice(+i,1);X.sel='';changed();render()},
 prep:v=>{const i=v.indexOf('.'),t=G().trig[+v.slice(0,i)],n=v.slice(i+1),j=t.prep.findIndex(x=>x.t===n);if(j<0)t.prep.push({t:n,h:'нет',p:''});else t.prep.splice(j,1);t.pok=false;changed();render()},
 prok:v=>{const t=G().trig[+v];t.pok=!(t.pok&&!t.prep.length);t.prep=[];changed();render()},
 goal:v=>{const x=X.goals.find(y=>y.id===v),g=G();if(!x)return;C().goalId=x.id;g.s={t:x.t,S:x.S||x.t,M:x.M,A:x.A,R:x.R,T:pd(x.T||x.t)};g.dq.goal='ok';X.draft=null;changed();render()},
 path:v=>{X.i=+v;X.allA=false;X.view=X.view==='map'&&G().s.t?'map':'dlg';X.sel=X.cur=X.ask=X.err='';X.draft=null;X.pause=false;render()},new:()=>{X.paths.push({id:'',goalId:'',rev:0,map:fresh()});A.path(X.paths.length-1)},
 kill1:()=>{X.kill=C().id;render()},kill0:()=>{X.kill='';render()},
 kill:async()=>{const c=C();if(X.busy)return X.o.toast('Подождите, карта сохраняется');let r;try{r=await X.o.api('dropMyPath',X.o.token(),c.id)}catch(e){r={ok:false,message:e.message}}if(!r.ok)return X.o.toast('Не получилось убрать: '+(r.message||r.error));X.kill='';X.paths=X.paths.filter(p=>p!==c);if(!X.paths.length)X.paths=[{id:'',goalId:'',rev:0,map:fresh()}];A.path(0)},
 retry:()=>flush(),reload:()=>load(),agree:async()=>{if(!document.getElementById('mp-cc')?.checked){X.err='Отметьте «Согласен(на)», чтобы продолжить';render();return}
  const gen=X.gen;X.err='';X.rec0=true;let r;render();try{r=await X.o.api('connectSource',X.o.token(),{type:'Мои загрузки',consent:true})}catch(e){r={ok:false,error:e.message}}if(gen!==X.gen)return;X.rec0=false;
  if(!r.ok){X.err='Согласие не сохранилось: '+(r.error||'попробуйте ещё раз');render();return}X.consent=true;X.o.onConsent?.();render();if(X.dirty)flush()},mic:()=>mic()};

/* голос: запись уходит на сервер, возвращается текстом в поле, человек проверяет и нажимает «Ответить» */
async function mic(){if(X.rec){if(X.rec.r?.state==='recording')X.rec.r.stop();return}
 X.draft=document.getElementById('mp-da')?.value||'';X.err='';const q=curQ(QS())?.id,gen=X.gen;let st;
 try{st=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){X.err='Микрофон не разрешён. Разрешите его в настройках сайта или ответьте текстом.';render();return}
 const ch=[],r=new MediaRecorder(st),me=X.rec={r,st};const tm=setTimeout(()=>{if(r.state==='recording')r.stop()},120000);
 r.ondataavailable=e=>{if(e.data?.size)ch.push(e.data)};
 r.onstop=async()=>{clearTimeout(tm);st.getTracks().forEach(t=>t.stop());if(gen!==X.gen||X.rec!==me)return;me.wait=true;X.draft=document.getElementById('mp-da')?.value??X.draft;render();let t='',er='';
  try{const b=new Blob(ch,{type:r.mimeType||'audio/webm'}),a=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(String(f.result).split(',')[1]);f.onerror=no;f.readAsDataURL(b)});
   const x=await X.o.api('transcribeHabitat',X.o.token(),{audio:a,mime:(b.type||'audio/webm').split(';')[0]});t=x.ok?String(x.text||'').trim():'';if(!x.ok)er=x.message||x.error||''}catch(e){er=e.message||''}
  if(gen!==X.gen)return;X.rec=null;const now1=document.getElementById('mp-da')?.value??X.draft??'';if(curQ(QS())?.id!==q){render();return}
  if(t){X.draft=(now1?now1+' ':'')+t;X.err=''}else{X.draft=now1;X.err='Голос не разобрал'+(er?': '+er:'')+'. Скажите ещё раз или ответьте текстом.'}render();document.getElementById('mp-da')?.focus()};
 r.start();render()}

/* ---------- загрузка ---------- */
function norm(m){const f=fresh(),x=Object.assign(f,m||{});x.s=Object.assign(fresh().s,m?.s||{});['kpi','gaps','trig','res'].forEach(k=>{x[k]=Array.isArray(x[k])?x[k]:[]});x.trig.forEach(t=>{t.prep=Array.isArray(t.prep)?t.prep:[]});x.dq=x.dq&&typeof x.dq==='object'?x.dq:{};return x}
async function load(){const gen=++X.gen;clearTimeout(X.tm);Object.assign(X,{st:'load',err:'',busy:false,dirty:false,save:'',saveErr:'',sel:'',cur:'',draft:null,ask:'',kill:'',rec0:false});render();
 let r;try{r=await X.o.api('getMyPath',X.o.token())}catch(e){r={ok:false,error:e.message}}
 if(gen!==X.gen)return null;
 if(!r.ok){X.st=r.error==='unknown_fn'?'old':'err';X.err='Путь не открылся: '+(r.message||r.error||'кабинет не ответил');render();return r}
 X.consent=r.consent!==false;X.goals=r.goals||[];X.me=r.me||{};X.empty=!(r.paths||[]).length;
 X.paths=(r.paths||[]).filter(p=>p.map).map(p=>({id:p.id,goalId:p.goalId,rev:p.rev,map:norm(p.map)}));if(!X.paths.length)X.paths=[{id:'',goalId:'',rev:0,map:fresh()}];X.i=Math.min(X.i,X.paths.length-1);X.st='ready';render();return r}

/* ---------- события: только внутри блока ---------- */
function bind(el){el.addEventListener('click',e=>{const b=e.target.closest?.('[data-pa]');if(b&&!b.disabled&&A[b.dataset.pa])A[b.dataset.pa](b.dataset.v,b,e)});
 el.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('svg [data-pa]')){e.preventDefault();A[e.target.dataset.pa](e.target.dataset.v,e.target,e)}else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&e.target.id==='mp-da')A.ok()});
 el.addEventListener('input',e=>{const t=e.target;if(t.id==='mp-da'){X.draft=t.value;return}const p=t.dataset?.pp;if(!p)return;put(p,t.type==='number'?(t.value===''?'':+t.value):t.type==='range'?+t.value:t.value);if(p==='s.t'){G().s.S=nodate(t.value)}const n=t.closest('section [data-pn]');if(n)X.sel=n.dataset.pn;changed();live()});
 el.addEventListener('change',e=>{const t=e.target;if(t.dataset?.pr||t.type==='range')render()});
 el.addEventListener('focusin',e=>{const n=e.target.closest?.('section [data-pn]');if(n&&e.target.matches('input,textarea,select')&&X.sel!==n.dataset.pn){X.sel=n.dataset.pn;live()}})}
if(typeof addEventListener==='function')addEventListener('beforeunload',e=>{if(X.el&&(X.dirty||X.busy)&&X.st==='ready'&&X.paths.some(p=>p.dirty&&p.map.s.t||X.busy)){e.preventDefault();e.returnValue=''}});

window.MyPath={
 /* открыть вкладку; повторное открытие не перезагружает данные */
 open(el,o){if(X.el!==el){X.el=el;bind(el)}X.o=o;if(!X.st||X.st==='err'||X.st==='old')return load();if(X.st==='ready'&&!X.consent&&!X.dirty)return load();render();return Promise.resolve(null)},
 /* тихо узнать, начата ли карта: {ready, empty} */
 async peek(el,o){if(X.el!==el){X.el=el;bind(el)}X.o=o;if(!X.st)await load();return{ready:X.st==='ready',empty:!!X.empty}},
 leave(){if(X.rec?.r?.state==='recording')X.rec.r.stop();if(X.dirty)flush()},
 drop(){X.gen++;clearTimeout(X.tm);try{X.rec?.st?.getTracks().forEach(t=>t.stop())}catch(e){}Object.assign(X,{st:'',err:'',paths:[],goals:[],me:{},i:0,view:'dlg',sel:'',cur:'',draft:null,pause:false,ask:'',kill:'',save:'',saveErr:'',dirty:false,busy:false,rec:null,empty:false});if(X.el)X.el.innerHTML=''},
 /* для страницы «Цели» (my-goals.js): те же данные и правила карты; at(i, f) считает f для карты i; X.on(целиком) сообщает о перерисовке и сохранении */
 core:{X,A,esc,ic,cut,plur,day,now,D,nm,nid,kd,endD,skipN,sg,backI,altOn,sh,dn,rd,lackP,goalName,last,LT,norm,changed,flush,load,at:(i,f)=>{const k=X.i;X.i=i;try{return f()}finally{X.i=k}}},
 _:{pd,nodate,nums}};
})();
