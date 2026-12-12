// Price calculator. Round and Fancy prices ship in prices.json.
(()=>{
const $=id=>document.getElementById(id);
const COL=['D','E','F','G','H','I','J','K','L','M','N'],CLA=['IF','VVS1','VVS2','VS1','VS2','SI1','SI2','SI3','I1','I2','I3'];
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
let list=get('rap',null);

function price(shape,ct,colour,clarity){
 const c=Math.floor(ct*100+1e-6)/100,b=list?.blocks.find(b=>b.shape==shape&&c>=b.lo&&c<=b.hi);if(!b)return null;
 const small=Object.keys(b.rows).length==5;
 if(shape=='C'&&clarity=='IF')return null; // parcel tables start at VVS
 const row=small?['D-F','D-F','D-F','G-H','G-H','I-J','I-J','K-L','K-L','M-N','M-N'][COL.indexOf(colour)]:colour;
 const col=small?[0,0,0,1,1,2,3,4,5,6,7][CLA.indexOf(clarity)]:CLA.indexOf(clarity);
 const v=b.rows[row]?.[col];return v==null?null:shape=='C'?v:Math.round(v*100)}

const two={minimumFractionDigits:2,maximumFractionDigits:2};
const usd=n=>'$'+n.toLocaleString('en-US',two);
const inr=n=>'₹'+n.toLocaleString('en-IN',two);
// percent is signed. The iPhone number pad has no minus key, so a number typed without + is a discount
const DEF=-50,pctValue=()=>{const t=$('pc').value.trim(),n=Math.abs(parseFloat(t.replace(/^[+\-−]/,'')));return t===''||isNaN(n)?DEF:t[0]=='+'?n:-n};
const pctShow=v=>{$('pc').value=(v>0?'+':'')+(v||0).toFixed(2)};
// show two decimals without ever rounding away something that was typed
const pad=id=>{const v=$(id).value.trim();if(/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(v))$(id).value=(+v).toFixed(2)};
const opts=a=>a.map(x=>`<option>${x}</option>`).join('');
$('rap').innerHTML=`<div id="rmain"><label>Carat<span class="ctrow"><input id="ct" inputmode="decimal" placeholder="1.00" autocomplete="off"><select id="ctq" aria-label="Pick a size"><option value="" hidden>▾</option>${[0.5,0.7,1,2,3,4,5,6,7,8,9,10].map(n=>`<option value="${n}">${n<1?n.toFixed(2):n} ct</option>`).join('')}</select></span></label>
<div class="picks">${[['sh','Shape'],['co','Colour'],['cl','Clarity']].map(([i,t])=>`<div class="p-${i}"><small>${t}</small><div class="chips" id="w-${i}"></div></div>`).join('')}</div>
<div class="dsel"><label>Shape<select id="sh"><option value="R">Round</option><option value="P">Fancy</option></select></label><label>Colour<select id="co">${opts(COL)}</select></label><label>Clarity<select id="cl">${opts(CLA)}</select></label></div>
<div class="two"><div class="full"><span class="step"><input id="pc" aria-label="Percent" inputmode="decimal" autocomplete="off"><button type="button" id="pcs" aria-label="Switch between minus and plus" style="width:44px;font-size:18px">±</button><button type="button" data-step="-1" aria-label="Less">−</button><button type="button" data-step="1" aria-label="More">+</button><button type="button" id="less"></button></span></div>
<label class="rate">₹/$<span class="step"><input id="fx" inputmode="decimal" placeholder="Today's rate" autocomplete="off"><button type="button" id="fxget" aria-label="Refresh rate">⟳</button></span></label>
<div class="quote"><button type="button" id="qshare" aria-label="Share quote" title="Share quote"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg></button></div></div>
<p id="fxinfo" class="warn" role="status"></p>
</div><div id="rside"><div id="rout"><p id="rnote" role="status"></p><div><small>List/ct</small><b id="rlist"></b></div>${[['tper','Price/ct'],['ttot','Total'],['tinr','INR']].map(([i,t])=>`<label>${t}<input id="${i}" inputmode="decimal" autocomplete="off"></label>`).join('')}</div></div>
<div id="rgridbox"><h4 id="rgtitle"></h4><table id="rgrid"></table></div>`;

function listDate(text){if(!text)return null;const m=text.match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
 if(!m){const d=new Date(text);return isNaN(d)?null:d}
 const [,a,b,y]=m,now=Date.now();
 // day/month first; fall back to month/day when only that gives a real, past Friday
 const c=[[+a,+b],[+b,+a]].filter(([d,mo])=>mo<=12&&d<=31).map(([d,mo])=>new Date(+y,mo-1,d));
 return c.find(d=>d<=now&&d.getDay()==5)||c.find(d=>d<=now)||c[0]||null}
function age(d){const a=new Date(d),b=new Date;a.setHours(0,0,0,0);b.setHours(0,0,0,0);return Math.round((b-a)/864e5)}

// exchange rate: daily mid-market rate; a rate you type yourself is never overwritten automatically
let fxMeta=get('rapFx',{});
// only problems are written out; the refresh button turns red when the rate is more than 3 days old
function fxInfo(note){$('fxinfo').textContent=note||'';
 $('fxget').classList.toggle('warn',!!fxMeta.at&&age(fxMeta.at)>3)}
async function fxFetch(force){
 if(!force&&$('fx').value&&(!fxMeta.auto||Date.now()-fxMeta.checked<216e5))return;
 if(force){fxInfo();$('fxget').disabled=true}
 try{let j;
  // free public-domain daily rates; the second address is the publisher's own backup
  for(const u of ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json','https://latest.currency-api.pages.dev/v1/currencies/usd.min.json'])
   try{const r=await fetch(u,{cache:'no-store'});if(!r.ok)continue;j=await r.json();if(j.usd?.inr>0)break}catch(e){}
  const v=j?.usd?.inr;if(!(v>0))throw 0;
  if(!force&&document.activeElement==$('fx'))return;
  $('fx').value=v.toFixed(2);fxMeta={auto:true,at:Date.parse(j.date)||Date.now(),checked:Date.now()};set('rapFx',fxMeta);calc();fxInfo()}
 catch(e){if(force)fxInfo('Could not get the rate. Check your internet.')}
 finally{$('fxget').disabled=false}}

const SHAPE={R:'Round',P:'Fancy',C:'Parcel'},KEEP=['sh','co','cl','ct','fx'];
// a typed price is kept exactly; the percent box shows it rounded to two decimals
const TARGETS=['tper','ttot','tinr'];let exact=null;
const pctText=p=>`${p<0?'-':'+'}${Math.abs(p).toFixed(2)}%`;
const stoneKey=()=>['sh','co','cl','ct','pc'].map(i=>$(i).value).join('|');
// "less" comes off the final total only; price per ct is shown before it
let less=0;
const listPrice=()=>{const ct=+$('ct').value;return ct>0?price($('sh').value,ct,$('co').value,$('cl').value):null};
function calc(){
 set('rapForm',Object.fromEntries(KEEP.map(i=>[i,$(i).value])));
 const ct=+$('ct').value,fx=+$('fx').value||0,pct=exact?.key==stoneKey()?exact.pct:pctValue();
 for(const k in chips)chips[k]();
 $('less').textContent=`Less ${less}%`;$('less').classList.toggle('on',less>0);
 $('ttot').parentNode.firstChild.textContent=less?`Total (less ${less}%)`:'Total';
 grid();
 const rap=listPrice(),ok=ct>0&&rap>0&&pct>=-100;
 $('rnote').textContent=!(ct>0)?'Enter the carat.':!rap?'No list price for this size.':ok?'':'Check the percent.';
 $('rlist').textContent=rap?usd(rap):'—';
 const per=ok?rap*(1+pct/100):0,net=per*ct*(1-less/100);
 for(const [id,v,show] of [['tper',per,usd],['ttot',net,usd],['tinr',net*fx,inr]]){
  const el=$(id),off=!ok||id=='tinr'&&!fx;el.disabled=off;
  if(off){el.value='';el.placeholder=ok?'Add rate':'—'}else if(el!=document.activeElement)el.value=show(v)}
}

// typing a price per ct, total or rupee amount at the top works out the percent
function fromTarget(id){const t=+$(id).value.replace(/[^\d.]/g,''),ct=+$('ct').value,fx=+$('fx').value,rap=listPrice();
 if(!(t>0)||!(ct>0)||!rap)return;
 const keep=1-less/100,per=id=='tper'?t:id=='ttot'?t/keep/ct:t/fx/keep/ct,pct=(per/rap-1)*100;
 pctShow(+pct.toFixed(2));exact={key:stoneKey(),pct};calc()}

// desktop price table for the current size; click a cell to pick colour and clarity
const wide=matchMedia('(min-width:900px)');wide.addEventListener('change',()=>calc());
function grid(){if(!wide.matches)return;
 const ct=+$('ct').value,sh=$('sh').value,table=$('rgrid');table.innerHTML='';
 const any=list&&ct>0&&COL.some(c=>CLA.some(k=>price(sh,ct,c,k)!=null));
 $('rgtitle').textContent=any?`${SHAPE[sh]} ${ct} ct · list US$ per ct`:'';
 if(!any)return;
 table.insertRow().innerHTML='<th></th>'+CLA.map(k=>`<th>${k}</th>`).join('');
 for(const c of COL){const tr=table.insertRow();tr.innerHTML=`<th>${c}</th>`;
  for(const k of CLA){const td=tr.insertCell(),v=price(sh,ct,c,k);td.textContent=v==null?'–':v.toLocaleString('en-US');
   if(c==$('co').value&&k==$('cl').value)td.className='on';
   td.onclick=()=>{$('co').value=c;$('cl').value=k;calc()}}}}

const btn=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>fn(b);return b};
Object.entries(get('rapForm',{})).forEach(([k,v])=>{if(KEEP.includes(k))$(k).value=v});
if($('sh').selectedIndex<0)$('sh').value='R'; // an older visit may have saved a shape that no longer exists
// the prices blink in when the stone changes
const still=matchMedia('(prefers-reduced-motion:reduce)');
function flash(){if(still.matches)return;for(const el of $('rout').querySelectorAll('b,input'))el.animate?.([{opacity:.25,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:100,easing:'ease-out'})}
// phone: every choice is a button, in step with the hidden dropdowns used on a laptop
const chips={};
for(const id of ['sh','co','cl']){const w=$('w-'+id),sel=$(id);
 [...sel.options].forEach((o,i)=>{const d=btn(o.text,()=>{sel.selectedIndex=i;calc();flash()});d.type='button';w.append(d)});
 chips[id]=()=>[...w.children].forEach((d,k)=>{d.classList.toggle('on',k==sel.selectedIndex);d.setAttribute('aria-pressed',k==sel.selectedIndex)})}
for(const b of document.querySelectorAll('[data-step]'))b.onclick=e=>{e.preventDefault();const v=pctValue(),d=+b.dataset.step,t=.25;
 // + adds more of the same sign (-50 goes to -50.25), - takes it back toward zero
 let n=v<0?(d>0?v-t:Math.min(0,v+t)):v>0?(d>0?v+t:Math.max(0,v-t)):d*t;
 pctShow(Math.max(-100,+n.toFixed(2)));exact=null;calc()};
$('pcs').onclick=e=>{e.preventDefault();pctShow(-pctValue());exact=null;calc();$('pc').focus()};
// swipe across a box: right adds, left takes away. A tap still opens the keyboard
function swipe(el,every,read,move){let from=null,last;
 el.addEventListener('pointerdown',e=>{from=e.pointerType!='mouse'&&document.activeElement!=el?{x:e.clientX,v:read(),moved:false}:null;last=0});
 el.addEventListener('pointermove',e=>{if(!from)return;const dx=e.clientX-from.x;
  if(!from.moved){if(Math.abs(dx)<8)return;from.moved=true;el.setPointerCapture(e.pointerId)}
  const n=Math.trunc(dx/every);if(n!=last){last=n;move(from.v,n);calc()}});
 el.addEventListener('pointercancel',()=>from=null);el.addEventListener('pointerup',()=>setTimeout(()=>from=null));
 // a swipe must not count as a tap
 el.addEventListener('touchend',e=>{if(from?.moved)e.preventDefault()});
 el.addEventListener('click',e=>{if(from?.moved){e.preventDefault();el.blur()}})}
// percent and the three prices move half a point every 12px; carat moves 0.01 every 8px
for(const id of ['pc',...TARGETS])swipe($(id),12,()=>exact?.key==stoneKey()?exact.pct:pctValue(),
 (v,n)=>{pctShow(Math.max(-100,+(v+n*.5).toFixed(2)));exact=null});
swipe($('ct'),8,()=>+$('ct').value||1,(v,n)=>{$('ct').value=Math.max(.01,v+n*.01).toFixed(2)});
// each tap moves to the next: 0, 1, 2, 3 and back to 0
$('less').onclick=e=>{e.preventDefault();less=(less+1)%4;calc();flash()};
// every visit starts at -50.00; tapping the box selects it so typing replaces it
pctShow(DEF);$('pc').onfocus=()=>setTimeout(()=>$('pc').select());$('pc').onchange=()=>{pctShow(pctValue());calc()};
for(const id of TARGETS){const el=$(id);
 // the box empties on tap so the new price replaces the old one, which stays visible in grey
 el.onfocus=()=>{el.placeholder=el.value;el.value=''};
 el.oninput=()=>fromTarget(id);el.onblur=()=>calc()}
for(const id of ['ct','fx'])$(id).addEventListener('change',()=>pad(id));
// the size stays as last left (1.00 the first time); leaving the box empty puts the old size back
const ctBox=$('ct');if(!ctBox.value)ctBox.value='1.00';
// tapping keeps the number there to edit; if it is left empty, the old one comes back
ctBox.onfocus=()=>{ctBox.placeholder=ctBox.value};
ctBox.onblur=()=>{if(!ctBox.value)ctBox.value=ctBox.placeholder;pad('ct');calc()};
pad('fx');
// quick sizes: the list goes back to the arrow, so the same size can be picked again
$('ctq').onchange=e=>{if(e.target.value){ctBox.value=(+e.target.value).toFixed(2);calc();flash()}e.target.value=''};
$('rap').addEventListener('input',e=>{if(TARGETS.includes(e.target.id))return;if(e.target.id=='pc')exact=null;if(e.target.id=='fx'){fxMeta=e.target.value?{auto:false,at:Date.now()}:{};set('rapFx',fxMeta);fxInfo()}calc()});
// quote for a buyer, with the date, list price, percent and exchange rate
$('qshare').onclick=async()=>{const ct=+$('ct').value,rap=listPrice();if(!(ct>0&&rap))return;
 const pct=exact?.key==stoneKey()?exact.pct:pctValue(),fx=+$('fx').value,per=rap*(1+pct/100);if(!(per>=0))return;
 const date=new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'2-digit',year:'numeric'});
 const text=[`Date: ${date}`,`${SHAPE[$('sh').value]} ${ct.toFixed(2)} ct ${$('co').value} ${$('cl').value}`,`List/ct: ${usd(rap)}`,`${pctText(pct)} to list`,
  `Price/ct: ${usd(per)}`,less?`Less: ${less}%`:'',`Total: ${usd(per*ct*(1-less/100))}`,fx?`₹/$: ${fx.toFixed(2)}`:'',fx?`INR: ${inr(per*ct*(1-less/100)*fx)}`:''].filter(Boolean).join('\n');
 if(navigator.share){try{await navigator.share({text});return}catch(e){if(e.name=='AbortError')return}}
 window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank','noopener')};
$('fxget').onclick=e=>{e.preventDefault();fxFetch(true)};
calc();fxInfo();
// the prices shipped with the site always win; older tables of other shapes already on this device are kept
(async()=>{try{const p=await (await fetch('prices.json')).json();if(!p.blocks?.length)return;
 list={date:p.date,blocks:p.blocks.concat((list?.blocks||[]).filter(b=>!p.blocks.some(n=>n.shape==b.shape)))};set('rap',list);calc()}catch(e){}})();
window.rapPrice=price;

for(const b of document.querySelectorAll('#tabs button'))b.onclick=()=>{const tab=b.dataset.tab,rap=tab=='rap';
 // tapping Files again (so a double tap from anywhere) goes back to the home screen
 if(tab=='files'&&b.classList.contains('on')&&!$('tool').hidden&&!$('back').disabled)$('back').click();
 $('rap').hidden=!rap;$('files').hidden=tab!='files';$('calc').hidden=tab!='calc';if(tab=='calc')calcShow();for(const o of document.querySelectorAll('#tabs button'))o.classList.toggle('on',o==b);scrollTo(0,0);set('tab',b.dataset.tab);if(rap){calc();fxInfo();fxFetch()}};
// keyboard: Tab moves between Files, Price and Calc. On Price a colour letter picks that colour, V steps through clarities
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;
 if(e.key=='Tab'){const t=[...document.querySelectorAll('#tabs button')],i=t.findIndex(b=>b.classList.contains('on'));
  e.preventDefault();document.activeElement?.blur();t[(i+(e.shiftKey?t.length-1:1))%t.length].click();return}
 if($('rap').hidden||e.key.length!=1)return;
 const k=e.key.toUpperCase(),c=COL.indexOf(k);
 if(c>=0){e.preventDefault();$('w-co').children[c].click()}
 else if(k=='V'){e.preventDefault();const n=CLA.length;$('w-cl').children[($('cl').selectedIndex+(e.shiftKey?n-1:1))%n].click()}});
// hold (or tap the List/ct box) on the prices: a sheet slides up with a slider for the percent and bar charts of the price
(()=>{const st=document.createElement('style');st.textContent=`#psh{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-end;justify-content:center;background:#0006;opacity:0;transition:opacity .2s}#psh.on{opacity:1}
#psh>div{width:min(560px,100%);max-height:84vh;overflow:auto;background:var(--bg);border-radius:22px 22px 0 0;padding:8px 16px calc(18px + env(safe-area-inset-bottom));transform:translateY(100%);transition:transform .28s cubic-bezier(.2,.8,.2,1);box-shadow:0 -8px 30px #0003}#psh.on>div{transform:none}
#psh .grab{width:42px;height:5px;border-radius:3px;background:var(--ln);margin:2px auto 10px;filter:contrast(.5)}#psh h3{margin:0 0 2px;font-size:17px}#psh .sub{color:var(--mu);font-size:13px;margin-bottom:10px}
#psh .tabs{display:flex;gap:4px;background:var(--soft);border-radius:12px;padding:3px;margin-bottom:12px}#psh .tabs button{flex:1;margin:0;min-height:34px;border:0;border-radius:9px;background:none;color:var(--tx);font-size:14px}#psh .tabs button.on{background:var(--card);color:var(--a);font-weight:700;box-shadow:0 1px 3px #0002}
#psh .big{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center;margin-bottom:12px}#psh .big div{background:var(--card);border-radius:12px;padding:8px 2px}#psh .big small{display:block;color:var(--mu);font-size:11px}#psh .big b{font-size:16px;font-variant-numeric:tabular-nums}
#psh .pill{text-align:center;font-size:34px;font-weight:800;color:var(--a);font-variant-numeric:tabular-nums;margin:4px 0}#psh input[type=range]{width:100%;height:40px;margin:0;accent-color:var(--a);padding:0;border:0;background:none}
#psh .pre{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:8px}#psh .pre button{width:auto;flex:none;margin:0;min-height:34px;padding:0 14px;border-radius:17px;font-size:14px}#psh .pre button.on{background:var(--a);color:#fff}
#psh .bars{display:flex;align-items:flex-end;gap:5px;height:170px;overflow-x:auto;padding-top:22px}#psh .bars button{flex:1 0 34px;margin:0;padding:0;border:0;background:none;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;font-size:11px;color:var(--mu)}
#psh .bars i{display:block;width:100%;border-radius:7px 7px 3px 3px;background:var(--soft);min-height:4px;transition:height .25s}#psh .bars .on i{background:var(--a)}#psh .bars .on{color:var(--tx);font-weight:700}#psh .bars em{font-style:normal;font-size:10px;font-variant-numeric:tabular-nums;margin-bottom:3px;white-space:nowrap}#psh .bars span{margin-top:4px;font-size:12px}
#psh .note{color:var(--mu);font-size:12px;text-align:center;margin-top:10px}@media(prefers-reduced-motion:reduce){#psh,#psh>div,#psh .bars i{transition:none}}`;document.head.append(st)})();
let sheet=null,tab='pct';
const curPct=()=>exact?.key==stoneKey()?exact.pct:pctValue();
const compact=v=>v>=10000?(v/1000).toFixed(1)+'k':v>=1000?(v/1000).toFixed(2).replace(/0$/,'')+'k':Math.round(v);
function sheetBody(){const sh=$('sh').value,ct=+$('ct').value,co=$('co').value,cl=$('cl').value,rap=listPrice(),pct=curPct(),keep=1-less/100;
 const per=rap*(1+pct/100),net=per*ct*keep,fx=+$('fx').value||0;
 const at=v=>v==null?null:v*(1+pct/100);
 let main='';
 if(tab=='pct'){main=`<div class="pill" id="pv">${pctText(pct)}</div><input type="range" id="prange" min="-90" max="30" step="0.5" value="${Math.max(-90,Math.min(30,Math.round(pct*2)/2))}" aria-label="Percent to list">
  <div class="pre">${[-30,-40,-50,-55,-60,-65,-70].map(v=>`<button type="button" data-p="${v}" class="${Math.abs(pct-v)<.01?'on':''}">${v}</button>`).join('')}</div>`}
 else{let items,sel,hint;
  if(tab=='cl'){items=CLA.map(k=>({l:k,v:at(price(sh,ct,co,k)),pick:()=>{$('cl').value=k}}));sel=CLA.indexOf(cl);hint=`Price per ct for each clarity, colour ${co}`}
  else if(tab=='co'){items=COL.map(k=>({l:k,v:at(price(sh,ct,k,cl)),pick:()=>{$('co').value=k}}));sel=COL.indexOf(co);hint=`Price per ct for each colour, clarity ${cl}`}
  else{const bl=(list?.blocks||[]).filter(b=>b.shape==sh).sort((a,b)=>a.lo-b.lo);items=bl.map(b=>({l:b.lo.toFixed(2),v:at(price(sh,b.lo,co,cl)),pick:()=>{$('ct').value=b.lo.toFixed(2)}}));sel=bl.findIndex(b=>ct>=b.lo-1e-6&&ct<=b.hi+1e-6);hint=`Price per ct by size band, ${co} ${cl}`}
  const top=Math.max(...items.map(i=>i.v||0),1);
  main=`<div class="bars">${items.map((i,n)=>`<button type="button" data-n="${n}" class="${n==sel?'on':''}" ${i.v==null?'disabled':''}><em>${i.v==null?'–':'$'+compact(i.v)}</em><i style="height:${i.v==null?4:Math.max(6,Math.round(i.v/top*118))}px"></i><span>${i.l}</span></button>`).join('')}</div><p class="note">${hint} · after ${pctText(pct)}. Tap a bar to pick it.</p>`;
  sheet._items=items}
 sheet.querySelector('.body').innerHTML=`<div class="big"><div><small>List/ct</small><b>${rap?usd(rap):'—'}</b></div><div><small>Price/ct</small><b>${usd(per)}</b></div><div><small>Total</small><b>${usd(net)}</b></div></div>${fx?`<div class="note" style="margin:-4px 0 10px">INR ${inr(net*fx)}</div>`:''}${main}`;
 const r=sheet.querySelector('#prange');
 if(r){r.oninput=()=>{pctShow(+r.value);exact=null;calc();top_();};r.onchange=()=>sheetBody()}
 for(const b of sheet.querySelectorAll('.pre button'))b.onclick=()=>{pctShow(+b.dataset.p);exact=null;calc();flash();buzz();sheetBody()};
 for(const b of sheet.querySelectorAll('.bars button'))b.onclick=()=>{sheet._items[b.dataset.n].pick();calc();flash();buzz();sheetBody()}}
// while the slider moves only the numbers change, so the thumb is never rebuilt under the finger
function top_(){const pct=curPct(),rap=listPrice(),ct=+$('ct').value,per=rap*(1+pct/100),net=per*ct*(1-less/100),fx=+$('fx').value||0,b=sheet.querySelectorAll('.big b');
 sheet.querySelector('#pv').textContent=pctText(pct);b[1].textContent=usd(per);b[2].textContent=usd(net);const n=sheet.querySelector('.big+.note');if(n)n.textContent='INR '+inr(net*fx)}
function openSheet(){if(sheet)return;if(!(listPrice()>0)){window.toast&&toast('Enter the carat first');return}
 document.activeElement?.blur?.();buzz();
 sheet=document.createElement('div');sheet.id='psh';sheet.setAttribute('role','dialog');sheet.setAttribute('aria-label','Price slider and charts');
 sheet.innerHTML=`<div><div class="grab"></div><h3>${SHAPE[$('sh').value]} ${(+$('ct').value).toFixed(2)} ct · ${$('co').value} ${$('cl').value}</h3><div class="sub">Slide to change the percent, or see how the price moves</div>
 <div class="tabs">${[['pct','Percent'],['cl','Clarity'],['co','Colour'],['sz','Size']].map(([k,t])=>`<button type="button" data-t="${k}" class="${k==tab?'on':''}">${t}</button>`).join('')}</div><div class="body"></div></div>`;
 document.body.append(sheet);sheetBody();requestAnimationFrame(()=>sheet.classList.add('on'));
 const close=()=>{if(!sheet)return;const s=sheet;sheet=null;s.classList.remove('on');setTimeout(()=>s.remove(),still.matches?0:280);document.removeEventListener('keydown',esc)},esc=e=>{if(e.key=='Escape')close()};
 document.addEventListener('keydown',esc);
 sheet.onclick=e=>{if(e.target==sheet)close()};
 // drag the handle down to close
 let y0=null;const box=sheet.firstElementChild;
 box.addEventListener('touchstart',e=>{y0=box.scrollTop<=0?e.touches[0].clientY:null},{passive:true});
 box.addEventListener('touchmove',e=>{if(y0==null||e.target.type=='range')return;const d=e.touches[0].clientY-y0;if(d>0){box.style.transition='none';box.style.transform=`translateY(${d}px)`}},{passive:true});
 box.addEventListener('touchend',e=>{if(y0==null)return;const d=e.changedTouches[0].clientY-y0;box.style.transition='';box.style.transform='';if(d>110)close();y0=null});
 for(const b of sheet.querySelectorAll('.tabs button'))b.onclick=()=>{tab=b.dataset.t;sheet.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x==b));sheetBody()}}
// hold on any price (a tap on List/ct also works). Moving the finger first cancels, so swiping the prices still changes the percent
{let timer=null,x0,y0,fired=false;const rout=$('rout');
 rout.addEventListener('pointerdown',e=>{if(e.pointerType=='mouse'&&e.button)return;fired=false;x0=e.clientX;y0=e.clientY;clearTimeout(timer);timer=setTimeout(()=>{fired=true;openSheet()},450)});
 rout.addEventListener('pointermove',e=>{if(Math.abs(e.clientX-x0)>8||Math.abs(e.clientY-y0)>8)clearTimeout(timer)});
 for(const t of ['pointerup','pointercancel','pointerleave'])rout.addEventListener(t,()=>clearTimeout(timer));
 rout.addEventListener('contextmenu',e=>{e.preventDefault();clearTimeout(timer);openSheet()});
 rout.addEventListener('click',e=>{if(fired){e.preventDefault();e.stopPropagation();fired=false;return}if(e.target.closest('#rout>div')&&!e.target.closest('input'))openSheet()},true)}
if(['rap','calc'].includes(get('tab')))document.querySelector(`#tabs [data-tab=${get('tab')}]`).click();
})();
