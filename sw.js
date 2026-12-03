const C='batkit-v43',A=['./','index.html','app.js','tools.js','rap.js','calc.js','prices.json','qpdf.js','qpdf.wasm','pdf-lib.min.js','pdf.min.js','pdf.worker.min.js','jszip.min.js','manifest.json','icon-180.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(A.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>/^(batkit|filekit)-v\d+$/.test(n)&&n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request))));
