// Price calculator. Round and Fancy prices ship in prices.json; other lists can be imported and stay on this device.
(()=>{
const $=id=>document.getElementById(id);
const COL=['D','E','F','G','H','I','J','K','L','M'],CLA=['IF','VVS1','VVS2','VS1','VS2','SI1','SI2','SI3','I1','I2','I3'];
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
let list=get('rap',null);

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
 const doc=await pdfjsLib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise,blocks=[];let date='';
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
const field=(id,label,ph,mode='decimal')=>`<label>${label}<input id="${id}" inputmode="${mode}" placeholder="${ph}" autocomplete="off"></label>`;
$('rap').innerHTML=`<div id="rmain"><div class="rbar"><div id="rinfo"></div><button id="rmenu" aria-label="Import or export price list">⇅</button></div><div id="ractions" hidden><label class="pick">Import PDF / Excel<input type="file" id="rf" accept="application/pdf,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label><button id="rexport">Export list</button></div>
<form id="runlock" class="lockbox" hidden><b id="rltitle"></b><input id="rlpw" type="password" placeholder="Password" autocomplete="current-password"><button class="go">Unlock prices</button><p id="rlmsg"></p></form>
<details id="rlock"><summary>Make locked copy for other devices</summary><p>Use a long password, such as five random words. Anyone can download the locked file and keep guessing.</p><input id="rp1" type="password" placeholder="New password (16+ characters)" autocomplete="new-password"><input id="rp2" type="password" placeholder="Type it again" autocomplete="new-password"><button id="rmake">Make locked copy</button><p id="rpmsg"></p></details>
<label>Carat<input id="ct" inputmode="decimal" placeholder="1.00" autocomplete="off"></label>
<div class="wheels">${[['sh','Shape'],['co','Colour'],['cl','Clarity'],['wp','%List']].map(([i,t])=>`<div><small>${t}</small><div class="wheel" id="w-${i}"></div></div>`).join('')}</div>
<div class="dsel"><label>Shape<select id="sh"><option value="R">Round</option><option value="P">Fancy</option><option value="C">Parcel</option></select></label><label>Colour<select id="co">${opts(COL)}</select></label><label>Clarity<select id="cl">${opts(CLA)}</select></label></div>
<select id="wp" hidden></select>
<div class="two"><label>Type<select id="sg"><option value="-1">Discount</option><option value="1">Premium</option></select></label>${field('pc','Percent (type)','0')}
${field('fx','₹ per US$',"Today's rate")}${field('ov','List/ct override','Optional')}</div>
<div class="fxrow"><span id="fxinfo"></span><button id="fxget">Get latest</button></div>
<details><summary>Work back from a target price</summary><div class="two"><label>Target is<select id="rv"><option value="ct">US$ per ct</option><option value="usd">Total US$</option><option value="inr">Total ₹</option></select></label>${field('rt','Target amount','')}</div><button id="rsolve">Set the percent</button><p id="rvmsg"></p></details>
</div><div id="rside"><div id="rout"></div></div>
<div id="rgridbox"><h4 id="rgtitle"></h4><table id="rgrid"></table></div>`;

// Price lists come out weekly, so anything over 7 days old is flagged
function listDate(text){if(!text)return null;const m=text.match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
 if(!m){const d=new Date(text);return isNaN(d)?null:d}
 const [,a,b,y]=m,now=Date.now();
 // day/month first; fall back to month/day when only that gives a real, past Friday
 const c=[[+a,+b],[+b,+a]].filter(([d,mo])=>mo<=12&&d<=31).map(([d,mo])=>new Date(+y,mo-1,d));
 return c.find(d=>d<=now&&d.getDay()==5)||c.find(d=>d<=now)||c[0]||null}
function age(d){const a=new Date(d),b=new Date;a.setHours(0,0,0,0);b.setHours(0,0,0,0);return Math.round((b-a)/864e5)}
const dmy=d=>new Date(d).toLocaleDateString('en-GB');
function info(msg){const el=$('rinfo'),d=list&&listDate(list.date),days=d?age(d):null,old=!msg&&days>7;
 el.classList.toggle('warn',old);
 el.textContent=msg||(list?`Price list dated ${list.date||'(date not found)'}${old?` · ${days} days old, import the new list`:''}`:'No price list yet. Tap ⇅ to import your PDF or Excel.')}

// exchange rate: daily mid-market rate; a rate you type yourself is never overwritten automatically
let fxMeta=get('rapFx',{});
function fxInfo(note){const el=$('fxinfo');let t='';
 if(note)t=note;else if(fxMeta.at){const days=age(fxMeta.at);t=`${fxMeta.auto?'Market rate':'Typed'} ${dmy(fxMeta.at)}${days>1?` · ${days} days old`:''}`}
 else t=$('fx').value?'Date of this rate unknown':'';
 el.classList.toggle('warn',!note&&!!fxMeta.at&&age(fxMeta.at)>1);el.textContent=t+' ';
 if(fxMeta.auto){const a=document.createElement('a');a.href='https://www.exchangerate-api.com';a.target='_blank';a.rel='noopener';a.textContent='Rates by ExchangeRate-API';el.append(a)}}
async function fxFetch(force){
 if(!force&&$('fx').value&&(!fxMeta.auto||Date.now()-fxMeta.checked<216e5))return;
 if(force)fxInfo('Getting the rate…');
 try{const j=await (await fetch('https://open.er-api.com/v6/latest/USD',{cache:'no-store'})).json(),v=j.rates?.INR;
  if(j.result!='success'||!(v>0))throw 0;
  if(!force&&document.activeElement==$('fx'))return;
  $('fx').value=v.toFixed(2);fxMeta={auto:true,at:j.time_last_update_unix*1000,checked:Date.now()};set('rapFx',fxMeta);calc();fxInfo()}
 catch(e){if(force)fxInfo('Could not get the rate. Check your internet.')}}

const SHAPE={R:'Round',P:'Fancy',C:'Parcel'},KEEP=['sh','co','cl','sg','pc','fx','ct','ov'];
const pctText=p=>`${p<0?'-':'+'}${+Math.abs(p).toFixed(2)}%`;
function calc(){
 set('rapForm',Object.fromEntries(KEEP.map(i=>[i,$(i).value])));
 const ct=+$('ct').value,pct=+$('pc').value||0,fx=+$('fx').value||0,ov=+$('ov').value;
 grid();
 const rap=ov>0?ov:ct>0?price($('sh').value,ct,$('co').value,$('cl').value):null;
 if(!(ct>0)){$('rout').textContent='Enter the carat.';return}
 if(!rap){$('rout').textContent=list?'No list price for this stone. Use the override.':'Tap ⇅ to import the price list, or type an override.';return}
 const signed=+$('sg').value*pct,per=rap*(1+signed/100);if(!(per>=0)){$('rout').textContent='Check the percent.';return}
 const total=per*ct;
 $('rout').innerHTML=`<div><small>List/ct</small><b>${usd(rap)}</b></div><div><small>Price/ct</small><b>${usd(per)}</b></div><div><small>Total</small><b>${usd(total)}</b></div><div><small>INR</small><b>${fx?inr(total*fx):'Add rate'}</b></div>`;
}

// desktop price table for the current size; click a cell to pick colour and clarity
function grid(){const ct=+$('ct').value,sh=$('sh').value,table=$('rgrid');table.innerHTML='';
 const any=list&&ct>0&&COL.some(c=>CLA.some(k=>price(sh,ct,c,k)!=null));
 $('rgtitle').textContent=any?`${SHAPE[sh]} ${ct} ct · list US$ per ct`:'';
 if(!any)return;
 table.insertRow().innerHTML='<th></th>'+CLA.map(k=>`<th>${k}</th>`).join('');
 for(const c of COL){const tr=table.insertRow();tr.innerHTML=`<th>${c}</th>`;
  for(const k of CLA){const td=tr.insertCell(),v=price(sh,ct,c,k);td.textContent=v==null?'–':v.toLocaleString('en-US');
   if(c==$('co').value&&k==$('cl').value)td.className='on';
   td.onclick=()=>{$('co').value=c;$('cl').value=k;calc()}}}}

function solve(){const ct=+$('ct').value,ov=+$('ov').value,fx=+$('fx').value,t=+$('rt').value,mode=$('rv').value,say=m=>$('rvmsg').textContent=m;
 const rap=ov>0?ov:ct>0?price($('sh').value,ct,$('co').value,$('cl').value):null;
 if(!rap)return say('Enter a stone with a list price first.');
 if(!(t>0))return say('Type the target amount.');
 if(mode=='inr'&&!(fx>0))return say('Add the ₹ rate first.');
 const per=mode=='ct'?t:mode=='usd'?t/ct:t/fx/ct,p=(per/rap-1)*100;
 $('sg').value=p>0?'1':'-1';$('pc').value=+Math.abs(p).toFixed(2);syncPct();calc();say(`${pctText(p)} to list`)}

const btn=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>fn(b);return b};
function download(file){const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click()}
// %List wheel runs from +20 to -80 in half-point steps
for(let v=20;v>=-80;v-=.5)$('wp').add(new Option((v>0?'+':'')+v,v));$('wp').value=0;
Object.entries(get('rapForm',{})).forEach(([k,v])=>{if(KEEP.includes(k))$(k).value=v});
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
$('rap').addEventListener('input',e=>{if(['rf','rv','rt','rlpw','rp1','rp2'].includes(e.target.id))return;if(e.target.id=='fx'){fxMeta=e.target.value?{auto:false,at:Date.now()}:{};set('rapFx',fxMeta);fxInfo()}calc()});
$('fxget').onclick=()=>fxFetch(true);$('rsolve').onclick=solve;
$('rf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;info('Reading…');
 try{const next=await parse(f);list=next;const ok=set('rap',next);await keep(f);info(ok?'':'Loaded, but this device could not store it.');$('ractions').hidden=true;calc()}
 catch(err){info(err.name=='PasswordException'?'This PDF is locked. Unlock it first.':err.message)}};
// the imported PDF is kept only on this device, so it can be exported again
async function keep(f){try{const c=await caches.open('batkit-private');await c.put('my-rap.pdf',/* key kept for older imports */new Response(f,{headers:{'x-name':encodeURIComponent(f.name),'x-type':f.type}}))}catch(e){}}
let mine=null;
async function loadMine(){try{const r=await (await caches.open('batkit-private')).match('my-rap.pdf');
 if(r)mine=new File([await r.blob()],decodeURIComponent(r.headers.get('x-name')||'rap.pdf'),{type:r.headers.get('x-type')||'application/pdf'})}catch(e){}}
$('rmenu').onclick=async()=>{$('ractions').hidden=!$('ractions').hidden;await loadMine()};
$('rexport').onclick=async()=>{if(!mine)await loadMine();if(!mine)return info('Import the list once more to enable export.');
 if(navigator.maxTouchPoints>1&&navigator.canShare?.({files:[mine]})){try{await navigator.share({files:[mine]})}catch(e){}return}
 const a=document.createElement('a');a.href=URL.createObjectURL(mine);a.download=mine.name;a.click()};
info();calc();fxInfo();
// prices shipped with the site replace older tables of the same shape once; other tables on this device are kept
(async()=>{try{const p=await (await fetch('prices.json')).json();if(!p.blocks?.length||get('rapBuiltin','')==p.date+'/'+p.blocks.length)return;
 const old=list&&listDate(list.date);
 if(!old||old<=listDate(p.date)){list={date:p.date,blocks:p.blocks.concat((list?.blocks||[]).filter(b=>!p.blocks.some(n=>n.shape==b.shape)))};if(!set('rap',list))return;info();calc()}
 set('rapBuiltin',p.date+'/'+p.blocks.length)}catch(e){}})();
window.rapPrice=price;

// locked copy: the price list encrypted with a password (PBKDF2 + AES-GCM). Only this file is ever meant to be uploaded.
const LOCKED='rap-locked.json',ROUNDS=1e6;
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function lockKey(password,salt){const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(password.normalize()),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ROUNDS},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
$('rmake').onclick=async()=>{const p=$('rp1').value,say=m=>$('rpmsg').textContent=m;
 if(!list)return say('Import your Excel file first.');
 if(p.length<16)return say('Use at least 16 characters.');
 if(p!==$('rp2').value)return say('The two passwords do not match.');
 say('Locking…');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await lockKey(p,salt),new TextEncoder().encode(JSON.stringify(list))));
 const file=new File([JSON.stringify({batkit:'rap-locked',salt:b64(salt),iv:b64(iv),data:b64(data)})],LOCKED,{type:'application/json'});
 set('rapLockId',b64(iv));$('rp1').value=$('rp2').value='';$('runlock').hidden=true;
 say('Locked copy ready. Upload rap-locked.json to GitHub. ');
 $('rpmsg').append(btn('Save the file',async()=>{if(navigator.maxTouchPoints>1&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]});return}catch(e){if(e.name=='AbortError')return}}download(file)}))};
let locked=null;
// offer to unlock when the site holds a copy this device has not opened yet
async function lookLocked(){try{const r=await fetch(LOCKED,{cache:'no-store'});if(!r.ok)return;const j=await r.json();
  if(j.batkit!='rap-locked')return;locked=j;const fresh=!list||get('rapLockId','')!=j.iv;
  $('runlock').hidden=!fresh;$('rltitle').textContent=list?'A different price list is on the site':'Price list is on the site, locked'}catch(e){}}
$('runlock').onsubmit=async e=>{e.preventDefault();const say=m=>$('rlmsg').textContent=m;if(!locked||!$('rlpw').value)return;say('Unlocking…');
 try{const key=await lockKey($('rlpw').value,unb64(locked.salt));
  const next=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(locked.iv)},key,unb64(locked.data))));
  if(!next.blocks?.length)throw 0;
  list=next;const ok=set('rap',next);set('rapLockId',locked.iv);$('rlpw').value='';say('');$('runlock').hidden=true;
  info(ok?'':'Loaded, but this device could not store it.');calc()}
 catch(err){say('Wrong password, or the file is damaged.')}};
lookLocked();
for(const b of document.querySelectorAll('#tabs button'))b.onclick=()=>{const rap=b.dataset.tab=='rap';
 $('rap').hidden=!rap;$('files').hidden=rap;for(const o of document.querySelectorAll('#tabs button'))o.classList.toggle('on',o==b);scrollTo(0,0);set('tab',b.dataset.tab);if(rap){for(const k of ['sh','co','cl'])wheels[k]();syncPct();info();fxInfo();fxFetch();lookLocked()}};
if(get('tab')=='rap')document.querySelector('#tabs [data-tab=rap]').click();
})();
