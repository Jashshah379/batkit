// Calculator tab. History stays on this device.
(()=>{
const $=id=>document.getElementById(id);
const read=()=>{try{const h=JSON.parse(localStorage.getItem('calcHist'));return Array.isArray(h)?h:[]}catch(e){return []}};
let hist=read(),expr='',done=false; // expr: plain numbers with + - × ÷ and %
const OPS='+-×÷',KEYS=[['AC','ac','fn'],['+/−','neg','fn'],['%','%','fn'],['←','back','fn'],[icon('copy'),'copy','fn'],
 ['7'],['8'],['9'],['÷','÷','op'],[icon('trash'),'clear','fn'],['4'],['5'],['6'],['×','×','op'],[icon('history'),'full','fn'],
 ['1'],['2'],['3'],['−','-','op'],['=','=','op eq'],['0','0','zero'],['.'],['+','+','op']];
const LABEL={ac:'All clear',neg:'Change sign',back:'Delete',copy:'Copy result',clear:'Clear history',full:'Show more history'};
$('calc').innerHTML='<div id="chist"></div><div id="cexpr"></div><div id="cout">0</div><div id="ckeys">'+
 KEYS.map(([t,k=t,c=''])=>`<button type="button" class="${c}" data-k="${k}"${LABEL[k]?` aria-label="${LABEL[k]}" title="${LABEL[k]}"`:''}>${t}</button>`).join('')+'</div>';

// Indian digit grouping, without touching what is still being typed after the point
const group=n=>{const [a,b]=n.split('.');return (a.startsWith('-')?'-':'')+Number(a.replace('-','')||0).toLocaleString('en-IN')+(b===undefined?'':'.'+b)};
const show=e=>e.replace(/\d+(\.\d*)?/g,group).replace(/-/g,'−');
const plain=v=>{const s=String(+v.toPrecision(12));return s.includes('e')?v.toFixed(10).replace(/\.?0+$/,''):s};

// numbers and signs; a minus at the start or straight after a sign belongs to the number
function tokens(e){const out=[];let minus='';
 for(const x of e.match(/\d+\.?\d*%?|\.\d+%?|[+\-×÷]/g)||[]){
  if(x=='-'&&!minus&&(!out.length||OPS.includes(out[out.length-1])))minus='-';
  else{out.push(minus+x);minus=''}}
 return out}
// × and ÷ before + and −. As on a phone, 200+10% means 200 plus 10% of 200
function value(e){
 const t=tokens(e.replace(/[+\-×÷]$/,''));if(!t.length)return null;
 const num=s=>parseFloat(s),pc=s=>s.endsWith('%');
 let total=0,sign=1,term=pc(t[0])?num(t[0])/100:num(t[0]),lone=pc(t[0]),first=true;
 const close=()=>{total=first?sign*term:total+sign*(lone?total*term:term);first=false};
 for(let i=1;i<t.length;i+=2){const op=t[i],s=t[i+1],v=pc(s)?num(s)/100:num(s);
  if(op=='×'){term*=v;lone=false}else if(op=='÷'){term/=v;lone=false}
  else{close();sign=op=='+'?1:-1;term=v;lone=pc(s)}}
 close();return total}

const today=()=>new Date().toLocaleDateString('en-CA');
const dayName=d=>new Date(d+'T00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short'});
function drawHist(){const box=$('chist');box.textContent='';let day='';
 for(const h of hist){if(h.d!=day){day=h.d;const x=document.createElement('div');x.className='cday';x.textContent=dayName(day);box.append(x)}
  const row=document.createElement('div'),a=document.createElement('span'),b=document.createElement('b');
  a.textContent=show(h.e)+'=';b.textContent=show(h.r);row.append(a,b);row.onclick=()=>use(h.r);box.append(row)}
 box.scrollTop=box.scrollHeight}
function save(){try{localStorage.setItem('calcHist',JSON.stringify(hist))}catch(e){}}
function draw(note){const v=value(expr);
 $('cout').textContent=note||(expr?show(expr):'0');
 $('cexpr').textContent=!note&&!done&&/[+\-×÷%]/.test(expr.slice(1))&&Number.isFinite(v)?'= '+show(plain(v)):'';
 $('cout').style.fontSize=`clamp(22px,${Math.min(15,150/Math.max(1,$('cout').textContent.length))}vw,56px)`}
// put an old result into the sum
function use(r){if(done||!expr)expr=r;else if(OPS.includes(expr.slice(-1)))expr+=r;else expr=r;done=false;draw()}
const last=()=>{const m=expr.match(/-?[\d.]*%?$/)[0];return m[0]=='-'&&/[\d.%]/.test(expr.charAt(expr.length-m.length-1))?m.slice(1):m};

function press(k){
 if(/^[\d.]$/.test(k)){if(done){expr='';done=false}const n=last();
  if(n.endsWith('%')||k=='.'&&n.includes('.')||expr.length>60)return;
  if(k=='.'&&!/\d$/.test(n))expr+='0';else if(n=='0'||n=='-0')expr=expr.slice(0,-1);expr+=k}
 else if(OPS.includes(k)){done=false;if(!expr)expr='0';expr=expr.replace(/[+\-×÷.]$/,'')+k}
 else if(k=='%'){if(/\d$/.test(expr)){expr+='%';done=false}}
 else if(k=='neg'){const n=last();if(n){expr=expr.slice(0,-n.length)+(n[0]=='-'?n.slice(1):'-'+n);done=false}}
 else if(k=='back'){expr=done?'':expr.slice(0,-1).replace(/(^|[+\-×÷])-$/,'$1');done=false}
 else if(k=='ac'){expr='';done=false}
 else if(k=='='){if(done||!expr)return;const e=expr.replace(/[+\-×÷.]$/,''),v=value(e);if(v===null)return;
  if(!Number.isFinite(v)){expr='';return draw('Cannot divide by 0')}
  const r=plain(v);if(e!=r){hist=hist.concat({d:today(),e,r}).slice(-200);save();drawHist()}expr=r;done=true;if(!matchMedia('(prefers-reduced-motion:reduce)').matches){$('chist').lastElementChild?.animate?.([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:260,easing:'ease-out'});$('cout').animate?.([{transform:'scale(.9)',opacity:.4},{transform:'none',opacity:1}],{duration:200,easing:'ease-out'})}}
 else if(k=='copy'){const v=value(expr);if(Number.isFinite(v)&&navigator.clipboard)navigator.clipboard.writeText(plain(v)).then(()=>{$('cexpr').textContent='Copied'},()=>{});return}
 else if(k=='clear'){if(hist.length&&confirm('Clear calculator history?')){hist=[];save();drawHist()}return}
 else if(k=='full'){$('calc').classList.toggle('full');drawHist();return}
 draw()}
// tapping the big number offers to copy it; tapping anywhere else puts the offer away
const bubble=document.createElement('button');bubble.type='button';bubble.id='ccopy';bubble.hidden=true;$('calc').append(bubble);
$('cout').onclick=()=>{if(!Number.isFinite(value(expr)))return;bubble.textContent='Copy';bubble.hidden=false;
 $('cexpr').textContent='';const above=$('cexpr').offsetHeight?$('cexpr'):$('cout');
 bubble.style.top=Math.max(0,above.offsetTop-bubble.offsetHeight-2)+'px'};
bubble.onclick=()=>{navigator.clipboard?.writeText(plain(value(expr))).then(()=>{bubble.textContent='Copied ✓'},()=>{});setTimeout(()=>bubble.hidden=true,700)};
addEventListener('pointerdown',e=>{if(e.target!==bubble&&e.target!==$('cout'))bubble.hidden=true});
addEventListener('keydown',()=>bubble.hidden=true);
$('ckeys').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(k)press(k)};
// laptop keyboard
addEventListener('keydown',e=>{if($('calc').hidden||e.metaKey||e.ctrlKey||e.altKey)return;
 const k={'*':'×',x:'×','/':'÷',Enter:'=','=':'=',Backspace:'back',Escape:'ac',Delete:'ac'}[e.key]||(/^[\d.+\-%]$/.test(e.key)?e.key:null);
 if(k){e.preventDefault();press(k)}});
// phone held upright: the keypad runs right down to the tab bar, whatever the phone's size
const upright=matchMedia('(max-width:899px) and (orientation:portrait)');
function fit(){const el=$('calc'),s=el.style;s.height=s.marginBottom='';if(el.hidden||!upright.matches)return;
 const bar=document.getElementById('tabs').getBoundingClientRect().top,h=Math.floor(bar-el.getBoundingClientRect().top-scrollY-8);
 if(h<430)return;s.height=h+'px';
 s.marginBottom=Math.min(0,innerHeight-bar+8-parseFloat(getComputedStyle(document.body).paddingBottom))+'px'}
addEventListener('resize',fit);
// the calculator stays put under a finger: only the history moves. iPhones bounce the whole page unless the drag is stopped
let lastY=0;
addEventListener('touchstart',e=>{lastY=e.touches[0].clientY},{passive:true});
addEventListener('touchmove',e=>{if($('calc').hidden||document.querySelector('dialog[open]')||document.documentElement.scrollHeight-innerHeight>12)return;
 const y=e.touches[0].clientY,down=y>lastY,h=$('chist');lastY=y;
 // inside the history, let it scroll until it reaches an end
 if(h.contains(e.target)&&(down?h.scrollTop>0:h.scrollTop+h.clientHeight<h.scrollHeight-1))return;
 if(e.cancelable)e.preventDefault()},{passive:false});
window.calcShow=()=>{fit();drawHist()};
drawHist();draw();
})();
