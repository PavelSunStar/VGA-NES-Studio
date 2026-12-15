import * as KM from './native-kernels.js?v=0.21.0';
import {makePipeline,uniqueName} from './native-pipeline.mjs?v=0.21.0';
import {makeTranslator} from './native-translator.mjs?v=0.21.0';
import {parseScript} from './recovery-core.mjs?v=0.15.0';
const K=KM.default||globalThis.NESNativeKernels;
export function mountPipeline({S,E,A,Demo,getProject,loadDemo,download,status,onBuild,onLibraryChange}){
 const P=makePipeline({S,E,Demo}),T=makeTranslator({S,A,Demo}),$=id=>document.getElementById(id),txt=(id,v)=>{$(id).textContent=v;},msg=v=>txt('npStatus',v);
 let p=null,index=-1,rows=[],ticket=0,running=false,visible=false;
 const list=()=>p?.nativeKernels||[],guard=fn=>()=>{try{fn();}catch(e){msg(e.message);}};
 function opts(el,items,selected){el.replaceChildren(...items.map(([id,label])=>{const o=document.createElement('option');o.value=String(id);o.textContent=label;return o;}));el.value=String(selected);}
 function int(id){const t=$(id).value.trim(),n=Number(t);if(!t||!Number.isInteger(n))throw Error('Введите целое число: '+id);return n;}
 function sync(){
  const a=list();$('npCount').textContent=a.length+' / '+K.MAX_LIBRARY+' ядер · сохраняются в проекте';
  const mapChoices=a.flatMap((e,i)=>e.ir.kind==='records-ff3'?[]:[[i,e.ir.name+' · '+e.ir.outputCount+' B']]),objChoices=a.flatMap((e,i)=>e.ir.kind==='records-ff3'?[[i,e.ir.name+' · '+e.ir.outputCount/3+' записей']]:[]);
  if(index<0||index>=a.length)index=a.length?0:-1;
  const mapOld=Number($('npMap').value),objOld=Number($('npObjects').value),levOld=Number($('npLevel').value);
  opts($('npKernel'),a.map((e,i)=>[i,e.ir.name+' · '+e.ir.kind]),index);
  opts($('npMap'),mapChoices,mapChoices.some(([n])=>n===mapOld)?mapOld:mapChoices[0]?.[0]??-1);
  opts($('npObjects'),[[-1,'Без таблицы объектов'],...objChoices],objChoices.some(([n])=>n===objOld)?objOld:-1);
  opts($('npLevel'),p.levels.map((l,i)=>[i,l.name+' · '+l.w+'×'+l.h]),p.levels[levOld]?levOld:0);
  for(const id of ['npApply','npDelete','npDuplicate','npIR','npInput'])$(id).disabled=index<0||running;
  $('npHeader').disabled=!a.length||running;$('npPreview').disabled=$('npBuild').disabled=!mapChoices.length||running;
  $('npDemo').disabled=$('npImport').disabled=$('npEncode').disabled=running;$('npCancel').disabled=!running;
  $('npLoadObjects').disabled=running;
  loadEditor();
 }
 function loadEditor(){
  const e=list()[index];$('npIR').value=e?JSON.stringify(e.ir,null,2):'';$('npInput').value=e?K.formatInput(e.input):'';
  txt('npOrigin',e?(e.origin?'Источник записан: PRG +$'+e.origin.sourceOffset.toString(16).toUpperCase()+' · SHA-256 '+e.origin.romSha256.slice(0,12)+'… · не новая проверка NES':'Авторское / импортированное ядро без подтверждения NES'):'Нет сохранённых ядер. Сохраните ядро в Translator, импортируйте JSON или создайте из карты.');
  txt('npOutput',e?e.input.length+' B → '+e.ir.outputCount+' B · '+e.ir.kind:'');
 }
 function numberInput(row,key,min,max){const el=document.createElement('input');el.type='number';el.min=String(min);el.max=String(max);el.value=String(row[key]);el.style.width='65px';el.onchange=()=>{row[key]=el.value.trim()===''?NaN:Number(el.value);};return el;}
 function selectInput(row,key,choices){const el=document.createElement('select');opts(el,choices,row[key]);el.onchange=()=>{row[key]=key==='type'?el.value:Number(el.value);if(key==='type')rowCount();};return el;}
 function rowCount(){txt('npRowCount',rows.length+' записей · '+rows.filter(r=>r.type!=='ignore').length+' назначенных');}
 function drawRows(){
  $('npRows').replaceChildren(...rows.map((r,i)=>{
   const tr=document.createElement('tr'),req=document.createElement('input'),del=document.createElement('button');
   req.type='checkbox';req.checked=r.required;req.onchange=()=>{r.required=req.checked;};del.textContent='Удалить';del.onclick=()=>{rows.splice(i,1);drawRows();};
   for(const v of [i+1,r.sourceId??'—',numberInput(r,'x',0,127),numberInput(r,'y',0,127),selectInput(r,'type',[['ignore','Не использовать'],...E.TYPES.map(v=>[v,v])]),selectInput(r,'sprite',p.sprites.map((_,i)=>[i,'#'+i])),numberInput(r,'frames',1,8),req,numberInput(r,'range',0,8),numberInput(r,'speed',1,3),selectInput(r,'sound',[[-1,'Нет'],...p.tracks.map((t,i)=>[i,t.name])]),del]){
    const td=document.createElement('td');if(typeof v==='object')td.append(v);else td.textContent=String(v);tr.append(td);
   }return tr;
  }));rowCount();$('npAddRow').disabled=rows.length>=64||running;
 }
 function settings(){
  const solid=$('npSolid').value.trim();if(solid&&!/^\d{1,3}(?:\s*,\s*\d{1,3})*$/.test(solid))throw Error('Коллизии: список ID через запятую');
  if($('npMap').value==='')throw Error('Выберите ядро карты');return {mapIndex:Number($('npMap').value),name:$('npName').value.trim(),w:int('npW'),h:int('npH'),mapping:$('npMapping').value,solidIds:solid?solid.split(',').map(Number):[],points:{sx:int('npSX'),sy:int('npSY'),gx:int('npGX'),gy:int('npGY')},rows};
 }
 function preview(){
  const s=settings(),l=P.map(p,s.mapIndex,s),c=$('npCanvas'),cell=Math.max(2,Math.min(32,Math.floor(512/Math.max(l.w,l.h))));c.width=l.w*cell;c.height=l.h*cell;
  const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
  const tiles=p.tiles.map(t=>{const c=document.createElement('canvas');c.width=c.height=16;const ctx=c.getContext('2d');for(let i=0;i<256;i++){ctx.fillStyle=p.palette[t.p[i]];ctx.fillRect(i%16,i>>4,1,1);}return c;});
  for(let i=0;i<l.map.length;i++){const x=i%l.w*cell,y=Math.floor(i/l.w)*cell;ctx.drawImage(tiles[l.map[i]],x,y,cell,cell);if(l.col[i]){ctx.fillStyle='#ff634744';ctx.fillRect(x,y,cell,cell);}}
  function mark(x,y,color){if(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<l.w&&y<l.h){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(x*cell+1,y*cell+1,cell-2,cell-2);}}
  mark(s.points.sx,s.points.sy,'#65f4b1');mark(s.points.gx,s.points.gy,'#ffe88b');for(const r of rows)if(r.type!=='ignore')mark(r.x,r.y,'#ffd563');
  txt('npMapInfo',l.w+' × '+l.h+' · '+l.col.reduce((a,b)=>a+b,0)+' твёрдых клеток · '+rows.filter(r=>r.type!=='ignore').length+' объектов (зелёный старт, жёлтый выход/объекты)');msg('Предпросмотр карты готов.');
 }
 function resetDraft(){rows=[];drawRows();txt('npMapInfo','Обновите предпросмотр после изменений.');const c=$('npCanvas');c.width=c.height=1;}
 function invalidate(){ticket++;running=false;p=null;index=-1;rows=[];}
 function show(selected){visible=true;const current=getProject();if(p!==current){p=current;index=-1;resetDraft();}if(Number.isInteger(selected))index=selected;sync();drawRows();}
 function hide(){visible=false;if(running){ticket++;running=false;sync();msg('Запись отменена.');}}
 $('npKernel').onchange=guard(()=>{index=Number($('npKernel').value);loadEditor();});
 $('npApply').onclick=guard(()=>{
  const old=list()[index],ir=K.parseIR($('npIR').value),input=K.parseInput($('npInput').value);
  const origin=old.ir.kind===ir.kind&&old.ir.outputCount===ir.outputCount&&JSON.stringify(old.input)===JSON.stringify(input)?old.origin:null;
  K.saveEntry(p,{ir,input,origin},index);sync();onLibraryChange?.();msg('Изменения сохранены в проекте. Сцены не изменены; соберите новую карту явно.');
 });
 $('npDuplicate').onclick=guard(()=>{const e=K.validateEntry(list()[index]);e.ir.name=uniqueName(list(),'nes_variant');e.origin=null;index=K.saveEntry(p,e);sync();onLibraryChange?.();msg('Авторская копия добавлена.');});
 $('npDelete').onclick=guard(()=>{if(!confirm('Удалить ядро из библиотеки? Уже созданные уровни сохранятся.'))return;const a=list().slice();a.splice(index,1);K.validateLibrary(a);p.nativeKernels=a;index=-1;resetDraft();sync();onLibraryChange?.();msg('Ядро удалено.');});
 $('npImport').onclick=guard(()=>{const e=K.importEntry($('npJSON').value);index=K.saveEntry(p,e);$('npJSON').value='';sync();onLibraryChange?.();msg('Импортировано авторское ядро; флаг проверки из JSON не принимается.');});
 $('npEncode').onclick=guard(()=>{const e=P.encodeLevel(p,Number($('npLevel').value),$('npFormat').value,uniqueName(list(),'nes_level'));index=K.saveEntry(p,e);sync();onLibraryChange?.();$('npMap').value=String(index);const l=p.levels[Number($('npLevel').value)];$('npW').value=String(l.w);$('npH').value=String(l.h);$('npMapping').value=[...new Set(l.map)].map(v=>v+'='+v).join(',');$('npSolid').value='';msg('Карта закодирована. Коллизии задайте отдельно: один ID может использоваться и как фон, и как стенка.');});
 $('npHeader').onclick=guard(()=>download('native_kernels.h',K.libraryHeader(list())));
 $('npObjects').onchange=()=>{msg('Выбор таблицы изменён. Нажмите «Загрузить записи» для замены черновика.');};
 $('npLoadObjects').onclick=guard(()=>{const i=Number($('npObjects').value);if(i<0){rows=[];}else rows=P.records(p,i);drawRows();msg('Поля x/y/ID загружены; назначьте роли вручную.');});
 $('npAddRow').onclick=guard(()=>{if(rows.length>=64)throw Error('Лимит 64 объекта');rows.push({x:int('npSX'),y:int('npSY'),sourceId:null,type:'coin',sprite:0,frames:1,required:false,range:1,speed:1,sound:-1});drawRows();});
 $('npPreview').onclick=guard(preview);
 $('npBuild').onclick=guard(()=>{const s=settings(),r=P.append(p,s);status('Создан уровень #'+(r.index+1)+' · '+s.name);msg('Уровень добавлен. '+r.warnings.join('; '));onBuild(r.index);});
 $('npCancel').onclick=()=>{ticket++;running=false;sync();msg('Запись отменена.');};
 $('npDemo').onclick=async()=>{
  if(running||!confirm('Открыть оригинальный Native Pipeline Lab вместо текущего проекта?'))return;
  const d=P.demo();loadDemo(d);p=getProject();const t=++ticket;running=true;sync();drawRows();msg('Восстановление четырёх учебных ядер…');
  try{const report=await T.capture({bytes:d.bytes,romName:p.romName,segments:parseScript('1 NONE'),cancel:()=>ticket!==t||!visible});
   if(t!==ticket)return;const entries=report.kernels.map((k,i)=>K.fromCapture(K.makeIR(k,i),k.input,k,report));K.validateLibrary(entries);p.nativeKernels=entries;index=0;running=false;sync();onLibraryChange?.();
   $('npMap').value='0';$('npObjects').value='1';$('npName').value='Recovered room 1';for(const [id,v] of Object.entries({npW:16,npH:12,npSX:1,npSY:9,npGX:14,npGY:9}))$(id).value=String(v);
   $('npMapping').value='0=0,1=1,2=2,3=3';$('npSolid').value='1';rows=P.records(p,1);for(const r of rows){r.type=r.sourceId===1?'coin':r.sourceId===2?'enemy':'trigger';r.sprite=r.sourceId;r.required=r.type==='coin'||r.type==='trigger';}drawRows();preview();msg('Четыре ядра из NES. Для оригинального демо назначены авторские роли и старт/выход; можно изменить перед сборкой.');
  }catch(e){if(t===ticket)msg(e.message);}finally{if(t===ticket){running=false;sync();drawRows();}}
 };
 return {show,hide,invalidate};
}
