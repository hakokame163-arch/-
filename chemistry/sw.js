// 一度開けばオフラインでも使えるようにする。更新時は V を変える。
const V="chem-1",F=["./","index.html","style.css","data-core.js","data-tools.js","app.js","icon.svg","icon.png","manifest.webmanifest"];
self.addEventListener("install",e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("chem-")&&x!=V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{if(e.request.method!="GET")return;const own=e.request.url.startsWith(self.registration.scope);if(!own&&!/fonts\.(googleapis|gstatic)\.com/.test(e.request.url))return;
 e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(k=>k.put(e.request,c));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||Response.error())))});
