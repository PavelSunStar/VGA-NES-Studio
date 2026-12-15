import {makeStructure,decodeMap,decodeObjects,verifyWrites,readCoverage,findHypotheses,assetMapping,DEMO_SCRIPT} from './structure-core.mjs?v=0.17.0';
import {parseScript,formatScript} from './recovery-core.mjs?v=0.15.0';
import {addr,parseHex} from './nes-debugger.mjs?v=0.8.0';
export function mountStructure({S,A,Demo,getSource,loadDemo,download,status,onImport}){
 const C=makeStructure({S,A,Demo}),$=id=>document.getElementById(id);
 let report=null,prg=null,map=null,obj=null,objVerification=null,verification=null,hypotheses=null,running=false,visible=false,ticket=0,page=0;
 const txt=(id,t)=>{$(id).textContent=t;},msg=t=>txt('gsStatus',t);
 const numeric=id=>$(id).value.trim()===''?NaN:Number($(id).value);
 const hx=(id,max)=>parseHex($(id).value,max);
 const select=(id,items,value)=>{const s=$(id);s.replaceChildren(...items.map(([v,t])=>{const e=document.createElement('option');e.value=String(v);e.textContent=t;return e;}));if(items.length)s.value=String(value??items[0][0]);};
 const rows=(id,records)=>$(id).replaceChildren(...records.map(a=>{const tr=document.createElement('tr');for(const t of a){const td=document.createElement('td');td.textContent=String(t);tr.append(td);}return tr;}));
 const guard=fn=>()=>{try{fn();}catch(e){msg(e.message);}};
 function controls(){
  $('gsRun').disabled=running||!getSource($('gsSource').value)?.bytes;$('gsCancel').disabled=!running;
  for(const id of ['gsDemo','gsScript','gsSource','gsRamStart','gsRamEnd','gsPortScript'])$(id).disabled=running;
  $('gsResults').hidden=!report;$('gsMapResult').hidden=!map;$('gsObjectResult').hidden=!obj;
  $('gsExport').disabled=!report||running;$('gsHeader').disabled=(!map&&!obj)||running;
  $('gsImport').disabled=!map||running;$('gsObjVerify').disabled=!obj?.records.length||running;$('gsVerify').disabled=!map||running;
  $('gsUseHypothesis').disabled=!hypotheses?.results.length;
  $('gsToMap').disabled=!report||!$('gsOffsets').value;$('gsToObjects').disabled=$('gsToMap').disabled;
 }
 function renderRegions(){
  if(!report)return;
  const r=report;txt('gsSummary','PRG '+r.prgBytes+' B · '+r.reads.length+' чтений операндов · '+r.uniqueReadBytes+' уникальных байтов · '+r.regions.length+' областей · '+r.tables.length+' гипотез таблиц · '+r.writes.length+' записей RAM');
  txt('gsLoss','Неизвестный физический offset '+r.unknownOffsets+' · исключено прерываний '+r.interrupted+' · потери: чтения '+r.droppedReads+', RAM '+r.droppedWrites+', контексты '+r.contextOverflow+', таблицы '+r.tableOverflow);
  const max=Math.max(0,Math.ceil(r.regions.length/20)-1);page=Math.min(max,Math.max(0,page));txt('gsRegionPage',(page+1)+' / '+(max+1));$('gsPrev').disabled=page===0;$('gsNext').disabled=page===max;
  rows('gsRegionRows',r.regions.slice(page*20,(page+1)*20).map(o=>[addr(o.offset,6),o.size,o.reads,o.first+'–'+o.last,o.readers.map(p=>addr(p.pc)+' / '+addr(p.pcOffset,6)+' ×'+p.count).join('; ')]));
  const pairs=r.tables.flatMap(t=>t.entries.map(e=>[addr(t.offset,6),t.context,addr(e.offset,6),addr(e.target),addr(e.targetOffset,6),e.readerPCs.map(p=>addr(p)).join(' / '),e.targetReads]));
  rows('gsPointerRows',pairs.slice(0,128));txt('gsPointerInfo',pairs.length+' наблюдаемых указателей · показано '+Math.min(128,pairs.length)+' · обе части и цель прочитаны в одном банковом контексте');
  const opts=[],seen=new Set();
  for(const t of r.tables)for(const e of t.entries){if(!seen.has(e.targetOffset)){seen.add(e.targetOffset);opts.push([e.targetOffset,'Цель '+addr(e.target)+' · PRG '+addr(e.targetOffset,6)]);}}
  for(const v of r.regions){if(opts.length>=512)break;if(!seen.has(v.offset)){seen.add(v.offset);opts.push([v.offset,'Область '+addr(v.offset,6)+' · '+v.size+' B']);}}
  if(!$('gsOffsets').children.length)select('gsOffsets',opts.slice(0,512));
 }
 function showMap(){
  if(!map){controls();return;}
  const project=getSource($('gsSource').value).project,canvas=$('gsMapCanvas'),ctx=canvas.getContext('2d'),m=map;
  canvas.width=m.w*16;canvas.height=m.h*16;
  let mapping=null;try{mapping=assetMapping($('gsMapping').value,m.ids,project);}catch{}
  const im=ctx.createImageData(canvas.width,canvas.height),palette=project.palette.map(c=>parseInt(c.slice(1),16));
  for(let i=0;i<m.tiles.length;i++){
   const id=m.tiles[i],x=i%m.w*16,y=Math.floor(i/m.w)*16,t=mapping?project.tiles[mapping.get(id)]:null;
   const col=(Math.imul(id+1,0x45d9f3b)>>>0)&0xffffff;
   for(let j=0;j<256;j++){const c=t?palette[t.p[j]]:j%16===0||j<16?0x15232f:col,k=((y+(j>>4))*canvas.width+x+(j&15))*4;im.data[k]=c>>16;im.data[k+1]=(c>>8)&255;im.data[k+2]=c&255;im.data[k+3]=255;}
  }
  ctx.putImageData(im,0,0);
  txt('gsMapInfo','PRG '+addr(m.offset,6)+' · '+m.consumed+' байт → '+m.tiles.length+' ID · прочитано '+readCoverage(report,m.offset,m.consumed)+'/'+m.consumed+' байт · ID: '+m.ids.join(', ')+(mapping?' · графика из проекта':' · условные цвета; задайте соответствие VGA'));
  if(verification){const v=verification,b=v.best;txt('gsVerifyInfo',v.exact?'Совпадение: '+v.expected+'/'+v.expected+' байт · полных точных записей '+v.exact+' · RAM '+addr(v.dest)+' · PC '+addr(b.firstPC)+' → '+addr(b.lastPC)+' · кадры '+b.firstFrame+'–'+b.lastFrame:'Нет полной точной записи · '+(b?b.matched+'/'+v.expected+' совпали, записано '+b.written:'нет последовательности записей')+' · попыток '+v.attempts);}
  else txt('gsVerifyInfo','Проверьте декодирование по захваченным записям RAM.');
  controls();
 }
 function mapSettings(){return {offset:hx('gsMapOffset',prg.length-1),w:numeric('gsW'),h:numeric('gsH'),format:$('gsFormat').value};}
 function decode(){map=null;verification=null;controls();map=decodeMap(prg,mapSettings());showMap();msg('Гипотеза декодирования готова. Проверьте RAM.');}
 function resetReport(){report=prg=map=obj=objVerification=verification=hypotheses=null;page=0;select('gsOffsets',[]);select('gsHypSelect',[]);rows('gsHypRows',[]);txt('gsHypInfo','');controls();}
 function invalidate(){ticket++;running=false;resetReport();msg('ROM изменена. Запишите новую трассу.');}
 function show(){visible=true;controls();}
 function hide(){visible=false;if(running){ticket++;running=false;msg('Запись отменена при выходе.');controls();}}
 $('gsScript').value=DEMO_SCRIPT;
 $('gsDemo').onclick=guard(()=>{
  if(!confirm('Открыть отдельный оригинальный Structure Lab? Несохранённый проект будет заменён.'))return;
  loadDemo(C.demo());$('gsScript').value=DEMO_SCRIPT;$('gsSource').value='original';$('gsRamStart').value='0300';$('gsRamEnd').value='04FF';$('gsDest').value='0300';$('gsW').value='16';$('gsH').value='12';$('gsMapOffset').value='001100';$('gsObjOffset').value='001300';$('gsFormat').value='rle-cv0';$('gsMapping').value='0=0, 1=1, 2=2, 3=3';$('gsSolid').value='1';$('gsObjWidth').value='3';$('gsObjCount').value='0';$('gsObjDest').value='0400';$('gsXIndex').value='0';$('gsYIndex').value='1';$('gsTypeIndex').value='2';controls();msg('Structure Lab: две RLE-карты, таблицы объектов и реальный загрузчик 6502. Запишите трассу с RESET.');
 });
 $('gsPortScript').onclick=guard(()=>{const s=getSource($('gsSource').value)?.project?.porting?.segments;if(!s)throw Error('Нет сценария Porting Assistant');$('gsScript').value=formatScript(s);msg('Сценарий скопирован; запись начинается с RESET (до 180 кадров).');});
 $('gsSource').onchange=()=>{resetReport();msg('Источник изменён.');};$('gsCancel').onclick=()=>{ticket++;running=false;msg('Запись отменена.');controls();};
 $('gsRun').onclick=async()=>{
  if(running)return;const t=++ticket;running=true;resetReport();msg('Запись с RESET…');
  try{const source=$('gsSource').value,src=getSource(source),r=await C.capture({bytes:src.bytes,romName:src.project.romName,source,segments:parseScript($('gsScript').value),ramStart:hx('gsRamStart',2047),ramEnd:hx('gsRamEnd',2047),cancel:()=>t!==ticket||!visible,onProgress:(n,total)=>{if(t===ticket)msg('Запись '+n+'/'+total+' кадров…');}});if(t!==ticket)return;report=r.report;prg=r.prg;renderRegions();msg('Трасса готова. Выберите целевой PRG offset и гипотезу формата.');}
  catch(e){if(t===ticket)msg(e.message);}finally{if(t===ticket){running=false;controls();}}
 };
 $('gsPrev').onclick=()=>{page--;renderRegions();};$('gsNext').onclick=()=>{page++;renderRegions();};
 $('gsToMap').onclick=guard(()=>{$('gsMapOffset').value=Number($('gsOffsets').value).toString(16).padStart(6,'0').toUpperCase();});
 $('gsToObjects').onclick=guard(()=>{$('gsObjOffset').value=Number($('gsOffsets').value).toString(16).padStart(6,'0').toUpperCase();});
 $('gsSearch').onclick=guard(()=>{
  hypotheses=findHypotheses(prg,report,{w:numeric('gsW'),h:numeric('gsH'),dest:hx('gsDest',2047)});const h=hypotheses;
  txt('gsHypInfo','Проверено '+h.candidates+' адресов (не проверено '+h.omitted+') · гипотез '+h.total+' · показано '+h.results.length+'; одинаковый результат возможен у нескольких форматов.');
  rows('gsHypRows',h.results.map(a=>[addr(a.offset,6),a.format,a.consumed,a.observed+'/'+a.consumed,a.matched+'/'+(numeric('gsW')*numeric('gsH')),a.exact]));
  select('gsHypSelect',h.results.map((a,i)=>[i,addr(a.offset,6)+' · '+a.format+' · '+a.matched+' совп.']));controls();msg('Поиск завершён. Выберите гипотезу; точное совпадение не доказывает уникальность формата.');
 });
 $('gsUseHypothesis').onclick=guard(()=>{const h=hypotheses.results[Number($('gsHypSelect').value)];if(!h)throw Error('Выберите гипотезу');$('gsW').value=String(hypotheses.w);$('gsH').value=String(hypotheses.h);$('gsDest').value=hypotheses.dest.toString(16).padStart(4,'0');$('gsMapOffset').value=h.offset.toString(16).padStart(6,'0');$('gsFormat').value=h.format;decode();verification=verifyWrites(map,report.writes,hx('gsDest',2047));showMap();});
 $('gsDecode').onclick=guard(decode);$('gsVerify').onclick=guard(()=>{verification=verifyWrites(map,report.writes,hx('gsDest',2047));showMap();});
 $('gsMapping').onchange=()=>{if(map)showMap();};
 $('gsMapCanvas').onclick=e=>{if(!map)return;const b=$('gsMapCanvas').getBoundingClientRect(),x=Math.floor((e.clientX-b.left)/b.width*map.w),y=Math.floor((e.clientY-b.top)/b.height*map.h);if(x>=0&&x<map.w&&y>=0&&y<map.h)txt('gsCell','Ячейка ('+x+','+y+') · исходный ID '+map.tiles[y*map.w+x]);};
 $('gsDecodeObj').onclick=guard(()=>{
  obj=objVerification=null;controls();obj=decodeObjects(prg,{offset:hx('gsObjOffset',prg.length-1),width:numeric('gsObjWidth'),count:numeric('gsObjCount'),xIndex:numeric('gsXIndex'),yIndex:numeric('gsYIndex'),typeIndex:numeric('gsTypeIndex')});
  txt('gsObjInfo',obj.records.length+' записей · '+obj.consumed+' байт · прочитано '+readCoverage(report,obj.offset,obj.consumed)+'/'+obj.consumed+' байт · интерпретация полей задана вручную');
  txt('gsObjVerifyInfo','Сверьте порядок байтов таблицы с RAM.');rows('gsObjRows',obj.records.map(o=>[addr(o.offset,6),o.x,o.y,o.type,o.raw.map(v=>addr(v,2)).join(' '),map&&(o.x>=map.w||o.y>=map.h)?'Вне карты':'—']));controls();
 });
 $('gsObjVerify').onclick=guard(()=>{
  objVerification=verifyWrites({tiles:obj.records.flatMap(o=>o.raw)},report.writes,hx('gsObjDest',2047));const v=objVerification,b=v.best;
  txt('gsObjVerifyInfo',v.exact?'Совпадение записей: '+v.expected+'/'+v.expected+' B · RAM '+addr(v.dest)+' · точных последовательностей '+v.exact:'Нет полного совпадения · '+(b?b.matched+'/'+v.expected+' B':'нет последовательности записей')+' · попыток '+v.attempts);
 });
 $('gsExport').onclick=guard(()=>download('game-structure.json',JSON.stringify({...report,decodedMap:map,verification,decodedObjects:obj,objectVerification:objVerification,hypotheses}),'application/json'));
 $('gsHeader').onclick=guard(()=>download('recovered_structures.h',C.header(map,obj)));
 $('gsImport').onclick=guard(()=>{
  const solid=$('gsSolid').value.trim();if(solid&&!/^\d{1,3}(?:\s*,\s*\d{1,3})*$/.test(solid))throw Error('ID коллизии: 1, 3 или пусто');
  const solidIds=solid?solid.split(',').map(Number):[];const p=getSource($('gsSource').value).project;
  if(!confirm('Импортировать гипотезу '+map.w+'×'+map.h+'? Коллизии и соответствие ID заданы вручную.'))return;
  const idx=C.importMap(p,map,{name:$('gsName').value.trim(),mapping:$('gsMapping').value,solidIds});status('Добавлен декодированный уровень #'+idx);onImport(idx);
 });
 controls();return {show,hide,invalidate};
}
