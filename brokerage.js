// Brokerage calculator: Zerodha equity charges (rates from zerodha.com/charges), works offline
(()=>{
const NAME='Brokerage calculator',SEG={del:'Equity delivery',intra:'Equity intraday',fut:'F&O futures',opt:'F&O options'};
const R={ // stt on [buy,sell], txn [NSE,BSE], stamp on buy
 del:{stt:[.001,.001],txn:[.0000307,.0000375],stamp:.00015},
 intra:{stt:[0,.00025],txn:[.0000307,.0000375],stamp:.00003},
 fut:{stt:[0,.0005],txn:[.0000183,0],stamp:.00002},
 opt:{stt:[0,.0015],txn:[.0003553,.000325],stamp:.00003}};
const DP=15.34,n=v=>parseFloat(v)||0,inr=v=>v.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
function calc(seg,ex,buy,sell,q,dp){const r=R[seg],b=buy*q,s=sell*q,t=b+s,e=ex=='BSE'?1:0;
 const leg=v=>seg=='opt'?20:seg=='del'?0:Math.min(v*.0003,20);
 const brk=(b?leg(b):0)+(s?leg(s):0),stt=Math.round(b*r.stt[0]+s*r.stt[1]),txn=t*r.txn[e],sebi=t*1e-6,stamp=b*r.stamp,gst=.18*(brk+sebi+txn);
 const dpc=seg=='del'&&dp&&s?DP:0,tot=brk+stt+txn+sebi+stamp+gst+dpc;
 return{turnover:t,brk,stt,txn,gst,sebi,stamp,dpc,tot,be:q?tot/q:0,net:s-b-tot}}
const css=document.createElement('style');css.textContent=`
.bk .seg{display:flex;gap:6px;flex-wrap:nowrap;margin:4px 0 12px}.bk .seg button{flex:1 1 0;width:auto;min-height:0;min-width:0;margin:0;padding:10px 8px;border-radius:12px;border:1.5px solid var(--mu);background:var(--card);color:var(--tx);font:inherit;font-weight:600;font-size:.8em}
.bk .seg button.on{background:var(--a);border-color:var(--a);color:#fff}
.bk .fld{display:flex;align-items:center;gap:6px;margin:4px 0 8px}.bk .fld>div{flex:1;position:relative}
.bk .fld input{width:100%;font-size:22px!important;font-weight:700;padding:10px 12px 10px 28px;text-align:left}
.bk .fld i{position:absolute;left:11px;top:50%;transform:translateY(-50%);font-style:normal;opacity:.5;font-weight:700}
.bk .fld .nq{padding-left:12px}.bk .st{flex:none;width:46px;min-height:0;height:46px;margin:0;border-radius:12px;border:1.5px solid var(--mu);background:var(--card);color:var(--tx);font-size:1.4em;font-weight:700;padding:0}
.bk .chips{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}.bk .chips button{flex:none;width:auto;min-height:0;margin:0;padding:7px 12px;border-radius:999px;border:1.5px solid var(--mu);background:var(--card);color:var(--tx);font:inherit;font-size:.85em;font-weight:600}
.bk .lab{font-size:.85em;opacity:.7;margin-top:6px;display:flex;justify-content:space-between}
.bk input[type=range]{width:100%;margin:6px 0 4px}
.bk .card2{border-radius:16px;padding:16px;margin:12px 0;background:var(--card);color:var(--tx);box-shadow:0 1px 6px rgba(0,0,0,.08)}
.bk .big{font-size:2em;font-weight:800;font-variant-numeric:tabular-nums}.bk .sub{display:flex;justify-content:space-between;font-size:.9em;opacity:.8;margin-top:4px}
.bk .bar{display:flex;height:10px;border-radius:6px;overflow:hidden;margin:12px 0 6px;background:var(--ln)}.bk .bar span{display:block;height:100%}
.bk .lg{display:flex;justify-content:space-between;align-items:center;padding:6px 0;font-variant-numeric:tabular-nums}.bk .lg b{font-weight:600}.bk .dot{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:8px}
.bk .tot{border-top:1.5px solid var(--mu);margin-top:4px;padding-top:8px;font-weight:700}
.bk .tg{display:flex;gap:8px;align-items:center;margin:6px 0 2px}.bk .tg input{width:auto}
`;document.head.append(css);
const COL={brk:'#2f6fed',stt:'#e0892b',txn:'#8e5bd6',gst:'#d94f70',sebi:'#3aa6a0',stamp:'#8a97a6',dpc:'#555'};
const LAB={brk:'Brokerage',stt:'STT / CTT',txn:'Exchange charges',gst:'GST',sebi:'SEBI charges',stamp:'Stamp duty',dpc:'DP charge (on sell)'};
const st={bs:'intra',bx:'NSE',bb:'',bl:'',bq:'',dp:true,pc:0,auto:true};
const tick=()=>st.bs=='del'?.05:.05;
const fmt=v=>String(Math.round(v*100)/100);
function save(){try{localStorage.setItem('bk2',JSON.stringify(st))}catch(e){}}
function seg(id,items,cur){return`<div class="seg" data-k="${id}">${items.map(([k,v])=>`<button type="button" data-v="${k}" class="${cur==k?'on':''}">${v}</button>`).join('')}</div>`}
function be(buy,q){let x=buy;for(let i=0;i<40;i++)x=buy+calc(st.bs,st.bx,buy,x,q,st.dp).tot/q;return Math.ceil(x/.05-1e-9)*.05}
function draw(){const buy=n(st.bb),q=n(st.bq);
 if(st.auto){if(buy>0){st.bl=fmt(be(buy,q||100));$('bl').value=st.bl}else{st.bl='';$('bl').value=''}}
 const sell=n(st.bl);save();
 $('bal').textContent=st.auto&&buy>0?'Auto: breakeven':(buy>0?'Tap to reset to breakeven':'');$('bal').style.color=st.auto?'var(--a)':'var(--mu)';
 for(const b of document.querySelectorAll('.bk .seg button'))b.classList.toggle('on',st[b.parentNode.dataset.k]==b.dataset.v);
 $('bdp').style.display=st.bs=='del'?'':'none';
 if(buy>0){const p=sell?(sell/buy-1)*100:0;st.pc=Math.max(-10,Math.min(10,p));$('bp').value=st.pc;$('bpl').textContent=(sell?(p>=0?'+':'')+p.toFixed(2)+'%':'—')}else $('bpl').textContent='—';
 if(!q||(!buy&&!sell)){$('bout').innerHTML='<div class="card2"><p style="margin:0;opacity:.7">Type or tap to set the buy price, sell price and quantity. The answer appears here.</p></div>';return}
 const c=calc(st.bs,st.bx,buy,sell,q,st.dp),keys=['brk','stt','txn','gst','sebi','stamp','dpc'].filter(k=>c[k]>0),col=c.net>=0?'#16a34a':'#ef4444';
 $('bout').innerHTML=`<div class="card2"><div style="opacity:.7;font-size:.9em">Net profit / loss</div><div class="big" style="color:${col}">${c.net<0?'-':''}₹${inr(Math.abs(c.net))}</div>
 <div class="sub"><span>Total charges</span><b>₹${inr(c.tot)}</b></div><div class="sub"><span>Breakeven needs</span><b>+₹${inr(c.be)} per share</b></div><div class="sub"><span>Turnover</span><b>₹${inr(c.turnover)}</b></div>
 <div class="bar">${keys.map(k=>`<span style="width:${c[k]/c.tot*100}%;background:${COL[k]}"></span>`).join('')}</div>
 ${keys.map(k=>`<div class="lg"><span><i class="dot" style="background:${COL[k]}"></i>${LAB[k]}</span><b>${inr(c[k])}</b></div>`).join('')}
 <div class="lg tot"><span>Total tax and charges</span><span>${inr(c.tot)}</span></div></div>
 <p style="font-size:.8em;opacity:.7">Zerodha rates. Rates can change. Check zerodha.com/charges.</p>`}
function setv(k,v){if(k=='bl')st.auto=false;st[k]=v;if(k=='bb'||k=='bl'||k=='bq')$(k).value=v;draw()}
function step(k,d){const v=n(st[k]),nv=k=='bq'?Math.max(0,Math.round(v+d)):Math.max(0,Math.round((v+d)*100)/100);setv(k,nv?fmt(nv):'')}
function field(k,pre,ph){return`<div class="fld"><button type="button" class="st" data-s="${k}" data-d="-1" aria-label="Less">−</button><div>${pre?'<i>₹</i>':''}<input id="${k}" class="${pre?'':'nq'}" inputmode="decimal" autocomplete="off" placeholder="${ph}" aria-label="${ph}"></div><button type="button" class="st" data-s="${k}" data-d="1" aria-label="More">+</button></div>`}
Object.assign(tools,{[NAME]:{accept:'',nofile:true,run:async()=>{throw new Error('Nothing to start. The result updates as you type.')},
 opts:`<div class="bk">${seg('bs',Object.entries(SEG).map(([k,v])=>[k,v.replace('Equity ','').replace('F&O ','')]).map(([k,v])=>[k,v[0].toUpperCase()+v.slice(1)]),st.bs)}
 ${seg('bx',[['NSE','NSE'],['BSE','BSE']],st.bx)}
 <div class="lab"><span>Buy price</span></div>${field('bb',1,'Buy price')}
 <div class="lab"><span>Sell price <b id="bal" style="font-size:.9em;cursor:pointer"></b></span><span id="bpl"></span></div>${field('bl',1,'Sell price')}
 <input type="range" id="bp" min="-10" max="10" step="0.1" value="0" aria-label="Target move from buy price in percent">
 <div class="chips" id="bch">${[-2,-1,.5,1,2,5].map(p=>`<button type="button" data-p="${p}">${p>0?'+':''}${p}%</button>`).join('')}</div>
 <div class="lab"><span>Quantity</span></div>${field('bq',0,'Quantity')}
 <div class="chips" id="bqc">${[1,10,50,100,500,1000].map(v=>`<button type="button" data-q="${v}">${v}</button>`).join('')}<button type="button" data-q="">Clear</button></div>
 <label class="tg" id="bdp"><input type="checkbox" id="bd" checked> Include DP charge ₹15.34 on delivery sell</label>
 <div id="bout"></div></div>`,
 init(){let s={};try{s=JSON.parse(localStorage.getItem('bk2')||'{}')}catch(e){}Object.assign(st,s);if(st.auto===undefined)st.auto=true;
  for(const k of['bb','bl','bq'])$(k).value=st[k];$('bd').checked=st.dp!==false;
  const root=document.querySelector('.bk');
  root.onclick=e=>{const b=e.target.closest('button');if(!b)return;buzz?.();
   if(b.parentNode.classList.contains('seg')){st[b.parentNode.dataset.k]=b.dataset.v;draw()}
   else if(b.dataset.s)step(b.dataset.s,b.dataset.d*(b.dataset.s=='bq'?(n(st.bq)>=100?10:1):.05));
   else if(b.dataset.p!==undefined){const buy=n(st.bb);if(!buy)return toast('Enter the buy price first');setv('bl',fmt(Math.round(buy*(1+b.dataset.p/100)/.05)*.05))}
   else if(b.dataset.q!==undefined)setv('bq',b.dataset.q)};
  for(const k of['bb','bl','bq']){$(k).oninput=()=>{st[k]=$(k).value.replace(/[^0-9.]/g,'');if(k=='bl')st.auto=!st.bl;draw()};$(k).onfocus=e=>e.target.select()}
  $('bp').oninput=()=>{const buy=n(st.bb);if(!buy){$('bp').value=0;return toast('Enter the buy price first')}setv('bl',fmt(Math.round(buy*(1+$('bp').value/100)/.05)*.05))};
  $('bal').onclick=()=>{if(!st.auto&&n(st.bb)>0){st.auto=true;draw()}};$('bd').onchange=()=>{st.dp=$('bd').checked;draw()};draw()}}});
Object.assign(info,{[NAME]:['calc','Zerodha charges and net P&L']});
const o=openTool;openTool=nm=>{$('run').style.display=nm==NAME?'none':'';$('msg').style.display=nm==NAME?'none':'';o(nm)};
renderHome()})();
