/* MIT — observed RAM writes and deterministic native object comparison. */
import {createCore,supportedMappers,rgba} from './nes-preview.mjs?v=0.14.0';
import {DebugSession} from './nes-debugger.mjs?v=0.8.0';
import {sha256} from './runtime-analysis.mjs?v=0.8.0';
export function makeBehavior({S,E,V,B,A,Demo,R}){
 const need=(v,msg)=>{if(!v)throw Error(msg);};
 const hex=(n,w=4)=>n==null?'—':'$'+n.toString(16).toUpperCase().padStart(w,'0');
 const scriptName=m=>[[1,'LEFT'],[2,'RIGHT'],[4,'A'],[8,'B']].filter(([b])=>m&b).map(([,n])=>n).join('+')||'NONE';
 const formatScript=s=>s.map(x=>x.frames+' '+scriptName(x.mask)).join('\n');
 function parseScript(text){
  const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),dict={LEFT:1,RIGHT:2,A:4,B:8,NONE:0};
  return lines.map(l=>{const m=/^(\d+)\s+([A-Z+]+)$/i.exec(l);need(m,'Строка сценария: '+l+' (пример: 30 RIGHT)');const parts=m[2].toUpperCase().split('+');need(parts.every(k=>Object.hasOwn(dict,k))&&new Set(parts).size===parts.length&&(!parts.includes('NONE')||parts.length===1),'Неизвестный или неоднозначный ввод: '+l);return {frames:Number(m[1]),mask:parts.reduce((v,k)=>v|dict[k],0)};});
 }
 async function demo(){
  const bytes=Demo.rom(),p=Demo.project(S,E,V),hash=await sha256(bytes),r=Demo.RAM;
  const g=(name,address,target=name)=>({...B.mapping(name),address,target:'game.'+target});
  const o=(name,address,target,format='u8',object=0)=>({...B.mapping(name),address,target:'actor.'+target,format,level:0,object});
  p.behaviorCompare={...B.fresh(hash),segments:parseScript('30 RIGHT\n14 NONE\n20 RIGHT\n20 LEFT\n1 B\n15 RIGHT'),mappings:[g('player_x',r.playerX,'x'),g('player_y',r.playerY,'y'),g('score',r.score),g('remaining',r.remaining),
   o('enemy_x',r.enemyX,'x'),o('enemy_y',r.enemyY,'y'),o('enemy_dir',r.dir,'dir','s8'),o('enemy_vy',r.vy,'vy','s8'),...['mode','age','pose','poseTick','frame','moving','grounded','awake','alive'].map(k=>o('enemy_'+k,r[k],k)),o('coin_alive',r.coin,'alive','u8',1)]};
  p.logic={[hash]:{ram:Object.fromEntries(p.behaviorCompare.mappings.map(m=>[m.address.toString(16).padStart(4,'0').toUpperCase(),m.name])),functions:{}}};
  S.validate(p);return {p,bytes};
 }
 function actual(p,s,m){
  const c=E.config(p),k=m.target.slice(m.target.indexOf('.')+1);
  if(m.target.startsWith('game.')){if(k==='frame')return E.frame(c.sprite,c.frames,s.tick,c.animTicks,s.moving);if(k==='cameraX'||k==='cameraY')return E.camera(p,s)[k==='cameraX'?'x':'y'];return Number(s[k]);}
  if(s.level!==m.level)return null;const a=s.objects[m.object],o=E.level(p,s.level).objects[m.object];return !a||!o?null:k==='frame'?E.objectEngine.frame(o,a,s,c.animTicks):Number(a[k]);
 }
 function sample(p,mem,s,m){const raw=B.read(mem,m),expected=raw*m.scale+m.offset,v=actual(p,s,m),available=v!==null&&Number.isFinite(v),delta=available?v-expected:null;return {raw,expected,actual:available?v:null,delta,match:available?Math.abs(delta)<=m.tolerance:null};}
 const writerKey=w=>[w.pc,w.prg,w.opcode,w.routinePC,w.routinePrg].join(':');
 function attach(nes,watched){
  const cpu=nes.cpu,debug=new DebugSession(nes,{opcodes:A.OPCODES,traceLimit:1,eventLimit:1,coverageLimit:1});debug.setEnabled(true);
  let records=new Map(),stack=[];
  const write=cpu.write;cpu.write=function(a,v){
   const adr=a&2047;
   if(a<0x2000&&watched.has(adr)){
    let t=records.get(adr);if(!t){t={address:adr,count:0,changed:0,first:v,last:v,lastWriter:null,writers:[],overflow:0};records.set(adr,t);}
    const r=debug.current,top=stack.at(-1),valid=r&&!r.interrupt&&r.bytes.length;
    const context=valid&&top&&(!top.pending||top.entryPC===r.pc)?top:null;
    const w={pc:valid?r.pc:null,prg:valid?r.byteOffsets[0]??null:null,opcode:valid?r.bytes[0]:null,mnemonic:valid?A.OPCODES[r.bytes[0]]?.mnemonic||'UNDOC':'unknown',routinePC:context?.entryPC??null,routinePrg:context?(context.pending?r.byteOffsets[0]??null:context.entryPrg):null};
    t.count++;t.changed+=Number(cpu.mem[adr]!==v);t.last=v;t.lastWriter=w;
    const key=writerKey(w),old=t.writers.find(x=>writerKey(x)===key);if(old)old.count++;else if(t.writers.length<12)t.writers.push({...w,count:1});else t.overflow++;
   }
   return write.call(this,a,v);
  };
  const execute=debug.execute.bind(debug);
  debug.execute=function(){
   const prev=debug.lastInstruction,done=execute(),r=debug.lastInstruction;
   if(!r||r===prev||r.interrupt||['BRK','RTI'].includes(r.mnemonic)){stack=[];return done;}
   const top=stack.at(-1);if(top?.pending){if(r.pc===top.entryPC){top.entryPrg=r.physicalOffset;top.pending=false;}else stack=[];}
   if(r.mnemonic==='JSR'&&r.bytes.length===3&&r.nextPC===(r.bytes[1]|r.bytes[2]<<8)&&stack.length<32)stack.push({entryPC:r.nextPC,entryPrg:null,pending:true,returnPC:(r.pc+3)&0xffff});
   else if(r.mnemonic==='RTS'){const t=stack.pop();if(!t||t.returnPC!==r.nextPC)stack=[];}
   else if(r.mnemonic==='JSR'||r.mnemonic==='TXS')stack=[];
   return done;
  };
  return {frame(){records=new Map();const r=debug.runFrame();need(r.completed,'Не завершён кадр NES (лимит CPU).');return [...records.values()];}};
 }
 async function compare({project,bytes,source='original',cancel=()=>false,onProgress=()=>{},yieldEvery=6}){
  S.validate(project);const p=S.load(S.serialize(project)).p,c=B.validateTargets(p,p.behaviorCompare,E);
  need(c.mappings.length,'Добавьте сопоставление RAM ↔ Native.');
  const rom=S.readRom(bytes);need(supportedMappers.includes(rom.mapper),'Mapper не поддерживается JSNES.');need((bytes[7]&3)===0,'Требуется стандартная NES/Famicom.');
  const image=bytes.slice(),romSha256=await sha256(image),nativeSha256=await sha256(new TextEncoder().encode(S.serialize(p)));
  need(c.romSha256===romSha256,'SHA-256 ROM не совпадает. Выберите правильный ROM или новую привязку.');
  const d=E.diagnose(p);need(d.ok,'Исправьте Game Engine Pro: '+d.issues.join('; '));need(!E.config(p).code,'Произвольный C++ не исполняется в браузере.');if(p.runtimeLoader?.enabled){need(R,'Runtime Loader недоступен.');const plan=R.plan(p,S,E);need(plan.ok,'Исправьте Runtime Loader: '+plan.issues.join('; '));}
  let video=null;const nes=createCore(image,{onFrame:f=>video=Uint32Array.from(f),onAudioSample:()=>{}}),s=E.start(p);
  const watched=new Set(c.mappings.flatMap(m=>Array.from({length:B.width(m.format)},(_,j)=>m.address+j))),trace=attach(nes,watched);
  const frames=[],stats=c.mappings.map(m=>({name:m.name,matched:0,mismatched:0,unavailable:0,changes:0,firstMismatch:null,firstUnavailable:null,maxAbsDelta:0,writes:0,changedWrites:0,writers:[],writerOverflow:0}));
  const total=c.segments.reduce((n,x)=>n+x.frames,0)+c.warmup;let done=0;
  const check=()=>need(!cancel(),'Сравнение отменено');
  async function progress(){check();if(++done%Math.max(1,yieldEvery)===0){onProgress(done,total);await new Promise(r=>setTimeout(r,0));check();}}
  for(let n=0;n<c.warmup;n++){check();nes.frame();await progress();}
  let prev=c.mappings.map(m=>sample(p,nes.cpu.mem,s,m));const baseline=prev;
  for(const seg of c.segments){
   for(const [bit,b] of [[1,6],[2,7],[4,0],[8,1]]){if(seg.mask&bit)nes.buttonDown(1,b);else nes.buttonUp(1,b);}
   for(let j=0;j<seg.frames;j++){
    check();const writes=trace.frame(),e=E.step(p,s,{left:!!(seg.mask&1),right:!!(seg.mask&2),jump:!!(seg.mask&4),fire:!!(seg.mask&8)}),frame=frames.length+1,samples=c.mappings.map(m=>sample(p,nes.cpu.mem,s,m));
    samples.forEach((x,i)=>{const m=c.mappings[i],a=stats[i];if(x.match===null){a.unavailable++;a.firstUnavailable??=frame;}else if(x.match)a.matched++;else{a.mismatched++;a.firstMismatch??=frame;}if(x.delta!==null)a.maxAbsDelta=Math.max(a.maxAbsDelta,Math.abs(x.delta));if(x.raw!==prev[i].raw)a.changes++;
     for(const t of writes.filter(w=>w.address>=m.address&&w.address<m.address+B.width(m.format))){a.writes+=t.count;a.changedWrites+=t.changed;a.writerOverflow+=t.overflow;for(const w of t.writers){const k=writerKey(w),old=a.writers.find(y=>writerKey(y)===k);if(old)old.count+=w.count;else if(a.writers.length<64)a.writers.push({...w});else a.writerOverflow+=w.count;}}
    });
    frames.push({frame,nesFrame:c.warmup+frame,nativeTick:s.tick,level:s.level,mask:seg.mask,samples,writes,events:Object.entries(E.EVENTS).filter(([,v])=>e.flags&v).map(([k])=>k),ruleCount:e.ruleCount});prev=samples;await progress();
   }
  }
  check();onProgress(total,total);const sum=k=>stats.reduce((n,x)=>n+x[k],0);
  const report={schema:'nes-vga-behavior-report-v1',romSha256,nativeSha256,romName:p.romName,mapper:rom.mapper,source,config:c,runtime:!!p.runtimeLoader?.enabled,profiles:E.objectEngine.used(p),baseline,frames,stats,matched:sum('matched'),mismatched:sum('mismatched'),unavailable:sum('unavailable'),checks:sum('matched')+sum('mismatched'),limitations:['NES-only warm-up; one completed NES frame per native tick.','RAM writes observed via CPU write hook; same-value and RMW dummy writes counted. Writer PRG offset can be unknown; JSR context is a bounded candidate, not recovered function boundaries.','Only mapped fields and exercised inputs are compared. Native model uses authored objects, not 6502 execution.','Physical hardware timing and arbitrary C++ are not tested.']};
  return {report,nesPixels:video?rgba(video,new Uint8ClampedArray(256*240*4)):null,nativePixels:renderNative(p,s)};
 }
 function renderNative(p,s){
  const out=new Uint8ClampedArray(E.W*E.H*4),colors=p.palette.map(c=>parseInt(c.slice(1),16)),cam=E.camera(p,s),l=p.levels[s.level],q=E.level(p,s.level),c=E.config(p);
  function pixel(x,y,i){if(x<0||x>=E.W||y<0||y>=E.H)return;const n=colors[i],j=(y*E.W+x)*4;out[j]=n>>16;out[j+1]=(n>>8)&255;out[j+2]=n&255;out[j+3]=255;}
  function image(im,x,y,mask=false){for(let j=0;j<im.h;j++)for(let i=0;i<im.w;i++){const n=im.p[j*im.w+i];if(!mask||n)pixel(x+i,y+j,n);}}
  for(let y=0;y<E.H;y++)for(let x=0;x<E.W;x++)pixel(x,y,0);
  for(let y=Math.floor(cam.y/16);y<Math.min(l.h,Math.ceil((cam.y+E.H)/16));y++)for(let x=Math.floor(cam.x/16);x<Math.min(l.w,Math.ceil((cam.x+E.W)/16));x++)image(p.tiles[E.tileAt(p,s,x,y)],x*16-cam.x,y*16-cam.y);
  const draw=(id,x,y)=>{const im=p.sprites[id];image(im,x-cam.x+Math.trunc((12-im.w)/2),y-cam.y+Math.trunc((14-im.h)/2),true);};
  q.objects.forEach((o,i)=>{const a=s.objects[i];if(E.objectEngine.active(a))draw(E.objectEngine.frame(o,a,s,c.animTicks),a.x,a.y);});draw(E.frame(c.sprite,c.frames,s.tick,c.animTicks,s.moving),s.x,s.y);
  for(const b of s.pulses)if(b.ttl)for(let y=0;y<4;y++)for(let x=0;x<4;x++)pixel(b.x-cam.x+x,b.y-cam.y+y,2);
  for(const b of s.hostileShots||[])if(b.ttl)for(let y=0;y<4;y++)for(let x=0;x<4;x++)pixel(b.x-cam.x+x,b.y-cam.y+y,8);return out;
 }
 function replayHeader(r){
  const maps=B.validate(r.config).mappings,scene=r.runtime?'Relay::runtimeScene()':'Relay::scenes[s.level]';
  const expr=m=>{const k=m.target.split('.')[1];if(m.target.startsWith('game.'))return k==='frame'?'Relay::frameAt(Relay::PLAYER_SPRITE,Relay::PLAYER_FRAMES,s.tick,s.moving)':k==='cameraX'||k==='cameraY'?'Relay::camera(s).'+k.slice(-1).toLowerCase():'s.'+k;
   return k==='frame'?'Relay::objectFrame(s,'+scene+','+m.object+')':'s.objects['+m.object+'].'+k;};
  return ['#pragma once','#include "game_engine.h"','#include "game_config.h"',...(r.runtime?['#include "levels.h"']:[]),'// NES reference samples; no ROM bytecode.','// ROM SHA-256: '+r.romSha256,'// Native project SHA-256: '+r.nativeSha256,'namespace BehaviorCheck {','struct Result { uint32_t checks,matched,mismatched,unavailable; int32_t firstMismatchFrame; };','static constexpr unsigned Frames='+r.frames.length+', Fields='+maps.length+';','static const uint8_t inputs[Frames] = {'+r.frames.map(f=>f.mask).join(',')+'};','static const int32_t expected[Frames][Fields] = {',...r.frames.map(f=>'  {'+f.samples.map(x=>x.expected).join(',')+'},'),'};','static const int32_t tolerance[Fields] = {'+maps.map(m=>m.tolerance).join(',')+'};','inline Result verify(){','  Result r={0,0,0,0,-1}; Relay::State s; Relay::reset(s);','  for(unsigned i=0;i<Frames;++i){','    uint8_t v=inputs[i]; Relay::step(s,{bool(v&1),bool(v&2),bool(v&4),bool(v&8)});',...maps.map((m,j)=>'    '+(m.level===null?'':'if(s.level!='+m.level+') ++r.unavailable; else ')+'{ int64_t d=int64_t('+expr(m)+')-expected[i]['+j+']; ++r.checks; if(d<0)d=-d; if(d<=tolerance['+j+']) ++r.matched; else {++r.mismatched; if(r.firstMismatchFrame<0)r.firstMismatchFrame=int32_t(i+1);} }'),'  } return r;','}','} // namespace BehaviorCheck',''].join('\n');
 }
 function csv(r){return ['frame,input,field,address,raw,expected,native,delta,match,write_count,last_pc,last_prg',...r.frames.flatMap(f=>f.samples.map((x,i)=>{const m=r.config.mappings[i],w=f.writes.filter(t=>t.address>=m.address&&t.address<m.address+B.width(m.format));return [f.frame,scriptName(f.mask),m.name,hex(m.address),x.raw,x.expected,x.actual??'',x.delta??'',x.match??'unavailable',w.reduce((n,t)=>n+t.count,0),w.map(t=>hex(t.lastWriter.pc)).join(';'),w.map(t=>hex(t.lastWriter.prg,6)).join(';')].join(',');}))].join('\n');}
 return {demo,compare,replayHeader,csv,parseScript,formatScript,scriptName,hex,attach};
}
