'use strict';
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const par=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const shift=(s,n)=>{const d=par(s);d.setDate(d.getDate()+n);return iso(d)},today=()=>iso(new Date());
const fmt=(s,o)=>par(s).toLocaleDateString('en-GB',o),long=s=>fmt(s,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const ok=s=>/^\d{4}-\d\d-\d\d$/.test(s||'');
let items=[],live=false,view='todo',pick='today',sel=null,month=null,editing=null,tt,lastDay=today();
const day=()=>sel||today();
const CHECK='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="var(--blue)"/><path d="M7 12.5l3.4 3.4L17 9" fill="none" stroke="var(--on)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function toast(m,undo){clearTimeout(tt);const t=$('toast');t.firstChild.textContent=m;t.lastChild.hidden=!undo;t.lastChild.onclick=()=>{t.hidden=true;undo()};t.hidden=false;tt=setTimeout(()=>t.hidden=true,undo?8000:6000)}
const save=async o=>{const c=all.get(o.id);o={text:'',notes:'',due:null,done:false,doneOn:null,doneAt:null,created:Date.now(),deleted:false,...c,...o,edited:Math.max(Date.now(),(c?.edited||0)+1),dirty:1};
  try{await keep([o])}catch{toast('That could not be saved on this device');return false}soon();return true};
const put=(id,o)=>save({id,...o});
async function create(o,input){const t=input.value;input.value='';if(!await save({id:crypto.randomUUID(),...o,due:o.due||null})&&!input.value)input.value=t}
const li=(x,sub,late)=>`<li><button class="tick" data-t="${esc(x.id)}" aria-label="${x.done?'Move back to To do':'Mark as done'}: ${esc(x.text)}">${x.done?CHECK:'<i></i>'}</button><button class="it" data-e="${esc(x.id)}">${esc(x.text)}${sub?`<small class="${late?'late':''}">${esc(sub)}</small>`:''}${x.notes?`<small>${esc(x.notes)}</small>`:''}</button></li>`;
function html(el,h){if(el._h===h)return;const a=document.activeElement,k=el.contains(a)&&['t','e','day'].find(k=>a.dataset[k]),v=k&&a.dataset[k];el.innerHTML=el._h=h;if(k)[...el.querySelectorAll('[data-'+k+']')].find(b=>b.dataset[k]===v)?.focus()}
function render(){
  const T=today(),open=items.filter(x=>!x.done),done=items.filter(x=>x.done&&ok(x.doneOn));
  $('date').textContent=fmt(T,{weekday:'long',day:'numeric',month:'long'});
  for(const v of['todo','done']){$(v).hidden=view!==v;$('t-'+v).setAttribute('aria-selected',view===v)}
  document.querySelectorAll('[data-d]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.d===pick));
  if(!ok(pick))$('due').value='';
  // to do
  open.sort((a,b)=>(a.due||'9')<(b.due||'9')?-1:(a.due||'9')>(b.due||'9')?1:a.created-b.created);
  const tm=shift(T,1),G=[['Overdue',x=>x.due&&x.due<T],['Today',x=>x.due===T],['Tomorrow',x=>x.due===tm],['Later',x=>x.due>tm],['No date',x=>!x.due]];
  const late=open.filter(G[0][1]).length,now=open.filter(G[1][1]).length,dn=done.filter(x=>x.doneOn===T).length;
  if(live){
    $('sum').textContent=[late&&late+' overdue',now+' due today',dn+' done today'].filter(Boolean).join(', ');
    html($('tl'),open.length?G.map(([n,f])=>{const r=open.filter(f);return r.length?`<h3 class="${n==='Overdue'?'late':''}">${n}</h3><ul>${r.map(x=>li(x,n==='Overdue'||n==='Later'?fmt(x.due,{weekday:'short',day:'numeric',month:'short',year:x.due.slice(0,4)===T.slice(0,4)?undefined:'numeric'}):'',n==='Overdue')).join('')}</ul>`:''}).join(''):'<p class="none">Nothing to do. Add your first task above; tick it when it is finished and it moves to What was done.</p>');
  }
  // done
  const D=day(),q=$('q').value.trim().toLowerCase();$('byday').hidden=!!q;
  if(q){
    const r=done.filter(x=>(x.text+' '+(x.notes||'')).toLowerCase().includes(q)).sort((a,b)=>a.doneOn<b.doneOn?1:a.doneOn>b.doneOn?-1:a.edited-b.edited),days=[...new Set(r.map(x=>x.doneOn))];
    html($('dl'),r.length?days.slice(0,200).map(d=>`<h3>${long(d)}</h3><ul>${r.filter(x=>x.doneOn===d).map(x=>li(x)).join('')}</ul>`).join(''):'<p class="none">Nothing you have done matches that search.</p>');
  }else{
    const n={};done.forEach(x=>n[x.doneOn]=(n[x.doneOn]||0)+1);
    const m=month||D.slice(0,7),f=par(m+'-01'),len=new Date(f.getFullYear(),f.getMonth()+1,0).getDate();
    $('mn').textContent=f.toLocaleDateString('en-GB',{month:'long',year:'numeric'});
    html($('grid'),['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<span>${d}</span>`).join('')+Array.from({length:len},(_,i)=>{const d=m+'-'+String(i+1).padStart(2,'0');return`<button data-day="${d}" ${i?'':`style="grid-column:${(f.getDay()+6)%7+1}"`} class="${n[d]?'has ':''}${d===T?'tod ':''}${d===D?'sel':''}" aria-label="${long(d)}, ${n[d]||0} done" aria-pressed="${d===D}">${i+1}<em>${n[d]||''}</em></button>`}).join(''));
    $('dn').textContent=fmt(D,{weekday:'long',day:'numeric',month:'long'});$('dx').disabled=D>=T;$('dx').style.opacity=D>=T?.3:1;
    const r=done.filter(x=>x.doneOn===D).sort((a,b)=>(a.doneAt||a.created)-(b.doneAt||b.created));
    if(live)html($('dl'),r.length?`<ul>${r.map(x=>li(x)).join('')}</ul>`:'<p class="none">Nothing logged for this day.</p>');
  }
}
const go=d=>{sel=d===today()?null:d;month=null;render()};
$('t-todo').onclick=()=>{view='todo';render()};$('t-done').onclick=()=>{view='done';render()};
document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{pick=b.dataset.d;render()});
$('due').onchange=e=>{pick=e.target.value||'today';render()};
$('fa').onsubmit=e=>{e.preventDefault();const i=$('what'),text=i.value.trim();if(text)create({text,due:pick==='today'?today():pick==='tomorrow'?shift(today(),1):pick},i);i.focus()};
$('fd').onsubmit=e=>{e.preventDefault();const i=$('did'),text=i.value.trim();if(!text)return;if(day()>today()){toast('That day has not happened yet. Add it to To do instead');return}create({text,done:true,doneOn:day()},i);i.focus()};
$('q').oninput=render;
const mon=n=>{const f=par((month||day().slice(0,7))+'-01');f.setMonth(f.getMonth()+n);month=iso(f).slice(0,7);render()};
$('mp').onclick=()=>mon(-1);$('mx').onclick=()=>mon(1);$('dp').onclick=()=>go(shift(day(),-1));$('dx').onclick=()=>go(shift(day(),1));$('dt').onclick=()=>go(today());
$('grid').onclick=e=>{const b=e.target.closest('[data-day]');if(b)go(b.dataset.day)};
document.querySelector('main').addEventListener('click',async e=>{
  const t=e.target.closest('[data-t]'),b=e.target.closest('[data-e]');
  if(t){const x=items.find(y=>y.id===t.dataset.t);if(!x)return;const was={done:!!x.done,doneOn:x.doneOn||null,doneAt:x.doneAt||null};
    if(await put(x.id,x.done?{done:false,doneOn:null,doneAt:null}:{done:true,doneOn:today(),doneAt:Date.now()}))toast(was.done?'Moved back to To do':'Done, logged under today',()=>put(x.id,was))}
  if(b)edit(b.dataset.e);
});
function edit(id,draft){const x=items.find(y=>y.id===id);if(!x)return;editing=id;const v=draft||[x.text,(x.done?x.doneOn:x.due)||'',x.notes||''];
  $('e-dl').textContent=x.done?'Done on':'Due date (optional)';$('e-date').required=!!x.done;$('e-date').max=x.done?today():'';[$('e-text').value,$('e-date').value,$('e-notes').value]=v;if(!$('ed').open)$('ed').showModal()}
$('ed').onclose=()=>editing=null;$('e-x').onclick=()=>$('ed').close();
$('fe').onsubmit=async e=>{e.preventDefault();const x=items.find(y=>y.id===editing),text=$('e-text').value.trim();if(!x){$('ed').close();return}if(!text){$('e-text').focus();return}
  const d=$('e-date').value||null;if(await put(x.id,{text,notes:$('e-notes').value.trim(),...(x.done?{doneOn:d}:{due:d})}))$('ed').close()};
$('e-del').onclick=async()=>{const x=items.find(y=>y.id===editing);if(!x)return;if(await put(x.id,{deleted:true})){$('ed').close();toast('Deleted',()=>put(x.id,{deleted:false}))}};
setInterval(()=>{const t=today();if(t!==lastDay){lastDay=t;render()}},30000);

// storage on this device
const all=new Map(),req=r=>new Promise((a,b)=>{r.onsuccess=()=>a(r.result);r.onerror=()=>b(r.error)});
const opened=(()=>{const r=indexedDB.open('todo-and-done',1);r.onupgradeneeded=()=>{r.result.createObjectStore('items',{keyPath:'id'});r.result.createObjectStore('meta')};return req(r)})();
const chan='BroadcastChannel'in window?new BroadcastChannel('todo-and-done'):null;
const show=()=>{items=[...all.values()].filter(x=>!x.deleted);render();status()};
async function keep(list,meta){const t=(await opened).transaction(['items','meta'],'readwrite');
  list.forEach(x=>t.objectStore('items').put(x));for(const k in meta)t.objectStore('meta').put(meta[k],k);
  await new Promise((a,b)=>{t.oncomplete=a;t.onerror=t.onabort=()=>b(t.error)});
  list.forEach(x=>all.set(x.id,x));Object.assign(M,meta);show();chan?.postMessage(1)}
async function load(){const t=(await opened).transaction(['items','meta']),i=req(t.objectStore('items').getAll()),k=req(t.objectStore('meta').getAllKeys()),v=req(t.objectStore('meta').getAll());
  const[I,K,V]=await Promise.all([i,k,v]);I.forEach(x=>{const c=all.get(x.id);if(!c||x.edited>=c.edited)all.set(x.id,x)});K.forEach((n,j)=>M[n]=V[j]);live=true;show()}
if(chan)chan.onmessage=()=>load();
// Google Drive sync
const M={url:'',key:'',epoch:'',seq:0,at:0};let busy=false,again=false,err='',wait;
const body=x=>JSON.stringify([x.text,x.notes,x.due,x.done,x.doneOn,x.doneAt,x.created,x.deleted]);
const beats=(a,b)=>!b||(a.edited!==b.edited?a.edited>b.edited:body(a)>body(b));
const valid=x=>{const n=v=>Number.isFinite(v)?v:null,d=v=>ok(v)?v:null;return x&&/^[\w-]{1,64}$/.test(x.id)&&Number.isFinite(x.edited)?{id:x.id,text:String(x.text||'').slice(0,500),notes:String(x.notes||'').slice(0,20000),due:d(x.due),done:!!x.done,doneOn:d(x.doneOn),doneAt:n(x.doneAt),created:n(x.created)||0,edited:x.edited,deleted:!!x.deleted}:null};
function status(){const n=[...all.values()].filter(x=>x.dirty).length,b=$('sync'),time=M.at&&new Date(M.at).toLocaleString('en-GB',new Date(M.at).toDateString()===new Date().toDateString()?{timeStyle:'short'}:{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  b.textContent=!M.url?'Set up sync':busy?'Syncing':!navigator.onLine?'Offline'+(n?', '+n+' to sync':''):err?'Sync failed':n?n+' to sync':'Synced '+(time||'');
  $('bk').textContent='Everything is saved on this device, so the app works offline. '+(!M.url?'Sync is not set up here yet.':err&&navigator.onLine?err:time?'Last synced with Google Drive: '+time+'.':'')}
async function ask(url,o){const c=new AbortController(),t=setTimeout(()=>c.abort(),45000);
  try{const r=await fetch(url,{method:'POST',body:JSON.stringify(o),headers:{'Content-Type':'text/plain;charset=utf-8'},credentials:'omit',signal:c.signal});let j;try{j=JSON.parse(await r.text())}catch{throw Error('Google did not answer as expected. Check that the web app is deployed with access set to Anyone.')}
    if(!j.ok)throw Error(j.error==='key'?'The sync key is wrong. Check it in Sync settings.':j.error==='busy'?'Another device is syncing. It will try again shortly.':'Google Drive sync error: '+j.error);return j}
  catch(e){throw e.name==='AbortError'||e instanceof TypeError?Error('Google Drive could not be reached. Your changes are safe here and will sync later.'):e}
  finally{clearTimeout(t)}}
async function sync(){
  if(!M.url||!navigator.onLine){status();return}if(busy){again=true;return}
  busy=true;err='';status();
  try{for(let k=0;k<20;k++){
    const out=[...all.values()].filter(x=>x.dirty).slice(0,500),r=await ask(M.url,{key:M.key,epoch:M.epoch,since:M.seq,items:out.map(({dirty,...x})=>x)}),sent=new Map(out.map(x=>[x.id,x.edited])),up=new Map();
    for(const[id,e]of sent){const c=all.get(id);if(c.edited===e)up.set(id,{...c,dirty:0})}
    const got=r.items.map(valid).filter(Boolean),has=new Set(got.map(x=>x.id));
    got.forEach(x=>{const c=up.get(x.id)||all.get(x.id);if(beats(x,c))up.set(x.id,{...x,dirty:0})});
    if(r.fresh)for(const[id,c]of all)if(!has.has(id))up.set(id,{...(up.get(id)||c),dirty:1});
    await keep([...up.values()],{epoch:r.epoch,seq:r.seq,at:Date.now()});
    if(![...all.values()].some(x=>x.dirty))break}
  }catch(e){err=e.message}
  busy=false;status();if(again){again=false;soon()}
}
function soon(){clearTimeout(wait);wait=setTimeout(sync,1500)}
addEventListener('online',sync);addEventListener('offline',status);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});setInterval(()=>{if(!document.hidden)sync()},120000);
const openS=()=>{$('s-url').value=M.url;$('s-key').value=M.key;$('s-msg').hidden=true;$('s-copy').hidden=!M.url;$('sd').showModal()};
$('sync').onclick=()=>M.url?sync():openS();$('setup').onclick=openS;$('s-x').onclick=()=>$('sd').close();
$('s-url').oninput=e=>{const p=e.target.value.trim().split(/\s+/);if(p.length===2){e.target.value=p[0];$('s-key').value=p[1]}};
$('s-copy').onclick=async()=>{try{await navigator.clipboard.writeText(M.url+' '+M.key);toast('Sync code copied. Keep it private: it opens your lists')}catch{toast('Copying was blocked')}$('sd').close()};
$('fs').onsubmit=async e=>{e.preventDefault();const url=$('s-url').value.trim(),key=$('s-key').value.trim(),m=$('s-msg'),b=$('fs').querySelector('.main');m.hidden=true;
  try{if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url))throw Error('The address should start with https://script.google.com/macros/s/ and end with /exec.');
    if(!key)throw Error('Enter the sync key.');if(!navigator.onLine)throw Error('Connect to the internet first.');b.disabled=true;b.textContent='Checking';
    await ask(url,{key,epoch:'',since:0,items:[]});await keep([],{url,key,epoch:'',seq:0});$('sd').close();sync()}
  catch(x){m.textContent=x.message;m.hidden=false}b.disabled=false;b.textContent='Connect'};
// export and import
$('exp').onclick=async()=>{const n='To do and done '+today()+'.json',f=new File([JSON.stringify({app:'todo-and-done',items:[...all.values()].map(({dirty,...x})=>x)},null,1)],n,{type:'application/json'});
  if(/iPhone|iPad|Mac/.test(navigator.userAgent)&&navigator.canShare?.({files:[f]})){navigator.share({files:[f]}).catch(()=>{});return}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)};
$('imp').onclick=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const j=JSON.parse(await f.text()),l=j.items.map(valid).filter(x=>x&&beats(x,all.get(x.id))).map(x=>({...x,dirty:1}));await keep(l);soon();toast(l.length+' item'+(l.length===1?'':'s')+' imported')}catch{toast('That file is not an export from this app')}};
render();load().then(sync,()=>{$('sum').textContent='This browser is blocking storage, so nothing can be saved here'});
navigator.storage?.persist?.();
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
}
