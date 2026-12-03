// Rapaport calculator. No prices ship with the app: they are read from the user's own PDF and kept on this phone.
(()=>{
const $=id=>document.getElementById(id);
const COL=['D','E','F','G','H','I','J','K','L','M'],CLA=['IF','VVS1','VVS2','VS1','VS2','SI1','SI2','SI3','I1','I2','I3'];
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
let list=get('rap',null),saved=get('rapSaved',[]),result=null;

// Excel list: read from its "Lookup Data" sheet (Shape, From ct, To ct, Color, Clarity, List in hundreds)
async function parseXlsx(file){
 const bad=()=>Error('Could not read this Excel price list, so nothing was changed.');
 const zip=await JSZip.loadAsync(await file.arrayBuffer());
 const xml=async p=>zip.file(p)?new DOMParser().parseFromString(await zip.file(p).async('string'),'application/xml'):null;
 const all=(n,t)=>[...n.getElementsByTagNameNS('*',t)];
 const wb=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels'),ss=await xml('xl/sharedStrings.xml');
 const shared=ss?all(ss,'si').map(s=>all(s,'t').map(t=>t.textContent).join('')):[];
 const sheet=async name=>{const s=wb&&all(wb,'sheet').find(s=>s.getAttribute('name')==name);if(!s)return null;
  const id=s.getAttribute('r:id'),to=all(rels,'Relationship').find(r=>r.getAttribute('Id')==id).getAttribute('Target');
  const doc=await xml(to.startsWith('/')?to.slice(1):'xl/'+to);
  return all(doc,'row').map(r=>{const o={};for(const c of all(r,'c')){const type=c.getAttribute('t'),v=all(c,type=='inlineStr'?'t':'v')[0]?.textContent;
    o[c.getAttribute('r').replace(/\d+/,'')]=type=='s'?shared[+v]:v}return o})};
 const data=await sheet('Lookup Data');if(!data)throw bad();
 const head=data[0]||{};if(head.B!='Shape'||head.D!='From ct'||head.E!='To ct'||head.F!='Color'||head.G!='Clarity'||!/hundreds/.test(head.H))throw bad();
 const blocks={};
 for(const r of data.slice(1)){
  const shape={Round:'R',Pear:'P'}[r.B],k=CLA.indexOf(r.G),v=+r.H;
  if(!shape||k<0||!COL.includes(r.F)||!(v>0))continue;
  const b=blocks[shape+r.D]||(blocks[shape+r.D]={shape,lo:+r.D,hi:+r.E,rows:{}});
  (b.rows[r.F]||(b.rows[r.F]=Array(11).fill(null)))[k]=v}
 const good=Object.values(blocks);
 if(good.length<20||good.some(b=>Object.keys(b.rows).length!=10||Object.values(b.rows).some(row=>row.includes(null))))throw bad();
 // optional Parcel sheet: US$ per carat (not hundreds), two size tables side by side
 const parcel=await sheet('Parcel');
 if(parcel){const found=parcelBlocks(parcel);if(!found)throw bad();good.push(...found)}
 const title=(await sheet('Rounds'))?.[0]?.A||'';
 return {date:(title.match(/\d\d\/\d\d\/\d{4}/)||[''])[0],blocks:good}}

function parcelBlocks(rows){
 const letters=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],blocks=[];let open=[];
 const heads=['VVS','VS','SI1','SI2','SI3','I1','I2','I3'];
 for(const r of rows){
  for(let i=0;i<letters.length;i++){const m=String(r[letters[i]]??'').match(/^Parcel\s+(\d*\.?\d*)\s*-\s*(\d*\.\d+)\s*ct/);if(!m)continue;
   // "-0.01" means below 0.01 ct
   const b={shape:'C',lo:m[1]?+m[1]:0,hi:m[1]?+m[2]:+m[2]-.001,rows:{},at:i};open=open.filter(o=>o.at!=i).concat(b);blocks.push(b)}
  for(const b of open){const label=r[letters[b.at]],v=heads.map((h,k)=>r[letters[b.at+1+k]]);
   if(label=='Color'){if(v.join()!=heads.join())return null}
   else if(/^(D-F|G-H|I-J|K-L|M-N)$/.test(label)){if(!v.every(x=>+x>0))return null;b.rows[label]=v.map(Number)}}}
 if(!blocks.length||blocks.some(b=>Object.keys(b.rows).length!=5))return null;
 return blocks.map(({at,...b})=>b)}

async function parse(file){
 await need();
 if(/\.xlsx$/i.test(file.name))return parseXlsx(file);
 const doc=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise,blocks=[];let date='';
 for(let n=1;n<=doc.numPages;n++){
  const items=(await (await doc.getPage(n)).getTextContent()).items.filter(i=>i.str.trim());
  const all=items.map(i=>i.str).join(' ');
  date=date||(all.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s*\d{4}/)||[''])[0];
  const tight=all.replace(/\s/g,'');if(/PARCELPRICE/.test(tight))continue;
  const shape=/ROUNDS/.test(tight)?'R':/PEARS/.test(tight)?'P':null;if(!shape)continue;
  const rows=[];
  for(const i of items.sort((a,b)=>b.transform[5]-a.transform[5])){const y=i.transform[5];let r=rows.at(-1);
   if(!r||r.y-y>4)rows.push(r={y,items:[]});r.items.push(i)}
  let current=[];
  for(const r of rows){
   const text=r.items.sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str).join(' ');
   const titles=[...text.matchAll(/\(\s*(\d*\.\d+)\s*-\s*(\d*\.\d+)\s*CT/g)];
   if(titles.length==2){current=titles.map(m=>({shape,lo:+m[1],hi:+m[2],rows:{}}));blocks.push(...current);continue}
   if(!current.length)continue;
   const groups=[];let g=null;
   for(const t of text.split(/\s+/)){
    if(/^([D-M]|D-F|G-H|I-J|K-L|M-N)$/.test(t))groups.push(g={label:t,v:[]});
    else if(g&&/^\d+(\.\d+)?$/.test(t))g.v.push(+t);else g=null}
   groups.filter(g=>g.v.length==8||g.v.length==11).slice(0,2).forEach((g,k)=>current[k].rows[g.label]=g.v)}
 }
 await doc.destroy();
 const good=blocks.filter(b=>{const n=Object.keys(b.rows).length;return n==5||n==10});
 if(good.length<20||good.length!=blocks.length)throw Error('Could not read every table in this PDF, so nothing was changed.');
 return {date,blocks:good}}

function price(shape,ct,colour,clarity){
 const c=Math.floor(ct*100+1e-6)/100,b=list?.blocks.find(b=>b.shape==shape&&c>=b.lo&&c<=b.hi);if(!b)return null;
 const small=Object.keys(b.rows).length==5;
 if(shape=='C'&&clarity=='IF')return null; // parcel tables start at VVS
 const row=small?['D-F','D-F','D-F','G-H','G-H','I-J','I-J','K-L','K-L','M-N'][COL.indexOf(colour)]:colour;
 const col=small?[0,0,0,1,1,2,3,4,5,6,7][CLA.indexOf(clarity)]:CLA.indexOf(clarity);
 const v=b.rows[row]?.[col];return v==null?null:shape=='C'?v:Math.round(v*100)}

const usd=n=>'$'+n.toLocaleString('en-US',{maximumFractionDigits:2});
const inr=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:0});
const opts=a=>a.map(x=>`<option>${x}</option>`).join('');
$('rap').innerHTML=`<div><div class="rbar"><div id="rinfo"></div><button id="rmenu" aria-label="Import or export price list">⇅</button></div><div id="ractions" hidden><label class="pick">Import PDF / Excel<input type="file" id="rf" accept="application/pdf,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label><button id="rexport">Export list</button></div>
<label>Carat<input id="ct" inputmode="decimal" placeholder="1.00"></label>
<div class="wheels">${[['sh','Shape'],['co','Colour'],['cl','Clarity'],['wp','%Rap']].map(([i,t])=>`<div><small>${t}</small><div class="wheel" id="w-${i}"></div></div>`).join('')}</div>
<select id="sh" hidden><option value="R">Round</option><option value="P">Fancy</option><option value="C">Parcel</option></select><select id="co" hidden>${opts(COL)}</select><select id="cl" hidden>${opts(CLA)}</select>
<select id="wp" hidden></select>
<div class="two"><label>Type<select id="sg"><option value="-1">Discount</option><option value="1">Premium</option></select></label><label>Percent (type)<input id="pc" inputmode="decimal" placeholder="0"></label>
<label>₹ per US$<input id="fx" inputmode="decimal" placeholder="Today's rate"></label><label>Rap/ct override<input id="ov" inputmode="decimal" placeholder="Optional"></label></div>
</div><div id="rside"><div id="rout"></div><button class="go" id="rsave">Save to list</button><div id="rlist"></div></div>`;

function info(msg){$('rinfo').textContent=msg||(list?`Price list dated ${list.date||'(date not found)'}`:'No price list yet. Tap ⇅ to import your PDF or Excel.')}
function calc(){
 set('rapForm',Object.fromEntries(['sh','co','cl','sg','pc','fx'].map(i=>[i,$(i).value])));
 const ct=+$('ct').value,pct=+$('pc').value||0,fx=+$('fx').value||0,ov=+$('ov').value;
 result=null;$('rsave').disabled=true;
 const rap=ov>0?ov:ct>0?price($('sh').value,ct,$('co').value,$('cl').value):null;
 if(!(ct>0)){$('rout').textContent='Enter the carat.';return}
 if(!rap){$('rout').textContent=list?'No list price for this size. Use the override.':'Tap ⇅ to import the Rap list, or type an override.';return}
 const per=rap*(1+ +$('sg').value*pct/100);if(!(per>=0)){$('rout').textContent='Check the percent.';return}
 const total=per*ct;
 $('rout').innerHTML=`<div><small>Rap/ct</small><b>${usd(rap)}</b></div><div><small>Price/ct</small><b>${usd(per)}</b></div><div><small>Total</small><b>${usd(total)}</b></div><div><small>INR</small><b>${fx?inr(total*fx):'Add rate'}</b></div>`;
 result=`${ct} ct ${{R:'Round',P:'Fancy',C:'Parcel'}[$('sh').value]} ${$('co').value} ${$('cl').value} | Rap ${usd(rap)} ${+$('sg').value<0?'-':'+'}${pct}% | ${usd(per)}/ct | ${usd(total)}${fx?' | '+inr(total*fx):''}`;
 $('rsave').disabled=false}
function draw(){const box=$('rlist');box.innerHTML='';
 saved.forEach((s,i)=>{const li=document.createElement('li'),t=document.createElement('span'),x=document.createElement('button');t.textContent=s;x.textContent='✕';
  x.onclick=()=>{saved.splice(i,1);set('rapSaved',saved);draw()};li.append(t,x);box.append(li)});
 if(saved.length){const b=document.createElement('button');b.textContent='Share list';b.onclick=async()=>{const text=saved.join('\n');
  try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);b.textContent='Copied'}}catch(e){}};box.append(b)}}

// %Rap wheel runs from +20 to -80 in half-point steps
for(let v=20;v>=-80;v-=.5)$('wp').add(new Option((v>0?'+':'')+v,v));$('wp').value=0;
Object.entries(get('rapForm',{})).forEach(([k,v])=>$(k).value=v);
const H=40,wheels={};
for(const id of ['sh','co','cl','wp']){const w=$('w-'+id),sel=$(id);let timer;
 [...sel.options].forEach((o,i)=>{const d=document.createElement('div');d.textContent=o.text;d.onclick=()=>w.scrollTo({top:i*H,behavior:'smooth'});w.append(d)});
 const mark=i=>[...w.children].forEach((d,k)=>d.classList.toggle('on',k==i));
 wheels[id]=()=>{w.scrollTop=sel.selectedIndex*H;mark(sel.selectedIndex)};
 w.onscroll=()=>{clearTimeout(timer);const i=Math.max(0,Math.min(sel.options.length-1,Math.round(w.scrollTop/H)));mark(i);
  timer=setTimeout(()=>{if(i==sel.selectedIndex)return;sel.selectedIndex=i;
   if(id=='wp'){$('sg').value=+sel.value>0?'1':'-1';$('pc').value=Math.abs(+sel.value)}calc()},80)}}
// typing a percent moves the wheel too
function syncPct(){const v=+$('sg').value*(+$('pc').value||0);$('wp').value=Math.round(v*2)/2;if($('wp').selectedIndex<0)$('wp').value=0;wheels.wp()}
$('pc').addEventListener('input',syncPct);$('sg').addEventListener('input',syncPct);
$('rap').addEventListener('input',e=>{if(e.target.id!='rf')calc()});
$('rf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;info('Reading…');
 try{const next=await parse(f);list=next;const ok=set('rap',next);await keep(f);info(ok?'':'Loaded, but this device could not store it.');$('ractions').hidden=true;calc()}
 catch(err){info(err.name=='PasswordException'?'This PDF is locked. Unlock it first.':err.message)}};
$('rsave').onclick=()=>{if(result){saved.unshift(result);set('rapSaved',saved);draw()}};
// the imported PDF is kept only on this device, so it can be exported again
async function keep(f){try{const c=await caches.open('batkit-private');await c.put('my-rap.pdf',/* key kept for older imports */new Response(f,{headers:{'x-name':encodeURIComponent(f.name),'x-type':f.type}}))}catch(e){}}
let mine=null;
async function loadMine(){try{const r=await (await caches.open('batkit-private')).match('my-rap.pdf');
 if(r)mine=new File([await r.blob()],decodeURIComponent(r.headers.get('x-name')||'rap.pdf'),{type:r.headers.get('x-type')||'application/pdf'})}catch(e){}}
$('rmenu').onclick=async()=>{$('ractions').hidden=!$('ractions').hidden;await loadMine()};
$('rexport').onclick=async()=>{if(!mine)await loadMine();if(!mine)return info('Import the list once more to enable export.');
 if(navigator.maxTouchPoints>1&&navigator.canShare?.({files:[mine]})){try{await navigator.share({files:[mine]})}catch(e){}return}
 const a=document.createElement('a');a.href=URL.createObjectURL(mine);a.download=mine.name;a.click()};
info();calc();draw();
window.rapPrice=price;
for(const b of document.querySelectorAll('#tabs button'))b.onclick=()=>{const rap=b.dataset.tab=='rap';
 $('rap').hidden=!rap;$('files').hidden=rap;for(const o of document.querySelectorAll('#tabs button'))o.classList.toggle('on',o==b);scrollTo(0,0);if(rap){for(const k of ['sh','co','cl'])wheels[k]();syncPct()}};
})();
