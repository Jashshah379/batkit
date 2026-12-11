// Brokerage calculator: Zerodha equity charges (rates from zerodha.com/charges), works offline
(()=>{
const NAME='Brokerage calculator',SEG={del:'Equity delivery',intra:'Equity intraday',fut:'F&O futures',opt:'F&O options'};
const R={ // stt on [buy,sell], txn [NSE,BSE], stamp on buy
 del:{stt:[.001,.001],txn:[.0000307,.0000375],stamp:.00015},
 intra:{stt:[0,.00025],txn:[.0000307,.0000375],stamp:.00003},
 fut:{stt:[0,.0005],txn:[.0000183,0],stamp:.00002},
 opt:{stt:[0,.0015],txn:[.0003553,.000325],stamp:.00003}};
const DP=15.34,n=v=>parseFloat(v)||0,inr=v=>v.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
function calc(seg,ex,buy,sell,q,dp,m){const sd=m&&seg=='del'&&m.days===0,r=R[sd?'intra':seg],b=buy*q,s=sell*q,t=b+s,e=ex=='BSE'?1:0;
 const leg=v=>seg=='opt'?20:seg=='del'?(m?Math.min(v*.003,20):0):Math.min(v*.0003,20);
 const brk=(b?leg(b):0)+(s?leg(s):0),stt=Math.round(b*r.stt[0]+s*r.stt[1]),txn=t*r.txn[e],sebi=t*1e-6,stamp=b*r.stamp,gst=.18*(brk+sebi+txn);
 const dpc=seg=='del'&&dp&&s&&!sd?DP:0,pledge=m&&!sd?(b?17.7:0)+(s?17.7:0):0,intr=m&&b?b*(1-1/m.lev)*.0004*m.days:0,tot=brk+stt+txn+sebi+stamp+gst+dpc+pledge+intr;
 return{turnover:t,brk,stt,txn,gst,sebi,stamp,dpc,pledge,intr,tot,be:q?tot/q:0,net:s-b-tot}}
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
.bk .row2 #bm{-webkit-appearance:none;appearance:none;flex:none;width:26px;height:26px;min-height:0;padding:0;margin:0;border:2px solid var(--mu);border-radius:8px;background:var(--card);position:relative}
.bk .row2 #bm:checked{background:var(--a);border-color:var(--a)}
.bk .row2 #bm:checked::after{content:'';position:absolute;left:8px;top:3px;width:6px;height:12px;border:solid #fff;border-width:0 2.5px 2.5px 0;transform:rotate(45deg)}
.bk .row2 #bdp{font-size:.9em;font-weight:600;gap:10px;cursor:pointer}
`;document.head.append(css);
const COL={intr:'#e11d48',pledge:'#0ea5e9',brk:'#2f6fed',stt:'#e0892b',txn:'#8e5bd6',gst:'#d94f70',sebi:'#3aa6a0',stamp:'#8a97a6',dpc:'#555'};
const LAB={intr:'MTF interest',pledge:'Pledge fees',brk:'Brokerage',stt:'STT',txn:'Exchange',gst:'GST',sebi:'SEBI',stamp:'Stamp duty',dpc:'DP charge'};
const st={bs:'intra',bx:'NSE',bb:'',bl:'',bq:'',dp:true,pc:0,auto:true,mtf:false,lv:'3',bn:'10'};
const M=()=>st.mtf&&st.bs=='del'?{lev:n(st.lv)||3,days:n(st.bn)}:null;
const tick=()=>st.bs=='del'?.05:.05;
const fmt2=v=>(Math.round(v*100)/100).toFixed(2);const fmt=v=>String(Math.round(v*100)/100);
function save(){try{localStorage.setItem('bk2',JSON.stringify(st))}catch(e){}}
function seg(id,items,cur){return`<div class="seg" data-k="${id}">${items.map(([k,v])=>`<button type="button" data-v="${k}" class="${cur==k?'on':''}">${v}</button>`).join('')}</div>`}
function be(buy,q){let x=buy;for(let i=0;i<40;i++)x=buy+calc(st.bs,st.bx,buy,x,q,st.dp,M()).tot/q;return Math.ceil(x/.05-1e-9)*.05}
function draw(){const buy=n(st.bb),q=n(st.bq);
 if(st.auto){if(buy>0){st.bl=fmt2(be(buy,q||100));$('bl').value=st.bl}else{st.bl='';$('bl').value=''}}
 const sell=n(st.bl);save();
 $('bal').textContent=st.auto&&buy>0?'· auto':(buy>0?'· reset':'');$('bal').style.color=st.auto?'var(--a)':'var(--mu)';
 for(const b of document.querySelectorAll('.bk .seg button'))b.classList.toggle('on',st[b.parentNode.dataset.k]==b.dataset.v);
 $('bdp').style.display=st.bs=='del'?'':'none';$('bmt').style.display=M()?'flex':'none';$('bp').style.display=M()?'none':'';
 if(buy>0){const p=sell?(sell/buy-1)*100:0;st.pc=Math.max(-10,Math.min(10,p));$('bp').value=st.pc;$('bpl').textContent=(sell?(p>=0?'+':'')+p.toFixed(2)+'%':'—')}else $('bpl').textContent='—';
 if(!q||(!buy&&!sell)){$('bout').innerHTML='<div class="card2"><p style="margin:0;opacity:.7;font-size:.85em">Enter the buy price and quantity. The answer appears here.</p></div>';return}
 const c=calc(st.bs,st.bx,buy,sell,q,st.dp,M()),keys=['brk','stt','txn','gst','sebi','stamp','dpc','pledge','intr'].filter(k=>c[k]>0),col=c.net>=0?'#16a34a':'#ef4444';
 $('bout').innerHTML=`<div class="card2"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="opacity:.7;font-size:.8em">Net profit / loss</span><span style="font-size:.75em;opacity:.7">Turnover ₹${inr(c.turnover)}</span></div><div class="big" style="color:${col}">${c.net<0?'-':''}₹${inr(Math.abs(c.net))}</div>
 <div class="stats"><div><span>Total charges</span><b>₹${inr(c.tot)}</b></div><div><span>Breakeven</span><b>+₹${inr(c.be)}/sh</b></div><div><span>Charges %</span><b>${(c.tot/c.turnover*100).toFixed(3)}%</b></div></div>
 <div class="bar">${keys.map(k=>`<span style="width:${c[k]/c.tot*100}%;background:${COL[k]}"></span>`).join('')}</div>
 <div class="lgs">${keys.map(k=>`<div class="lg"><span><i class="dot" style="background:${COL[k]}"></i>${LAB[k]}</span><b>${inr(c[k])}</b></div>`).join('')}</div></div><p class="note">${M()?`MTF: ${M().lev}x, ${M().days} days. Interest 0.04%/day on the funded amount.`:st.bs=='del'?"Delivery includes the ₹15.34 DP charge.":"Intraday rates."} Zerodha rates, check zerodha.com/charges.</p>`}
function setv(k,v){if(k=='bl')st.auto=false;if(k!='bq'&&k!='bn'&&k!='lv'&&v!==''&&!isNaN(v))v=fmt2(v);st[k]=v;if(k=='bb'||k=='bl'||k=='bq'||k=='bn'||k=='lv')$(k).value=v;draw()}
function step(k,d){const v=n(st[k]),nv=(k=='bq'||k=='bn')?Math.max(0,Math.round(v+d)):k=='lv'?Math.max(1,Math.round((v+d)*10)/10):Math.max(0,Math.round((v+d)*100)/100);setv(k,nv||k=='bn'?fmt(nv):'')}
function field(k,pre,ph){return`<div class="fld"><button type="button" class="st" data-s="${k}" data-d="-1" aria-label="Less">−</button><div>${pre?'<i>₹</i>':''}<input id="${k}" class="${pre?'':'nq'}" inputmode="decimal" autocomplete="off" placeholder="${ph}" aria-label="${ph}"></div><button type="button" class="st" data-s="${k}" data-d="1" aria-label="More">+</button></div>`}
Object.assign(tools,{[NAME]:{accept:'',nofile:true,run:async()=>{throw new Error('Nothing to start. The result updates as you type.')},
 opts:`<div class="bk">${seg('bs',Object.entries(SEG).map(([k,v])=>[k,v.replace('Equity ','').replace('F&O ','')]).map(([k,v])=>[k,v[0].toUpperCase()+v.slice(1)]),st.bs)}
 <div class="row2">${seg('bx',[['NSE','NSE'],['BSE','BSE']],st.bx)}<label id="bdp"><input type="checkbox" id="bm"> MTF</label></div>
 <div class="row2" id="bmt" style="display:none"><div style="flex:1;min-width:0">${field("lv",0,"Leverage")}</div><div style="flex:1;min-width:0">${field("bn",0,"Days held")}</div></div>
 <div class="two"><div><div class="lab"><span>Buy price</span></div>${field('bb',1,'Buy')}</div><div><div class="lab"><span>Sell <b id="bal" style="cursor:pointer"></b></span><span id="bpl"></span></div>${field('bl',1,'Sell')}</div></div>
 <div class="chips" id="bch">${[-2,-1,.5,1,2,5].map(p=>`<button type="button" data-p="${p}">${p>0?'+':''}${p}%</button>`).join('')}</div>
 <input type="range" id="bp" min="-10" max="10" step="0.1" value="0" aria-label="Target move from buy price in percent">
 <div class="lab"><span>Quantity</span></div>${field('bq',0,'Quantity')}
 <div class="chips" id="bqc">${[1,10,50,100,500,1000].map(v=>`<button type="button" data-q="${v}">${v}</button>`).join('')}<button type="button" data-q="">Clear</button></div>
 <div id="bout"></div></div>`,
 init(){let s={};try{s=JSON.parse(localStorage.getItem('bk2')||'{}')}catch(e){}Object.assign(st,s);if(st.auto===undefined)st.auto=true;if(!st.lv)st.lv=st.lev||'3';
  for(const k of['bb','bl','bq','bn','lv'])$(k).value=(k!='bq'&&k!='bn'&&k!='lv'&&n(st[k])>0)?fmt2(st[k]):st[k];$('bm').checked=!!st.mtf;{const i=document.createElement('i');i.textContent='days';i.style.cssText='left:auto;right:10px;font-size:.8em';$('bn').parentNode.append(i);const j=document.createElement('i');j.textContent='x';j.style.cssText='left:auto;right:10px;font-size:.8em';$('lv').parentNode.append(j)}$('bm').onchange=()=>{st.mtf=$('bm').checked;if(st.auto)st.bl='';draw()};st.dp=true;
  const root=document.querySelector('.bk');
  root.onclick=e=>{const b=e.target.closest('button');if(!b)return;buzz?.();
   if(b.parentNode.classList.contains('seg')){st[b.parentNode.dataset.k]=b.dataset.v;draw()}
   else if(b.dataset.s)step(b.dataset.s,b.dataset.d*(b.dataset.s=='bn'?1:b.dataset.s=='lv'?.1:b.dataset.s=='bq'?(n(st.bq)>=100?10:1):.25));
   else if(b.dataset.p!==undefined){const buy=n(st.bb);if(!buy)return toast('Enter the buy price first');setv('bl',fmt(Math.round(buy*(1+b.dataset.p/100)/.05)*.05))}
   else if(b.dataset.q!==undefined)setv('bq',b.dataset.q)};
  for(const k of['bb','bl','bq','bn','lv']){$(k).oninput=()=>{st[k]=$(k).value.replace(/[^0-9.]/g,'');if(k=='bl')st.auto=!st.bl;draw()};$(k).onfocus=e=>e.target.select();if(k!='bq'&&k!='bn'&&k!='lv')$(k).onblur=()=>{if(n(st[k])>0){st[k]=fmt2(st[k]);$(k).value=st[k];if(k=='bb')draw()}}}
  $('bp').oninput=()=>{const buy=n(st.bb);if(!buy){$('bp').value=0;return toast('Enter the buy price first')}setv('bl',fmt(Math.round(buy*(1+$('bp').value/100)/.05)*.05))};
  $('bal').onclick=()=>{if(!st.auto&&n(st.bb)>0){st.auto=true;draw()}};draw();if(!document.querySelector('.bk>button'))addTradesButton()}}});

// ---- read a list of trades from a screenshot (Zerodha Tradebook or Orders screens) ----
const num=v=>parseFloat(String(v).replace(/,/g,''))||0;
const estLeg=(side,p,q)=>{const v=p*q,brk=Math.min(v*.0003,20),stt=side=='S'?Math.round(v*.00025):0,txn=v*.0000307,sebi=v*1e-6,sd=side=='B'?v*.00003:0;return brk+stt+txn+sebi+sd+.18*(brk+sebi+txn)};
function parsePosition(text){const L=text.split('\n').map(x=>x.trim()).filter(Boolean);
 for(let i=0;i<L.length;i++){const m=L[i].match(/Qty\.?\s*([\d,]+)(.*?)Avg\.?\s*([\d,]+\.\d+)/i);if(!m||/BUY|SELL/i.test(L[i]))continue;
  const blk=L.slice(i,i+4).join(' ');if(!/Invested|LTP/i.test(blk))continue;
  const mm=m[2].match(/M\s*:\s*([\d,]+)/i),pl=(L[i+1]||'').match(/([+-]?)\s*(\d[\d,]*\.\d\d)\s*$/),pc=L[i].match(/([+-])\s*\d+\.\d+\s*%/);
  const neg=pl?(pl[1]=='-'||(!pl[1]&&pc&&pc[1]=='-')):false,inv=blk.match(/Invested\s*([\d,]+\.\d\d)/i);
  const lt=blk.match(/LTP\s*([\d,]+\.\d+)/i);
  return{qty:num(m[1]),mtf:mm?num(mm[1]):0,avg:num(m[3]),ltp:lt?num(lt[1]):0,pnl:pl?(neg?-1:1)*num(pl[2]):null,invested:inv?num(inv[1]):0,sym:((L[i+1]||'').match(/^([A-Z][A-Z0-9&-]{1,})/)||[])[1]||''}}
 return null}
function parseTrades(text){const L=text.split('\n').map(x=>x.trim()).filter(Boolean),out=[];
 for(let i=0;i<L.length;i++){let m=L[i].match(/Qty\.?\s*([\d,]+)\s*Avg\.?\s*([\d,]+\.\d+)/i);
  if(m){const side=/SELL|SEL\b/i.test(L[i])?'S':/BUY|BUV/i.test(L[i])?'B':'',t=(L[i].match(/\d\d:\d\d:\d\d/)||[''])[0],nx=L[i+1]||'',sym=(nx.match(/^([A-Z][A-Z0-9&-]{1,})/)||[])[1]||'',am=nx.match(/(\d[\d,]*\.\d\d)\s*$/);
   if(side)out.push({side,q:num(m[1]),p:num(m[2]),t,sym,raw:am?am[1]:''});continue}
  m=L[i].match(/(BUY|SELL)\s*([\d,]+)\s*\/\s*([\d,]+)/i);
  if(m){const nx=(L[i+1]||'')+' '+(L[i+2]||''),a=nx.match(/Avg\.?\s*([\d,]+\.\d+)/i),sym=((L[i+1]||'').match(/^([A-Z][A-Z0-9&-]{1,})/)||[])[1]||'';
   if(a&&num(m[2])==num(m[3]))out.push({side:/SELL/i.test(m[1])?'S':'B',q:num(m[2]),p:num(a[1]),t:(L[i].match(/\d\d:\d\d:\d\d/)||[''])[0],sym,raw:''})}}
 for(const r of out){const est=estLeg(r.side,r.p,r.q);r.est=est;r.fee=null;
  if(r.raw){const d=r.raw,c=[num(d)];if(/^\d{3,}\.|^\d{2,},/.test(d))c.push(num(d.replace(/^\d,?/,'')));
   const best=c.map(v=>[Math.abs(v-est)/est,v]).sort((a,b)=>a[0]-b[0])[0];if(best[0]<.25)r.fee=best[1]}}
 return out}
async function readTrades(file,log){const bm=await loadBmp(file),c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;const x=c.getContext('2d');x.drawImage(bm,0,0);
 const px=x.getImageData(0,0,c.width,c.height).data;let sum=0,k=0;for(let i=0;i<px.length;i+=388){sum+=px[i];k++}
 const dark=sum/k<128,sc=bm.width<1500?1.3:1;log('Reading…');
 const text=await lockWorker(async w=>{await w.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});return (await w.recognize(crop(bm,0,0,bm.width,bm.height,sc,dark?'grayscale(1) invert(1) contrast(1.5)':'grayscale(1) contrast(1.4)'))).data.text});
 const pos=parsePosition(text);return pos?{pos}:{trades:parseTrades(text)}}
function tradesView(tr){const by={};for(const t of tr){const g=by[t.sym||'Stock']||(by[t.sym||'Stock']={bq:0,bv:0,sq:0,sv:0});if(t.side=='B'){g.bq+=t.q;g.bv+=t.q*t.p}else{g.sq+=t.q;g.sv+=t.q*t.p}}
 let gross=0,open=[];for(const [k,g] of Object.entries(by)){const m=Math.min(g.bq,g.sq);if(m>0)gross+=m*(g.sv/g.sq-g.bv/g.bq);if(g.bq!=g.sq)open.push(`${k}: ${Math.abs(g.bq-g.sq)} shares ${g.bq>g.sq?'bought and not sold':'sold without a buy'}`)}
 const fees=tr.reduce((a,t)=>a+(t.fee??t.est),0),guess=tr.some(t=>t.fee==null),bought=tr.filter(t=>t.side=='B').reduce((a,t)=>a+t.q*t.p,0),sold=tr.filter(t=>t.side=='S').reduce((a,t)=>a+t.q*t.p,0),net=gross-fees,col=net>=0?'#16a34a':'#ef4444';
 return `<div class="card2"><div style="opacity:.7;font-size:.8em">Net profit / loss for ${tr.length} trades</div><div class="big" style="color:${col}">${net<0?'-':''}₹${inr(Math.abs(net))}</div>
 <div class="stats"><div><span>Gross profit</span><b>₹${inr(gross)}</b></div><div><span>Charges${guess?' (some estimated)':''}</span><b>₹${inr(fees)}</b></div><div><span>Charges %</span><b>${((bought+sold)?fees/(bought+sold)*100:0).toFixed(3)}%</b></div></div>
 <div class="lgs" style="grid-template-columns:1fr 1fr;margin-top:10px"><div class="lg"><span>Bought</span><b>₹${inr(bought)}</b></div><div class="lg"><span>Sold</span><b>₹${inr(sold)}</b></div></div>
 ${open.length?`<p class="note" style="color:#f59e0b;opacity:1">Still open: ${open.join('; ')}. Profit counts only the matched shares.</p>`:''}</div>
 <div class="card2" style="padding:6px 12px;max-height:34vh;overflow:auto">${tr.map(t=>`<div class="lg" style="padding:5px 0;font-size:.85em"><span><b style="color:${t.side=='B'?'#3b82f6':'#ef4444'}">${t.side=='B'?'BUY':'SELL'}</b> ${t.q} @ ${inr(t.p)} <span style="opacity:.6">${t.t}</span></span><b>${t.fee==null?'~':''}${inr(t.fee??t.est)}</b></div>`).join('')}</div>
 <p class="note">Charges are the amounts shown beside each trade. A ~ means BatKit worked it out with intraday rates. Check the contract note for exact figures.</p>`}
function tradesUI(){const ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:50;background:var(--bg);color:var(--tx);overflow:auto;padding:max(16px,env(safe-area-inset-top)) 14px 24px';
 ov.innerHTML='<div class="bk"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:1.1em">Trades from screenshot</b><button type="button" id="tx" style="width:auto;min-height:0;padding:8px 14px;border-radius:10px">Close</button></div><div id="tb"></div></div>';document.body.append(ov);
 ov.querySelector('#tx').onclick=()=>ov.remove();return ov.querySelector('#tb')}
function applyPosition(p,box){const q=p.mtf||p.qty;
 if(!q||!p.avg){box.innerHTML='<p>Found a position but not its quantity or average price.</p>';return}
 st.bs=p.mtf?'del':'intra';st.mtf=!!p.mtf;st.bx='NSE';st.bb=fmt2(p.avg);st.bq=String(q);st.bn='0';if(p.mtf&&(st.lv=='3'||!st.lv))st.lv='4.4';
 if(p.ltp>0){st.bl=fmt2(p.ltp);st.auto=false}else if(p.pnl!==null){st.bl=fmt2(p.avg+p.pnl/q);st.auto=false}else st.auto=true;
 for(const k of['bb','bl','bq','bn','lv'])$(k).value=st[k];$('bm').checked=st.mtf;draw();box.closest('div[style*="fixed"]').remove();
 try{toast(`Loaded ${p.sym||'position'}: ${q} shares at ${fmt2(p.avg)}${p.mtf?' (MTF)':' (intraday)'}, sell at ${st.bl}`)}catch(e){}}
function addTradesButton(){const root=document.querySelector('.bk');root.style.position='relative';
 const b=document.createElement('button');b.type='button';b.textContent='📷 Trades';b.style.cssText='position:absolute;right:0;top:-46px;width:auto;min-height:0;padding:8px 12px;border-radius:999px;border:1.5px solid var(--mu);background:var(--card);color:var(--tx);font:inherit;font-size:.85em;font-weight:600';
 const f=document.createElement('input');f.type='file';f.accept='image/*';f.multiple=true;f.hidden=true;root.append(b,f);b.onclick=()=>f.click();
 f.onchange=async()=>{const fl=[...f.files];f.value='';if(!fl.length)return;const box=tradesUI();let all=[];
  try{for(let i=0;i<fl.length;i++){box.innerHTML=`<p>Reading screenshot ${i+1} of ${fl.length}…</p>`;const r=await readTrades(fl[i],m=>m);if(r.pos){applyPosition(r.pos,box);return}all=all.concat(r.trades)}
   const seen=new Set();all=all.filter(t=>{const k=[t.side,t.q,t.p,t.t].join('|');if(seen.has(k))return false;seen.add(k);return true});
   box.innerHTML=all.length?tradesView(all):'<p>No trades found. Use a screenshot of the Tradebook or the Executed orders list.</p>'}
  catch(e){box.innerHTML='<p>Could not read the screenshot. '+(e.message||'')+'</p>'}}}
Object.assign(info,{[NAME]:['calc','Zerodha charges and net P&L']});
const o=openTool;openTool=nm=>{$('run').style.display=nm==NAME?'none':'';$('msg').style.display=nm==NAME?'none':'';o(nm)};
renderHome()})();
