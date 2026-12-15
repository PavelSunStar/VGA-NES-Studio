import {mergeRuntime,sha256} from './runtime-analysis.mjs?v=0.8.0';
const fmt=n=>n==null?'—':n.toLocaleString('ru-RU');
const hex=(n,w=4)=>n==null?'—':'$'+n.toString(16).toUpperCase().padStart(w,'0');
const tabs=['banks','functions','ram','edges','io','loads'];
const defs={
 banks:['Банк PRG (8 КиБ)','Смещение','Static only','Runtime only','Both','Unknown'],
 functions:['CPU вход','PRG offset','Вызовы JSR','Статика'],
 ram:['RAM','Чтения','Записи','Min / Max / Last','PC записи'],
 edges:['CPU от','PRG от','CPU к','PRG к','Тип','Раз'],
 io:['Область','Адрес','Записи','Min / Max / Last'],
 loads:['Область','Адрес CPU/PPU','ROM offset','Размер','Загрузки']
};
export function mountDynamic({getSource,getLiveReport,download,status}){
  const $=id=>document.getElementById(id),el=(tag,t)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;return e;};
  let report=null,merged=null,hash=null,generation=0,view='banks',page=0,busy=false;
  const set=(id,s)=>{$(id).textContent=s;};
  function clear(note='Запишите трассу в Debugger Pro или импортируйте JSON.'){
    generation++;report=merged=hash=null;page=0;busy=false;set('dynStatus',note);render();
  }
  function controls(){for(const id of ['dynLive','dynImport'])$(id).disabled=busy||!getSource().rom;$('dynExport').disabled=!merged||busy;$('dynClear').disabled=!report&&!busy;}
  function makeRows(){
    if(!merged)return [];
    if(view==='banks')return merged.banks.map(b=>[b.bank,hex(b.start,6),fmt(b.staticOnly),fmt(b.runtimeOnly),fmt(b.both),fmt(b.unknown)]);
    if(view==='functions')return merged.functions.map(f=>[hex(f.address),hex(f.offset,6),fmt(f.calls),f.staticMatch?'в текущем снимке':'не найдено']);
    if(view==='ram')return merged.ram.filter(r=>$('dynRamRegion').value==='all'||$('dynRamRegion').value==='zp'&&r.address<256||$('dynRamRegion').value==='stack'&&r.address>=256&&r.address<512||$('dynRamRegion').value==='work'&&r.address>=512).map(r=>[hex(r.address),fmt(r.reads),fmt(r.writes),[r.min,r.max,r.last].map(x=>hex(x,2)).join(' / '),r.writers.map(x=>hex(x)).join(', ')]);
    if(view==='edges')return merged.edges.filter(e=>$('dynFlow').value==='all'||e.kind!=='sequential').map(e=>[hex(e.from),hex(e.fromOffset,6),hex(e.to),hex(e.toOffset,6),e.kind,fmt(e.count)]);
    if(view==='io')return merged.io.map(e=>[e.type,hex(e.address),fmt(e.count),[e.min,e.max,e.last].map(x=>hex(x,2)).join(' / ')]);
    return merged.bankLoads.map(e=>[e.type,hex(e.address),hex(e.offset,6),fmt(e.size),fmt(e.count)]);
  }
  function render(){
    controls();$('dynRamRegion').hidden=view!=='ram';$('dynFlow').hidden=view!=='edges';
    const m=merged,metric=$('dynMetrics');metric.replaceChildren();
    if(m){
      const total=m.totals,recorded=total.runtimeOnly+total.both,prg=Object.values(total).reduce((a,b)=>a+b,0);
      for(const [label,value] of [['Инструкций выполнено',fmt(m.recordedInstructions)],['Подтверждённые PRG байты',fmt(recorded)+' / '+fmt(prg)],['Runtime only',fmt(total.runtimeOnly)],['JSR кандидаты',fmt(m.functions.length)],['RAM адреса',fmt(m.ram.length)]]){
        const d=el('div');d.className='metric';d.append(el('small',label),el('strong',value));metric.append(d);
      }
      set('dynInfo',(m.legacy?'Legacy: только покрытие opcode/сохранённых байтов. ':'')+'SHA-256: '+m.romSha256+' · '+(m.staticAvailable?'Статика: '+JSON.stringify(m.config):'Статика недоступна')+' · Вариантов с неизвестным PRG: '+fmt(m.unlocated)+' · Потери coverage: '+fmt(m.coverageDropped)+' · Потери переходов: '+fmt(m.loss.edgesDropped));
      $('dynBar').replaceChildren(...['staticOnly','runtimeOnly','both','unknown'].map(k=>{const e=el('span');e.className='dyn-'+k;e.style.width=(100*total[k]/prg)+'%';e.title=k+': '+fmt(total[k]);return e;}));
    }else{set('dynInfo','Нет объединённого профиля.');$('dynBar').replaceChildren();}
    for(const t of tabs)$('dynTab-'+t).classList.toggle('active',view===t);
    const rows=makeRows(),max=Math.max(0,Math.ceil(rows.length/80)-1);page=Math.min(max,Math.max(0,page));
    const header=el('tr');for(const name of defs[view])header.append(el('th',name));$('dynHead').replaceChildren(header);
    $('dynRows').replaceChildren(...rows.slice(page*80,page*80+80).map(r=>{const tr=el('tr');for(const v of r)tr.append(el('td',v));return tr;}));
    set('dynPage',rows.length?(page*80+1)+'–'+Math.min(rows.length,page*80+80)+' / '+fmt(rows.length):'Нет записей');
    $('dynPrev').disabled=page===0;$('dynNext').disabled=page>=max;
  }
  async function ingest(loader){
    const token=++generation;busy=true;controls();set('dynStatus','Проверка ROM и построение профиля…');
    try{
      const src=getSource();if(!src.bytes||!src.rom)throw Error('Откройте ROM.');
      const next=await loader(),digest=await sha256(src.bytes);if(token!==generation)return;
      const current=getSource(),m=mergeRuntime({rom:current.rom,pro:current.pro,config:current.cfg,hash:digest,report:next});
      report=next;hash=digest;merged=m;page=0;set('dynStatus','Профиль объединён · совпадение SHA-256 подтверждено.');status('Dynamic Analysis Pro · '+fmt(m.recordedInstructions)+' инструкций.');
    }catch(e){if(token===generation){set('dynStatus','Ошибка: '+e.message);status(e.message,true);}}
    finally{if(token===generation){busy=false;render();}}
  }
  $('dynLive').onclick=()=>ingest(getLiveReport);
  $('dynImport').onclick=()=>$('dynFile').click();
  $('dynFile').onchange=()=>{const f=$('dynFile').files[0];$('dynFile').value='';if(!f)return;return ingest(async()=>{if(f.size>48*1024*1024)throw Error('Trace JSON > 48 МиБ.');return JSON.parse(await f.text());});};
  $('dynClear').onclick=()=>clear();
  $('dynExport').onclick=()=>{if(merged)download('nes-dynamic-analysis-v07.json',JSON.stringify(merged,null,2),'application/json');};
  for(const t of tabs)$('dynTab-'+t).onclick=()=>{view=t;page=0;render();};
  $('dynRamRegion').onchange=$('dynFlow').onchange=()=>{page=0;render();};
  $('dynPrev').onclick=()=>{page--;render();};$('dynNext').onclick=()=>{page++;render();};
  return {getEvidence(){return report&&hash?{report,hash}:null;},invalidate:()=>clear('ROM изменилась · загрузите соответствующую трассу заново.'),show(){if(report){const s=getSource();try{merged=mergeRuntime({rom:s.rom,pro:s.pro,config:s.cfg,hash,report});}catch(e){clear(e.message);}}render();}};
}
