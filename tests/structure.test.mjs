import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';import S from '../src/studio-core.js';import A from '../src/rom-analyzer.js';import Demo from '../src/structure-demo.js';
import {createCore} from '../src/nes-preview.mjs';import {makeStructure,decodeMap,decodeObjects,verifyWrites,findHypotheses,readCoverage} from '../src/structure-core.mjs';import {parseScript} from '../src/recovery-core.mjs';import {sha256} from '../src/runtime-analysis.mjs';
const C=makeStructure({S,A,Demo}),{p,bytes}=C.demo(),original=bytes.slice();
const {report:r,prg}=await C.capture({bytes});assert.equal(r.romSha256,await sha256(bytes));assert.deepEqual(bytes,original);
assert.equal(r.reads.length,177);assert.equal(r.uniqueReadBytes,177);assert.equal(r.writes.length,399);assert.equal(r.unknownOffsets,0);assert.equal(r.droppedReads+r.droppedWrites,0);
assert.deepEqual(r.tables.map(t=>[t.offset,t.entries.map(e=>e.targetOffset)]),[[0x1000,[0x1100,0x1200]],[0x1010,[0x1300,0x1400]]]);
assert.ok(r.reads.every(v=>prg[v.offset]===v.value&&v.pcOffset===v.pc-0xc000));assert.ok(r.reads.filter(v=>v.offset>=0x1100&&v.offset<0x113d).every(v=>v.mode==='izy'));
const n=createCore(bytes);for(let i=0;i<12;i++)n.frame();assert.deepEqual([...n.cpu.mem.slice(0x300,0x3c0)],Demo.map(1));assert.deepEqual([...n.cpu.mem.slice(0x400,0x409)],Demo.objects[1].flat());
const h=findHypotheses(prg,r,{w:16,h:12,dest:0x300});assert.equal(h.results.filter(a=>a.exact).length,4);assert.ok(h.results.slice(0,4).every(a=>a.matched===192));assert.deepEqual(h.results.filter(a=>a.exact&&a.format==='rle-cv0').map(a=>a.offset).sort(),[0x1100,0x1200]);
for(let i=0;i<2;i++){
 const d=decodeMap(prg,{offset:0x1100+i*256,w:16,h:12,format:'rle-cv0'});assert.deepEqual(d.tiles,Demo.map(i));assert.equal(d.consumed,Demo.rle(Demo.map(i)).length);assert.equal(readCoverage(r,d.offset,d.consumed),d.consumed);
 const v=verifyWrites(d,r.writes,0x300);assert.equal(v.exact,1);assert.equal(v.attempts,2);assert.equal(v.best.matched,192);assert.equal(verifyWrites(d,r.writes,0x301).exact,0);const wrong={...d,tiles:d.tiles.map((v,j)=>j===0?(v+1)%4:v)};assert.equal(verifyWrites(wrong,r.writes,0x300).exact,0);assert.equal(verifyWrites(wrong,r.writes,0x300).best.matched,191);
 const o=decodeObjects(prg,{offset:0x1300+i*256});assert.deepEqual(o.records.map(v=>v.raw),Demo.objects[i]);assert.equal(readCoverage(r,o.offset,o.consumed),o.consumed);assert.equal(verifyWrites({tiles:o.records.flatMap(x=>x.raw)},r.writes,0x400).exact,1);
 assert.match(C.header(d,o),/recovered_object_records/);assert.match(C.header(d,o),/recovered_map_w = 16/);
 const before=S.serialize(p);assert.throws(()=>C.importMap(p,d,{name:'x',mapping:'0=0',solidIds:[]}));assert.equal(S.serialize(p),before);
 const idx=C.importMap(p,d,{name:'Level '+i,mapping:'0=0,1=1,2=2,3=3',solidIds:[1]});assert.deepEqual(p.levels[idx].map,d.tiles);assert.deepEqual(p.levels[idx].col,d.tiles.map(x=>+(x===1)));assert.match(S.header(p,'levels'),new RegExp('level_'+idx+'_collision'));
}
assert.deepEqual(decodeMap(Uint8Array.of(7,2,1,1),{offset:0,w:3,h:1,format:'rle-vc'}).tiles,[7,7,1]);
assert.deepEqual(decodeMap(Uint8Array.of(4,5,6),{offset:0,w:3,h:1,format:'raw'}).tiles,[4,5,6]);
for(const a of [[0,1],[4,1],[3,1,8],[3]])assert.throws(()=>decodeMap(Uint8Array.from(a),{offset:0,w:3,h:1,format:'rle-cv0'}));
assert.throws(()=>decodeObjects(Uint8Array.of(1,2,3),{offset:0}));assert.throws(()=>decodeObjects(prg,{offset:0x1300,xIndex:0,yIndex:0}));
await assert.rejects(C.capture({bytes,segments:parseScript('181 NONE')}),/180/);await assert.rejects(C.capture({bytes,cancel:()=>true}),/отменена/);
// UxROM: two values read at the same CPU address but different mapped physical banks.
const u=new Uint8Array(16+3*16384+8192);u.set([78,69,83,26,3,1,0x20,0]);u.fill(0x11,16,16+16384);u.fill(0x33,16+16384,16+32768);u.fill(0xea,16+32768,16+49152);
u[16+8192]=0x12;u[16+24576]=0x34;const base=16+32768;u.set([0x78,0xad,0x00,0x80,0x8d,0x00,0x03,0xa9,1,0x8d,0x00,0x80,0xad,0x00,0x80,0x8d,0x01,0x03,0x4c,0x12,0xc0],base);u.set([0,0xc0,0,0xc0,0,0xc0],base+0x3ffa);
const bank=(await C.capture({bytes:u,segments:parseScript('2 NONE')})).report;
assert.deepEqual(bank.reads.map(v=>[v.address,v.offset,v.value]),[[0x8000,0,0x11],[0x8000,16384,0x33]]);assert.notEqual(bank.reads[0].context,bank.reads[1].context);
assert.deepEqual(bank.writes.map(v=>[v.address,v.value]),[[0x300,0x11],[0x301,0x33]]);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nes-structure-'));
try{
 const d=decodeMap(prg,{offset:0x1100,w:16,h:12,format:'rle-cv0'}),o=decodeObjects(prg,{offset:0x1300});
 fs.writeFileSync(path.join(dir,'Arduino.h'),'#pragma once\n#include <stdint.h>\n#define PROGMEM\n');
 fs.writeFileSync(path.join(dir,'recovered_structures.h'),C.header(d,o));
 fs.writeFileSync(path.join(dir,'test.cpp'),'#include "recovered_structures.h"\nstatic_assert(sizeof(recovered_map_ids)==192,"map");\nstatic_assert(sizeof(recovered_object_records)==6,"objects");\nint main(){return recovered_map_ids[0]==2 && recovered_object_records[0]==3 ? 0:1;}\n');
 const build=spawnSync('g++',['-std=c++11','-I',dir,path.join(dir,'test.cpp'),'-o',path.join(dir,'test')],{encoding:'utf8'});assert.equal(build.status,0,build.stderr);assert.equal(spawnSync(path.join(dir,'test')).status,0);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
console.log('Structure: 177 actual operand reads, 399 RAM writes, 2 pointer tables, 2 RLE maps at 192/192, object records, wrong-format/offset rejection, UxROM physical bank attribution, atomic import.');
