// Add commas to a list: paste lines, get the same lines with a comma at the end of each
(()=>{
const NAME='Add commas to list';
const conv=(t,one,rem)=>{let out;if(rem)out=t.split(/\r?\n/).flatMap(l=>{l=l.trim();if(!l)return[''];return l.split(/\s*[,;]\s+|\s*[,;]+$/).map(x=>x.trim()).filter(Boolean)});else out=t.split(/\r?\n/).map(l=>l.trim()).map(l=>l?l.replace(/[,;]+$/,'')+',':'');return one?out.filter(Boolean).join(' '):out.join('\n')};
Object.assign(tools,{[NAME]:{accept:'',nofile:true,run:async()=>{throw new Error('Nothing to start. The result updates as you type.')},
 opts:'<div class="cm"><label>What to do<select id="cmode"><option value="">Add commas at the end</option><option value="1">Remove commas</option></select></label><label>Paste your list (one item on each line)<textarea id="cin" rows="8" placeholder="167146166&#10;184881647&#10;185336978" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:100%;font:inherit;text-align:left"></textarea></label>'+
 '<div class="row2" style="display:flex;gap:8px;margin:8px 0"><button type="button" id="cpaste" style="width:auto;min-height:0;flex:1">Paste</button><button type="button" id="cclr" style="width:auto;min-height:0;flex:1">Clear</button></div>'+
 '<label>Layout<select id="cone"><option value="">Same lines</option><option value="1">All in one line</option></select></label>'+
 '<label><span id="clab">Result</span><textarea id="cout" rows="8" readonly style="width:100%;font:inherit;text-align:left"></textarea></label>'+
 '<div class="row2" style="display:flex;gap:8px;margin:8px 0"><button type="button" id="clcopy" style="width:auto;min-height:0;flex:1;font-weight:700">Copy result</button></div></div>',
 init(){const $i=$('cin'),$o=$('cout'),upd=()=>{const n=$i.value.split(/\r?\n/).filter(l=>l.trim()).length;$o.value=conv($i.value,$('cone').value,$('cmode').value);$('clab').textContent='Result'+(n?` · ${n} item${n==1?'':'s'}`:'')};
  $i.oninput=upd;$('cone').onchange=upd;$('cmode').onchange=upd;
  $('cclr').onclick=()=>{$i.value='';upd();$i.focus()};
  $('cpaste').onclick=async()=>{try{$i.value=await navigator.clipboard.readText();upd()}catch(e){$i.focus()}};
  $('clcopy').onclick=async()=>{const b=$('clcopy'),t=$o.value;if(!t)return;let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch(e){$o.select();try{ok=document.execCommand('copy')}catch(_){}}
   b.textContent=ok?'Copied':'Press and hold the result to copy';setTimeout(()=>b.textContent='Copy result',1800)};
  upd()}}});
Object.assign(info,{[NAME]:['edit','Add or remove commas in a list']});
const o=openTool;openTool=nm=>{o(nm);if(nm==NAME){$('run').style.display='none';$('msg').style.display='none'}};
renderHome()})();
