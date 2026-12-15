import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';
import S from '../src/studio-core.js';import A from '../src/rom-analyzer.js';import Demo from '../src/control-demo.js';import Structure from '../src/structure-demo.js';
import {makeFlow,slice} from '../src/data-flow.mjs';import {decodeAddress,findAddressUses,copyHeader} from '../src/control-flow.mjs';import {parseScript} from '../src/recovery-core.mjs';import {createCore} from '../src/nes-preview.mjs';import {sha256} from '../src/runtime-analysis.mjs';
const C=makeFlow({S,A,Demo}),{bytes}=C.demo(),original=bytes.slice();
const capture=(bytes,extra={})=>C.capture({bytes,segments:parseScript('1 NONE'),controlFlow:true,...extra});
const r=await capture(bytes),c=r.control;assert.equal(r.schema,'nes-vga-control-address-v1');assert.equal(r.romSha256,await sha256(bytes));assert.deepEqual(bytes,original);
assert.equal(c.addresses.length,36);assert.equal(c.unverifiedAddresses+c.droppedAddresses+c.droppedEdges+c.droppedLoops+c.droppedCopies+c.excludedInterrupts+r.loss,0);
assert.ok(r.nodes.every((n,i)=>n.id===i&&n.parents.every(x=>x<i)));
assert.deepEqual(c.copies.map(q=>[q.index,q.sourceOffset,q.destAddress,q.count,q.verifiedBytes]),[['Y',0x11fc,0x300,8,8],['X',0x1210,0x310,4,4]]);
assert.deepEqual(c.loops.map(q=>[q.taken,q.exits,q.minVisits,q.maxVisits,q.open]),[[7,1,8,8,0],[3,1,4,4,0]]);
const first=c.addresses.find(a=>a.kind==='read'&&a.mode==='izy'),src=c.addresses.filter(a=>a.kind==='read'&&a.mode==='izy');
assert.deepEqual(first.pointerReads.map(v=>[v.address,v.value]),[[0xff,0xfc],[0,0xd1]]);
assert.deepEqual(src.map(a=>a.address),Array.from({length:8},(_,i)=>0xd1fc+i));assert.ok(src.slice(0,4).every(a=>!a.pageCross));assert.ok(src.slice(4).every(a=>a.pageCross));
const roots=(id)=>slice(r,id).roots;
assert.deepEqual(roots(first.node).filter(n=>n.kind==='prg').map(n=>n.offset),[0x1000,0x1001]);assert.ok(roots(first.node).some(n=>n.kind==='address-byte'));
const w=r.writes.find(w=>w.address===0x300);assert.deepEqual(roots(w.node).filter(n=>n.kind==='prg').map(n=>n.offset),[0x11fc]); // pointer selection not a value edge
const q=findAddressUses(r,0x1000);assert.equal(q.addresses.length,9);assert.equal(q.branches.length,0);assert.equal(findAddressUses(r,0x11fc).addresses.length,0);
assert.deepEqual(c.addresses.find(a=>a.mode==='izx').pointerReads.map(v=>v.address),[0xff,0]);
const j=c.addresses.find(a=>a.mode==='ind');assert.deepEqual(j.pointerReads.map(v=>v.address),[0x2ff,0x200]);assert.equal(j.address,0xc043);assert.ok(c.edges.some(e=>e.pc===j.pc&&e.nextPC===j.address&&e.toOffset===j.address-0xc000));
assert.ok(c.edges.some(e=>e.op==='BNE'&&e.taken&&e.count===7&&e.toOffset===0x19));assert.equal(c.edges.filter(e=>e.toOffset===null).length,1); // last instruction has no following fetch
const emu=createCore(bytes);emu.frame();assert.deepEqual([...emu.cpu.mem.slice(0x300,0x308)],[0x11,0x23,0x45,0x67,0x89,0xab,0xcd,0xef]);assert.deepEqual([...emu.cpu.mem.slice(0x310,0x314)],[7,4,9,2]);assert.equal(emu.cpu.mem[0x321],0x77);
for(const a of c.addresses.filter(a=>a.kind==='read'&&a.dataOffset!=null))assert.equal(original[16+a.dataOffset],a.value);
const bad=bytes.slice();bad[16+0x18]=1; // LDY #1 instead of #0; exact proof must reject first loop
const noProof=await capture(bad);assert.equal(noProof.control.copies.length,1);assert.equal(noProof.control.copies[0].index,'X');assert.throws(()=>copyHeader(noProof,1));
const limited=await capture(bytes,{nodeLimit:48});assert.equal(limited.stopReason,'node-limit');assert.equal(limited.control.copies.length,0);assert.ok(limited.loss>0);
await assert.rejects(capture(bytes,{cancel:()=>true}),/отменена/);
assert.throws(()=>findAddressUses(r,0x4000));assert.throws(()=>copyHeader(r,-1));
// False effective-read/incorrect pointer positions must never produce address evidence.
const dummy={pc:0xc000,bytes:[0xb1,0xff],x:0,y:4,mnemonic:'LDA'},reads=[{address:0xff,value:0xfc},{address:0,value:0xd1},{address:0xd200,value:9}];
assert.equal(decodeAddress(dummy,A.OPCODES[0xb1],reads,[]).address,0xd200);
assert.equal(decodeAddress(dummy,A.OPCODES[0xb1],[...reads.slice(0,2),{address:0xd201,value:9}],[]),null);
assert.equal(decodeAddress(dummy,A.OPCODES[0xb1],[{address:0,value:0xfc},...reads.slice(1)],[]),null);
assert.equal(decodeAddress({...dummy,interrupt:'NMI'},A.OPCODES[0xb1],reads,[]),null);
// More actual addressing modes: zp,X wrap, zp,Y wrap, RMW dummy and final write.
const z=bytes.slice();z.set([0xa9,0x44,0x85,1,0xa2,2,0xb5,0xff,0xf6,0xff,0xa0,2,0xb6,0xff,0xb9,0xfe,0xd1,0x4c,0x11,0xc0],16);
const zr=await capture(z);assert.ok(zr.control.addresses.some(a=>a.mode==='zpx'&&a.address===1&&a.value===0x44));assert.ok(zr.control.addresses.some(a=>a.mode==='zpx'&&a.kind==='rmw'&&a.address===1&&a.value===0x45));assert.ok(zr.control.addresses.some(a=>a.mode==='zpy'&&a.address===1&&a.value===0x45));assert.ok(zr.control.addresses.some(a=>a.mode==='aby'&&a.address===0xd200&&a.pageCross));assert.equal(zr.control.unverifiedAddresses,0);
// Same CPU source and destination PC, different physical PRG banks on successive JMP.
const u=new Uint8Array(16+3*16384+8192);u.set([78,69,83,26,3,1,0x20,0]);u.fill(0x11,16,16+16384);u.fill(0x33,16+16384,16+32768);u.fill(0xea,16+32768,16+49152);u[16+8192]=0x12;u[16+24576]=0x34;
u.set([0xa9,1,0x4c,0x02,0xc0],16);u.set([0xa9,2,0x8d,0x00,0x03,0x4c,0x05,0x80],16+16384);u.set([0xa9,0,0x8d,0x00,0x80,0x4c,0x00,0x80],16+32768);u.set([0,0xc0,0,0xc0,0,0xc0],16+32768+0x3ffa);
const bank=await capture(u);assert.deepEqual(bank.control.edges.filter(e=>e.pc===0xc005&&e.nextPC===0x8000).map(e=>e.toOffset).sort((a,b)=>a-b),[0,16384]);
// RLE structure loader: observed source pointer propagates to effective address;
// repeat count leads to branch conditions but is not automatically added to tile-value provenance.
const str=await capture(Structure.rom());assert.ok(findAddressUses(str,0x1000).addresses.some(a=>a.address===0xd100));assert.ok(findAddressUses(str,0x1100).branches.length>0);assert.equal(str.control.copies.length,0);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nes-control-'));
try{
 for(const [i,candidate] of c.copies.entries()){
  fs.writeFileSync(path.join(dir,'recovered_copy.h'),copyHeader(r,i));const expected=[...emu.cpu.mem.slice(candidate.destAddress,candidate.destAddress+candidate.count)],data=[...bytes.slice(16+candidate.sourceOffset,16+candidate.sourceOffset+candidate.count)];
  fs.writeFileSync(path.join(dir,'test.cpp'),`#include "recovered_copy.h"\n#include <cassert>\nint main(){ const uint8_t source[]={${data}}; uint8_t dst[${candidate.count}]={}; const uint8_t expected[]={${expected}}; assert(!recovered_copy(source,sizeof(source)-1,dst,sizeof(dst))); assert(!recovered_copy(nullptr,sizeof(source),dst,sizeof(dst))); assert(!recovered_copy(source,sizeof(source),dst,sizeof(dst)-1)); assert(recovered_copy(source,sizeof(source),dst,sizeof(dst))); for(size_t i=0;i<sizeof(dst);i++)assert(dst[i]==expected[i]); }\n`);
  const build=spawnSync('g++',['-std=c++11','-I',dir,path.join(dir,'test.cpp'),'-o',path.join(dir,'test')],{encoding:'utf8'});assert.equal(build.status,0,build.stderr);assert.equal(spawnSync(path.join(dir,'test')).status,0);
 }
}finally{fs.rmSync(dir,{recursive:true,force:true});}
console.log('Control Flow: 36 addresses, 2 exact copy loops (8/8 + 4/4) C++11 parity, ZP/JMP/page-wrap, pointer vs value provenance, UxROM target banks, RLE branches, false-proof rejection and limits.');
