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
// a password-protected PDF gets a plain message and a button that takes it to Lock & unlock PDF
let lockedFile=null;
const lockedMsg=f=>f.name+' is password-protected. Unlock it first.';
function isLocked(f,e){if(e.name!='PasswordException'&&!/is encrypted/i.test(e.message))return false;lockedFile=f;return true}
function offerUnlock(){const f=lockedFile;if(!f)return;const b=document.createElement('button');b.type='button';b.className='go';b.innerHTML=icon('unlock')+' Unlock it now';
 b.onclick=()=>{openTool('Lock & unlock PDF');files=[f];list();thumbs()};$('msg').append(b)}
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
 'Compress':{accept:pdf+',image/*',preview:compressShow,opts:q+'<div id="cimg">'+size+'<label>Target size<select id="t"><option value="200" selected>Under 200 KB</option><option value="500">Under 500 KB</option><option value="100">Under 100 KB</option><option value="0">No target</option></select></label></div><p id="cnote"></p>',run:()=>seq(f=>isPdf(f)?compressPdf(f):compressImage(f))},
 'Convert':{accept:pdf+',image/*',opts:fmt.replace('<option value="webp">WebP</option>','<option value="webp">WebP</option><option value="xlsx">Excel (.xlsx)</option>')+'<p id="cvnote">Photos change format. Each PDF page becomes a picture.</p>',init:()=>{const say=()=>{$('cvnote').textContent=$('f').value=='xlsx'?'Reads the text and tables from pictures and PDFs into one Excel sheet. Check the numbers after, as photos can be misread. For diamond reports use Diamond details to Excel.':'Photos change format. Each PDF page becomes a picture.';$('run').textContent=$('f').value=='xlsx'?'Make Excel':'Start'};$('f').onchange=()=>{say();reset()};say()},run:async()=>{const t=$('f').value,ext=t=='jpeg'?'jpg':t;if(t=='xlsx')return excelRun();
   const res=await seq(async f=>{if(!isPdf(f))return [named((await image(f,'image/'+t,.92,0)).blob,base(f)+'.'+ext)];
    const pages=[];await render(f,2,'image/'+t,.9,(b,n)=>pages.push(named(b,`${base(f)}-${n}.${ext}`)));return pages});
   return res.flat()}},
 'Organise & split':{accept:pdf,one:true,opts:'<label>Save as<select id="om"><option value="one">One PDF</option><option value="each">Every page separately</option><option value="ranges">Page ranges, one file each</option></select></label><input id="r" placeholder="Pages e.g. 1-3,5"><div id="pages"></div>',init:()=>{const show=()=>$('r').style.display=$('om').value=='ranges'?'':'none';$('om').onchange=show;show()},run:async()=>{
   if(!pages.length)throw Error('No pages left to save.');
   const mode=$('om').value;if(mode=='ranges'&&!$('r').value.trim())throw Error('Type the pages, e.g. 1-3,5.');
   // page numbers mean the order shown on screen, after any moving or removing
   const groups=mode=='one'?[pages.map((p,i)=>i)]:ranges(mode=='each'?'':$('r').value,pages.length);
   const s=await open(files[0]),res=[];
   for(const g of groups){const d=await PDFLib.PDFDocument.create(),picked=g.map(k=>pages[k]);
    (await d.copyPages(s,picked.map(p=>p.i))).forEach((p,k)=>{p.setRotation(PDFLib.degrees((p.getRotation().angle+picked[k].turn)%360));d.addPage(p)});
    res.push(await pdfFile(d,base(files[0])+(mode=='one'?'-edited':`-p${g[0]+1}${g.length>1?'-'+(g[g.length-1]+1):''}`)+'.pdf'))}
   return res}},
 'Watermark & KYC':{accept:pdf+',image/*',preview:markShow,init:markInit,opts:'<label>Text on top (change it as you like)<input id="w" autocomplete="off"></label><button type="button" id="wkyc">↺ KYC text with today\'s date</button><label class="check"><input type="checkbox" id="wsmall" checked>Make photos smaller than 200 KB</label><div class="stage" id="wstage"></div>',run:()=>{
   const text=$('w').value.trim();if(!text)throw Error('Type the text to put on top.');
   const small=$('wsmall').checked;
   return seq(async f=>{if(isPdf(f))return markPdf(f,text);const m=await markImage(f,text);return small?under(m,200*1024):m})}},
 'Lock & unlock PDF':{accept:pdf,preview:lockShow,init:lockInit,clear:lockClear,opts:`<div class="lk"><div id="lstat"></div>
  <div class="seg2" role="group" aria-label="Do what"><button type="button" data-m="unlock" aria-pressed="true">Unlock</button><button type="button" data-m="lock" aria-pressed="false">Lock</button></div>
  <select id="lm" hidden><option value="unlock">Unlock</option><option value="lock">Lock</option></select>
  <div class="pwrow"><input id="pw" type="password" placeholder="Password" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><span class="pwbtns"><button type="button" id="pwcase" class="cs1" title="Switch between ALL CAPITALS and small letters" aria-label="Switch between all capitals and small letters">↑</button><button type="button" id="pwpaste">Paste</button><button type="button" id="pweye">Show</button></span></div>
  <div class="pwrow" id="pw2row"><input id="pw2" type="password" placeholder="Type the password again" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"></div>
  <div id="pwcaps"></div>
  <div id="pwmanyrow"><button type="button" id="pwmanybtn">+ Try several passwords</button><textarea id="pwmany" rows="4" hidden placeholder="One password on each line. Every file is tried with all of them." autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></div>
  <button type="button" id="pwgen">Make a strong password</button>
  <div id="pwhint"></div>
  <details id="lkmore"><summary>More options</summary>
   <div id="lkopts"><label class="check"><input type="checkbox" id="lkopen" checked>Ask for the password to open the PDF</label>
   <label class="check"><input type="checkbox" id="lkprint">Block printing</label><label class="check"><input type="checkbox" id="lkcopy">Block copying text</label><label class="check"><input type="checkbox" id="lkedit">Block editing</label></div>
   <label class="check"><input type="checkbox" id="pwsave">Remember this password on this device</label>
   <div id="pwsaved"></div></details><button type="button" id="lkdrop" hidden></button><button type="button" id="lkretry" hidden>Keep only the files that failed</button></div>`,run:async()=>{
   const lock=$('lm').value=='lock',pw=$('pw').value,listed=lockMany(),saved=lockSaved(),want=$('lkopen').checked,cant={print:$('lkprint').checked,copy:$('lkcopy').checked,edit:$('lkedit').checked};
   lockResult=new Map;
   if(lock){if(!want&&!cant.print&&!cant.copy&&!cant.edit)throw Error('Choose a password to open the PDF, or something to block.');
    if(!pw){$('pw').focus();throw Error('Type a password to lock with.')}
    if(pw!==$('pw2').value){$('pw2').focus();throw Error('The two passwords do not match.')}}
   else if(!pw&&!listed.length&&lockInfo.some(Boolean)&&!saved.length){$('pw').focus();throw Error('Type the password to unlock.')}
   const run1=async(f,args)=>{const m=await Module({locateFile:()=>'qpdf.wasm',noInitialRun:true,print:()=>{},printErr:()=>{}});
    m.FS.writeFile('/in.pdf',new Uint8Array(await f.arrayBuffer()));let code;try{code=m.callMain(args)}catch(e){code=e.status}
    return code===0||code===3?new Blob([m.FS.readFile('/out.pdf')],{type:pdf}):null};
   let lastOk;
   try{return await seq(async f=>{try{let blob,how='';
    if(lock){if(lockInfo[files.indexOf(f)])throw Error(f.name+' is already locked. Unlock it first.');
     const args=['--encrypt',want?pw:'',pw,'256'];if(cant.print)args.push('--print=none');if(cant.copy)args.push('--extract=n');if(cant.edit)args.push('--modify=none');args.push('--','/in.pdf','/out.pdf');
     blob=await run1(f,args);if(!blob)throw Error('Could not lock '+f.name+'.');if($('pwsave').checked)lockSave(pw)}
    else{const tries=[...new Set([lastOk,pw,...listed,...saved].filter(x=>x!==undefined))];
     for(const t of tries){blob=await run1(f,['--password='+t,'--decrypt','/in.pdf','/out.pdf']);if(blob){lastOk=t;how=t===pw?'':listed.includes(t)?t:'saved password';if(t&&(t===pw||listed.includes(t))&&$('pwsave').checked)lockSave(t);break}}
     if(!blob)throw Error('Wrong password for '+f.name+(tries.length>1?'. None of the '+tries.length+' passwords worked.':'. Check it and try again.'))}
    lockResult.set(f,{ok:true,how});return named(blob,base(f)+(lock?'-locked':'-unlocked')+'.pdf')}
    catch(e){lockResult.set(f,{ok:false,why:e.message});throw e}})}
   catch(e){if(!lock){$('pw').focus();$('pw').select()}throw e}
   finally{lockAfter()}}},
 'Merge PDFs':{accept:pdf,run:async()=>{const d=await PDFLib.PDFDocument.create();
   for(const f of files){const s=await open(f);(await d.copyPages(s,s.getPageIndices())).forEach(p=>d.addPage(p))}
   return [await pdfFile(d,base(files[0])+'-merged.pdf')]}}
};
// the first page of the first file with the text on it, redrawn as you type
let markPage=null;
const kycText=()=>'For KYC use only '+today('/');
function markDraw(){const c=$('wcanvas');if(!c||!markPage)return;const x=c.getContext('2d'),text=$('w').value.trim();
 x.drawImage(markPage,0,0);if(text)x.drawImage(stamp(text,c.width,c.height),0,0)}
async function markShow(mine){const stage=$('wstage');stage.innerHTML='';markPage=null;const f=files[0];if(!f)return;
 try{let page=document.createElement('canvas');
  if(isPdf(f)){await need();const d=await pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise,p=await d.getPage(1),v=p.getViewport({scale:900/p.getViewport({scale:1}).width});
   page.width=v.width;page.height=v.height;await p.render({canvasContext:page.getContext('2d'),viewport:v}).promise;await d.destroy()}
  else{const i=await load(f),k=Math.min(1,900/i.width);page.width=Math.round(i.width*k);page.height=Math.round(i.height*k);
   const x=page.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,page.width,page.height);x.drawImage(i,0,0,page.width,page.height)}
  if(mine!=job)return;
  markPage=page;const c=document.createElement('canvas');c.id='wcanvas';c.width=page.width;c.height=page.height;stage.innerHTML='';stage.append(c);markDraw()}
 catch(e){if(mine==job&&!showLocked(f,e))$('msg').textContent='Cannot show a preview of '+f.name+'.'}}
function markInit(){$('w').value=kycText();$('w').oninput=()=>{reset();markDraw()};$('wkyc').onclick=()=>{$('w').value=kycText();reset();markDraw()}}
// Lock & unlock: a locked PDF is set to unlock, any other to lock; the screen says which files are locked
let lockInfo=[],lockResult=new Map;
const lockSaved=()=>store.get('pwsaved').list||[];
function lockSave(p){if(!p)return;const l=lockSaved().filter(x=>x!==p);l.unshift(p);store.set('pwsaved',{list:l.slice(0,30)});lockSavedShow()}
const lockMany=()=>$('pwmany')?[...new Set($('pwmany').value.split(/[\s,;]+/).filter(Boolean))]:[];
function lockSavedShow(){const el=$('pwsaved');if(!el)return;const n=lockSaved().length;el.innerHTML='';if(!n)return;
 el.append(n+' saved password'+(n==1?'':'s')+' on this device. They are tried on every file you unlock. ');const b=document.createElement('button');b.type='button';b.id='pwclear';b.textContent='Clear saved';
 b.onclick=()=>{store.set('pwsaved',{list:[]});lockSavedShow();lockHint()};el.append(b)}
function lockStat(){const N=files.length,n=lockInfo.filter(Boolean).length,t=$('lstat');if(!t)return;
 t.textContent=!N?'Choose PDFs. BatKit checks which ones are locked.':lockInfo.length<N?'Checking…':
  n==N?(N==1?'This PDF is locked. Type its password to unlock it.':'All '+N+' PDFs are locked. Every password you add is tried on all of them.'):
  !n?(N==1?'This PDF is not locked. Choose a password to lock it.':'None of these PDFs are locked. Choose a password to lock them.'):
  n+' of '+N+' PDFs are locked. Every password you add is tried on all of them.'}
function lockDropShow(){const b=$('lkdrop');if(!b)return;const open=lockInfo.filter(v=>v===false).length,lk=lockInfo.filter(Boolean).length;b.hidden=!(open&&lk);b.textContent='Remove the '+open+' open PDF'+(open==1?'':'s')+' (not locked)'}
function lockBadges(){[...$('list').children].forEach((li,i)=>{li.querySelector('.badge')?.remove();const r=lockResult.get(files[i]),v=lockInfo[i];if(r===undefined&&v===undefined)return;
 const b=document.createElement('span');b.className='badge';
 if(r){b.textContent=r.ok?(r.how?'Done · '+r.how:'Done'):(/Wrong/.test(r.why)?'Wrong password':'Failed');if(!r.ok)b.classList.add('bad')}
 else b.textContent=v===null?'Cannot read':v?'Locked':'Open';
 li.querySelector('span').after(b)})}
function lockAfter(){lockBadges();const bad=[...lockResult.values()].some(r=>!r.ok);$('lkretry').hidden=!bad||[...lockResult.values()].every(r=>!r.ok)}
const isUp=v=>v&&v===v.toUpperCase()&&v!==v.toLowerCase();
function lockHint(){const h=$('pwhint');if(!h)return;$('pwcase').textContent=isUp($('pw').value)?'↓':'↑';const m=$('lm').value,a=$('pw').value,c=$('pw2').value,sv=lockSaved().length;h.className='';
 if(m!='lock'){const n=lockMany().length+(a?1:0);if(n>1){h.textContent=n+' passwords will be tried on every file. The one that opens each file is shown next to it.';return}h.textContent=files.length&&lockInfo.length&&lockInfo.every(Boolean)?(sv?'Saved passwords are tried too, so this can stay empty.':''):'A PDF that opens freely can still block printing or editing. Leave the password empty to remove those blocks.';return}
 if(!a)h.textContent='Anyone with the password can open the PDF. BatKit cannot recover a lost password.';
 else if(a.length<6){h.textContent='Short password. 6 or more characters is safer.';h.className='bad'}
 else if(c&&a!==c){h.textContent='The two passwords do not match.';h.className='bad'}
 else if(c){h.textContent='Passwords match.';h.className='ok'}
 else h.textContent='Type it again to confirm.'}
function lockSet(m){$('lm').value=m;const lock=m=='lock';for(const b of document.querySelectorAll('.seg2 button'))b.setAttribute('aria-pressed',b.dataset.m==m);
 for(const id of ['pw2row','pwgen','lkopts'])$(id).style.display=lock?'':'none';$('pwmanyrow').style.display=lock?'none':'';if(!lock&&$('pwmany').value)$('pwmany').hidden=false;
 $('pw').placeholder=lock?($('lkopen').checked?'Choose a password':'Owner password (needed to change the blocks)'):'Password to unlock';$('run').textContent=lock?'Lock PDF':'Unlock PDF';lockHint()}
function lockClear(){lockInfo=[];lockResult=new Map;if($('pw')){$('pw').value=$('pw2').value=$('pwmany').value='';$('pwmany').hidden=true;$('lkretry').hidden=true;$('lkdrop').hidden=true;lockStat();lockHint()}}
function lockInit(){lockInfo=[];lockResult=new Map;for(const b of document.querySelectorAll('.seg2 button'))b.onclick=()=>{lockSet(b.dataset.m);reset()};
 $('pw').oninput=$('pw2').oninput=$('pwmany').oninput=()=>{reset();lockHint()};
 $('pwmanybtn').onclick=()=>{const t=$('pwmany');t.hidden=!t.hidden;if(!t.hidden)t.focus()};
 // several passwords pasted into the box (one on each line, or separated by commas or spaces) go into the list
 const toList=t=>{const w=t.split(/[\s,;]+/).filter(Boolean);if(w.length<2)return false;const m=$('pwmany');m.value=[...new Set([...lockMany(),...w])].join('\n');m.hidden=false;reset();lockHint();return true};
 $('pw').addEventListener('paste',e=>{if($('lm').value=='lock')return;const t=e.clipboardData?.getData('text')||'';if(toList(t))e.preventDefault()});$('lkopen').onchange=()=>{lockSet('lock');reset()};
 // Caps Lock: say whether it is on while typing a password (a computer keyboard only; a phone keyboard has no Caps Lock state to read)
 if(matchMedia('(hover:hover)').matches){const caps=e=>{if(!e.getModifierState)return;const on=e.getModifierState('CapsLock'),el=$('pwcaps');el.textContent=on?'⇪ Caps Lock is ON':'Caps Lock is off';el.className=on?'on':''};
  for(const el of [$('pw'),$('pw2')]){el.addEventListener('keydown',caps);el.addEventListener('keyup',caps);el.addEventListener('blur',()=>{$('pwcaps').textContent='';$('pwcaps').className=''})}}
 $('pwcase').onclick=()=>{const v=$('pw').value;if(!v)return;const up=!isUp(v),f=x=>up?x.toUpperCase():x.toLowerCase();$('pw').value=f(v);$('pw2').value=f($('pw2').value);$('pwmany').value=f($('pwmany').value);reset();lockHint()};
 $('pwpaste').onclick=async()=>{try{const t=(await navigator.clipboard.readText()).replace(/[\r\n]+$/,'');if(!t)throw 0;if($('lm').value!='lock'&&toList(t))return;$('pw').value=t;if($('lm').value=='lock')$('pw2').value=t;reset();lockHint()}catch(e){$('pw').focus();$('pwhint').textContent='Could not read the clipboard. Press and hold in the box and tap Paste.';$('pwhint').className='bad'}};
 $('pweye').onclick=()=>{const show=$('pw').type=='password';$('pw').type=$('pw2').type=show?'text':'password';$('pwmany').classList.toggle('shown',show);$('pweye').textContent=show?'Hide':'Show'};
 $('pwgen').onclick=()=>{const cs='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789',p=[...crypto.getRandomValues(new Uint32Array(14))].map(x=>cs[x%cs.length]).join('');
  $('pw').value=$('pw2').value=p;$('pw').type=$('pw2').type='text';$('pweye').textContent='Hide';reset();lockHint();
  navigator.clipboard?.writeText(p).then(()=>{$('pwhint').textContent='Made and copied. Write it down: BatKit cannot recover it.';$('pwhint').className='ok'},()=>{$('pwhint').textContent='Made. Write it down: BatKit cannot recover it.';$('pwhint').className='ok'})};
 $('lkdrop').onclick=()=>{const keep=files.filter((f,i)=>lockInfo[i]!==false);files=keep;reset();list();thumbs();$('lkdrop').hidden=true;$('pw').focus()};
 $('lkretry').onclick=()=>{files=files.filter(f=>lockResult.get(f)&&!lockResult.get(f).ok);lockResult=new Map;reset();list();thumbs();$('lkretry').hidden=true;$('pw').focus();$('pw').select()};
 for(const el of [$('pw'),$('pw2')])el.onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();$('run').click()}};
 lockSet('unlock');lockStat();lockSavedShow()}
async function lockShow(mine){lockInfo=[];lockResult=new Map;$('lkretry').hidden=true;$('lkdrop').hidden=true;lockBadges();lockStat();if(!files.length)return lockSet('unlock');
 try{await need();const r=[];for(const f of files){try{r.push(await locked(f))}catch(e){r.push(null)}}
  if(mine!=job)return;lockInfo=r;const n=r.filter(Boolean).length;lockSet(n?'unlock':'lock');lockBadges();lockStat();lockDropShow();$('pw').focus()}catch(e){}}
let failed=[];
// the picture-only choices are hidden when every chosen file is a PDF
function compressShow(){const onlyPdf=files.length>0&&files.every(isPdf);$('cimg').style.display=onlyPdf?'none':'';
 $('cnote').textContent=files.some(isPdf)?'PDF pages become pictures, so their text can no longer be selected. Only Quality applies to PDFs.':''}
async function compressImage(f){const limit=+$('t').value*1024;
 if(limit){if(f.size<=limit&&f.type=='image/jpeg'&&!+$('s').value)return f;
  let max=+$('s').value;const first=await load(f);max=max||Math.max(first.width,first.height);
  for(;max>0;max=max>200?Math.round(max*.8):0)for(const qual of [.85,.7,.55,.4]){
   const t=await image(f,'image/jpeg',qual,max);if(t.blob.size<=limit)return named(t.blob,base(f)+'-small.jpg')}
  throw Error('Could not get '+f.name+' under the target.')}
 const r=await image(f,'image/jpeg',+$('q').value,+$('s').value);
 return r.blob.size<f.size?named(r.blob,base(f)+'-small.jpg'):f}
async function compressPdf(f){const d=await PDFLib.PDFDocument.create();
 await render(f,1.5,'image/jpeg',+$('q').value,async(b,n,v)=>{const j=await d.embedJpg(await b.arrayBuffer());
  d.addPage([v.width,v.height]).drawImage(j,{x:0,y:0,width:v.width,height:v.height})});
 const r=await pdfFile(d,base(f)+'-small.pdf');
 if(r.size>=f.size)throw Error('Already well compressed; keep your original.');return r}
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
function list(){$('list').innerHTML='';$('clearall').hidden=!!(cur&&cur.nofile)||files.length<2;files.forEach((f,i)=>{const li=document.createElement('li'),s=document.createElement('span');
 s.textContent=`${f.name} (${kb(f.size)})`;li.append(s);
 for(const [t,fn] of [['↑',()=>{if(i)[files[i-1],files[i]]=[files[i],files[i-1]]}],['✕',()=>files.splice(i,1)]]){
  const b=document.createElement('button');b.textContent=t;b.onclick=()=>{fn();reset();list();thumbs()};li.append(b)}
 // moving a file up only means something when there is more than one
 if(files.length<2)li.querySelector('button').remove();
 $('list').append(li)})}
// one set of line icons, drawn in the theme colour
const ICONS={upload:'M12 16V4M7 9l5-5 5 5M4 15v4a1 1 0 001 1h14a1 1 0 001-1v-4',chat:'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',bolt:'M13 3L5 14h6l-1 7 8-11h-6z',card:'M3 6h18v12H3zM6.5 15c.5-3 4.500-3 5 0M9 12a1.600 1.600 0 100-3.200 1.600 1.600 0 000 3.200M14 10h4M14 14h4',shrink:'M4 10h6V4M10 10L4 4M20 14h-6v6M14 14l6 6',swap:'M4 9a8 8 0 0114-3l2 2M20 3v5h-5M20 15a8 8 0 01-14 3l-2-2M4 21v-5h5',merge:'M8 8h12v12H8zM16 4H4v12M14 11v6M11 14h6',unlock:'M5 11h14v10H5zM8 11V7a4 4 0 017.700-1.500M12 15v2',photo:'M4 5h16v14H4zM4 17l5-5 4 4 3-3 4 4M15.500 9h.01',scissors:'M6 9a3 3 0 100-6 3 3 0 000 6M6 21a3 3 0 100-6 3 3 0 000 6M8.500 7.500L20 18M8.500 16.500L20 6',pages:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',squeeze:'M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3M4 12h16',drop:'M12 3s6 6.500 6 11a6 6 0 01-12 0c0-4.500 6-11 6-11z',export:'M13 3H5v18h14v-6M13 3l6 6M13 3v6h6M10 13h11M18 10l3 3-3 3',edit:'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',scan:'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16',sign:'M3 17c3-1 6-11 8.500-10s-3 11-.500 11 3-5 4.500-5 .500 4 2.500 4 2-1 3-2M3 21h18',number:'M10 4L8 20M16 4l-2 16M5 9h15M4 15h15',files:'M3 6a1 1 0 011-1h5l2 3h9a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1z',globe:'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.500 2.500 3.500 5.500 3.500 9s-1 6.500-3.500 9c-2.500-2.500-3.500-5.500-3.500-9s1-6.500 3.500-9z',gem:'M7 4h10l4 5-9 11L3 9zM3 9h18M8.500 9L12 20l3.500-11M8.500 9L10 4M15.500 9L14 4',calc:'M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01',trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',history:'M3 12a9 9 0 103-6.700L3 8M3 3v5h5M12 7v5l4 2',copy:'M9 9h11v11H9zM15 5V4H4v11h1',save:'M12 4v11M7 11l5 5 5-5M4 20h16',share:'M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2',print:'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z'};
// tile colour says what kind of tool it is: blue pictures, orange PDF pages, purple marking and security
const TONE={bolt:'img',shrink:'img',swap:'img',photo:'img',scan:'img',merge:'pdf',scissors:'pdf',pages:'pdf',squeeze:'pdf',export:'pdf',number:'pdf',card:'mark',unlock:'mark',drop:'mark',edit:'mark',sign:'mark',gem:'img',globe:'img',calc:'mark',chat:'chat'};
const icon=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const info={'Compress':['shrink','Photos and PDFs, e.g. under 200 KB'],'Convert':['swap','Image formats, PDF to images'],'Merge PDFs':['merge','Join into one file'],'Lock & unlock PDF':['unlock','Add or remove a password'],'Organise & split':['pages','Reorder, rotate, delete, split'],'Watermark & KYC':['drop','KYC copy or any text, with preview']};
const store={get(k){try{return JSON.parse(localStorage.getItem(k))||{}}catch(e){return {}}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let curName;
function openTool(name){need().catch(()=>{});cur=tools[name];curName=name;files=[];pages=[];job++;$('run').disabled=false;reset();list();$('title').textContent=name;$('file').value='';$('file').accept=cur.accept;$('file').multiple=!cur.one;$('run').textContent='Start';
 $('opts').innerHTML=cur.opts||'';const saved=store.get('opts')[name]||{};
 for(const el of $('opts').querySelectorAll('select'))if(saved[el.id]!==undefined)el.value=saved[el.id];
 document.querySelector('label.pick').style.display=cur.nofile?'none':'';$('pastebar').style.display=cur.nofile?'none':'';$('list').style.display=cur.nofile?'none':'';$('home').hidden=true;$('tool').hidden=false;scrollTo(0,0)}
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
 const dl=document.createElement('div');dl.className='wrap';
 dl.innerHTML='<button class="card"><i data-t="img">'+icon('save')+'</i><b>Save from link</b><small>Direct video or file links</small></button>';
 dl.firstChild.onclick=openLink;grid.prepend(dl);
 const pick=document.createElement('div');pick.className='wrap';pick.innerHTML=up;grid.prepend(pick);const pt=document.createElement('div');pt.className='wrap';pt.innerHTML='<button class="card"><i data-t="img">'+icon('upload')+'</i><b>Paste file</b><small>From the clipboard</small></button>';pt.firstChild.onclick=pasteFiles;pick.after(pt);
 $('any').onchange=e=>suggest([...e.target.files])}
// a number typed or pasted any common way -> digits with country code; a bare 10-digit number is Indian
// saves a link that points straight at a file. Video sites' page links are not files and are turned away
let linkFile=null,linkStop=null;
const SITES=/(^|\.)(youtube\.com|youtu\.be|instagram\.com|facebook\.com|fb\.watch|tiktok\.com|twitter\.com|x\.com)$/;
function linkReset(msg){linkStop?.abort();linkStop=null;linkFile=null;$('dlmsg').textContent=msg||'';$('dlsave').hidden=$('dlshare').hidden=$('dlopen').hidden=true;$('dlgo').disabled=false}
function openLink(){const d=$('dl');linkReset();$('dlurl').value='';d.showModal?d.showModal():d.setAttribute('open','');$('dlurl').focus()}
async function fetchLink(){let u;linkReset();
 try{u=new URL($('dlurl').value.trim());if(!/^https?:$/.test(u.protocol))throw 0}catch(e){return linkReset('Paste a full link that starts with https://')}
 if(SITES.test(u.hostname))return linkReset('That is a page on a video site, not a file link. BatKit cannot save from it.');
 const stop=linkStop=new AbortController(),blocked=()=>{linkReset('This site does not let BatKit fetch the file. Open the link and save it from there.');$('dlopen').href=u.href;$('dlopen').hidden=false};
 $('dlgo').disabled=true;$('dlmsg').textContent='Downloading…';
 try{const r=await fetch(u.href,{signal:stop.signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok)return linkReset('The link did not work (error '+r.status+').');
  const type=(r.headers.get('content-type')||'').split(';')[0];
  if(type=='text/html'){blocked();$('dlmsg').textContent='This link opens a web page, not a file.';return}
  const total=+r.headers.get('content-length')||0,parts=[];let got=0;
  if(r.body){const read=r.body.getReader();for(;;){const {done,value}=await read.read();if(done)break;parts.push(value);got+=value.length;
    $('dlmsg').textContent='Downloading… '+(total>=got?Math.round(got/total*100)+'%':(got/1048576).toFixed(1)+' MB')}}
  else parts.push(await r.blob());
  if(stop!==linkStop)return;
  const blob=new Blob(parts,{type});let name=u.pathname.split('/').pop();try{name=decodeURIComponent(name)}catch(e){}
  name=name.replace(/[\\/:*?"<>|]+/g,'-')||'download';
  const ext={'video/mp4':'mp4','video/quicktime':'mov','video/webm':'webm','image/jpeg':'jpg','image/png':'png','application/pdf':'pdf'}[type];
  if(ext&&!/\.\w{2,5}$/.test(name))name+='.'+ext;
  linkFile=new File([blob],name,{type});$('dlgo').disabled=false;
  $('dlmsg').textContent=name+' · '+(blob.size/1048576).toFixed(1)+' MB';
  $('dlsave').hidden=false;$('dlshare').hidden=!NB&&!navigator.canShare?.({files:[linkFile]})}
 catch(e){if(stop===linkStop)blocked()}}
addEventListener('DOMContentLoaded',()=>{
 $('dlform').onsubmit=e=>{e.preventDefault();fetchLink()};$('dlurl').oninput=()=>linkReset();
 $('dlclose').onclick=()=>{const d=$('dl');d.close?d.close():d.removeAttribute('open');linkReset()};$('dl').onclose=()=>linkReset();
 $('dlsave').onclick=()=>{if(NB)return nat('save',[linkFile]);const a=document.createElement('a'),url=URL.createObjectURL(linkFile);a.href=url;a.download=linkFile.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)};
 $('dlshare').onclick=async()=>{if(NB)return nat('share',[linkFile]);try{await navigator.share({files:[linkFile]})}catch(e){if(e.name!='AbortError')$('dlmsg').textContent='Could not share. Use Save instead.'}}});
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
   if(n){names=['Lock & unlock PDF'];note=n+' locked PDF(s). Unlock first.'}
   else names=pdfs.length>1?['Merge PDFs','Compress','Watermark & KYC','Convert']:['Edit PDF','Organise & split','Compress','Sign or stamp','Page numbers','Watermark & KYC','Convert']}
  else names=['Compress','Convert','Photos to PDF','Watermark & KYC']}
 catch(e){note='Could not read that file.'}
 hint.textContent=note||`${picked.length} file(s). What next?`;
 for(const name of names){const b=document.createElement('button');b.innerHTML=icon(info[name][0])+' '+name;
  b.onclick=()=>{openTool(name);files=cur.one?picked.slice(0,1):picked;list();thumbs()};hint.append(b)}}
renderHome();
$('back').onclick=()=>{renderHome();$('tool').hidden=true;$('home').hidden=false};
$('file').onchange=e=>{files=cur.one?[...e.target.files]:files.concat([...e.target.files]);e.target.value='';reset();list();thumbs()};
$('opts').onchange=reset;
$('clearall').onclick=()=>{files=[];reset();list();thumbs();cur.clear&&cur.clear()};
$('run').onclick=async()=>{reset();failed=[];lockedFile=null;if(!files.length&&!cur.nofile)return $('msg').textContent='Choose a file first.';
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
function showDone(){made=out;$('newname').value='';$('newname').placeholder='Rename: '+base(out[0])+(out.length>1?' (and others)':'');$('done').hidden=false;$('share').hidden=!NB&&!navigator.canShare?.({files:out});$('photos').hidden=NB||!touchy()||!out.every(f=>/^image\//.test(f.type))||!navigator.canShare?.({files:out});$('copy').hidden=!NB&&!navigator.clipboard?.write;$('print').hidden=!out.some(printable)}
// every file is saved on its own; the short gap stops browsers dropping some of a large batch
// inside the BatKit menu bar app on a Mac: save, copy, share, print and paste go through the app
const NB=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.batkit;
const b64of=async f=>{const u=new Uint8Array(await f.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
async function nat(act,fs,say){const arr=[];for(const f of fs)arr.push({name:f.name,data:await b64of(f)});if(say)note(say);NB.postMessage({act,files:arr})}
window.batkitNote=t=>note(t);
window.__nativeFiles=a=>takeFiles(a.map(x=>{const s=atob(x.data),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new File([u],x.name,{type:x.type})}));
const touchy=()=>matchMedia('(hover:none)').matches;
// all files go out in one go: the phone share sheet takes the whole batch (Save to Photos / Save to Files), a desktop browser that can asks for one folder and writes them all
async function shareAll(){try{await navigator.share({files:out});return true}catch(e){if(e.name=='AbortError')return true;return false}}
$('photos').onclick=async()=>{if(!await shareAll())$('msg').textContent='Could not open the share sheet. Use Save instead.';else note('In the sheet, tap Save '+(out.length>1?out.length+' Images':'Image')+'.')};
$('save').onclick=async()=>{if(NB)return nat('save',out,'Saving…');const files=out,b=$('save');b.disabled=true;
 try{
  if(files.length>1&&touchy()&&navigator.canShare?.({files})&&await shareAll())return;
  if(files.length>1&&window.showDirectoryPicker&&!touchy()){let dir;try{dir=await showDirectoryPicker({mode:'readwrite'})}catch(e){if(e.name=='AbortError')return}
   if(dir){for(const f of files){const h=await dir.getFileHandle(f.name,{create:true}),w=await h.createWritable();await w.write(f);await w.close()}note('Saved '+files.length+' files to the folder you chose.');return}}
  for(const f of files){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();
   if(files.length>1)await new Promise(ok=>setTimeout(ok,300))}
 }finally{b.disabled=false}};
$('share').onclick=async()=>{if(NB)return nat('share',out);try{await navigator.share({files:out})}catch(e){if(e.name!='AbortError')$('msg').textContent='Could not share. Use Save instead.'}};
// Copy: a picture goes on the clipboard to paste into WhatsApp, Mail or Notes. A web page cannot put a PDF there, so a PDF goes to the share sheet, which has its own Copy
async function firstPagePng(f){await need();const d=await pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;try{const p=await d.getPage(1),v=p.getViewport({scale:2}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;return await blob(c,'image/png')}finally{await d.destroy()}}
async function pngOf(f){if(f.type=='image/png')return f;const i=await load(f),c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);return await blob(c,'image/png')}
$('copy').onclick=async()=>{if(NB)return nat('copy',out,'Copying…');const b=$('copy'),lab=b.querySelector('span'),msg=$('msg');b.disabled=true;
 try{const img=out.find(f=>/^image\//.test(f.type));
  if(img){await navigator.clipboard.write([new ClipboardItem({'image/png':pngOf(img)})]);
   msg.textContent=out.length>1?'Copied the first picture. Use Save or Share to get all '+out.length+' files.':'Copied. Paste it into WhatsApp, Mail or Notes.';lab.textContent='Copied';setTimeout(()=>lab.textContent='Copy',1800)}
  else{const f=out[0];
   if(window.ClipboardItem&&ClipboardItem.supports&&ClipboardItem.supports(f.type)){await navigator.clipboard.write([new ClipboardItem({[f.type]:f})]);msg.textContent='Copied.';lab.textContent='Copied';setTimeout(()=>lab.textContent='Copy',1800)}
   else if(isPdf(f)&&!matchMedia('(hover:none)').matches){await navigator.clipboard.write([new ClipboardItem({'image/png':firstPagePng(f)})]);
    msg.textContent='Copied page 1 as a picture. A web page cannot copy a PDF file itself. Use Save for the PDF.';lab.textContent='Copied';setTimeout(()=>lab.textContent='Copy',1800)}
   else if(navigator.canShare?.({files:[f]})){msg.textContent='A web page cannot copy a PDF. In the sheet that opens, tap Copy.';await navigator.share({files:[f]})}
   else msg.textContent='This browser cannot copy a PDF. Use Save instead.'}}
 catch(e){if(e.name!='AbortError')msg.textContent='Could not copy. Use Save or Share instead.'}
 b.disabled=false};
// Drop or paste files: drop anywhere on the page, press paste, or use the Paste button
const okType=f=>{const a=(cur&&cur.accept)||'';return !a||a.split(',').some(t=>{t=t.trim();return t.endsWith('/*')?f.type.startsWith(t.slice(0,-1)):t[0]=='.'?f.name.toLowerCase().endsWith(t):f.type==t})};
const note=t=>{($('tool').hidden?$('hint'):$('msg')).textContent=t};
function takeFiles(got){got=[...got].filter(Boolean);if(!got.length)return false;
 if(!$('tool').hidden){if(cur.nofile)return false;const ok=got.filter(okType);if(!ok.length){$('msg').textContent='This tool does not take that kind of file.';return true}
  files=cur.one?ok.slice(0,1):files.concat(ok);reset();list();thumbs();if(ok.length<got.length)setTimeout(()=>{if(!$('msg').textContent)$('msg').textContent='Skipped '+(got.length-ok.length)+' file(s) this tool cannot use.'},60);return true}
 if(!$('home').hidden){const ok=got.filter(f=>isPdf(f)||/^image\//.test(f.type));if(ok.length){suggest(ok);return true}note('BatKit takes PDFs and pictures.');return true}
 return false}
let dragN=0;const hasFiles=e=>[...(e.dataTransfer?.types||[])].includes('Files');
addEventListener('dragenter',e=>{if(!hasFiles(e))return;e.preventDefault();dragN++;document.body.classList.add('drag')});
addEventListener('dragover',e=>{if(hasFiles(e))e.preventDefault()});
addEventListener('dragleave',e=>{if(!hasFiles(e))return;dragN=Math.max(0,dragN-1);if(!dragN)document.body.classList.remove('drag')});
addEventListener('drop',e=>{if(!hasFiles(e))return;e.preventDefault();dragN=0;document.body.classList.remove('drag');if(!$('run').disabled)takeFiles(e.dataTransfer.files)});
const ext=t=>t=='application/pdf'?'pdf':(t.split('/')[1]||'png').replace('jpeg','jpg');
addEventListener('paste',e=>{const fl=[...(e.clipboardData?.files||[])];if(!fl.length){if(NB&&!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName||''))NB.postMessage({act:'paste'});return}
 if(takeFiles(fl.map((f,i)=>/^image\.\w+$/.test(f.name)?new File([f],'pasted-image'+(fl.length>1?'-'+(i+1):'')+'.'+ext(f.type),{type:f.type}):f)))e.preventDefault()});
async function pasteFiles(){if(NB)return NB.postMessage({act:'paste'});try{const got=[];let n=0;
  for(const it of await navigator.clipboard.read())for(const t of it.types)if(/^image\//.test(t)||t=='application/pdf'){got.push(new File([await it.getType(t)],'pasted-'+(++n)+'.'+ext(t),{type:t}));break}
  if(!got.length)return note('There is no picture or PDF on the clipboard. Copy one first.');
  takeFiles(got)}
 catch(e){note('Could not paste. Use Choose files instead.')}}
$('pastebtn').onclick=pasteFiles;
if(matchMedia('(hover:hover)').matches)$('pastetxt').textContent='Or drop files anywhere on this page, or';

// every page is drawn as a picture so phones and laptops print all of them
$('print').onclick=async()=>{if(NB)return nat('open',out,'Opening in Preview. Press ⌘P there to print.');const area=$('printarea'),files=out,b=$('print');b.disabled=true;area.replaceChildren();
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
// self-update: look for a new version on open, on return to the app and hourly; reload only when nothing would be lost
// a few seconds after opening, quietly save the PDF engines so tools also work offline
const LIBS=['qpdf.js','qpdf.wasm','pdf-lib.min.js','pdf.min.js','pdf.worker.min.js'];
if('serviceWorker' in navigator&&self.caches)navigator.serviceWorker.ready.then(()=>setTimeout(async()=>{
 for(const u of LIBS){try{if(!await caches.match(u,{ignoreSearch:true}))await fetch(u)}catch(e){return}}},4000));
const VERSION='v114';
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
// hold the Files tab: a sheet with the link to BatKit, to copy or share
(()=>{const b=document.querySelector('#tabs [data-tab=files]');if(!b)return;let t=0,held=false;
 const link=()=>location.origin+location.pathname;
 const sheet=()=>{let o=$('linksheet');if(o)o.remove();o=document.createElement('div');o.id='linksheet';
  o.innerHTML='<div class="ls"><b>Link to BatKit</b><input id="lsurl" readonly><div class="lsb"><button type="button" id="lscopy">Copy link</button><button type="button" id="lsshare">Share</button><button type="button" id="lsclose">Close</button></div></div>';
  document.body.append(o);const u=$('lsurl');u.value=link();
  const close=()=>o.remove();o.onclick=e=>{if(e.target===o)close()};$('lsclose').onclick=close;
  $('lsshare').hidden=!navigator.share;$('lsshare').onclick=async()=>{try{await navigator.share({title:'BatKit',url:link()})}catch(e){}};
  $('lscopy').onclick=async()=>{let ok=false;try{await navigator.clipboard.writeText(link());ok=true}catch(e){u.focus();u.select();try{ok=document.execCommand('copy')}catch(_){}}
   $('lscopy').textContent=ok?'Copied':'Press and hold the link to copy';setTimeout(()=>{const c=$('lscopy');if(c)c.textContent='Copy link'},1800)}};
 b.addEventListener('pointerdown',e=>{held=false;clearTimeout(t);t=setTimeout(()=>{held=true;if(navigator.vibrate)navigator.vibrate(15);sheet()},500)});
 for(const ev of ['pointerup','pointerleave','pointercancel'])b.addEventListener(ev,()=>clearTimeout(t));
 b.addEventListener('click',e=>{if(held){e.stopImmediatePropagation();e.preventDefault();held=false}},true);
 b.addEventListener('contextmenu',e=>e.preventDefault())})();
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
if(matchMedia('(pointer:coarse)').matches)addEventListener('click',e=>{const b=e.target.closest?.('button');if(e.isTrusted&&b&&!b.querySelector('.hap'))buzz()},true);
// iPhone ticks only when the finger itself flips a switch, so an unseen one covers the keys, tabs and price choices
addEventListener('DOMContentLoaded',()=>{if(!('switch' in HTMLInputElement.prototype)||!matchMedia('(pointer:coarse)').matches)return;
 for(const b of document.querySelectorAll('#tabs button,#ckeys button,#rap .chips button')){
  const l=document.createElement('label'),i=document.createElement('input');l.className='hap';l.setAttribute('aria-hidden','true');
  i.type='checkbox';i.setAttribute('switch','');i.tabIndex=-1;
  i.onclick=e=>e.stopPropagation(); // the switch's echo must not press the button twice
  l.append(i);b.append(l)}});
