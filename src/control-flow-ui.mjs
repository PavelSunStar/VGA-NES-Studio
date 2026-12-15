import {makeFlow,slice} from './data-flow.mjs?v=0.19.0';
import {findAddressUses,copyHeader} from './control-flow.mjs?v=0.19.0';
import {parseScript,formatScript} from './recovery-core.mjs?v=0.15.0';
import {addr,parseHex} from './nes-debugger.mjs?v=0.8.0';
const types={'unknown':'Неизвестно','prg':'Данные PRG','immediate':'Immediate PRG','address-byte':'Байт адреса PRG','constant':'Константа CPU','ram-initial':'Начальная RAM','prg-unmapped':'PRG без offset','input':'Контроллер','external':'Внешнее чтение','register':'Регистр','flag':'Флаг CPU','write':'Запись','address':'Эффективный адрес'};
const kind={read:'Чтение',write:'Запись',rmw:'RMW',jump:'JMP'};
export function mountControl({S,A,Demo,getSource,loadDemo,download,status}){
 const C=makeFlow({S,A,Demo}),$=id=>document.getElementById(id),txt=(id,s)=>{$(id).textContent=s;};
 let report=null,query=null,selected=null,chain=null,copyIndex=-1,running=false,visible=false,ticket=0;
 const pages={cfAddr:0,cfEdge:0,cfLoop:0,cfBranch:0,cfChain:0};
 const msg=s=>txt('cfStatus',s),guard=fn=>()=>{try{fn();}catch(e){msg(e.message);}};
 const action=(title,fn)=>{const b=document.createElement('button');b.textContent=title;b.onclick=guard(fn);return b;};
 function rows(id,values){$(id).replaceChildren(...values.map(a=>{const tr=document.createElement('tr');for(const v of a){const td=document.createElement('td');if(typeof v==='object')td.append(v);else td.textContent=String(v);tr.append(td);}return tr;}));}
 function page(id,items,size,draw){
  const max=Math.max(0,Math.ceil(items.length/size)-1),n=pages[id]=Math.min(max,Math.max(0,pages[id]));
  txt(id+'Page',(n+1)+' / '+(max+1)+' · '+items.length);$(id+'Prev').disabled=n===0;$(id+'Next').disabled=n===max;rows(id+'Rows',items.slice(n*size,(n+1)*size).map(draw));
 }
 function controls(){
  $('cfRun').disabled=running||!getSource($('cfSource').value)?.bytes;$('cfCancel').disabled=!running;
  for(const id of ['cfDemo','cfPortScript','cfSource','cfScript'])$(id).disabled=running;
  $('cfResults').hidden=!report;$('cfEvidence').hidden=!chain;$('cfExport').disabled=!report||running;$('cfSliceExport').disabled=!chain||running;$('cfHeader').disabled=copyIndex<0||running;
 }
 function select(type,event){selected={type,event};chain=slice(report,event.node);pages.cfChain=0;renderChain();controls();}
 function renderChain(){
  if(!chain)return;const {type,event:e}=selected;
  txt('cfSelected',type==='address'?e.op+' '+e.mode+' · '+kind[e.kind]+' '+addr(e.address)+' (base '+addr(e.base)+') · PC '+addr(e.pc):e.op+' · '+e.flag+'='+e.value+' · '+(e.taken?'переход':'выход / не взят')+' · PC '+addr(e.pc));
  txt('cfPointer',type==='address'?'Индекс '+(e.index?e.index+'='+addr(e.indexValue,2):'—')+' · указатель '+(e.pointerReads.length?e.pointerReads.map(p=>addr(p.address)+'→'+addr(p.value,2)).join(', '):'—')+' · '+(e.pageCross?'пересечение страницы · ':'')+'PRG чтения '+addr(e.dataOffset,6)+(e.kind==='rmw'?' · старый '+addr(e.readValue,2)+' → '+addr(e.value,2):''):'Условие вычислено из наблюдаемого флага, а не из предполагаемого пути.');
  const roots=chain.roots.map(n=>(types[n.kind]||n.kind)+(n.offset!=null?' '+addr(n.offset,6):n.address!=null?' '+addr(n.address):'')+(n.value==null?'':' = '+addr(n.value,2)));
  txt('cfRoots',roots.slice(0,30).join(' · ')+(roots.length>30?' · ещё '+(roots.length-30):'')+(chain.truncated?' · срез ограничен 4000 узлами':''));
  txt('cfUnknown',chain.roots.some(n=>n.kind==='unknown'||n.kind==='prg-unmapped')||chain.truncated?'Часть происхождения не установлена.':'Корни и операнды наблюдались; связи не гарантируют зависимость при любом входе.');
  page('cfChain',chain.nodes,30,n=>['#'+n.id,types[n.kind]||n.kind,n.target??addr(n.address),addr(n.value,n.kind==='address'?4:2),n.op||'—',addr(n.pc),addr(n.offset??n.pcOffset,6),n.parents.map(p=>'#'+p).join(', ')||'—']);
 }
 function render(){
  if(!report)return;const r=report,c=r.control;
  txt('cfSummary',r.recordedFrames+'/'+r.requestedFrames+' кадров · '+r.instructions+' инструкций · '+c.addresses.length+' адресных событий · '+c.edges.length+' рёбер · '+c.loops.length+' кандидатов циклов · '+c.copies.length+' подтверждённых копирований');
  txt('cfLimits','Не сверены адреса '+c.unverifiedAddresses+' · исключено прерываний '+c.excludedInterrupts+' · неподдержанные зависимости значений '+r.unsupported+' · потери: адреса '+c.droppedAddresses+', рёбра '+c.droppedEdges+', циклы '+c.droppedLoops+', копирования '+c.droppedCopies+', узлы/инструкции '+r.loss+', условия '+r.droppedBranches+(r.stopReason!=='complete'?' · лимит графа':'')+(c.partialCopy?' · незавершённое копирование '+c.partialCopy.observed+'/'+c.partialCopy.expected:''));
  txt('cfQueryInfo',query?'PRG '+addr(query.offset,6)+' · '+query.roots.length+' корней · '+query.addresses.length+' адресов · '+query.branches.length+' условий':'Все наблюдаемые адреса и условия');
  const mode=$('cfMode').value,needle=$('cfAddress').value.trim(),a=needle?parseHex(needle):null;
  const addresses=(query?query.addresses:c.addresses).filter(e=>(mode==='ALL'||e.mode===mode)&&(a===null||e.address===a));
  page('cfAddr',addresses,25,e=>[action('#'+e.node,()=>select('address',e)),e.frame,addr(e.pc),addr(e.pcOffset,6),e.op+' '+e.mode,kind[e.kind],addr(e.address),addr(e.base),e.index?e.index+'='+addr(e.indexValue,2):'—',e.pointer==null?'—':addr(e.pointer),addr(e.value,2),addr(e.dataOffset,6)]);
  page('cfEdge',c.edges,25,e=>[addr(e.pc),addr(e.pcOffset,6),e.op,addr(e.nextPC),addr(e.toOffset,6),e.taken===null?'—':e.taken?'Да':'Нет',e.count,e.firstFrame+'–'+e.lastFrame]);
  page('cfLoop',c.loops,25,e=>[addr(e.pc),addr(e.pcOffset,6),addr(e.target),e.op,e.taken,e.exits,e.minVisits==null?'—':e.minVisits===e.maxVisits?e.minVisits:e.minVisits+'–'+e.maxVisits,e.open]);
  page('cfBranch',query?query.branches:r.branches,25,b=>[action('#'+b.node,()=>select('condition',b)),b.frame,addr(b.pc),addr(b.pcOffset,6),b.op,b.flag+'='+b.value,b.taken?'Да':'Нет',addr(b.nextPC)]);
  controls();return addresses;
 }
 function renderCopy(){
  if(copyIndex<0){txt('cfCopyInfo','Точный шаблон не подтверждён. Экспорт нативной функции недоступен.');txt('cfCpp','');controls();return;}
  const c=report.control.copies[copyIndex];txt('cfCopyInfo',c.verifiedBytes+'/'+c.count+' B · '+c.mode+' · '+c.index+' · PRG '+addr(c.sourceOffset,6)+' → RAM '+addr(c.destAddress)+' · PC '+addr(c.pc)+' · кадры '+c.firstFrame+'–'+c.lastFrame);
  txt('cfCpp',copyHeader(report,copyIndex));controls();
 }
 function setCopies(){
  const options=report.control.copies.map((c,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=addr(c.pc)+' · '+c.count+' B · '+addr(c.sourceOffset,6)+' → '+addr(c.destAddress);return o;});
  $('cfCopies').replaceChildren(...options);copyIndex=options.length?0:-1;$('cfCopies').disabled=copyIndex<0;if(copyIndex>=0)$('cfCopies').value='0';renderCopy();
 }
 function clear(){report=query=selected=chain=null;copyIndex=-1;for(const k of Object.keys(pages))pages[k]=0;controls();}
 function invalidate(){ticket++;running=false;clear();msg('ROM изменилась — нужна новая трасса.');}
 function show(){visible=true;controls();}
 function hide(){visible=false;if(running){ticket++;running=false;msg('Запись отменена при выходе.');controls();}}
 $('cfScript').value='1 NONE';
 $('cfDemo').onclick=guard(()=>{if(!confirm('Открыть оригинальный Control Flow Lab? Несохранённый проект будет заменён.'))return;loadDemo(C.demo());$('cfSource').value='original';$('cfScript').value='1 NONE';$('cfMode').value='ALL';$('cfAddress').value='';$('cfOffset').value='001000';msg('Control Flow Lab: два цикла копирования, указатель $FF/$00, переход через страницу и JMP ($02FF).');controls();});
 $('cfPortScript').onclick=guard(()=>{const s=getSource($('cfSource').value)?.project?.porting?.segments;if(!s)throw Error('Нет сценария Porting Assistant');$('cfScript').value=formatScript(s);msg('Сценарий скопирован; максимум 120 кадров.');});
 $('cfSource').onchange=()=>{clear();msg('Источник изменён.');};
 $('cfRun').onclick=async()=>{
  if(running)return;const t=++ticket;running=true;clear();msg('Трассировка с RESET…');
  try{const source=$('cfSource').value,src=getSource(source),r=await C.capture({bytes:src.bytes,romName:src.project.romName,source,segments:parseScript($('cfScript').value),controlFlow:true,cancel:()=>t!==ticket||!visible,onProgress:(n,total)=>{if(t===ticket)msg('Запись '+n+'/'+total+' кадров…');}});if(t!==ticket)return;report=r;const a=render();setCopies();const first=a.find(e=>e.mode==='izy'||e.mode==='izx')||a[0];if(first)select('address',first);msg('Анализ готов. Выберите адрес, условие или проверенный цикл копирования.');}
  catch(e){if(t===ticket)msg(e.message);}finally{if(t===ticket){running=false;controls();}}
 };
 $('cfCancel').onclick=()=>{ticket++;running=false;msg('Запись отменена.');controls();};
 for(const id of Object.keys(pages))for(const [name,inc] of [['Prev',-1],['Next',1]])$(id+name).onclick=guard(()=>{pages[id]+=inc;if(id==='cfChain')renderChain();else render();});
 $('cfMode').onchange=$('cfAddress').onchange=guard(()=>{pages.cfAddr=0;render();});
 $('cfFind').onclick=guard(()=>{query=findAddressUses(report,parseHex($('cfOffset').value,report.prgBytes-1));pages.cfAddr=pages.cfBranch=0;render();msg('Поиск связей завершён; адрес и условие отделены от зависимости самого значения.');});
 $('cfClear').onclick=guard(()=>{query=null;pages.cfAddr=pages.cfBranch=0;render();});
 $('cfCopies').onchange=guard(()=>{copyIndex=Number($('cfCopies').value);renderCopy();});
 $('cfHeader').onclick=guard(()=>{download('recovered_copy.h',copyHeader(report,copyIndex));status('Экспорт проверенного шаблона C++ (без ROM).');});
 $('cfExport').onclick=guard(()=>download('control-address-flow.json',JSON.stringify(report),'application/json'));
 $('cfSliceExport').onclick=guard(()=>download('address-condition-slice.json',JSON.stringify({schema:'nes-vga-address-condition-slice-v1',romSha256:report.romSha256,selected,chain,limitations:report.limitations}),'application/json'));
 controls();return {show,hide,invalidate};
}
