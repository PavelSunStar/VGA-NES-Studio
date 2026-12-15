import {makeLevelRecovery,DEMO_SCRIPT} from './level-recovery.mjs?v=0.16.0';
import {parseScript,formatScript} from './recovery-core.mjs?v=0.15.0';
export function mountLevelRecovery({S,G,A,E,Demo,getSource,loadDemo,download,status,onImport}){
 const C=makeLevelRecovery({S,G,A,E,Demo}),$=id=>document.getElementById(id);
 const canvas=$('lrMap'),ctx=canvas.getContext('2d'),last=$('lrFinal').getContext('2d');
 let report=null,running=false,ticket=0,selected=-1,visible=false;
 const txt=(id,t)=>{$(id).textContent=t;},msg=t=>txt('lrStatus',t);
 const select=(id,entries,value)=>{const s=$(id);s.replaceChildren(...entries.map(([v,t])=>{const e=document.createElement('option');e.value=String(v);e.textContent=t;return e;}));if(entries.length)s.value=String(value??entries[0][0]);};
 const numeric=(id)=>$(id).value.trim()===''?NaN:Number($(id).value);
 const address=(id,blank=false)=>{const s=$(id).value.trim();if(blank&&!s)return null;if(!/^\$?[0-9a-f]{1,4}$/i.test(s))throw Error('RAM: hex адрес $0000–$07FE');return parseInt(s.replace('$',''),16);};
 function controls(){
  $('lrRun').disabled=running||!getSource($('lrSource').value)?.bytes;$('lrCancel').disabled=!running;
  for(const id of ['lrDemo','lrSource','lrWarm','lrStride','lrSlot','lrScript','lrCamera','lrPortScript'])$(id).disabled=running;
  $('lrRamX').disabled=$('lrRamY').disabled=running||$('lrCamera').value!=='ram';
  $('lrResults').hidden=!report;
  $('lrExport').disabled=!report||running;$('lrImport').disabled=!report?.w||running;
  $('lrAddObject').disabled=!report?.objects.length;$('lrRemoveObject').disabled=!report?.placements.length;
  $('lrApply').disabled=!report?.cells.some(c=>c.blocked&&!c.pass&&!c.solid&&c.selected!==null);
 }
 function summary(){
  if(!report)return;const r=report,observed=r.cells.filter(c=>c.variants.length).length,conflicts=r.cells.filter(c=>c.variants.length>1).length,blocked=r.cells.filter(c=>c.blocked).length,solid=r.cells.filter(c=>c.solid).length;
  txt('lrSummary',r.w+' × '+r.h+' · наблюдались '+observed+'/'+r.cells.length+' · '+r.arts.length+' вариантов графики · конфликты '+conflicts+' · кандидаты '+blocked+' · задано коллизий '+solid+' · объектов '+r.placements.length);
  txt('lrEvidence','Кадров '+r.trajectory.length+' · снимков '+r.samples+' · пропущено '+r.skipped+' (смена банков/графики '+r.bankChanges+', скачки/несогласованность '+r.jumps+') · начало карты ('+r.x+','+r.y+') · лимиты: карты '+r.overflow+', графика '+r.artOverflow+', OAM '+r.objectOverflow);
 }
 function inspect(){
  const q=report?.cells[selected];
  if(!q){txt('lrCellInfo','Выберите ячейку на карте.');select('lrCellVariant',[]);$('lrCellUse').disabled=true;return;}
  txt('lrCellInfo','Мировая ячейка ('+q.x+','+q.y+') · наблюдений '+q.variants.reduce((n,v)=>n+v.count,0)+' · проходов центра OAM '+q.pass+' · остановок '+q.blocked+' · коллизия '+(q.solid?'задана':'не задана'));
  select('lrCellVariant',q.variants.map(v=>[v.id,'#'+v.id+' · '+v.count+' снимков · кадр '+v.last]),q.variants.some(v=>v.id===q.selected)?q.selected:undefined);
  $('lrCellUse').disabled=!q.variants.length;
 }
 function draw(){
  if(!report)return;const r=report;if(!r.w||!r.h){canvas.width=256;canvas.height=240;ctx.clearRect(0,0,256,240);return;}
  // Avoid repeated DOM image allocation. One full-size ImageData then sparse overlays.
  canvas.width=r.w*16;canvas.height=r.h*16;
  const im=ctx.createImageData(canvas.width,canvas.height),colors=r.arts.map(a=>a.p.map(c=>parseInt(c.slice(1),16)));
  for(let i=0;i<r.cells.length;i++){
   const q=r.cells[i],x=i%r.w*16,y=Math.floor(i/r.w)*16,p=colors[q.selected];
   for(let j=0;j<256;j++){
    const c=p?.[j]??(((j&4)^((j>>4)&4))?0x263846:0x101a24),at=((y+(j>>4))*canvas.width+x+(j&15))*4;
    im.data[at]=c>>16;im.data[at+1]=(c>>8)&255;im.data[at+2]=c&255;im.data[at+3]=255;
   }
  }
  ctx.putImageData(im,0,0);const layer=$('lrLayer').value;ctx.lineWidth=1;
  for(let i=0;i<r.cells.length;i++){
   const q=r.cells[i],x=i%r.w*16,y=Math.floor(i/r.w)*16;
   if(layer==='evidence'){
    if(q.pass){ctx.fillStyle='rgba(59,230,156,.32)';ctx.fillRect(x,y,16,16);}
    if(q.blocked){ctx.fillStyle='rgba(255,106,85,.6)';ctx.fillRect(x,y,16,16);}
    if(q.variants.length>1){ctx.strokeStyle='#f9d766';ctx.strokeRect(x+.5,y+.5,15,15);}
   }else if(layer==='collision'&&q.solid){ctx.fillStyle='rgba(255,80,60,.55)';ctx.fillRect(x,y,16,16);}
   if(layer==='objects'){const obs=r.objects[Number($('lrObservation').value)];if(obs&&Math.floor((obs.x+4)/16)===q.x&&Math.floor((obs.y+obs.h/2)/16)===q.y){ctx.strokeStyle='#ffe173';ctx.strokeRect(x+.5,y+.5,15,15);}}
   if(i===selected){ctx.strokeStyle='#ffffff';ctx.strokeRect(x+.5,y+.5,15,15);}
  }
  for(const p of r.placements){if(layer==='objects'||layer==='collision'){ctx.fillStyle='#55d5ff';ctx.fillRect(p.x*16+5,p.y*16+5,6,6);}}
 }
 function objects(){
  const r=report;if(!r)return;
  select('lrPlaced',r.placements.map((p,i)=>[i,p.type+' ('+p.x+','+p.y+') · OAM #'+r.objects[p.observation].slot]));
  controls();
 }
 function render(){summary();inspect();draw();objects();controls();}
 function clear(){report=null;selected=-1;controls();}
 function invalidate(){ticket++;running=false;clear();msg('Открыта или изменена ROM. Запишите новую карту.');}
 function hide(){visible=false;if(running){ticket++;running=false;msg('Запись отменена при выходе из редактора.');controls();}}
 function show(){visible=true;controls();}
 const guard=fn=>()=>{try{fn();}catch(e){msg(e.message);}};
 $('lrScript').value=DEMO_SCRIPT;
 $('lrDemo').onclick=guard(()=>{if(!confirm('Открыть оригинальную тестовую ROM и новый проект? Несохранённый проект будет заменён.'))return;loadDemo(C.demo());$('lrScript').value=DEMO_SCRIPT;$('lrWarm').value='8';$('lrStride').value='4';$('lrSlot').value='0';$('lrCamera').value='ppu';$('lrSource').value='original';$('lrRamX').value='0022';$('lrRamY').value='';controls();msg('Scroll Lab: удерживайте RIGHT, затем LEFT. Камера и стенка известны только тестовой ROM.');});
 $('lrPortScript').onclick=guard(()=>{const c=getSource($('lrSource').value)?.project?.porting;if(!c)throw Error('В проекте нет сценария Porting Assistant');$('lrScript').value=formatScript(parseScript(formatScript(c.segments)));$('lrWarm').value=String(c.warmup);msg('Сценарий скопирован. Проверьте источник ROM.');});
 $('lrSource').onchange=()=>{clear();msg('Источник изменён.');};$('lrCamera').onchange=controls;
 $('lrCancel').onclick=()=>{ticket++;running=false;msg('Запись отменена.');controls();};
 $('lrRun').onclick=async()=>{
  if(running)return;const t=++ticket;running=true;clear();msg('Запись кадров…');
  try{
   const source=$('lrSource').value,src=getSource(source),cameraMode=$('lrCamera').value;
   const result=await C.capture({bytes:src?.bytes,romName:src?.project.romName,source,segments:parseScript($('lrScript').value),warmup:numeric('lrWarm'),stride:numeric('lrStride'),playerSlot:numeric('lrSlot'),cameraMode,ramX:cameraMode==='ram'?address('lrRamX'):0,ramY:cameraMode==='ram'?address('lrRamY',true):null,cancel:()=>t!==ticket||!visible,onProgress:(n,total)=>{if(t===ticket)msg('Запись '+n+'/'+total+' кадров…');}});
   if(t!==ticket)return;report=result.report;selected=-1;
   if(result.pixels){const im=last.createImageData(256,240);im.data.set(result.pixels);last.putImageData(im,0,0);}
   select('lrBrushTile',report.arts.map(a=>[a.id,'Тайл #'+a.id]));
   select('lrObservation',report.objects.map(o=>[o.id,'Кадр '+o.frame+' · OAM '+o.slot+' · ('+o.x+','+o.y+')']),report.objects.find(o=>o.slot!==report.playerSlot)?.id);
   $('lrName').value='Recovered '+(src.project.levels.length+1);
   msg(report.w?'Запись завершена. Проверьте графику, коллизии и объекты.':'Нет пригодных снимков. Попробуйте увеличить прогрев или сменить область/сценарий.');render();
  }catch(e){if(t===ticket)msg(e.message);}
  finally{if(t===ticket){running=false;controls();}}
 };
 $('lrLayer').onchange=()=>draw();$('lrObservation').onchange=()=>draw();
 canvas.onclick=ev=>{
  if(!report?.w)return;const b=canvas.getBoundingClientRect(),x=Math.floor((ev.clientX-b.left)/b.width*report.w),y=Math.floor((ev.clientY-b.top)/b.height*report.h);if(x<0||y<0||x>=report.w||y>=report.h)return;
  selected=y*report.w+x;const q=report.cells[selected],brush=$('lrBrush').value;
  if(brush==='solid'){if(report.placements.some(p=>p.x===x&&p.y===y)){msg('Сначала удалите объект из этой ячейки.');return;}q.solid=1;}
  if(brush==='empty')q.solid=0;
  if(brush==='tile'&&report.arts[Number($('lrBrushTile').value)])q.selected=Number($('lrBrushTile').value);
  if(brush==='blank')q.selected=null;
  render();
 };
 $('lrCellUse').onclick=guard(()=>{const q=report.cells[selected],v=Number($('lrCellVariant').value);if(q.variants.some(a=>a.id===v)){q.selected=v;render();}});
 $('lrApply').onclick=guard(()=>{if(!confirm('Отметить предполагаемые препятствия как коллизии? Это гипотезы, а не результат анализа кода.'))return;for(const q of report.cells)if(q.blocked&&!q.pass&&q.selected!==null&&!report.placements.some(p=>p.x===q.x-report.x&&p.y===q.y-report.y))q.solid=1;render();});
 $('lrAddObject').onclick=guard(()=>{C.place(report,Number($('lrObservation').value),$('lrObjectType').value);render();});
 $('lrRemoveObject').onclick=guard(()=>{const i=Number($('lrPlaced').value);if(report.placements[i])report.placements.splice(i,1);render();});
 $('lrExport').onclick=guard(()=>download('level-recovery.json',JSON.stringify(report),'application/json'));
 $('lrImport').onclick=guard(()=>{
  const unknown=report.cells.filter(c=>c.selected===null).length;
  if(!confirm('Добавить уровень '+report.w+'×'+report.h+'? '+unknown+' пустых ячеек будут прозрачными. Коллизии только заданные вручную; старт, выход и физика требуют настройки.'))return;
  const p=getSource($('lrSource').value).project,i=C.importLevel(p,report,$('lrName').value.trim());
  status('Добавлен уровень #'+i+' · '+report.w+'×'+report.h);onImport(i);
 });
 controls();return {show,hide,invalidate};
}
