// small site files are replaced on every version; the big PDF engines live in their own cache and are kept between versions
const C='batkit-v106',L='batkit-libs-1';
const CORE=['./','index.html','app.js','tools.js','rap.js','calc.js','stones.js','webpdf.js','brokerage.js','commas.js','prices.json','manifest.json','icon-180.png','icon-512.png','favicon-192.png','favicon-32.png','favicon-16.png','favicon.ico'];
const LIBS=['qpdf.js','qpdf.wasm','pdf-lib.min.js','pdf.min.js','pdf.worker.min.js','tesseract.min.js','tess-worker.min.js','tess-core.wasm.js','tess-core-simd.wasm.js','eng.traineddata.gz'];
const isLib=u=>LIBS.some(n=>new URL(u).pathname.endsWith('/'+n));
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const libs=await caches.open(L);
 // the engines an older version already saved are moved over, not downloaded again
 for(const n of LIBS)if(!await libs.match(n)){const old=await caches.match(n,{ignoreSearch:true});if(old)await libs.put(n,old)}
 for(const n of await caches.keys())if(/^(batkit|filekit)-v\d+$/.test(n)&&n!==C)await caches.delete(n);
 await clients.claim()})()));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!='GET')return;
 e.respondWith(isLib(r.url)?
  caches.open(L).then(async c=>await c.match(r,{ignoreSearch:true})||fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x})):
  caches.open(C).then(c=>c.match(r,{ignoreSearch:true})).then(x=>x||fetch(r)))});
