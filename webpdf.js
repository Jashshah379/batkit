// Web page to PDF: sends links to the BatKit Worker, which opens each page in a real browser and prints it
(()=>{
const API='https://batkit-pdf.jashshah379.workers.dev/';
const links=()=>[...new Set($('wl').value.split(/[\s,]+/).map(s=>s.trim()).filter(Boolean).map(s=>/^https?:\/\//i.test(s)?s:'https://'+s))];
const slug=(u,t)=>(t||new URL(u).hostname+new URL(u).pathname).replace(/[\\/:*?"<>|#%]+/g,'-').replace(/[-\s]+/g,' ').trim().slice(0,60)||'page';
Object.assign(tools,{'Web page to PDF':{accept:'',nofile:true,
 opts:'<label>Web links (one on each line)<textarea id="wl" rows="5" placeholder="https://example.com/page&#10;https://another.site/article" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:100%;font:inherit"></textarea></label>'+
 '<label>Page looks like<select id="wv"><option value="desktop">Computer</option><option value="phone">Phone</option></select></label>'+
 '<label>Save as<select id="wm"><option value="long">One long page</option><option value="pages">A4 style pages</option></select></label>'+
 '<label>Several links<select id="wj"><option value="each">A PDF for each link</option><option value="one">Join into one PDF</option></select></label>'+
 '<p>Needs internet. Each page is opened by a real browser online, so pictures and styles come out as you see them.</p>',

 run:async()=>{const L=links();if(!L.length)throw new Error('Paste at least one web link.');
  if(!navigator.onLine)throw new Error('You are offline. This tool needs internet.');
  const out=[],v=$('wv').value,m=$('wm').value;
  for(let i=0;i<L.length;i++){$('msg').textContent=`Loading page ${i+1} of ${L.length}…`;
   try{new URL(L[i]);let r;
    for(let t=0;;t++){r=await fetch(API+'?'+new URLSearchParams({url:L[i],view:v,mode:m}));
     if(r.ok)break;let e='';try{e=(await r.json()).error}catch(_){}
     if(/429|rate limit/i.test(e)&&t<4){for(let s=15;s>0;s--){$('msg').textContent=`Page ${i+1} of ${L.length}: waiting ${s}s (the free service allows a few pages a minute)…`;await new Promise(k=>setTimeout(k,1000))}continue}
     throw new Error(/429|rate limit/i.test(e)?'Too many pages at once. Try again in a minute.':e||'error '+r.status)}
    let t='';try{t=decodeURIComponent(r.headers.get('X-Page-Title')||'')}catch(_){}
    out.push(named(await r.blob(),slug(L[i],t)+'.pdf'))}
   catch(e){failed.push({name:L[i].replace(/^https?:\/\//,'').slice(0,40),why:e.message||'failed'})}}
  if(!out.length)throw new Error('No page could be saved. '+(failed[0]?failed[0].why:''));
  if($('wj').value=='one'&&out.length>1){const d=await PDFLib.PDFDocument.create();
   for(const f of out){const s=await PDFLib.PDFDocument.load(await f.arrayBuffer());(await d.copyPages(s,s.getPageIndices())).forEach(p=>d.addPage(p))}
   return [named(new Blob([await d.save()],{type:'application/pdf'}),'Web pages '+today('-')+'.pdf')]}
  return out}}});
Object.assign(info,{'Web page to PDF':['globe','Save whole web pages']});
renderHome()})();
