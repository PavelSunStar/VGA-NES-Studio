/* MIT — semantic research workspace. All classifications are hypotheses or trace observations. */
import {mergeRuntime} from './runtime-analysis.mjs?v=0.8.0';
export const hex=(n,width=4)=>Number(n).toString(16).toUpperCase().padStart(width,'0');
const physical=(pro,a)=>{const w=pro?.windows.find(w=>a>=w.start&&a<w.start+w.size);return w?w.offset+a-w.start:null;};
const sym=(m,k)=>m?.[k]||'';
const key=(a,o)=>a+':'+o;
const safeAdd=(a,b)=>Math.min(Number.MAX_SAFE_INTEGER,a+b);
export function buildLogic({rom,pro,config,hash,report=null,annotations={}}){
  if(!rom||!/^[0-9a-f]{64}$/.test(hash||''))throw Error('Нужна ROM и SHA-256.');
  const runtime=report?mergeRuntime({rom,pro,config,hash,report}):null;
  const r=pro?.result,starts=new Map(),operands=new Map();
  // Match CPU address AND physical PRG offset. An opcode fetch is not proof of all operands.
  for(const c of report?.coverage||[]){
    if(c.physicalOffset===null)continue;
    const k=key(c.pc,c.physicalOffset);
    if(!starts.has(k))starts.set(k,[]);
    starts.get(k).push(c);
    for(const o of (c.byteOffsets||[]).slice(1))if(o!==null)operands.set(o,safeAdd(operands.get(o)||0,c.count));
  }
  const observed=(a,o)=>{if(o===null)return 0;return (starts.get(key(a,o))||[]).reduce((n,c)=>safeAdd(n,c.count),0);};
  const functions=new Map();
  function fn(a,o){
    const k=key(a,o);
    if(!functions.has(k))functions.set(k,{address:a,offset:o,kinds:[],staticCandidate:false,calls:0,starts:observed(a,o),name:o===null?'':sym(annotations.functions,hex(o,8))});
    return functions.get(k);
  }
  for(const f of r?.functions||[]){const x=fn(f.address,physical(pro,f.address));x.staticCandidate=true;x.kinds=[...f.kinds];}
  for(const f of runtime?.functions||[]){const x=fn(f.address,f.offset);x.calls=f.calls;if(!x.kinds.includes('JSR trace'))x.kinds.push('JSR trace');}
  const callMap=new Map();
  function call(from,fromOffset,to,toOffset){
    const k=[from,fromOffset,to,toOffset].join(':');
    if(!callMap.has(k))callMap.set(k,{from,fromOffset,to,toOffset,staticCandidate:false,count:0,callerCandidates:[]});
    return callMap.get(k);
  }
  for(const c of pro?.calls||[]){const x=call(c.pc,physical(pro,c.pc),c.target,c.physical);x.staticCandidate=true;x.callerCandidates=[...c.callerCandidates];}
  for(const e of runtime?.edges||[])if(e.kind==='JSR')call(e.from,e.fromOffset,e.to,e.toOffset).count=e.count;
  const loops=new Map();
  function loop(from,fromOffset,to,toOffset){
    const k=[from,fromOffset,to,toOffset].join(':');
    if(!loops.has(k))loops.set(k,{from,fromOffset,to,toOffset,staticCandidate:false,count:0});
    return loops.get(k);
  }
  for(const e of r?.edges||[])if(['branch','jump','indirect-rom'].includes(e.type)&&e.to<=e.from)loop(e.from,physical(pro,e.from),e.to,physical(pro,e.to)).staticCandidate=true;
  for(const e of runtime?.edges||[])if(['JMP','branch taken'].includes(e.kind)&&e.to<=e.from)loop(e.from,e.fromOffset,e.to,e.toOffset).count=e.count;
  const ram=new Map();
  function variable(a){
    if(!ram.has(a))ram.set(a,{address:a,region:a<256?'zero page':a<512?'stack':'work RAM',name:sym(annotations.ram,hex(a)),staticReaders:[],staticWriters:[],reads:null,writes:null,min:null,max:null,last:null,writers:[]});
    return ram.get(a);
  }
  for(const m of r?.memory||[])if(!m.dynamic&&m.address<0x2000){
    const x=variable(m.address&0x7ff);
    if(m.kind.includes('read')&&x.staticReaders.length<64)x.staticReaders.push(m.pc);
    if(m.kind.includes('write')&&x.staticWriters.length<64)x.staticWriters.push(m.pc);
  }
  for(const v of runtime?.ram||[])Object.assign(variable(v.address),{reads:v.reads,writes:v.writes,min:v.min,max:v.max,last:v.last,writers:[...v.writers]});
  const conflicts=[];
  for(const i of r?.instructions||[])if(i.error||i.overlaps?.length||i.vectorRegion||i.category==='jam'||i.category==='unstable'){
    const o=physical(pro,i.addr),candidates=o===null?[]:starts.get(key(i.addr,o))||[];
    const matching=candidates.filter(c=>c.opcode===i.opcode);
    const hits=matching.reduce((n,c)=>safeAdd(n,c.count),0);
    const full=matching.filter(c=>!i.error&&c.bytes?.length===i.size&&c.bytes.every((v,j)=>v===i.bytes[j]&&c.byteOffsets?.[j]===physical(pro,i.addr+j))).reduce((n,c)=>safeAdd(n,c.count),0);
    conflicts.push({address:i.addr,offset:o,asm:i.asm||i.error,flags:[i.error,i.overlaps?.length?'overlap':null,i.vectorRegion?'interrupt vectors':null,i.category==='jam'?'KIL/JAM':null,i.category==='unstable'?'unstable opcode':null].filter(Boolean),overlaps:i.overlaps||[],starts:hits,fullMatches:full,operandFetches:o===null?0:operands.get(o)||0,evidence:full?'полное совпадение':hits?'наблюдался opcode':operands.has(o)?'байт наблюдался как операнд':runtime?'не наблюдался в трассе':'только статика'});
  }
  const byCount=(a,b)=>b.count-a.count||a.from-b.from||a.to-b.to;
  return {schema:'nes-vga-game-logic-v1',romSha256:hash,mapper:rom.mapper,config:config?{...config}:null,staticAvailable:!!r,trace:runtime?{recordedInstructions:runtime.recordedInstructions,source:runtime.source,legacy:runtime.legacy,loss:runtime.loss}:null,
    functions:[...functions.values()].sort((a,b)=>b.calls-a.calls||a.address-b.address),
    ram:[...ram.values()].sort((a,b)=>(b.writes||0)-(a.writes||0)||a.address-b.address),
    calls:[...callMap.values()].sort(byCount),loops:[...loops.values()].sort(byCount),conflicts,
    annotations:{ram:{...annotations.ram},functions:{...annotations.functions}},
    limitations:['Static results belong to the selected mapper snapshot.','A back edge is a loop candidate, not a proven game loop.','Unobserved instructions are not necessarily data; overlap can be intentional.','RAM access counts may include stack and dummy accesses; names are user annotations, not recovered semantics.','Imported traces are checked against ROM bytes and SHA-256, not authenticated.','C++ symbols are scaffolding, not reconstructed gameplay.']};
}
export function makeSymbols(model){
  const lines=['#pragma once','#include <stdint.h>','// User-assigned symbols; not a translated game.','// ROM SHA-256: '+model.romSha256,'namespace nes_vga_logic {','struct GameState {'];
  const valid=n=>typeof n==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(n);
  const ram=Object.entries(model.annotations.ram).filter(([k,n])=>/^[0-9A-F]{4}$/.test(k)&&parseInt(k,16)<2048&&valid(n)).sort();
  const funcs=Object.entries(model.annotations.functions).filter(([k,n])=>/^[0-9A-F]{8}$/.test(k)&&valid(n)).sort();
  for(const [k,n] of ram)lines.push('  uint8_t ram_'+n+'_'+k+' = 0;');
  lines.push('};');
  for(const [k,n] of ram)lines.push('static constexpr uint16_t RAM_'+n+'_'+k+' = 0x'+k+';');
  for(const [k,n] of funcs)lines.push('static constexpr uint32_t PRG_'+n+'_'+k+' = 0x'+k+';');
  return lines.concat('} // namespace nes_vga_logic','').join('\n');
}
