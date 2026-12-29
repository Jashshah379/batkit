/* Diamond screenshots to Excel. Reading runs on the device with files the app has saved, so it works offline. */
const SN={};
const POOL={ws:[],free:[],wait:[],ready:null};
const poolSize=()=>/iPhone|iPad|Android/.test(navigator.userAgent)?((navigator.hardwareConcurrency||4)>=6?3:2):Math.min(3,Math.max(1,(navigator.hardwareConcurrency||4)>>1));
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
var readArea=(src,x,y,wd,ht,k,psm,wl)=>lockWorker(async w=>{await w.setParameters({tessedit_pageseg_mode:String(psm),preserve_interword_spaces:'1',tessedit_char_whitelist:wl||''});return (await w.recognize(crop(src,x,y,wd,ht,k))).data})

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
// a GIA report shown on a screen: the values sit at the right of dotted lines, so every row is found first and then read on its own, close up
const GIAROWS=[['report',/R[eo]port\s*N|Number\W/i,'0123456789'],['shape',/Shape\s*a|Cutting\s*St/i,''],['meas',/Measure/i,'0123456789.-xX mM'],['carat',/Carat\s*We|Weight/i,'0123456789.caratCARAT '],['colour',/CO[lI1|]O[rR]\s*Gr/i,'DEFGHIJKLMNOPQRSTUVWXYZ'],['clarity',/CLAR\w*\s*Gr|Clarity/i,'FLIVS12'],['cut',/\bCUT\s*Gr/i,'ABCDEFGHIJKLMNOPQRSTUVWXYZ '],['pol',/^\W*P[O0U][A-Z]{1,3}H\b/i,'ABCDEFGHIJKLMNOPQRSTUVWXYZ '],['sym',/^\W*S[YV][A-Z]{2,8}\b/i,'ABCDEFGHIJKLMNOPQRSTUVWXYZ '],['fluo',/^\W*F[IL1|]U|Fluor/i,'ABCDEFGHIJKLMNOPQRSTUVWXYZ '],['insc',/INSC|nscription/i,'0123456789GIA '],['comm',/^\W*COMM/i,'']];
const GIAKEYS=['Pinpoint','Feather','Cloud','Crystal','Needle','Knot','Chip','Cavity','Twinning Wisp','Indented Natural','Natural','Bearding','Grain Centre','Laser Drill Hole','Internal Graining','Etch Channel','Intergrowth','Manufacturing Remark','Extra Facet','Abrasion'];
const gradeOf=t=>{t=(t||'').toUpperCase().replace(/[^A-Z ]/g,'').trim();if(!t)return '';if(/^V\w*\s*G|^VERY/.test(t))return 'VG';if(/^EX|^EC|^EE/.test(t)||lev(t,'EXCELLENT')<=3)return 'EX';if(/^GOO|^G$/.test(t))return 'G';if(/^FA/.test(t))return 'F';if(/^PO/.test(t))return 'P';return ''};
// the clarity grade: this font squeezes the V's, so it is read at several sizes and the reading with the most V's wins
async function clarityOf(bmp,W,row){if(!row)return '';const votes=[];
 const reads=await Promise.all([[.26,6],[.26,8],[.27,10],[.25,8],[.26,12]].map(([x,k])=>readArea(bmp,W*x,Math.max(0,row.y0-2),W*(.335-x),row.y1-row.y0+4,k,7)));
 for(const rd of reads){const t=rd.text.toUpperCase().replace(/[^A-Z0-9|\]!]/g,'');
  const m=t.match(/([VWHYMNU]{1,3}S|VS|F[LI1]?|IF|SI?|I)([12Z|\]!TLI]?)/);if(!m)continue;
  const head=m[1],dg=/[2Z]/.test(m[2])?'2':m[2]?'1':'',vs=(head.match(/[VWHYMNU]/g)||[]).length;
  let g='';if(/S$/.test(head)&&vs>=2)g='VVS';else if(/S$/.test(head)&&vs==1)g='VS';else if(/^S/.test(head))g='SI';else if(/^IF/.test(head))g='IF';else if(/^F/.test(head))g='FL';else if(/^I/.test(head)&&dg)g='I';
  if(g)votes.push({g,dg,vs})}
 if(!votes.length)return '';
 const g=votes.sort((a,b)=>(b.vs-a.vs)||0)[0].g;if(g=='IF'||g=='FL')return g;
 const d=votes.filter(v=>v.dg).map(v=>v.dg),dg=d.length?d.sort((a,b)=>d.filter(x=>x==b).length-d.filter(x=>x==a).length)[0]:'1';
 return g+dg}
async function readGia(bmp,W,H,fullText){
 const R=(x,y,w,h,k,psm,wl)=>readArea(bmp,W*x,H*y,W*w,H*h,k,psm,wl),k0=3.5,y0=.1;
 const L=await R(0,y0,.34,.72,k0,6),rows={};
 for(const l of L.lines){const t=l.text.trim();for(const [key,re] of GIAROWS){if(!rows[key]&&re.test(t)){rows[key]={y0:l.bbox.y0/k0+H*y0,y1:l.bbox.y1/k0+H*y0,text:t};break}}}
 {const grp=[['report','shape','meas'],['carat','colour','clarity','cut'],['pol','sym','fluo','insc']],gaps=[];
  for(const g of grp){const f=g.filter(k=>rows[k]);for(let i=1;i<f.length;i++)gaps.push((rows[f[i]].y0-rows[f[i-1]].y0)/(g.indexOf(f[i])-g.indexOf(f[i-1])))}
  const pitch=gaps.sort((a,b)=>a-b)[gaps.length>>1]||H*.026;
  for(const g of grp){const f=g.find(k=>rows[k]);if(!f)continue;for(const k of g)if(!rows[k]){const o=(g.indexOf(k)-g.indexOf(f))*pitch,h=rows[f].y1-rows[f].y0;rows[k]={y0:rows[f].y0+o,y1:rows[f].y0+o+h,text:''}}}}
 const val={};
 // every independent read is started at once, so the reading engines share them
 const jobs=GIAROWS.filter(([key])=>rows[key]&&key!='comm').map(async([key,,wl])=>{const r=rows[key],x=key=='meas'?.20:.22;val[key]=(await readArea(bmp,W*x,Math.max(0,r.y0-2),W*(.335-x),r.y1-r.y0+4,8,7,wl)).text.replace(/\n/g,' ').trim()});
 const pJob=R(.40,.05,.2,.09,5,6,'0123456789'),clJob=clarityOf(bmp,W,rows.clarity),tbJob=R(.44,.19,.2,.19,6,11),cuJob=R(.36,.28,.22,.16,5,6),kJob=Promise.all([5,7,9].map(k=>R(.36,.68,.22,.16,k,6)));
 await Promise.all(jobs);
 const head=(await pJob).text;
 const r={src:'Certificate',lab:'GIA'};const warn=[];
 // the report number is printed three times: take the one most reads agree on
 const tens=t=>(String(t||'').match(/\d{10}/g)||[]).concat((String(t||'').match(/\d{11}/g)||[]).map(x=>x.slice(0,10)));
 const votes={};for(const c of [...tens(head),...tens(head),...tens(val.report),...tens((val.insc||'').replace(/\s/g,'')),...tens(fullText&&(fullText.match(/GIA\s*(\d{10})/)||[])[1])])votes[c]=(votes[c]||0)+1;
 const best=Object.entries(votes).sort((a,b)=>b[1]-a[1])[0];if(best)r.report=best[0];if(r.report)r.inscription=r.report;
 if(val.shape){const sh=val.shape.replace(/[^A-Za-z ]/g,' ').replace(/\s+/g,' ').trim();r.shape=/round/i.test(sh)?'Round Brilliant':titleCase(sh)}
 else if(/ROUND\s+BRILLIANT/i.test(fullText))r.shape='Round Brilliant';
 if(val.carat){const m=val.carat.match(/(\d)\.(\d{2,3})/);if(m)r.carat=+(m[1]+'.'+m[2].slice(0,2));r._carats=m?(m[2].length==3?[+(m[1]+'.'+m[2].slice(0,2)),+(m[1]+'.'+m[2][0]+m[2][2]),+(m[1]+'.'+m[2].slice(1))]:[r.carat]):[]}
 if(val.colour){const c=val.colour.replace(/[^D-Z]/g,'');if(c)r.colour=c[c.length-1]}
 {const cl=await clJob;if(cl)r.clarity=cl}
 for(const k of ['cut','pol','sym']){const g=gradeOf(val[k]);if(g)r[k]=g}
 if(val.fluo){const f=val.fluo.toUpperCase().replace(/[^A-Z ]/g,'').trim();const hit=Object.keys(FL).filter(x=>x.length>1).map(x=>[lev(f,x),x]).sort((a,b)=>a[0]-b[0])[0];if(hit&&hit[0]<=3)r.fluo=FL[hit[1]]}
 if(val.comm&&rows.comm){const c=rows.comm.text.replace(/^Comments?\W*/i,'').trim();if(c)r.features=c}
 // measurements: two diameters and the depth; a slip in the depth is caught with the carat weight
 if(val.meas){const flat=val.meas.replace(/[.\s]/g,''),m=flat.match(/(\d{3})\D?\d?(\d{3})[xX%]\D{0,2}(\d{3,4})/);
  if(m){const zd=m[3].length==4?m[3][0]+m[3].slice(2):m[3];let d1=+(m[1][0]+'.'+m[1].slice(1)),d2=+(m[2][0]+'.'+m[2].slice(1)),z=+(zd[0]+'.'+zd.slice(1));const d=(d1+d2)/2;
   // this font often turns a 4 into a 6: try the other readings and keep the one that suits the carat weight and a sensible depth
   if(r.shape=='Round Brilliant'&&r.carat){const est=v=>.0061*d*d*v,err=v=>Math.abs(est(v)/r.carat-1),ok=v=>v/d>.5&&v/d<.72,str=z.toFixed(2),six=[...str].map((c,i)=>c=='6'?i:-1).filter(i=>i>=0),vs=[];
    for(let mask=0;mask<1<<six.length;mask++){const ch=[...str];six.forEach((p,j)=>{if(mask>>j&1)ch[p]='4'});vs.push(+ch.join(''))}
    const good=vs.filter(ok);if(good.length&&(!ok(z)||err(z)>.1)){const c=good.sort((a,b)=>err(a)-err(b))[0];if(err(c)<.08&&c!==z){z=c;warn.push('Thickness was corrected using the carat weight, check it')}}
    else if(!good.length&&err(z)>.1){const zs=str.split('.')[1],c=[2,3,4,5,6,7,8].map(i=>+(i+'.'+zs)).sort((a,b)=>err(a)-err(b))[0];if(err(c)<.08){z=c;warn.push('Thickness was corrected using the carat weight, check it')}}}
   r.meas=`${d1.toFixed(2)}x${d2.toFixed(2)}x${z.toFixed(2)}`;r.depth=Math.round(z/d*1000)/10}}
 // carat: an extra digit read in (1.071 for 1.01) is settled by the size of the stone
 if(r.meas&&r._carats&&r._carats.length>1&&r.shape=='Round Brilliant'){const p=r.meas.split('x').map(Number),est=.0061*((p[0]+p[1])/2)**2*p[2];r.carat=r._carats.sort((a,b)=>Math.abs(est/a-1)-Math.abs(est/b-1))[0]}
 delete r._carats;
 // table: the figure at the top of the diagram
 {const pr=await tbJob,tb=(pr.words||[]).filter(w=>/^\d{2}%$/.test(w.text.trim())).map(w=>({v:parseFloat(w.text),x:(w.bbox.x0+w.bbox.x1)/2/6+W*.44,y:w.bbox.y0})).filter(w=>w.v>=50&&w.v<=75&&w.x>W*.48&&w.x<W*.56).sort((a,b)=>a.y-b.y)[0];if(tb)r.table=tb.v}
 // culet and the key to symbols under the clarity diagram
 {const cu=await cuJob;if(/\bn[o0]ne\b/i.test(cu.text))r.culet='None'}
 {const found=[];for(const kk of await kJob){let seen=false;
   for(const ln of kk.text.split('\n')){const t=ln.replace(/[^A-Za-z ]/g,' ').replace(/\s+/g,' ').trim();if(/KEY|SYMB|^TO\b/i.test(t)){seen=true;continue}if(!seen||t.length<4)continue;
    const h=GIAKEYS.map(g=>[lev(t.toLowerCase(),g.toLowerCase()),g]).sort((a,b)=>a[0]-b[0])[0];if(h&&h[0]<=Math.ceil(t.length*.5)&&!found.includes(h[1]))found.push(h[1])}}
  if(found.length)r.incl=found.join(', ')}
 {let dt=long(fullText);const dl=L.lines.find(l=>new RegExp('('+MONTHS.join('|')+')\\s+\\d','i').test(l.text));
  if(dl){const t2=(await readArea(bmp,W*.04,Math.max(0,dl.bbox.y0/k0+H*y0-2),W*.2,(dl.bbox.y1-dl.bbox.y0)/k0+4,8,7,'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789, ')).text,d2=long(t2);if(d2)dt=d2}
  if(dt)r.reportDate=dt}
 r.growth=/LABORATORY[ \t-]*GROWN|SYNTHETIC/i.test(fullText)?'Lab grown':'Natural';
 const need=[];if(!r.report)need.push('report');if(!r.shape)need.push('shape');if(!r.carat)need.push('carat');if(!/^[D-Z]$/.test(r.colour||''))need.push('colour');if(!r.clarity)need.push('clarity');if(!r.meas)need.push('meas');if(!r.cut)need.push('cut');
 r.need=need;r.warn=warn;if(window.GIADBG)r._val=val;return r}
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
 if(/IG[I!1l]\s*(Report|Diamond)|INTERNATIONAL\s+GEMOLOGICAL|ELECTRONIC COPY/i.test(t)){r.lab='IGI';
  const fx=t.match(/Fluorescence\s+(NONE|FAINT|SLIGHT|MEDIUM|STRONG|VERY\s+\w+)/i);if(fx)r.fluo=fluor(fx[1].replace(/\s+/g,' '));
  const pcs=[...t.matchAll(/\b(\d{2}(?:\.\d)?)\s*%/g)].map(m=>m[1]);
  const tb=pcs.find(x=>!x.includes('.')&&+x>=50&&+x<=75);if(tb&&!r.table)r.table=+tb;
  const cw=pcs.find(x=>!x.includes('.')&&+x>=8&&+x<=22);if(cw&&!r.crown)r.crown=cw+'%';
  const pv=pcs.find(x=>x.includes('.')&&+x>=38&&+x<=46);if(pv&&!r.pavilion)r.pavilion=pv+'%';
  const cl=t.match(/\b(Pointed|None|Very Small|Small|Medium|Large)\s*(?:\n|$)/im);if(cl&&!r.culet)r.culet=titleCase(cl[1]);
  const gd=t.match(/(Extremely Thin|Very Thin|Slightly Thin|Thin|Medium|Slightly Thick|Very Thick|Extremely Thick|Thick)\s+To\s+(Extremely Thin|Very Thin|Slightly Thin|Thin|Medium|Slightly Thick|Very Thick|Extremely Thick|Thick)/i);if(gd)r.girdle=titleCase(gd[1])+' - '+titleCase(gd[2])}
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
function xlsx(cols,rows,sheetName){
 const cell=(v,r,c,st)=>{const ref=colName(c)+r;return v===''||v==null?`<c r="${ref}" s="${st}"/>`:typeof v=='number'?`<c r="${ref}" s="${st}"><v>${v}</v></c>`:`<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`};
 const data=[`<row r="1">${cols.map((c,i)=>cell(c.h,1,i,1)).join('')}</row>`,...rows.map((row,ri)=>`<row r="${ri+2}">${cols.map((c,i)=>cell(row[c.k],ri+2,i,c.k=='check'&&row.check?3:c.n?2:0)).join('')}</row>`)].join('');
 const sheet=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${c.w||12}" customWidth="1"/>`).join('')}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:${colName(cols.length-1)}${rows.length+1}"/></worksheet>`;
 const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF14958A"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE08A"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf fillId="3" applyFill="1"/></cellXfs></styleSheet>`;
 return zipStore([['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
  ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+(sheetName||'Stones')+'" sheetId="1" r:id="rId1"/></sheets></workbook>'],
  ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
  ['xl/styles.xml',styles],['xl/worksheets/sheet1.xml',sheet]])}
const STONE_COLS=[{h:'#',k:'n',w:5},{h:'Diamond ID',k:'id',w:13},{h:'Stock #',k:'stock',w:16},{h:'Seller / supplier',k:'seller',w:20},{h:'Shape',k:'shape',w:12},{h:'Carat',k:'carat',w:8,n:1},{h:'Colour',k:'colour',w:8},{h:'Clarity',k:'clarity',w:8},{h:'Cut',k:'cut',w:6},{h:'Polish',k:'pol',w:7},{h:'Symmetry',k:'sym',w:9},{h:'Fluor.',k:'fluo',w:7},{h:'Lab',k:'lab',w:6},{h:'Report no',k:'report',w:13},{h:'Growth',k:'growth',w:14},{h:'Measurements',k:'meas',w:17},{h:'Depth %',k:'depth',w:9,n:1},{h:'Table %',k:'table',w:9,n:1},{h:'Crown',k:'crown',w:12},{h:'Pavilion',k:'pavilion',w:14},{h:'Girdle',k:'girdle',w:22},{h:'Culet',k:'culet',w:8},{h:'Ratio',k:'ratio',w:7,n:1},{h:'Eye clean',k:'eye',w:10},{h:'Features',k:'features',w:24},{h:'Inclusions',k:'incl',w:18},{h:'Rap $/ct',k:'rap',w:10,n:1},{h:'Rap total $',k:'rapTotal',w:12,n:1},{h:'Disc % to Rap',k:'disc',w:13,n:1},{h:'$ per ct',k:'ppc',w:11,n:1},{h:'Total $',k:'total',w:11,n:1},{h:'Location',k:'location',w:18},{h:'Address',k:'address',w:36},{h:'Phone',k:'phone',w:16},{h:'Report date',k:'reportDate',w:12},{h:'Last update',k:'updated',w:12},{h:'Status',k:'status',w:22},{h:'Seen on',k:'source',w:22},{h:'Screenshot',k:'file',w:26},{h:'Duplicates',k:'dup',w:30},{h:'Check',k:'check',w:30}];
const NEEDS={id:'ID',stock:'Stock #',carat:'Carat',colour:'Colour',clarity:'Clarity',total:'Total',meas:'Measurements',depth:'Depth',report:'Report no',shape:'Shape'};
const SKIP=new Set(['need','warn','src','file','error']);
// one stone often appears in several screenshots (list, page, supplier, certificate): they share a stock or report number, so they are joined into one row
const CERT_FIRST=new Set(['clarity','colour','carat','cut','pol','sym','fluo','shape','report','lab','reportDate','incl','growth']),LIST_FIRST=new Set(['meas','depth','table','crown','pavilion','girdle','culet']);
function mergeRecs(list){const groups=[],norm=s=>(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 for(const {r,file} of list){const k=[norm(r.stock),r.report||'',r.id||''];
  const g=groups.find(g=>(k[0]&&g.k0.has(k[0]))||(k[1]&&g.k1.has(k[1]))||(k[2]&&g.k2.has(k[2])));
  if(!g){groups.push({rec:{...r},k0:new Set(k[0]?[k[0]]:[]),k1:new Set(k[1]?[k[1]]:[]),k2:new Set(k[2]?[k[2]]:[]),need:new Set(r.need||[]),warn:new Set(r.warn||[]),src:new Set(r.src?[r.src]:[]),files:new Set([file]),err:r.error||''});continue}
  if(r.src&&g.src.has(r.src)&&g.files.size){g.dups=(g.dups||0)+1;g.dupNames=[...(g.dupNames||[]),file];
   // the second read of the same kind of picture must agree with the first
   for(const a of ['carat','colour','clarity','cut','pol','sym','meas','depth','table'])if(r[a]!==undefined&&r[a]!==''&&g.rec[a]!==undefined&&g.rec[a]!==''&&r[a]!==g.rec[a])g.warn.add(`Two pictures of this stone disagree on ${NEEDS[a]||a}: ${g.rec[a]} / ${r[a]}`)}
  for(const [a,v] of Object.entries(r)){if(SKIP.has(a))continue;const empty=g.rec[a]===undefined||g.rec[a]===''||g.rec[a]===null,has=v!==undefined&&v!==''&&v!==null;
   // the typed listing is better for sizes, the grading report for grades
   if(empty||(has&&((CERT_FIRST.has(a)&&r.src=='Certificate')||(LIST_FIRST.has(a)&&r.src=='Listing page'))))g.rec[a]=v}
  if(k[0])g.k0.add(k[0]);if(k[1])g.k1.add(k[1]);if(k[2])g.k2.add(k[2]);(r.need||[]).forEach(x=>g.need.add(x));(r.warn||[]).forEach(x=>g.warn.add(x));if(r.src)g.src.add(r.src);g.files.add(file)}
 return groups.map((g,i)=>{const r=g.rec;if(r.rap==null&&r.ppc&&typeof r.disc=='number'&&r.disc>-99){const raw=r.ppc/(1+r.disc/100);r.rap=Math.round(raw/100)*100;if(r.carat)r.rapTotal=Math.round(r.rap*r.carat*100)/100}if(r.total&&r.carat&&!r.ppc)r.ppc=Math.round(r.total/r.carat*100)/100;
  if(g.src.has('Listing page')&&r.meas)for(const w of [...g.warn])if(/Thickness|Depth was worked/.test(w))g.warn.delete(w);
  const miss=[...g.need].filter(k=>r[k]===undefined||r[k]===''||r[k]===null).map(k=>NEEDS[k]||k);
  return {...r,dups:g.dups||0,dup:g.dups?'Same stone in '+(g.dups+1)+' pictures of the same kind, only one counted: '+g.dupNames.join(', '):'',n:i+1,file:[...g.files].join(', '),source:[...g.src].join(' + '),check:[g.err,...miss,...g.warn].filter(Boolean).join(', ')}})}
async function loadBmp(file){const b=await createImageBitmap(file),m=Math.max(b.width,b.height);if(m<=3200)return b;
 const s=3200/m,c=document.createElement('canvas');c.width=Math.round(b.width*s);c.height=Math.round(b.height*s);c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close&&b.close();return c}
// phone "Diamond Details" page: supplier, picture or diagram, "Round, 0.30 ct, H, VS1", grades, Lot#, Stock#, RAP% / $/CT / $ Total
const SHAPE_ALIAS=[[/^cus\w*\.?\s*mod/i,'Cushion Modified'],[/^cush\w*\s*mod/i,'Cushion Modified'],[/^cus\w*\.?$/i,'Cushion'],[/^rad\w*\.?\s*mod/i,'Radiant'],[/^(rbc|br\w*)$/i,'Round']];
const mobShape=t=>{t=clean(t).replace(/^[^A-Za-z]+/,'');for(const [re,v] of SHAPE_ALIAS)if(re.test(t))return v;const w=t.split(' ');const one=fixShape(w[w.length-1]);return SHAPES.includes(one)?one:fixShape(t)};
const girdleText=t=>{const w=t.toLowerCase().replace(/-/g,' ').split(/\s+/).filter(Boolean),k=w.findIndex(x=>/^(thin|medium|thick)$/.test(x));return titleCase(k>=0&&k<w.length-1?w.slice(0,k+1).join(' ')+' - '+w.slice(k+1).join(' '):w.join(' '))};
const GIRDLE_W='(?:(?:extremely|very|slightly)\\s+)?(?:thin|medium|thick)';
function parseMobile(t,lines){const r={src:'Phone detail page'};t=t.replace(/_+/g,' ');
 const L=t.split('\n').map(clean).filter(Boolean);
 const ti=L.findIndex(l=>/\d[.,]\d\d\s*c[tl]\b/i.test(l)&&/,/.test(l));
 const tm=ti>=0&&L[ti].match(/^(.*?),?\s*(\d[.,]\d\d)\s*c[tl]\b[\s,.]*([A-Z])[\s,.]+([A-Z0-9]{2,5})\b/i);
 if(tm){r.shape=mobShape(tm[1]);r.carat=fixCarat(tm[2]);r.colour=tm[3].toUpperCase();const raw=tm[4].toUpperCase(),c=fixClarity(raw);r.clarity=CLAR.includes(c)&&lev(raw,c)<=1?c:''}
 // grades line under the title: "VG, EX, EX, None" (cut, polish, symmetry, fluor) or "EX, VG, Faint" (polish, symmetry, fluor) for fancy shapes
 const gl=ti>=0?L.slice(ti+1,ti+3).find(l=>/(none|faint|medium|strong|slight)/i.test(l)&&/\b(EX|VG|G|F)\b/i.test(l)):'';
 if(gl){const fm=gl.match(/\b(none|faint|medium|strong|very\s+slight|very\s+strong)\b/i),before=fm?gl.slice(0,fm.index):gl;
  const gs=before.split(/\s*[,.;]\s*/).map(x=>x.trim()).filter(x=>/^[A-Za-z]{1,2}$/.test(x)).map(fixGrade);
  if(gs.length>=3){r.cut=gs[0];r.pol=gs[1];r.sym=gs[2]}else if(gs.length==2){r.cut='-';r.pol=gs[0];r.sym=gs[1]}
  if(fm)r.fluo=fluor(fm[1].replace(/\s+/g,' '))}
 const lot=t.match(/Lot\s*#?[ \t]*(\d{8,10})/i);if(lot)r.id=lot[1];
 const sk=t.match(/Stock\s*#?[ \t]*([A-Za-z0-9][A-Za-z0-9._\/-]{2,24})/i);if(sk&&/\d/.test(sk[1]))r.stock=sk[1].replace(/[.\-_\/]+$/,'');
 // supplier: avatar initials followed by the company name in capitals
 for(const l of ti>=0?L.slice(0,ti):L){const m=l.match(/^(\S{1,3})\s+([A-Z][A-Z0-9&.,'()\- ]{3,60})$/);if(!m)continue;const w=m[2].trim().split(' ');
  if(w.length>=2||/^[A-Z]{2,3}$/.test(m[1])){const ini=(w[0][0]+(w[1]?w[1][0]:'')).toUpperCase(),a=m[1].toUpperCase().replace(/[^A-Z]/g,'');if(!a||ini.startsWith(a.slice(0,2))||a.startsWith(ini.slice(0,1))){r.seller=m[2].trim();break}}}
 if(!r.seller){const sl=(ti>=0?L.slice(0,ti):L).find(l=>/^[A-Z][A-Z0-9&.,'()\- ]{5,60}$/.test(l)&&/\s/.test(l)&&!/\b(USD|RAP|TOTAL|PRICE|CASH|OVERVIEW)\b/.test(l));if(sl)r.seller=sl}
 if(r.seller)r.seller=r.seller.replace(/\.(?=[A-Z])/g,'. ').replace(/\s+/g,' ').trim()
 // price row: "Price -67.4 424 127"
 const pr=t.match(/Pri[ce]{1,2}\s*([-=−–~—]?)\s*(\d{1,3}\.\d)\s+\$?\s*([\d,]+(?:\.\d+)?)\s+\$?\s*([\d,]+(?:\.\d+)?)/i);
 const warn=[];
 if(pr){let d=+pr[2];const neg=pr[1]!=='';r.disc=neg||d>=0?(neg?-d:-d):d;if(!neg)warn.push('Check the discount sign');r.ppc=money(pr[3]);r.total=money(pr[4])}
 // the profile diagram (when the page shows one): table, depth, girdle and culet
 const pi=L.findIndex(l=>/Profile\s+(not\s+)?to\s+a/i.test(l));
 if(pi>=0){const si=Math.max(0,L.findIndex(l=>/^\S{1,3}\s+[A-Z][A-Z .&]{3,}$/.test(l)||/Diamond Details/i.test(l))),reg=L.slice(si,pi+1);
  const txt=reg.join(' ').replace(/[0-9.]+\s*[%°]/g,' ').replace(/[^A-Za-z() -]/g,' ').replace(/\(\s*([A-Za-z]+)\s*\)/g,' <$1> ').replace(/[()]/g,' ').replace(/\s+/g,' ');
  const gm=txt.match(new RegExp('('+GIRDLE_W+'(?:\\s*-?\\s*'+GIRDLE_W+')?)(?:\\s+[A-Za-z]{1,3})?\\s*<(faceted|polished|bruted)>','i'));
  if(gm)r.girdle=girdleText(gm[1])+', '+titleCase(gm[2]);
  const cm=txt.match(/\b(none|very small|small|medium|large|pointed)\b\s*(?:New\b\s*)?Profile/i);if(cm)r.culet=titleCase(cm[1]);
  const pcs=[...reg.join(' ').matchAll(/(\d{2}(?:\.\d)?)\s*%/g)].map(x=>+x[1]);
  const simple=/not to actual/i.test(L[pi]);
  if(simple){if(pcs.length>=2){const tb=pcs.find(x=>x>=50&&x<=80);r.table=tb;const dp=pcs.filter(x=>x>=50&&x<=80&&x!==tb)[0];if(dp)r.depth=dp}}
  else{const tl=reg.find(l=>/^\W*50\s*%\s+\W*(\d\d(?:\.\d)?)\s*%/.test(l));const tm2=tl&&tl.match(/^\W*50\s*%\s+\W*(\d\d(?:\.\d)?)\s*%/);if(tm2&&+tm2[1]>=50&&+tm2[1]<=80)r.table=+tm2[1]}
 }
 const need=[];if(!r.clarity)need.push('clarity');if(!r.carat)need.push('carat');if(!r.stock)need.push('stock');if(!r.total)need.push('total');
 if(r.total&&r.carat&&r.ppc&&Math.abs(r.total/r.carat-r.ppc)/r.ppc>.03)warn.push('Price per ct does not match total');
 if(r.carat&&(r.carat<.1||r.carat>30))warn.push('Check the carat');
 r.need=need;r.warn=warn;return r}
// the price row is small print, so digits like 5 and 9 get swapped. Read it again at several sizes and keep the reading that fits the Rap price list and carat
let RAPJ=null;const rapList=()=>RAPJ||(RAPJ=fetch('prices.json').then(x=>x.json()).catch(()=>({blocks:[]})));
async function rapPerCt(shape,ct,colour,clarity){const code=shape=='Round'?'R':shape=='Pear'?'P':'';if(!code||!ct)return null;const list=await rapList(),COL='DEFGHIJKLMN'.split(''),CLA=['IF','VVS1','VVS2','VS1','VS2','SI1','SI2','SI3','I1','I2','I3'];
 const c=Math.floor(ct*100+1e-6)/100,b=(list.blocks||[]).find(b=>b.shape==code&&c>=b.lo&&c<=b.hi);if(!b||COL.indexOf(colour)<0||CLA.indexOf(clarity)<0)return null;
 const small=Object.keys(b.rows).length==5,row=small?['D-F','D-F','D-F','G-H','G-H','I-J','I-J','K-L','K-L','M-N','M-N'][COL.indexOf(colour)]:colour,col=small?[0,0,0,1,1,2,3,4,5,6,7][CLA.indexOf(clarity)]:CLA.indexOf(clarity);
 const v=b.rows[row]&&b.rows[row][col];return v==null?null:Math.round(v*100)}
const PRICE_RE=/Pri[ce]{1,2}\s*([-=−–~—]?)\s*(\d{1,3}\.\d)\s+\$?\s*([\d,]+(?:\.\d+)?)\s+\$?\s*([\d,]+(?:\.\d+)?)/i;
async function fixMobilePrice(bmp,W,k1,d1,r){
 const ln=d1.lines.find(l=>/RAP\s*%|\$\s*\/\s*CT/i.test(l.text)),cands=[];
 if(r.ppc!=null&&r.disc!=null)cands.push({disc:r.disc,ppc:r.ppc,total:r.total});
 if(ln){const y=ln.bbox.y0/k1;
  for(const k of [3,3.5,4,4.5,5]){try{const a=await readArea(bmp,0,Math.max(0,y-8),W,130,k,6),m=a.text.match(PRICE_RE);if(m)cands.push({disc:-(+m[2]),ppc:money(m[3]),total:money(m[4])})}catch(e){}}}
 if(!cands.length)return;
 const rap=await rapPerCt(r.shape,r.carat,r.colour,r.clarity),key=c=>c.disc+'|'+c.ppc+'|'+c.total,votes={};cands.forEach(c=>votes[key(c)]=(votes[key(c)]||0)+1);
 const score=c=>{let e=0;if(r.carat&&c.ppc&&c.total)e+=Math.max(0,Math.abs(c.total-c.ppc*r.carat)-1)/c.total*100*8;
  if(rap&&c.ppc){e+=Math.abs((c.ppc/rap-1)*100-c.disc)*4}if(c.disc<-90)e+=30;return e-votes[key(c)]*.1};
 cands.sort((a,b)=>score(a)-score(b));const b=cands[0];r.disc=b.disc;r.ppc=b.ppc;r.total=b.total;
 const warn=r.warn||(r.warn=[]),i=warn.indexOf('Check the discount sign');if(i>=0)warn.splice(i,1);
 if(rap){const imp=(r.ppc/rap-1)*100;if(Math.abs(imp-r.disc)>.6){r.disc=Math.round(imp*10)/10;warn.push('Discount worked out from the Rap list')}}
 else if(votes[key(b)]*2<=cands.length)warn.push('Price numbers were hard to read, check them');
 if(r.total&&r.carat&&r.ppc&&Math.abs(r.total-r.ppc*r.carat)>Math.max(1.5,r.total*.015)&&!warn.includes('Price per ct does not match total'))warn.push('Price per ct does not match total');
 r.need=(r.need||[]).filter(x=>x!='total'||!r.total)}
function detectKind(lines,text){
 if(/Depth/i.test(text)&&/Table/i.test(text)&&/Measurements/i.test(text)&&/(Availability|Seller\s*Details|Last\s*Update|Ke[yv]\s*to\s*symbols|Inscription)/i.test(text))return 'rapweb';
 if(/Lot\s*#/i.test(text)&&/(RAP\s*%|\$\s*\/\s*CT)/i.test(text)&&/Stock\s*#/i.test(text))return 'mobile';
 if(lines.some(l=>/seller|diamond\s*id|measurements/i.test(l.t)&&/status|shape|clarity|location|diamond/i.test(l.t)))return 'table';
 if(/Cut\W{0,3}\s*\S+?\s*Pol\W{0,3}\s*[A-Za-z-]+?\s*Sym/i.test(text)&&/Stock\s*#/i.test(text))return 'cards';
 if(/Stock\s*#/i.test(text)&&/(Total\s*Price|Product\s*Details|Supplier)/i.test(text))return 'page';
 if(/(GRADING\s+RESULTS|DIAMOND\s+(GRADING\s+)?REPORT|Report\s*Number|Carat\s*Weight|Clarity\s*Grade|Color\s*Grade|PROPORTIONS|CLARITY\s+CHARACTERISTICS)/i.test(text))return 'cert';
 return TITLE.test(text)?'page':'unknown'}

// a diamond listing opened in a browser (grading summary, details, price and seller side by side)
function parseRapweb(t){const r={src:'Listing page'},w=[];t=t.replace(/[|_]+/g,' ');
 const g=re=>{const m=t.match(re);return m?clean(m[1]):''};
 const tm=t.match(/\b(GIA|IGI|HRD|GCAL|SGL)\b[\s,.]+([A-Za-z][A-Za-z ]{2,24}?)[\s,.]+(\d[.,]?\d{1,2})\s*c[tl]\W+([D-Z])\W+([A-Z0-9]{2,5})\W+(EX|VG|G|F|P|-)\W+(EX|VG|G|F|P|-)\W+(EX|VG|G|F|P|-)\W+(None|Faint|Medium|Strong|Slight|Very\s+\w+|-)?/i);
 if(tm){r.lab=tm[1].toUpperCase();r.shape=fixShape(tm[2].trim());r.carat=fixCarat(tm[3]);r.colour=tm[4].toUpperCase();const c=fixClarity(tm[5]);r.clarity=CLAR.includes(c)?c:'';r.cut=fixGrade(tm[6]);r.pol=fixGrade(tm[7]);r.sym=fixGrade(tm[8]);if(tm[9])r.fluo=fluor(tm[9].replace(/\s+/g,' '))}
 const rep=t.match(/\b(GIA|IGI|HRD)\s*(\d{9,10})\b/);if(rep){r.report=rep[2];r.lab=r.lab||rep[1]}
 const topRow=(t.split('\n').find(l=>/\b\d{8,10}\b/.test(l)&&/\b(Round|Oval|Pear|Cushion|Emerald|Princess|Radiant|Marquise|Heart|Asscher)/i.test(l))||'');
 {const cs=[];if(tm)cs.push(tm[5]);const m2=topRow.match(/\b\d\.\d{2}\s+[D-Z]\s+(\S+)/);if(m2)cs.push(m2[1]);const f=cs.map(fixClarity).filter(c=>CLAR.includes(c));if(f.length){const vv=f.find(c=>/^VVS/.test(c)),o=f.find(c=>/^VS/.test(c));r.clarity=vv&&o&&vv.slice(-1)==o.slice(-1)?vv:f[0]}}
 const dec=v=>{v=String(v);return !v.includes('.')&&v.length==3?+(v.slice(0,2)+'.'+v[2]):+v};
 const dp=g(/Depth\s*%?\s*(\d{2,3}(?:\.\d)?)\s*%/i),tb=g(/Table\s*%?\s*(\d{2,3}(?:\.\d)?)\s*%/i);if(dp)r.depth=dec(dp);if(tb)r.table=dec(tb);
 const ms=g(/Measurements\s*([\d.]{3,5}\s*-?\s*[\d.]{0,5}\s*[xX]\s*[\d.]{3,5})/i);
 if(ms){const m=fixMeas(ms).match(/^(\d{1,2}\.\d\d)(?:-(\d{1,2}\.\d\d))?x(\d{1,2}\.\d\d)$/);if(m)r.meas=m[2]?`${m[1]}x${m[2]}x${m[3]}`:`${m[1]}x${m[3]}`}
 if(r.meas){const p=r.meas.split('x').map(Number);if(p.length==3){const d=Math.round(p[2]/((p[0]+p[1])/2)*1000)/10;if(!r.depth)r.depth=d;else if(Math.abs(r.depth-d)>.35){r.depth=d;w.push('Depth was worked out from the measurements, check it')}}}
 const gd=g(/Girdle\s+([A-Za-z-]+[^\n]*?(?:Faceted|Polished|Rough|Bruted))/i);if(gd)r.girdle=gd;
 const cu=g(/Culet\s+(None|Pointed|Small|Medium|Large|Very Small|Slightly Large)\b/i);if(cu)r.culet=titleCase(cu);
 const pa=(lab)=>{const m=t.match(new RegExp(lab+'\\s+(\\d{2,3}(?:\\.\\d)?)\\s*%?\\s*[,.]\\s*(\\d{2}(?:\\.\\d)?)'));return m?`${dec(m[1])}%, ${m[2]}°`:''};
 const cr=pa('Crown'),pv=pa('Pavilion');if(cr)r.crown=cr;if(pv)r.pavilion=pv;
 const ky=g(/Ke[yv]\s*to\s*symbols\s+([A-Za-z][A-Za-z,. ]{2,60}?)(?=\s{2,}|\n|Report Shape|$)/i);if(ky)r.incl=ky.replace(/\./g,',').replace(/\s*,\s*/g,', ').replace(/,\s*$/,'');
 const sh=g(/Report\s+Shape\s+([A-Za-z ]{4,30})/i);if(sh&&/brilliant|cut|modified/i.test(sh)&&!/round/i.test(r.shape||''))r.shape=sh.trim();
 const rc=g(/Report\s+Comment\s+([^\n]{2,80}?)(?=\s{3,}|\n|$)/i);if(rc&&rc!='-')r.features=rc;
 const dmy=(m)=>+m[1]>12?`${m[1]}-${m[2]}-${m[3]}`:`${m[2]}-${m[1]}-${m[3]}`;
 const rd=t.match(/Report\s+Date\s+(\d{2})-(\d{2})-(\d{4})/i);if(rd)r.reportDate=dmy(rd);
 const lu=t.match(/Last\s+Update:?\s*(\d{2})-(\d{2})-(\d{4})/i);if(lu)r.updated=dmy(lu);
 // the big row on top is read most cleanly: the lot number is taken from there
 const top=topRow;
 const tl=top.match(/\b(1\d{8})\b/),pl=g(/Diamond\s+Lot\s*#?\s*(\d{7,10})/i);const lot=tl?tl[1]:pl;if(lot)r.id=lot;
 const sk=g(/Stock\s*#?\s*([A-Za-z0-9][A-Za-z0-9._\/-]{2,24})/i);if(sk&&/\d/.test(sk))r.stock=sk;
 if(!r.stock){const nums=(topRow.match(/\b\d{7,10}\b/g)||[]).filter(x=>x!=r.report&&x!=r.id&&x!=lot);if(nums.length)r.stock=nums[0]}
 const loc=g(/Location\s+([A-Z][A-Za-z ,]{2,30}?)(?=\s{2,}|\n|$)/);if(loc)r.location=loc;
 const st=g(/Status\s+([A-Za-z]+(?: [A-Za-z]+)?)(?=\s{2,}|\n|$)/);if(/available|sold|hold|memo/i.test(st))r.status=st;
 const ey=g(/Eye\s+Clean:?\s*(Yes|No|-|Borderline)/i);if(ey&&ey!='-')r.eye=ey;
 const fe=[];if(/No\s+BGM/i.test(t))fe.push('No BGM');const sd=g(/Shade:\s*(\w+)/i),mk=g(/Milky:\s*(\w+)/i);if(sd&&!/none/i.test(sd))fe.push('Shade: '+sd);if(mk&&!/none/i.test(mk))fe.push('Milky: '+mk);
 if(fe.length)r.features=fe.join(', ')+(r.features?'; '+r.features:'');
 const mn=x=>{x=String(x).replace(/\$/g,'').trim();return /^\d\.\d{3}$/.test(x)?+x.replace('.',''):money(x)};
 const pr=t.match(/Rapaport\s+\$?\s*([\d.,]+)\s+[-−–~]?\s*(\d{1,3}(?:\.\d+)?)\s*%\s+\$?\s*([\d.,]+)/i);
 if(pr){r.ppc=mn(pr[1]);r.disc=-Math.abs(parseFloat(pr[2]));r.total=mn(pr[3]);
  if(r.carat&&r.ppc){const tt=Math.round(r.ppc*r.carat);if(!r.total||Math.abs(r.total-tt)/tt>.02)r.total=tt}}
 const ss=t.split(/Seller\s+Details/i)[1]||'';
 const ph=ss.match(/\+\s?\d[\d ]{8,14}\d/);if(ph)r.phone=ph[0].replace(/\s/g,'');
 for(const ln of ss.split('\n')){const seg=ln.split(/\s{2,}/).map(x=>x.trim()).filter(Boolean).find(x=>/(Limited|Ltd\.?|LLC|Inc\.?|Jewel\w*|Gems?\b|Diamonds?|Exports?|\bCo\b)/i.test(x)&&/^[A-Z]/.test(x)&&x.length>6);if(seg){r.seller=seg.replace(/\bCo,\s*Ltd/i,'Co. Ltd').replace(/[,;.\s]+$/,m=>/\.$/.test(m.trim())&&/Ltd|Inc|Co/.test(seg)?'.':'');break}}
 if(!r.seller){const m=t.match(/^\s*\S{0,3}\s+([A-Z][A-Z0-9&.' -]{3,30})\s/m);if(m)r.seller=titleCase(m[1].trim())}
 r.growth=/LAB[ -]?GROWN|SYNTHETIC|\bCVD\b|HPHT/i.test(t)?'Lab grown':'Natural';
 const need=[];for(const k of ['id','carat','colour','clarity','total','meas','depth','report'])if(!r[k])need.push(k);
 r.need=need;r.warn=w;return r}
// one screenshot in, a list of stones out
async function readImage(file,log){
 log('Opening the picture',.03);const bmp=await loadBmp(file),W=bmp.width,H=bmp.height;
 const k1=W/H>2.5?Math.min(3,Math.max(2,3400/W)):Math.min(3,Math.max(1.2,(W<900?1500:2400)/W));
 log('Looking at the whole picture',.1);
 // grading reports are recognised from a quick small look, so the slow full-size pass is skipped for them
 if(W/H>1.3&&W/H<1.9&&W>=700){const kq=Math.min(2,Math.max(.8,1400/W)),q=await readArea(bmp,0,0,W,H,kq,6);
  if(/GIA/.test(q.text)&&/DIAMOND\s*(GRADING\s*)?REPORT|CARAT\s*WEIGHT|FACSIMILE|GRADING\s*RESULTS/i.test(q.text)){log('Reading the grading report',.5);const g=await readGia(bmp,W,H,q.text);log('Checking the numbers',.9);return [g]}}
 const d1=await readArea(bmp,0,0,W,H,k1,6),lines=d1.lines.map(l=>({t:l.text,y0:l.bbox.y0/k1,y1:l.bbox.y1/k1,x0:l.bbox.x0/k1}));
 const words=(d1.words||d1.lines.flatMap(l=>l.words||[])).map(w=>({text:w.text,bbox:{x0:w.bbox.x0/k1,x1:w.bbox.x1/k1,y0:w.bbox.y0/k1,y1:w.bbox.y1/k1}}));
 const kind=detectKind(lines,d1.text);
 if(kind=='table'){const r=await readTable(bmp,lines,log);return [r]}
 log(kind=='mobile'?'Reading the stone details':kind=='cards'?'Reading the stones in the list':kind=='cert'?'Reading the grading report':kind=='page'?'Reading the product details':'Trying to make sense of it',.5);
 let out;
 if(kind=='cert'){const wide=W/H>1.3,[lx,lw]=wide?[0,.42]:[0,.78],k=Math.min(3.5,1700/(W*lw));
  if(wide&&/GIA/.test(d1.text)){out=[await readGia(bmp,W,H,d1.text)]}else{
  const [lt,mid]=await Promise.all([readArea(bmp,W*lx,0,W*lw,H,k,6),wide?readArea(bmp,W*.46,H*.32,W*.33,H*.28,4,11):null]);
  const wl=(wide?mid:lt),ws=(wl.words||[]).map(w=>({text:w.text,bbox:{x0:w.bbox.x0,x1:w.bbox.x1,y0:w.bbox.y0,y1:w.bbox.y1}}));
  out=[parseCert(lt.text+'\n'+d1.text,ws,W,H)]}}
 else if(kind=='rapweb')out=[parseRapweb(d1.text)];else if(kind=='mobile'){out=[parseMobile(d1.text,lines)];try{await fixMobilePrice(bmp,W,k1,d1,out[0])}catch(e){}}else if(kind=='cards')out=parseCards(lines);else if(kind=='page')out=[parsePage(d1.text)];else out=[];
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
 try{const todo=[],first=new Map(),dupOf={};
  // the same picture added twice (even under another name) is read once
  for(let i=0;i<n;i++){let h='';try{h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await fs[i].arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('')}catch(e){h=fs[i].size+':'+fs[i].name}
   if(first.has(h))dupOf[i]=first.get(h);else first.set(h,i)}
  for(let i=0;i<n;i++){if(dupOf[i]!==undefined){res[i]=[];ui.done(i,[],true)}else if(res[i])ui.done(i,res[i],true);else todo.push(i)}
  let nx=0;const lane=async()=>{while(nx<todo.length){const i=todo[nx++];let recs;try{recs=await readImage(fs[i],(t,f)=>ui.set(i,t,f))}catch(e){recs=[{error:'Could not read: '+(e.message||e),need:[],warn:[]}]}
   res[i]=recs;ui.done(i,recs);await idbSet('res',{sig,res})}};
  await Promise.all(Array.from({length:Math.max(1,Math.min(poolSize(),todo.length))},lane));
  const list=[];for(let i=0;i<n;i++)for(const r of res[i])list.push({r,file:fs[i].name});
  const dupFiles=Object.keys(dupOf).map(i=>fs[i].name+' = '+fs[dupOf[i]].name);
  const rows=mergeRecs(list);
  for(const r of rows)for(const d of dupFiles){const [a,b]=d.split(' = ');if(r.file.split(', ').includes(b))r.dup=(r.dup?r.dup+'; ':'')+'Same picture added twice: '+a}if(!rows.length)throw Error('Nothing could be read');
  const chk=rows.filter(r=>r.check).length;const dn=rows.reduce((a,r)=>a+(r.dups||0),0)+dupFiles.length;ui.finish(`Done · ${rows.length} stone${rows.length==1?'':'s'}${dn?' · '+dn+' duplicate'+(dn==1?'':'s')+' ignored':''}${chk?' · '+chk+' to check':''}`);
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


/* ---- Convert to Excel: the text and tables of pictures and PDFs, one row per line, columns split where the gaps are ---- */
function cellsOf(t){return t.split(/\t|\s{2,}|\s\|\s/).map(x=>x.trim()).filter(x=>x!=='').map(x=>{const n=x.replace(/,/g,'');return /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(n)&&(x.includes(',')?/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(x):true)?+n:x})}
async function pdfRows(file,say){const d=await pdfjsLib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise,out=[];
 for(let n=1;n<=d.numPages;n++){say&&say(n,d.numPages);const p=await d.getPage(n),tc=await p.getTextContent(),it=tc.items.filter(i=>i.str&&i.str.trim());let rows=[];
  if(it.length>=5){const ys=[];for(const i of it){const y=i.transform[5];let g=ys.find(q=>Math.abs(q.y-y)<3);if(!g){g={y,items:[]};ys.push(g)}g.items.push(i)}
   ys.sort((a,b)=>b.y-a.y);for(const g of ys){g.items.sort((a,b)=>a.transform[4]-b.transform[4]);const cells=[];let end=null;
    for(const i of g.items){const x=i.transform[4];if(end!==null&&x-end<=Math.max(6,(i.height||10)*.6)&&cells.length)cells[cells.length-1]+=(x-end>1.5?' ':'')+i.str;else cells.push(i.str);end=x+(i.width||0)}
    rows.push(cells.map(c=>c.trim()).filter(Boolean).map(x=>{const c=cellsOf(x);return c.length==1&&typeof c[0]=='number'?c[0]:x}))}}
  else{const v=p.getViewport({scale:2.2}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;
   const r=await readArea(c,0,0,c.width,c.height,1,6);rows=r.lines.map(l=>cellsOf(l.text)).filter(r=>r.length)}
  out.push({page:n,rows})}
 await d.destroy();return out}
async function imageRows(file){const bmp=await loadBmp(file),W=bmp.width,k=Math.min(3,Math.max(1.2,1800/W)),r=await readArea(bmp,0,0,W,bmp.height,k,6);return r.lines.map(l=>cellsOf(l.text)).filter(r=>r.length)}
async function excelRun(){const fs=[...files],per=new Array(fs.length);let nx=0,done=0;
 const lane=async()=>{while(nx<fs.length){const i=nx++,f=fs[i];try{
   if(isPdf(f)){const pg=await pdfRows(f,(n,t)=>{$('msg').textContent=`${f.name}: page ${n} of ${t}…`});per[i]=pg.flatMap(p=>p.rows.map(r=>({f:f.name+(pg.length>1?' · p'+p.page:''),cells:r})))}
   else per[i]=(await imageRows(f)).map(r=>({f:f.name,cells:r}))}catch(e){per[i]=[{f:f.name,cells:['Could not read this file']}]}
  $('msg').textContent=`Read ${++done} of ${fs.length}…`}};
 await ocrEngine();await Promise.all(Array.from({length:Math.min(fs.length,poolSize())},lane));
 const all=per.flat();
 if(!all.length)throw Error('No text found. Try a sharper picture.');
 const n=Math.min(40,Math.max(...all.map(r=>r.cells.length))),cols=[{h:'File',k:'f',w:28},...Array.from({length:n},(_,i)=>({h:'Column '+(i+1),k:'c'+i,w:18}))],
  rows=all.map(r=>{const o={f:r.f};r.cells.slice(0,n).forEach((c,i)=>o['c'+i]=c);return o});
 return [named(xlsx(cols,rows,'Converted'),(files.length==1?base(files[0]):'converted_'+today('-'))+'.xlsx')]}
