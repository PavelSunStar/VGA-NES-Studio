import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import S from '../src/studio-core.js';import A from '../src/rom-analyzer.js';import E from '../src/platformer-core.js';import X from '../src/platformer-export.js';import D from '../src/structure-demo.js';import K from '../src/native-kernels.js';
import R from '../src/runtime-loader.js';
import {makePipeline,uniqueName} from '../src/native-pipeline.mjs';import {makeTranslator} from '../src/native-translator.mjs';import {parseScript} from '../src/recovery-core.mjs';import {createCore} from '../src/nes-preview.mjs';
const P=makePipeline({S,E,Demo:D}),T=makeTranslator({S,A,Demo:D}),{p,bytes}=P.demo(),capture=(bytes,extra={})=>T.capture({bytes,segments:parseScript('1 NONE'),...extra});
const r=await capture(bytes);assert.equal(r.kernels.length,4);const recs=r.kernels.filter(k=>k.kind==='records-ff3');
assert.deepEqual(recs.map(k=>[k.pc,k.sourceOffset,k.destAddress,k.count,k.encodedBytes]),[[0xc0dc,0x1300,0x400,6,7],[0xc0dc,0x1400,0x400,9,10]]);
for(const [i,k] of recs.entries()){assert.deepEqual(k.expected,D.objects[i].flat());assert.deepEqual(k.input,[...k.expected,255]);assert.equal(k.records.length,D.objects[i].length);assert.equal(k.call.entryPC,0xc0a7);assert.equal(K.compareIR(K.makeIR(k,i),k.input,k).verified,true);}
const cpu=createCore(bytes);cpu.frame();assert.deepEqual([...cpu.cpu.mem.slice(0x400,0x409)],recs[1].expected);
const changed=bytes.slice();changed[16+0xdb]=1;assert.equal((await capture(changed)).kernels.filter(k=>k.kind==='records-ff3').length,0);
const early=bytes.slice();early[16+0x1300]=255;assert.equal((await capture(early)).kernels.filter(k=>k.kind==='records-ff3').length,1);
const short=await capture(bytes,{nodeLimit:500});assert.equal(short.kernels.length,0);
for(const [i,k] of r.kernels.entries()){const e=K.fromCapture(K.makeIR(k,i),k.input,k,r);assert.ok(e.origin);assert.equal(K.saveEntry(p,e),i);}
const original=JSON.stringify(p.nativeKernels);assert.throws(()=>K.saveEntry(p,p.nativeKernels[0]));assert.equal(JSON.stringify(p.nativeKernels),original);
const forged=K.importEntry(JSON.stringify({schema:'nes-vga-native-edit-v1',...p.nativeKernels[0],verified:true}));assert.equal(forged.origin,null);
assert.throws(()=>K.validateEntry({...p.nativeKernels[0],origin:{romSha256:'bad',pcOffset:0,sourceOffset:0,destAddress:0}}));assert.throws(()=>K.validateLibrary(Array(33).fill(p.nativeKernels[0])));assert.throws(()=>K.validateIR({...p.nativeKernels[0].ir,name:'nes_bad__name'}));
const m=K.validateEntry(p.nativeKernels[1]),recordIR=m.ir;
for(const bad of [[255,0,0,0,1,2,255],m.input.slice(0,-1),[...m.input,255],[0,1,2,3,4,5,0]])assert.throws(()=>K.runIR(recordIR,bad));
assert.throws(()=>K.runIR({...recordIR,outputCount:5},m.input));assert.deepEqual(K.runIR({...recordIR,outputCount:3},[1,255,255,255]),[1,255,255]);
const cases=[[0,1],[2,3]];
for(const [n,[mapIndex,recIndex]] of cases.entries()){
 const rows=P.records(p,recIndex);assert.ok(rows.every(o=>o.type==='ignore'));for(const o of rows){o.type=o.sourceId===1?'coin':o.sourceId===2?'enemy':'trigger';o.sprite=o.sourceId;o.required=o.type!=='enemy';}
 const base={mapIndex,w:16,h:12,mapping:'0=0,1=1,2=2,3=3',solidIds:[1],name:'Recovered '+(n+1),points:{sx:1,sy:9,gx:14,gy:9},rows};
 const before=S.serialize(p);assert.throws(()=>P.append(p,{...base,w:15}));assert.throws(()=>P.append(p,{...base,rows:[{...rows[0],x:16}]}));assert.throws(()=>P.append(p,{...base,points:{sx:1,sy:10,gx:14,gy:9}}));assert.equal(S.serialize(p),before);
 const result=P.append(p,base);assert.equal(result.index,n+1);assert.deepEqual(p.levels[result.index].map,D.map(n));assert.deepEqual(E.level(p,result.index).objects.map(o=>[o.x,o.y,o.type]),rows.map(o=>[o.x,o.y,o.type]));
}
assert.equal(E.diagnose(p).ok,true);assert.equal(E.diagnose(p).objects,5);
const allFormats=['rle-cv0','rle-cv','rle-vc','copy'];for(const kind of allFormats){const e=P.encodeLevel(p,1,kind,uniqueName(p.nativeKernels));assert.deepEqual(K.runIR(e.ir,e.input),D.map(0));assert.equal(e.origin,null);K.saveEntry(p,e);}
const long=Array(700).fill(5);for(const kind of allFormats){const input=K.encodeMap(long,kind);const ir={schema:'nes-vga-native-kernel-v1',kind,name:'nes_long',outputCount:long.length};assert.deepEqual(K.runIR(ir,input),long);}
for(const kind of ['rle-cv','rle-vc']){const ir={schema:'nes-vga-native-kernel-v1',kind,name:'nes_bad',outputCount:2};assert.throws(()=>K.runIR(ir,kind==='rle-cv'?[0,1]:[1,0]));assert.throws(()=>K.runIR(ir,[1]));}
const saved=S.load(S.serialize(p));assert.deepEqual(saved.p.nativeKernels,p.nativeKernels);assert.equal(saved.bytes,null);const files=X.files(saved.p),zip=X.zip(saved.p);
assert.equal(Object.keys(files).length,13);assert.equal(JSON.parse(files['PlatformGame/project.nesvga.json']).romBase64,null);assert.ok(files['PlatformGame/PlatformGame.ino'].includes('native_kernels.h'));assert.match(files['PlatformGame/game_config.h'],/\{Coin, 3, 9, 1, 1, true, 1, 1, -1\}/);
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'native-pipeline-'));
try{
 const dir=path.join(temp,'PlatformGame');fs.mkdirSync(dir);for(const [f,data] of Object.entries(files))fs.writeFileSync(path.join(temp,f),data);
 fs.writeFileSync(path.join(temp,'Arduino.h'),'#pragma once\n#include <stdint.h>\n#include <stddef.h>\n#define PROGMEM\n');
 const test=path.join(temp,'test.cpp');let kernels='';
 for(const [i,e] of p.nativeKernels.entries()){
  const f='NESVGA::kernel_'+i+'::'+e.ir.name,expected=K.runIR(e.ir,e.input),n=expected.length;
  kernels+=`{uint8_t dst[${n}];for(auto &v:dst)v=0xcd;assert(!${f}(${f}_input,sizeof(${f}_input)-1,dst,sizeof(dst)));for(auto v:dst)assert(v==0xcd);assert(${f}(${f}_input,sizeof(${f}_input),dst,sizeof(dst)));const uint8_t expected[]={${expected}};for(size_t i=0;i<sizeof(dst);i++)assert(dst[i]==expected[i]);}\n`;
 }
 // Real games start in training room then enter recovered scene; drive both standard engines.
 const state=E.start(p),cmds=[],states=[];for(let i=0;i<120;i++){
  const input={right:true,jump:i===65||i===85};cmds.push(input.jump?6:2);const event=E.step(p,state,input);states.push([state.level,state.x,state.y,state.vy,state.lives,state.score,state.remaining,state.tick,event.flags,...state.objects.flatMap(o=>[o.x,o.y,+o.alive,o.dir])].join(','));
 }
 assert.ok(states.some(s=>s.startsWith('1,')));
 fs.writeFileSync(test,`#include "native_kernels.h"
#include "game_engine.h"
#include "game_config.h"
#include <cassert>
#include <iostream>
int main(){${kernels}
using namespace Relay;State s;reset(s);const int cmds[]={${cmds}};
for(int cmd:cmds){auto e=step(s,{bool(cmd&1),bool(cmd&2),bool(cmd&4)});std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.lives)<<','<<s.score<<','<<int(s.remaining)<<','<<s.tick<<','<<int(e.flags);for(int i=0;i<scenes[s.level].count;i++){const auto& o=s.objects[i];std::cout<<','<<o.x<<','<<o.y<<','<<o.alive<<','<<int(o.dir);}std::cout<<'\\n';}}
`);
 const exe=path.join(temp,'test');execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+temp,'-I'+dir,path.join(dir,'game_engine.cpp'),test,'-o',exe],{stdio:'pipe'});assert.deepEqual(execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 // Re-export the same scenes with actual recovered RLE functions bound to both imported maps.
 R.setEnabled(p,true);
 for(const [level,index] of [[1,0],[2,2]])R.setChoice(p,level,{map:'library',collision:'auto',kernel:p.nativeKernels[index].ir.name});
 const runtime=R.plan(p,S,E);assert.ok(runtime.ok,runtime.issues.join('; '));assert.equal(runtime.rows[1].map.kernel.index,0);assert.equal(runtime.rows[2].map.kernel.index,2);
 const rf=X.files(p);assert.equal(Object.keys(rf).length,15);for(const [f,data] of Object.entries(rf))fs.writeFileSync(path.join(temp,f),data);
 const checkMaps=p.levels.map((l,i)=>`{assert(loadRuntimeLevel(${i}));const uint8_t expected[]={${l.map}},c[]={${l.col}};for(size_t j=0;j<sizeof expected;j++){assert(runtimeLevel().map[j]==expected[j]);assert(runtimeLevel().collision[j]==c[j]);}assert(runtimeScene().count==${E.level(p,i).objects.length});}`).join('');
 fs.writeFileSync(test,fs.readFileSync(test,'utf8').replace('#include "native_kernels.h"','#include "native_kernels.h"\n#include "levels.h"').replace('using namespace Relay;State s;','using namespace Relay;'+checkMaps+'State s;').replace('scenes[s.level].count','runtimeScene().count'));
 execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+temp,'-I'+dir,path.join(dir,'game_engine.cpp'),path.join(dir,'runtime_levels.cpp'),test,'-o',exe],{stdio:'pipe'});
 assert.deepEqual(execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 console.log('Runtime Loader: two genuinely recovered RLE map kernels, exact map/collision bytes and 120 JS/C++ state comparisons.');
 const z=path.join(temp,'game.zip');fs.writeFileSync(z,zip);execFileSync('python',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert len(z.namelist())==13; assert not any(n.endswith(".nes") for n in z.namelist())',z]);
}finally{fs.rmSync(temp,{recursive:true,force:true});}
console.log('Pipeline: 384 map + 15 record bytes, 4 author codecs, 8 saved/compiled kernels, 3 native levels, 5 objects, 120 JS/C++ states, atomic validation, ZIP and JSON persistence.');
