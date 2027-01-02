const C='todo-v24',F=['./','index.html','style.css','app.js','figtree.woff2','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('todo-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
// Saved copy first, so the app opens at once with or without a connection. To release a change, raise the number in C.
addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).catch(x=>{if(e.request.mode==='navigate')return c.match('./');throw x}))))});
