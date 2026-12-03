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
 return [await pdfFile(d,base(files[0])+'-scan.pdf')]}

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
function mark(){const m=$('sigmark');if(!m)return;m.hidden=!sig;if(!sig)return;
 m.src=knockout(sig).toDataURL();Object.assign(m.style,{left:spot.x*100+'%',top:spot.y*100+'%',width:$('sgs').value+'%'})}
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
   try{await (await caches.open('batkit-private')).put(SIG,new Response(await blob(sig,'image/png')))}catch(x){}
   $('msg').textContent='Saved on this device. Tap the page to place it.'}catch(x){$('msg').textContent=x.message}};
 $('sgforget').onclick=async()=>{sig=null;reset();mark();try{await (await caches.open('batkit-private')).delete(SIG)}catch(e){}$('msg').textContent='Signature removed from this device.'};
 $('sgs').oninput=$('sgw').onchange=()=>{reset();mark()};$('sgp').onchange=()=>{reset();thumbs()};
 mark()}
async function signRun(){if(!sig)throw Error('Add your signature or stamp picture first.');
 const d=await open(files[0]),png=await d.embedPng(await toBytes(knockout(sig),'image/png')),all=d.getPages(),which=$('sgp').value;
 for(const p of which=='all'?all:[all[(+which||all.length)-1]]){const v=view(p),w=v.W*$('sgs').value/100,h=w*sig.height/sig.width;
  p.drawImage(png,{...v.at(spot.x*v.W-w/2,v.H-spot.y*v.H-h/2),width:w,height:h})}
 return [await pdfFile(d,base(files[0])+'-signed.pdf')]}

/* ---------- Page numbers ---------- */
async function numberRun(){const d=await open(files[0]),font=await d.embedFont(PDFLib.StandardFonts.Helvetica),all=d.getPages();
 const start=Math.max(1,Math.floor(+$('pnstart').value)||1),last=start+all.length-1;
 all.forEach((p,i)=>{const v=view(p),text=$('pnf').value=='of'?`Page ${start+i} of ${last}`:String(start+i),size=11,w=font.widthOfTextAtSize(text,size),pos=$('pnp').value;
  const x=pos=='right'?v.W-w-28:(v.W-w)/2,y=pos=='top'?v.H-28:20;
  p.drawRectangle({...v.at(x-3,y-3),width:w+6,height:size+4,color:PDFLib.rgb(1,1,1),opacity:.8});
  p.drawText(text,{...v.at(x,y),size,font,color:PDFLib.rgb(0,0,0)})});
 return [await pdfFile(d,base(files[0])+'-numbered.pdf')]}

Object.assign(tools,{
 'Scan to PDF':{accept:'image/*',preview:scanPreview,run:scanRun,opts:'<label>Look<select id="scm"><option value="bw">Black and white</option><option value="grey">Grey</option><option value="colour">Colour</option></select></label><p>Take or choose photos, then drag the corners to crop. Crop is a rectangle; it does not straighten a tilted photo.</p><div id="scans"></div>'},
 'Sign or stamp':{accept:'application/pdf',one:true,preview:signDraw,init:signInit,run:signRun,opts:'<div class="row"><label>Signature / stamp picture<input type="file" id="sgf" accept="image/*"></label><button id="sgforget">Forget it</button></div><label class="check"><input type="checkbox" id="sgw" checked>Remove white background</label><label>Size<input type="range" id="sgs" min="8" max="70" value="25"></label><label>Page<select id="sgp"></select></label><div class="stage" id="sgstage"></div>'},
 'Page numbers':{accept:'application/pdf',one:true,run:numberRun,opts:'<label>Style<select id="pnf"><option value="n">1</option><option value="of">Page 1 of 10</option></select></label><label>Position<select id="pnp"><option value="bottom">Bottom centre</option><option value="right">Bottom right</option><option value="top">Top centre</option></select></label><label>Start at<input id="pnstart" inputmode="numeric" value="1"></label>'}
});
Object.assign(info,{'Scan to PDF':['📷','Photos to clean pages'],'Sign or stamp':['✍️','Add signature to PDF'],'Page numbers':['🔢','Number every page']});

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
