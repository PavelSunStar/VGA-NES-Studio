/* Original/authorized ROM observation. OAM slots and correlations are evidence, not semantic object IDs. MIT. */
import {createCore,supportedMappers,rgba} from './nes-preview.mjs?v=0.14.0';
import {DebugSession,hex} from './nes-debugger.mjs?v=0.8.0';
import {sha256} from './runtime-analysis.mjs?v=0.8.0';
import {createChrCatalog} from './chr-catalog.mjs?v=1';
export const MAX_FRAMES=360,MAX_WARMUP=300,MAX_SEGMENTS=32,MAX_ART=256,MAX_EVENTS=4096;
const CONTROLS=['LEFT','RIGHT','A','B','UP','DOWN','START','SELECT'];
const PAD=[6,7,0,1,4,5,3,2];
const fail=(ok,msg)=>{if(!ok)throw Error(msg);};
const validInt=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const signedDelta=(a,b)=>((b-a+128)&255)-128;
const inputName=m=>CONTROLS.filter((_,i)=>m&(1<<i)).join('+')||'NONE';
export const DEMO_SCRIPT='40 RIGHT\n20 NONE\n24 LEFT\n16 A';
export function parseScript(text){
 fail(typeof text==='string'&&text.length<=2048,'Сценарий слишком длинный');
 const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 fail(lines.length>0&&lines.length<=MAX_SEGMENTS,'1–32 сегмента управления');
 const segments=lines.map((l,i)=>{const m=/^(\d{1,3})\s+([A-Z+]+)$/i.exec(l);fail(m,'Строка '+(i+1)+': например 30 RIGHT+A');let mask=0;
  const names=m[2].toUpperCase().split('+');
  if(names.length!==1||names[0]!=='NONE')for(const n of names){const b=CONTROLS.indexOf(n);fail(b>=0&&!(mask&(1<<b)),'Неизвестная или повторная кнопка: '+n);mask|=1<<b;}
  const frames=Number(m[1]);fail(validInt(frames,1,MAX_FRAMES)&&((mask&3)!==3)&&((mask&48)!==48),'Недопустимый сегмент '+(i+1));return {frames,mask};});
 fail(segments.reduce((n,s)=>n+s.frames,0)<=MAX_FRAMES,'Максимум '+MAX_FRAMES+' кадров');return segments;
}
export function formatScript(segments){return segments.map(s=>s.frames+' '+inputName(s.mask)).join('\n');}
export function makeRecovery({S,G,A,Demo}){
 function demo(){const p=S.project();p.name='Original Recovery Lab';p.romName='original-recovery-lab.nes';return {p,bytes:Demo.recoveryRom()};}
 // Art is visual, based on actual mapped CHR pixels plus palette and flips, not merely tile numbers.
 function artState(snapshot,slot,arts,index,stats){
  const im=G.sprite(snapshot,slot),colors=snapshot.colors;
  const key=im.w+'x'+im.h+':'+im.p.map(n=>n===32?'T':colors[n]??'?').join(',');
  if(index.has(key))return index.get(key);
  if(arts.length>=MAX_ART){stats.artOverflow++;return null;}
  const id=arts.length;index.set(key,id);arts.push({id,w:im.w,h:im.h,p:im.p,colors:[...colors]});return id;
 }
 function snapshot(nes,frame,mask,prior,writer,arts,artIndex,stats,catalog){
  const p=nes.ppu,ram=Array.from(nes.cpu.mem.slice(0,2048),v=>v&255),oam=Array.from(p.spriteMem.slice(0,256),v=>v&255);
  // Reading cached memory is non-invasive. OAM Y is one less than on-screen Y.
  const graphics=G.capture(p,{}),objects=[];
  catalog.observe(graphics,frame,{background:!!p.f_bgVisibility,sprites:!!p.f_spVisibility});
  if(p.f_spVisibility)for(let i=0;i<64;i++){const o=G.object(graphics,i);if(!o.hidden)objects.push({slot:i,x:o.x,y:o.y+1,tile:o.tile,h:graphics.spriteHeight,attr:oam[i*4+2],art:artState(graphics,i,arts,artIndex,stats)});}
  const changes=[];
  if(prior)for(let i=0;i<2048;i++)if(prior.ram[i]!==ram[i]){const w=writer.get(i);changes.push({address:i,from:prior.ram[i],to:ram[i],pc:w?.pc??null,prg:w?.prg??null,writes:w?.writes??0});}
  return {frame,mask,ram,oam,spritesEnabled:!!p.f_spVisibility,objects,changes};
 }
 function boundsOverlap(a,b){return a.x<b.x+8&&b.x<a.x+8&&a.y<b.y+b.h&&b.y<a.y+a.h;}
 function analyze(frames,arts){
  const tracks=[],events=[],open=new Map(),pairs=new Map();let droppedEvents=0;
  const event=e=>{if(events.length<MAX_EVENTS)events.push(e);else droppedEvents++;};
  for(const f of frames){
   const seen=new Set(),current=[];
   for(const o of f.objects){
    seen.add(o.slot);
    let t=open.get(o.slot),prev=t?.samples.at(-1);
    // OAM index is not identity. Split on hidden gaps or substantial jumps, keep raw evidence.
    if(t&&Math.max(Math.abs(o.x-prev.x),Math.abs(o.y-prev.y))>48){event({frame:f.frame,type:'slot jump',tracks:[t.id],slot:o.slot});open.delete(o.slot);t=null;}
    if(!t){t={id:tracks.length,slot:o.slot,start:f.frame,end:f.frame,samples:[]};tracks.push(t);open.set(o.slot,t);if(f.frame>0)event({frame:f.frame,type:'appear',tracks:[t.id],slot:o.slot});}
    t.end=f.frame;t.samples.push({frame:f.frame,...o});current.push({track:t.id,...o});
   }
   for(const [slot,t] of open)if(!seen.has(slot)){open.delete(slot);event({frame:f.frame,type:'hide',tracks:[t.id],slot});}
   const next=new Map();
   for(let i=0;i<current.length;i++)for(let j=i+1;j<current.length;j++){const a=current[i],b=current[j];if(!boundsOverlap(a,b))continue;const ids=[a.track,b.track].sort((a,b)=>a-b),key=ids.join(':');next.set(key,ids);if(!pairs.has(key)&&f.frame>0)event({frame:f.frame,type:'overlap begin',tracks:ids});}
   for(const [k,ids] of pairs)if(!next.has(k))event({frame:f.frame,type:'overlap end',tracks:ids});
   pairs.clear();for(const [k,ids] of next)pairs.set(k,ids);
  }
  // Nearby changes and code evidence are computed on demand; avoid duplicating RAM across events.
  const dynamic=new Set();
  for(const f of frames)for(const c of f.changes)if(c.address<0x100||c.address>=0x200)dynamic.add(c.address); // exclude stack
  // Limit candidates per track to avoid pathological OAM churn. Rank long/moving tracks first.
  for(const t of tracks){
   const s=t.samples,states=[],unique=new Set();
   let dx=0,dy=0;
   for(let i=0;i<s.length;i++){const a=s[i];if(i){dx+=+(a.x!==s[i-1].x);dy+=+(a.y!==s[i-1].y);}
    if(a.art===null){states.push({art:null,frames:1,start:a.frame});continue;}unique.add(a.art);const last=states.at(-1);if(last?.art===a.art)last.frames++;else states.push({art:a.art,frames:1,start:a.frame});}
   t.moves={x:dx,y:dy};t.artIds=[...unique];t.states=states;t.cycle=null;t.links=[];
   // Only repeated adjacent state sequences, not proof of a game animation state machine.
   if(states.every(x=>x.art!==null))for(let n=2;n<=Math.min(8,Math.floor(states.length/2));n++){const suffix=states.slice(-2*n);
    if(new Set(suffix.slice(0,n).map(v=>v.art)).size>1&&suffix.slice(0,n).every((v,i)=>v.art===suffix[n+i].art)){t.cycle={artIds:suffix.slice(0,n).map(v=>v.art),durations:suffix.slice(0,n).map((v,i)=>[v.frames,suffix[n+i].frames]),repetitions:2};break;}}
   t.kind=dx+dy?'moving slot':s.length>1?'stationary slot':'single sample';
  }
  // At most 64 longest moving tracks: each candidate tested against paired samples, no scan of I/O.
  const selected=tracks.filter(t=>t.samples.length>=6&&Math.max(t.moves.x,t.moves.y)>=3).sort((a,b)=>b.samples.length-a.samples.length||a.id-b.id).slice(0,64);
  for(const t of selected)for(const axis of ['x','y']){
   if(t.moves[axis]<3)continue;const links=[];
   for(const a of dynamic){
    const s=t.samples,offs=new Uint16Array(256);let alignedMoves=0,moves=0;
    for(let i=0;i<s.length;i++){const v=frames[s[i].frame].ram[a];offs[(s[i][axis]-v)&255]++;if(i){const old=frames[s[i-1].frame].ram[a],d=signedDelta(s[i-1][axis],s[i][axis]),rd=signedDelta(old,v);if(d||rd){moves++;if(d===rd)alignedMoves++;}}}
    if(moves<3||alignedMoves<3||alignedMoves/moves<.8)continue;
    let max=0,off=0;for(let i=0;i<256;i++)if(offs[i]>max){max=offs[i];off=i;}
    if(max/s.length<.8)continue;
    links.push({address:a,axis,offset:off>=128?off-256:off,aligned:max,samples:s.length,movementAligned:alignedMoves,movementSamples:moves,writers:[]});
   }
   links.sort((a,b)=>b.aligned/b.samples-a.aligned/a.samples||b.movementAligned/b.movementSamples-a.movementAligned/a.movementSamples||a.address-b.address);t.links.push(...links.slice(0,5));
  }
  // Writer evidence only for retained candidates; scan changes once rather than once per candidate per frame.
  const wanted=new Map();for(const t of selected)for(const l of t.links)if(!wanted.has(l.address))wanted.set(l.address,[]);
  for(const f of frames)for(const c of f.changes)if(c.pc!==null&&wanted.has(c.address))wanted.get(c.address).push({frame:f.frame,pc:c.pc,prg:c.prg});
  for(const t of selected)for(const l of t.links){const ws=new Map();for(const c of wanted.get(l.address))if(c.frame>=t.start&&c.frame<=t.end){const k=c.pc+':'+c.prg,w=ws.get(k)||{pc:c.pc,prg:c.prg,frames:0};w.frames++;ws.set(k,w);}l.writers=[...ws.values()].sort((a,b)=>b.frames-a.frames).slice(0,8);}
  // Co-motion of nearby slots is a metasprite hypothesis, not proof of grouping.
  const groups=[];
  for(let i=0;i<selected.length;i++)for(let j=i+1;j<selected.length;j++){
   const a=selected[i],b=selected[j],start=Math.max(a.start,b.start),end=Math.min(a.end,b.end);if(end-start<5)continue;
   const av=a.samples[start-a.start],bv=b.samples[start-b.start],dx=bv.x-av.x,dy=bv.y-av.y;
   if(Math.max(Math.abs(dx),Math.abs(dy))>32)continue;
   let aligned=0,moves=0,sameMoves=0;
   for(let f=start;f<=end;f++){
    const x=a.samples[f-a.start],y=b.samples[f-b.start];if(y.x-x.x===dx&&y.y-x.y===dy)aligned++;
    if(f>start){const ax=a.samples[f-a.start-1],by=b.samples[f-b.start-1],da=[x.x-ax.x,x.y-ax.y],db=[y.x-by.x,y.y-by.y];if(da.some(Boolean)||db.some(Boolean)){moves++;if(da[0]===db[0]&&da[1]===db[1])sameMoves++;}}
   }
   if(moves>=6&&sameMoves/moves>=.9&&aligned/(end-start+1)>=.9)groups.push({tracks:[a.id,b.id],dx,dy,aligned,samples:end-start+1,movementAligned:sameMoves,movementSamples:moves});
  }
  groups.sort((a,b)=>b.aligned/b.samples-a.aligned/a.samples||b.samples-a.samples);
  return {tracks,events,groups:groups.slice(0,128),groupOverflow:Math.max(0,groups.length-128),droppedEvents,linkTracks: selected.length,eligibleTracks:tracks.filter(t=>t.samples.length>=6&&Math.max(t.moves.x,t.moves.y)>=3).length,dynamicAddresses:dynamic.size,artCount:arts.length};
 }
 function eventChanges(report,eventIndex,radius=1){
  const e=report.events[eventIndex];fail(e,'Выберите событие');
  const out=[];
  for(let frame=Math.max(1,e.frame-radius);frame<=Math.min(report.frames.length-1,e.frame+radius);frame++)for(const c of report.frames[frame].changes)if(c.address<0x100||c.address>=0x200)out.push({frame,...c});
  return out.sort((a,b)=>Math.abs(a.frame-e.frame)-Math.abs(b.frame-e.frame)||a.address-b.address);
 }
 async function capture({bytes,romName='',source='original',segments=parseScript(DEMO_SCRIPT),warmup=8,cancel=()=>false,onProgress=()=>{}}){
  fail(validInt(warmup,0,MAX_WARMUP),'Прогрев 0–300 кадров');
  // Round-trip validation, including conflicting directions and finite total.
  fail(Array.isArray(segments)&&segments.every(s=>s&&validInt(s.mask,0,255)&&validInt(s.frames,1,MAX_FRAMES)),'Некорректный сценарий');
  segments=parseScript(formatScript(segments));
  const image=bytes?.slice();fail(image instanceof Uint8Array,'Откройте ROM');
  const rom=S.readRom(image);fail(supportedMappers.includes(rom.mapper),'Mapper не поддерживается JSNES');fail((image[7]&3)===0,'Поддерживается стандартная NES/Famicom');
  const romSha256=await sha256(image);let pixels=null;
  const nes=createCore(image,{onFrame:f=>{pixels=Uint32Array.from(f);},onAudioSample:()=>{}});
  const debug=new DebugSession(nes,{opcodes:A.OPCODES});debug.setEnabled(true);
  const writer=new Map(),cpu=nes.cpu,original=cpu.write;
  cpu.write=function(a,v){if(a>=0&&a<0x2000){const i=a&2047,r=debug.current;writer.set(i,{pc:r?.pc??null,prg:r?.byteOffsets[0]??null,writes:(writer.get(i)?.writes||0)+1});}return original.call(this,a,v);};
  const frames=[],arts=[],artIndex=new Map(),stats={artOverflow:0};
  const catalog=createChrCatalog();
  const planned=warmup+segments.reduce((n,s)=>n+s.frames,0);let done=0;
  function check(){if(cancel())throw Error('Запись отменена');}
  async function step(){check();writer.clear();const r=debug.runFrame();fail(r.completed,'Лимит инструкций или остановка ядра');done++;if(done%6===0){onProgress(done,planned);await new Promise(r=>setTimeout(r,0));check();}}
  for(let i=0;i<warmup;i++)await step();
  frames.push(snapshot(nes,0,0,null,writer,arts,artIndex,stats,catalog));
  for(const seg of segments){
   for(let i=0;i<8;i++)if(seg.mask&(1<<i))nes.buttonDown(1,PAD[i]);else nes.buttonUp(1,PAD[i]);
   for(let i=0;i<seg.frames;i++){await step();frames.push(snapshot(nes,frames.length,seg.mask,frames.at(-1),writer,arts,artIndex,stats,catalog));}
  }
  check();onProgress(done,planned);await new Promise(r=>setTimeout(r,0));check();
  const analysis=analyze(frames,arts);check();
  const report={schema:'nes-vga-recovery-v1',romSha256,romName,source,mapper:rom.mapper,warmup,segments,frames,arts,chrCatalog:catalog.report(),...stats,...analysis,limitations:['OAM slots are not persistent object identities. Hidden, clipping, priority and scrolling may affect visibility.','AABB overlap is geometric, not collision detection by game code.','RAM sampled at frame boundaries; intermediate writes can be missed. Last bus writer is instruction PC context; interrupt/stack writes may be ambiguous. Physical PRG offset can be unknown.','RAM/OAM associations and repeated visual states are hypotheses, not recovered game semantics. No ROM included; artwork is derived from cached mapped CHR and may not reflect specialized mapper rendering.']};
  return {report,pixels:pixels?rgba(pixels,new Uint8ClampedArray(256*240*4)):null};
 }
 function importArts(project,report,ids){
  fail(Array.isArray(ids)&&ids.length>0&&ids.length<=8&&project.sprites.length+ids.length<=256,'Лимит последовательности / спрайтов');
  // All-or-nothing import; no changes to project if palette capacity fails.
  const temp={...project,palette:project.palette.slice(),sprites:project.sprites.slice()},first=temp.sprites.length;
  for(const id of ids){const a=report.arts[id];fail(a,'Визуальное состояние не сохранено');G.importSprite(temp,{colors:a.colors},{w:a.w,h:a.h,p:a.p});}
  project.palette=temp.palette;project.sprites=temp.sprites;return {first,count:ids.length};
 }
 function nameRam(project,report,address,name){
  fail(validInt(address,0,2047)&&typeof name==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name),'Имя C++: латиница, цифры, _, до 64 знаков');
  fail(/^[a-f0-9]{64}$/.test(report.romSha256),'Некорректный SHA-256');
  const logic={...(project.logic||{})},h=report.romSha256;fail(logic[h]||Object.keys(logic).length<8,'Максимум 8 ROM-контекстов');
  const context=logic[h]||{ram:{},functions:{}};logic[h]={...context,ram:{...context.ram,[hex(address)]:name}};S.validate({...project,logic});project.logic=logic;
 }
 return {demo,capture,analyze,eventChanges,importArts,nameRam};
}
