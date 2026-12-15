import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';
import S from '../src/studio-core.js';import A from '../src/rom-analyzer.js';import Demo from '../src/structure-demo.js';import Copy from '../src/control-demo.js';import DF from '../src/data-flow-demo.js';
import {makeTranslator,makeIR,parseIR,parseInput,formatInput,runIR,compareIR,generateHeader,inputHeader} from '../src/native-translator.mjs';
import {makeStructure} from '../src/structure-core.mjs';import {parseScript} from '../src/recovery-core.mjs';import {createCore} from '../src/nes-preview.mjs';
const T=makeTranslator({S,A,Demo}),{p,bytes}=T.demo(),original=bytes.slice();
const capture=(bytes,opts={})=>T.capture({bytes,segments:parseScript('1 NONE'),...opts});
const r=await capture(bytes);assert.deepEqual(bytes,original);assert.equal(r.kernels.length,4);assert.equal(r.calls.length,2);assert.equal(r.droppedSteps+r.droppedAddresses+r.loss,0);
const maps=r.kernels.filter(k=>k.kind==='rle-cv0');assert.deepEqual(maps.map(k=>[k.kind,k.pc,k.sourceOffset,k.destAddress,k.encodedBytes,k.count]),[['rle-cv0',0xc0b7,0x1100,0x300,61,192],['rle-cv0',0xc0b7,0x1200,0x300,59,192]]);
for(const [i,k] of maps.entries()){
 assert.deepEqual(k.expected,Demo.map(i));assert.deepEqual(k.input,Demo.rle(Demo.map(i)));assert.equal(k.call.entryPC,0xc0a7);assert.equal(k.runs.reduce((n,x)=>n+x.count,0),192);
 assert.deepEqual(r.calls[i].ramInputs,[0x25]);assert.ok(r.calls[i].ramWrites.includes(0x300));assert.equal(r.calls[i].entry.sp,r.calls[i].exit.sp-2);
 const ir=makeIR(k,i);assert.deepEqual(parseIR(JSON.stringify(ir)),ir);assert.deepEqual(parseInput(formatInput(k.input)),k.input);
 assert.equal(compareIR(ir,k.input,k).verified,true);
 const changed=k.input.slice();changed[1]^=1;const diff=compareIR(ir,changed,k);assert.equal(diff.verified,false);assert.equal(diff.matched,192-changed[0]);
 const split=k.input.slice();const j=split.findIndex((v,i)=>i%2===0&&v>1);split.splice(j,2,1,split[j+1],split[j]-1,split[j+1]);assert.equal(compareIR(ir,split,k).matched,192);assert.equal(compareIR(ir,split,k).verified,false);
 for(const bad of [k.input.slice(0,-1),[...k.input,0],[255,1,0],[1], [0]])assert.throws(()=>runIR(ir,bad));
 assert.throws(()=>runIR({...ir,outputCount:0},k.input));assert.throws(()=>parseIR(JSON.stringify({...ir,name:'bad;'})));assert.throws(()=>parseIR(JSON.stringify({...ir,extra:1})));
}
const emu=createCore(bytes);emu.frame();assert.deepEqual([...emu.cpu.mem.slice(0x300,0x3c0)],maps[1].expected);
const cp=await capture(Copy.rom());assert.deepEqual(cp.kernels.map(k=>[k.kind,k.count]),[['copy',8],['copy',4]]);assert.deepEqual(cp.kernels[0].expected,[0x11,0x23,0x45,0x67,0x89,0xab,0xcd,0xef]);assert.equal((await capture(DF.rom())).kernels.length,0);
const alt=bytes.slice();assert.equal(alt[16+0xb3],0xa2);alt[16+0xb4]=1;assert.equal((await capture(alt)).kernels.filter(k=>k.kind==='rle-cv0').length,0);
const limited=await capture(bytes,{nodeLimit:500});assert.equal(limited.kernels.length,0);assert.equal(limited.stopReason,'node-limit');await assert.rejects(capture(bytes,{cancel:()=>true}),/отменена/);
const M=makeStructure({S,A,Demo}),tiles=runIR(makeIR(r.kernels[0]),r.kernels[0].input),idx=M.importMap(p,{w:16,h:12,tiles,ids:[...new Set(tiles)]},{name:'Native RLE',mapping:'0=0,1=1,2=2,3=3',solidIds:[1]});assert.deepEqual(p.levels[idx].map,Demo.map(0));assert.deepEqual(p.levels[idx].col,tiles.map(v=>+(v===1)));
const big={...makeIR(r.kernels[0]),outputCount:16384};assert.equal(runIR(big,Demo.rle(Array(16384).fill(45))).length,16384);assert.throws(()=>runIR({...big,outputCount:16385},[1,0,0]));assert.throws(()=>parseInput('00 xx'));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nes-native-'));
try{
 const kernels=[...maps,...cp.kernels];
 for(const [i,k] of kernels.entries()){
  const ir=makeIR(k,i),f=ir.name,n=k.count;fs.writeFileSync(path.join(dir,'native_kernel.h'),generateHeader(ir));fs.writeFileSync(path.join(dir,'native_input.h'),inputHeader(ir,k.input));
  fs.writeFileSync(path.join(dir,'test.cpp'),`#include "native_kernel.h"
#include "native_input.h"
#include <cassert>
int main(){
 uint8_t dst[${n}], bad[sizeof(${f}_input)+1]={};
 for(auto &v:dst)v=0xcd; for(size_t i=0;i<sizeof(${f}_input);++i)bad[i]=${f}_input[i];
 assert(!${f}(nullptr,sizeof(${f}_input),dst,sizeof(dst)));
 assert(!${f}(${f}_input,sizeof(${f}_input)-1,dst,sizeof(dst)));
 assert(!${f}(${f}_input,sizeof(${f}_input),dst,sizeof(dst)-1));
 assert(!${f}(bad,sizeof(bad),dst,sizeof(dst)));
 ${k.kind==='rle-cv0'?`bad[0]=255; assert(!${f}(bad,sizeof(${f}_input),dst,sizeof(dst)));`:''}
 for(auto v:dst)assert(v==0xcd);
 assert(${f}(${f}_input,sizeof(${f}_input),dst,sizeof(dst)));
 const uint8_t expected[]={${k.expected}};
 for(size_t i=0;i<sizeof(dst);++i)assert(dst[i]==expected[i]);
}`);
  const build=spawnSync('g++',['-std=c++11','-I',dir,path.join(dir,'test.cpp'),'-o',path.join(dir,'test')],{encoding:'utf8'});assert.equal(build.status,0,build.stderr);assert.equal(spawnSync(path.join(dir,'test')).status,0);
 }
}finally{fs.rmSync(dir,{recursive:true,force:true});}
console.log('Native translator: 384 RLE + 12 copy bytes in C++11, observed call inputs, edited IR, malformed streams, wrong idiom, incomplete capture and Indexed8 import.');
