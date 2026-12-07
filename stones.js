/* Diamond screenshots to Excel. Reading runs on the device with files the app has saved, so it works offline. */
const SN={};
async function ocrEngine(){
 if(SN.w)return SN.w;
 await new Promise((ok,no)=>{if(window.Tesseract)return ok();const s=document.createElement('script');s.src='tesseract.min.js';s.onload=ok;s.onerror=()=>no(Error('Could not load the reading engine. Open the app once while online.'));document.head.append(s)});
 const abs=n=>new URL(n,location.href).href;
 let simd=false;try{simd=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}catch(e){}
 SN.w=Tesseract.createWorker('eng',1,{workerPath:abs('tess-worker.min.js'),corePath:abs(simd?'tess-core-simd.wasm.js':'tess-core.wasm.js'),langPath:abs('./'),cacheMethod:'none',gzip:true})
  .catch(e=>{SN.w=null;throw e});
 return SN.w}
const crop=(src,x,y,w,h,k,flt)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));const g=c.getContext('2d');g.imageSmoothingQuality='high';g.filter=flt||'grayscale(1) contrast(1.2)';g.drawImage(src,x,y,w,h,0,0,c.width,c.height);return c};
var readArea=async function(w,src,x,y,wd,ht,k,psm){await w.setParameters({tessedit_pageseg_mode:String(psm),preserve_interword_spaces:'1'});return (await w.recognize(crop(src,x,y,wd,ht,k))).data}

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
function fixCarat(t){t=(t||'').replace(/[,;]/g,'.').replace(/[^0-9.]/g,'');if(/^\d{2,3}$/.test(t))return +(t[0]+'.'+t.slice(1));const n=parseFloat(t);return isNaN(n)?'':n}
const MEAS=/^\d\.\d\d(-\d\.\d\d)?x\d\.\d\dx\d\.\d\d$|^\d\.\d\d(-\d\.\d\d)?x\d\.\d\d$/;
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
 let dp=num(g(/De?pt\w{0,2}[^\d\n]{0,40}([\d.]+)\s*%/i));r.depth=dp>=100?dp/10:dp;
 let tb=num(g(/Table[^\d\n]{0,40}([\d.]+)\s*%/i));r.table=tb>=100?tb/10:tb;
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
function measFits(m,depth,ratio){const p=m.match(/^(\d\.\d\d)(?:-(\d\.\d\d))?x(\d\.\d\d)(?:x(\d\.\d\d))?$/);if(!p)return null;
 const L=+p[1],W=p[2]?+p[2]:(p[4]?+p[3]:L),H=p[4]?+p[4]:+p[3],mean=p[2]?(L+W)/2:W;
 let ok=true;if(depth)ok=ok&&Math.abs(H/mean*100-depth)<=.25;if(ratio&&p[4])ok=ok&&Math.abs(L/W-ratio)<=.006;return ok}
function repairMeas(m,depth,ratio){if(!m||(!depth&&!ratio)||measFits(m,depth,ratio)!==false)return m;
 const hits=new Set();for(let i=0;i<m.length;i++){for(const alt of (MEASDIG[m[i]]||'')){const c=m.slice(0,i)+alt+m.slice(i+1);if(measFits(c,depth,ratio))hits.add(c)}}
 return hits.size==1?[...hits][0]:m}
async function readStone(file,log){const w=await ocrEngine(),bmp=await createImageBitmap(file),W=bmp.width,H=bmp.height;
 // first look at the whole picture to find the table row and the heading under it
 const k1=Math.min(3,Math.max(1.5,2400/W));log&&log('Finding the details…');
 const d1=await readArea(w,bmp,0,0,W,H,k1,6),lines=d1.lines.map(l=>({t:l.text,y0:l.bbox.y0/k1,y1:l.bbox.y1/k1,x0:l.bbox.x0/k1}));
 const hi=lines.findIndex(l=>/seller|diamond\s*id|measurements/i.test(l.t)&&/status|shape|clarity|location|diamond/i.test(l.t));
 if(hi<0)return {error:'No diamond table found'};
 const hd=lines[hi],cand=lines.slice(hi+1,hi+4);let row=cand[0];if(!row)return {error:'No diamond row found'};
 const head=lines.slice(hi+2,hi+5).find(l=>/\bct\b/i.test(l.t)&&(l.t.match(/,/g)||[]).length>=2);
 const pad=4;let r={};
 log&&log('Reading the row…');
 if(head&&head.y0-hd.y1>12)cand.push({y0:hd.y1,y1:head.y0});for(const c of cand){const rd=await readArea(w,bmp,0,Math.max(0,c.y0-pad),W,(c.y1-c.y0)+pad*2,4,7),pr=parseRow(rd.text);if(pr.id||pr.total){r=pr;row=c;break}}
 let h={};if(head){const hh=await readArea(w,bmp,0,Math.max(0,head.y0-pad),W,(head.y1-head.y0)+pad*2,4,7);h=parseHead(hh.text)}
 log&&log('Reading the report…');
 const top=head?head.y1:row.y1,mid=await readArea(w,bmp,W*.2,top,W*.55,H-top,4,6),rt=await readArea(w,bmp,W*.72,top,W*.28,H-top,4,6),d=parseDetail(mid.text+'\n'+rt.text);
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
 const bad=[];if(!out.id)bad.push('ID');if(!out.carat||out.carat>20)bad.push('Carat');if(!/^[D-Z]$/.test(out.colour||''))bad.push('Colour');if(!CLAR.includes(out.clarity))bad.push('Clarity');if(!out.total)bad.push('Total');if(!MEAS.test(out.meas||''))bad.push('Measurements');if(!out.depth)bad.push('Depth');if(MEAS.test(out.meas||'')&&out.depth&&measFits(out.meas,out.depth,out.ratio)===false)bad.push('Measurements do not match depth');if(r.id&&d.lot&&r.id!==d.lot)bad.push('ID differs from lot');if(!out.report)bad.push('Report no');if(clash)bad.push('Clarity differs between readings');if(out.disc!==undefined&&out.disc!==''&&out.disc>-10)bad.push('Discount');
 out.check=bad.join(', ');return out}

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
const STONE_COLS=[{h:'#',k:'n',w:5},{h:'Diamond ID',k:'id',w:13},{h:'Seller',k:'seller',w:16},{h:'Shape',k:'shape',w:10},{h:'Carat',k:'carat',w:8,n:1},{h:'Colour',k:'colour',w:8},{h:'Clarity',k:'clarity',w:8},{h:'Cut',k:'cut',w:6},{h:'Polish',k:'pol',w:7},{h:'Symmetry',k:'sym',w:9},{h:'Fluor.',k:'fluo',w:7},{h:'Lab',k:'lab',w:6},{h:'Report no',k:'report',w:13},{h:'Measurements',k:'meas',w:17},{h:'Depth %',k:'depth',w:9,n:1},{h:'Table %',k:'table',w:9,n:1},{h:'Pavilion',k:'pavilion',w:14},{h:'Girdle',k:'girdle',w:22},{h:'Eye clean',k:'eye',w:10},{h:'Inclusions',k:'incl',w:18},{h:'Status',k:'status',w:22},{h:'Ratio',k:'ratio',w:7,n:1},{h:'Disc % to Rap',k:'disc',w:13,n:1},{h:'Total $',k:'total',w:11,n:1},{h:'$ per ct',k:'ppc',w:11,n:1},{h:'Location',k:'location',w:18},{h:'Stock #',k:'stock',w:16},{h:'Report date',k:'reportDate',w:12},{h:'Last update',k:'updated',w:12},{h:'Phone',k:'phone',w:16},{h:'Photo',k:'file',w:22},{h:'Check',k:'check',w:26}];
async function stonesRun(){const rows=[];
 for(const [i,f] of files.entries()){const log=m=>$('msg').textContent=`Picture ${i+1} of ${files.length}: ${m}`;log('starting…');
  let r;try{r=await readStone(f,log)}catch(e){r={error:e.message}}
  rows.push({...r,n:i+1,file:f.name,check:r.error||r.check})}
 return [named(xlsx(STONE_COLS,rows),'diamond-details_'+today('-')+'.xlsx')]}

Object.assign(tools,{'Diamond details to Excel':{accept:'image/*',opts:'<p class="hint">Add many listing screenshots. Each one becomes a row in an Excel sheet: ID, shape, carat, colour, clarity, grades, report no, measurements, depth, table, price and more. Rows marked <b>Check</b> need a quick look. Works offline.</p>',init:()=>{if(navigator.onLine)for(const u of ['tesseract.min.js','tess-worker.min.js','tess-core.wasm.js','tess-core-simd.wasm.js','eng.traineddata.gz'])fetch(u).catch(()=>{})},run:stonesRun}});
Object.assign(info,{'Diamond details to Excel':['gem','Listing screenshots to an Excel sheet']});
renderHome();
