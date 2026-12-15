/* MIT — Game Behavior Analyzer editor and frame evidence explorer. */
import {makeBehavior} from './behavior-core.mjs?v=0.29.0';
import {sha256} from './runtime-analysis.mjs?v=0.8.0';
export function mountBehavior({S,E,V,B,A,Demo,R,getSource,loadDemo,download,status,onChange=()=>{}}){
 const C=makeBehavior({S,E,V,B,A,Demo,R}),$=id=>document.getElementById(id);
 let epoch=0,hash=null,selected=0,result=null,running=false,page=0,visible=false;
 const note=(s,bad=false)=>{$('bfStatus').textContent=s;$('bfStatus').classList.toggle('error',bad);};
 const p=()=>getSource($('bfSource').value).project,config=()=>p().behaviorCompare;
 const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=String(t);return e;};
 function options(id,values,value){const q=$(id);q.replaceChildren(...values.map(([k,t])=>{const o=el('option',t);o.value=String(k);return o;}));if(values.some(([k])=>String(k)===String(value)))q.value=String(value);else if(values.length)q.value=String(values[0][0]);}
 function row(parent,cells,click){const tr=el('tr');for(const c of cells)tr.append(el('td',c??'—'));if(click){tr.addEventListener('click',click);tr.tabIndex=0;tr.addEventListener('keydown',e=>{if(e.key==='Enter')click();});}$(parent).append(tr);}
 const bound=()=>hash&&config()?.romSha256===hash;
 function controls(){
  const active=!!bound(),count=active?config().mappings.length:0;
  for(const id of ['bfMapSelect','bfName','bfAddr','bfFormat','bfTarget','bfLevel','bfObject','bfScale','bfOffset','bfTolerance','bfWarm','bfScript','bfSaveScript'])$(id).disabled=running||!active;
  $('bfAdd').disabled=running||!active||count>=B.MAX_FIELDS;$('bfApply').disabled=$('bfDelete').disabled=running||!count;
  $('bfRun').disabled=running||!count;$('bfCancel').disabled=!running;$('bfBind').disabled=running||!hash||active;$('bfSource').disabled=$('bfDemo').disabled=running;
 }
 function clearResult(){result=null;$('bfResults').hidden=true;}
 function invalidate(){epoch++;running=false;hash=null;clearResult();controls();}
 function hide(){visible=false;invalidate();}
 function renderObjects(value){const level=Number($('bfLevel').value),o=E.level(p(),level).objects;options('bfObject',o.map((v,i)=>[i,'#'+i+' '+v.type+' ('+v.x+','+v.y+')']),value);$('bfActor').hidden=!$('bfTarget').value.startsWith('actor.');}
 function renderForm(m=B.mapping('field_'+(config()?.mappings.length||0))){
  for(const [id,v] of [['bfName',m.name],['bfAddr',C.hex(m.address)],['bfScale',m.scale],['bfOffset',m.offset],['bfTolerance',m.tolerance]])$(id).value=String(v);
  options('bfFormat',B.FORMATS.map(v=>[v,v]),m.format);options('bfTarget',B.TARGETS.map(v=>[v,v]),m.target);options('bfLevel',p().levels.map((l,i)=>[i,'#'+i+' '+l.name]),m.level??0);renderObjects(m.object??0);
 }
 function render(){
  const c=bound()?config():null,maps=c?.mappings||[];selected=Math.min(selected,Math.max(0,maps.length-1));$('bfMapRows').replaceChildren();
  maps.forEach((m,i)=>row('bfMapRows',[m.name,C.hex(m.address),m.format,m.target+(m.level===null?'':' · L'+m.level+' #'+m.object),m.scale+'×raw '+(m.offset>=0?'+':'')+m.offset,m.tolerance],()=>{selected=i;$('bfMapSelect').value=String(i);renderForm(m);}));
  options('bfMapSelect',maps.map((m,i)=>[i,m.name]),selected);renderForm(maps[selected]);
  $('bfWarm').value=String(c?.warmup??8);$('bfScript').value=c?C.formatScript(c.segments):'';$('bfTotal').textContent=c?c.segments.reduce((n,x)=>n+x.frames,0)+' кадров': 'Нет привязки';
  $('bfHash').textContent=hash?'SHA-256 · '+hash+(c?' · привязано':' · привязка отсутствует или не совпадает'):'Нет ROM';controls();
 }
 async function show(){
  visible=true;invalidate();const ticket=epoch,src=getSource($('bfSource').value);
  try{if(!src.bytes){render();note('Откройте собственный ROM или Original Behavior Lab.');return;}note('Проверяю SHA-256 ROM…');const h=await sha256(src.bytes);if(epoch!==ticket||!visible)return;hash=h;render();note(bound()?'Готово к сравнению.':'Привяжите текущую ROM и задайте соответствия RAM.');}catch(e){if(ticket===epoch)note(e.message,true);}
 }
 function update(c){B.validate(c);p().behaviorCompare=c;clearResult();render();onChange();note('Настройки сохранены в проекте.');}
 function form(){const target=$('bfTarget').value,actor=target.startsWith('actor.'),a=$('bfAddr').value.trim().replace(/^\$|^0x/i,'');if(!/^[a-f0-9]{1,4}$/i.test(a))throw Error('Введите RAM hex $0000–$07FF');return {name:$('bfName').value.trim(),address:parseInt(a,16),format:$('bfFormat').value,target,level:actor?Number($('bfLevel').value):null,object:actor&&$('bfObject').value!==''?Number($('bfObject').value):actor?undefined:null,scale:Number($('bfScale').value),offset:Number($('bfOffset').value),tolerance:Number($('bfTolerance').value)};}
 function action(id,fn){$(id).addEventListener('click',async()=>{try{await fn();}catch(e){note(e.message,true);}});}
 action('bfDemo',async()=>{if(!confirm('Открыть оригинальный тестовый ROM и новый проект? Несохранённые изменения будут потеряны.'))return;const ticket=++epoch;const d=await C.demo();if(epoch!==ticket||!visible)return;$('bfSource').value='original';loadDemo(d);});
 action('bfBind',()=>{if(!hash)return;if(config()&&!confirm('Заменить существующую привязку и сценарий?'))return;selected=0;update(B.fresh(hash));});
 $('bfSource').addEventListener('change',show);
 $('bfMapSelect').addEventListener('change',()=>{selected=Number($('bfMapSelect').value);renderForm(config().mappings[selected]);});
 $('bfLevel').addEventListener('change',()=>renderObjects(0));$('bfTarget').addEventListener('change',()=>renderObjects(Number($('bfObject').value)));
 action('bfAdd',()=>{const c=config(),m=form();if(c.mappings.some(x=>x.name===m.name)){let n=c.mappings.length;while(c.mappings.some(x=>x.name==='field_'+n))n++;m.name='field_'+n;}B.validateTargets(p(),{...c,mappings:[m]},E);selected=c.mappings.length;update({...c,mappings:[...c.mappings,m]});});
 action('bfApply',()=>{const c=config(),m=form();B.validateTargets(p(),{...c,mappings:[m]},E);update({...c,mappings:c.mappings.map((x,i)=>i===selected?m:x)});});
 action('bfDelete',()=>{const c=config();update({...c,mappings:c.mappings.filter((_,i)=>i!==selected)});});
 action('bfSaveScript',()=>update({...config(),warmup:Number($('bfWarm').value),segments:C.parseScript($('bfScript').value)}));
 function plot(){
  const r=result.report,i=Number($('bfField').value),xs=r.frames.map(f=>f.samples[i]),canvas=$('bfPlot'),g=canvas.getContext('2d'),w=canvas.width,h=canvas.height,values=xs.flatMap(x=>[x.expected,x.actual]).filter(v=>v!==null),lo=Math.min(...values),hi=Math.max(...values),span=Math.max(1,hi-lo),x=j=>35+j*(w-50)/Math.max(1,xs.length-1),y=v=>h-21-(v-lo)*(h-42)/span;
  g.fillStyle='#0c151e';g.fillRect(0,0,w,h);g.fillStyle='#b5c9d8';g.font='11px monospace';g.fillText(String(hi),2,16);g.fillText(String(lo),2,h-16);g.strokeStyle='#324556';g.beginPath();g.moveTo(35,12);g.lineTo(35,h-21);g.lineTo(w-10,h-21);g.stroke();
  for(const [k,color] of [['expected','#69d9ba'],['actual','#f8c56d']]){g.strokeStyle=color;g.lineWidth=k==='expected'?3:1;g.beginPath();let prev=false;xs.forEach((s,j)=>{if(s[k]===null){prev=false;return;}if(prev)g.lineTo(x(j),y(s[k]));else g.moveTo(x(j),y(s[k]));prev=true;});g.stroke();}
  const f=Number($('bfFrame').value)-1;if(f>=0&&f<xs.length){g.strokeStyle='#7691a8';g.lineWidth=1;g.beginPath();g.moveTo(x(f),12);g.lineTo(x(f),h-21);g.stroke();}
 }
 function evidence(){
  if(!result)return;const r=result.report,i=Number($('bfField').value),m=r.config.mappings[i],a=r.stats[i],f=r.frames[Number($('bfFrame').value)-1]||r.frames[0];
  $('bfWriterRows').replaceChildren();for(const w of [...a.writers].sort((a,b)=>b.count-a.count))row('bfWriterRows',[C.hex(w.pc),C.hex(w.prg,6),w.mnemonic,C.hex(w.opcode,2),C.hex(w.routinePC),C.hex(w.routinePrg,6),w.count]);
  $('bfWriterInfo').textContent=a.writes+' записей CPU · '+a.changedWrites+' изменили байт · '+(a.writes-a.changedWrites)+' без изменения · '+a.writerOverflow+' вне лимита группировки';
  $('bfFrameRows').replaceChildren();const x=f.samples[i];$('bfFrameInfo').textContent='Кадр '+f.frame+' · '+C.scriptName(f.mask)+' · NES '+x.expected+' / Native '+(x.actual??'—')+' · '+(x.match===null?'нет объекта в сцене':x.match?'совпало':'расхождение');
  for(const t of f.writes.filter(w=>w.address>=m.address&&w.address<m.address+B.width(m.format)))row('bfFrameRows',[C.hex(t.address),t.count,t.changed,C.hex(t.first,2),C.hex(t.last,2),C.hex(t.lastWriter.pc),C.hex(t.lastWriter.prg,6),t.lastWriter.mnemonic]);
  $('bfSampleRows').replaceChildren();for(const f of r.frames.slice(page*30,page*30+30)){const x=f.samples[i];row('bfSampleRows',[f.frame,C.scriptName(f.mask),x.raw,x.expected,x.actual,x.delta,x.match===null?'—':x.match?'OK':'Δ',f.events.join(', ')],()=>{$('bfFrame').value=String(f.frame);evidence();});}
  $('bfPage').textContent=(page*30+1)+'–'+Math.min((page+1)*30,r.frames.length)+' / '+r.frames.length;$('bfPrev').disabled=page===0;$('bfNext').disabled=(page+1)*30>=r.frames.length;plot();
 }
 function paint(id,pixels){if(!pixels)return;const c=$(id),g=c.getContext('2d'),im=g.createImageData(c.width,c.height);im.data.set(pixels);g.putImageData(im,0,0);}
 function results(){
  const r=result.report;$('bfResults').hidden=false;$('bfResult').textContent=r.matched+' / '+r.checks+' совпадений · '+r.mismatched+' расхождений · '+r.unavailable+' недоступно · '+r.frames.length+' кадров';
  $('bfStats').replaceChildren();r.stats.forEach((a,i)=>row('bfStats',[a.name,a.matched,a.mismatched,a.unavailable,a.firstMismatch,a.maxAbsDelta,a.changes,a.writes],()=>{$('bfField').value=String(i);page=0;evidence();}));
  paint('bfNes',result.nesPixels);paint('bfNative',result.nativePixels);options('bfField',r.config.mappings.map((m,i)=>[i,m.name]),0);$('bfFrame').max=String(r.frames.length);$('bfFrame').value='1';page=0;evidence();
 }
 action('bfRun',async()=>{
  if(!bound())throw Error('Привяжите ROM');const c=config(),next={...c,warmup:Number($('bfWarm').value),segments:C.parseScript($('bfScript').value)};B.validateTargets(p(),next,E);p().behaviorCompare=next;onChange();clearResult();running=true;controls();
  const ticket=++epoch;try{const src=getSource($('bfSource').value);const data=await C.compare({project:src.project,bytes:src.bytes,source:$('bfSource').value,cancel:()=>ticket!==epoch,onProgress:(n,t)=>{if(ticket===epoch)note('Анализ · '+n+' / '+t+' кадров');}});if(ticket!==epoch)return;result=data;results();note('Сравнение завершено.');status('Game Behavior Analyzer: '+data.report.matched+' / '+data.report.checks);}
  catch(e){if(ticket===epoch)note(e.message,true);}finally{if(ticket===epoch){running=false;controls();}}
 });
 action('bfCancel',()=>{epoch++;running=false;clearResult();controls();note('Сравнение отменено.');});
 $('bfField').addEventListener('change',()=>{page=0;evidence();});$('bfFrame').addEventListener('input',evidence);action('bfPrev',()=>{page=Math.max(0,page-1);evidence();});action('bfNext',()=>{page++;evidence();});
 action('bfJson',()=>download('behavior-report.json',JSON.stringify(result.report,null,2),'application/json'));action('bfCsv',()=>download('behavior.csv',C.csv(result.report),'text/csv'));action('bfHeader',()=>download('behavior_replay.h',C.replayHeader(result.report)));
 return {show,hide,invalidate};
}
