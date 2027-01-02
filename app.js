'use strict';
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const par=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const shift=(s,n)=>{const d=par(s);d.setDate(d.getDate()+n);return iso(d)},today=()=>iso(new Date());
const FM={},fmt=(s,o)=>(FM[JSON.stringify(o)]??=new Intl.DateTimeFormat('en-GB',o)).format(par(s)),ok=s=>/^\d{4}-\d\d-\d\d$/.test(s||'');
const long=s=>fmt(s,{weekday:'long',day:'numeric',month:'long',year:s.slice(0,4)===today().slice(0,4)?undefined:'numeric'});
const near=s=>{const t=today();return s===t?'Today':s===shift(t,1)?'Tomorrow':s===shift(t,-1)?'Yesterday':''};
const monday=()=>{const t=today();return shift(t,8-(par(t).getDay()||7))};
let items=[],live=false,view='todo',tab='todo',cap=100,pick='today',setd=null,sel=null,month=null,editing=null,tt,shown=30,rows_=60,lastDay=today(),lastMin=0,rep=false;
const TICK='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M7.5 12.4l3 3 6-6.4"/></svg>';

function toast(m,undo){clearTimeout(tt);const t=$('toast');t.firstChild.textContent=m;t.lastChild.hidden=!undo;t.lastChild.onclick=()=>{t.hidden=true;undo()};t.hidden=false;tt=setTimeout(()=>t.hidden=true,undo?8000:5000)}
const save=o=>saveAll([o]),saveAll=async l=>{l=l.map(o=>{const c=all.get(o.id);return{text:'',notes:'',due:null,done:false,doneOn:null,doneAt:null,created:Date.now(),deleted:false,...c,...o,edited:Math.max(Date.now(),(c?.edited||0)+1),dirty:1}});
  try{await keep(l)}catch{toast('That could not be saved on this device');return false}soon();return true};
const put=(id,o)=>save({id,...o});
async function create(o,input,daily,at){const t=input.value,id=crypto.randomUUID();input.value='';if(!await saveAll([{id,...o},...(daily?[rtRec(id,true)]:[]),...(at?[tmRec(id,at)]:[])])){if(!input.value)input.value=t;return false}return true}

const setOn=x=>iso(new Date(x.created)),stamp=d=>d===today()?Date.now():par(d).getTime()+432e5;
const short=s=>fmt(s,s.slice(0,4)===today().slice(0,4)?{weekday:'short',day:'numeric',month:'short'}:{day:'numeric',month:'short',year:'numeric'});
const left=s=>{const n=Math.round((par(s)-par(today()))/864e5);return n===0?'today':n===1?'tomorrow':n>0?'in '+n+' days':n===-1?'1 day late':-n+' days late'};
const pair=(a,b,c,d)=>`<span class="dates"><span><small>${a}</small>${esc(b)}</span><span class="${d}"><small>${c[0]}</small>${esc(c[1])}</span></span>`;
// critical: a quarter or less is left of the time from the start of the set date to the end of the deadline day. A routine gets its own day only
// With a time, the deadline is that moment, and the time counts from the moment the project was added
const clock=s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s||'')?s:'',TM='tm-',timeOf=x=>x.due?clock(all.get(TM+x.id)?.notes):'',tmRec=(i,t)=>({id:TM+i,deleted:true,text:'',notes:t||'',created:0});
const endOf=(d,at)=>{if(!at)return par(shift(d,1));const e=par(d),[h,m]=at.split(':');e.setHours(+h,+m);return e},gone=(d,at)=>!!d&&Date.now()>=endOf(d,at),overdue=x=>gone(x.due,timeOf(x));
const tone=(x,d,at)=>{if(!d)return'nil';const end=endOf(d,at);let from=routine(x.id)?par(d):at?new Date(x.created):par(setOn(x));if(from>=end)from=par(d);const l=end-Date.now();return l<=0?'late':l<=(end-from)/4?'soon':'fine'};
const left2=(d,at)=>{if(!at||d!==today())return left(d);const m=Math.ceil((endOf(d,at)-Date.now())/6e4),a=Math.abs(m),s=a<60?a+' min':Math.floor(a/60)+' h';return m>0?'in '+s:a?s+' late':'now'},day_=(d,at)=>short(d)+(at?', '+at:''),soonest=(d,at)=>(near(d).toLowerCase()||short(d))+(at?' at '+at:'');
const dates=(x,m)=>m==='c'?pair('Set',short(setOn(x)),['Completed',short(x.doneOn)],'fine'):m==='x'?pair('Set',short(setOn(x)),['Deleted',short(iso(new Date(x.edited)))],'late'):`<span class="dates"><span><small>Set</small>${esc(short(setOn(x)))}</span><span class="${tone(x,x.due,timeOf(x))}"><small>Deadline</small>${x.due?esc(day_(x.due,timeOf(x)))+` <em>${left2(x.due,timeOf(x))}</em>`:'∞ Ongoing'}</span></span>`;
// a project's tasks are kept in its notes, one line each, starting with "- ", "- [x 2027-01-31] " once ticked off, and then "[d 2027-01-31 17:30] " if the task has its own deadline
const bare=s=>s.replace(/^\s*[-–•*]\s*(?=\D)/,'').trim(),line=t=>'- '+(t.d?`[x ${t.d}] `:'')+(t.due?`[d ${t.due}${t.at?' '+t.at:''}] `:'')+t.t,tasks=n=>String(n||'').split('\n').map(l=>{const s=l.replace(/^\s*[-–•*]\s*/,'').trim(),m=/^(?:\[x (\d{4}-\d\d-\d\d)\]\s*)?(?:\[d (\d{4}-\d\d-\d\d)(?: (\d\d:\d\d))?\]\s*)?(.*)$/.exec(s);return{t:m[4],d:m[1]||'',due:m[2]||'',at:clock(m[3])}}).filter(x=>x.t),words=n=>tasks(n).map(t=>t.t).join(' ').toLowerCase();
const CHECK='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M7.5 12.4l3 3 6-6.4"/></svg>',box=(x,t,i,c)=>`<button class="tick ${c}" data-k="${esc(x.id)}|${i}" data-w="${esc(t.t)}" aria-label="${t.d?'Mark task as not done':'Mark task as done'}: ${esc(t.t)}">${CHECK}</button>`;
const CAL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500h16M8 3.500v3M16 3.500v3M5.500 5h13A1.500 1.500 0 0120 6.500v12a1.500 1.500 0 01-1.500 1.500h-13A1.500 1.500 0 014 18.500v-12A1.500 1.500 0 015.500 5z"/></svg>';
const bullets=(x,still)=>{const l=tasks(x.notes);return l.length?`<div class="tk${still?' still':''}" role="list">${l.map((t,i)=>`<div role="listitem" class="${t.d?'done':''}">${still?'':box(x,t,i,'tt')}<span>${esc(t.t)}${t.due?`<small class="${t.d?'':tone(x,t.due,t.at)}">${esc(day_(t.due,t.at))}${t.d||still?'':' <em>'+left2(t.due,t.at)+'</em>'}</small>`:''}</span>${still||x.done||t.d?'':`<button class="cal" data-dl="${esc(x.id)}|${i}" data-w="${esc(t.t)}" aria-pressed="${!!t.due}" aria-label="${t.due?'Update':'Add a'} deadline: ${esc(t.t)}">${CAL}</button>`}</div>`).join('')}</div>`:''};
const tally=x=>!x.done&&routine(x.id)?'<small class="tally">Daily</small>':'';
function editor(box,first){
  const fit=t=>{if(!CSS.supports('field-sizing','content')&&t.offsetParent){t.style.height='auto';t.style.height=t.scrollHeight+2+'px'}},all=()=>[...box.querySelectorAll('textarea')];
  const plan=(d,due,at)=>{d.querySelector('.td_')?.remove();d.querySelector('.cal').setAttribute('aria-pressed',!!due);if(!due)return;const p=document.createElement('div');p.className='td_';p.innerHTML='<input type="date" aria-label="Task deadline"><span class="tw"><input type="time" aria-label="Task time, optional"><small aria-hidden="true">Time</small></span><button type="button" class="link">Remove task deadline</button>';const[a,b]=p.querySelectorAll('input');a.value=due;b.value=at;const m=()=>b.parentElement.classList.toggle('mt',!b.value);m();b.oninput=b.onchange=m;d.append(p)};
  const add=(v='',after,day='',due='',at='')=>{const d=document.createElement('div');d.className=day?'tr done':'tr';d.dataset.tickd=day;d.innerHTML='<i aria-hidden="true"></i><textarea rows="1" aria-label="Task" placeholder="Describe a task"></textarea><button type="button" class="cal" aria-label="Deadline for this task"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500h16M8 3.500v3M16 3.500v3M5.500 5h13A1.500 1.500 0 0120 6.500v12a1.500 1.500 0 01-1.500 1.500h-13A1.500 1.500 0 014 18.500v-12A1.500 1.500 0 015.500 5z"/></svg></button><button type="button" class="rm" aria-label="Remove this task">×</button>';plan(d,due,at);
    const t=d.querySelector('textarea');t.value=v;after?after.after(d):box.insertBefore(d,box.lastChild);fit(t);return t};
  const drop=d=>{const l=all(),i=l.indexOf(d.querySelector('textarea'));if(l.length===1){l[0].value='';d.dataset.tickd='';d.className='tr';plan(d);fit(l[0]);l[0].focus();return}d.remove();const t=all()[Math.max(0,i-1)];t.focus();t.setSelectionRange(t.value.length,t.value.length)};
  box.innerHTML='<button type="button" class="link">+ Add another task</button>';
  box.lastChild.onclick=()=>{const l=all();(l.find(t=>!t.value.trim())||add()).focus()};
  box.addEventListener('click',e=>{const d=e.target.closest('.tr');if(!d)return;if(e.target.closest('.rm'))drop(d);else if(e.target.closest('.td_ .link'))plan(d);else if(e.target.closest('.cal'))d.querySelector('.td_')?plan(d):plan(d,first(),'')});
  box.addEventListener('keydown',e=>{if(e.key==='Backspace'&&e.target.value===''&&all().length>1){e.preventDefault();drop(e.target.closest('.tr'))}});
  // Enter starts the next task, and a pasted list becomes one task for each line
  box.addEventListener('input',e=>{const t=e.target;if(t.tagName!=='TEXTAREA')return;if(t.value.includes('\n')){const enter=e.inputType==='insertLineBreak'||e.inputType==='insertParagraph',[a,...r]=t.value.split(/\r?\n/),l=enter?[a,...r]:[a,...r].map(bare).filter(Boolean);
      if(enter&&!t.value.trim()){t.value='';fit(t);return}t.value=l.shift()||'';let d=t.closest('.tr'),n=t;for(const v of l){n=add(v,d);d=n.closest('.tr')}n.focus();const c=enter?0:n.value.length;n.setSelectionRange(c,c)}fit(t)});
  return{set(n){box.querySelectorAll('.tr').forEach(d=>d.remove());const t=tasks(n);(t.length?t:[{t:'',d:''}]).forEach(v=>add(v.t,null,v.d,v.due,v.at))},fit:()=>all().forEach(fit),get:()=>all().map(t=>{const r=t.closest('.tr'),[a,b]=r.querySelectorAll('input');return{t:bare(t.value),d:r.dataset.tickd,due:ok(a?.value)?a.value:'',at:clock(b?.value)}}).filter(t=>t.t).map(line).join('\n'),next(){const l=all();(l.find(t=>!t.value.trim())||add()).focus()}}}
const tooLong=n=>n.length>20000&&!toast('That is too much text for one project. Split it into two');
const addT=editor($('info'),()=>pickDay()||today()),edT=editor($('e-tasks'),()=>{const x=all.get(editing);return!x?.done&&$('e-date').value||today()});addT.set('');
// projects ticked for the Lock Screen: their ids sit in one hidden record, so a limit holds on every device and nothing is ever copied
const MAX=6,PIN='lockscreen',pins=()=>{let l;try{l=JSON.parse(all.get(PIN)?.notes||'[]')}catch{}return(Array.isArray(l)?l:[]).filter(i=>{const x=all.get(i);return x&&!x.deleted&&!x.done}).slice(0,MAX)};
const setPins=l=>put(PIN,{deleted:true,text:'',notes:JSON.stringify(l),created:0});
const pinBox=x=>`<button class="tog" aria-label="Show on Lock Screen" aria-pressed="${pins().includes(x.id)}" data-pin="${esc(x.id)}">Lock Screen</button>`;
// a routine is a project done every day: a small hidden record beside it says so, and each completed day is kept as its own finished entry
const RT='rt-',routine=i=>all.get(RT+i)?.notes==='1',rtRec=(i,on)=>({id:RT+i,deleted:true,text:'',notes:on?'1':'',created:0}),logId=(i,d)=>i.slice(0,54)+'-r'+d.replace(/-/g,'');
const fresh=(n,day)=>tasks(n).map(t=>line({...t,d:'',due:t.due&&(day||t.due)})).join('\n'),same_=(a,b)=>words(a)===words(b),base=x=>{const b=all.get(/^(.+)-r\d{8}$/.exec(x.id)?.[1]);return b&&!b.deleted&&!b.done&&routine(b.id)?b:null};
const rtBox=x=>`<button class="tog" aria-pressed="${routine(x.id)}" data-rt="${esc(x.id)}">Daily routine</button>`;
// the order of the list is yours: the ids sit in one hidden record, and a new project goes to the top, under the Lock Screen projects, which always come first. Until you move anything it runs from the newest set to the oldest
const ORD='order',arrange=l=>{let o;try{o=JSON.parse(all.get(ORD)?.notes||'[]')}catch{}const at=new Map((Array.isArray(o)?o:[]).map((id,i)=>[id,i])),n=x=>at.get(x.id)??-1,on=new Set(pins());return l.sort((a,b)=>on.has(b.id)-on.has(a.id)||n(a)-n(b)||b.created-a.created||(a.id<b.id?-1:1))};
const setOrder=ids=>inTurn(()=>{const rest=arrange(items.filter(x=>!x.done)).map(x=>x.id),has=new Set(rest),l=ids.filter(i=>has.has(i)),s=new Set(l);return put(ORD,{deleted:true,text:'',notes:JSON.stringify([...rest.filter(i=>!s.has(i)),...l].slice(0,450)),created:0})});
let moving=false,drag=null;
const opened_=new Set();let query='';
const isOpen=x=>opened_.has(x.id)||!!(query&&x.done&&words(x.notes).includes(query));
const ACTS={t:[['ask','done','yes','Completed'],['act','dead','','Update deadline'],['ask','remove','no','Remove']],c:[['act','back','','Move back to To do'],['ask','remove','no','Remove']],x:[['act','restore','','Restore'],['ask','purge','no','Delete permanently']]};
const row=(x,m)=>{m='cx'.includes(m)?m:x.done?'':'t';return`<li class="${x.done&&m!=='x'?'done':''}">${m==='x'||m==='t'?`<span class="gap${m==='t'&&pins().includes(x.id)?' pn':''}"></span>`:`<button class="tick" data-t="${esc(x.id)}" aria-label="Move back to To do: ${esc(x.text)}">${TICK}</button>`}<button class="it" data-${m==='x'?'x':'e'}="${esc(x.id)}"><span class="ti">${esc(x.text)}</span>${m?dates(x,m):''}${m==='t'?tally(x):''}</button>${x.notes||m?`<button class="more" data-x="${esc(x.id)}" aria-expanded="${isOpen(x)}" aria-label="${m?'Tasks and options for':'Tasks in'} ${esc(x.text)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg></button>${isOpen(x)?`<div class="desc">${bullets(x,m==='x')}${m==='t'?`<button class="link plus" data-act="more" data-id="${esc(x.id)}">+ Add a task</button>`:''}${m==='c'&&x.due?`<p class="was">Deadline was ${esc(long(x.due))}${timeOf(x)?', '+timeOf(x):''}</p>`:''}${m?`<div class="acts${m==="t"?" two":""}">${ACTS[m].map(([k,v,c,l])=>`${m==='t'&&v==='remove'?rtBox(x)+pinBox(x):''}<button class="${c}" data-${k}="${v}" data-id="${esc(x.id)}">${l}</button>`).join('')}</div>`:''}</div>`:''}`:''}</li>`};
// projects still to do with tasks ticked off: one entry for each day, holding only that day's ticked tasks
const partly=()=>items.filter(x=>!x.done).flatMap(x=>{const by={};tasks(x.notes).forEach((t,i)=>{if(t.d)(by[t.d]??=[]).push([t,i])});return Object.entries(by).map(([doneOn,l])=>({x,l,doneOn,created:x.created,doneAt:0}))});
const part=({x,l})=>`<li><span class="gap"></span><button class="it" data-e="${esc(x.id)}"><span class="ti">${esc(x.text)}</span>${dates(x,'')}</button><div class="desc"><div class="tk" role="list">${l.map(([t,i])=>`<div role="listitem" class="done">${box(x,t,i,'tt')}<span>${esc(t.t)}</span></div>`).join('')}</div></div></li>`;
function other(){const T=today(),c=tab==='completed',bin=[...all.values()].filter(x=>x.deleted&&x.text),on=c?x=>x.doneOn:x=>iso(new Date(x.edited));
  const r=(c?[...items.filter(x=>x.done&&ok(x.doneOn)),...partly()]:bin).sort((a,b)=>on(a)<on(b)?1:on(a)>on(b)?-1:c?(b.doneAt||b.created)-(a.doneAt||a.created):b.edited-a.edited),G=[['Today',d=>d>=T],['Yesterday',d=>d===shift(T,-1)],['Last 7 days',d=>d<shift(T,-1)&&d>shift(T,-7)],['Earlier',d=>d<=shift(T,-7)]];
  if(!r.length)return`<p class="none">${c?'Nothing completed yet. Projects and tasks you complete will be listed here.':'Nothing deleted. Projects you remove wait here until you restore them or delete them permanently.'}</p>`;
  return G.map(([n,f])=>{const g=r.slice(0,cap).filter(x=>f(on(x)));return g.length?`<div class="gh"><h3>${n}</h3></div>${list(g.map(x=>x.l?part(x):row(x,c?'c':'x')))}`:''}).join('')+(r.length>cap?'<button id="morel" class="soft wide">Show more</button>':'')}
const list=a=>`<ul>${a.join('')}</ul>`;
function html(el,h){if(el._h===h)return;const a=document.activeElement,k=el.contains(a)&&['t','e','x','day','k','pin','rt','dl','h','dy'].find(k=>a.dataset[k]),v=k&&a.dataset[k];el.innerHTML=el._h=h;if(k)[...el.querySelectorAll('[data-'+k+']')].find(b=>b.dataset[k]===v)?.focus()}
const block=(d,body)=>`<div class="day"><div class="num" aria-hidden="true"><b>${par(d).getDate()}</b>${fmt(d,{weekday:'short'})}</div><div><h3>${near(d)||long(d)}</h3>${body}</div></div>`;

// one entry for each day, newest first: what was completed, which projects had tasks ticked off, and what was set. A project is listed once in a day
const days_=new Set(),GR=[['c','Completed','ok'],['p','Tasks done','ok'],['s','Set','']];
function timeline(){const D={},at=d=>D[d]??={c:[],p:[],s:[]};
  for(const x of items){const s=setOn(x),f=x.done&&ok(x.doneOn)?x.doneOn:'';if(f)at(f).c.push({x});const day=all.get(logId(x.id,s));if(!(f&&f<=s)&&!/-r\d{8}$/.test(x.id)&&!(day?.done&&!day.deleted))at(s).s.push({x})}
  for(const e of partly())if(e.doneOn!==setOn(e.x))at(e.doneOn).p.push(e);
  const l=Object.keys(D).sort().reverse();if(!l.length)return'<p class="none">Your timeline builds up here as you add projects and log what you have done.</p>';let m='';
  return l.slice(0,rows_).map(d=>{const g=D[d],o=days_.has(d),k=d.slice(0,7),h=k===m?'':`<h3 class="mo">${par(d).toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h3>`;m=k;
    g.c.sort((a,b)=>(a.x.doneAt||a.x.created)-(b.x.doneAt||b.x.created));g.s.sort((a,b)=>a.x.created-b.x.created);const on=GR.filter(([n])=>g[n].length);
    return h+`<div class="tl"><button class="dh" data-dy="${d}" aria-expanded="${o}" aria-label="${esc(long(d))}, ${on.map(([n,t])=>t+': '+g[n].map(e=>esc(e.x.text)).join(', ')).join('. ')}"><span class="td"><small>${fmt(d,{weekday:'short'})}</small><b>${par(d).getDate()}</b></span><span class="tb">${o?`<span class="ti">${esc(near(d)||long(d))}</span><small>${on.map(([n,t])=>{const c=n==='p'?g.p.reduce((a,e)=>a+e.l.length,0):g[n].length;return c+' '+(n==='p'?c===1?'task done':'tasks done':t.toLowerCase())}).join(' · ')}</small>`:on.map(([n,t,c])=>`<span class="dg"><span class="tag ${c}">${t}</span>${g[n].map(e=>`<span class="ti">${esc(e.x.text)}</span>`).join('')}</span>`).join('')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg></button>${o?`<div class="dd">${on.map(([n,t,c])=>`<span class="tag ${c}">${t}</span>${g[n].map(({x,l})=>`<button class="it" data-e="${esc(x.id)}"><span class="ti">${esc(x.text)}</span>${dates(x,x.done&&ok(x.doneOn)?'c':'')}${n==='p'?`<span class="tk still">${l.map(([t])=>`<span class="done"><span>${esc(t.t)}</span></span>`).join('')}</span>`:bullets(x,true).replace(/<(\/?)div/g,'<$1span').replace(/ role="\w+"/g,'')}</button>`).join('')}`).join('')}</div>`:''}</div>`}).join('')+(l.length>rows_?'<button id="morer" class="soft wide">Show earlier</button>':'')}

// only what is on the screen is drawn: a phone shows one list at a time, a laptop shows two
const wide=matchMedia('(min-width:800px)'),seen=v=>v===view||wide.matches&&view!=='time'&&v!=='time';wide.addEventListener('change',()=>render());
function render(){
  const T=today(),open=items.filter(x=>!x.done),done=items.filter(x=>x.done&&ok(x.doneOn));
  document.body.dataset.view=view;
  for(const v of['todo','done','time'])$('t-'+v).setAttribute('aria-selected',view===v);
  $('date').textContent=fmt(T,{weekday:'long',day:'numeric',month:'long'});
  // plan ahead
  document.querySelectorAll('[data-d]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.d===pick));
  $('pk').classList.toggle('on',ok(pick));$('pt').textContent=ok(pick)?short(pick):'Pick a day';if(!ok(pick))$('due').value='';$('sn').setAttribute('aria-pressed',!setd);$('rt').setAttribute('aria-pressed',rep);$('at-x').hidden=!$('at').value;$('sk').classList.toggle('on',!!setd);$('st').textContent=setd?short(setd):'Pick a day';$('set').value=setd||'';
  arrange(open);
  const late=open.filter(overdue);
  $('fa').hidden=tab!=='todo'||moving;const N={todo:open.length,completed:done.length+partly().length,deleted:[...all.values()].filter(x=>x.deleted&&x.text).length};document.querySelectorAll('[data-tab]').forEach(b=>{const k=b.dataset.tab,s=k===tab;b.setAttribute('aria-selected',s);b.tabIndex=s?0:-1;b.lastChild.textContent=live?N[k]:''});
  if(live&&!drag&&seen('todo'))html($('tl'),tab!=='todo'?other():!open.length?'<p class="none">Nothing planned. Add something above and it will wait here until you complete it.</p>':
    `<div class="gh">${late.length?`<h3 class="late">${late.length} overdue</h3>`:'<h3></h3>'}${moving||late.every(x=>routine(x.id))?'':'<button id="mv" class="link">Move to today</button>'}${moving||open.length>1?`<button id="ro" class="link">${moving?'Done':'Reorder'}</button>`:''}</div>`
    +(moving?`<ul class="mo_">${open.map(x=>`<li data-o="${esc(x.id)}" data-p="${pins().includes(x.id)}"><span class="gap${pins().includes(x.id)?' pn':''}"></span><span class="ti">${esc(x.text)}</span><button class="hd" data-h="${esc(x.id)}" aria-label="Move ${esc(x.text)}: drag, or use the up and down keys"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg></button></li>`).join('')}</ul>`:list(open.map(x=>row(x)))));
  if(live&&seen('time'))html($('tm'),timeline());
  // look back
  const q=query=$('q').value.trim().toLowerCase();if(!seen('done'))return;const n={},p={};done.forEach(x=>n[x.doneOn]=(n[x.doneOn]||0)+1);const ticked=items.flatMap(x=>tasks(x.notes).map((t,i)=>({...t,i,x})).filter(t=>t.d));ticked.forEach(t=>n[t.d]=(n[t.d]||0)+1);const planned=open.flatMap(x=>tasks(x.notes).map((t,i)=>({...t,i,x})).filter(t=>!t.d&&t.due));open.forEach(x=>{if(x.due)p[x.due]=(p[x.due]||0)+1});planned.forEach(t=>p[t.due]=(p[t.due]||0)+1);
  const m=month||(sel||T).slice(0,7),f=par(m+'-01'),len=new Date(f.getFullYear(),f.getMonth()+1,0).getDate();
  $('mn').textContent=f.toLocaleDateString('en-GB',{month:'long',year:'numeric'});
  html($('grid'),['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<span>${d}</span>`).join('')+Array.from({length:len},(_,i)=>{const d=m+'-'+String(i+1).padStart(2,'0');return`<button data-day="${d}" ${i?'':`style="grid-column:${(f.getDay()+6)%7+1}"`} class="${d===T?'tod ':''}${d===sel?'sel':''}" aria-label="${long(d)}, ${n[d]||0} done, ${p[d]||0} to do" aria-pressed="${d===sel}">${i+1}<i>${n[d]?'<u class="g"></u>':''}${p[d]?'<u class="b"></u>':''}</i></button>`}).join(''));
  const day=sel||T,future=day>T;$('did').placeholder=future?'Plan something for '+fmt(day,{day:'numeric',month:'long'}):sel&&sel!==T?'Add something you did on '+fmt(day,{day:'numeric',month:'long'}):'What have you done today?';$('did').setAttribute('aria-label',$('did').placeholder);
  $('cal').hidden=$('fd').hidden=!!q;
  if(!live)return;
  const sort=(a,b)=>(a.doneAt||a.created)-(b.doneAt||b.created),by=(a,f)=>{const m={};for(const x of a)(m[f(x)]??=[]).push(x);return m},of=(d,a,k)=>list([...(a[d]||[]).sort(sort).map(x=>row(x)),...(k[d]||[]).map(t=>`<li class="done">${box(t.x,t,t.i,'')}<button class="it" data-e="${esc(t.x.id)}"><span class="ti">${esc(t.t)}</span><small>${esc(t.x.text)}</small></button></li>`)]);
  let h;
  if(sel&&!q){const pl=open.filter(x=>x.due===sel),dn=done.filter(x=>x.doneOn===sel),dk=ticked.filter(t=>t.d===sel),pt=planned.filter(t=>t.due===sel),any=dn.length+dk.length;
    h=`<button id="alld" class="link">Show all days</button>`+block(sel,(any?of(sel,{[sel]:dn},{[sel]:dk}):'')+(pl.length+pt.length?`<h4>To do</h4>${list([...pl.map(x=>row(x)),...pt.map(t=>`<li>${box(t.x,t,t.i,'')}<button class="it" data-e="${esc(t.x.id)}"><span class="ti">${esc(t.t)}</span><small>${esc(t.x.text)}${t.at?' · '+t.at:''}</small></button></li>`)])}`:'')+(pl.length||pt.length||any?'':`<p class="none">${future?'Nothing planned':'Nothing logged'} for this day.</p>`))}
  else{const r=q?done.filter(x=>(x.text.toLowerCase()+' '+words(x.notes)).includes(q)):done,rk=q?ticked.filter(t=>(t.t+' '+t.x.text).toLowerCase().includes(q)):ticked,R=by(r,x=>x.doneOn),K=by(rk,t=>t.d),ds=[...new Set([...Object.keys(R),...Object.keys(K)])].sort().reverse();
    h=ds.slice(0,shown).map(d=>block(d,of(d,R,K))).join('')+(ds.length>shown?'<button id="more" class="soft wide">Show earlier days</button>':'')||`<p class="none">${q?'Nothing you have done matches that search.':'Your days will build up here as you tick things off or log them.'}</p>`}
  html($('dl'),h);
}
const show2=v=>{view=v;moving=false;scrollTo(0,0);render()};
$('t-todo').onclick=()=>show2('todo');$('t-done').onclick=()=>show2('done');$('t-time').onclick=()=>show2('time');
const go=t=>{tab=t;moving=false;cap=100;render()};
document.querySelectorAll('[data-tab]').forEach((b,i,l)=>{b.onclick=()=>go(b.dataset.tab);b.onkeydown=e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(d){e.preventDefault();const n=l[(i+d+3)%3];go(n.dataset.tab);n.focus()}}});
// adding: the form opens with the box. It closes after Cancel, or after a tap outside while it is still empty, and never just because
// the keyboard or a date picker closed: on an iPhone those take the focus away
const coarse=matchMedia('(pointer:coarse)'),foc=()=>coarse.matches||$('what').focus();
const filled=()=>$('what').value.trim()||addT.get()||$('info').querySelector('.td_')||pick!=='today'||$('at').value||setd||rep,shut=()=>$('fa').classList.remove('open');
const clear=()=>{$('what').value='';addT.set('');pick='today';setd=null;rep=false;$('at').value='';shut();document.activeElement?.blur();render()};
let going;const open_=()=>{clearTimeout(going);$('fa').classList.add('open')};$('fa').addEventListener('focusin',open_);$('what').addEventListener('click',open_);$('what').addEventListener('input',open_);$('a-x').onclick=clear;
addEventListener('pointerup',e=>{const inside=e.composedPath().includes($('fa'));if(!inside){clearTimeout(going);going=setTimeout(()=>{if(!filled())shut()},60)}},true);
$('fa').addEventListener('mousedown',e=>{if(e.target.closest('.chip')&&!e.target.closest('label'))e.preventDefault()});
document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{pick=b.dataset.d;if(!pick){rep=false;$('at').value=''}render();foc()});
$('rt').onclick=()=>{rep=!rep;if(rep&&pick==='')pick='today';render();foc()};
const pickDay=()=>pick==='today'?today():pick==='tomorrow'?shift(today(),1):pick==='week'?monday():pick||null;
$('at').onchange=()=>{if($('at').value&&pick==='')pick='today';render()};$('at-x').onclick=()=>{$('at').value='';render()};
$('sn').onclick=()=>{setd=null;render();foc()};
$('set').onchange=e=>{setd=e.target.value===today()?null:e.target.value||null;render()};
$('due').onchange=e=>{pick=e.target.value||'today';render()};
$('fa').onsubmit=async e=>{e.preventDefault();const i=$('what'),text=i.value.trim();i.focus();if(!text)return;const due=pickDay(),at=due?clock($('at').value):'',s=setd||today();if(due&&due<s){toast('The deadline is before the set date');return}const notes=addT.get();if(tooLong(notes))return;addT.set('');if(!await create({text,notes,due,created:stamp(s)},i,rep,at)){addT.set(notes);return}{const daily=rep;if(coarse.matches)clear();else{pick='today';setd=null;rep=false;$('at').value='';render()}if(daily)toast('Added as a daily routine');else if(due!==today()||at)toast(due?'Added, deadline '+soonest(due,at):'Added as ongoing')}};
$('fd').onsubmit=e=>{e.preventDefault();const i=$('did'),text=i.value.trim(),d=sel||today();i.focus();if(text)create(d>today()?{text,due:d}:{text,done:true,doneOn:d,doneAt:d===today()?Date.now():null},i)};
$('q').oninput=()=>{shown=30;render()};
const mon=n=>{const f=par((month||(sel||today()).slice(0,7))+'-01');f.setMonth(f.getMonth()+n);month=iso(f).slice(0,7);render()};
$('mp').onclick=()=>mon(-1);$('mx').onclick=()=>mon(1);$('mn').onclick=()=>{sel=month=null;render()};
document.querySelector('main').addEventListener('click',async e=>{
  const c=e.target.closest('[data-day]'),t=e.target.closest('[data-t]'),b=e.target.closest('[data-e]'),w=e.target.closest('[data-x]'),id=e.target.id;
  const a=e.target.closest('[data-ask]'),h=e.target.closest('[data-act]');if(a)ask2(a.dataset.ask,a.dataset.id);
  if(h?.dataset.act==='dead')redate(h.dataset.id);else if(h?.dataset.act==='more'){edit(h.dataset.id);edT.next()}else if(h){const x=all.get(h.dataset.id),k=h.dataset.act;if(x&&k==='back')await reopen(x);else if(x&&await put(x.id,{deleted:false})){opened_.delete(x.id);render();toast('Restored to '+(x.done?'Completed':'To do'),()=>put(x.id,{deleted:true}))}}
  const k=e.target.closest('[data-k]');if(k){const[i,j]=k.dataset.k.split('|'),w=k.dataset.w,was=await mark(i,+j,w);if(was!==null)toast(was?'Task is not done':'Task done',()=>mark(i,+j,w,was))}
  const pb=e.target.closest('[data-pin]');if(pb)pin(pb.dataset.pin);const rb=e.target.closest('[data-rt]');if(rb)daily(rb.dataset.rt);const db=e.target.closest('[data-dl]');if(db){const[i,j]=db.dataset.dl.split('|');redate(i,{i:+j,w:db.dataset.w})}
  if(id==='morel'){cap+=200;render()}
  const dy=e.target.closest('[data-dy]')?.dataset.dy;if(dy){days_.has(dy)?days_.delete(dy):days_.add(dy);render()}
  if(w){const k=w.dataset.x;opened_.has(k)?opened_.delete(k):opened_.add(k);render()}
  if(c){sel=sel===c.dataset.day?null:c.dataset.day;month=c.dataset.day.slice(0,7);render()}
  if(id==='alld'){sel=month=null;render()}
  if(id==='morer'){rows_+=60;render()}
  if(id==='more'){shown+=60;render()}
  if(id==='ro'){moving=!moving;render()}
  if(id==='mv'){const o=items.filter(x=>!x.done&&overdue(x)&&!routine(x.id)).map(x=>[x.id,x.due,timeOf(x)]);await saveAll(o.flatMap(([id,,t])=>[{id,due:today()},...(t&&gone(today(),t)?[tmRec(id,'')]:[])]));toast('Moved to today',()=>saveAll(o.flatMap(([id,due,t])=>[{id,due},...(t?[tmRec(id,t)]:[])])))}
  if(t){const x=items.find(y=>y.id===t.dataset.t);if(x?.done)await reopen(x)}
  if(b)edit(b.dataset.e);
});
// moving projects: the one you hold follows the finger, and its neighbours step aside
const follow=()=>{const{li,y}=drag,t=y+scrollY;li.style.transform=`translateY(${t-drag.from}px)`;const mid=e=>{const r=e.getBoundingClientRect();return r.top+r.height/2},same=e=>e?.dataset.p===li.dataset.p?e:null,p=same(li.previousElementSibling),n=same(li.nextElementSibling);
  if(p&&mid(li)<mid(p)){const h=p.offsetHeight;li.after(p);drag.from-=h}else if(n&&mid(li)>mid(n)){const h=n.offsetHeight;li.before(n);drag.from+=h}else return;follow()};
const glide=()=>{if(!drag)return;const v=drag.y<120?-8:drag.y>innerHeight-130?8:0;if(v&&drag.moved){scrollBy(0,v);follow()}requestAnimationFrame(glide)};
$('tl').addEventListener('pointerdown',e=>{const h=e.target.closest('.hd');if(!h||e.button||drag)return;e.preventDefault();h.focus({preventScroll:true});const li=h.closest('li');drag={li,y:e.clientY,from:e.clientY+scrollY,pid:e.pointerId};li.classList.add('up');glide()});
addEventListener('pointermove',e=>{if(drag?.pid===e.pointerId){drag.y=e.clientY;drag.moved=true;follow()}});
for(const n of['pointerup','pointercancel'])addEventListener(n,async e=>{if(drag?.pid!==e.pointerId)return;const{li,moved}=drag,ids=[...li.parentElement.children].map(x=>x.dataset.o);li.classList.remove('up');li.style.transform='';$('tl')._h='';drag=null;if(moved)await setOrder(ids);render()});
$('tl').addEventListener('touchmove',e=>{if(drag)e.preventDefault()},{passive:false});
$('tl').addEventListener('keydown',e=>{const h=e.target.closest('.hd'),d=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;if(!h||!d)return;e.preventDefault();const r=[...$('tl').querySelectorAll('[data-o]')],l=r.map(x=>x.dataset.o),i=l.indexOf(h.dataset.h),j=i+d;if(!r[j]||r[j].dataset.p!==r[i].dataset.p)return;[l[i],l[j]]=[l[j],l[i]];setOrder(l)});
// showing a project on the Lock Screen
// quick taps wait for each other, so none is saved over another
let turn=Promise.resolve();const inTurn=f=>turn=turn.then(f,f);
const pin=id=>inTurn(async()=>{const was=pins(),on=was.includes(id);if(!on&&was.length>=MAX)return full(id);
  if(await setPins(on?was.filter(i=>i!==id):[...was,id]))toast(on?'Off your Lock Screen':'On your Lock Screen',()=>setPins(was))})
function full(id){const x=all.get(id);$('l-t').textContent='It can show '+MAX+' projects. To add “'+x.text+'”, choose one to remove:';
  $('l-l').innerHTML=pins().map(i=>`<button type="button" data-out="${esc(i)}"><span>${esc(all.get(i).text)}</span><b>Remove</b></button>`).join('');
  $('l-l').onclick=async e=>{const b=e.target.closest('[data-out]');if(!b)return;const was=pins(),n=all.get(id);$('ld').close();if(!n||n.deleted||n.done)return;const l=was.filter(i=>i!==b.dataset.out&&i!==id);if(l.length<MAX&&await setPins([...l,id]))toast('Lock Screen updated',()=>setPins(was))};$('ld').showModal()}
$('l-x').onclick=()=>$('ld').close();
// completing and removing
const mark=(id,i,w,day)=>inTurn(async()=>{const x=all.get(id);if(!x||x.deleted)return null;const l=tasks(x.notes),t=l[i]?.t===w?l[i]:l.find(t=>t.t===w);if(!t)return null;const was=t.d;t.d=day??(was?'':today());return await put(id,{notes:l.map(line).join('\n')})?was:null})
async function finish(x){if(routine(x.id))return inTurn(()=>finishDay(x.id));const was={done:x.done,doneOn:x.doneOn,doneAt:x.doneAt};if(await put(x.id,{done:true,doneOn:today(),doneAt:Date.now()})){opened_.delete(x.id);render();toast('Completed',()=>put(x.id,was))}}
// one day of a routine: that day is logged, and the routine itself comes back clean for the next day
const early=x=>{const l=all.get(logId(x.id,today()));return routine(x.id)&&l&&!l.deleted&&l.done&&x.due>today()};
async function finishDay(id){const x=all.get(id),T=today(),next=shift(T,1);if(!x||x.deleted||x.done||early(x))return;const due=x.due>next?x.due:next,log={id:logId(id,T),text:x.text,notes:x.notes,due:x.due,done:true,doneOn:T,doneAt:Date.now(),created:Date.now(),deleted:false};
  if(await saveAll([log,{id,due,notes:fresh(x.notes,due)}])){opened_.delete(id);render();toast('Done for today. Next one is '+(near(due).toLowerCase()||short(due)),()=>saveAll([{id:log.id,deleted:true,text:'',notes:''},{id,due:x.due,notes:x.notes}]))}}
// taking back a finished entry. One day of a routine goes back into the routine, so it is never listed twice
async function reopen(x){const was={done:x.done,doneOn:x.doneOn,doneAt:x.doneAt,text:x.text,notes:x.notes,deleted:false},b=base(x);let l,m='Moved back to To do';
  if(!b)l=[{id:x.id,done:false,doneOn:null,doneAt:null}];
  else if(x.doneOn===today())l=[{id:x.id,deleted:true,text:'',notes:''},{id:b.id,due:x.due||today(),notes:same_(x.notes,b.notes)?x.notes:b.notes}];
  else{l=[{id:x.id,deleted:true}];m='No longer done on '+short(x.doneOn)}
  if(await saveAll(l)){opened_.delete(x.id);render();toast(m,()=>saveAll([{id:x.id,...was},...(l[1]?[{id:b.id,due:b.due,notes:b.notes}]:[])]))}}
const daily=id=>inTurn(async()=>{const x=all.get(id);if(!x||x.deleted||x.done)return;const on=!routine(id),due=x.due||null;
  if(await saveAll([rtRec(id,on),...(on&&!due?[{id,due:today()}]:[])]))toast(on?'Now a daily routine':'No longer a routine',()=>saveAll([rtRec(id,!on),...(on&&!due?[{id,due}]:[])]))});
async function purge(x){const r=[...(routine(x.id)?[rtRec(x.id,false)]:[]),...(all.get(TM+x.id)?.notes?[tmRec(x.id,'')]:[])];if(r.length&&!await saveAll(r))return;if(await put(x.id,{deleted:true,text:'',notes:'',due:null,done:false,doneOn:null,doneAt:null,created:0})){opened_.delete(x.id);toast('Permanently deleted')}}
async function remove(x){if(await put(x.id,{deleted:true})){opened_.delete(x.id);render()}else return;toast('Moved to Deleted',()=>put(x.id,{deleted:false}))}
function ask2(kind,id){const x=all.get(id);if(!x)return;const d=kind==='done',p=kind==='purge';if(d&&early(x)){toast('Already done today. It is due again '+(near(x.due).toLowerCase()||short(x.due)));return}$('cd').className=d?'yes':'no';$('c-q').textContent=d?'Are you sure it is completed?':p?'Are you sure you want to permanently delete?':'Are you sure you want to remove?';$('c-t').textContent=x.text;$('c-w').textContent=p?'This cannot be undone. It will be gone from all your devices.':d&&routine(id)?'It will be logged for today and come back tomorrow.':!d&&routine(id)?'This removes the whole routine. The days you have done stay logged.':'';$('c-y').textContent=d?'Yes, completed':p?'Yes, delete':'Yes, remove';
  $('c-y').onclick=()=>{$('cd').close();const now=all.get(id);if(now&&(p?now.deleted:!now.deleted&&!(d&&now.done)))(d?finish:p?purge:remove)(now)};$('cd').showModal()}
$('c-n').onclick=()=>$('cd').close();
// a new deadline
let rd=null;
const quick={today,tomorrow:()=>shift(today(),1),week:monday,'':()=>null};
const taskOf=(x,k)=>{const l=tasks(x?.notes);return l[k.i]?.t===k.w?l[k.i]:l.find(t=>t.t===k.w)},nowOf=x=>{const t=rd.task?taskOf(x,rd.task):x;return[t?.due||null,rd.task?t?.at||'':x?timeOf(x):'']};
function paint(){const x=all.get(rd.id),s=x&&!rd.task?setOn(x):'',n=rd.due,[wd,was]=nowOf(x),none=rd.task?'No deadline':'∞ Ongoing',same=n===wd&&rd.at===was,say=(d,at)=>d?day_(d,at)+' ('+left2(d,at)+')':none,bad=!!n&&n<s;
  document.querySelectorAll('[data-r]').forEach(b=>{const v=quick[b.dataset.r]();b.setAttribute('aria-pressed',n!==wd&&n===v);b.disabled=(!!v&&v<s)||(!v&&!rd.task&&routine(rd.id))});$('r-none').textContent=none;$('r-date').min=s;$('r-date').value=n||'';if($('r-at').value!==rd.at)$('r-at').value=rd.at;$('r-atx').hidden=!rd.at;
  $('r-w').textContent='Now: '+say(wd,was);$('r-n').textContent=same?'Pick a new deadline.':bad?'That is before the project was set ('+short(s)+').':'New: '+say(n,rd.at);$('r-n').className=bad?'late':same?'':'new';$('r-y').disabled=same||bad}
function redate(id,task){const x=all.get(id);if(!x||x.done||x.deleted||task&&!taskOf(x,task))return;rd={id,task};[rd.due,rd.at]=nowOf(x);$('r-q').textContent=!task||rd.due?'Update the deadline?':'Add a deadline?';$('r-t').textContent=task?task.w:x.text;paint();$('rd').showModal()}
document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{rd.due=quick[b.dataset.r]();if(!rd.due)rd.at='';paint()});
$('r-date').onchange=e=>{rd.due=e.target.value||(!rd.task&&routine(rd.id)?all.get(rd.id).due:null);if(!rd.due)rd.at='';paint()};$('r-at').onchange=e=>{rd.at=clock(e.target.value);if(rd.at&&!rd.due)rd.due=today();paint()};$('r-atx').onclick=()=>{rd.at='';paint()};$('r-c').onclick=()=>$('rd').close();
$('fr').onsubmit=async e=>{e.preventDefault();const{id,due,at,task}=rd,x=all.get(id);if(!x||x.done||x.deleted||task&&!taskOf(x,task)){$('rd').close();toast(task?'That task is no longer there':'That project is no longer in To do');return}if($('r-y').disabled)return;
  if(task){const move=(d,t)=>inTurn(async()=>{const y=all.get(id),l=tasks(y?.notes),k=l[task.i]?.t===task.w?l[task.i]:l.find(t=>t.t===task.w);if(!k||y.deleted)return false;const o=[k.due,k.at];k.due=d||'';k.at=d?t:'';const notes=l.map(line).join('\n');return!tooLong(notes)&&await put(id,{notes})&&o}),o=await move(due,at);if(o){$('rd').close();toast(due?'Task deadline is now '+soonest(due,at):'Task deadline removed',()=>move(...o))}return}
  const was=x.due||null,wt=timeOf(x),set=(d,t)=>saveAll([{id,due:d},...(at!==wt?[tmRec(id,t)]:[])]);
  if(await set(due,at)){$('rd').close();toast(due?'Deadline is now '+soonest(due,at):'Now ongoing',()=>set(was,wt))}};
// editing
function edit(id){const x=items.find(y=>y.id===id);if(!x)return;editing=id;$('e-dl').textContent=x.done?'Done on':'Deadline';$('e-tl').textContent=x.done?'Title':'Project';$('e-set').value=setOn(x);$('e-set').max=x.done?today():'';$('e-date').required=!!x.done||routine(id);$('e-date').max=x.done?today():'';$('e-text').value=x.text;$('e-date').value=(x.done?x.doneOn:x.due)||'';$('e-tm').hidden=!!x.done;$('e-at').value=x.done?'':timeOf(x);$('e-atx').hidden=!$('e-at').value;edT.set(x.notes);$('e-clr').hidden=!!x.done||routine(id);$('e-date').min=$('e-set').value;$('ed').showModal();$('ed').scrollTop=0;if(!coarse.matches)$('e-text').focus();edT.fit()}
$('e-set').onchange=()=>$('e-date').min=$('e-set').value;$('ed').onclose=()=>editing=null;$('e-x').onclick=$('e-c').onclick=()=>$('ed').close();$('e-clr').onclick=()=>{$('e-date').value=$('e-at').value='';$('e-atx').hidden=true};$('e-at').onchange=()=>{if($('e-at').value&&!$('e-date').value)$('e-date').value=today();$('e-atx').hidden=!$('e-at').value};$('e-atx').onclick=()=>{$('e-at').value='';$('e-atx').hidden=true};
$('fe').onsubmit=async e=>{e.preventDefault();const x=items.find(y=>y.id===editing),text=$('e-text').value.trim();if(!x){$('ed').close();return}if(!text){$('e-text').focus();return}
  const notes=edT.get();if(tooLong(notes))return;const d=$('e-date').value||null,o={text,notes:notes===tasks(x.notes).map(line).join('\n')?x.notes||'':notes,...(x.done?{doneOn:d}:{due:d})},s=$('e-set').value;if(ok(s)&&s!==setOn(x))o.created=stamp(s);const at=d?clock($('e-at').value):'',tm=!x.done&&at!==timeOf(x)?[tmRec(x.id,at)]:[];if(!tm.length&&Object.keys(o).every(k=>o[k]===(x[k]??null))||await saveAll([{id:x.id,...o},...tm]))$('ed').close()};
$('e-del').onclick=async()=>{const x=items.find(y=>y.id===editing);if(x){$('ed').close();remove(x)}};
const beat=()=>{if(document.hidden)return;const t=today(),timed=items.some(x=>!x.done&&(timeOf(x)||/\[d \S+ \d/.test(x.notes))),m=Math.floor(Date.now()/(timed?6e4:36e5));if((t!==lastDay||m!==lastMin)&&!/^(date|time)$/.test(document.activeElement?.type)){lastDay=t;lastMin=m;render()}};
setInterval(beat,30000);document.addEventListener('visibilitychange',beat);

// storage on this device
const all=new Map(),req=r=>new Promise((a,b)=>{r.onsuccess=()=>a(r.result);r.onerror=()=>b(r.error)});
const opened=(()=>{const r=indexedDB.open('todo-and-done',1);r.onupgradeneeded=()=>{r.result.createObjectStore('items',{keyPath:'id'});r.result.createObjectStore('meta')};return req(r)})();
const chan='BroadcastChannel'in window?new BroadcastChannel('todo-and-done'):null;
const show=(draw=true)=>{items=[...all.values()].filter(x=>!x.deleted);if(draw)render();status()};
// memory changes at once and the disk follows in the same order, so a sync that starts during a save can never put back the old version
async function keep(list,meta){const was=list.map(x=>[x,all.get(x.id)]);list.forEach(x=>all.set(x.id,x));
  try{const t=(await opened).transaction(['items','meta'],'readwrite');
  list.forEach(x=>t.objectStore('items').put(x));for(const k in meta)t.objectStore('meta').put(meta[k],k);
  await new Promise((a,b)=>{t.oncomplete=a;t.onerror=t.onabort=()=>b(t.error)})}
  catch(e){was.forEach(([x,o])=>{if(all.get(x.id)===x)o?all.set(x.id,o):all.delete(x.id)});throw e}
  Object.assign(M,meta);show(was.some(([x,o])=>!o||o.edited!==x.edited||body(o)!==body(x)));if(list.length||meta?.url)chan?.postMessage(1)}
async function load(){const t=(await opened).transaction(['items','meta']),i=req(t.objectStore('items').getAll()),k=req(t.objectStore('meta').getAllKeys()),v=req(t.objectStore('meta').getAll());
  const[I,K,V]=await Promise.all([i,k,v]);I.forEach(x=>{const c=all.get(x.id);if(!c||x.edited>=c.edited)all.set(x.id,x)});K.forEach((n,j)=>M[n]=V[j]);live=true;show()}
if(chan)chan.onmessage=()=>load();
// Google Drive sync
const M={url:'',key:'',epoch:'',seq:0,at:0};let busy=false,again=false,err='',wait,fails=0,tried=0,acted=Date.now();
const wire=({dirty,bases,...x})=>x;
const body=x=>JSON.stringify([x.text,x.notes,x.due,x.done,x.doneOn,x.doneAt,x.created,x.deleted]);
const beats=(a,b)=>!b||(a.edited!==b.edited?a.edited>b.edited:body(a)>body(b));
const valid=x=>{const n=v=>Number.isFinite(v)?v:null,d=v=>ok(v)?v:null;return x&&/^[\w-]{1,64}$/.test(x.id)&&Number.isFinite(x.edited)?{id:x.id,text:String(x.text||'').slice(0,500),notes:String(x.notes||'').slice(0,20000),due:d(x.due),done:!!x.done,doneOn:d(x.doneOn),doneAt:n(x.doneAt),created:n(x.created)||0,edited:x.edited,deleted:!!x.deleted}:null};
function status(){const n=[...all.values()].filter(x=>x.dirty).length,on=navigator.onLine,d=M.at&&new Date(M.at),time=d&&d.toLocaleString('en-GB',iso(d)===today()?{timeStyle:'short'}:{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const s=!M.url?['Set up sync','warn']:!on?[n?'Offline, '+n+' waiting':'Offline','']:err?['Sync problem','warn']:busy||n?['Syncing','']:['Synced','good'];
  $('sync').textContent=s[0];$('sync').className='pill '+s[1];
  $('bk').textContent=!M.url?'This device is not connected yet. Your lists are only saved here.':(err&&on?err+' ':!on?'You are offline. Changes are saved here and sync when you reconnect. ':'')+(time?'Last synced '+(iso(d)===today()?'today at ':'')+time+'.':'');
  $('now').hidden=$('s-copy').hidden=!M.url}
async function ask(url,o){const sent=JSON.stringify(o),c=new AbortController(),t=setTimeout(()=>c.abort(),45000);
  try{const r=await fetch(url,{method:'POST',body:sent,keepalive:sent.length<20000,headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',signal:c.signal});let j;try{j=JSON.parse(await r.text())}catch{throw Error('Google did not answer as expected. Check that the web app is deployed with access set to Anyone.')}
    if(!j.ok)throw Error(j.error==='key'?'The sync key is wrong. Check it in Sync settings.':j.error==='busy'?'Another device is syncing. It will try again shortly.':'Google Drive sync error: '+j.error);return j}
  catch(e){throw e.name==='AbortError'||e instanceof TypeError?Error('Google Drive could not be reached. Your changes are safe here and will sync later.'):e}
  finally{clearTimeout(t)}}
async function sync(){
  if(!M.url||!navigator.onLine){status();return}if(busy){again=true;return}
  busy=true;err='';tried=Date.now();status();
  try{for(let k=0;k<20;k++){
    const out=[...all.values()].filter(x=>x.dirty).slice(0,500).map(x=>({...x,bases:[...(x.bases||[]).filter(b=>b!==x.edited),x.edited].slice(-30)}));
    if(out.length)await keep(out.filter(x=>all.get(x.id).edited===x.edited));
    const r=await ask(M.url,{key:M.key,epoch:M.epoch,since:M.seq,items:out.map(x=>({...wire(x),bases:x.bases}))}),sent=new Map(out.map(x=>[x.id,x.edited])),up=new Map();
    for(const[id,e]of sent){const c=all.get(id);if(c.edited===e)up.set(id,{...c,dirty:0,bases:[e]})}
    const got=r.items.map(valid).filter(Boolean),has=new Set(got.map(x=>x.id));
    got.forEach(x=>{const c=up.get(x.id)||all.get(x.id);if(beats(x,c))up.set(x.id,{...x,dirty:0,bases:[x.edited]})});
    if(r.fresh)for(const[id,c]of all)if(!has.has(id))up.set(id,{...(up.get(id)||c),dirty:1});
    if(up.size||r.epoch!==M.epoch||r.seq!==M.seq)await keep([...up.values()],{epoch:r.epoch,seq:r.seq,at:Date.now()});else M.at=Date.now();
    if(![...all.values()].some(x=>x.dirty))break}
  fails=0}catch(e){err=e.message;fails++}
  busy=false;status();if(again){again=false;soon()}else if(err&&!/key is wrong/.test(err)){clearTimeout(wait);wait=setTimeout(sync,Math.min(15000*2**(fails-1),3e5))}
}
function soon(){clearTimeout(wait);wait=setTimeout(sync,300)}
// looks for changes from your other devices: at once when you come back, every minute while you use it, every 5 minutes if it just sits open
const unsent=()=>[...all.values()].some(x=>x.dirty),back=()=>{acted=Date.now();if(!busy&&(acted-tried>5000||unsent()))sync()};
addEventListener('online',()=>{fails=0;sync()});addEventListener('offline',status);addEventListener('focus',back);addEventListener('pageshow',e=>{if(e.persisted)back()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)back();else if(unsent())sync()});
for(const n of['pointerdown','pointermove','keydown','wheel'])addEventListener(n,()=>{const t=Date.now(),idle=t-acted;acted=t;if(idle>6e4&&t-tried>6e4&&!busy)sync()},{passive:true,capture:true});
setInterval(()=>{const t=Date.now();if(!document.hidden&&!busy&&!(err&&fails)&&(t-acted<6e5||t-tried>=295e3))sync()},60000);
$('sync').onclick=()=>{$('s-url').value=M.url;$('s-key').value=M.key;$('s-msg').hidden=true;$('conn').open=!M.url;status();$('sd').showModal()};$('now').onclick=sync;$('s-x').onclick=()=>$('sd').close();
$('s-url').oninput=e=>{const p=e.target.value.trim().split(/\s+/);if(p.length===2){e.target.value=p[0];$('s-key').value=p[1]}};
$('s-copy').onclick=async()=>{try{await navigator.clipboard.writeText(M.url+' '+M.key);toast('Sync code copied. Keep it private: it opens your lists')}catch{toast('Copying was blocked')}$('sd').close()};
$('fs').onsubmit=async e=>{e.preventDefault();const url=$('s-url').value.trim(),key=$('s-key').value.trim(),m=$('s-msg'),b=$('fs').querySelector('.main');m.hidden=true;
  try{if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url))throw Error('The address should start with https://script.google.com/macros/s/ and end with /exec.');
    if(!key)throw Error('Enter the sync key.');if(!navigator.onLine)throw Error('Connect to the internet first.');b.disabled=true;b.textContent='Checking';
    await ask(url,{key,epoch:'',since:0,items:[]});await keep([],{url,key,epoch:'',seq:0});$('sd').close();sync()}
  catch(x){m.textContent=x.message;m.hidden=false}b.disabled=false;b.textContent='Connect'};
// export and import
$('exp').onclick=async()=>{const n='To do and done '+today()+'.json',f=new File([JSON.stringify({app:'todo-and-done',items:[...all.values()].map(wire)},null,1)],n,{type:'application/json'});
  if(/iPhone|iPad|Mac/.test(navigator.userAgent)&&navigator.canShare?.({files:[f]})){navigator.share({files:[f]}).catch(()=>{});return}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)};
$('imp').onclick=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const j=JSON.parse(await f.text()),l=j.items.map(valid).filter(x=>x&&beats(x,all.get(x.id))).map(x=>({...x,dirty:1}));await keep(l);soon();$('sd').close();toast(l.length+' item'+(l.length===1?'':'s')+' imported')}catch{toast('That file is not an export from this app')}};
try{const v=sessionStorage.getItem('view');if(v==='done'||v==='time')view=v;sessionStorage.removeItem('view')}catch{}
render();load().then(sync,()=>{toast('This browser is blocking storage, so nothing can be saved here')});
navigator.storage?.persist?.();
// update itself: look for a new version on opening or returning, then reload once nothing is half typed
if('serviceWorker'in navigator){const sw=navigator.serviceWorker,had=!!sw.controller;let ready=false,last=0,reg,poll;
  const swap=()=>{if(ready&&!document.querySelector('dialog[open]')&&!$('what').value&&!$('did').value&&!addT.get()){try{sessionStorage.setItem('view',view)}catch{}ready=false;location.reload()}};
  const look=()=>{if(reg&&!document.hidden&&navigator.onLine&&Date.now()-last>60000){last=Date.now();reg.update().catch(()=>{})}};
  sw.addEventListener('controllerchange',()=>{if(had){ready=true;swap();if(ready&&!poll)poll=setInterval(swap,5000)}});
  sw.register('sw.js').then(r=>{reg=r;look()}).catch(()=>{});
  addEventListener('focus',look);addEventListener('pageshow',look);document.addEventListener('visibilitychange',()=>{look();swap()});setInterval(look,18e5)}
}
