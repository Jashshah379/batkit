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
<div class="two"><div class="full"><span class="step"><input id="pc" aria-label="Percent" inputmode="decimal" autocomplete="off"><button type="button" data-step="-0.5" aria-label="Less">−</button><button type="button" data-step="0.5" aria-label="More">+</button><button type="button" id="less"></button></span></div>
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
for(const b of document.querySelectorAll('[data-step]'))b.onclick=e=>{e.preventDefault();pctShow(Math.max(-100,+(pctValue()+ +b.dataset.step).toFixed(2)));exact=null;calc()};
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
if(['rap','calc'].includes(get('tab')))document.querySelector(`#tabs [data-tab=${get('tab')}]`).click();
})();
