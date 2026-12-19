import * as RM from './runtime-loader.js?v=0.22.0';
import * as KM from './native-kernels.js?v=0.21.0';
const R=RM.default||globalThis.NESRuntimeLoader,K=KM.default||globalThis.NESNativeKernels;
const labels={auto:'Auto (минимум байт)',copy:'Raw copy','rle-cv0':'RLE count/value/0','rle-cv':'RLE count/value','rle-vc':'RLE value/count',library:'Ядро библиотеки'};
export function mountRuntimeLoader({S,E,X,getProject,loadDemo,download,status,onChange}){
 const $=id=>document.getElementById(id),txt=(id,v)=>{$(id).textContent=v;},msg=v=>txt('rlStatus',v);
 let p=null,index=0,report=null;
 const guard=fn=>()=>{try{fn();}catch(e){msg(e.message);}};
 function options(id,values,selected){const e=$(id);e.replaceChildren(...values.map(([v,t])=>{const o=document.createElement('option');o.value=String(v);o.textContent=t;return o;}));e.value=String(selected);}
 function table(id,rows){$(id).replaceChildren(...rows.map(a=>{const tr=document.createElement('tr');for(const v of a){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}return tr;}));}
 function selected(){
  const l=p.levels[index],q=R.choice(p,index),matches=R.matching(p,index);
  const choices=R.modes.map(v=>[v,labels[v]]).concat(matches.map(m=>['kernel:'+m.name,m.name+' · '+m.bytes+' B'+(m.origin?' · наблюдённый источник':' · авторский')]));
  const value=q.map==='library'?'kernel:'+q.kernel:q.map;
  if(!choices.some(([v])=>v===value))choices.push([value,'Несовпадение: '+q.kernel]);
  options('rlMap',choices,value);options('rlCollision',R.modes.map(v=>[v,labels[v]]),q.collision);
  txt('rlMatch',matches.length?'Ядра с точным выходом VGA ID: '+matches.map(m=>m.name).join(', '):'Нет подходящих ядер. Выберите обычный формат или создайте ядро из карты.');
  txt('rlSelectedInfo',l.name+' · '+l.w+' × '+l.h+' · '+l.map.length+' клеток');
 }
 function render(){
  report=R.plan(p,S,E);const s=report.stats;
  $('rlEnabled').checked=report.enabled;
  options('rlLevel',p.levels.map((l,i)=>[i,(i+1)+'. '+l.name]),index);selected();
  txt('rlMapRaw',s.rawBytes+' B');txt('rlMapPacked',s.encodedBytes===null?'—':s.encodedBytes+' B');
  txt('rlSavings',s.encodedBytes===null?'—':(100*(1-s.encodedBytes/s.rawBytes)).toFixed(1)+'%');
  txt('rlRAM',s.activeMapBuffersBytes+' B');txt('rlObjects',s.activeObjectSlots+' слотов');
  txt('rlFramebuffers',s.framebufferEstimate.toLocaleString('ru-RU')+' B');
  txt('rlPayload',s.dataPayloadBytes===null?'—':s.dataPayloadBytes.toLocaleString('ru-RU')+' B');
  txt('rlAssetInfo','Тайлы '+s.assetBytes.tiles+' · спрайты '+s.assetBytes.sprites+' · палитра '+s.assetBytes.palette+' · звук '+s.assetBytes.audio+(s.assetBytes.behaviors?' · профили '+s.assetBytes.behaviors:'')+(s.assetBytes.actions?' · FSM / действия '+s.assetBytes.actions:'')+(s.assetBytes.entities?' · сущности '+s.assetBytes.entities:'')+' · библиотека '+s.libraryBytes+' · упакованные объекты '+s.objectBytes+' B');
  txt('rlIssues',report.issues.length?report.issues.join(' · '):'Ошибок сборки не найдено.');
  txt('rlWarnings',report.warnings.length?report.warnings.join(' · '):'');
  table('rlRows',report.rows.map(r=>[(r.index+1)+'. '+r.name,r.w+'×'+r.h,2*r.cells,r.map?(r.map.kernel?r.map.kernel.name:labels[r.map.kind])+' · '+r.map.bytes.length+' B':'НЕ СОВПАДАЕТ',labels[r.collision.kind]+' · '+r.collision.bytes.length+' B',r.map?r.map.bytes.length+r.collision.bytes.length:'—',r.count]));
  $('rlZip').disabled=$('rlCpp').disabled=!report.enabled||!report.ok;
  msg(report.enabled?(report.ok?'Runtime Loader включён для ZIP Game Engine Pro.':'Сборка заблокирована до исправления ошибок.'):'Выбран обычный экспорт. Включите Runtime Loader для распаковки на устройстве.');
 }
 function show(){const now=getProject();if(now!==p){p=now;index=0;}index=Math.min(index,p.levels.length-1);render();}
 $('rlLevel').onchange=guard(()=>{index=Number($('rlLevel').value);selected();});
 $('rlApply').onclick=guard(()=>{
  const value=$('rlMap').value,kernel=value.startsWith('kernel:')?value.slice(7):null;
  R.setChoice(p,index,{map:kernel?'library':value,collision:$('rlCollision').value,kernel});render();onChange?.();
 });
 $('rlEnabled').onchange=guard(()=>{R.setEnabled(p,$('rlEnabled').checked);render();onChange?.();});
 $('rlAutoAll').onclick=guard(()=>{p.runtimeLoader={...R.config(p),levels:{}};render();onChange?.();});
 $('rlReport').onclick=guard(()=>download('runtime-memory.json',JSON.stringify({schema:report.schema,enabled:report.enabled,ok:report.ok,issues:report.issues,stats:report.stats,levels:report.rows.map(l=>({index:l.index,name:l.name,w:l.w,h:l.h,map:l.map?{kind:l.map.kind,bytes:l.map.bytes.length,kernel:l.map.kernel}:null,collision:{kind:l.collision.kind,bytes:l.collision.bytes.length},objects:l.count}))},null,2),'application/json'));
 $('rlCpp').onclick=guard(()=>{const f=R.generate(p,report);download('runtime_levels.cpp',f.cpp);});
 $('rlZip').onclick=guard(()=>{download('PlatformGame.zip',X.zip(p),'application/zip');status('PlatformGame.zip · Runtime Loader · без ROM');});
 $('rlDemo').onclick=guard(()=>{
  if(!confirm('Открыть оригинальный Runtime Loader Lab вместо текущего проекта?'))return;
  const d=E.demo();d.p.name='Original Runtime Loader Lab';const l=d.p.levels[0],ir={schema:'nes-vga-native-kernel-v1',kind:'rle-cv0',name:'nes_demo_map',outputCount:l.map.length};
  K.saveEntry(d.p,{ir,input:K.encodeMap(l.map,ir.kind),origin:null});
  R.setEnabled(d.p,true);R.setChoice(d.p,0,{map:'library',collision:'auto',kernel:ir.name});loadDemo(d);p=getProject();index=0;render();onChange?.();
 });
 return {show};
}
