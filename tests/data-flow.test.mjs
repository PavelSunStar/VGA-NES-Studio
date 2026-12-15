import assert from 'node:assert/strict';
import S from '../src/studio-core.js';import A from '../src/rom-analyzer.js';import Demo from '../src/data-flow-demo.js';import Structure from '../src/structure-demo.js';
import {makeFlow,slice,forward} from '../src/data-flow.mjs';import {parseScript} from '../src/recovery-core.mjs';import {sha256} from '../src/runtime-analysis.mjs';import {createCore} from '../src/nes-preview.mjs';
const C=makeFlow({S,A,Demo}),{p,bytes}=C.demo(),copy=bytes.slice(),r=await C.capture({bytes});
assert.equal(r.romSha256,await sha256(bytes));assert.deepEqual(bytes,copy);
assert.equal(r.recordedFrames,1);assert.equal(r.loss+r.unsupported+r.interrupted+r.droppedWrites+r.droppedBranches,0);
assert.equal(r.writes.length,19);assert.equal(r.branches.length,1);
assert.ok(r.nodes.every((n,i)=>n.id===i&&n.parents.every(x=>x<i)));
const write=(report,a)=>report.writes.filter(w=>w.address===a).at(-1);
const roots=(report,w)=>slice(report,w.node).roots;
const prg=(report,w)=>roots(report,w).filter(n=>n.kind==='prg').map(n=>n.offset).sort((a,b)=>a-b);
for(const [a,v] of [[0x300,50],[0x301,25],[0x302,25],[0x303,141],[0x2007,49],[0x4002,9],[0x20,26],[0x21,160],[0x22,1],[0x23,1]])assert.equal(write(r,a).value,v);
for(const a of [0x300,0x301,0x302,0x303,0x2007,0x4002,0x20])assert.deepEqual(prg(r,write(r,a)),[0x1000,0x1001]);
assert.deepEqual(prg(r,write(r,0x21)),[0x1002]);assert.deepEqual(prg(r,write(r,0x22)),[]); // no implicit control propagation
assert.ok(roots(r,write(r,0x303)).some(n=>n.kind==='constant'&&n.op==='SEC'));assert.ok(roots(r,write(r,0x23)).some(n=>n.kind==='input'&&n.address===0x4016));
assert.ok(slice(r,write(r,0x302).node).nodes.some(n=>n.kind==='write'&&n.address===0x1ff));
assert.ok(r.writes.some(w=>w.address===0x20&&w.phase==='rmw-dummy'&&w.value===25));
assert.deepEqual(prg(r,r.branches[0]),[0x1000,0x1001]);assert.equal(r.branches[0].taken,false);assert.equal(r.branches[0].flag,'Z');
assert.ok(forward(r,0x1000).writes.some(w=>w.address===0x2007));assert.equal(forward(r,0x1000).branches.length,1);assert.ok(!forward(r,0x1000).writes.some(w=>w.address===0x22));
assert.equal(slice(r,write(r,0x300).node,2).truncated,true);assert.throws(()=>forward(r,0x4000));
const emu=createCore(bytes);emu.buttonDown(1,0);emu.frame();
for(const w of r.writes.filter(w=>w.area==='RAM'&&w===write(r,w.address)))assert.equal(emu.cpu.mem[w.address],w.value);
C.nameRam(p,r,0x300,'tile_value');assert.equal(p.logic[r.romSha256].ram['0300'],'tile_value');const saved=S.serialize(p);
assert.throws(()=>C.nameRam(p,r,0x301,'bad name'));assert.throws(()=>C.nameRam(p,r,0x7ff,'not_observed'));assert.equal(S.serialize(p),saved);
await assert.rejects(C.capture({bytes,segments:parseScript('121 NONE')}),/120/);await assert.rejects(C.capture({bytes,cancel:()=>true}),/отменена/);
const limited=await C.capture({bytes,nodeLimit:12,segments:parseScript('10 NONE')});assert.equal(limited.nodes.length,12);assert.equal(limited.stopReason,'node-limit');assert.equal(limited.recordedFrames,1);assert.ok(limited.loss>0);
// Unsupported op conservatively removes unknown provenance even if register value didn't change.
const unknown=bytes.slice();unknown.set([0xa9,0x2a,0x1a,0x8d,0x00,0x03,0x4c,0x06,0xc0],16);
const q=await C.capture({bytes:unknown});assert.equal(q.unsupported,1);assert.equal(write(q,0x300).value,42);assert.deepEqual(roots(q,write(q,0x300)).map(n=>n.kind),['unknown']);
// Two physical banks at one CPU address, distinguish their roots.
const u=new Uint8Array(16+3*16384+8192);u.set([78,69,83,26,3,1,0x20,0]);u.fill(0x11,16,16+16384);u.fill(0x33,16+16384,16+32768);u.fill(0xea,16+32768,16+49152);u[16+8192]=0x12;u[16+24576]=0x34;
const base=16+32768;u.set([0x78,0xad,0x00,0x80,0x8d,0x00,0x03,0xa9,1,0x8d,0x00,0x80,0xad,0x00,0x80,0x8d,0x01,0x03,0x4c,0x12,0xc0],base);u.set([0,0xc0,0,0xc0,0,0xc0],base+0x3ffa);
const bank=await C.capture({bytes:u});assert.deepEqual(prg(bank,write(bank,0x300)),[0]);assert.deepEqual(prg(bank,write(bank,0x301)),[16384]);assert.equal(write(bank,0x301).value,0x33);
// Prior Structure Lab: RLE value provenance, not repeat-count/address dependence.
const structure=await C.capture({bytes:Structure.rom(),segments:parseScript('1 NONE')});
const first=structure.writes.find(w=>w.address===0x300);assert.equal(first.value,Structure.map(0)[0]);assert.deepEqual(prg(structure,first),[0x1101]);assert.ok(forward(structure,0x1100).branches.length>0);assert.ok(!forward(structure,0x1100).writes.some(w=>w.address===0x300&&w.frame===first.frame));
console.log('Data Flow: 19 writes, PRG→RAM→PPU/APU, transfer/stack/RMW/mirror/carry, input, branch condition, unknown op, UxROM, RLE source, limits, RAM names.');
