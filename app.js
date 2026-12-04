const $=id=>document.getElementById(id);
// heavy libraries load only when first needed, so the app opens quickly
let libs;
const need=()=>libs||(libs=Promise.all(['pdf-lib.min.js','pdf.min.js','qpdf.js'].map(src=>new Promise((ok,no)=>{
 const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no(Error('Could not load the app files. Open once while online.'))};document.head.append(s)})))
 .then(()=>{pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js'}).catch(e=>{libs=null;throw e}));
try{localStorage.removeItem('theme')}catch(e){}
const fmt='<label>Format<select id="f"><option value="jpeg">JPG</option><option value="png">PNG</option><option value="webp">WebP</option></select></label>';
const q='<label>Quality<select id="q"><option value=".85">High</option><option value=".7" selected>Medium</option><option value=".5">Small file</option></select></label>';
const size='<label>Longest side<select id="s"><option value="0">Keep original</option><option>2560</option><option>1600</option><option>1080</option></select></label>';
const kb=n=>n>1048576?(n/1048576).toFixed(2)+' MB':Math.ceil(n/1024)+' KB';
const base=f=>f.name.replace(/\.[^.]+$/,'');
let files=[],out=[],cur;

function load(file){return new Promise((ok,no)=>{const i=new Image,u=URL.createObjectURL(file);
 i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>no(Error('Cannot read '+file.name));i.src=u})}
const blob=(c,type,qual)=>new Promise((ok,no)=>c.toBlob(b=>b&&b.type==type?ok(b):no(Error('This iPhone cannot save '+type.split('/')[1].toUpperCase()+'. Choose JPG or PNG.')),type,qual));
async function image(file,type,qual,max){const i=await load(file);const k=max?Math.min(1,max/Math.max(i.width,i.height)):1;
 const c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);
 const x=c.getContext('2d');if(type=='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}
 x.drawImage(i,0,0,c.width,c.height);return {blob:await blob(c,type,qual),w:c.width,h:c.height}}
const named=(b,n)=>new File([b],n,{type:b.type});
const pdfFile=async(doc,n)=>named(new Blob([await doc.save()],{type:'application/pdf'}),n);
// a password-protected PDF gets a plain message and a button that takes it to Unlock PDF
let lockedFile=null;
const lockedMsg=f=>f.name+' is password-protected. Unlock it first.';
function isLocked(f,e){if(e.name!='PasswordException'&&!/is encrypted/i.test(e.message))return false;lockedFile=f;return true}
function offerUnlock(){const f=lockedFile;if(!f)return;const b=document.createElement('button');b.type='button';b.className='go';b.innerHTML=icon('unlock')+' Unlock it now';
 b.onclick=()=>{openTool('Unlock PDF');files=[f];list()};$('msg').append(b)}
function showLocked(f,e){if(!isLocked(f,e))return false;$('msg').textContent=lockedMsg(f);offerUnlock();return true}
const damaged=f=>Error('Cannot open '+f.name+'. It may be damaged or not really a PDF.');
const open=async f=>{try{const d=await PDFLib.PDFDocument.load(await f.arrayBuffer());d.getPageCount();return d}catch(e){throw isLocked(f,e)?Error(lockedMsg(f)):damaged(f)}};
async function render(file,scale,type,qual,each){const d=await pdfjsLib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise.catch(e=>{throw isLocked(file,e)?Error(lockedMsg(file)):damaged(file)});
 for(let n=1;n<=d.numPages;n++){$('msg').textContent=`Page ${n} of ${d.numPages}…`;
  const p=await d.getPage(n),v=p.getViewport({scale}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;
  await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;
  await each(await blob(c,type,qual),n,p.getViewport({scale:1}));c.width=c.height=0}
 await d.destroy()}
// "1-3,5" -> [[0,1,2],[4]]
function ranges(text,total){if(!text.trim())return [...Array(total).keys()].map(i=>[i]);
 return text.split(',').map(part=>{const m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  const a=m&&+m[1],b=m&&+(m[2]||m[1]);if(!m||a<1||b<a||b>total)throw Error(`Bad page range "${part}". This PDF has ${total} pages.`);
  return Array.from({length:b-a+1},(_,i)=>a-1+i)})}

const img='image/*',pdf='application/pdf';
const tools={
 'Under 200 KB':{accept:img,run:()=>seq(f=>under(f,200*1024))},
 'KYC copy':{accept:pdf+',image/*',opts:'<p>Adds "For KYC use only" and today\'s date. Photos are also made smaller than 200 KB. PDFs are watermarked, not compressed.</p>',run:()=>seq(async f=>{
   const text='For KYC use only '+today('/');
   if(isPdf(f))return markPdf(f,text);
   return under(await markImage(f,text),200*1024)})},
 'Unlock PDF':{accept:pdf,opts:'<input id="pw" type="password" placeholder="PDF password" autocomplete="off">',run:()=>seq(async f=>{
   const m=await Module({locateFile:()=>'qpdf.wasm',noInitialRun:true,print:()=>{},printErr:()=>{}});
   m.FS.writeFile('/in.pdf',new Uint8Array(await f.arrayBuffer()));
   let code;try{code=m.callMain(['--password='+$('pw').value,'--decrypt','/in.pdf','/out.pdf'])}catch(e){code=e.status}
   if(code!==0&&code!==3)throw Error('Could not unlock '+f.name+'. Check the password.');
   return named(new Blob([m.FS.readFile('/out.pdf')],{type:pdf}),base(f)+'-unlocked.pdf')})},
 'Compress images':{accept:img,opts:q+size+'<label>Target size<select id="t"><option value="0">No target</option><option value="500">Under 500 KB</option><option value="200">Under 200 KB</option><option value="100">Under 100 KB</option></select></label>',run:()=>seq(async f=>{
   const limit=+$('t').value*1024;
   if(limit){if(f.size<=limit&&f.type=='image/jpeg'&&!+$('s').value)return f;
    let max=+$('s').value;const first=await load(f);max=max||Math.max(first.width,first.height);
    for(;max>0;max=max>200?Math.round(max*.8):0)for(const qual of [.85,.7,.55,.4]){
     const t=await image(f,'image/jpeg',qual,max);if(t.blob.size<=limit)return named(t.blob,base(f)+'-small.jpg')}
    throw Error('Could not get '+f.name+' under the target.')}
   const r=await image(f,'image/jpeg',+$('q').value,+$('s').value);
   return r.blob.size<f.size?named(r.blob,base(f)+"-small.jpg"):f})},
 'Convert images':{accept:img,opts:fmt,run:()=>seq(async f=>{const t=$('f').value;
   return named((await image(f,'image/'+t,.92,0)).blob,base(f)+'.'+(t=='jpeg'?'jpg':t))})},
 'Images to PDF':{accept:img,opts:q,run:async()=>{const d=await PDFLib.PDFDocument.create();
   for(const f of files){const r=await image(f,'image/jpeg',+$('q').value,2560);
    const j=await d.embedJpg(await r.blob.arrayBuffer());d.addPage([r.w,r.h]).drawImage(j,{x:0,y:0,width:r.w,height:r.h})}
   return [await pdfFile(d,base(files[0])+'.pdf')]}},
 'Organise pages':{accept:pdf,one:true,opts:'<div id="pages"></div>',run:async()=>{
   if(!pages.length)throw Error('No pages left to save.');
   const s=await open(files[0]),d=await PDFLib.PDFDocument.create();
   const copied=await d.copyPages(s,pages.map(p=>p.i));
   copied.forEach((p,k)=>{p.setRotation(PDFLib.degrees((p.getRotation().angle+pages[k].turn)%360));d.addPage(p)});
   return [await pdfFile(d,base(files[0])+'-edited.pdf')]}},
 'Watermark':{accept:pdf+',image/*',opts:'<input id="w" placeholder="Watermark text, e.g. For KYC use only">',run:()=>{
   const text=$('w').value.trim();if(!text)throw Error('Type the watermark text.');
   return seq(async f=>{
    return isPdf(f)?markPdf(f,text):markImage(f,text)})}},
 'Merge PDFs':{accept:pdf,run:async()=>{const d=await PDFLib.PDFDocument.create();
   for(const f of files){const s=await open(f);(await d.copyPages(s,s.getPageIndices())).forEach(p=>d.addPage(p))}
   return [await pdfFile(d,base(files[0])+'-merged.pdf')]}},
 'Split PDF':{accept:pdf,one:true,opts:'<input id="r" placeholder="Pages e.g. 1-3,5 (blank = every page)">',run:async()=>{
   const s=await open(files[0]),res=[];
   for(const g of ranges($('r').value,s.getPageCount())){const d=await PDFLib.PDFDocument.create();
    (await d.copyPages(s,g)).forEach(p=>d.addPage(p));
    res.push(await pdfFile(d,`${base(files[0])}-p${g[0]+1}${g.length>1?'-'+(g[g.length-1]+1):''}.pdf`))}
   return res}},
 'PDF to images':{accept:pdf,one:true,run:async()=>{const res=[];
   await render(files[0],2,'image/jpeg',.9,(b,n)=>res.push(named(b,`${base(files[0])}-${n}.jpg`)));return res}},
 'Compress PDF':{accept:pdf,one:true,opts:q+'<p>For scans. Pages become pictures, so text can no longer be selected.</p>',run:async()=>{
   const d=await PDFLib.PDFDocument.create();
   await render(files[0],1.5,'image/jpeg',+$('q').value,async(b,n,v)=>{const j=await d.embedJpg(await b.arrayBuffer());
    d.addPage([v.width,v.height]).drawImage(j,{x:0,y:0,width:v.width,height:v.height})});
   const r=await pdfFile(d,base(files[0])+'-small.pdf');
   if(r.size>=files[0].size)throw Error('Already well compressed; keep your original.');return [r]}}
};
let failed=[];
async function seq(fn){const r=[];for(const [i,f] of files.entries()){$('msg').textContent=`File ${i+1} of ${files.length}…`;
  try{r.push(await fn(f))}catch(e){failed.push({name:f.name,why:e.message||'Failed'})}}
 if(!r.length&&failed.length)throw Error(failed.length>1?`All ${failed.length} files failed. ${failed[0].why}`:failed[0].why);return r}

let pages=[],job=0;
const isPdf=f=>f.type=='application/pdf'||/\.pdf$/i.test(f.name);
const today=sep=>{const d=new Date,p=n=>String(n).padStart(2,'0');return [p(d.getDate()),p(d.getMonth()+1),d.getFullYear()].join(sep)};
async function under(f,limit){if(f.size<=limit&&f.type=='image/jpeg')return f;const i=await load(f);
 for(let max=Math.max(i.width,i.height);max>0;max=max>200?Math.round(max*.8):0)for(const qual of [.85,.7,.55,.4]){
  const t=await image(f,'image/jpeg',qual,max);if(t.blob.size<=limit)return named(t.blob,base(f)+'-small.jpg')}
 throw Error('Could not get '+f.name+' under the target.')}
async function markImage(f,text){const i=await load(f),c=document.createElement('canvas');c.width=i.width;c.height=i.height;
 const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0);x.drawImage(stamp(text,c.width,c.height),0,0);
 return named(await blob(c,'image/jpeg',.92),base(f)+'-marked.jpg')}
async function markPdf(f,text){const d=await open(f);
 for(const p of d.getPages()){const box=p.getCropBox(),{width,height}=box,turn=((p.getRotation().angle%360)+360)%360,side=turn%180?[height,width]:[width,height];
  const png=await d.embedPng(await (await blob(stamp(text,side[0]*2,side[1]*2),'image/png')).arrayBuffer());
  const at={0:[0,0],90:[width,0],180:[width,height],270:[0,height]}[turn];
  p.drawImage(png,{x:box.x+at[0],y:box.y+at[1],width:side[0],height:side[1],rotate:PDFLib.degrees(turn)})}
 return pdfFile(d,base(f)+'-marked.pdf')}
// name_DD-MM-YYYY.ext, numbered if two would clash
function autoName(res){const seen={};return res.map(f=>{const ext=f.name.match(/\.[^.]+$/)?.[0]||'';let n=base(f).replace(/_\d\d-\d\d-\d{4}/,'')+'_'+today('-');
 seen[n+ext]=(seen[n+ext]||0)+1;if(seen[n+ext]>1)n+='-'+seen[n+ext];return named(f,n+ext)})}
function stamp(text,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
 x.translate(w/2,h/2);x.rotate(-Math.atan2(h,w));x.font='bold 100px sans-serif';
 const px=100*Math.hypot(w,h)*.7/x.measureText(text).width;x.font=`bold ${Math.min(px,Math.min(w,h)/6)}px sans-serif`;
 x.textAlign='center';x.textBaseline='middle';x.fillStyle='rgba(120,120,120,.4)';x.fillText(text,0,0);return c}
function drawPages(){const box=$('pages');if(!box)return;box.innerHTML='';
 pages.forEach((p,k)=>{const card=document.createElement('div');card.className='page';
  const im=new Image;im.src=p.src;im.style.transform=`rotate(${p.turn}deg)`;card.append(im,`Page ${p.i+1}`);
  const row=document.createElement('div');
  for(const [t,fn] of [['←',()=>{if(k)[pages[k-1],pages[k]]=[pages[k],pages[k-1]]}],['→',()=>{if(k<pages.length-1)[pages[k+1],pages[k]]=[pages[k],pages[k+1]]}],['⟳',()=>p.turn=(p.turn+90)%360],['✕',()=>pages.splice(k,1)]]){
   const b=document.createElement('button');b.textContent=t;b.onclick=()=>{fn();reset();drawPages()};row.append(b)}
  card.append(row);box.append(card)})}
async function thumbs(){const mine=++job;pages=[];drawPages();$('run').disabled=false;if(cur.preview)return cur.preview(mine);if(!$('pages')||!files[0])return;
 $('run').disabled=true;$('msg').textContent='Loading pages…';
 try{await need();const d=await pdfjsLib.getDocument({data:await files[0].arrayBuffer(),isEvalSupported:false}).promise,res=[];
  for(let n=1;n<=d.numPages&&mine==job;n++){const p=await d.getPage(n),v=p.getViewport({scale:160/p.getViewport({scale:1}).width}),c=document.createElement('canvas');
   c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;res.push({i:n-1,turn:0,src:c.toDataURL('image/jpeg',.7)})}
  if(mine==job){pages=res;drawPages();$('msg').textContent=''}await d.destroy()}
 catch(e){if(mine==job&&!showLocked(files[0],e))$('msg').textContent='Cannot open this PDF. It may be damaged.'}
 if(mine==job)$('run').disabled=false}
function reset(){out=[];$('done').hidden=true;$('printarea').replaceChildren();$('msg').textContent=''}
function list(){$('list').innerHTML='';files.forEach((f,i)=>{const li=document.createElement('li'),s=document.createElement('span');
 s.textContent=`${f.name} (${kb(f.size)})`;li.append(s);
 for(const [t,fn] of [['↑',()=>{if(i)[files[i-1],files[i]]=[files[i],files[i-1]]}],['✕',()=>files.splice(i,1)]]){
  const b=document.createElement('button');b.textContent=t;b.onclick=()=>{fn();reset();list();thumbs()};li.append(b)}
 // moving a file up only means something when there is more than one
 if(files.length<2)li.querySelector('button').remove();
 $('list').append(li)})}
// one set of line icons, drawn in the theme colour
const ICONS={upload:'M12 16V4M7 9l5-5 5 5M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4',chat:'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',bolt:'M13 3L5 14h6l-1 7 8-11h-6z',card:'M3 6h18v12H3zM6.5 15c.5-3 4.500-3 5 0M9 12a1.600 1.600 0 100-3.200 1.600 1.600 0 000 3.200M14 10h4M14 14h4',shrink:'M4 10h6V4M10 10L4 4M20 14h-6v6M14 14l6 6',swap:'M4 9a8 8 0 0114-3l2 2M20 3v5h-5M20 15a8 8 0 01-14 3l-2-2M4 21v-5h5',merge:'M8 8h12v12H8zM16 4H4v12M14 11v6M11 14h6',unlock:'M5 11h14v10H5zM8 11V7a4 4 0 017.700-1.500M12 15v2',photo:'M4 5h16v14H4zM4 17l5-5 4 4 3-3 4 4M15.500 9h.01',scissors:'M6 9a3 3 0 100-6 3 3 0 000 6M6 21a3 3 0 100-6 3 3 0 000 6M8.500 7.500L20 18M8.500 16.500L20 6',pages:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',squeeze:'M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3M4 12h16',drop:'M12 3s6 6.500 6 11a6 6 0 01-12 0c0-4.500 6-11 6-11z',export:'M13 3H5v18h14v-6M13 3l6 6M13 3v6h6M10 13h11M18 10l3 3-3 3',edit:'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',scan:'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16',sign:'M3 17c3-1 6-11 8.500-10s-3 11-.500 11 3-5 4.500-5 .500 4 2.500 4 2-1 3-2M3 21h18',number:'M10 4L8 20M16 4l-2 16M5 9h15M4 15h15',files:'M3 6a1 1 0 011-1h5l2 3h9a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1z',gem:'M7 4h10l4 5-9 11L3 9zM3 9h18M8.500 9L12 20l3.500-11M8.500 9L10 4M15.500 9L14 4',calc:'M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01',trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',history:'M3 12a9 9 0 103-6.700L3 8M3 3v5h5M12 7v5l4 2',copy:'M9 9h11v11H9zM15 5V4H4v11h1',save:'M12 4v11M7 11l5 5 5-5M4 20h16',share:'M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2',print:'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z'};
// tile colour says what kind of tool it is: blue pictures, orange PDF pages, purple marking and security
const TONE={bolt:'img',shrink:'img',swap:'img',photo:'img',scan:'img',merge:'pdf',scissors:'pdf',pages:'pdf',squeeze:'pdf',export:'pdf',number:'pdf',card:'mark',unlock:'mark',drop:'mark',edit:'mark',sign:'mark',chat:'chat'};
const icon=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const info={'Under 200 KB':['bolt','Preset for portals'],'KYC copy':['card','Preset: watermark'],'Compress images':['shrink','Smaller photos'],'Convert images':['swap','JPG, PNG, WebP'],'Merge PDFs':['merge','Join into one file'],'Unlock PDF':['unlock','Remove a password you know'],'Images to PDF':['photo','Photos into a PDF'],'Split PDF':['scissors','Pull out pages'],'Organise pages':['pages','Reorder, rotate, delete'],'Compress PDF':['squeeze','Shrink scans'],'Watermark':['drop','On PDFs and photos'],'PDF to images':['export','Save pages as JPG']};
const store={get(k){try{return JSON.parse(localStorage.getItem(k))||{}}catch(e){return {}}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let curName;
function openTool(name){need().catch(()=>{});cur=tools[name];curName=name;files=[];pages=[];job++;$('run').disabled=false;reset();list();$('title').textContent=name;$('file').value='';$('file').accept=cur.accept;$('file').multiple=!cur.one;
 $('opts').innerHTML=cur.opts||'';const saved=store.get('opts')[name]||{};
 for(const el of $('opts').querySelectorAll('select'))if(saved[el.id]!==undefined)el.value=saved[el.id];
 $('home').hidden=true;$('tool').hidden=false;scrollTo(0,0)}
function used(){const u=store.get('uses'),o=store.get('opts');u[curName]=(u[curName]||0)+1;store.set('uses',u);
 o[curName]={};for(const el of $('opts').querySelectorAll('select'))o[curName][el.id]=el.value;store.set('opts',o)}
// most used first; ties keep the default order above
function renderHome(){const u=store.get('uses'),names=Object.keys(info).sort((a,b)=>(u[b]||0)-(u[a]||0));
 $('home').innerHTML='<div id="hint"></div>';
 const grid=document.createElement('div');grid.className='grid';$('home').append(grid);
 const up='<label class="card upload" title="Pick any file"><i>'+icon('upload')+'</i><b>Pick any file</b><small>PDFs or images</small><input type="file" id="any" aria-label="Pick any file" multiple accept="application/pdf,image/*"></label>';
 for(const name of names){const wrap=document.createElement('div'),b=document.createElement('button');wrap.className='wrap';b.className='card';
  b.innerHTML=`<i data-t="${TONE[info[name][0]]}">${icon(info[name][0])}</i><b>${name}</b><small>${info[name][1]}</small>`;b.onclick=()=>openTool(name);
  wrap.append(b);grid.append(wrap)}
 const wa=document.createElement('div');wa.className='wrap';
 wa.innerHTML='<button class="card"><i data-t="chat">'+icon('chat')+'</i><b>WhatsApp chat</b><small>No need to save number</small></button>';
 wa.firstChild.onclick=()=>{const d=$('wa');d.showModal?d.showModal():d.setAttribute('open','');$('wanum').focus()};grid.prepend(wa);
 const pick=document.createElement('div');pick.className='wrap';pick.innerHTML=up;grid.prepend(pick);
 $('any').onchange=e=>suggest([...e.target.files])}
// a number typed or pasted any common way -> digits with country code; a bare 10-digit number is Indian
function waNumber(text){const t=text.trim();let d=t.replace(/\D/g,'');
 if(t.startsWith('+'))d=d.replace(/^910(?=\d{10}$)/,'91');
 else if(d.startsWith('00'))d=d.slice(2);
 else{d=d.replace(/^0(?=\d{10}$)/,'');if(d.length==10)d='91'+d}
 return d.length>=8&&d.length<=15&&d[0]!='0'?d:null}
$('waform').onsubmit=e=>{e.preventDefault();const n=waNumber($('wanum').value),m=$('wamsg').value.trim();
 if(!n)return $('waerr').textContent='Check the number. For outside India, start with + and the country code.';
 window.open('https://wa.me/'+n+(m?'?text='+encodeURIComponent(m):''),'_blank','noopener');$('wa').close()};
$('wanum').oninput=()=>$('waerr').textContent='';
$('waclose').onclick=()=>$('wa').close();
// the number is not kept anywhere
$('wa').onclose=()=>{$('waform').reset();$('waerr').textContent=''};
async function locked(f){try{const d=await pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;await d.destroy();return false}
 catch(e){if(e.name=='PasswordException')return true;throw e}}
async function suggest(picked){const hint=$('hint');if(!picked.length)return;hint.textContent='Checking…';
 let names=[],note='';
 try{await need();const pdfs=picked.filter(isPdf);
  if(pdfs.length&&pdfs.length<picked.length)note='Pick only PDFs or only images.';
  else if(pdfs.length){let n=0;for(const f of pdfs)if(await locked(f))n++;
   if(n){names=['Unlock PDF'];note=n+' locked PDF(s). Unlock first.'}
   else names=pdfs.length>1?['Merge PDFs','Watermark','KYC copy']:['Edit PDF','Organise pages','Split PDF','Compress PDF','Sign or stamp','Page numbers','Watermark','KYC copy','PDF to images']}
  else names=['Under 200 KB','Compress images','Convert images','Images to PDF','Scan to PDF','Watermark','KYC copy']}
 catch(e){note='Could not read that file.'}
 hint.textContent=note||`${picked.length} file(s). What next?`;
 for(const name of names){const b=document.createElement('button');b.innerHTML=icon(info[name][0])+' '+name;
  b.onclick=()=>{openTool(name);files=cur.one?picked.slice(0,1):picked;list();thumbs()};hint.append(b)}}
renderHome();
$('back').onclick=()=>{renderHome();$('tool').hidden=true;$('home').hidden=false};
$('file').onchange=e=>{files=cur.one?[...e.target.files]:files.concat([...e.target.files]);e.target.value='';reset();list();thumbs()};
$('opts').onchange=reset;
$('run').onclick=async()=>{reset();failed=[];lockedFile=null;if(!files.length)return $('msg').textContent='Choose a file first.';
 $('run').disabled=$('back').disabled=true;$('msg').textContent='Working…';
 try{await need();let res=autoName(await cur.run());const total=a=>a.reduce((n,f)=>n+f.size,0);
  $('msg').textContent=failed.length?`Done: ${res.length} file(s). Skipped ${failed.length}: ${failed.map(x=>x.name+' ('+x.why+')').join('; ')}`:`Done: ${res.length} file(s), ${kb(total(files))} → ${kb(total(res))}`;
  out=res;showDone();used()}catch(e){$('msg').textContent=e.message||'Failed'}
 offerUnlock();
 $('run').disabled=$('back').disabled=false};
// after a tool finishes: save to the device, send to another app, or print
const printable=f=>/^(application\/pdf|image\/(jpeg|png|webp))$/.test(f.type);
// a new name for the result; the ending (.pdf, .jpg) is kept, and several files are numbered
let made=[];
$('newname').oninput=()=>{const n=$('newname').value.replace(/[\\/:*?"<>|]/g,'-').trim();
 out=made.map((f,i)=>n?named(f,n+(made.length>1?'-'+(i+1):'')+(f.name.match(/\.[^.]+$/)?.[0]||'')):f)};
function showDone(){made=out;$('newname').value='';$('newname').placeholder='Rename: '+base(out[0])+(out.length>1?' (and others)':'');$('done').hidden=false;$('share').hidden=!navigator.canShare?.({files:out});$('print').hidden=!out.some(printable)}
// every file is saved on its own; the short gap stops browsers dropping some of a large batch
$('save').onclick=async()=>{const files=out,b=$('save');b.disabled=true;
 for(const f of files){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();
  if(files.length>1)await new Promise(ok=>setTimeout(ok,300))}
 b.disabled=false};
$('share').onclick=async()=>{try{await navigator.share({files:out})}catch(e){if(e.name!='AbortError')$('msg').textContent='Could not share. Use Save instead.'}};
// every page is drawn as a picture so phones and laptops print all of them
$('print').onclick=async()=>{const area=$('printarea'),files=out,b=$('print');b.disabled=true;area.replaceChildren();
 const add=async src=>{const img=new Image();img.src=src;area.append(img);await img.decode()};
 try{for(const f of files.filter(printable)){
   if(f.type!='application/pdf'){await add(URL.createObjectURL(f));continue}
   await need();const doc=await pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;
   try{for(let n=1;n<=doc.numPages;n++){const page=await doc.getPage(n),size=page.getViewport({scale:1}),
     view=page.getViewport({scale:Math.min(2,2000/Math.max(size.width,size.height))}),c=document.createElement('canvas');
    c.width=view.width;c.height=view.height;await page.render({canvasContext:c.getContext('2d'),viewport:view,intent:'print'}).promise;
    await add(c.toDataURL('image/jpeg',.92));c.width=c.height=0}}finally{await doc.destroy()}}
  if(out===files)print()}
 catch(e){$('msg').textContent='Could not print this file. Save it and print from Files.'}
 finally{b.disabled=false}};
// drag files anywhere: into the open tool, or onto the home screen for suggestions
const fits=f=>cur.accept.split(',').some(a=>a=='image/*'?f.type.startsWith('image/'):isPdf(f));
addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('drag')});
addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drag')});
addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('drag');
 const got=[...e.dataTransfer.files];if(!got.length||$('files').hidden||$('run').disabled)return;
 if($('tool').hidden)return suggest(got);
 const ok=got.filter(fits);if(ok.length){files=cur.one?ok.slice(0,1):files.concat(ok);reset();list();thumbs()}
 if(ok.length<got.length)$('msg').textContent='Some files are the wrong type for this tool.'});
// self-update: look for a new version on open, on return to the app and hourly; reload only when nothing would be lost
// a few seconds after opening, quietly save the PDF engines so tools also work offline
const LIBS=['qpdf.js','qpdf.wasm','pdf-lib.min.js','pdf.min.js','pdf.worker.min.js'];
if('serviceWorker' in navigator&&self.caches)navigator.serviceWorker.ready.then(()=>setTimeout(async()=>{
 for(const u of LIBS){try{if(!await caches.match(u,{ignoreSearch:true}))await fetch(u)}catch(e){return}}},4000));
const VERSION='v68';
let stale=false;
const busy=()=>(!$('tool').hidden&&(files.length||out.length))||/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName||'');
function applyUpdate(){if(!stale)return;if(!busy())return location.reload();$('update').hidden=false}
if('serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had){stale=true;applyUpdate()}});
 navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>{
  const check=()=>{applyUpdate();if(navigator.onLine)reg.update().catch(()=>{})};check();setInterval(check,36e5);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});addEventListener('online',check)
 }).catch(()=>{})}
$('hard').textContent='⟳ '+VERSION;
$('update').onclick=()=>location.reload();

// hard refresh: download every app file again, skipping all caches. Saved signature, price list and settings stay.
$('hard').onclick=async()=>{const b=$('hard'),fail=()=>{b.disabled=false;b.textContent='Could not refresh. Check internet and retry'};
 b.disabled=true;b.textContent='Refreshing…';
 try{// fetch everything first, so a poor connection never leaves the app without its offline copy
  await Promise.all(['./','index.html','app.js','tools.js','rap.js','calc.js','prices.json','sw.js','manifest.json','qpdf.js','qpdf.wasm','pdf-lib.min.js','pdf.min.js','pdf.worker.min.js','icon-180.png','icon-512.png']
   .map(async u=>{const r=await fetch(u,{cache:'reload'});if(!r.ok)throw 0;await r.arrayBuffer()}));
  if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration();if(reg)await reg.unregister()}
  if(self.caches)for(const n of await caches.keys())if(/^(batkit|filekit)-(v\d+|libs-\d+)$/.test(n))await caches.delete(n);
  try{sessionStorage.setItem('refreshed','1')}catch(e){}
  location.reload()}catch(e){fail();toast('Could not refresh. Check internet and try again')}};
function toast(text){let t=$('toast');if(!t){t=document.createElement('div');t.id='toast';t.setAttribute('role','status');document.body.append(t)}
 t.textContent=text;t.hidden=false;clearTimeout(t.timer);t.timer=setTimeout(()=>t.hidden=true,3500)}
try{if(sessionStorage.getItem('refreshed')){sessionStorage.removeItem('refreshed');toast('✓ Refreshed · '+VERSION)}}catch(e){}
// the tab bar slides away while reading further down a page and returns on the way back
{let last=0;addEventListener('scroll',()=>{const bar=document.getElementById('tabs'),max=document.documentElement.scrollHeight-innerHeight,y=Math.max(0,Math.min(scrollY,max));
 if(y<=40)bar.classList.remove('away');else if(Math.abs(y-last)<8)return;else bar.classList.toggle('away',y>last);last=y},{passive:true})}
// hidden hard refresh: hold the Calc tab
{const key=document.querySelector('#tabs [data-tab=calc]');let timer,held=false,x,y;
 const stop=()=>clearTimeout(timer);
 key.addEventListener('pointerdown',e=>{held=false;x=e.clientX;y=e.clientY;stop();if(e.button)return;
  timer=setTimeout(()=>{held=true;buzz();toast(VERSION+' · Refreshing…');setTimeout(()=>$('hard').onclick(),700)},800)});
 key.addEventListener('pointermove',e=>{if(Math.abs(e.clientX-x)+Math.abs(e.clientY-y)>12)stop()});
 for(const n of ['pointerup','pointercancel','pointerleave'])key.addEventListener(n,stop);
 key.addEventListener('contextmenu',e=>e.preventDefault());
 // letting go after a hold must not also count as a tap
 key.addEventListener('click',e=>{if(held){held=false;e.stopImmediatePropagation();e.preventDefault()}},true)}
// a short tick on each tap. Android vibrates; iPhones up to iOS 26.4 click through a hidden switch, newer ones block it
function buzz(){if(navigator.vibrate)return navigator.vibrate(8);
 const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.setAttribute('switch','');l.append(i);l.style.display='none';document.head.append(l);l.click();l.remove()}
if(matchMedia('(pointer:coarse)').matches)addEventListener('click',e=>{if(e.isTrusted&&e.target.closest?.('button'))buzz()},true);
