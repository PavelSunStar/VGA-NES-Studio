import {addr,hex,parseHex,renderPatterns,renderNametable,sprites} from './nes-debugger.mjs?v=0.8.0';
const $=id=>document.getElementById(id);
const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);return e;};
const text=(id,v)=>{$(id).textContent=String(v);};
function table(id,rows){$(id).replaceChildren(...rows.map(row=>{const tr=make('tr');tr.append(...row.map(v=>make('td',v??'—')));return tr;}));}
function action(label,fn){const b=make('button',label);b.onclick=fn;return b;}
function image(id,pixels){const c=$(id),ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height);for(let i=0,j=0;i<pixels.length;i++,j+=4){const v=pixels[i];im.data[j]=v&255;im.data[j+1]=(v>>>8)&255;im.data[j+2]=(v>>>16)&255;im.data[j+3]=255;}ctx.putImageData(im,0,0);}
function dump(read,start,count=256){const rows=[];for(let i=0;i<count;i+=16){let bytes=[];for(let j=0;j<16&&i+j<count;j++)bytes.push(hex(read(start+i+j),2));rows.push(hex(start+i)+': '+bytes.join(' '));}return rows.join('\n');}
function download(name,data){const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),u=URL.createObjectURL(blob),a=make('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
export function mountDebugger({getSession,getMeta,step,play,pause,isRunning,onToggle=()=>{}}){
  let opened=false,visible=false,tab='cpu',recording=false,ramPage=0,vramPage=0,watchPrevious=new Map();
  const bp=new Set(),watches=new Set();
  function status(s,bad=false){text('debugStatus',s);$('debugStatus').classList.toggle('error',bad);}
  const safe=fn=>async()=>{try{await fn();}catch(e){status(e.message,true);}};
  function session(){return getSession();}
  function requireSession(){const s=session();if(!s)throw Error('Нажмите «Загрузить» или Play, чтобы создать экземпляр ROM.');return s;}
  function sync(s=session()){
    if(!s)return;
    s.setEnabled(opened);s.setRecording(opened&&recording);
    s.breakpoints=new Set(bp);s.watches=new Set(watches);
  }
  function select(t){tab=t;document.querySelectorAll('[data-debug-tab]').forEach(e=>e.classList.toggle('active',e.dataset.debugTab===t));document.querySelectorAll('.debug-view').forEach(e=>e.hidden=e.id!=='debug-'+t);render();}
  function toggle(){
    opened=!opened;$('debugPanel').hidden=!opened;$('debugToggle').classList.toggle('active',opened);$('debugToggle').setAttribute('aria-expanded',String(opened));
    // Turning the inspector off also disables stops and trace, so play is fast.
    if(!opened){recording=false;$('debugRecord').checked=false;}
    sync();render();onToggle(opened);if(opened)$('debugPanel').scrollIntoView({block:'start'});
  }
  function sessionChanged(){watchPrevious.clear();text('debugSearchSummary','—');$('debugSearchResults').replaceChildren();sync();render();}
  function setBp(a,add){if(add){if(bp.size>=64&&!bp.has(a))throw Error('Максимум 64 точки останова');bp.add(a);}else bp.delete(a);sync();render();}
  function watch(a,add){if(add){if(watches.size>=64&&!watches.has(a))throw Error('Максимум 64 RAM адреса');watches.add(a);}else{watches.delete(a);watchPrevious.delete(a);}sync();render();}
  function renderBreakpoints(){
    const e=$('debugBreakpoints');e.replaceChildren(...[...bp].sort((a,b)=>a-b).map(a=>action(addr(a)+' ×',()=>setBp(a,false))));
    if(!bp.size)e.append(make('small','Нет точек останова'));
  }
  function renderCPU(s,snap){
    const {cpu:r}=snap;
    const output=[['PC',addr(r.pc)],['A',addr(r.a,2)],['X',addr(r.x,2)],['Y',addr(r.y,2)],['SP',addr(r.sp,2)],['P',addr(r.p,2)],['CPU cycles',r.cycles.toLocaleString()],['Кадры',snap.frames.toLocaleString()]];
    $('debugRegs').replaceChildren(...output.map(([k,v])=>{const d=make('div');d.append(make('small',k),make('strong',v));return d;}));
    $('debugFlags').replaceChildren(...'NV-BDIZC'.split('').map((f,i)=>{const e=make('span',f);e.className=(r.p&(1<<(7-i)))?'active':'';return e;}));
    const i=snap.lastInstruction;text('debugLast',r.resetPending?'Ожидается RESET':i?addr(i.pc)+'  '+i.bytes.map(b=>hex(b,2)).join(' ')+'  '+i.mnemonic+' → '+addr(i.nextPC)+' · '+i.cycles+' cycles':'—');
    text('debugNext',r.resetPending?'Вектор RESET будет прочитан при выполнении':addr(r.pc)+' · PRG '+addr(s.physical(r.pc),6));
    renderBreakpoints();
  }
  function renderRAM(s){
    text('debugRamDump',dump(a=>s.ram(a),ramPage));text('debugRamRange',addr(ramPage)+'–'+addr(ramPage+255));
    const rows=[...watches].sort((a,b)=>a-b).map(a=>{const v=s.ram(a),prev=watchPrevious.get(a);watchPrevious.set(a,v);const tr=make('tr');tr.append(make('td',addr(a)),make('td',addr(v,2)),make('td',v),make('td',prev===undefined?'—':prev!==v?addr(prev,2)+' → '+addr(v,2):'—'));const td=make('td');td.append(action('×',()=>watch(a,false)));tr.append(td);return tr;});$('debugWatchRows').replaceChildren(...rows);
  }
  function searchRAM(){
    const s=requireSession(),v=parseHex($('debugSearchValue').value,255);
    const hits=[];for(let a=0;a<2048;a++)if(s.ram(a)===v)hits.push(a);
    text('debugSearchSummary',hits.length+' совпадений · показано '+Math.min(hits.length,64));$('debugSearchResults').replaceChildren(...hits.slice(0,64).map(a=>action(addr(a),safe(()=>watch(a,true)))));
  }
  function renderPPU(s,snap){
    const p=s.ppu,r=snap.ppu;
    table('debugPpuRegs',[['Scanline / dot',r.line+' / '+r.dot],['Отложенные PPU dots',r.pendingDots],['VRAM v / t',addr(r.v)+' / '+addr(r.t)],['Fine X',r.fineX],['OAMADDR',addr(r.oamAddress,2)],['BG / sprite pattern',addr(r.backgroundPattern*4096)+' / '+addr(r.spritePattern*4096)],['VBlank / Sprite0 / overflow',[r.vblank,r.sprite0,r.overflow].map(Number).join(' / ')],['Sprite size','8×'+r.spriteSize]]);
    image('debugPatterns',renderPatterns(p,Number($('debugPaletteSelect').value)||0));image('debugNametable',renderNametable(p,Number($('debugNametableSelect').value)||0));
    $('debugPalettes').replaceChildren(...Array.from({length:32},(_,i)=>{const e=make('span',hex(p.vramMem[0x3f00+i]&63,2)),v=p.pixColors[i]||0;e.style.backgroundColor='rgb('+(v&255)+','+((v>>>8)&255)+','+((v>>>16)&255)+')';e.title=addr(0x3f00+i);return e;}));
    text('debugVramDump',dump(a=>p.vramMem[p.vramMirrorTable[a]],vramPage));
  }
  function renderOAM(s,snap){
    text('debugOamInfo','8×'+snap.ppu.spriteSize+' · Y хранится в OAM как верхняя координата минус 1');
    table('debugOamRows',sprites(s.ppu).map(o=>[o.i,o.x,o.y,addr(o.tile,2),o.palette,o.flipX?'H':'—',o.flipY?'V':'—',o.behind?'за BG':'перед BG',addr(o.attr,2)]));
  }
  function eventRows(s,filter,id){
    const rows=s.events.values().filter(filter).slice(-150).reverse().map(e=>[e.cycle,addr(e.pc),e.type,addr(e.address),e.value===undefined?'—':addr(e.value,2),e.offset===undefined?'—':addr(e.offset,6)+' / '+e.size]);
    table(id,rows);
  }
  function renderAPU(s,snap){
    table('debugApuRows',snap.channels.map(c=>[c.name,c.enabled?'ON':'OFF',c.length,c.timer,c.sample]));
    eventRows(s,e=>e.type==='APU write','debugApuEvents');
  }
  function renderMapper(s,snap){
    text('debugMapperInfo','Mapper '+s.nes.rom.mapperType+' · '+(s.directPrg?'копируемые PRG окна':'пользовательский PRG read; смещения неизвестны'));
    table('debugPrgWindows',snap.prgWindows.map(w=>[addr(w.address)+'–'+addr(w.address+w.size-1),w.offset===null?'неоднозначно / неизвестно':addr(w.offset,6),w.offset===null?'—':w.offset/8192]));
    eventRows(s,e=>e.type.includes('bank load')||e.type==='Cartridge write','debugMapperEvents');
  }
  function renderTrace(s){
    const q=$('debugTraceFilter').value.trim().toUpperCase().replace(/^\$/,'');
    const trace=s.trace.values().filter(r=>!q||hex(r.pc).includes(q)||r.mnemonic.includes(q)||r.physicalOffset!==null&&hex(r.physicalOffset,6).includes(q));
    table('debugTraceRows',trace.slice(-150).reverse().map(r=>[r.cycle,addr(r.pc),addr(r.physicalOffset,6),r.bytes.map(b=>hex(b,2)).join(' '),r.mnemonic,addr(r.nextPC),hex(r.a,2)+' '+hex(r.x,2)+' '+hex(r.y,2),r.cycles]));
    text('debugTraceInfo',s.instructions.toLocaleString()+' записано · '+s.coverage.size.toLocaleString()+' уник. точек · '+s.trace.count.toLocaleString()+' в кольце · '+s.trace.dropped.toLocaleString()+' вытеснено');
    text('debugEventInfo',s.events.count.toLocaleString()+' событий · '+s.events.dropped.toLocaleString()+' вытеснено');
    eventRows(s,e=>e.type==='RAM watch write'||e.type==='PPU write'||e.type==='RESET vector','debugIOEvents');
  }
  function render(){
    if(!opened||!visible)return;
    const s=session(),running=isRunning();$('debugRun').disabled=running;$('debugPause').disabled=!running;$('debugStep').disabled=running;$('debugExport').disabled=!s;$('debugClear').disabled=!s;
    if(!s){status('Загрузите ROM или откройте демо.');for(const id of ['debugRegs','debugFlags','debugWatchRows','debugPpuRegs','debugOamRows','debugApuRows','debugApuEvents','debugPrgWindows','debugMapperEvents','debugTraceRows','debugIOEvents','debugPalettes'])$(id).replaceChildren();for(const id of ['debugLast','debugNext','debugRamDump','debugRamRange','debugVramDump','debugOamInfo','debugMapperInfo','debugTraceInfo','debugEventInfo'])text(id,'—');for(const id of ['debugPatterns','debugNametable']){const c=$(id);c.getContext('2d').clearRect(0,0,c.width,c.height);}renderBreakpoints();return;}
    const snap=s.snapshot();status((running?'RUNNING':s.lastStop!==null?'BREAKPOINT '+addr(s.lastStop):'PAUSED')+' · PC '+addr(snap.cpu.pc)+' · '+(recording?'TRACE ON':'TRACE OFF'));
    if(tab==='cpu')renderCPU(s,snap);else if(tab==='ram')renderRAM(s);else if(tab==='ppu')renderPPU(s,snap);else if(tab==='oam')renderOAM(s,snap);else if(tab==='apu')renderAPU(s,snap);else if(tab==='mapper')renderMapper(s,snap);else if(tab==='trace')renderTrace(s);
  }
  $('debugToggle').onclick=toggle;document.querySelectorAll('[data-debug-tab]').forEach(e=>e.onclick=()=>select(e.dataset.debugTab));
  $('debugRun').onclick=safe(play);$('debugPause').onclick=()=>{pause();render();};$('debugStep').onclick=safe(()=>{step();render();});
  $('debugRecord').onchange=()=>{recording=$('debugRecord').checked;sync();render();};
  $('debugBpAdd').onclick=safe(()=>setBp(parseHex($('debugBpAddress').value),true));$('debugBpClear').onclick=()=>{bp.clear();sync();render();};
  $('debugRamGo').onclick=safe(()=>{ramPage=parseHex($('debugRamAddress').value,2047)&0x700;render();});
  $('debugRamPrev').onclick=()=>{ramPage=Math.max(0,ramPage-256);$('debugRamAddress').value=hex(ramPage);render();};$('debugRamNext').onclick=()=>{ramPage=Math.min(0x700,ramPage+256);$('debugRamAddress').value=hex(ramPage);render();};
  $('debugWatchAdd').onclick=safe(()=>watch(parseHex($('debugWatchAddress').value,2047),true));$('debugSearch').onclick=safe(searchRAM);
  $('debugPaletteSelect').onchange=render;$('debugNametableSelect').onchange=render;$('debugVramGo').onclick=safe(()=>{vramPage=parseHex($('debugVramAddress').value,0x3fff)&0x3f00;render();});
  $('debugTraceFilter').oninput=render;
  $('debugClear').onclick=safe(()=>{requireSession().clearTrace();render();});
  $('debugExport').onclick=safe(async()=>{
    const s=requireSession(),data=s.report(getMeta());
    if(globalThis.crypto?.subtle&&s.nes.romData){try{const hash=await crypto.subtle.digest('SHA-256',s.nes.romData);data.romSha256=Array.from(new Uint8Array(hash),b=>hex(b,2).toLowerCase()).join('');}catch{}}
    download('nes-runtime-trace.json',data);
  });
  return {sessionChanged,render,setVisible(v){visible=v;if(v)render();},isOpen:()=>opened,show(){if(!opened)toggle();}};
}
