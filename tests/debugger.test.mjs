import assert from 'node:assert/strict';
import A from '../src/rom-analyzer.js';
import demo from '../src/preview-demo.js';
import {createCore,buttons} from '../src/nes-preview.mjs';
import {DebugSession,Ring,parseHex,renderPatterns,renderNametable,sprites} from '../src/nes-debugger.mjs?v=0.7.1';
const opts={opcodes:A.OPCODES};
const ring=new Ring(3);for(let i=0;i<5;i++)ring.push(i);assert.deepEqual(ring.values(),[2,3,4]);assert.equal(ring.dropped,2);assert.deepEqual(ring.tail(2),[3,4]);ring.clear();assert.equal(ring.count,0);
assert.equal(parseHex('$C000'),0xc000);assert.throws(()=>parseHex('800',0x7ff));assert.throws(()=>parseHex('bad!'));
const rom=A.demoRom(),n=createCore(rom),dbg=new DebugSession(n,{...opts,traceLimit:32,eventLimit:32,coverageLimit:64});
dbg.setRecording(true);dbg.watches.add(0x20);dbg.breakpoints.add(0xc000);dbg.breakpoints.add(0xc008);
let r=dbg.runFrame();assert.equal(r.breakpoint,0xc000);assert.equal(n.cpu.REG_PC,0xc000);assert.equal(dbg.instructions,0);assert.equal(n.cpu.cycles,7);
const step=dbg.step();assert.equal(step.instruction.opcode,0x78);assert.equal(n.cpu.REG_PC,0xc001);assert.equal(step.instruction.physicalOffset,0);
r=dbg.runFrame();assert.equal(r.breakpoint,0xc008);assert.equal(n.cpu.mem[0x20],3);
assert.deepEqual(dbg.trace.values().find(x=>x.pc===0xc004).bytes,[0xa9,3]);
dbg.resume();r=dbg.runFrame();assert.equal(r.breakpoint,0xc008);assert.ok(n.cpu.mem[0x20]>3);
const jsr=dbg.trace.values().find(x=>x.pc===0xc008);assert.deepEqual(jsr.bytes,[0x20,0x20,0xc0]);assert.equal(jsr.nextPC,0xc020);assert.equal(jsr.physicalOffset,8);assert.ok(dbg.events.values().some(x=>x.type==='RAM watch write'&&x.address===0x20));
dbg.breakpoints.clear();dbg.resume();assert.equal(dbg.runFrame().completed,true);
const data=dbg.report({romName:'original-demo.nes',source:'original'});assert.equal(data.schema,'nes-vga-runtime-trace-v1');assert.equal(data.trace.length,32);assert.ok(data.traceDropped>0);assert.ok(data.coverage.some(x=>x.pc===0xc008&&x.count>1));
const cycles=n.cpu.cycles,oldV=n.ppu.vramAddress;dbg.snapshot();dbg.ram(0x20);renderPatterns(n.ppu);renderNametable(n.ppu);sprites(n.ppu);assert.equal(n.cpu.cycles,cycles);assert.equal(n.ppu.vramAddress,oldV);
dbg.clearTrace();assert.equal(dbg.trace.count,0);assert.equal(dbg.events.count,0);assert.equal(dbg.coverage.size,0);
// Original UxROM fixture: execution from bank 1 after an actual bus write.
const ux=new Uint8Array(16+4*16384+8192);ux.set([78,69,83,26,4,1,0x20,0]);ux.fill(0xea,16,16+4*16384);
ux.set([0xa9,0x27,0x60],16+16384);
const last=16+3*16384;ux.set([0xa9,1,0x8d,0,0x80,0x20,0,0x80,0x4c,8,0xc0],last);
ux.set([0x00,0xc0,0x00,0xc0,0x00,0xc0],last+0x3ffa);
const u=createCore(ux),ud=new DebugSession(u,opts);ud.setRecording(true);ud.breakpoints.add(0x8000);
assert.equal(ud.runFrame().breakpoint,0x8000);assert.equal(ud.physical(0x8000),16384);assert.equal(ud.snapshot().prgWindows[0].offset,16384);
const bankEvt=ud.events.values().find(e=>e.type==='PRG bank load');assert.equal(bankEvt.offset,16384);assert.equal(bankEvt.address,0x8000);assert.ok(ud.events.values().some(e=>e.type==='Cartridge write'&&e.value===1));
assert.equal(ud.step().instruction.physicalOffset,16384);assert.equal(u.cpu.REG_ACC,0x27);
// Real preview fixture: video/input/audio still function while tracing.
let video,peak=0;
const v=createCore(demo.rom(),{onFrame:f=>{video=Uint32Array.from(f)},onAudioSample:(l,r)=>peak=Math.max(peak,Math.abs(l),Math.abs(r))}),vd=new DebugSession(v,opts);
vd.setRecording(true);for(let i=0;i<20;i++)assert.equal(vd.runFrame().completed,true);
const x=v.cpu.mem[0x20];v.buttonDown(1,buttons.BUTTON_RIGHT);v.buttonDown(1,buttons.BUTTON_A);
for(let i=0;i<10;i++)assert.equal(vd.runFrame().completed,true);
assert.ok(v.cpu.mem[0x20]>x);assert.ok(peak>.05);assert.ok(new Set(video).size>3);assert.ok(vd.events.values().some(e=>e.type==='APU write'&&e.address===0x4000));
assert.equal(renderPatterns(v.ppu,0).length,256*128);assert.ok(new Set(renderPatterns(v.ppu,0)).size>1);
assert.equal(renderNametable(v.ppu,0).length,256*240);assert.equal(sprites(v.ppu).length,64);assert.equal(sprites(v.ppu)[0].x,v.cpu.mem[0x20]);
vd.setEnabled(false);assert.equal(vd.runFrame().completed,true);assert.equal(vd.frameCount,31);
// A disabled debugger is transparent to the normal frame path.
const one=createCore(demo.rom()),two=createCore(demo.rom()),plain=new DebugSession(two,opts);
for(let i=0;i<15;i++){one.frame();plain.runFrame();}
assert.deepEqual(one.cpu.mem,two.cpu.mem);assert.equal(one.cpu.cycles,two.cpu.cycles);assert.equal(one.cpu.REG_PC,two.cpu.REG_PC);
// Switching from a paused mid-frame debugger to fast mode preserves the frame boundary.
const partial=createCore(rom),pd=new DebugSession(partial,opts);pd.setEnabled(true);pd.breakpoints.add(0xc008);assert.equal(pd.runFrame().breakpoint,0xc008);pd.setEnabled(false);assert.equal(pd.runFrame().completed,true);assert.equal(pd.frameCount,1);
console.log('PASS: pre-instruction breakpoint + resume/step · actual opcode/operands · bounded trace/coverage · RAM watches · UxROM bank attribution · PPU/OAM/APU · fast-play parity · read-only snapshots');
