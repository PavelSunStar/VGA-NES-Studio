import {makeTranslator,makeIR,parseIR,parseInput,formatInput,compareIR,generateHeader,inputHeader} from './native-translator.mjs?v=0.21.0';
import * as KM from './native-kernels.js?v=0.21.0';
const K=KM.default||globalThis.NESNativeKernels;
import {makeStructure} from './structure-core.mjs?v=0.17.0';
import {parseScript,formatScript} from './recovery-core.mjs?v=0.15.0';
import {addr} from './nes-debugger.mjs?v=0.8.0';
export function mountTranslator({S,A,Demo,ControlDemo,getSource,loadDemo,download,status,onImport,onSave}){
 const T=makeTranslator({S,A,Demo}),M=makeStructure({S,A,Demo}),$=id=>document.getElementById(id),txt=(id,v)=>{$(id).textContent=v;};
 const msg=v=>txt('ntStatus',v),guard=fn=>()=>{try{fn();}catch(e){msg(e.message);}};
 let report=null,index=-1,applied=null,callIndex=-1,ticket=0,running=false,visible=false;
 const kernel=()=>report?.kernels[index],selectedCall=()=>report?.calls[callIndex];
 function rows(id,values){$(id).replaceChildren(...values.map(arr=>{const tr=document.createElement('tr');for(const v of arr){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}return tr;}));}
 function options(id,arr,draw){$(id).replaceChildren(...arr.map((v,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=draw(v,i);return o;}));if(arr.length)$(id).value='0';}
 function controls(){
  $('ntRun').disabled=running||!getSource($('ntSource').value)?.bytes;$('ntCancel').disabled=!running;
  for(const id of ['ntDemo','ntCopyDemo','ntPortScript','ntSource','ntScript'])$(id).disabled=running;
  $('ntResults').hidden=!report;$('ntKernelPanel').hidden=!kernel();$('ntCalls').disabled=!report?.calls.length;$('ntKernel').disabled=!report?.kernels.length;
  $('ntReport').disabled=!report||running;
  for(const id of ['ntIR','ntInput','ntApply','ntReset'])$(id).disabled=!kernel()||running;
  for(const id of ['ntHeader','ntInputHeader','ntIRExport','ntSaveKernel'])$(id).disabled=!applied||running; $('ntImport').disabled=!applied||running||applied.ir.kind==='records-ff3';
 }
 function dirty(){applied=null;$('ntOutput').value='';txt('ntCpp','');txt('ntVerify','Изменения не применены. Запустите проверку IR.');controls();}
 function apply(){
  dirty();const ir=parseIR($('ntIR').value),input=parseInput($('ntInput').value),result=compareIR(ir,input,kernel());
  applied={ir,input,result};$('ntOutput').value=formatInput(result.output);txt('ntCpp',generateHeader(ir));
  txt('ntVerify',result.matched+'/'+kernel().expected.length+' байт · '+(result.verified?'исходный вход, совпадение с NES':'авторский вариант — эквивалентность NES не проверена')+' · выход '+result.output.length+' B');msg('IR применена.');controls();
 }
 function restore(){
  const k=kernel();if(!k)return;const ir=makeIR(k,index);$('ntIR').value=JSON.stringify(ir,null,2);$('ntInput').value=formatInput(k.input);apply();
 }
 function renderKernel(){
  const k=kernel();if(!k){applied=null;txt('ntKernelInfo','Точный шаблон не подтверждён. Нативный экспорт недоступен.');rows('ntRunRows',[]);controls();return;}
  txt('ntKernelInfo',(k.kind==='copy'?'Indexed copy':k.kind==='records-ff3'?'Records FF / 3 bytes':'RLE count/value/zero')+' · PC '+addr(k.pc)+' · PRG '+addr(k.sourceOffset,6)+' → RAM '+addr(k.destAddress)+' · '+k.encodedBytes+' → '+k.count+' B'+(k.call?' · JSR '+addr(k.call.entryPC)+' из '+addr(k.call.callerPC):''));
  rows('ntRunRows',(k.runs||[]).map(r=>[addr(r.inputOffset,6),r.count,addr(r.value,2),r.outputStart]));
  $('ntRleRuns').hidden=!k.runs;restore();
 }
 function renderCall(){
  const c=selectedCall();if(!c){txt('ntCallInfo','Нет завершённых согласованных пар JSR/RTS.');txt('ntCallIO','');txt('ntCallRegs','');return;}
  txt('ntCallInfo','JSR '+addr(c.callerPC)+' → '+addr(c.entryPC)+' (PRG '+addr(c.entryOffset,6)+') → RTS '+addr(c.returnPC)+' · '+c.instructions+' инструкций');
  const regs=r=>'A='+addr(r.a,2)+' X='+addr(r.x,2)+' Y='+addr(r.y,2)+' SP='+addr(r.sp,2);
  txt('ntCallRegs','Вход: '+regs(c.entry)+' · Выход: '+regs(c.exit));
  const list=a=>a.map(x=>addr(x)).join(', ')||'—';
  txt('ntCallIO','Входы RAM до первой записи: '+list(c.ramInputs)+'\nЗаписи RAM: '+list(c.ramWrites)+'\nПрочитано уникальных PRG-байтов: '+c.prgReadBytes);
 }
 function clear(){report=applied=null;index=callIndex=-1;controls();}
 function invalidate(){ticket++;running=false;clear();msg('ROM изменилась — нужна новая трасса.');}
 function show(){visible=true;controls();}
 function hide(){visible=false;if(running){ticket++;running=false;msg('Запись отменена при выходе.');controls();}}
 function demo(copy){if(!confirm('Открыть оригинальное демо? Несохранённый проект будет заменён.'))return;loadDemo(copy?{p:ControlDemo.project(S),bytes:ControlDemo.rom()}:T.demo());$('ntSource').value='original';$('ntScript').value='1 NONE';msg(copy?'Control Flow Lab: два копирования.':'Structure Lab: две RLE-карты.');controls();}
 $('ntScript').value='1 NONE';
 $('ntDemo').onclick=guard(()=>demo(false));$('ntCopyDemo').onclick=guard(()=>demo(true));
 $('ntPortScript').onclick=guard(()=>{const s=getSource($('ntSource').value)?.project?.porting?.segments;if(!s)throw Error('Нет сценария Porting Assistant');$('ntScript').value=formatScript(s);});
 $('ntSource').onchange=()=>{clear();msg('Источник изменён.');};
 $('ntRun').onclick=async()=>{
  if(running)return;const t=++ticket;running=true;clear();msg('Запись с RESET…');
  try{
   const source=$('ntSource').value,src=getSource(source);const r=await T.capture({bytes:src.bytes,romName:src.project.romName,source,segments:parseScript($('ntScript').value),cancel:()=>t!==ticket||!visible,onProgress:(n,total)=>{if(t===ticket)msg('Запись '+n+'/'+total+' кадров…');}});
   if(t!==ticket)return;report=r;
   txt('ntSummary',r.recordedFrames+'/'+r.requestedFrames+' кадров · '+r.traceSteps+' шагов трассы · '+r.kernels.length+' подтверждённых ядер · '+r.calls.length+' завершённых вызовов');
   txt('ntLimits','Потери: шаги '+r.droppedSteps+', адреса '+r.droppedAddresses+', граф '+r.loss+', прерывания '+r.interrupted+', вызовы '+r.droppedCalls+', ядра '+r.omittedKernels+' · не сверены адреса '+r.unverifiedAddresses+' · отклонено вызовов '+r.rejectedCalls+', открыто '+r.openCalls+' · '+r.stopReason);
   options('ntKernel',r.kernels,k=>k.kind+' · '+addr(k.pc)+' · '+addr(k.sourceOffset,6)+' → '+k.count+' B');index=r.kernels.length?0:-1;
   options('ntCalls',r.calls,c=>addr(c.entryPC)+' · PRG '+addr(c.entryOffset,6)+' · кадр '+c.frame+' · #'+c.startSequence);callIndex=r.calls.length?0:-1;
   renderKernel();renderCall();msg('Анализ завершён. Выберите ядро или вызов.');
  }catch(e){if(t===ticket)msg(e.message);}finally{if(t===ticket){running=false;controls();}}
 };
 $('ntCancel').onclick=()=>{ticket++;running=false;msg('Запись отменена.');controls();};
 $('ntKernel').onchange=guard(()=>{index=Number($('ntKernel').value);renderKernel();});$('ntCalls').onchange=guard(()=>{callIndex=Number($('ntCalls').value);renderCall();});
 $('ntIR').oninput=$('ntInput').oninput=dirty;$('ntApply').onclick=guard(apply);$('ntReset').onclick=guard(restore);
 $('ntHeader').onclick=guard(()=>download('native_kernel.h',generateHeader(applied.ir)));$('ntInputHeader').onclick=guard(()=>download('native_input.h',inputHeader(applied.ir,applied.input)));
 $('ntIRExport').onclick=guard(()=>download('native_kernel.json',JSON.stringify({schema:'nes-vga-native-edit-v1',ir:applied.ir,input:applied.input,romSha256:report.romSha256,verified:applied.result.verified},null,2),'application/json'));
 $('ntReport').onclick=guard(()=>download('native-recovery.json',JSON.stringify(report),'application/json'));
 $('ntSaveKernel').onclick=guard(()=>{
  const p=getSource($('ntSource').value).project,entry=K.fromCapture(applied.ir,applied.input,kernel(),report);
  const old=(p.nativeKernels||[]).findIndex(e=>e.ir.name===entry.ir.name);
  if(old>=0&&!confirm('Заменить ядро '+entry.ir.name+' в библиотеке?'))return;
  const i=K.saveEntry(p,entry,old);status('Ядро сохранено в проекте');onSave?.(i);
 });
 $('ntImport').onclick=guard(()=>{
  if(!applied||applied.ir.kind==='records-ff3')throw Error('Для таблиц объектов используйте Native Level Pipeline');
  const w=Number($('ntW').value),h=Number($('ntH').value),tiles=applied.result.output;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>128||h>128||w*h!==tiles.length)throw Error('Размер карты должен совпадать с длиной выхода');
  const solid=$('ntSolid').value.trim();if(solid&&!/^\d{1,3}(?:\s*,\s*\d{1,3})*$/.test(solid))throw Error('ID коллизии: 1, 3 или пусто');
  const p=getSource($('ntSource').value).project,ids=[...new Set(tiles)];
  if(!confirm('Импортировать '+w+'×'+h+'? ID тайлов и коллизии заданы вручную.'))return;
  const i=M.importMap(p,{w,h,tiles,ids},{name:$('ntName').value.trim(),mapping:$('ntMapping').value,solidIds:solid?solid.split(',').map(Number):[]});status('Добавлен нативный уровень #'+i);onImport(i);
 });
 controls();return {show,hide,invalidate};
}
