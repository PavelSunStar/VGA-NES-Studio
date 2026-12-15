/* MIT — merge physical byte evidence for the exact ROM, never infer data from absence. */
const MAX_COUNT=Number.MAX_SAFE_INTEGER;
const integer=(v,max=MAX_COUNT)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const requireValue=(v,msg)=>{if(!v)throw Error(msg);};
const count=n=>integer(n)&&n>0;
const offset=(o,size)=>o===null||integer(o,size-1);
const array=(v,max,name)=>{requireValue(Array.isArray(v)&&v.length<=max,'Некорректный массив '+name);return v;};
export async function sha256(bytes,crypto=globalThis.crypto){
  requireValue(crypto?.subtle,'SHA-256 недоступен. Откройте Studio по HTTPS.');
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
export function mergeRuntime({rom,pro,config,hash,report}){
  requireValue(rom&&report?.schema==='nes-vga-runtime-trace-v1','Нужна ROM и отчёт Runtime Trace v1.');
  requireValue(/^[a-f0-9]{64}$/.test(hash||'')&&report.romSha256===hash,'SHA-256 ROM не совпадает или отсутствует. Откройте точную записанную копию.');
  requireValue(report.mapper===rom.mapper&&report.romBytes===rom.fileBytes,'Mapper или размер ROM не совпадает.');
  requireValue(count(report.recordedInstructions),'Трасса не содержит записанных инструкций.');
  const size=rom.prgBytes,mask=new Uint8Array(size),cov=array(report.coverage,65536,'coverage');
  let unlocated=0,knownStarts=0,legacy=report.profile==null;
  if(pro?.classes){requireValue(pro.classes.length===size,'Размер статического PRG не совпадает.');for(let i=0;i<size;i++)if(pro.classes[i]&1)mask[i]=1;}
  for(const c of cov){
    requireValue(integer(c.pc,65535)&&integer(c.opcode,255)&&offset(c.physicalOffset,size)&&count(c.count),'Некорректная запись coverage.');
    const bytes=c.bytes??[c.opcode],offs=c.byteOffsets??[c.physicalOffset];
    requireValue(Array.isArray(bytes)&&bytes.length>=1&&bytes.length<=3&&Array.isArray(offs)&&offs.length===bytes.length&&bytes[0]===c.opcode&&offs[0]===c.physicalOffset,'Некорректные байты coverage.');
    for(let i=0;i<bytes.length;i++){requireValue(integer(bytes[i],255)&&offset(offs[i],size),'Недопустимый индекс/байт PRG.');if(offs[i]!==null){requireValue(rom.prg[offs[i]]===bytes[i],'Байт трассы отличается от PRG.');mask[offs[i]]|=2;}}
    if(c.physicalOffset===null)unlocated++;else knownStarts++;
  }
  const keys=['unknown','staticOnly','runtimeOnly','both'],totals={unknown:0,staticOnly:0,runtimeOnly:0,both:0},banks=[];
  for(let start=0;start<size;start+=8192){
    const b={bank:start/8192,start,size:Math.min(8192,size-start),unknown:0,staticOnly:0,runtimeOnly:0,both:0};
    for(let i=start;i<start+b.size;i++)b[keys[mask[i]]]++;
    for(const k of keys)totals[k]+=b[k];banks.push(b);
  }
  let edges=[],ram=[],bankLoads=[],io=[],loss={};
  if(!legacy){
    const p=report.profile;requireValue(p.schema==='nes-vga-profile-v1','Неизвестная версия профиля.');
    edges=array(p.edges,65536,'edges');ram=array(p.ram,2048,'ram');bankLoads=array(p.bankLoads,8192,'bankLoads');io=array(p.io,8192,'io');
    for(const e of edges)requireValue(integer(e.from,65535)&&integer(e.to,65535)&&offset(e.fromOffset,size)&&offset(e.toOffset,size)&&typeof e.kind==='string'&&e.kind.length<40&&count(e.count),'Некорректный переход.');
    for(const r of ram)requireValue(integer(r.address,2047)&&integer(r.reads)&&integer(r.writes)&&integer(r.min,255)&&integer(r.max,255)&&integer(r.last,255)&&r.min<=r.last&&r.last<=r.max&&Array.isArray(r.writers)&&r.writers.length<=8&&r.writers.every(v=>integer(v,65535)),'Некорректная RAM статистика.');
    for(const b of bankLoads)requireValue(['PRG bank load','CHR bank load'].includes(b.type)&&integer(b.address,65535)&&integer(b.offset)&&count(b.size)&&count(b.count),'Некорректный банк.');
    for(const e of io)requireValue(['PPU write','APU write','Cartridge write'].includes(e.type)&&integer(e.address,65535)&&count(e.count)&&integer(e.last,255)&&integer(e.min,255)&&integer(e.max,255),'Некорректная IO статистика.');
    loss={gaps:p.gaps,edgesDropped:p.edgesDropped,eventsDropped:p.eventsDropped};
  }
  const staticFunctions=new Set();
  for(const f of pro?.result?.functions||[]){const w=pro.windows.find(w=>f.address>=w.start&&f.address<w.start+w.size);if(w)staticFunctions.add(w.offset+f.address-w.start);}
  const functions=new Map();
  for(const e of edges)if(e.kind==='JSR'){
    const k=e.to+':'+e.toOffset,f=functions.get(k);
    if(f)f.calls+=e.count;else functions.set(k,{address:e.to,offset:e.toOffset,calls:e.count,staticMatch:e.toOffset!==null&&staticFunctions.has(e.toOffset)});
  }
  const sorted=(arr,key)=>[...arr].sort((a,b)=>b[key]-a[key]);
  return {schema:'nes-vga-dynamic-analysis-v1',romSha256:hash,mapper:rom.mapper,romBytes:rom.fileBytes,romName:typeof report.romName==='string'?report.romName.slice(0,255):'',source:report.source==='original'?'original':'working',config:config?{...config}:null,staticAvailable:!!pro,
    recordedInstructions:report.recordedInstructions,traceDropped:report.traceDropped,coverageDropped:report.coverageDropped,knownStarts,unlocated,legacy,totals,banks,
    functions:sorted([...functions.values()],'calls'),ram:sorted(ram,'writes'),edges:sorted(edges,'count'),bankLoads:sorted(bankLoads,'count'),io:sorted(io,'count'),loss,
    limitations:['Observed profile only; unknown bytes are not necessarily data.','Static evidence applies only to the selected mapper snapshot.','RAM records are CPU read/write hook observations, including dummy accesses; not semantic variables. DMA/internal accesses may bypass hooks.','JSR candidates require matching next CPU address, not proven high-level functions.','A SHA-256 match identifies the source ROM but does not authenticate imported trace content.',...(legacy?['Legacy trace: only retained coverage is used; no aggregate edges, RAM or bank evidence.']:[])]};
}
