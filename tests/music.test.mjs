import assert from 'node:assert/strict';
import Music from '../src/music-core.js';
import Demo from '../src/apu-demo.js';
import {createCore} from '../src/nes-preview.mjs';
import {DebugSession} from '../src/nes-debugger.mjs';
assert.equal(Music.register(0x4014),-1);assert.equal(Music.register(0x4016),-1);assert.equal(Music.register(0x4017),5);
assert.equal(Music.pitch(253),Music.CPU_HZ/(16*254));assert.equal(Music.pitch(253,true),Music.pitch(253)/2);assert.equal(Music.pitch(7),0);
const rom=Demo.rom(),original=rom.slice(),make=()=>createCore(rom,{onFrame(){},onAudioSample(){}});
const nes=make(),control=make(),origWrite=nes.papu.writeReg,rec=new Music.Recorder(nes,{romName:'Original APU Test'}),debug=new DebugSession(nes,{opcodes:{}}),other=new DebugSession(control,{opcodes:{}});
for(let i=0;i<120;i++){assert.ok(debug.runFrame().completed);rec.frame();assert.ok(other.runFrame().completed);}
rec.stop();const r=rec.report();assert.equal(r.frames,120);assert.equal(r.reason,'manual');assert.ok(r.events.length>=20);assert.ok(r.events.every((e,i)=>i===0||e.cycle>=r.events[i-1].cycle));
assert.equal(nes.papu.writeReg,origWrite);assert.equal(nes.cpu.cycles,control.cpu.cycles);assert.equal(nes.cpu.REG_PC,control.cpu.REG_PC);assert.deepEqual(nes.cpu.mem,control.cpu.mem);assert.deepEqual(rom,original);
const summary=Music.summary(r);assert.ok(summary.slice(0,4).every(c=>c.writes>0&&c.activeFrames>0));
const {notes}=Music.channelNotes(r,0);assert.ok(notes.filter(n=>n.hz>0).length>=3);assert.ok(notes.every(n=>n.ms>=10&&n.ms<=5000));
const midi=Music.midi({notes:[{hz:0,ms:100},{hz:440,ms:200},{hz:0,ms:50}]});assert.equal(Buffer.from(midi.slice(0,4)).toString(),'MThd');assert.equal(Buffer.from(midi.slice(14,18)).toString(),'MTrk');assert.equal(new DataView(midi.buffer).getUint32(18),midi.length-22);assert.ok(Buffer.from(midi).includes(Buffer.from([100,0x90,69,80,0x81,0x48,0x80,69,0,50,0xff,0x2f,0])));
assert.deepEqual(Music.vlq(16383),[255,127]);assert.equal(Music.noteHz(69),440);assert.equal(Music.noteName(69),'A4');assert.match(Music.eventHeader(r),/APU_WRITE_COUNT = [0-9]+u/);
const a=make(),limit=new Music.Recorder(a,{}, {eventLimit:3});a.frame();assert.equal(limit.report().events.length,3);assert.equal(limit.reason,'event-limit');assert.notEqual(a.papu.writeReg,limit.wrapper);
const b=make(),frames=new Music.Recorder(b,{}, {frameLimit:2});for(let i=0;i<2;i++){b.frame();frames.frame();}assert.equal(frames.report().frames,2);assert.equal(frames.reason,'frame-limit');
console.log('PASS: APU capture ('+r.events.length+' writes, '+r.frames+' frames), non-invasive runtime, '+notes.length+' notes/rests, MIDI binary, header, event/frame limits');
