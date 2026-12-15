/* Original/authorized NES RAM vs authored native platformer state. MIT. */
import {createCore,supportedMappers,rgba} from './nes-preview.mjs?v=0.14.0';
import {sha256} from './runtime-analysis.mjs?v=0.8.0';
// UMD modules are loaded by Studio before this module; Node imports them via tests.
export function makePorting({S,E,V,P,G,Demo}){
 const fail=(ok,msg)=>{if(!ok)throw Error(msg);};
 const hex=(n,w=4)=>n.toString(16).toUpperCase().padStart(w,'0');
 const labels={x:'X игрока',y:'Y игрока',vy:'Скорость Y',score:'Очки',lives:'Жизни',level:'Уровень (0-based)',remaining:'Обязательные объекты',gate:'Замок (0/1)',...Object.fromEntries(Array.from({length:8},(_,i)=>['v'+i,'V'+i]))};
 const inputName=mask=>[mask&1?'←':null,mask&2?'→':null,mask&4?'A / прыжок':null,mask&8?'B / F':null].filter(Boolean).join(' + ')||'Пауза входа';
 const sample=(mem,state,m)=>{const raw=P.read(mem,m),expected=raw*m.scale+m.offset,actual=P.target(state,m.target),delta=actual-expected;return {raw,expected,actual,delta,match:Math.abs(delta)<=m.tolerance};};
 const events=(e)=>Object.entries(E.EVENTS).filter(([,v])=>e.flags&v).map(([k])=>k).concat(e.hits?['hit']:[],e.shots?['fire']:[]);
 async function demo(){
  const bytes=Demo.portRom(),p=S.project(),hash=await sha256(bytes);p.name='Original Porting Lab';p.romName='original-porting-lab.nes';
  p.palette.splice(0,8,'#101929','#304d61','#f8c56d','#dcebf6','#163145','#72e5bd','#476a88','#556b9e');
  const tile=f=>({w:16,h:16,p:Array.from({length:256},(_,i)=>f(i%16,i>>4))});
  const sprite=f=>({w:8,h:8,p:Array.from({length:64},(_,i)=>f(i%8,i>>3))});
  p.tiles=[tile((x,y)=>(x*7+y*11)%79===0?6:0),tile((x,y)=>y===0?5:y<4?6:4)];
  p.sprites=[sprite((x,y)=>x===0||x===7||y===0||y===7?0:x===1||x===6||y===1||y===6?6:(x+y)%3?5:3),sprite((x,y)=>Math.abs(x-3.5)+Math.abs(y-3.5)<4?2:0)];
  const l=S.level('Porting test track',16,15);for(let y=8;y<15;y++)for(let x=0;x<16;x++){l.map[y*16+x]=1;l.col[y*16+x]=1;}p.levels=[l];
  p.platformer={...E.config(p),speed:1,levels:{0:{sx:7,sy:7,gx:14,gy:7,objects:[{type:'coin',x:9,y:7,sprite:1,frames:1,required:true,range:0,speed:1,sound:-1}]}},rules:[{...V.defaults(0),event:'collect',subject:0,action:'setVar',slot:0,value:1}]};
  p.porting={...P.fresh(hash),segments:[{mask:2,frames:30},{mask:0,frames:10},{mask:1,frames:20},{mask:2,frames:10}],mappings:[
   {...P.mapping('player_x'),address:0x20,target:'x',offset:-6},
   {...P.mapping('player_y'),address:0x21,target:'y',offset:2},
   {...P.mapping('score'),address:0x22,target:'score'},
   {...P.mapping('token_collected'),address:0x23,target:'v0'}
  ]};
  p.logic={[hash]:{ram:{'0020':'player_x','0021':'player_y','0022':'score','0023':'token_collected'},functions:{}}};
  S.validate(p);return {p,bytes};
 }
 async function compare({project,bytes,source='original',cancel=()=>false,onProgress=()=>{},yieldEvery=12}){
  S.validate(project);
  const config=P.validate(project.porting);fail(config.mappings.length>0,'Добавьте хотя бы одно сопоставление RAM.');
  const rom=S.readRom(bytes);fail(supportedMappers.includes(rom.mapper),'Mapper не поддерживается ядром JSNES.');fail((bytes[7]&3)===0,'Поддерживается стандартная NES/Famicom.');
  const snapshot=S.load(S.serialize(project)).p,settings=snapshot.porting;
  const image=bytes.slice(),romSha256=await sha256(image),nativeSha256=await sha256(new TextEncoder().encode(S.serialize(snapshot)));
  fail(romSha256===settings.romSha256,'SHA-256 ROM не совпадает. Выберите точную копию или заново привяжите ROM.');
  const d=E.diagnose(snapshot);fail(d.ok,'Исправьте сцену Game Engine Pro: '+d.issues.join('; '));fail(!E.config(snapshot).code,'Сравнение поддерживает стандартный C++ шаблон; произвольный C++ не исполняется.');
  let video=null;
  const nes=createCore(image,{onFrame:f=>{video=Uint32Array.from(f);},onAudioSample:()=>{}}),state=E.start(snapshot);
  const total=settings.segments.reduce((n,x)=>n+x.frames,0),all=total+settings.warmup;let done=0;
  function check(){if(cancel())throw Error('Сравнение отменено');}
  async function progress(){check();done++;if(done%yieldEvery===0){onProgress(done,all);await new Promise(r=>setTimeout(r,0));check();}}
  for(let i=0;i<settings.warmup;i++){check();nes.frame();await progress();}
  let prev=settings.mappings.map(m=>sample(nes.cpu.mem,state,m));const baseline=prev.map(x=>({...x}));
  const stats=settings.mappings.map(m=>({name:m.name,matched:0,total:0,changes:0,firstMismatch:null,maxAbsDelta:0}));
  const frames=[],transitions=[];
  for(const seg of settings.segments){
   for(const [bit,b] of [[1,6],[2,7],[4,0],[8,1]]){if(seg.mask&bit)nes.buttonDown(1,b);else nes.buttonUp(1,b);}
   for(let j=0;j<seg.frames;j++){
    check();nes.frame();const e=E.step(snapshot,state,{left:!!(seg.mask&1),right:!!(seg.mask&2),jump:!!(seg.mask&4),fire:!!(seg.mask&8)});
    const n=frames.length+1,samples=settings.mappings.map(m=>sample(nes.cpu.mem,state,m)),ev=events(e);
    samples.forEach((x,i)=>{const a=stats[i];a.total++;a.matched+=+x.match;a.maxAbsDelta=Math.max(a.maxAbsDelta,Math.abs(x.delta));if(!x.match&&a.firstMismatch===null)a.firstMismatch=n;
      if(x.raw!==prev[i].raw){a.changes++;transitions.push({frame:n,mapping:i,from:prev[i].raw,to:x.raw,expectedFrom:prev[i].expected,expectedTo:x.expected,nativeEvents:ev});}
    });
    frames.push({frame:n,nesFrame:settings.warmup+n,nativeTick:state.tick,mask:seg.mask,samples,events:ev,ruleCount:e.ruleCount});prev=samples;
    await progress();
   }
  }
  check();onProgress(all,all);
  const report={schema:'nes-vga-porting-report-v1',romSha256,nativeSha256,romName:snapshot.romName,source,mapper:rom.mapper,config:settings,baseline,frames,transitions,stats,matched:stats.reduce((n,a)=>n+a.matched,0),checks:stats.reduce((n,a)=>n+a.total,0),limitations:['RAM sampled at completed JSNES frames: intermediate writes may be missed.','Warm-up is NES-only. Each subsequent NES frame maps to one native model tick, not exact wall-clock synchronization.','Matching selected values is not semantic equivalence or complete ROM conversion.','Browser executes the standard JS model; native C++ is checked with generated replay header / host tests, not by browser.']};
  const ppu=G.capture(nes.ppu,{romName:snapshot.romName,source,frame:settings.warmup+total,mapper:rom.mapper,romSha256});
  return {report,ppu,nesPixels:video?rgba(video,new Uint8ClampedArray(256*240*4)):null,nativePixels:renderNative(snapshot,state)};
 }
 function renderNative(p,s){
  const out=new Uint8ClampedArray(E.W*E.H*4),colors=p.palette.map(c=>parseInt(c.slice(1),16)),cam=E.camera(p,s),l=p.levels[s.level],q=E.level(p,s.level);
  function pixel(x,y,i){if(x<0||x>=E.W||y<0||y>=E.H)return;const c=colors[i],j=(y*E.W+x)*4;out[j]=(c>>16)&255;out[j+1]=(c>>8)&255;out[j+2]=c&255;out[j+3]=255;}
  function image(im,x,y,mask=false){for(let j=0;j<im.h;j++)for(let i=0;i<im.w;i++){const n=im.p[j*im.w+i];if(!mask||n)pixel(x+i,y+j,n);}}
  for(let y=0;y<E.H;y++)for(let x=0;x<E.W;x++)pixel(x,y,0);
  for(let y=Math.floor(cam.y/16);y<Math.min(l.h,Math.ceil((cam.y+E.H)/16));y++)for(let x=Math.floor(cam.x/16);x<Math.min(l.w,Math.ceil((cam.x+E.W)/16));x++)image(p.tiles[E.tileAt(p,s,x,y)],x*16-cam.x,y*16-cam.y);
  function draw(id,x,y){const im=p.sprites[id];image(im,x-cam.x+Math.trunc((12-im.w)/2),y-cam.y+Math.trunc((14-im.h)/2),true);}
  const c=E.config(p);q.objects.forEach((o,i)=>{const a=s.objects[i];if(E.objectEngine.active(a))draw(E.objectEngine.frame(o,a,s,c.animTicks),a.x,a.y);});
  draw(E.frame(c.sprite,c.frames,s.tick,c.animTicks,s.moving),s.x,s.y);
  for(const b of s.pulses)if(b.ttl)for(let y=0;y<4;y++)for(let x=0;x<4;x++)pixel(b.x-cam.x+x,b.y-cam.y+y,2);
  for(const b of s.hostileShots||[])if(b.ttl)for(let y=0;y<4;y++)for(let x=0;x<4;x++)pixel(b.x-cam.x+x,b.y-cam.y+y,8);
  return out;
 }
 // Propose a single editable rule from an observed transition. Event/scene are human choices.
 function draft(report,index,{level,event,subject=-1}){
  const t=report.transitions[index];fail(t,'Выберите наблюдаемый переход RAM.');const m=report.config.mappings[t.mapping];let action,value,slot=0;
  if(/^v[0-7]$/.test(m.target)){action='setVar';value=t.expectedTo;slot=Number(m.target[1]);}
  else if(m.target==='score'){action='score';value=t.expectedTo-t.expectedFrom;}
  else if(m.target==='lives'){action='life';value=t.expectedTo-t.expectedFrom;fail(value>=0&&value<=9,'Уменьшение жизней обрабатывает физика, не бонус.');}
  else if(m.target==='gate'){action='gate';value=t.expectedTo;fail(value===0||value===1,'Замок требует 0 или 1.');}
  else throw Error('Эта цель только для сравнения; задайте механику вручную.');
  fail(Number.isInteger(value)&&Math.abs(value)<=32767,'Значение не помещается в визуальное правило.');
  return {...V.defaults(level),event,subject,action,value,slot,once:true};
 }
 // Native checker against reference NES samples (not against the JS model); no ROM bytes.
 function replayHeader(report){
  const config=P.validate(report.config),maps=config.mappings;
  const expr=t=>t==='gate'?'int32_t(s.gate)':/^v[0-7]$/.test(t)?'s.vars['+t[1]+']':'int32_t(s.'+t+')';
  const lines=['#pragma once','#include "game_engine.h"','#include <stdint.h>','// NES reference sample replay; not ROM data.','// SHA-256: '+report.romSha256,'namespace PortCheck {','struct Result { uint32_t checks,matched; int32_t firstMismatchFrame; };','static constexpr unsigned Frames='+report.frames.length+', Fields='+maps.length+';','static const uint8_t inputs[Frames] = {'+report.frames.map(f=>f.mask).join(',')+'};','static const int32_t expected[Frames][Fields] = {',...report.frames.map(f=>'  {'+f.samples.map(x=>x.expected).join(',')+'},'),'};','static const int32_t tolerance[Fields] = {'+maps.map(m=>m.tolerance).join(',')+'};','inline Result verify(){','  Result r={0,0,-1}; Relay::State s; Relay::reset(s);','  for(unsigned i=0;i<Frames;++i){','    const uint8_t v=inputs[i]; Relay::step(s,{bool(v&1),bool(v&2),bool(v&4),bool(v&8)});','    const int32_t observed[Fields] = {'+maps.map(m=>expr(m.target)).join(',')+'};','    for(unsigned j=0;j<Fields;++j){','      int32_t d=observed[j]-expected[i][j]; if(d<0)d=-d; ++r.checks;','      if(d<=tolerance[j])++r.matched; else if(r.firstMismatchFrame<0)r.firstMismatchFrame=int32_t(i+1);','    }','  } return r;','}','} // namespace PortCheck',''];
  return lines.join('\n');
 }
 return {demo,compare,draft,replayHeader,labels,inputName,hex};
}
