/* Original or authorized ROM read evidence; never claims a game-specific format without validation. MIT. */
import {createCore,supportedMappers} from './nes-preview.mjs?v=0.14.0';
import {DebugSession} from './nes-debugger.mjs?v=0.8.0';
import {sha256} from './runtime-analysis.mjs?v=0.8.0';
import {parseScript,formatScript} from './recovery-core.mjs?v=0.15.0';
export const DEMO_SCRIPT='12 NONE', MAX_FRAMES=180, MAX_READS=50000, MAX_WRITES=50000, MAX_CONTEXTS=256, MAX_TABLES=256;
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const check=(ok,m)=>{if(!ok)throw Error(m);};
const PAD=[6,7,0,1,4,5,3,2];
const READ_OPS=new Set(['LDA','LDX','LDY','LAX','LAS','ADC','SBC','AND','ORA','EOR','BIT','CMP','CPX','CPY']);
const READ_MODES=new Set(['abs','abx','aby','izx','izy','zp','zpx','zpy']);
const hex=(n,w=6)=>n.toString(16).toUpperCase().padStart(w,'0');
export function analyzeReads(reads,contexts){
 const byOffset=new Map(),byContext=new Map(),regions=[],tables=[];let tableOverflow=0;
 for(const r of reads){
  if(r.offset===null)continue;
  let v=byOffset.get(r.offset);
  if(!v){v={offset:r.offset,count:0,readers:new Map(),first:r.frame,last:r.frame};byOffset.set(r.offset,v);}
  v.count++;v.last=r.frame;
  const p=r.pc+':'+r.pcOffset,q=v.readers.get(p)||{pc:r.pc,pcOffset:r.pcOffset,count:0};q.count++;v.readers.set(p,q);
  if(r.context!==null){
   const k=r.context+':'+r.offset;let o=byContext.get(k);if(!o){o={...r,count:0,addresses:new Set()};byContext.set(k,o);}o.count++;o.addresses.add(r.address);
  }
 }
 for(const o of [...byOffset.values()].sort((a,b)=>a.offset-b.offset)){
  let r=regions.at(-1);if(!r||o.offset!==r.offset+r.size){r={offset:o.offset,size:0,reads:0,first:o.first,last:o.last,readers:new Map()};regions.push(r);}
  r.size++;r.reads+=o.count;r.first=Math.min(r.first,o.first);r.last=Math.max(r.last,o.last);
  for(const [k,q] of o.readers){const z=r.readers.get(k)||{...q,count:0};z.count+=q.count;r.readers.set(k,z);}
 }
 for(const r of regions){r.readers=[...r.readers.values()].sort((a,b)=>b.count-a.count).slice(0,16);}
 // Both bytes must have been read as operands, in the same known bank layout.
 // Target must itself have an observed read at the pointer's CPU address.
 const pairs=new Map();
 for(const lo of byContext.values()){
  const hi=byContext.get(lo.context+':'+(lo.offset+1));if(!hi)continue;
  const target=lo.value|(hi.value<<8);if(target<0x8000)continue;
  const w=contexts[lo.context]?.[(target-0x8000)>>13];if(w==null)continue;
  const offset=w*8192+(target&8191),dst=byContext.get(lo.context+':'+offset);
  if(!dst||!dst.addresses.has(target))continue;
  // Table bytes must also be adjacent inside the CPU window; avoid false pairs across mapped discontinuities.
  const adjacent=[...lo.addresses].some(a=>hi.addresses.has(a+1));
  if(!adjacent)continue;
  pairs.set(lo.context+':'+lo.offset,{offset:lo.offset,target,targetOffset:offset,context:lo.context,reads:Math.min(lo.count,hi.count),targetReads:dst.count,readerPCs:[lo.pc,hi.pc]});
 }
 const entries=[...pairs.values()].sort((a,b)=>a.context-b.context||a.offset-b.offset);
 for(const p of entries){
  if(pairs.has(p.context+':'+(p.offset-2)))continue;
  const group=[];let off=p.offset;
  while(group.length<128&&pairs.has(p.context+':'+off)){group.push(pairs.get(p.context+':'+off));off+=2;}
  if(tables.length>=MAX_TABLES){tableOverflow++;continue;}
  tables.push({offset:p.offset,context:p.context,entries:group});
 }
 tables.sort((a,b)=>b.entries.length-a.entries.length||a.offset-b.offset);
 return {regions,tables,uniqueReadBytes:byOffset.size,tableOverflow};
}
export function decodeMap(prg,{offset,w,h,format}){
 check(prg instanceof Uint8Array&&int(offset,0,prg.length-1)&&int(w,1,128)&&int(h,1,128),'PRG offset / размер карты 1–128');
 check(['raw','rle-cv','rle-cv0','rle-vc'].includes(format),'Неизвестный формат');
 let i=offset;const out=[],need=w*h;
 const byte=()=>{check(i<prg.length,'Конец PRG до окончания карты');return prg[i++];};
 if(format==='raw'){for(let j=0;j<need;j++)out.push(byte());}
 else{
  while(out.length<need){
   const a=byte(),b=byte(),count=format==='rle-vc'?b:a,value=format==='rle-vc'?a:b;
   check(count>0,'Нулевой счётчик до заполнения карты');check(out.length+count<=need,'RLE выходит за границы карты');
   for(let j=0;j<count;j++)out.push(value);
  }
  if(format==='rle-cv0')check(byte()===0,'Не найден завершающий нулевой счётчик');
 }
 return {offset,w,h,format,consumed:i-offset,tiles:out,ids:[...new Set(out)].sort((a,b)=>a-b)};
}
export function decodeObjects(prg,{offset,width=3,count=0,xIndex=0,yIndex=1,typeIndex=2}){
 check(prg instanceof Uint8Array&&int(offset,0,prg.length-1)&&int(width,3,8)&&int(count,0,64),'PRG offset / ширина 3–8 / количество 0–64');
 check([xIndex,yIndex,typeIndex].every(v=>int(v,0,width-1))&&new Set([xIndex,yIndex,typeIndex]).size===3,'Три разных индекса полей');
 let i=offset;const records=[];let sentinel=false;
 for(let n=0;n<(count||65);n++){
  check(i<prg.length,'Конец PRG до конца таблицы объектов');
  if(!count&&prg[i]===255){i++;sentinel=true;break;}
  check(records.length<64&&i+width<=prg.length,'Не найден конец / лимит 64 записи');
  const raw=[...prg.slice(i,i+width)];records.push({offset:i,x:raw[xIndex],y:raw[yIndex],type:raw[typeIndex],raw});i+=width;
 }
 check(count||sentinel,'Не найден терминатор FF');return {offset,width,count,consumed:i-offset,records,sentinel,xIndex,yIndex,typeIndex};
}
export function verifyWrites(decoded,writes,dest){
 const len=decoded.tiles.length;check(len>0,'Нет данных для проверки RAM');check(int(dest,0,2047)&&dest+len<=2048,'Карта не помещается в 2 KiB RAM');
 let best=null,current=null,attempts=0,exact=0;
 const finish=()=>{if(!current)return;attempts++;
  if(current.written===len&&current.matched===len)exact++;
  if(!best||current.matched>best.matched||(current.matched===best.matched&&current.written>best.written))best=current;
  current=null;
 };
 for(const v of writes){
  if(v.address<dest||v.address>=dest+len)continue;
  if(v.address===dest){finish();current={written:0,matched:0,firstFrame:v.frame,lastFrame:v.frame,firstPC:v.pc,lastPC:v.pc};}
  if(!current)continue;
  if(v.address!==dest+current.written){finish();continue;}
  current.matched+=+(decoded.tiles[current.written]===v.value);current.written++;current.lastFrame=v.frame;current.lastPC=v.pc;
  if(current.written===len)finish();
 }
 finish();return {dest,expected:len,attempts,exact,best};
}
export function readCoverage(report,offset,size){
 let n=0;for(const r of report.regions)n+=Math.max(0,Math.min(offset+size,r.offset+r.size)-Math.max(offset,r.offset));return n;
}
// Bounded format search at observed starts, never brute force over all PRG.
export function findHypotheses(prg,report,{w,h,dest}){
 check(int(w,1,128)&&int(h,1,128),'Размер карты 1–128');check(int(dest,0,2047)&&dest+w*h<=2048,'Проверяемый буфер не помещается в RAM');
 const candidates=[...new Set([...report.tables.flatMap(t=>t.entries.map(e=>e.targetOffset)),...report.regions.map(r=>r.offset)])];
 const starts=candidates.slice(0,64),results=[];
 for(const offset of starts)for(const format of ['rle-cv0','rle-cv','rle-vc','raw']){
  let d;try{d=decodeMap(prg,{offset,w,h,format});}catch{continue;}
  const observed=readCoverage(report,offset,d.consumed);if(!observed)continue;
  const test=verifyWrites(d,report.writes,dest);
  results.push({offset,format,consumed:d.consumed,observed,exact:test.exact,matched:test.best?.matched??0,written:test.best?.written??0,ids:d.ids.length});
 }
 results.sort((a,b)=>b.exact-a.exact||b.matched-a.matched||b.observed/b.consumed-a.observed/a.consumed||a.ids-b.ids||a.consumed-b.consumed||a.offset-b.offset);
 return {w,h,dest,candidates:starts.length,omitted:candidates.length-starts.length,results:results.slice(0,32),total:results.length};
}
export function assetMapping(text,ids,project){
 check(typeof text==='string'&&text.length<=4096,'Слишком длинное соответствие');
 const m=new Map();for(const s of text.split(/[;,\n]+/).map(s=>s.trim()).filter(Boolean)){
  const p=/^(\d{1,3})\s*=\s*(\d{1,3})$/.exec(s);check(p,'Сопоставление: 0=0, 1=3');const a=Number(p[1]),b=Number(p[2]);
  check(int(a,0,255)&&int(b,0,project.tiles.length-1)&&!m.has(a),'Повтор или несуществующий тайл VGA');m.set(a,b);
 }
 check(ids.every(id=>m.has(id)),'Укажите соответствие для каждого ID источника');return m;
}
export function makeStructure({S,A,Demo}){
 function demo(){return {p:Demo.project(S),bytes:Demo.rom()};}
 async function capture({bytes,romName='',source='original',segments=parseScript(DEMO_SCRIPT),ramStart=0x300,ramEnd=0x4ff,cancel=()=>false,onProgress=()=>{}}){
  check(bytes instanceof Uint8Array,'Откройте ROM');check(int(ramStart,0,2047)&&int(ramEnd,ramStart,2047),'Диапазон RAM $0000–$07FF');
  check(Array.isArray(segments)&&segments.every(s=>s&&int(s.mask,0,255)&&int(s.frames,1,MAX_FRAMES)),'Сценарий: до 180 кадров');segments=parseScript(formatScript(segments));
  const total=segments.reduce((n,s)=>n+s.frames,0);check(total<=MAX_FRAMES,'Максимум 180 кадров с RESET');
  const image=bytes.slice(),rom=S.readRom(image);check(supportedMappers.includes(rom.mapper)&&(image[7]&3)===0,'Mapper / консоль не поддерживается ядром');
  const hash=await sha256(image),nes=createCore(image,{onFrame:()=>{},onAudioSample:()=>{}}),cpu=nes.cpu,d=new DebugSession(nes,{opcodes:A.OPCODES});
  d.setEnabled(true);
  const reads=[],writes=[],contexts=[],ctxIds=new Map();let droppedReads=0,droppedWrites=0,unknownOffsets=0,interrupted=0,frame=1,fetching=false,lastRead=null,contextOverflow=0;
  const fetch=cpu._fetch;cpu._fetch=function(){fetching=true;try{return fetch.call(this);}finally{fetching=false;}};
  const read=cpu.read;cpu.read=function(address){
   const current=d.current,info=current&&A.OPCODES[current.bytes[0]],track=d.capture&&!fetching&&info&&READ_OPS.has(info.mnemonic)&&READ_MODES.has(info.mode);
   // Capture only the last post-fetch read. For supported read-only instructions
   // it is the effective operand access; interrupted instructions are excluded.
   const off=track&&address>=0x8000?d.physical(address):null;
   const v=read.call(this,address);
   if(track){
    if(address>=0x8000){const offset=d.checkedOffset(off,v),mapKey=d.prg.join(':');let context=ctxIds.get(mapKey);
     if(context===undefined){if(contexts.length<MAX_CONTEXTS){context=contexts.length;contexts.push([...d.prg]);ctxIds.set(mapKey,context);}else{context=null;contextOverflow++;}}
     lastRead={frame,address,value:v,offset,pc:current.pc,pcOffset:current.byteOffsets[0]??null,mode:info.mode,context};
    }else lastRead=null;
   }
   return v;
  };
  const write=cpu.write;cpu.write=function(address,value){
   if(d.capture&&address<0x2000&&(address&2047)>=ramStart&&(address&2047)<=ramEnd){
    if(writes.length<MAX_WRITES)writes.push({frame,address:address&2047,value:value&255,pc:d.current?.pc??null,pcOffset:d.current?.byteOffsets[0]??null});else droppedWrites++;
   }
   return write.call(this,address,value);
  };
  const execute=d.execute.bind(d);d.execute=function(){
   lastRead=null;const done=execute();
   if(lastRead){if(d.lastInstruction?.interrupt){interrupted++;}else{if(lastRead.offset===null)unknownOffsets++;if(reads.length<MAX_READS)reads.push(lastRead);else droppedReads++;}}
   return done;
  };
  const checkCancel=()=>check(!cancel(),'Запись отменена');
  for(const seg of segments){
   for(let i=0;i<8;i++)if(seg.mask&(1<<i))nes.buttonDown(1,PAD[i]);else nes.buttonUp(1,PAD[i]);
   for(let i=0;i<seg.frames;i++){
    checkCancel();const r=d.runFrame();check(r.completed,'Лимит инструкций / остановка ядра');onProgress(frame,total);frame++;
    if(frame%4===0){await new Promise(r=>setTimeout(r,0));checkCancel();}
   }
  }
  checkCancel();const analysis=analyzeReads(reads,contexts);
  return {report:{schema:'nes-vga-game-structure-v1',romSha256:hash,romName,source,mapper:rom.mapper,prgOffset:rom.prgOffset,prgBytes:rom.prgBytes,segments,ramStart,ramEnd,reads,writes,contexts,unknownOffsets,interrupted,droppedReads,droppedWrites,contextOverflow,...analysis,
   limitations:['Only supported read-only operand accesses; no opcode/operand fetches, interrupts, RMW, NOP, DMA or custom-mapper physical attribution.','Pointer tables are observed little-endian hypotheses in a single bank context, not proven semantics.','Raw/RLE and fixed-record hypotheses must be selected manually. Matching contiguous RAM writes is experimental evidence; not proof of a unique format.','Bounded trace from reset, no ROM embedded.']},prg:rom.prg};
 }
 function importMap(project,decoded,{name,mapping,solidIds=[]}){
  check(project.levels.length<64,'Лимит 64 уровня');const m=assetMapping(mapping,decoded.ids,project);
  check(Array.isArray(solidIds)&&solidIds.every(v=>decoded.ids.includes(v)),'ID коллизии отсутствует в карте');
  const l=S.level(name,decoded.w,decoded.h);l.map=decoded.tiles.map(id=>m.get(id));l.col=decoded.tiles.map(id=>+solidIds.includes(id));
  S.validate({...project,levels:[...project.levels,l]});project.levels.push(l);return project.levels.length-1;
 }
 function header(decoded,objects=null){
  check(decoded||objects,'Нет декодированных данных');
  const lines=['#pragma once','#include <Arduino.h>','// Observed and user-selected structures; numeric source IDs, not VGA asset IDs.'];
  const array=(name,v)=>{lines.push('static const uint8_t '+name+'[] PROGMEM = {');for(let i=0;i<v.length;i+=16)lines.push('  '+v.slice(i,i+16).join(', ')+',');if(!v.length)lines.push('  0,');lines.push('};');};
  if(decoded){lines.push('// PRG +$'+hex(decoded.offset)+' · '+decoded.format,'static constexpr uint16_t recovered_map_w = '+decoded.w+', recovered_map_h = '+decoded.h+';');array('recovered_map_ids',decoded.tiles);}
  if(objects){lines.push('// PRG +$'+hex(objects.offset),'static constexpr uint8_t recovered_object_count = '+objects.records.length+', recovered_object_width = '+objects.width+';');array('recovered_object_records',objects.records.flatMap(o=>o.raw));}
  return lines.join('\n')+'\n';
 }
 return {demo,capture,importMap,header};
}
