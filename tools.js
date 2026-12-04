// Scan to PDF, Sign / stamp PDF, Page numbers
(()=>{
// visual position (from bottom-left, as the page is seen) -> PDF page position, allowing for rotation and crop box
function view(p){const box=p.getCropBox(),{width,height}=box,turn=((p.getRotation().angle%360)+360)%360;
 const [W,H]=turn%180?[height,width]:[width,height];
 const at=(x,y)=>{const [px,py]={0:[x,y],90:[width-y,x],180:[width-x,height-y],270:[y,height-x]}[turn];return {x:box.x+px,y:box.y+py,rotate:PDFLib.degrees(turn)}};
 return {W,H,at}}
const toBytes=async(c,type,q)=>(await blob(c,type,q)).arrayBuffer();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};

/* ---------- Scan to PDF ---------- */
const scans=new WeakMap(); // file -> {turn, crop:[x0,y0,x1,y1] as fractions}
const state=f=>scans.get(f)||scans.set(f,{turn:0,crop:[0,0,1,1]}).get(f);
async function turned(f,turn,max){const i=await load(f),k=Math.min(1,max/Math.max(i.width,i.height)),w=i.width*k,h=i.height*k;
 const c=canvas(turn%180?h:w,turn%180?w:h),x=c.getContext('2d');
 x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.translate(c.width/2,c.height/2);x.rotate(turn*Math.PI/180);x.drawImage(i,-w/2,-h/2,w,h);return c}
// black and white using the local average, so shadows on a photo do not turn into black patches
function clean(c,mode){if(mode=='colour')return c;
 const x=c.getContext('2d'),w=c.width,h=c.height,img=x.getImageData(0,0,w,h),d=img.data,g=new Uint8Array(w*h);
 for(let i=0;i<g.length;i++)g[i]=(d[i*4]*299+d[i*4+1]*587+d[i*4+2]*114)/1000;
 let out=g;
 if(mode=='bw'){const S=new Float64Array((w+1)*(h+1));
  for(let y=0;y<h;y++){let row=0;for(let i=0;i<w;i++){row+=g[y*w+i];S[(y+1)*(w+1)+i+1]=S[y*(w+1)+i+1]+row}}
  const r=Math.max(8,Math.round(Math.max(w,h)/60));out=new Uint8Array(w*h);
  for(let y=0;y<h;y++){const a=Math.max(0,y-r),b=Math.min(h,y+r+1);
   for(let i=0;i<w;i++){const l=Math.max(0,i-r),rt=Math.min(w,i+r+1);
    const mean=(S[b*(w+1)+rt]-S[a*(w+1)+rt]-S[b*(w+1)+l]+S[a*(w+1)+l])/((b-a)*(rt-l));
    out[y*w+i]=g[y*w+i]<mean*.88?0:255}}}
 for(let i=0;i<out.length;i++)d[i*4]=d[i*4+1]=d[i*4+2]=out[i];
 x.putImageData(img,0,0);return c}
async function scanPreview(mine){const box=$('scans');box.innerHTML='';
 for(const [n,f] of files.entries()){const s=state(f);let c;
  try{c=await turned(f,s.turn,900)}catch(e){if(mine==job)$('msg').textContent=e.message;continue}
  if(mine!=job)return;
  const stage=document.createElement('div'),crop=document.createElement('div'),turn=document.createElement('button');
  stage.className='stage scan';crop.className='crop';crop.innerHTML='<i></i><i></i><i></i><i></i>';
  const place=()=>{const [a,b,cx,d]=s.crop;Object.assign(crop.style,{left:a*100+'%',top:b*100+'%',width:(cx-a)*100+'%',height:(d-b)*100+'%'})};place();
  [...crop.children].forEach((h,k)=>{h.onpointerdown=e=>{e.preventDefault();h.setPointerCapture(e.pointerId);reset();
   h.onpointermove=ev=>{const r=c.getBoundingClientRect(),x=clamp((ev.clientX-r.left)/r.width,0,1),y=clamp((ev.clientY-r.top)/r.height,0,1),q=s.crop;
    if(k%2)q[2]=Math.max(x,q[0]+.1);else q[0]=Math.min(x,q[2]-.1);if(k>1)q[3]=Math.max(y,q[1]+.1);else q[1]=Math.min(y,q[3]-.1);place()};
   h.onpointerup=h.onpointercancel=()=>h.onpointermove=null}});
  stage.append(c,crop);turn.textContent=`⟳ Rotate page ${n+1}`;turn.onclick=()=>{s.turn=(s.turn+90)%360;s.crop=[0,0,1,1];reset();thumbs()};
  const wrap=document.createElement('div');wrap.className='scanbox';wrap.append(stage,turn);box.append(wrap)}}
async function scanRun(){const d=await PDFLib.PDFDocument.create(),mode=$('scm').value;
 for(const [n,f] of files.entries()){$('msg').textContent=`Page ${n+1} of ${files.length}…`;
  const s=state(f),src=await turned(f,s.turn,2200),[a,b,cx,dd]=s.crop;
  const c=canvas((cx-a)*src.width,(dd-b)*src.height);c.getContext('2d').drawImage(src,a*src.width,b*src.height,c.width,c.height,0,0,c.width,c.height);
  clean(c,mode);
  const bytes=await toBytes(c,mode=='bw'?'image/png':'image/jpeg',.85),im=mode=='bw'?await d.embedPng(bytes):await d.embedJpg(bytes);
  // A4 page, turned to suit the picture
  const [W,H]=c.width>c.height?[842,595]:[595,842],k=Math.min(W/c.width,H/c.height),w=c.width*k,h=c.height*k;
  d.addPage([W,H]).drawImage(im,{x:(W-w)/2,y:(H-h)/2,width:w,height:h})}
 return [await pdfFile(d,base(files[0])+'.pdf')]}

/* ---------- Sign / stamp ---------- */
let sig=null,spot={x:.75,y:.85},shown=1; // sig: canvas, kept only on this device
const SIG='my-signature.png';
async function sigFrom(src){const i=await load(src),k=Math.min(1,1200/Math.max(i.width,i.height)),c=canvas(i.width*k,i.height*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);return c}
// drop the white paper behind a photographed signature
function knockout(src){const c=canvas(src.width,src.height),x=c.getContext('2d');x.drawImage(src,0,0);
 if(!$('sgw').checked)return c;
 const img=x.getImageData(0,0,c.width,c.height),d=img.data;
 for(let i=0;i<d.length;i+=4){const l=(d[i]*299+d[i+1]*587+d[i+2]*114)/1000;if(l>170)d[i+3]=0;else if(l>130)d[i+3]=d[i+3]*(170-l)/40}
 x.putImageData(img,0,0);return c}
// size follows the longer side, so turning the signature does not make it bigger or smaller
const sigWidth=()=>$('sgs').value*Math.min(1,sig.width/sig.height);
async function keepSig(){try{await (await caches.open('batkit-private')).put(SIG,new Response(await blob(sig,'image/png')))}catch(e){}}
function turnSig(){if(!sig)return $('msg').textContent='Add your signature or stamp picture first.';
 const c=canvas(sig.height,sig.width),x=c.getContext('2d');x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(sig,0,0);sig=c;reset();mark();keepSig()}
function mark(){const m=$('sigmark');if(!m)return;m.hidden=!sig;if(!sig)return;
 m.src=knockout(sig).toDataURL();Object.assign(m.style,{left:spot.x*100+'%',top:spot.y*100+'%',width:sigWidth()+'%'})}
async function signDraw(mine){const stage=$('sgstage');stage.innerHTML='';if(!files[0])return;
 try{await need();const d=await pdfjsLib.getDocument({data:await files[0].arrayBuffer(),isEvalSupported:false}).promise;
  if(mine!=job)return d.destroy();
  const sel=$('sgp');if(sel.options.length!=d.numPages+1||sel.dataset.of!=files[0].name){sel.innerHTML='';sel.dataset.of=files[0].name;
   for(let n=1;n<=d.numPages;n++)sel.add(new Option('Page '+n,n));sel.add(new Option('Every page','all'));sel.value=String(d.numPages)}
  shown=sel.value=='all'?1:+sel.value;
  const p=await d.getPage(shown),v=p.getViewport({scale:800/p.getViewport({scale:1}).width}),c=canvas(v.width,v.height);
  await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;await d.destroy();if(mine!=job)return;
  const m=new Image;m.id='sigmark';stage.innerHTML='';stage.append(c,m);mark();
  c.onclick=e=>{const r=c.getBoundingClientRect();spot={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};reset();mark()};
  $('msg').textContent=sig?'Tap the page where the signature should go.':'Now add your signature or stamp picture.'}
 catch(e){if(mine==job&&!showLocked(files[0],e))$('msg').textContent='Cannot open this PDF. It may be damaged.'}}
async function signInit(){
 try{const r=await (await caches.open('batkit-private')).match(SIG);if(r)sig=await sigFrom(await r.blob())}catch(e){}
 $('sgf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{sig=await sigFrom(f);reset();mark();
   await keepSig();
   $('msg').textContent='Saved on this device. Tap the page to place it.'}catch(x){$('msg').textContent=x.message}};
 $('sgturn').onclick=turnSig;
 $('sgforget').onclick=async()=>{sig=null;reset();mark();try{await (await caches.open('batkit-private')).delete(SIG)}catch(e){}$('msg').textContent='Signature removed from this device.'};
 $('sgs').oninput=$('sgw').onchange=()=>{reset();mark()};$('sgp').onchange=()=>{reset();thumbs()};
 mark()}
async function signRun(){if(!sig)throw Error('Add your signature or stamp picture first.');
 const d=await open(files[0]),png=await d.embedPng(await toBytes(knockout(sig),'image/png')),all=d.getPages(),which=$('sgp').value;
 for(const p of which=='all'?all:[all[(+which||all.length)-1]]){const v=view(p),w=v.W*sigWidth()/100,h=w*sig.height/sig.width;
  p.drawImage(png,{...v.at(spot.x*v.W-w/2,v.H-spot.y*v.H-h/2),width:w,height:h})}
 return [await pdfFile(d,base(files[0])+'-signed.pdf')]}

/* ---------- Page numbers ---------- */
// one set of sums for the preview and the saved file, so they always agree
const NSIZE=11,POS={bottom:['c','b'],left:['l','b'],right:['r','b'],top:['c','t'],topleft:['l','t'],topright:['r','t']};
const numStart=()=>Math.max(1,Math.floor(+$('pnstart').value)||1);
const numText=(i,count)=>$('pnf').value=='of'?`Page ${numStart()+i} of ${numStart()+count-1}`:String(numStart()+i);
function numSpot(W,H,w){const [h,v]=POS[$('pnp').value]||POS.bottom;return {x:h=='l'?28:h=='r'?W-w-28:(W-w)/2,y:v=='t'?H-28:20}}
async function numberRun(){const d=await open(files[0]),font=await d.embedFont(PDFLib.StandardFonts.Helvetica),all=d.getPages();
 all.forEach((p,i)=>{const v=view(p),text=numText(i,all.length),w=font.widthOfTextAtSize(text,NSIZE),{x,y}=numSpot(v.W,v.H,w);
  p.drawRectangle({...v.at(x-3,y-3),width:w+6,height:NSIZE+4,color:PDFLib.rgb(1,1,1),opacity:.8});
  p.drawText(text,{...v.at(x,y),size:NSIZE,font,color:PDFLib.rgb(0,0,0)})});
 return [await pdfFile(d,base(files[0])+'-numbered.pdf')]}
let numPage=null; // the first page as a picture, with the page count
function numShow(){const c=$('pncanvas');if(!c||!numPage)return;const {img,W,H,count}=numPage,k=img.width/W,x=c.getContext('2d');
 x.drawImage(img,0,0);x.font=`${NSIZE*k}px Helvetica,Arial,sans-serif`;x.textBaseline='alphabetic';
 const text=numText(0,count),w=x.measureText(text).width/k,at=numSpot(W,H,w);
 x.fillStyle='rgba(255,255,255,.8)';x.fillRect((at.x-3)*k,(H-at.y-NSIZE-1)*k,(w+6)*k,(NSIZE+4)*k);
 x.fillStyle='#000';x.fillText(text,at.x*k,(H-at.y)*k);
 // a ring on the preview only, because the number itself is small
 x.strokeStyle='#14958a';x.lineWidth=2*k;x.strokeRect((at.x-7)*k,(H-at.y-NSIZE-5)*k,(w+14)*k,(NSIZE+12)*k)}
async function numberDraw(mine){const stage=$('pnstage');stage.innerHTML='';numPage=null;if(!files[0])return;
 try{await need();const d=await pdfjsLib.getDocument({data:await files[0].arrayBuffer(),isEvalSupported:false}).promise;
  if(mine!=job)return d.destroy();
  const p=await d.getPage(1),one=p.getViewport({scale:1}),v=p.getViewport({scale:1000/one.width}),img=canvas(v.width,v.height),count=d.numPages;
  await p.render({canvasContext:img.getContext('2d'),viewport:v}).promise;await d.destroy();if(mine!=job)return;
  numPage={img,W:one.width,H:one.height,count};const c=canvas(img.width,img.height);c.id='pncanvas';stage.innerHTML='';stage.append(c);numShow()}
 catch(e){if(mine==job&&!showLocked(files[0],e))$('msg').textContent='Cannot open this PDF. It may be damaged.'}}
function numberInit(){for(const id of ['pnf','pnp','pnstart'])$(id).oninput=$(id).onchange=()=>{reset();numShow()}}

/* ---------- Edit PDF ---------- */
// marks are kept per page as fractions of the page as seen on screen, so they land in the same place at any size
let edit={file:null,marks:[],page:1,mode:'text',width:595};
const EDITS=[['text','Text'],['white','White-out'],['hi','Highlight'],['tick','✓'],['cross','✗']];
function paint(c,marks){const x=c.getContext('2d'),W=c.width,H=c.height;
 for(const m of marks){
  if(m.type=='white'||m.type=='hi'){x.fillStyle=m.type=='white'?'#fff':'rgba(255,225,0,.4)';x.fillRect(m.x*W,m.y*H,m.w*W,m.h*H);continue}
  x.fillStyle='#000';x.font=`${m.size*W}px Helvetica,Arial,sans-serif`;x.textBaseline='middle';x.textAlign=m.type=='text'?'left':'center';
  x.fillText(m.type=='text'?m.text:m.type=='tick'?'✓':'✗',m.x*W,m.y*H)}}
const onPage=n=>edit.marks.filter(m=>m.page==n);
function redraw(draft){const c=$('edmarks');if(!c)return;c.getContext('2d').clearRect(0,0,c.width,c.height);paint(c,draft?[...onPage(edit.page),draft]:onPage(edit.page))}
async function editDraw(mine){const stage=$('edstage'),sel=$('edp');stage.innerHTML='';
 if(edit.file!==files[0]){edit.file=files[0];edit.marks=[];edit.page=1;sel.innerHTML=''}
 if(!files[0])return;
 try{await need();const d=await pdfjsLib.getDocument({data:await files[0].arrayBuffer(),isEvalSupported:false}).promise;
  if(mine!=job)return d.destroy();
  if(sel.options.length!=d.numPages){sel.innerHTML='';for(let n=1;n<=d.numPages;n++)sel.add(new Option(`Page ${n} of ${d.numPages}`,n))}
  sel.value=edit.page;
  const p=await d.getPage(edit.page),one=p.getViewport({scale:1}),v=p.getViewport({scale:1000/one.width}),c=canvas(v.width,v.height),top=canvas(v.width,v.height);
  await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;await d.destroy();if(mine!=job)return;
  edit.width=one.width;top.id='edmarks';stage.innerHTML='';stage.append(c,top);redraw();
  const at=e=>{const r=top.getBoundingClientRect();return {x:clamp((e.clientX-r.left)/r.width,0,1),y:clamp((e.clientY-r.top)/r.height,0,1)}};
  const add=m=>{edit.marks.push({page:edit.page,...m});reset();redraw()};
  let from=null;
  const box=e=>{const b=at(e);return {page:edit.page,type:edit.mode,x:Math.min(from.x,b.x),y:Math.min(from.y,b.y),w:Math.abs(b.x-from.x),h:Math.abs(b.y-from.y)}};
  top.onpointerdown=e=>{e.preventDefault();from=at(e);top.setPointerCapture(e.pointerId)};
  top.onpointermove=e=>{if(from&&(edit.mode=='white'||edit.mode=='hi'))redraw(box(e))};
  top.onpointercancel=()=>{from=null;redraw()};
  top.onpointerup=e=>{if(!from)return;const mode=edit.mode;
   if(mode=='white'||mode=='hi'){const m=box(e);if(m.w>.005&&m.h>.003)add(m);else redraw()}
   else if(mode=='text'){const text=$('edt').value.trim();if(text)add({type:mode,...at(e),text,size:+$('eds').value/edit.width});else $('msg').textContent='Type the text first, then tap the page.'}
   else add({type:mode,...at(e),size:+$('eds').value*1.4/edit.width});
   from=null}}
 catch(e){if(mine==job&&!showLocked(files[0],e))$('msg').textContent='Cannot open this PDF. It may be damaged.'}}
function editInit(){edit.file=null;edit.marks=[];edit.mode='text';
 const bar=$('edmodes');
 for(const [mode,label] of EDITS){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.mode=mode;
  b.onclick=()=>{edit.mode=mode;for(const o of bar.children)o.classList.toggle('on',o==b);$('edt').hidden=mode!='text'};bar.append(b)}
 bar.firstChild.classList.add('on');
 $('edundo').onclick=()=>{const m=edit.marks.pop();if(!m)return;reset();if(m.page!=edit.page){edit.page=m.page;thumbs()}else redraw()};
 $('edp').onchange=()=>{edit.page=+$('edp').value;reset();thumbs()}}
async function editRun(){if(!edit.marks.length)throw Error('Add something to the page first.');
 const doc=await open(files[0]);let result=doc;
 // a covered page is turned into a picture, so what is underneath cannot be copied out of the new file
 const flat=new Set($('edf').checked?edit.marks.filter(m=>m.type=='white').map(m=>m.page):[]);
 if(flat.size){const view=await pdfjsLib.getDocument({data:await files[0].arrayBuffer(),isEvalSupported:false}).promise,out=await PDFLib.PDFDocument.create();result=out;
  try{for(let n=1;n<=view.numPages;n++){
    if(!flat.has(n)){out.addPage((await out.copyPages(doc,[n-1]))[0]);continue}
    const p=await view.getPage(n),one=p.getViewport({scale:1}),v=p.getViewport({scale:Math.min(2.5,2600/Math.max(one.width,one.height))}),c=canvas(v.width,v.height);
    await p.render({canvasContext:c.getContext('2d'),viewport:v,intent:'print'}).promise;paint(c,onPage(n));
    const jpg=await out.embedJpg(await toBytes(c,'image/jpeg',.9));out.addPage([one.width,one.height]).drawImage(jpg,{x:0,y:0,width:one.width,height:one.height})}}
  finally{await view.destroy()}}
 const pages=result.getPages();
 for(const [i,p] of pages.entries()){const marks=onPage(i+1);if(!marks.length||flat.has(i+1))continue;
  const crop=p.getCropBox(),{width,height}=crop,turn=((p.getRotation().angle%360)+360)%360,side=turn%180?[height,width]:[width,height];
  const k=Math.min(3,3000/Math.max(...side)),c=canvas(side[0]*k,side[1]*k);paint(c,marks);
  const png=await result.embedPng(await toBytes(c,'image/png')),at={0:[0,0],90:[width,0],180:[width,height],270:[0,height]}[turn];
  p.drawImage(png,{x:crop.x+at[0],y:crop.y+at[1],width:side[0],height:side[1],rotate:PDFLib.degrees(turn)})}
 return [await pdfFile(result,base(files[0])+'-edited.pdf')]}

Object.assign(tools,{
 'Edit PDF':{accept:'application/pdf',one:true,preview:editDraw,init:editInit,run:editRun,opts:'<div id="edmodes"></div><input id="edt" placeholder="Text to add, then tap the page" autocomplete="off"><div class="two"><label>Size<select id="eds"><option value="9">Small</option><option value="12" selected>Medium</option><option value="18">Large</option></select></label><label>Page<select id="edp"></select></label></div><div id="edstage" class="stage"></div><button type="button" id="edundo">↶ Undo</button><label class="check"><input type="checkbox" id="edf" checked>Make white-out permanent (page becomes a picture)</label>'},
 'Photos to PDF':{accept:'image/*',preview:scanPreview,run:scanRun,opts:'<label>Look<select id="scm"><option value="colour">Original colour</option><option value="bw">Black and white scan</option><option value="grey">Grey</option></select></label><p>Take or choose photos, then drag the corners to crop. Crop is a rectangle; it does not straighten a tilted photo.</p><div id="scans"></div>'},
 'Sign or stamp':{accept:'application/pdf',one:true,preview:signDraw,init:signInit,run:signRun,opts:'<div class="row"><label>Signature / stamp picture<input type="file" id="sgf" accept="image/*"></label><button id="sgforget">Forget it</button></div><button type="button" id="sgturn">⟳ Rotate signature</button><label class="check"><input type="checkbox" id="sgw" checked>Remove white background</label><label>Size<input type="range" id="sgs" min="8" max="70" value="25"></label><label>Page<select id="sgp"></select></label><div class="stage" id="sgstage"></div>'},
 'Page numbers':{accept:'application/pdf',one:true,preview:numberDraw,init:numberInit,run:numberRun,opts:'<label>Style<select id="pnf"><option value="n">1</option><option value="of">Page 1 of 10</option></select></label><label>Position<select id="pnp"><option value="bottom">Bottom centre</option><option value="left">Bottom left</option><option value="right">Bottom right</option><option value="top">Top centre</option><option value="topleft">Top left</option><option value="topright">Top right</option></select></label><label>Start at<input id="pnstart" inputmode="numeric" value="1"></label><div class="stage" id="pnstage"></div>'}
});
Object.assign(info,{'Edit PDF':['edit','Text, white-out, ticks'],'Photos to PDF':['photo','Join or scan photos'],'Sign or stamp':['sign','Add signature to PDF'],'Page numbers':['number','Number every page']});

const plain=openTool;
openTool=name=>{plain(name);tools[name].init?.()};

const filter=()=>{const q=$('search').value.trim().toLowerCase();for(const w of document.querySelectorAll('#home .wrap'))w.hidden=!w.textContent.toLowerCase().includes(q)};
$('search').oninput=filter;
$('search').onkeydown=e=>{if(e.key=='Enter')document.querySelector('#home .wrap:not([hidden]) .card')?.click()};
const home=renderHome;
renderHome=()=>{home();filter()};
const showSearch=()=>$('search').hidden=!$('tool').hidden;
new MutationObserver(showSearch).observe($('tool'),{attributes:true,attributeFilter:['hidden']});
addEventListener('keydown',e=>{if(/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName))return;
 if(e.key=='/'&&!$('files').hidden&&$('tool').hidden){e.preventDefault();$('search').focus()}
 if(e.key=='Escape'&&!$('tool').hidden&&!$('back').disabled)$('back').click()});
renderHome();
})();
