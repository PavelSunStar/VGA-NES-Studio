import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {makeBehavior} from '../src/behavior-core.mjs';
import S from '../src/studio-core.js';import E from '../src/platformer-core.js';import V from '../src/visual-rules.js';import A from '../src/rom-analyzer.js';import B from '../src/behavior-schema.js';import Demo from '../src/behavior-demo.js';import X from '../src/platformer-export.js';import R from '../src/runtime-loader.js';
const C=makeBehavior({S,E,V,B,A,Demo,R}),{p,bytes}=await C.demo(),saved=S.serialize(p),original=bytes.slice();
const {report:r,nesPixels,nativePixels}=await C.compare({project:p,bytes});
assert.equal(r.matched,1800);assert.equal(r.checks,1800);assert.equal(r.mismatched,0);assert.equal(r.frames.length,100);assert.equal(r.unavailable,0);assert.equal(r.stats.length,18);
assert.equal(r.frames[0].samples[7].actual,-7);assert.equal(r.frames[84].samples[8].actual,1);assert.equal(r.stats[2].changes,1);
assert.equal(r.stats[0].writes,170);assert.equal(r.stats[0].changedWrites,85);
assert.equal(r.stats[9].writes,200);assert.equal(r.stats[9].changedWrites,100);
for(const a of r.stats)for(const w of a.writers){assert.equal(bytes[16+w.prg],w.opcode);assert.equal(w.pc&0x3fff,w.prg);assert.ok(w.routinePC!==null);}
assert.ok(r.frames[0].writes.some(w=>w.address===Demo.RAM.age&&w.count===2&&w.changed===1));
assert.equal(r.stats[15].writes,0);assert.equal(nesPixels.length,256*240*4);assert.equal(nativePixels.length,320*240*4);
assert.equal(S.serialize(p),saved);assert.deepEqual(bytes,original);assert.deepEqual(S.load(saved).p.behaviorCompare,p.behaviorCompare);
assert.equal(C.csv(r).split('\n').length,1801);assert.equal(C.parseScript('4 right+b')[0].mask,10);assert.throws(()=>C.parseScript('1 NONE+A'));
const wrong=S.load(saved).p;wrong.behaviorCompare.mappings[0].offset++;const bad=(await C.compare({project:wrong,bytes})).report;assert.equal(bad.matched,1700);assert.equal(bad.mismatched,100);assert.equal(bad.stats[0].firstMismatch,1);
const stale=S.load(saved).p;stale.behaviorCompare.romSha256='0'.repeat(64);await assert.rejects(C.compare({project:stale,bytes}),/SHA-256/);
await assert.rejects(C.compare({project:p,bytes,cancel:()=>true}),/отменено/);
const invalid=S.load(saved).p;delete invalid.platformer.levels[0].objects[0].behavior;await assert.rejects(C.compare({project:invalid,bytes}),/профиль/);
const corrupt=S.load(saved).p;corrupt.behaviorCompare.mappings[0].address=2047;corrupt.behaviorCompare.mappings[0].format='s16le';assert.throws(()=>S.validate(corrupt));
const m=B.mapping('one');assert.equal(B.read(Uint8Array.of(0xfe,255),{...m,address:0,format:'s16le'}),-2);
const later=S.load(saved).p;later.levels.push(structuredClone(later.levels[0]));later.platformer.levels[1]=structuredClone(later.platformer.levels[0]);later.behaviorCompare.mappings[4].level=1;later.behaviorCompare.segments=[{frames:5,mask:2}];const unavailable=(await C.compare({project:later,bytes})).report;assert.equal(unavailable.unavailable,5);assert.equal(unavailable.matched,85);assert.equal(unavailable.stats[4].firstUnavailable,1);
const without=B.deleteObject(p.behaviorCompare,0,0);assert.equal(without.mappings.length,5);assert.equal(without.mappings.at(-1).object,0);
const compressed=S.load(saved).p;R.setEnabled(compressed,true);const rc=(await C.compare({project:compressed,bytes})).report;assert.equal(rc.matched,1800);
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'behavior-'));
try{
 const dir=path.join(temp,'PlatformGame');fs.mkdirSync(dir,{recursive:true});
 for(const [project,report,expected] of [[p,r,'1800,1800,0,0,-1'],[wrong,bad,'1800,1700,100,0,1'],[later,unavailable,'85,85,0,5,-1'],[compressed,rc,'1800,1800,0,0,-1']]){
  for(const [name,data] of Object.entries(X.files(project))){const out=path.join(temp,name);fs.writeFileSync(out,data);}
  fs.writeFileSync(path.join(dir,'Arduino.h'),'#pragma once\n#include <stdint.h>\n#include <stddef.h>\n#define PROGMEM\n');
  fs.writeFileSync(path.join(dir,'behavior_replay.h'),C.replayHeader(report));fs.writeFileSync(path.join(dir,'test.cpp'),'#include "behavior_replay.h"\n#include <iostream>\nint main(){auto r=BehaviorCheck::verify();std::cout<<r.checks<<","<<r.matched<<","<<r.mismatched<<","<<r.unavailable<<","<<r.firstMismatchFrame;}\n');
  execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+dir,path.join(dir,'game_engine.cpp'),...(report.runtime?[path.join(dir,'runtime_levels.cpp')]:[]),path.join(dir,'test.cpp'),'-o',path.join(dir,'test')],{stdio:'pipe'});
  assert.equal(execFileSync(path.join(dir,'test'),{encoding:'utf8'}),expected);
 }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
console.log('Behavior: 1800/1800, mismatch 1700/1800, unavailable scene, CPU writes + physical opcode/JSR evidence, raw/RLE C++11 replay parity.');
