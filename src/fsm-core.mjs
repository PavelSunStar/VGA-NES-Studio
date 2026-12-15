/* MIT — multiple independent NES traces, conservative state transition hypotheses. */
import {createCore,supportedMappers} from './nes-preview.mjs?v=0.14.0';
import {sha256} from './runtime-analysis.mjs?v=0.8.0';
import {makeBehavior} from './behavior-core.mjs?v=0.25.0';
export function makeFSM({S,A,F,Demo,B,E,V,R}){
 const C=makeBehavior({S,A,E,V,B,Demo:null,R}),need=(v,m)=>{if(!v)throw Error(m);};
 const {hex,scriptName}=C;
 function parseScenarios(src){
  const lines=src.split(/\r?\n/),out=[];let run=null;
  for(const line of lines){const l=line.trim();if(!l)continue;const h=/^([A-Za-z_][A-Za-z0-9_]{0,39})(\?)?:$/.exec(l);if(h){if(run)out.push({name:run.name,verify:run.verify,segments:C.parseScript(run.lines.join('\n'))});run={name:h[1],verify:!!h[2],lines:[]};}else{need(run,'Начните сценарий с имени, например run_1:');run.lines.push(l);}}
  if(run)out.push({name:run.name,verify:run.verify,segments:C.parseScript(run.lines.join('\n'))});return out;
 }
 const formatScenarios=r=>r.map(x=>x.name+(x.verify?'?':'')+':\n'+C.formatScript(x.segments)).join('\n\n');
 async function demo(){
  const bytes=Demo.rom(),p=S.project();p.name='Original State Machine Lab';p.romName=Demo.ROM_NAME;
  const hash=await sha256(bytes),c={...F.fresh(hash),address:Demo.RAM.state,scenarios:parseScenarios('movement:\n12 RIGHT\n6 NONE\n1 A\n10 NONE\n1 B\n9 NONE\n12 LEFT\n6 NONE\n\ncombo:\n4 RIGHT+B\n8 RIGHT\n1 LEFT+A\n8 LEFT\n1 B\n8 NONE\n\nrepeat:\n7 A\n8 NONE\n5 B\n8 NONE\n1 RIGHT\n5 NONE\n\nvalidation?:\n6 RIGHT\n4 NONE\n1 A\n9 NONE\n1 B\n6 NONE\n4 LEFT\n4 NONE')};
  p.stateMachine=c;p.logic={[hash]:{ram:{'0020':'actor_state','0021':'ticks_in_state','0022':'input_mask'},functions:{}}};S.validate(p);return {p,bytes};
 }
 async function capture({project,bytes,config=project?.stateMachine,cancel=()=>false,onProgress=()=>{},yieldEvery=8,source='original'}){
  const c=structuredClone(F.validate(config)),image=bytes.slice(),rom=S.readRom(image),hash=await sha256(image);
  need(hash===c.romSha256,'SHA-256 ROM не совпадает. Привяжите точную копию.');need(supportedMappers.includes(rom.mapper)&&!(image[7]&3),'Mapper / формат не поддерживается JSNES.');
  const total=c.scenarios.reduce((a,r)=>a+c.warmup+r.segments.reduce((n,s)=>n+s.frames,0),0);let done=0;
  const check=()=>need(!cancel(),'Анализ отменён');
  async function progress(name){check();if(++done%Math.max(1,yieldEvery)===0){onProgress(done,total,name);await new Promise(r=>setTimeout(r,0));check();}}
  const runs=[];
  for(const scenario of c.scenarios){
   check();const nes=createCore(image,{onFrame:()=>{},onAudioSample:()=>{}}),trace=C.attach(nes,new Set(Array.from({length:c.width},(_,i)=>c.address+i)));
   for(let i=0;i<c.warmup;i++){check();nes.frame();await progress(scenario.name);}
   let from=F.read(nes.cpu.mem,c),age=0;const initial=from,frames=[];
   for(const seg of scenario.segments){for(const [bit,button] of [[1,6],[2,7],[4,0],[8,1]]){if(seg.mask&bit)nes.buttonDown(1,button);else nes.buttonUp(1,button);}
    for(let i=0;i<seg.frames;i++){check();const writes=trace.frame(),to=F.read(nes.cpu.mem,c);frames.push({frame:frames.length+1,mask:seg.mask,from,to,age,writes});age=from===to?Math.min(F.MAX_AGE,age+1):0;from=to;await progress(scenario.name);}
   }
   runs.push({name:scenario.name,verify:scenario.verify,initial,frames});
  }
  check();onProgress(total,total,'done');return {schema:'nes-vga-fsm-evidence-v1',romSha256:hash,romName:project?.romName||'',source,mapper:rom.mapper,config:{...c,machine:null},runs,limitations:['Frame-end observations only; intermediate states may be missed. Age is observed ticks since first sample or transition, not internal NES timer.','Multiple snapshots with identical state/input/age and different outcomes indicate missing context, not recoverable deterministic rules.','Rules and names are author-editable hypotheses; unseen inputs are not verified.']};
 }
 function analyze(e){
  const states=new Map(),edges=new Map(),groups=new Map();let samples=0,transitions=0;
  const state=v=>{if(!states.has(v))states.set(v,{value:v,samples:0,entries:0,longestAge:0});return states.get(v);};
  for(const r of e.runs.filter(r=>!r.verify)){state(r.initial).entries++;for(const f of r.frames){samples++;const s=state(f.from);s.longestAge=Math.max(s.longestAge,f.age);state(f.to).samples++;
    const k=f.from+':'+f.mask;if(!groups.has(k))groups.set(k,{from:f.from,mask:f.mask,ages:new Map()});const g=groups.get(k);if(!g.ages.has(f.age))g.ages.set(f.age,new Map());const a=g.ages.get(f.age);if(!a.has(f.to))a.set(f.to,{count:0,examples:[]});const t=a.get(f.to);t.count++;if(t.examples.length<4)t.examples.push({run:r.name,frame:f.frame});
    if(f.from===f.to)continue;transitions++;state(f.to).entries++;
    const ek=f.from+':'+f.to;let ed=edges.get(ek);if(!ed){ed={from:f.from,to:f.to,count:0,minAge:f.age,maxAge:f.age,inputs:[],writers:[],examples:[]};edges.set(ek,ed);}ed.count++;ed.minAge=Math.min(ed.minAge,f.age);ed.maxAge=Math.max(ed.maxAge,f.age);
    if(!ed.inputs.includes(f.mask))ed.inputs.push(f.mask);if(ed.examples.length<8)ed.examples.push({run:r.name,frame:f.frame,mask:f.mask,age:f.age});
    for(const w of f.writes){const l=w.lastWriter;if(!l)continue;const key=[l.pc,l.prg,l.opcode].join(':');const found=ed.writers.find(x=>x.key===key);if(found)found.count++;else if(ed.writers.length<32)ed.writers.push({key,pc:l.pc,prg:l.prg,opcode:l.opcode,mnemonic:l.mnemonic,count:1});}
   }}
  const candidates=[],ambiguities=[];
  // Adjacent observed age groups with the same unique result can be represented
  // as a single interval. Extend only when no contrary observation exists at that end.
  for(const g of groups.values()){
   const ages=[...g.ages].sort((a,b)=>a[0]-b[0]);let i=0;
   while(i<ages.length){
    const [age,outs]=ages[i];if(outs.size!==1){ambiguities.push({from:g.from,mask:g.mask,age,outcomes:[...outs].map(([to,v])=>({to,count:v.count,examples:v.examples}))});i++;continue;}
    const to=[...outs.keys()][0];let j=i,count=outs.get(to).count;
    while(j+1<ages.length&&ages[j+1][1].size===1&&ages[j+1][1].has(to)){j++;count+=ages[j][1].get(to).count;}
    if(to!==g.from)candidates.push({from:g.from,to,inputMask:15,inputValue:g.mask,minAge:i===0?0:age,maxAge:j===ages.length-1?F.MAX_AGE:ages[j][0],count,firstObservedAge:age,lastObservedAge:ages[j][0]});i=j+1;
   }
  }
  candidates.sort((a,b)=>a.from-b.from||a.inputValue-b.inputValue||a.minAge-b.minAge||a.to-b.to);
  return {states:[...states.values()].sort((a,b)=>a.value-b.value),edges:[...edges.values()].sort((a,b)=>a.from-b.from||a.to-b.to),candidates,ambiguities,samples,transitions,initials:[...new Set(e.runs.filter(r=>!r.verify).map(r=>r.initial))]};
 }
 function propose(e,a=analyze(e)){
  need(a.states.length<=F.MAX_STATES,'Слишком много состояний; выберите более узкую маску или другой RAM-адрес.');need(a.candidates.length<=F.MAX_RULES,'Слишком много кандидатов; сократите сценарии или выберите более узкую маску.');
  const m={initial:e.runs.find(r=>!r.verify).initial,states:a.states.map(s=>({value:s.value,name:'State_'+s.value})),rules:a.candidates.map(({count,firstObservedAge,lastObservedAge,...t})=>t)};return F.validateMachine(m);
 }
 function replay(e,m){
  F.validateMachine(m);let checks=0,matched=0,firstMismatch=null;
  const runs=e.runs.map(r=>{const s=F.start(m),initialMatch=s.value===r.initial;let ok=0;checks++;matched+=Number(initialMatch);if(!initialMatch&&!firstMismatch)firstMismatch={run:r.name,frame:0,expected:r.initial,actual:s.value};
   const frames=r.frames.map(f=>{F.step(m,s,f.mask);const match=s.value===f.to,x={frame:f.frame,mask:f.mask,expected:f.to,actual:s.value,age:s.age,match};checks++;matched+=Number(match);ok+=Number(match);if(!match&&!firstMismatch)firstMismatch={run:r.name,frame:f.frame,expected:f.to,actual:s.value};return x;});return {name:r.name,verify:r.verify,initialMatch,baseline:{expected:r.initial,actual:m.initial},matched:ok,checks:frames.length,frames};});
  return {schema:'nes-vga-fsm-replay-v1',checks,matched,mismatched:checks-matched,firstMismatch,runs,conflicts:F.conflicts(m)};
 }
 function replayHeader(e,m){
  F.validateMachine(m);return ['#pragma once','#include "state_machine.h"','// NES reference states incl. baseline for independent runs.','// SHA-256 '+e.romSha256,'namespace FSMCheck {','struct Result { uint32_t checks,matched; int32_t firstRun,firstFrame; };',...e.runs.flatMap((r,i)=>['static const uint8_t input_'+i+'[] = {'+r.frames.map(f=>f.mask).join(',')+'};','static const uint16_t expected_'+i+'[] = {'+[r.initial,...r.frames.map(f=>f.to)].join(',')+'};']),'inline Result verify(){','  Result r={0,0,-1,-1}; RecoveredFSM::State s;',...e.runs.flatMap((run,i)=>['  RecoveredFSM::reset(s);','  for(unsigned f=0;f<='+run.frames.length+';++f){','    if(f) RecoveredFSM::step(s,input_'+i+'[f-1]);','    ++r.checks; if(s.value==expected_'+i+'[f]) ++r.matched; else if(r.firstRun<0){r.firstRun='+i+';r.firstFrame=int32_t(f);}','  }']),'  return r;','}','} // namespace FSMCheck',''].join('\n');
 }
 return {demo,capture,analyze,propose,replay,replayHeader,parseScenarios,formatScenarios,hex,scriptName};
}
