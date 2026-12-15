import {buildLogic,makeSymbols,hex} from './game-logic.mjs?v=0.8.0';
import {sha256} from './runtime-analysis.mjs?v=0.8.0';
const tabs=['functions','ram','calls','loops','conflicts'];
const $=id=>document.getElementById(id);
const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
const val=(n,w=4)=>n==null?'—':'$'+hex(n,w);
const num=n=>n==null?'—':n.toLocaleString('ru-RU');
const addr=(a,o)=>val(a)+' / '+val(o,8);
const state=(s,n)=>n?(s?'статика + трасса':'трасса'):s?'только статика':'не наблюдался';
export function mountLogic({getSource,getLiveReport,getDynamicEvidence,download,status}){
  let model=null,report=null,hash=null,view='functions',page=0,generation=0,busy=false,selection=null;
  const set=(id,t)=>{$(id).textContent=t;};
  const sourceAnnotations=()=>getSource().project.logic?.[hash]||{ram:{},functions:{}};
  function select(kind,key,name){
    selection={kind,key};set('logicSelected',(kind==='ram'?'RAM $':'PRG +$')+key);$('logicName').value=name||'';controls();
  }
  function resetSelection(){selection=null;set('logicSelected','Выберите RAM или PRG-адрес в таблице');$('logicName').value='';}
  function controls(){
    for(const id of ['logicLive','logicDynamic','logicClear'])$(id).disabled=busy||!getSource().bytes;
    for(const id of ['logicExport','logicHeader'])$(id).disabled=busy||!model;
    for(const id of ['logicName','logicSave','logicRemove'])$(id).disabled=busy||!model||!selection;
  }
  function labelButton(kind,key,title,name){
    if(key==null)return title;
    const b=el('button',title);b.className='logic-address';b.onclick=()=>select(kind,key,name);return b;
  }
  function render(){
    for(const t of tabs)$('logicTab-'+t).classList.toggle('active',t===view);
    const m=model;
    $('logicMetrics').replaceChildren(...tabs.map((t,i)=>{const d=el('div');d.className='metric';d.append(el('small',['Функции-кандидаты','Адреса RAM','Вызовы JSR','Обратные переходы','Спорные инструкции'][i]),el('strong',num(m?.[t].length||0)));return d;}));
    set('logicInfo',m?(m.trace?'Трасса: '+num(m.trace.recordedInstructions)+' инструкций'+(m.trace.legacy?' · legacy (нет RAM/переходов)':''):'Статический снимок · трасса не подключена')+' · SHA-256 '+m.romSha256.slice(0,12)+'…':'Откройте ROM для анализа.');
    const headers={functions:['CPU / PRG offset','Имя','Источник кандидата','Входы (trace)','JSR (trace)','Доказательства'],ram:['RAM','Имя','Область','Чт./Зап. (trace)','Min–Max / Last','PC записи','Статика R/W'],calls:['Откуда CPU / PRG','Куда CPU / PRG','Статические кандидаты вызывающей функции','Вызовы (trace)','Источник'],loops:['Откуда CPU / PRG','Куда CPU / PRG','Переходы (trace)','Источник'],conflicts:['CPU / PRG','Инструкция','Причины','Пересекается с CPU','Входы / полные / операнд','Доказательства']};
    const values=(x,buttons=false)=>{
      if(view==='functions')return [buttons?labelButton('functions',x.offset===null?null:hex(x.offset,8),addr(x.address,x.offset),x.name):addr(x.address,x.offset),x.name||'—',x.kinds.join(', '),num(x.starts),num(x.calls),state(x.staticCandidate,x.starts||x.calls)];
      if(view==='ram')return [buttons?labelButton('ram',hex(x.address),val(x.address),x.name):val(x.address),x.name||'—',x.region,num(x.reads)+' / '+num(x.writes),val(x.min,2)+'–'+val(x.max,2)+' / '+val(x.last,2),x.writers.map(a=>val(a)).join(', ')||'—',x.staticReaders.length+' / '+x.staticWriters.length];
      if(view==='calls')return [addr(x.from,x.fromOffset),addr(x.to,x.toOffset),x.callerCandidates.map(a=>val(a)).join(', ')||'—',num(x.count),state(x.staticCandidate,x.count)];
      if(view==='loops')return [addr(x.from,x.fromOffset),addr(x.to,x.toOffset),num(x.count),state(x.staticCandidate,x.count)];
      return [addr(x.address,x.offset),x.asm,x.flags.join(', '),x.overlaps.map(a=>val(a)).join(', ')||'—',[x.starts,x.fullMatches,x.operandFetches].map(num).join(' / '),x.evidence];
    };
    const q=$('logicQuery').value.trim().toUpperCase(),rows=(m?.[view]||[]).filter(x=>!q||values(x).join(' ').toUpperCase().includes(q));page=Math.max(0,Math.min(page,Math.ceil(rows.length/80)-1));
    const head=el('tr');for(const h of headers[view])head.append(el('th',h));$('logicHead').replaceChildren(head);
    $('logicRows').replaceChildren(...rows.slice(page*80,page*80+80).map(x=>{const tr=el('tr');for(const v of values(x,true)){const td=el('td');if(typeof v==='string')td.textContent=v;else td.append(v);tr.append(td);}return tr;}));
    set('logicPage',rows.length?(page*80+1)+'–'+Math.min(rows.length,page*80+80)+' / '+rows.length:'Нет записей');$('logicPrev').disabled=page===0;$('logicNext').disabled=(page+1)*80>=rows.length;controls();
  }
  function build(){
    const s=getSource();model=buildLogic({rom:s.rom,pro:s.pro,config:s.cfg,hash,report,annotations:sourceAnnotations()});render();
  }
  async function refresh(loader){
    const token=++generation;busy=true;controls();set('logicStatus','Проверяю SHA-256 и собираю модель…');
    try{
      const s=getSource();if(!s.bytes||!s.rom)throw Error('Откройте ROM.');
      const next=loader?await loader():report,digest=await sha256(s.bytes);
      if(token!==generation)return;
      const now=getSource();if(now.bytes!==s.bytes)throw Error('ROM изменилась.');
      const nextModel=buildLogic({rom:now.rom,pro:now.pro,config:now.cfg,hash:digest,report:next,annotations:now.project.logic?.[digest]});
      hash=digest;report=next;model=nextModel;page=0;resetSelection();set('logicStatus',next?'Трасса принята · SHA-256 и байты PRG совпадают.':'Статические кандидаты · запишите трассу для проверки.');
    }catch(e){if(token===generation){set('logicStatus',e.message);status(e.message,true);}}
    finally{if(token===generation){busy=false;render();}}
  }
  function save(remove){
    try{
      if(!model||!selection||busy)return;
      const p=getSource().project,k=selection.kind,a=selection.key,n=$('logicName').value.trim();
      if(!remove&&!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(n))throw Error('Имя C++: латинские буквы, цифры и _, первый символ не цифра (до 64).');
      p.logic??={};if(!p.logic[hash]&&Object.keys(p.logic).length>=8)throw Error('Достигнут лимит 8 ROM-контекстов в проекте.');
      const ctx=p.logic[hash]??={ram:{},functions:{}};
      if(!remove&&!Object.hasOwn(ctx[k],a)&&Object.keys(ctx[k]).length>=(k==='ram'?2048:1024))throw Error('Достигнут лимит символов.');
      if(remove)delete ctx[k][a];else ctx[k][a]=n;
      $('logicName').value=remove?'':n;build();set('logicStatus',remove?'Имя удалено.':'Имя сохранено в проекте. Сохраните проект JSON.');
    }catch(e){set('logicStatus',e.message);status(e.message,true);}
  }
  $('logicLive').onclick=()=>refresh(getLiveReport);
  $('logicDynamic').onclick=()=>refresh(()=>{const e=getDynamicEvidence();if(!e)throw Error('Сначала объедините трассу в Dynamic Analysis Pro.');return e.report;});
  $('logicClear').onclick=()=>{report=null;return refresh();};
  $('logicExport').onclick=()=>{if(model)download('game-logic-v08.json',JSON.stringify(model,null,2),'application/json');};
  $('logicHeader').onclick=()=>{if(model)download('game_symbols.h',makeSymbols(model));};
  $('logicSave').onclick=()=>save(false);$('logicRemove').onclick=()=>save(true);
  for(const t of tabs)$('logicTab-'+t).onclick=()=>{view=t;page=0;render();};
  $('logicQuery').oninput=()=>{page=0;render();};$('logicPrev').onclick=()=>{page--;render();};$('logicNext').onclick=()=>{page++;render();};
  return {getModel(){return model;},invalidate(){generation++;busy=false;model=null;report=null;hash=null;resetSelection();set('logicStatus','ROM изменилась · профиль сброшен.');render();},show(){if(!getSource().bytes){this.invalidate();return;}if(hash&&!busy){try{build();}catch(e){set('logicStatus',e.message);}}else if(!busy)return refresh();}};
}
