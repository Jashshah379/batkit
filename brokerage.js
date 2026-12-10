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
.bk .seg{display:flex;gap:5px;margin:0 0 7px}.bk .seg button{flex:1 1 0;width:auto;min-height:0;min-width:0;margin:0;padding:8px 4px;border-radius:10px;border:1.5px solid var(--mu);background:var(--card);color:var(--tx);font:inherit;font-weight:600;font-size:.8em}
.bk .seg button.on{background:var(--a);border-color:var(--a);color:#fff}
.bk .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.bk .row2{display:flex;gap:8px;align-items:center;margin:0 0 7px}.bk .row2 .seg{flex:0 0 46%;margin:0}.bk .row2 label{flex:1;font-size:.78em;line-height:1.2;display:flex;gap:6px;align-items:center;margin:0}.bk .row2 input{width:auto;margin:0}
.bk .fld{display:flex;align-items:center;gap:4px;margin:2px 0 6px}.bk .fld>div{flex:1;position:relative;min-width:0}
.bk .fld input{width:100%;font-size:18px!important;font-weight:700;padding:8px 4px 8px 20px;text-align:left;min-height:0;margin:0}
.bk .fld i{position:absolute;left:8px;top:50%;transform:translateY(-50%);font-style:normal;opacity:.5;font-weight:700;font-size:.85em}
.bk .fld .nq{padding-left:10px}.bk .st{flex:none;width:34px;min-height:0;height:40px;margin:0;border-radius:10px;border:1.5px solid var(--mu);background:var(--card);color:var(--tx);font-size:1.2em;font-weight:700;padding:0}
.bk .chips{display:flex;gap:5px;flex-wrap:nowrap;overflow-x:auto;margin:0 0 6px;scrollbar-width:none}.bk .chips::-webkit-scrollbar{display:none}.bk .chips button{flex:none;width:auto;min-height:0;margin:0;padding:6px 11px;border-radius:999px;border:1.5px solid var(--mu);background:var(--card);color:var(--tx);font:inherit;font-size:.8em;font-weight:600}
.bk .lab{font-size:.78em;opacity:.75;display:flex;justify-content:space-between;min-height:16px}
.bk input[type=range]{width:100%;margin:0 0 4px;height:20px}
.bk .card2{border-radius:14px;padding:12px 14px;margin:6px 0 4px;background:var(--card);color:var(--tx);box-shadow:0 1px 6px rgba(0,0,0,.08)}
.bk .big{font-size:1.9em;font-weight:800;font-variant-numeric:tabular-nums;line-height:1.1}
.bk .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px;font-size:.75em}.bk .stats span{display:block;opacity:.7}.bk .stats b{font-size:1.1em}
.bk .bar{display:flex;height:8px;border-radius:5px;overflow:hidden;margin:8px 0 6px;background:var(--ln)}.bk .bar span{display:block;height:100%}
.bk .lgs{display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;font-size:.75em}.bk .lg{display:flex;justify-content:space-between;align-items:center;font-variant-numeric:tabular-nums}.bk .dot{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:5px}
.bk .note{font-size:.68em;opacity:.6;margin:2px 2px 0}

.bk .row2:has(#bdp[style*="none"]) .seg{flex:1 1 100%}
@media (min-height:790px){
.bk .seg{margin:0 0 8px}.bk .seg button{padding:10px 4px;font-size:.85em}
.bk .row2{margin:0 0 8px}.bk .lab{font-size:.82em;min-height:18px}
.bk .fld{margin:2px 0 8px}.bk .fld input{font-size:20px!important;padding:10px 2px 10px 20px}
.bk .chips{margin:0 0 8px}.bk .chips button{padding:7px 10px;font-size:.82em}
.bk input[type=range]{margin:0 0 8px;height:22px}
.bk .card2{padding:14px 14px 12px;margin:8px 0 4px}.bk .big{font-size:2.2em}
.bk .stats{margin-top:8px;font-size:.78em}.bk .bar{margin:10px 0 8px}
.bk .lgs{gap:4px 14px;font-size:.8em}}
@media (min-height:840px){
.bk .seg{margin:0 0 10px}.bk .seg button{padding:11px 4px}
.bk .row2{margin:0 0 10px}.bk .lab{min-height:19px}
.bk .fld{margin:2px 0 10px}.bk .fld input{padding:11px 2px 11px 20px}.bk .st{height:48px}
.bk .chips{margin:0 0 10px}.bk .chips button{padding:8px 10px}
.bk input[type=range]{margin:0 0 10px}
.bk .card2{padding:16px 15px 13px;margin:10px 0 4px}.bk .big{font-size:2.35em}
.bk .stats{margin-top:10px}.bk .bar{margin:12px 0 10px}
.bk .lgs{gap:6px 14px}}
`;document.head.append(css);
const COL={brk:'#2f6fed',stt:'#e0892b',txn:'#8e5bd6',gst:'#d94f70',sebi:'#3aa6a0',stamp:'#8a97a6',dpc:'#555'};
const LAB={brk:'Brokerage',stt:'STT',txn:'Exchange',gst:'GST',sebi:'SEBI',stamp:'Stamp duty',dpc:'DP charge'};
const st={bs:'intra',bx:'NSE',bb:'',bl:'',bq:'',dp:true,pc:0,auto:true};
const tick=()=>st.bs=='del'?.05:.05;
const fmt2=v=>(Math.round(v*100)/100).toFixed(2);const fmt=v=>String(Math.round(v*100)/100);
function save(){try{localStorage.setItem('bk2',JSON.stringify(st))}catch(e){}}
function seg(id,items,cur){return`<div class="seg" data-k="${id}">${items.map(([k,v])=>`<button type="button" data-v="${k}" class="${cur==k?'on':''}">${v}</button>`).join('')}</div>`}
function be(buy,q){let x=buy;for(let i=0;i<40;i++)x=buy+calc(st.bs,st.bx,buy,x,q,st.dp).tot/q;return Math.ceil(x/.05-1e-9)*.05}
function draw(){const buy=n(st.bb),q=n(st.bq);
 if(st.auto){if(buy>0){st.bl=fmt2(be(buy,q||100));$('bl').value=st.bl}else{st.bl='';$('bl').value=''}}
 const sell=n(st.bl);save();
 $('bal').textContent=st.auto&&buy>0?'· auto':(buy>0?'· tap: breakeven':'');$('bal').style.color=st.auto?'var(--a)':'var(--mu)';
 for(const b of document.querySelectorAll('.bk .seg button'))b.classList.toggle('on',st[b.parentNode.dataset.k]==b.dataset.v);
 $('bdp').style.display=st.bs=='del'?'':'none';
 if(buy>0){const p=sell?(sell/buy-1)*100:0;st.pc=Math.max(-10,Math.min(10,p));$('bp').value=st.pc;$('bpl').textContent=(sell?(p>=0?'+':'')+p.toFixed(2)+'%':'—')}else $('bpl').textContent='—';
 if(!q||(!buy&&!sell)){$('bout').innerHTML='<div class="card2"><p style="margin:0;opacity:.7;font-size:.85em">Enter the buy price and quantity. The answer appears here.</p></div>';return}
 const c=calc(st.bs,st.bx,buy,sell,q,st.dp),keys=['brk','stt','txn','gst','sebi','stamp','dpc'].filter(k=>c[k]>0),col=c.net>=0?'#16a34a':'#ef4444';
 $('bout').innerHTML=`<div class="card2"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="opacity:.7;font-size:.8em">Net profit / loss</span><span style="font-size:.75em;opacity:.7">Turnover ₹${inr(c.turnover)}</span></div><div class="big" style="color:${col}">${c.net<0?'-':''}₹${inr(Math.abs(c.net))}</div>
 <div class="stats"><div><span>Total charges</span><b>₹${inr(c.tot)}</b></div><div><span>Breakeven</span><b>+₹${inr(c.be)}/sh</b></div><div><span>Charges %</span><b>${(c.tot/c.turnover*100).toFixed(3)}%</b></div></div>
 <div class="bar">${keys.map(k=>`<span style="width:${c[k]/c.tot*100}%;background:${COL[k]}"></span>`).join('')}</div>
 <div class="lgs">${keys.map(k=>`<div class="lg"><span><i class="dot" style="background:${COL[k]}"></i>${LAB[k]}</span><b>${inr(c[k])}</b></div>`).join('')}</div></div><p class="note">Zerodha rates. Check zerodha.com/charges.</p>`}
function setv(k,v){if(k=='bl')st.auto=false;if(k!='bq'&&v!==''&&!isNaN(v))v=fmt2(v);st[k]=v;if(k=='bb'||k=='bl'||k=='bq')$(k).value=v;draw()}
function step(k,d){const v=n(st[k]),nv=k=='bq'?Math.max(0,Math.round(v+d)):Math.max(0,Math.round((v+d)*100)/100);setv(k,nv?fmt(nv):'')}
function field(k,pre,ph){return`<div class="fld"><button type="button" class="st" data-s="${k}" data-d="-1" aria-label="Less">−</button><div>${pre?'<i>₹</i>':''}<input id="${k}" class="${pre?'':'nq'}" inputmode="decimal" autocomplete="off" placeholder="${ph}" aria-label="${ph}"></div><button type="button" class="st" data-s="${k}" data-d="1" aria-label="More">+</button></div>`}
Object.assign(tools,{[NAME]:{accept:'',nofile:true,run:async()=>{throw new Error('Nothing to start. The result updates as you type.')},
 opts:`<div class="bk">${seg('bs',Object.entries(SEG).map(([k,v])=>[k,v.replace('Equity ','').replace('F&O ','')]).map(([k,v])=>[k,v[0].toUpperCase()+v.slice(1)]),st.bs)}
 <div class="row2">${seg('bx',[['NSE','NSE'],['BSE','BSE']],st.bx)}<label id="bdp"><input type="checkbox" id="bd"> Bought and sold today (no DP charge)</label></div>
 <div class="two"><div><div class="lab"><span>Buy price</span></div>${field('bb',1,'Buy')}</div><div><div class="lab"><span>Sell <b id="bal" style="cursor:pointer"></b></span><span id="bpl"></span></div>${field('bl',1,'Sell')}</div></div>
 <div class="chips" id="bch">${[-2,-1,.5,1,2,5].map(p=>`<button type="button" data-p="${p}">${p>0?'+':''}${p}%</button>`).join('')}</div>
 <input type="range" id="bp" min="-10" max="10" step="0.1" value="0" aria-label="Target move from buy price in percent">
 <div class="lab"><span>Quantity</span></div>${field('bq',0,'Quantity')}
 <div class="chips" id="bqc">${[1,10,50,100,500,1000].map(v=>`<button type="button" data-q="${v}">${v}</button>`).join('')}<button type="button" data-q="">Clear</button></div>
 <div id="bout"></div></div>`,
 init(){let s={};try{s=JSON.parse(localStorage.getItem('bk2')||'{}')}catch(e){}Object.assign(st,s);if(st.auto===undefined)st.auto=true;
  for(const k of['bb','bl','bq'])$(k).value=(k!='bq'&&n(st[k])>0)?fmt2(st[k]):st[k];$('bd').checked=st.dp===false;
  const root=document.querySelector('.bk');
  root.onclick=e=>{const b=e.target.closest('button');if(!b)return;buzz?.();
   if(b.parentNode.classList.contains('seg')){st[b.parentNode.dataset.k]=b.dataset.v;draw()}
   else if(b.dataset.s)step(b.dataset.s,b.dataset.d*(b.dataset.s=='bq'?(n(st.bq)>=100?10:1):.25));
   else if(b.dataset.p!==undefined){const buy=n(st.bb);if(!buy)return toast('Enter the buy price first');setv('bl',fmt(Math.round(buy*(1+b.dataset.p/100)/.05)*.05))}
   else if(b.dataset.q!==undefined)setv('bq',b.dataset.q)};
  for(const k of['bb','bl','bq']){$(k).oninput=()=>{st[k]=$(k).value.replace(/[^0-9.]/g,'');if(k=='bl')st.auto=!st.bl;draw()};$(k).onfocus=e=>e.target.select();if(k!='bq')$(k).onblur=()=>{if(n(st[k])>0){st[k]=fmt2(st[k]);$(k).value=st[k];if(k=='bb')draw()}}}
  $('bp').oninput=()=>{const buy=n(st.bb);if(!buy){$('bp').value=0;return toast('Enter the buy price first')}setv('bl',fmt(Math.round(buy*(1+$('bp').value/100)/.05)*.05))};
  $('bal').onclick=()=>{if(!st.auto&&n(st.bb)>0){st.auto=true;draw()}};$('bd').onchange=()=>{st.dp=!$('bd').checked;draw()};draw()}}});
Object.assign(info,{[NAME]:['calc','Zerodha charges and net P&L']});
const o=openTool;openTool=nm=>{$('run').style.display=nm==NAME?'none':'';$('msg').style.display=nm==NAME?'none':'';o(nm)};
renderHome()})();
