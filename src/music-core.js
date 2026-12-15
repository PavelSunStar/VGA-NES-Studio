/* NES Music & Sound Studio: read-only APU logging, coarse pitch estimates, MIDI. MIT. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESMusic=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const CPU_HZ=1789772.5,MAX_EVENTS=32768,MAX_FRAMES=1800;
const CHANNELS=['Pulse 1','Pulse 2','Triangle','Noise','DMC'];
const register=a=>a>=0x4000&&a<=0x4003?0:a>=0x4004&&a<=0x4007?1:a>=0x4008&&a<=0x400b?2:a>=0x400c&&a<=0x400f?3:a>=0x4010&&a<=0x4013?4:a===0x4015||a===0x4017?5:-1;
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
function assert(ok,message){if(!ok)throw Error(message);}
function pitch(timer,triangle=false){return int(timer,triangle?2:8,2047)?CPU_HZ/((triangle?32:16)*(timer+1)):0;}
function channelState(p){
 const pulse=c=>{
  const timer=c.progTimerMax,volume=c.masterVolume||0;
  const muted=c.sweepMode===0&&timer+(timer>>c.sweepShiftAmount)>0x7ff;
  const active=!!c.isEnabled&&c.lengthCounter>0&&volume>0&&!muted&&pitch(timer)>0;
  return {enabled:!!c.isEnabled,active,timer,length:c.lengthCounter,volume,duty:c.dutyMode,hz:active?pitch(timer):0};
 };
 const t=p.triangle,n=p.noise,d=p.dmc,ta=!!t.isEnabled&&t.lengthCounter>0&&t.linearCounter>0&&pitch(t.progTimerMax,true)>0;
 return [pulse(p.square1),pulse(p.square2),
  {enabled:!!t.isEnabled,active:ta,timer:t.progTimerMax,length:t.lengthCounter,linear:t.linearCounter,hz:ta?pitch(t.progTimerMax,true):0},
  {enabled:!!n.isEnabled,active:!!n.isEnabled&&n.lengthCounter>0&&n.masterVolume>0,timer:n.progTimerMax??null,length:n.lengthCounter,volume:n.masterVolume,hz:0},
  {enabled:!!d.isEnabled,active:!d.silence||d.bytesRemaining>0,timer:d.period,bytesRemaining:d.bytesRemaining,output:d.outputLevel??d.sample,hz:0}];
}
class Recorder {
 constructor(nes,meta={},opts={}){
  this.nes=nes;this.p=nes.papu;this.meta={...meta};
  this.startCycle=nes.cpu.cycles;this.events=[];this.samples=[];this.frames=0;this.stopCycle=null;this.reason=null;
  this.eventLimit=Math.min(MAX_EVENTS,Math.max(1,opts.eventLimit??MAX_EVENTS));
  this.frameLimit=Math.min(MAX_FRAMES,Math.max(1,opts.frameLimit??MAX_FRAMES));
  const self=this,old=this.p.writeReg;
  this.original=old;
  // Capture only successful APU register writes after the CPU has performed the bus access.
  this.wrapper=function(address,value){
   const ret=old.call(this,address,value);
   if(self.reason===null&&register(address)>=0){
    self.events.push({cycle:Math.max(0,nes.cpu.cycles-self.startCycle),address,value:value&255});
    if(self.events.length>=self.eventLimit)self.stop('event-limit');
   }
   return ret;
  };
  this.p.writeReg=this.wrapper;this.sample();
 }
 sample(){
  const cycle=Math.max(0,this.nes.cpu.cycles-this.startCycle),channels=channelState(this.p);
  if(this.samples.at(-1)?.cycle===cycle)this.samples[this.samples.length-1]={cycle,channels};
  else this.samples.push({cycle,channels});
 }
 frame(){
  if(this.reason!==null)return;
  this.frames++;this.sample();if(this.frames>=this.frameLimit)this.stop('frame-limit');
 }
 stop(reason='manual'){
  if(this.reason!==null)return;
  this.sample();this.stopCycle=Math.max(0,this.nes.cpu.cycles-this.startCycle);this.reason=reason;
  if(this.p.writeReg===this.wrapper)this.p.writeReg=this.original;
 }
 report(){
  assert(this.reason!==null,'Сначала остановите запись.');
  return {schema:'nes-vga-apu-capture-v1',...this.meta,cpuHz:CPU_HZ,startCycle:this.startCycle,durationCycles:this.stopCycle,frames:this.frames,reason:this.reason,
   events:this.events,samples:this.samples,limitations:['Relative CPU cycles; base 2A03 only.','Cached frame-boundary samples, not waveform, score or exact note events.','Internal initial channel state, DMC sample bytes and mapper expansion audio are not recreated by register log.']};
 }
}
function midiNote(hz){return Math.max(0,Math.min(127,Math.round(69+12*Math.log2(hz/440))));}
const noteHz=n=>Math.round(440*2**((n-69)/12));
const noteName=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12]+(Math.floor(n/12)-1);
// Frame-sampled approximation: convert tonal pitch to rounded Hz/rest, merge consecutive intervals.
// Endpoints round on the same time base; discard segments below 10 ms.
function channelNotes(report,ch){
 assert(int(ch,0,2),'Только Pulse 1/2 и Triangle имеют тональный импорт.');
 const samples=report.samples,segments=[];
 for(let i=0;i+1<samples.length;i++){
  const a=samples[i],b=samples[i+1],s=a.channels[ch],hz=s.active&&s.hz>0&&s.hz<=12000?Math.max(1,Math.round(s.hz)):0;
  const ms=Math.round(b.cycle*1000/report.cpuHz)-Math.round(a.cycle*1000/report.cpuHz);
  if(ms<=0)continue;
  const last=segments.at(-1);if(last?.hz===hz)last.ms+=ms;else segments.push({hz,ms});
 }
 const notes=[];let droppedMs=0;
 for(const s of segments){
  if(s.ms<10){droppedMs+=s.ms;continue;}
  const count=Math.ceil(s.ms/5000),len=Math.floor(s.ms/count),extra=s.ms%count;
  for(let i=0;i<count;i++)notes.push({hz:s.hz,ms:len+(i<extra?1:0)});
 }
 return {notes,droppedMs};
}
function summary(report){
 const out=CHANNELS.map((name,i)=>({name,writes:0,activeFrames:0,last:null}));
 for(const e of report.events){const c=register(e.address);if(c>=0&&c<5)out[c].writes++;}
 for(const s of report.samples)s.channels.forEach((c,i)=>{if(c.active)out[i].activeFrames++;out[i].last=c;});
 return out;
}
function vlq(n){assert(int(n,0,0x0fffffff),'Недопустимая MIDI delta');const a=[n&127];while(n>>=7)a.unshift((n&127)|128);return a;}
function midi(track){
 assert(track&&Array.isArray(track.notes)&&track.notes.length<=256,'Некорректная дорожка');
 const events=[0,0xff,0x51,3,0x0f,0x42,0x40,0,0xc0,80]; // tempo 60 BPM; 1000 ticks/quarter => 1 ms/tick, GM square lead.
 let delay=0;
 for(const {hz,ms} of track.notes){
  assert(int(hz,0,12000)&&int(ms,10,5000),'Недопустимая нота');
  if(!hz){delay+=ms;continue;}
  const n=midiNote(hz);events.push(...vlq(delay),0x90,n,80,...vlq(ms),0x80,n,0);delay=0;
 }
 events.push(...vlq(delay),0xff,0x2f,0);
 const len=events.length;
 return Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,3,232,77,84,114,107,(len>>>24)&255,(len>>>16)&255,(len>>>8)&255,len&255,...events]);
}
const hx=(n,w)=>'0x'+n.toString(16).toUpperCase().padStart(w,'0');
function eventHeader(report){
 assert(report.events.length>0,'Нет записанных APU-событий.');
 assert(report.events.length<=MAX_EVENTS&&report.events.every(e=>int(e.cycle,0,0xffffffff)&&register(e.address)>=0&&int(e.value,0,255)),'Некорректные APU-события.');
 return '#pragma once\n#include <Arduino.h>\n// Raw base-APU register writes, relative CPU cycles. Not a complete song or player.\n// Requires a compatible APU implementation and matching initial state.\nstruct ApuWrite { uint32_t cycle; uint16_t address; uint8_t value; };\nstatic constexpr double APU_CPU_HZ = 1789772.5;\nstatic const ApuWrite apu_writes[] PROGMEM = {\n'+report.events.map(e=>'    {'+e.cycle+'u, '+hx(e.address,4)+', '+hx(e.value,2)+'},').join('\n')+'\n};\nstatic constexpr uint32_t APU_WRITE_COUNT = '+report.events.length+'u;\nstatic constexpr uint32_t APU_DURATION_CYCLES = '+report.durationCycles+'u;\n';
}
return {CPU_HZ,MAX_EVENTS,MAX_FRAMES,CHANNELS,register,pitch,channelState,Recorder,midiNote,noteHz,noteName,channelNotes,summary,vlq,midi,eventHeader};
});
