/* Diamond screenshots to Excel. Reading runs on the device with files the app has saved, so it works offline. */
const SN={};
const POOL={ws:[],free:[],wait:[],ready:null};
const poolSize=()=>/iPhone|iPad|Android/.test(navigator.userAgent)?2:Math.min(3,Math.max(1,(navigator.hardwareConcurrency||4)>>1));
async function ocrEngine(){
 if(POOL.ready)return POOL.ready;
 POOL.ready=(async()=>{
  await new Promise((ok,no)=>{if(window.Tesseract)return ok();const s=document.createElement('script');s.src='tesseract.min.js';s.onload=ok;s.onerror=()=>no(Error('Could not load the reading engine. Open the app once while online.'));document.head.append(s)});
  const abs=n=>new URL(n,location.href).href;
  let simd=false;try{simd=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}catch(e){}
  const make=()=>Tesseract.createWorker('eng',1,{workerPath:abs('tess-worker.min.js'),corePath:abs(simd?'tess-core-simd.wasm.js':'tess-core.wasm.js'),langPath:abs('./'),cacheMethod:'none',gzip:true});
  POOL.ws=await Promise.all(Array.from({length:poolSize()},make));POOL.free=[...POOL.ws];return POOL})().catch(e=>{POOL.ready=null;throw e});
 return POOL.ready}
const lockWorker=async fn=>{await ocrEngine();const w=POOL.free.length?POOL.free.pop():await new Promise(ok=>POOL.wait.push(ok));
 try{return await fn(w)}finally{POOL.wait.length?POOL.wait.shift()(w):POOL.free.push(w)}};
const crop=(src,x,y,w,h,k,flt)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));const g=c.getContext('2d');g.imageSmoothingQuality='high';g.filter=flt||'grayscale(1) contrast(1.2)';g.drawImage(src,x,y,w,h,0,0,c.width,c.height);return c};
var readArea=(src,x,y,wd,ht,k,psm)=>lockWorker(async w=>{await w.setParameters({tessedit_pageseg_mode:String(psm),preserve_interword_spaces:'1'});return (await w.recognize(crop(src,x,y,wd,ht,k))).data})

const SHAPES=['Round','Princess','Emerald','Oval','Pear','Marquise','Cushion','Radiant','Heart','Asscher','Cushion Modified','Baguette','Triangle'];
const CLAR=['FL','IF','VVS1','VVS2','VS1','VS2','SI1','SI2','SI3','I1','I2','I3'];
const GRADE=['EX','VG','G','F','P'];
// an OCR slip like VWSI or VVSI becomes the nearest real clarity
function lev(a,b){const d=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);for(let j=1;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]==b[j-1]?0:1));return d[a.length][b.length]}
function fixClarity(t){t=(t||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(!t)return '';if(CLAR.includes(t))return t;
 t=t.replace(/^W+S/,'VVS').replace(/^VW/,'VV').replace(/^V\$/,'VS').replace(/S[IL!|]$/,'S1').replace(/SI$/,'S1');t=t.replace(/(VVS|VS|SI)I$/,'$11').replace(/(VVS|VS|SI)[LI|!]$/,'$11');
 if(CLAR.includes(t))return t;let best='',bd=9;for(const c of CLAR){const d=lev(t,c);if(d<bd){bd=d;best=c}}return bd<=2?best:t}
function fixShape(t){t=(t||'').trim();let best='',bd=9;for(const s of SHAPES){const d=lev(t.toLowerCase(),s.toLowerCase());if(d<bd){bd=d;best=s}}return bd<=2?best:t}
function fixGrade(t){t=(t||'').toUpperCase().replace(/[^A-Z-]/g,'');if(t=='-'||!t)return '-';if(t=='E'||t=='EK')return 'EX';if(t=='V'||t=='VC'||t=='VO')return 'VG';return GRADE.includes(t)?t:t}
// numbers whose dot was lost: 030 -> 0.30, 4.43x323221 left alone unless it can be rebuilt
function fixCarat(t){t=String(t==null?'':t).replace(/[,;]/g,'.').replace(/[^0-9.]/g,'');if(/^\d{2,3}$/.test(t))return +(t[0]+'.'+t.slice(1));const n=parseFloat(t);return isNaN(n)?'':n}
const MEAS=/^\d{1,2}\.\d\d(-\d{1,2}\.\d\d)?x\d{1,2}\.\d\dx\d{1,2}\.\d\d$|^\d{1,2}\.\d\d(-\d{1,2}\.\d\d)?x\d{1,2}\.\d\d$/;
function fixMeas(t){t=(t||'').replace(/[Xx×*]/g,'x').replace(/[,;]/g,'.').replace(/\s+/g,'').replace(/[^0-9.x-]/g,'').replace(/^[x.-]+|[x.-]+$/g,'');
 if(/^\d{9}$/.test(t))t=`${t.slice(0,3)}x${t.slice(3,6)}x${t.slice(6)}`;
 const m=t.match(/^(\d\.\d\d)x(\d)(\d\d)(\d)(\d\d)$/);if(m)t=`${m[1]}x${m[2]}${m[3]}x${m[4]}${m[5]}`;
 const seg=x=>/^\d{3}$/.test(x)?x[0]+'.'+x.slice(1):x;
 const side=x=>{if(/^\d{6}$/.test(x))return seg(x.slice(0,3))+'-'+seg(x.slice(3));return x.split('-').map(seg).join('-')};
 return t.split('x').map((x,i)=>i==0?side(x):seg(x)).join('x')}
const num=s=>{const n=parseFloat(String(s||'').replace(/[^0-9.-]/g,''));return isNaN(n)?'':n};
const clean=t=>(t||'').replace(/[|_]+/g,' ').replace(/\s+/g,' ').trim();

function parseRow(t){const r={};t=clean(t);
 const id=t.match(/(18\d{7})(?!\d)/)||t.match(/(?:^|\D)(\d{9})(?!\d)/);if(id)r.id=id[1];
 const tot=[...t.matchAll(/\$\s*([\d,]+(?:\.\d+)?)(?!\s*%)/g)].pop();if(tot)r.total=num(tot[1]);
 const dis=t.match(/(-?\s*\d{1,3}\.?\d{0,2})\s*%/);if(dis){let d=dis[1].replace(/\s/g,'');if(/^-?\d{3,4}$/.test(d)&&!d.includes('.'))d=d.slice(0,-2)+'.'+d.slice(-2);r.disc=num(d)}
 const sh=SHAPES.map(s=>[s,t.toLowerCase().indexOf(s.toLowerCase())]).filter(x=>x[1]>=0).sort((a,b)=>a[1]-b[1])[0];
 let rest=sh?t.slice(t.toLowerCase().indexOf(sh[0].toLowerCase())+sh[0].length).trim():t;
 if(sh)r.shape=sh[0];
 const tk=rest.split(' ');const cs=tk.findIndex(x=>/^\d[\d.,]*$/.test(x));
 if(cs>=0){r.carat=fixCarat(tk[cs]);r.colour=(tk[cs+1]||'').replace(/[^A-Za-z]/g,'').toUpperCase().slice(0,1);r.clarity=fixClarity(tk[cs+2]);r.meas=fixMeas(tk[cs+3]);
  const g=tk.slice(cs+4);r.cut=fixGrade(g[0]);r.pol=fixGrade(g[1]);r.sym=fixGrade(g[2]);
  const fl=g.find((x,i)=>i>=3&&/^(N|F|M|S|VS|NON|FNT|MED|STG|VST)$/i.test(x));r.fluo=fl?fl.toUpperCase():'';r.lab=(g.find(x=>/^(GIA|IGI|HRD|AGS|GCAL|SGL|CGL)$/i.test(x))||'').toUpperCase()}
 const ph=t.match(/(\+?\d[\d ]{7,})\s*$/);if(ph&&ph[1].replace(/\D/g,'')!=r.id)r.phone=ph[1].trim();
 const head=t.indexOf(r.id||'\u0000');if(head>0){const s=t.slice(0,head).split(' ').filter(x=>(/[A-Za-z]{2}/.test(x)||/^\d{5,}$/.test(x))&&!/^(Gu|Cu|Ne)\w{1,8}$/i.test(x)).join(' ').replace(/[^A-Za-z0-9 .&-]/g,'').trim();if(s)r.seller=s}
 return r}
function parseHead(t){const r={};t=clean(t).replace(/^\W+/,'');
 const m=t.match(/([A-Za-z]+(?: [A-Za-z]+)?),?\s*(\d[\d.,]*)\s*ct,?\s*([A-Z]),?\s*([A-Z0-9]{2,5})[\s,.\]]*(.*)$/i);
 if(m){const lab=t.match(/\b(GIA|IGI|HRD|AGS|GCAL)\b/i),words=m[1].trim().split(' ');
  r.lab=lab?lab[1].toUpperCase():(/^G.A$/i.test(words[0])?'GIA':'');
  const one=fixShape(words[words.length-1]);r.shape=SHAPES.includes(one)?one:fixShape(words.length>1?words.slice(-2).join(' '):one);
  r.carat=fixCarat(m[2]);r.colour=m[3].toUpperCase();r.clarity=fixClarity(m[4]);
  const g=m[5].replace(/-\./g,'- ').split(/[ ,.]+/).filter(Boolean).map(fixGrade).filter(x=>x=='-'||GRADE.includes(x));if(g.length==2&&g[0]!='-'){r.cut='-';r.pol=g[0];r.sym=g[1]}else if(g.length>=2){r.cut=g[0];r.pol=g[1];r.sym=g[2]||''}
  const sp=t.match(/RapSpec\s*([A-Z]\d)/i);if(sp)r.spec=sp[1].toUpperCase()}
 return r}
function parseDetail(t){const r={},g=(re)=>{const m=t.match(re);return m?clean(m[1]):''};
 r.report=g(/(?:GIA|CIA|IGI)\s+(\d{7,10})/i);
 let dp=num(g(/De?pt\w{0,2}[^\n]{0,60}?\b(\d{2,3}(?:\.\d)?)\s*%/i));r.depth=dp>=100?dp/10:dp;
 let tb=num(g(/Table[^\n]{0,60}?\b(\d{2,3}(?:\.\d)?)\s*%/i));r.table=tb>=100?tb/10:tb;
 r.pavilion=g(/Pavili\w*\s+([\d.]+\s*%,?\s*[\d.]*\s*[°"*]?)/i).replace(/(\d\d)(\d)(?=\s*%)/,'$1.$2').replace(/(\d\d)(\d)(?=\s*[°"*])/,'$1.$2');
 r.girdle=g(/[GC]\w{0,2}dle\s+(.{3,40}?)(?:\s{3,}|Brand|Culet|\n|$)/i).replace(/\b(\d)(\d)%/,'$1.$2%').replace(/TK- TK/,'TK-TK').replace(/\.\s*(Faceted|Polished)/i,', $1').replace(/,\s*,/,',');
 r.measD=fixMeas(g(/(?:Measure\w*|ements?)\s+([\dxX.,\s-]{7,24})/i));
 r.reportDate=g(/Report Dat\w*\s+(\d\d-\d\d-\d{4})/i);r.updated=g(/Update:?\s*(\d\d[-.:]\d\d[-.:]\d{4})/i).replace(/[.:]/g,'-');
 r.stock=(g(/S\w{2,4}k[^A-Za-z0-9\n]{0,30}([A-Z0-9][A-Z0-9-]{3,20})/i).match(/^(?=.*\d)[A-Z0-9-]{4,}$/i)||[''])[0];
 r.lot=g(/Lot[^\d\n]{0,30}(\d{8,10})/i);
 r.eye=g(/Eye\s*Clea\w*:?\s*(Yes|No|-)/i);r.location=g(/Location\s+([A-Za-z]{3,}[A-Za-z ,.]{0,30})/i).replace(/[.]/g,',').replace('Mumbal','Mumbai').replace(/\s*,\s*/g,', ').replace(/,\s*$/,'');
 r.status=/Guar\w*\s+Av\w+/i.test(t)?'Guaranteed Availability':'';r.ratio=(x=>x>=100?x/100:x>=10?x/10:x)(num(g(/Ratio\s+([\d.]+)/i)));
 r.incl=g(/Inclusions\s+(No[^\n]{3,40}?)(?:\s{3,}|\n|$)/i);
 return r}
// the picture shows both the size and the depth/ratio, so a misread digit can be caught and often repaired
const MEASDIG={'5':'36','3':'58','8':'60','6':'85','0':'8','1':'74','7':'1','9':'8','4':'1'};
function measFits(m,depth,ratio){const p=m.match(/^(\d{1,2}\.\d\d)(?:-(\d{1,2}\.\d\d))?x(\d{1,2}\.\d\d)(?:x(\d{1,2}\.\d\d))?$/);if(!p)return null;
 const L=+p[1],W=p[2]?+p[2]:(p[4]?+p[3]:L),H=p[4]?+p[4]:+p[3],mean=p[2]?(L+W)/2:W;
 let ok=true;if(depth)ok=ok&&Math.abs(H/mean*100-depth)<=.25;if(ratio&&p[4])ok=ok&&Math.abs(L/W-ratio)<=.006;return ok}
function repairMeas(m,depth,ratio){if(!m||(!depth&&!ratio)||measFits(m,depth,ratio)!==false)return m;
 const hits=new Set();for(let i=0;i<m.length;i++){for(const alt of (MEASDIG[m[i]]||'')){const c=m.slice(0,i)+alt+m.slice(i+1);if(measFits(c,depth,ratio))hits.add(c)}}
 return hits.size==1?[...hits][0]:m}
async function readTable(bmp,lines,log){const W=bmp.width,H=bmp.height;
 const hi=lines.findIndex(l=>/seller|diamond\s*id|measurements/i.test(l.t)&&/status|shape|clarity|location|diamond/i.test(l.t));
 if(hi<0)return {error:'No diamond table found'};
 const hd=lines[hi],cand=lines.slice(hi+1,hi+4);let row=cand[0];if(!row)return {error:'No diamond row found'};
 const head=lines.slice(hi+2,hi+5).find(l=>/\bct\b/i.test(l.t)&&(l.t.match(/,/g)||[]).length>=2);
 const pad=4;
 if(head&&head.y0-hd.y1>12)cand.push({y0:hd.y1,y1:head.y0});
 const top=head?head.y1:row.y1;
 log('Reading the price row, heading and report details',.3);
 // the row, the heading and the two panels do not depend on each other, so they are read side by side
 const readRow=async()=>{for(const c of cand){const rd=await readArea(bmp,0,Math.max(0,c.y0-pad),W,(c.y1-c.y0)+pad*2,4,7),pr=parseRow(rd.text);if(pr.id||pr.total)return pr}return {}};
 const [r,hh,mid,rt]=await Promise.all([readRow(),head?readArea(bmp,0,Math.max(0,head.y0-pad),W,(head.y1-head.y0)+pad*2,4,7):null,readArea(bmp,W*.2,top,W*.55,H-top,4,6),readArea(bmp,W*.72,top,W*.28,H-top,4,6)]);
 log('Checking the numbers against each other',.9);
 const h=hh?parseHead(hh.text):{},d=parseDetail(mid.text+'\n'+rt.text);
 // the same value is printed in several places, so fill gaps and settle disagreements in favour of the cleaner source
 const out={...d,...r};
 const rc=out.clarity;for(const key of ['shape','carat','colour','clarity','cut','pol','sym','lab'])if(h[key])out[key]=h[key];
 let clash=false;if(rc&&h.clarity&&rc!==h.clarity){clash=true;if(/^VVS[12]$/.test(rc)&&/^VS[12]$/.test(h.clarity)){out.clarity=rc;clash=false}}
 if(h.spec)out.spec=h.spec;
 {const cs=[r.meas,d.measD].filter(x=>MEAS.test(x||''));out.meas=cs.find(x=>measFits(x,out.depth,out.ratio))||cs[0]||r.meas||d.measD||''}
 out.id=/^18\d{7}$/.test(d.lot||'')?d.lot:(r.id||d.lot||'');
 out.meas=repairMeas(out.meas,out.depth,out.ratio);
 if(out.carat>20)out.carat='';
 if(out.total&&out.carat)out.ppc=Math.round(out.total/out.carat*100)/100;
 out.reportDate=dmy(out.reportDate);out.updated=dmy(out.updated);out.src='Table row';
 const need=[],warn=[];
 if(!out.id)need.push('id');if(!out.carat)need.push('carat');if(!/^[D-Z]$/.test(out.colour||''))need.push('colour');if(!CLAR.includes(out.clarity))need.push('clarity');if(!out.total)need.push('total');if(!MEAS.test(out.meas||''))need.push('meas');if(!out.depth)need.push('depth');if(!out.report)need.push('report');
 if(MEAS.test(out.meas||'')&&out.depth&&measFits(out.meas,out.depth,out.ratio)===false)warn.push('Measurements do not match depth');
 if(r.id&&d.lot&&r.id!==d.lot)warn.push('ID differs from lot');if(clash)warn.push('Clarity differs between readings');
 if(out.disc!==undefined&&out.disc!==''&&out.disc>-10)warn.push('Discount');
 out.need=need;out.warn=warn;return out}
const dmy=s=>{const m=(s||'').match(/^(\d\d)-(\d\d)-(\d{4})$/);return m?`${m[2]}-${m[1]}-${m[3]}`:s||''};

/* ---- other kinds of screenshot: list cards, product pages, supplier pages and certificates ---- */
const GR={EXCELLENT:'EX',EX:'EX','VERY GOOD':'VG',VG:'VG',GOOD:'G',G:'G',FAIR:'F',F:'F',POOR:'P',P:'P',IDEAL:'ID'};
const FL={NONE:'N',N:'N',FAINT:'F',MEDIUM:'M',STRONG:'S','VERY STRONG':'VS','VERY SLIGHT':'VS'};
const grade=t=>{t=(t||'').trim().toUpperCase();return t=='-'||!t?'-':GR[t]||fixGrade(t)};
const fluor=t=>{t=(t||'').trim().toUpperCase();return t=='-'||!t?'':FL[t]||t};
const titleCase=t=>t.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase());
const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
const long=(t)=>{const m=(t||'').match(new RegExp('('+MONTHS.join('|')+')\\s+(\\d{1,2}),?\\s*(\\d{4})','i'));return m?`${String(+m[2]).padStart(2,'0')}-${String(MONTHS.indexOf(m[1].toLowerCase())+1).padStart(2,'0')}-${m[3]}`:''};
const meas3=t=>{const m=(t||'').match(/(\d{1,2}\.\d\d)\s*[xX×]\s*(\d{1,2}\.\d\d)\s*[xX×]\s*(\d{1,2}\.\d\d)/);return m?`${m[1]}x${m[2]}x${m[3]}`:''};
const money=t=>{const n=parseFloat(String(t||'').replace(/,/g,''));return isNaN(n)?'':n};
const TITLE=/\b([A-Za-z]{4,10})\s+(\d{1,2}[.,]\d\d)[^\sA-Za-z]{0,2}\s*ct\.?\s+([A-Z|!l])\s+([A-Z0-9]{1,5})/;
function applyTitle(r,m){r.shape=fixShape(m[1]);r.carat=fixCarat(m[2]);r.colour=/[|!l]/.test(m[3])?'I':m[3];const raw=m[4].toUpperCase(),c=fixClarity(raw);r.clarity=CLAR.includes(c)&&lev(raw,c)<=1?c:''}
// each list card: "Marquise 3.01ct E VVS2 / Cut: - Pol: EX Sym: EX Fluor: None / Stock # VDB-465-23 / D: 63.1% T: 57% M: 14.10 x 7.58 x 4.78 / P/ct: $102 Total: $307.02"
function parseCards(lines){const idx=[];lines.forEach((l,i)=>{if(TITLE.test(clean(l.t))&&/Stock|Cut|Pol/i.test(lines.slice(i,i+3).map(x=>x.t).join(' ')))idx.push(i)});
 return idx.map((st,j)=>{const t=lines.slice(st,idx[j+1]||lines.length).map(l=>l.t).join('\n'),r={src:'List card'};
  const m=clean(lines[st].t).match(TITLE);applyTitle(r,m);
  const g=t.match(/Cut\W{0,3}\s*(\S+?)\s*Pol\W{0,3}\s*([A-Za-z-]+?)\s*Sym\W{0,3}\s*([A-Za-z-]+?)(?:\s+Fluor\W{0,3}\s*([A-Za-z ]+)|\s|$)/i);if(g){r.cut=grade(g[1]);r.pol=grade(g[2]);r.sym=grade(g[3]);r.fluo=fluor((g[4]||'').trim())}
  const sk=t.match(/Stock\s*#?[ \t]*([A-Z0-9][A-Z0-9 -]{2,26})/i);if(sk)r.stock=clean(sk[1]).replace(/\s*-\s*/g,'-');
  const dt=t.match(/D\W{0,2}\s*(\d\d(?:\.\d)?)\s*%\s+T\W{0,2}\s*(\d\d(?:\.\d)?)\s*%/i);if(dt){r.depth=+dt[1];r.table=+dt[2]}
  r.meas=meas3(t);
  const $=[...t.matchAll(/\$\s*([\d,]+(?:\.\d+)?)/g)].map(x=>money(x[1]));if($.length>=2){r.ppc=$[$.length-2];r.total=$[$.length-1]}else if($.length)r.total=$[0];
  const need=[],warn=[];if(!r.clarity)need.push('clarity');if(!r.stock)need.push('stock');if(!r.total)need.push('total');if(!r.meas)need.push('meas');if(!r.depth)need.push('depth');
  if(r.total&&r.carat&&r.ppc&&Math.abs(r.total/r.carat-r.ppc)/r.ppc>.03)warn.push('Price per ct does not match total');
  r.need=need;r.warn=warn;return r})}
const KV=[['lab',/\bLab[ \t]+(GIA|IGI|HRD|AGS|GCAL|SGL|CGL)\b/i],['report',/Report[ \t]*(?:#|No\.?|Number)?[ \t]*:?[ \t]*((?:LG)?\d{7,10})/i],
 ['carat',/\bCarat(?:[ \t]*Weight)?[ \t]+(\d+\.\d+)\b/i],['colour',/\bCo\w{1,4}r(?:[ \t]*Grade)?[ \t]+([D-Z])\b/],['clarityRaw',/\bCl\w{2,5}y?(?:[ \t]*Grade)?[ \t]+((?:FL|IF|VVS|VS|SI|I|WS|VW|W)[ \t]?[123]?)\b/i],
 ['cutRaw',/\bCut(?:[ \t]*Grade)?[ \t]+(Excellent|Very Good|Good|Fair|Poor|Ideal|-)/i],['polRaw',/\bPolish[ \t]+(Excellent|Very Good|Good|Fair|Poor|-)/i],['symRaw',/\bSymmetry[ \t]+(Excellent|Very Good|Good|Fair|Poor|-)/i],
 ['fluRaw',/\bFluor(?:escence)?[ \t]+(None|Faint|Medium|Strong|Very Strong|Very Slight|-)/i],['location',/\bLocation[ \t]+([A-Z][A-Za-z ,.]{2,40}?)(?:[ \t]{3,}|\n|$)/m],
 ['depth',/\bDepth[ \t]*%?[ \t]+(\d\d(?:\.\d)?)[ \t]*%/i],['table',/\bTable[ \t]*%?[ \t]+(\d\d(?:\.\d)?)[ \t]*%/i],['girdle',/\bGirdle[ \t]+([A-Za-z]{2,10}(?:-[A-Za-z]{2,10})?(?:,[ \t]*[A-Za-z]+)?)/],
 ['crown',/\bCrown[ \t]+(\d+(?:\.\d)?%(?:,[ \t]*\d+(?:\.\d)?°?)?)/i],['pavilion',/\bPavi?llion[ \t]+(\d+(?:\.\d)?%(?:,[ \t]*\d+(?:\.\d)?°?)?)/i],['culet',/\bCulet[ \t]+(None|Pointed|Small|Medium|Large|-)/i],
 ['ratio',/\bRatio[ \t]+(\d\.\d\d)/i],['growthRaw',/\bGrowth(?:[ \t]*Type)?[ \t]+(CVD|HPHT|Natural)/i],['eye',/Eye[ \t]*Clean:?[ \t]*(Yes|No)/i]];
function fromKV(t,r){for(const [k,re] of KV){const m=t.match(re);if(m&&r[k]===undefined)r[k]=clean(m[1])}
 if(r.clarityRaw){const c=fixClarity(r.clarityRaw.replace(/\s/g,''));if(CLAR.includes(c))r.clarity=c;delete r.clarityRaw}
 for(const [a,b,f] of [['cutRaw','cut',grade],['polRaw','pol',grade],['symRaw','sym',grade],['fluRaw','fluo',fluor]]){if(r[a]!==undefined){r[b]=f(r[a]);delete r[a]}}
 if(r.growthRaw){r.growth=/natural/i.test(r.growthRaw)?'Natural':'Lab grown ('+r.growthRaw.toUpperCase()+')';delete r.growthRaw}
 if(r.carat)r.carat=fixCarat(r.carat);if(r.ratio)r.ratio=+r.ratio;if(r.depth)r.depth=+r.depth;if(r.table)r.table=+r.table;
 if(r.pavilion&&!/°/.test(r.pavilion))r.pavilion=r.pavilion.replace(/,$/,'')}
// product page (phone or web) and supplier page
function parsePage(t){const r={src:'Product page'};t=t.replace(/_+/g,' ');
 const ti=t.match(TITLE);if(ti)applyTitle(r,ti);
 const sk=t.match(/Stock\s*#?[ \t]*([A-Z0-9][A-Z0-9 -]{2,28}?)(?:[ \t]{3,}|\n|$)/i);if(sk)r.stock=clean(sk[1]).replace(/\s*-\s*/g,'-');
 const tp=t.match(/Total\s*Price[ \t]*\$?\s*([\d,]+(?:\.\d+)?)/i);if(tp)r.total=money(tp[1]);
 const wp=t.match(/\bPrice[ \t]+\$\s*([\d,]+(?:\.\d+)?)[ \t]+\$\s*([\d,]+(?:\.\d+)?)/i);if(wp){r.ppc=money(wp[1]);r.total=money(wp[2])}
 fromKV(t,r);
 const meas=t.match(/\bMeas(?:urements?)?[ \t]+([\d.]+\s*[xX×]\s*[\d.]+\s*[xX×]\s*[\d.]+)/i);if(meas)r.meas=meas3(meas[1]);
 const su=t.match(/Supplier[ \t]*\n+[ \t]*([^\n]{3,60})/);if(su)r.seller=clean(su[1]);
 const ad=t.match(/Address[ \t]+([\s\S]{3,160}?)\s*\n\s*City\b/i);if(ad)r.address=clean(ad[1].replace(/\n/g,' '));
 const ci=t.match(/\bCity[ \t]+([A-Za-z ]{3,30})/);const co=t.match(/\bCountry[ \t]+([A-Za-z ]{3,30})/),zp=t.match(/\bZip[ \t]+(\d{4,8})/i);
 if(ci)r.city=clean(ci[1]);if(co)r.country=clean(co[1]);if(zp)r.zip=zp[1];
 if(r.address&&(r.city||r.zip))r.address=[r.address,r.city,r.zip].filter(Boolean).join(', ');
 if(!r.location&&(r.city||r.country))r.location=[r.city,r.country].filter(Boolean).join(', ');
 const ph=t.match(/(?:Office|Mobile|Phone|Tel)[ \t]+(\+?\d[\d ]{8,16})/i);if(ph)r.phone=clean(ph[1]);
 if(r.seller)r.src='Supplier page';
 const hasStone=r.depth||r.table||r.meas||r.report||r.cut||r.pol;if(r.seller&&!hasStone)r.src='Supplier page';else if(r.seller)r.src='Product + supplier page';
 const need=[],warn=[];if(!r.stock)need.push('stock');if(!r.clarity)need.push('clarity');if(!r.carat)need.push('carat');if(hasStone&&!r.meas)need.push('meas');
 if(r.src!='Supplier page'&&!r.total)need.push('total');
 r.need=need;r.warn=warn;return r}
// grading report (digital copy or a photo of the paper)
function parseCert(t,words,W,H){const r={src:'Certificate'};t=t.replace(/[|_]+/g,' ');
 const rep=t.match(/Report[ \t]*\w{0,6}[ \t]*:?[ \t]*((?:LG)?\d{7,10})/i)||t.match(/\b(LG\d{8,10}|\d{9,10})\b/);if(rep)r.report=rep[1];
 r.lab=/IGI|INTERNATIONAL\s+GEMOLOGICAL/i.test(t)?'IGI':/GIA|GEMOLOGICAL INSTITUTE OF AMERICA/i.test(t)?'GIA':/HRD/i.test(t)?'HRD':'';
 r.reportDate=long(t);
 r.growth=/LABORATORY[ \t-]*GROWN/i.test(t)?'Lab grown'+(/CVD|CHEMICAL VAPOR/i.test(t)?' (CVD)':/HPHT|HIGH PRESSURE/i.test(t)?' (HPHT)':''):/NATURAL/i.test(t)?'Natural':'';
 const sh=t.replace(/\s+/g,' ').match(/(CUT[ -]CORNERED RECTANGULAR MODIFIED BRILLIANT|CUT[ -]CORNERED SQUARE MODIFIED BRILLIANT|ROUND BRILLIANT|EMERALD CUT|OVAL BRILLIANT|PEAR BRILLIANT|MARQUISE BRILLIANT|CUSHION[A-Z ]{0,30}|PRINCESS CUT|RADIANT CUT|ASSCHER CUT|HEART BRILLIANT|[A-Z]{3,} MODIFIED BRILLIANT|[A-Z]+ BRILLIANT)/i);
 if(sh)r.shape=titleCase(sh[1].replace(/\s+/g,' ').trim());
 {const m=t.match(/(\d{1,2}\.?\d{2,3})\s*[xX×]\s*(\d{1,2}\.?\d{2,3})\s*[xX×]\s*(\d{1,2}\.?\d{2,3})\s*MM/i);if(m){const f=x=>/^\d{3}$/.test(x)?x[0]+'.'+x.slice(1):x;r.meas=m[1]&&MEAS.test(`${f(m[1])}x${f(m[2])}x${f(m[3])}`)?`${f(m[1])}x${f(m[2])}x${f(m[3])}`:''}}
 fromKV(t,r);if(!r.carat){const ca=t.match(/(\d[\d.]{1,5})\s*CARATS?/i);if(ca)r.carat=fixCarat(ca[1])}
 // a photographed report lists the values in a column, apart from their names
 const tail=t.slice(Math.max(0,t.search(/ADDITIONAL\s+GRADING/i)));
 if(!r.fluo){const f=t.match(/\bN[O0]N?E\b/i);if(f)r.fluo='N'}
 if(!r.pol||!r.sym){const v=[...tail.matchAll(/\b(EXCELLENT|VERY GOOD|GOOD|FAIR|POOR|NONE|FAINT|MEDIUM|STRONG)\b/gi)].map(x=>x[1]);if(v.length>=3){r.pol=r.pol||grade(v[0]);r.sym=r.sym||grade(v[1]);r.fluo=r.fluo||fluor(v[2])}}
 if(!r.clarity){const c=t.match(/\b(FL|IF|VVS|VS|SI)[ \t]?([12]?)\b/);if(c){const x=fixClarity(c[1]+c[2]);if(CLAR.includes(x))r.clarity=x}}
 if(!r.colour){const c=t.match(/CARATS?\s*\n\s*([D-Z])\s*\n/i);if(c)r.colour=c[1]}
 const ins=t.match(/nscription\(?s?\)?[ \t]+\S{0,6}[ \t]*((?:LG)?\d{7,10})/i);if(ins){r.inscription=ins[1];if(r.report&&ins[1]!==r.report&&ins[1].endsWith(r.report))r.report=ins[1]}
 const ft=t.match(/Identification\s+Features[ \t]+([A-Za-z, ]{3,70})/i);if(ft)r.features=titleCase(clean(ft[1]));
 const gd=t.match(/\b(Extremely Thin|Very Thin|Slightly Thin|Thin|Medium|Slightly Thick|Very Thick|Extremely Thick|Thick)\b/);if(gd&&!r.girdle)r.girdle=gd[1];
 if(!r.culet){const cu=t.match(/\b(Pointed|None|Small)\b\s*$/m);}
 // the proportions diagram: depth is the figure on the right, table the one on top, crown and pavilion down the left
 const pc=(words||[]).filter(w=>/^\d{1,3}(\.\d)?%$/.test((w.text||'').trim())).map(w=>({v:(x=>x>=100?x/10:x)(parseFloat(w.text)),x:(w.bbox.x0+w.bbox.x1)/2,y:(w.bbox.y0+w.bbox.y1)/2}));
 if(pc.length>=4){const byX=[...pc].sort((a,b)=>b.x-a.x),dp=byX[0],rest=byX.slice(1).sort((a,b)=>a.y-b.y);
  if(!r.depth)r.depth=dp.v;const tb=rest[0];if(!r.table)r.table=tb.v;const lf=rest.slice(1,3).sort((a,b)=>a.y-b.y);if(lf.length==2){r.crown=lf[0].v+'%';r.pavilion=r.pavilion||lf[1].v+'%'}}
 if(!r.depth&&r.meas){const p=r.meas.split('x').map(Number);if(p.length==3&&p[1])r.depth=Math.round(p[2]/p[1]*1000)/10}
 const need=[],warn=[];if(!r.report)need.push('report');if(!r.shape)need.push('shape');if(!r.carat)need.push('carat');if(!/^[D-Z]$/.test(r.colour||''))need.push('colour');if(!r.clarity)need.push('clarity');if(!r.meas)need.push('meas');if(!r.depth)need.push('depth');
 if(r.report&&r.inscription&&r.report!==r.inscription)warn.push('Report no differs from inscription');
 r.need=need;r.warn=warn;return r}

/* ---- a plain .xlsx file made by hand, so no extra library is needed ---- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=b=>{let c=~0;for(const x of b)c=CRC[(c^x)&255]^(c>>>8);return ~c>>>0};
function zipStore(files){const enc=new TextEncoder(),parts=[],cd=[];let off=0;
 const u16=v=>[v&255,v>>8&255],u32=v=>[v&255,v>>8&255,v>>16&255,v>>>24];
 for(const [name,text] of files){const n=enc.encode(name),d=enc.encode(text),c=crc32(d);
  const h=new Uint8Array([0x50,0x4b,3,4,20,0,0,8,0,0,0,0,0x21,0,...u32(c),...u32(d.length),...u32(d.length),...u16(n.length),0,0]);
  parts.push(h,n,d);
  cd.push(new Uint8Array([0x50,0x4b,1,2,20,0,20,0,0,8,0,0,0,0,0x21,0,...u32(c),...u32(d.length),...u32(d.length),...u16(n.length),0,0,0,0,0,0,0,0,0,0,0,0,...u32(off)]),n);
  off+=h.length+n.length+d.length}
 const size=cd.reduce((a,b)=>a+b.length,0);
 return new Blob([...parts,...cd,new Uint8Array([0x50,0x4b,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(size),...u32(off),0,0])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
const colName=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s};
function xlsx(cols,rows){
 const cell=(v,r,c,st)=>{const ref=colName(c)+r;return v===''||v==null?`<c r="${ref}" s="${st}"/>`:typeof v=='number'?`<c r="${ref}" s="${st}"><v>${v}</v></c>`:`<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`};
 const data=[`<row r="1">${cols.map((c,i)=>cell(c.h,1,i,1)).join('')}</row>`,...rows.map((row,ri)=>`<row r="${ri+2}">${cols.map((c,i)=>cell(row[c.k],ri+2,i,c.k=='check'&&row.check?3:c.n?2:0)).join('')}</row>`)].join('');
 const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${c.w||12}" customWidth="1"/>`).join('')}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:${colName(cols.length-1)}${rows.length+1}"/></worksheet>`;
 const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF14958A"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE08A"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf fillId="3" applyFill="1"/></cellXfs></styleSheet>`;
 return zipStore([['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
  ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Stones" sheetId="1" r:id="rId1"/></sheets></workbook>'],
  ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
  ['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',sheet]])}
const STONE_COLS=[{h:'#',k:'n',w:5},{h:'Diamond ID',k:'id',w:13},{h:'Stock #',k:'stock',w:16},{h:'Seller / supplier',k:'seller',w:20},{h:'Shape',k:'shape',w:12},{h:'Carat',k:'carat',w:8,n:1},{h:'Colour',k:'colour',w:8},{h:'Clarity',k:'clarity',w:8},{h:'Cut',k:'cut',w:6},{h:'Polish',k:'pol',w:7},{h:'Symmetry',k:'sym',w:9},{h:'Fluor.',k:'fluo',w:7},{h:'Lab',k:'lab',w:6},{h:'Report no',k:'report',w:13},{h:'Growth',k:'growth',w:14},{h:'Measurements',k:'meas',w:17},{h:'Depth %',k:'depth',w:9,n:1},{h:'Table %',k:'table',w:9,n:1},{h:'Crown',k:'crown',w:12},{h:'Pavilion',k:'pavilion',w:14},{h:'Girdle',k:'girdle',w:22},{h:'Culet',k:'culet',w:8},{h:'Ratio',k:'ratio',w:7,n:1},{h:'Eye clean',k:'eye',w:10},{h:'Features',k:'features',w:24},{h:'Inclusions',k:'incl',w:18},{h:'Disc % to Rap',k:'disc',w:13,n:1},{h:'$ per ct',k:'ppc',w:11,n:1},{h:'Total $',k:'total',w:11,n:1},{h:'Location',k:'location',w:18},{h:'Address',k:'address',w:36},{h:'Phone',k:'phone',w:16},{h:'Report date',k:'reportDate',w:12},{h:'Last update',k:'updated',w:12},{h:'Status',k:'status',w:22},{h:'Seen on',k:'source',w:22},{h:'Screenshot',k:'file',w:26},{h:'Check',k:'check',w:30}];
const NEEDS={id:'ID',stock:'Stock #',carat:'Carat',colour:'Colour',clarity:'Clarity',total:'Total',meas:'Measurements',depth:'Depth',report:'Report no',shape:'Shape'};
const SKIP=new Set(['need','warn','src','file','error']);
// one stone often appears in several screenshots (list, page, supplier, certificate): they share a stock or report number, so they are joined into one row
function mergeRecs(list){const groups=[],norm=s=>(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 for(const {r,file} of list){const k=[norm(r.stock),r.report||'',r.id||''];
  const g=groups.find(g=>(k[0]&&g.k0.has(k[0]))||(k[1]&&g.k1.has(k[1]))||(k[2]&&g.k2.has(k[2])));
  if(!g){groups.push({rec:{...r},k0:new Set(k[0]?[k[0]]:[]),k1:new Set(k[1]?[k[1]]:[]),k2:new Set(k[2]?[k[2]]:[]),need:new Set(r.need||[]),warn:new Set(r.warn||[]),src:new Set(r.src?[r.src]:[]),files:new Set([file]),err:r.error||''});continue}
  for(const [a,v] of Object.entries(r))if(!SKIP.has(a)&&(g.rec[a]===undefined||g.rec[a]===''||g.rec[a]===null))g.rec[a]=v;
  if(k[0])g.k0.add(k[0]);if(k[1])g.k1.add(k[1]);if(k[2])g.k2.add(k[2]);(r.need||[]).forEach(x=>g.need.add(x));(r.warn||[]).forEach(x=>g.warn.add(x));if(r.src)g.src.add(r.src);g.files.add(file)}
 return groups.map((g,i)=>{const r=g.rec;if(r.total&&r.carat&&!r.ppc)r.ppc=Math.round(r.total/r.carat*100)/100;
  const miss=[...g.need].filter(k=>r[k]===undefined||r[k]===''||r[k]===null).map(k=>NEEDS[k]||k);
  return {...r,n:i+1,file:[...g.files].join(', '),source:[...g.src].join(' + '),check:[g.err,...miss,...g.warn].filter(Boolean).join(', ')}})}
async function loadBmp(file){const b=await createImageBitmap(file),m=Math.max(b.width,b.height);if(m<=3200)return b;
 const s=3200/m,c=document.createElement('canvas');c.width=Math.round(b.width*s);c.height=Math.round(b.height*s);c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close&&b.close();return c}
function detectKind(lines,text){
 if(lines.some(l=>/seller|diamond\s*id|measurements/i.test(l.t)&&/status|shape|clarity|location|diamond/i.test(l.t)))return 'table';
 if(/Cut\W{0,3}\s*\S+?\s*Pol\W{0,3}\s*[A-Za-z-]+?\s*Sym/i.test(text)&&/Stock\s*#/i.test(text))return 'cards';
 if(/Stock\s*#/i.test(text)&&/(Total\s*Price|Product\s*Details|Supplier)/i.test(text))return 'page';
 if(/(GRADING\s+RESULTS|DIAMOND\s+REPORT|Report\s*Number)/i.test(text))return 'cert';
 return TITLE.test(text)?'page':'unknown'}
// one screenshot in, a list of stones out
async function readImage(file,log){
 log('Opening the picture',.03);const bmp=await loadBmp(file),W=bmp.width,H=bmp.height;
 const k1=Math.min(3,Math.max(1.2,(W<900?1500:2400)/W));
 log('Looking at the whole picture',.1);
 const d1=await readArea(bmp,0,0,W,H,k1,6),lines=d1.lines.map(l=>({t:l.text,y0:l.bbox.y0/k1,y1:l.bbox.y1/k1,x0:l.bbox.x0/k1}));
 const words=(d1.words||d1.lines.flatMap(l=>l.words||[])).map(w=>({text:w.text,bbox:{x0:w.bbox.x0/k1,x1:w.bbox.x1/k1,y0:w.bbox.y0/k1,y1:w.bbox.y1/k1}}));
 const kind=detectKind(lines,d1.text);
 if(kind=='table'){const r=await readTable(bmp,lines,log);return [r]}
 log(kind=='cards'?'Reading the stones in the list':kind=='cert'?'Reading the grading report':kind=='page'?'Reading the product details':'Trying to make sense of it',.5);
 let out;
 if(kind=='cert'){const wide=W/H>1.3,[lx,lw]=wide?[0,.42]:[0,.78],k=Math.min(3.5,1700/(W*lw));
  const [lt,mid]=await Promise.all([readArea(bmp,W*lx,0,W*lw,H,k,6),wide?readArea(bmp,W*.46,H*.32,W*.33,H*.28,4,11):null]);
  const wl=(wide?mid:lt),ws=(wl.words||[]).map(w=>({text:w.text,bbox:{x0:w.bbox.x0,x1:w.bbox.x1,y0:w.bbox.y0,y1:w.bbox.y1}}));
  out=[parseCert(lt.text+'\n'+d1.text,ws,W,H)]}
 else if(kind=='cards')out=parseCards(lines);else if(kind=='page')out=[parsePage(d1.text)];else out=[];
 log('Checking the numbers',.9);
 return out.length?out:[{error:'Could not tell what this picture shows',need:[],warn:[]}]}
/* ---- progress bar, keep-awake and resume ---- */
(()=>{const st=document.createElement('style');st.textContent='.sp{background:var(--card);border:1px solid var(--ln);border-radius:16px;padding:14px;margin:10px 0}.sp-h{display:flex;justify-content:space-between;align-items:baseline}.sp-h b{font-size:16px}.sp-h span{color:var(--a);font-weight:700;font-variant-numeric:tabular-nums}.sp-bar{height:10px;border-radius:6px;background:var(--soft);margin:10px 0;overflow:hidden}.sp-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--a),#34d399);border-radius:6px;transition:width .35s ease}.sp-n{font-size:14px;min-height:20px}.sp-dots{display:flex;flex-wrap:wrap;gap:5px;margin:10px 0 6px}.sp-dots u{width:14px;height:14px;border-radius:5px;background:var(--ln);text-decoration:none;transition:background .3s}.sp-dots u.on{background:var(--a);animation:spp 1s infinite alternate}.sp-dots u.ok{background:#22c55e}.sp-dots u.chk{background:#f59e0b}.sp-dots u.bad{background:#ef4444}.sp small{display:block;color:var(--mu);font-size:12px;margin-top:4px}@keyframes spp{to{opacity:.4}}';document.head.append(st)})();
function progressUI(n){const box=document.createElement('div');box.className='sp';
 box.innerHTML='<div class="sp-h"><b>Getting ready…</b><span>0%</span></div><div class="sp-bar"><i></i></div><div class="sp-n"></div><div class="sp-dots">'+'<u></u>'.repeat(n)+'</div><small class="sp-e"></small><small>Keep this screen open. It stays awake while reading. If you switch apps it pauses, and carries on when you come back.</small>';
 const q=s=>box.querySelector(s),fr=Array(n).fill(0),dots=[...box.querySelectorAll('u')],t0=Date.now();let doneN=0,paused=0,hid=0;
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hid=Date.now();else if(hid){paused+=Date.now()-hid;hid=0}});
 const draw=()=>{const p=fr.reduce((a,b)=>a+b,0)/n,pc=Math.min(100,Math.round(p*100));q('.sp-bar i').style.width=pc+'%';q('.sp-h span').textContent=pc+'%';
  q('.sp-h b').textContent=doneN>=n?'All read':`Reading picture ${Math.min(n,doneN+1)} of ${n}`;
  const el=(Date.now()-t0-paused)/1000;q('.sp-e').textContent=p>.04&&p<1?`About ${Math.max(1,Math.round(el*(1-p)/p))} s left`:''};
 return {box,set(i,text,f){fr[i]=Math.max(fr[i],f);dots[i].className='on';q('.sp-n').textContent=`Picture ${i+1} · ${text}…`;draw()},
  done(i,recs,skipped){fr[i]=1;doneN++;const bad=recs.some(r=>r.error),chk=recs.some(r=>(r.need&&r.need.length)||(r.warn&&r.warn.length));dots[i].className=bad?'bad':chk?'chk':'ok';
   if(!skipped)q('.sp-n').textContent=`Picture ${i+1} · found ${recs.filter(r=>!r.error).length} stone${recs.length==1?'':'s'}`;draw()},
  finish(msg){q('.sp-h b').textContent=msg;q('.sp-n').textContent='';q('.sp-e').textContent=''}}}
function keepAwake(){let lock=null;const get=async()=>{try{if(navigator.wakeLock)lock=await navigator.wakeLock.request('screen')}catch(e){}};get();
 const v=()=>{if(!document.hidden)get()};document.addEventListener('visibilitychange',v);return()=>{document.removeEventListener('visibilitychange',v);try{lock&&lock.release()}catch(e){}}}
// finished pictures are saved as we go, so a job interrupted by the phone closing the app can carry on
const idb=()=>new Promise((ok,no)=>{const r=indexedDB.open('batkit-jobs',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const idbGet=async k=>{try{const d=await idb();return await new Promise(ok=>{const q=d.transaction('s').objectStore('s').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>ok()})}catch(e){}};
const idbSet=async(k,v)=>{try{const d=await idb();await new Promise(ok=>{const t=d.transaction('s','readwrite');t.objectStore('s').put(v,k);t.oncomplete=ok;t.onerror=ok})}catch(e){}};
const idbDel=async k=>{try{const d=await idb();await new Promise(ok=>{const t=d.transaction('s','readwrite');t.objectStore('s').delete(k);t.oncomplete=ok;t.onerror=ok})}catch(e){}};
async function stonesRun(){const fs=[...files],n=fs.length,ui=progressUI(n);$('run').after(ui.box);$('msg').textContent='';try{ui.box.scrollIntoView({block:'center',behavior:'smooth'})}catch(e){}
 const sleep=keepAwake();try{if(typeof Notification!='undefined'&&Notification.permission=='default'&&!localStorage.stAsked){localStorage.stAsked=1;Notification.requestPermission()}}catch(e){}
 const sig=fs.map(f=>f.name+':'+f.size).join('|'),saved=await idbGet('res'),res=saved&&saved.sig===sig?saved.res:{};
 await idbSet('files',{sig,files:fs});
 try{const todo=[];for(let i=0;i<n;i++){if(res[i])ui.done(i,res[i],true);else todo.push(i)}
  let nx=0;const lane=async()=>{while(nx<todo.length){const i=todo[nx++];let recs;try{recs=await readImage(fs[i],(t,f)=>ui.set(i,t,f))}catch(e){recs=[{error:'Could not read: '+(e.message||e),need:[],warn:[]}]}
   res[i]=recs;ui.done(i,recs);await idbSet('res',{sig,res})}};
  await Promise.all(Array.from({length:Math.max(1,Math.min(poolSize(),todo.length))},lane));
  const list=[];for(let i=0;i<n;i++)for(const r of res[i])list.push({r,file:fs[i].name});
  const rows=mergeRecs(list);if(!rows.length)throw Error('Nothing could be read');
  const chk=rows.filter(r=>r.check).length;ui.finish(`Done · ${rows.length} stone${rows.length==1?'':'s'}${chk?' · '+chk+' to check':''}`);
  await idbDel('res');await idbDel('files');
  try{if(document.hidden&&typeof Notification!='undefined'&&Notification.permission=='granted')new Notification('Diamond details ready',{body:`${rows.length} stones read. Open BatKit to save the Excel.`})}catch(e){}
  return [named(xlsx(STONE_COLS,rows),'diamond-details_'+today('-')+'.xlsx')]}
 finally{sleep()}}
Object.assign(tools,{'Diamond details to Excel':{accept:'image/*',opts:'<p class="hint">Add many screenshots: listing rows, list cards, product or supplier pages, grading reports. Each stone becomes a row in the Excel, and pictures of the same stone are joined. Rows marked in <b>Check</b> need a quick look. Works offline.</p>',init:async()=>{
 if(navigator.onLine)for(const u of ['tesseract.min.js','tess-worker.min.js','tess-core.wasm.js','tess-core-simd.wasm.js','eng.traineddata.gz'])fetch(u).catch(()=>{});
 const j=await idbGet('files'),r=await idbGet('res');
 if(j&&r&&r.sig===j.sig&&j.files.length&&Object.keys(r.res).length<j.files.length&&!files.length){const b=document.createElement('button');b.className='go';b.textContent=`Continue the last job (${Object.keys(r.res).length} of ${j.files.length} already read)`;
  b.onclick=()=>{files=j.files;reset();list();thumbs()};$('msg').append(b)}},run:stonesRun}});
Object.assign(info,{'Diamond details to Excel':['gem','Screenshots and reports to an Excel sheet']});
renderHome();
