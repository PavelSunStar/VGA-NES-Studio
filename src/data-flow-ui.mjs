import {makeFlow,slice,forward,DEMO_SCRIPT} from './data-flow.mjs?v=0.18.0';
import {parseScript,formatScript} from './recovery-core.mjs?v=0.15.0';
import {addr,hex,parseHex} from './nes-debugger.mjs?v=0.8.0';
const labels={unknown:'Неизвестно',prg:'Данные PRG',immediate:'Immediate PRG',constant:'Константа CPU','ram-initial':'Начальная RAM','prg-unmapped':'PRG без offset',input:'Контроллер',external:'Внешнее чтение',register:'Регистр',flag:'Флаг CPU',write:'Запись'};
export function mountFlow({S,A,Demo,getSource,loadDemo,download,status,onNamed}){
 const C=makeFlow({S,A,Demo}),$=id=>document.getElementById(id),txt=(id,s)=>{$(id).textContent=s;};
 let report=null,query=null,selected=null,chain=null,page=0,branchPage=0,chainPage=0,running=false,ticket=0,visible=false;
 const msg=s=>txt('dfStatus',s),guard=fn=>()=>{try{fn();}catch(e){msg(e.message);}};
 const cell=(a)=>{const td=document.createElement('td');if(typeof a==='object')td.append(a);else td.textContent=String(a);return td;};
 function action(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=guard(fn);return b;}
 function rows(id,values){$(id).replaceChildren(...values.map(a=>{const tr=document.createElement('tr');tr.append(...a.map(cell));return tr;}));}
 function pag(id,p,total,size){const max=Math.max(0,Math.ceil(total/size)-1),n=Math.max(0,Math.min(max,p));txt(id+'Page',(n+1)+' / '+(max+1)+' · '+total);$(id+'Prev').disabled=n===0;$(id+'Next').disabled=n===max;return n;}
 const nodeLabel=n=>labels[n.kind]||n.kind;
 function controls(){
  $('dfRun').disabled=running||!getSource($('dfSource').value)?.bytes;$('dfCancel').disabled=!running;
  for(const id of ['dfDemo','dfPortScript','dfScript','dfSource'])$(id).disabled=running;
  $('dfResults').hidden=!report;$('dfChain').hidden=!chain;$('dfExport').disabled=!report||running;$('dfSliceExport').disabled=!chain||running;
  $('dfNameButton').disabled=!selected||selected.area!=='RAM';$('dfName').disabled=$('dfNameButton').disabled;
 }
 function select(event){
  selected=event;chain=slice(report,event.node);chainPage=0;renderChain();controls();
 }
 function renderChain(){
  if(!chain)return;const e=selected;
  txt('dfSelected',(e.area?e.area+' '+addr(e.address)+' ← '+addr(e.value,2):e.op+' · '+e.flag+'='+e.value+' · '+(e.taken?'переход':'нет перехода'))+' · PC '+addr(e.pc)+' · кадр '+e.frame+' · узел #'+e.node);
  const sources=chain.roots.map(n=>nodeLabel(n)+(n.offset!=null?' '+addr(n.offset,6):n.address!=null?' '+addr(n.address):'')+(n.value!=null?' = '+addr(n.value,2):''));
  txt('dfRoots',sources.slice(0,30).join(' · ')+(sources.length>30?' · ещё '+(sources.length-30):'')+(chain.truncated?' · Срез ограничен 4000 узлами':''));
  txt('dfCompleteness',chain.roots.some(n=>n.kind==='unknown'||n.kind==='prg-unmapped')||chain.truncated?'Часть происхождения не установлена.':'Регистровые и байтовые связи показаны до наблюдаемых корней.');
  chainPage=pag('dfChain',chainPage,chain.nodes.length,35);
  rows('dfChainRows',chain.nodes.slice(chainPage*35,(chainPage+1)*35).map(n=>['#'+n.id,nodeLabel(n),n.target??(n.address!=null?addr(n.address):'—'),addr(n.value,2),n.op||'—',addr(n.pc),addr(n.offset??n.pcOffset,6),n.parents.map(i=>'#'+i).join(', ')||'—']));
  const name=selected.area==='RAM'?getSource($('dfSource').value).project.logic?.[report.romSha256]?.ram?.[hex(selected.address)]:null;
  $('dfName').value=name||'';
 }
 function render(){
  if(!report)return;
  txt('dfSummary',report.recordedFrames+'/'+report.requestedFrames+' кадров · '+report.instructions+' инструкций · '+report.nodes.length+' узлов · '+report.writes.length+' записей · '+report.branches.length+' переходов');
  txt('dfLoss','Неподдержанные инструкции '+report.unsupported+' · прерывания '+report.interrupted+' · потери узлов/инструкций '+report.loss+' · записей '+report.droppedWrites+' · переходов '+report.droppedBranches+(report.stopReason!=='complete'?' · остановка: лимит узлов':''));
  txt('dfQueryInfo',query?'PRG '+addr(query.offset,6)+' · '+query.roots.length+' корней · '+query.writes.length+' записей · '+query.branches.length+' переходов':'Все наблюдаемые источники');
  const region=$('dfArea').value,needle=$('dfAddress').value.trim(),a=needle?parseHex(needle):null;
  const writes=(query?query.writes:report.writes).filter(w=>(region==='ALL'||w.area===region)&&(a===null||w.address===a||w.busAddress===a));
  page=pag('dfWrite',page,writes.length,25);rows('dfWrites',writes.slice(page*25,(page+1)*25).map(w=>[action('#'+w.node,()=>select(w)),w.frame,w.area,addr(w.busAddress)+(w.address!==w.busAddress?' → '+addr(w.address):''),addr(w.value,2),w.op,addr(w.pc),addr(w.pcOffset,6),w.phase==='rmw-dummy'?'RMW dummy':'Запись']));
  const branches=query?query.branches:report.branches;
  branchPage=pag('dfBranch',branchPage,branches.length,25);
  rows('dfBranches',branches.slice(branchPage*25,(branchPage+1)*25).map(b=>[action('#'+b.node,()=>select(b)),b.frame,addr(b.pc),addr(b.pcOffset,6),b.op,b.flag+'='+b.value,b.taken?'Да':'Нет',addr(b.nextPC)]));
  controls();return writes;
 }
 function clear(){report=query=selected=chain=null;page=branchPage=chainPage=0;controls();}
 function invalidate(){ticket++;running=false;clear();msg('ROM изменилась — запишите новую трассу.');}
 function show(){visible=true;controls();}
 function hide(){visible=false;if(running){ticket++;running=false;msg('Запись отменена при выходе.');controls();}}
 $('dfScript').value=DEMO_SCRIPT;
 $('dfDemo').onclick=guard(()=>{if(!confirm('Открыть оригинальный Data Flow Lab? Несохранённый проект будет заменён.'))return;loadDemo(C.demo());$('dfSource').value='original';$('dfScript').value=DEMO_SCRIPT;$('dfArea').value='ALL';$('dfAddress').value='';$('dfOffset').value='001000';msg('Data Flow Lab: PRG → A → RAM → PPU/APU, стек, перенос, ветвление и контроллер.');controls();});
 $('dfPortScript').onclick=guard(()=>{const s=getSource($('dfSource').value)?.project?.porting?.segments;if(!s)throw Error('Нет сценария Porting Assistant');$('dfScript').value=formatScript(s);msg('Сценарий скопирован; максимум 120 кадров.');});
 $('dfSource').onchange=()=>{clear();msg('Источник изменён.');};
 $('dfRun').onclick=async()=>{
  if(running)return;const t=++ticket;running=true;clear();msg('Трассировка с RESET…');
  try{const source=$('dfSource').value,src=getSource(source),r=await C.capture({bytes:src.bytes,romName:src.project.romName,source,segments:parseScript($('dfScript').value),cancel:()=>t!==ticket||!visible,onProgress:(n,total)=>{if(t===ticket)msg('Запись '+n+'/'+total+' кадров…');}});if(t!==ticket)return;
   report=r;const w=render(),first=w.find(v=>v.address===0x300)||w[0];if(first)select(first);msg('Трасса готова. Выберите запись или найдите использование PRG offset.');
  }catch(e){if(t===ticket)msg(e.message);}finally{if(t===ticket){running=false;controls();}}
 };
 $('dfCancel').onclick=()=>{ticket++;running=false;msg('Запись отменена.');controls();};
 for(const [name,inc] of [['Prev',-1],['Next',1]]){
  $('dfWrite'+name).onclick=guard(()=>{page+=inc;render();});
  $('dfBranch'+name).onclick=guard(()=>{branchPage+=inc;render();});
  $('dfChain'+name).onclick=guard(()=>{chainPage+=inc;renderChain();});
 }
 $('dfArea').onchange=$('dfAddress').onchange=guard(()=>{page=0;render();});
 $('dfFind').onclick=guard(()=>{query=forward(report,parseHex($('dfOffset').value,report.prgBytes-1));page=branchPage=0;render();msg('Поиск использования завершён; только наблюдаемые зависимости значений.');});
 $('dfClear').onclick=guard(()=>{query=null;page=branchPage=0;render();});
 $('dfNameButton').onclick=guard(()=>{C.nameRam(getSource($('dfSource').value).project,report,selected.address,$('dfName').value.trim());onNamed();status('RAM '+addr(selected.address)+' — '+$('dfName').value.trim());msg('Имя сохранено в контексте SHA-256 этой ROM.');});
 $('dfExport').onclick=guard(()=>download('data-flow-report.json',JSON.stringify(report),'application/json'));
 $('dfSliceExport').onclick=guard(()=>download('data-flow-slice.json',JSON.stringify({schema:'nes-vga-value-slice-v1',romSha256:report.romSha256,selected,chain,limitations:report.limitations}),'application/json'));
 controls();return {show,hide,invalidate};
}
