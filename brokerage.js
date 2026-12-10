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
function draw(){const g=k=>$(k).value,seg=g('bs'),buy=n(g('bb')),sell=n(g('bl')),q=n(g('bq'));
 try{localStorage.setItem('bk',JSON.stringify({bs:seg,bx:g('bx'),bb:g('bb'),bl:g('bl'),bq:g('bq'),dp:$('bd').checked}))}catch(e){}
 $('bdp').style.display=seg=='del'?'':'none';
 if(!q||(!buy&&!sell)){$('bout').innerHTML='<p>Enter the buy price, sell price and quantity.</p>';return}
 const c=calc(seg,g('bx'),buy,sell,q,$('bd').checked),row=(a,v,bold)=>`<tr${bold?' style="font-weight:700"':''}><td>${a}</td><td style="text-align:right">${inr(v)}</td></tr>`;
 const col=c.net>=0?'#0a7a4b':'#c0392b';
 $('bout').innerHTML=`<table style="width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums">${row('Turnover',c.turnover)}${row('Brokerage',c.brk)}${row('STT / CTT',c.stt)}${row('Exchange transaction charges',c.txn)}${row('GST',c.gst)}${row('SEBI charges',c.sebi)}${row('Stamp duty',c.stamp)}${c.dpc?row('DP charges (on sell)',c.dpc):''}${row('Total tax and charges',c.tot,1)}${row('Points to breakeven',c.be,1)}<tr style="font-weight:700;font-size:1.15em;color:${col}"><td>Net P&amp;L</td><td style="text-align:right">${c.net<0?'-':''}₹${inr(Math.abs(c.net))}</td></tr></table>
 <p style="font-size:.8em">Zerodha rates. Rates can change. Check zerodha.com/charges.</p>`}
Object.assign(tools,{[NAME]:{accept:'',nofile:true,run:async()=>{throw new Error('Nothing to start. The result updates as you type.')},
 opts:`<label>Type<select id="bs">${Object.entries(SEG).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
 <label>Exchange<select id="bx"><option>NSE</option><option>BSE</option></select></label>
 <label>Buy price<input id="bb" inputmode="decimal" autocomplete="off"></label>
 <label>Sell price<input id="bl" inputmode="decimal" autocomplete="off"></label>
 <label>Quantity<input id="bq" inputmode="numeric" autocomplete="off"></label>
 <label id="bdp"><input type="checkbox" id="bd" checked> Include DP charge ₹15.34 on delivery sell</label><div id="bout"></div>`,
 init(){let s={};try{s=JSON.parse(localStorage.getItem('bk')||'{}')}catch(e){}
  for(const k of['bs','bx','bb','bl','bq'])if(s[k]!==undefined)$(k).value=s[k];if(s.dp===false)$('bd').checked=false;
  for(const k of['bs','bx','bb','bl','bq','bd'])$(k).oninput=draw;draw()}}});
Object.assign(info,{[NAME]:['calc','Zerodha charges and net P&L']});
const o=openTool;openTool=nm=>{$('run').style.display=nm==NAME?'none':'';$('msg').style.display=nm==NAME?'none':'';o(nm)};
renderHome()})();
