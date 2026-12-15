(function(){
  'use strict';
  const A=window.NESAnalyzer,$=id=>document.getElementById(id), PAGE=200;
  let rom=null,result=null,entries=[],filename='',page=0,cpp='';
  const hx=n=>'$'+A.hex(n), byte=n=>A.hex(n,2);
  const fmt=n=>Number(n).toLocaleString('ru-RU');
  function status(text,type=''){const e=$('status');e.className='status'+(type?' '+type:'');e.textContent=text;}
  function make(tag,content,cls){const el=document.createElement(tag);if(content!==undefined)el.textContent=content;if(cls)el.className=cls;return el;}
  function tr(cells,codeColumns=[]){const e=make('tr');cells.forEach((v,i)=>e.append(make('td',v,codeColumns.includes(i)?'code':'')));return e;}
  function table(id,rows,empty='Нет данных'){const el=$(id);el.replaceChildren();if(rows.length)el.append(...rows);else{const r=make('tr'),c=make('td',empty,'muted');c.colSpan=4;r.append(c);el.append(r);}}
  function download(name,content,type='text/plain'){const u=URL.createObjectURL(new Blob([content],{type}));const a=make('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  function tab(id){document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===id));document.querySelectorAll('.section').forEach(el=>el.classList.toggle('show',el.id===id));}
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
  function gotoAddress(addr){$('query').value=hx(addr);page=0;renderAsm();tab('asm');}
  function metric(label,value){const e=make('div',undefined,'metric');e.append(make('span',label),make('strong',value));return e;}
  function renderHeader(){
    $('filename').textContent=filename;
    const values=rom?[['Формат',rom.format],['Mapper',rom.mapper+' / '+rom.submapper],['PRG-ROM',fmt(rom.prgBytes)+' B'],['CHR-ROM',fmt(rom.chrBytes)+' B'],['Инструкций',result?fmt(result.stats.decoded):'—'],['Диагностика',result?fmt(result.issues.length):'—']]:[['Файл','—']];
    $('overview').replaceChildren(...values.map(([k,v])=>metric(k,v)));
    $('vectors').replaceChildren();
    if(result)for(const [name,addr] of Object.entries(result.vectors)){let e=make('div',undefined,'entry'),btn=make('button',hx(addr));btn.onclick=()=>gotoAddress(addr);e.append(make('span',name),btn);$('vectors').append(e);}
    $('manual-list').textContent=entries.length?entries.map(hx).join(', '):'Нет ручных входов';
    $('coverage').textContent=result?fmt(result.stats.physicalCodeBytes)+' / '+fmt(result.stats.prgBytes)+' B · '+(result.stats.coverage*100).toFixed(2)+'%':'—';
    $('progress').style.width=result?(result.stats.coverage*100)+'%':'0';
    $('blockCount').textContent=result?fmt(result.blocks.length)+' блоков · '+fmt(result.stats.unclassifiedBytes)+' B не классифицировано':'';
    for(const id of ['asmExport','jsonExport','cppExport','add','clear'])$(id).disabled=!result;
  }
  function renderAsm(){const q=$('query').value.toUpperCase().trim(),list=result?result.instructions.filter(i=>[hx(i.addr),i.bytes?.map(byte).join(' '),i.asm||i.error].join(' ').toUpperCase().includes(q)):[];const max=Math.max(0,Math.ceil(list.length/PAGE)-1);page=Math.min(max,page);const functions=new Map(result?.functions.map(f=>[f.address,f.kinds.join(', ')]));
    table('asmRows',list.slice(page*PAGE,(page+1)*PAGE).map(i=>{const hint=[functions.get(i.addr),i.error,i.vectorRegion?'Векторы IRQ/NMI/RESET':null,i.overlaps?.length?'OVERLAP '+i.overlaps.map(hx).join(', '):null,!i.official&&!i.error?(i.category==='jam'?'KIL/JAM · остановка при исполнении':i.category==='unstable'?'Unstable · без C++':'Undocumented · '+i.cycles+' cyc'):null,i.resolvedIndirect!==null&&i.resolvedIndirect!==undefined?'→ '+hx(i.resolvedIndirect):null].filter(Boolean).join(' · ');const row=tr([hx(i.addr),(i.bytes||[]).map(byte).join(' '),i.error?(i.asm?i.asm+' (неполная)':'НЕ ПОДДЕРЖИВАЕТСЯ'):i.asm,hint],[0,1,2]);if(i.error||i.category==='jam'||i.category==='unstable')row.className='warn';return row;}));
    $('results').textContent=list.length?fmt(page*PAGE+1)+'–'+fmt(Math.min((page+1)*PAGE,list.length))+' из '+fmt(list.length):'0 инструкций';
    $('prev').disabled=page===0;$('next').disabled=page===max;
  }
  function renderFlow(){const fs=result?.functions||[],blocks=result?.blocks||[],edges=result?.edges||[];const byPC=new Map();for(let e of edges){if(!byPC.has(e.from))byPC.set(e.from,[]);byPC.get(e.from).push(e);}
    const fr=fs.slice(0,500).map(f=>{let r=tr(['',f.kinds.join(', ')]),b=make('button',hx(f.address));b.onclick=()=>gotoAddress(f.address);r.firstChild.append(b);return r;});table('functions',fr);
    table('blocks',blocks.slice(0,500).map(b=>tr([hx(b.start),hx(b.last),String(b.count),(byPC.get(b.last)||[]).map(e=>e.type+' → '+hx(e.to)).join(' · ')],[0,1])));
    $('flowInfo').textContent=blocks.length>500||fs.length>500?'Первые 500 каждой таблицы; полный граф доступен в JSON.':'Полный граф доступен в JSON.';
  }
  function renderMemory(){let q=$('memQuery').value.trim().toUpperCase(),list=(result?.memory||[]).filter(m=>[hx(m.pc),hx(m.address),m.kind,m.device,m.mode].join(' ').toUpperCase().includes(q));
    table('memoryRows',list.slice(0,500).map(m=>tr([hx(m.pc),hx(m.address)+(m.dynamic?' + dynamic':''),m.kind,m.device+(m.dynamic?' (не подтверждено)':'')],[0,1])));$('memCount').textContent=fmt(Math.min(500,list.length))+' / '+fmt(list.length);
  }
  function renderIssues(){const issues=result?.issues||[];$('issueSummary').textContent=!result?'Анализ не выполнен':issues.length?fmt(issues.length)+' диагностических записей. Экспорт будет частичным.':'Статических ошибок на обнаруженных путях нет. Полное покрытие не доказано.';$('issueSummary').className='status '+(issues.length?'warn':'muted');
    table('issueRows',issues.slice(0,500).map(i=>tr([hx(i.address),i.kind,(i.source===null?'':'от '+hx(i.source)+' · ')+i.message],[0])),issues.length?'':'Нет обнаруженных проблем.');}
  function renderCpp(){cpp=result?A.generateCpp(result):'';$('cppStatus').textContent=result?'Сгенерировано '+fmt(result.instructions.length)+' меток. '+(result.issues.length?'Обнаружены ограничения; неизвестные адреса останавливают выполнение.':'Аппаратная логика и непосещённые пути не восстановлены.'):'Нет результатов.';$('cppCode').textContent=cpp.length>50000?cpp.slice(0,50000)+'\n// Предпросмотр ограничен. Полный код — в скачиваемом файле.':cpp;}
  function renderAll(){renderHeader();renderAsm();renderFlow();renderMemory();renderIssues();renderCpp();}
  function analyze(){page=0;try{if(!rom||!rom.supported){result=null;status('Для этой конфигурации доступен только заголовок. Статическая трансляция поддерживает Mapper 0, 16/32 КиБ PRG.','warn');}else{result=A.analyze(rom,{entries});status('Обнаружено '+fmt(result.stats.decoded)+' инструкций. '+(result.issues.length?'Есть неподдержанные или неоднозначные пути.':'Статические пути проанализированы; полнота не гарантируется.'),result.issues.length?'warn':'ok');}}catch(e){result=null;status(e.message,'bad');}renderAll();}
  function open(bytes,name){rom=null;result=null;entries=[];filename=name;$('query').value='';$('memQuery').value='';try{rom=A.parseRom(bytes);analyze();}catch(e){status(e.message,'bad');renderAll();}}
  $('choose').onclick=()=>$('file').click();$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>64*1024*1024)throw Error('Максимальный размер файла 64 МиБ');open(new Uint8Array(await f.arrayBuffer()),f.name);}catch(err){status(err.message,'bad');}finally{e.target.value='';}};
  $('demo').onclick=()=>open(A.demoRom(),'Оригинальное NROM-демо · counter loop');
  $('opcodeDemo').onclick=()=>open(A.opcodeDemo(),'Оригинальное opcode-демо · NOP / LAX / SAX / SLO / KIL');
  $('add').onclick=()=>{const raw=$('manual').value.trim().replace(/^\$|^0x/i,'');if(!/^[0-9a-f]{1,4}$/i.test(raw)){status('Введите адрес, например $C100.','warn');return;}const address=parseInt(raw,16);if(address<0x8000){status('Точки входа должны быть в PRG $8000–$FFFF.','warn');return;}if(entries.length>=256){status('Лимит 256 ручных точек.','warn');return;}if(!entries.includes(address))entries.push(address);$('manual').value='';analyze();gotoAddress(address);};
  $('clear').onclick=()=>{entries=[];analyze();};$('query').oninput=()=>{page=0;renderAsm();};$('memQuery').oninput=renderMemory;$('prev').onclick=()=>{page--;renderAsm();};$('next').onclick=()=>{page++;renderAsm();};
  $('asmExport').onclick=()=>{if(result)download('rom_analysis.asm',A.disassembly(result));};
  $('jsonExport').onclick=()=>{if(result){const {prg,...meta}=rom;download('rom_analysis.json',JSON.stringify({schema:'NES-VGA-analysis',version:1,meta,...result},null,2),'application/json');}};
  $('cppExport').onclick=()=>{if(result)download('rom_logic.hpp',cpp);};
  $('demo').click();
})();
