import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {makePorting} from '../src/porting-core.mjs';
import S from '../src/studio-core.js';import E from '../src/platformer-core.js';import V from '../src/visual-rules.js';import P from '../src/porting-schema.js';import G from '../src/graphics-core.js';import Demo from '../src/preview-demo.js';import X from '../src/platformer-export.js';
const C=makePorting({S,E,V,P,G,Demo}),{p,bytes}=await C.demo(),original=bytes.slice(),saved=S.serialize(p);
assert.deepEqual(S.load(saved).p.porting,p.porting);
const {report:r,ppu,nesPixels,nativePixels}=await C.compare({project:p,bytes});
assert.equal(r.matched,280);assert.equal(r.checks,280);assert.equal(r.frames.length,70);
assert.equal(r.transitions.find(t=>t.mapping===2).frame,21);assert.equal(r.transitions.find(t=>t.mapping===2).to,10);
assert.equal(r.transitions.find(t=>t.mapping===3).to,1);assert.equal(nesPixels.length,256*240*4);assert.equal(nativePixels.length,320*240*4);assert.deepEqual(Array.from(nativePixels.slice(4,8)),[16,25,41,255]);
assert.deepEqual(bytes,original);assert.equal(S.serialize(p),saved);
assert.equal(C.draft(r,r.transitions.findIndex(t=>t.mapping===3),{level:0,event:'collect',subject:0}).value,1);
assert.throws(()=>C.draft(r,r.transitions.findIndex(t=>t.mapping===0),{level:0,event:'collect'}));
const spriteProject=S.load(saved).p;assert.equal(G.importSprite(spriteProject,ppu,G.sprite(ppu,0)),2);G.importMap(spriteProject,ppu,0,'Test');assert.equal(spriteProject.levels[1].col.filter(Boolean).length,0);
const wrong=S.load(saved).p;wrong.porting.mappings[0].offset++;const mismatch=(await C.compare({project:wrong,bytes})).report;assert.equal(mismatch.matched,210);assert.equal(mismatch.stats[0].firstMismatch,1);
const other=S.load(saved).p;other.porting.romSha256='0'.repeat(64);await assert.rejects(C.compare({project:other,bytes}),/SHA-256/);
await assert.rejects(C.compare({project:p,bytes,cancel:()=>true}),/отменено/);
const custom=S.load(saved).p;custom.platformer.code='// custom';await assert.rejects(C.compare({project:custom,bytes}),/C\+\+/);
const invalid=S.load(saved).p;invalid.porting.mappings[0].address=2047;invalid.porting.mappings[0].format='u16le';assert.throws(()=>S.validate(invalid));
const mem=new Uint8Array(2048);mem[0]=0xfe;mem[1]=0xff;assert.equal(P.read(mem,{address:0,format:'s16le'}),-2);assert.equal(P.read(mem,{address:0,format:'u16le'}),65534);
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'porting-'));
try{
 for(const [name,data] of Object.entries(X.files(p))){const out=path.join(temp,name);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,data);}
 const dir=path.join(temp,'PlatformGame');fs.writeFileSync(path.join(dir,'Arduino.h'),'#pragma once\n#include <stdint.h>\n#include <stddef.h>\n#define PROGMEM\n');
 fs.writeFileSync(path.join(dir,'test.cpp'),'#include "port_replay.h"\n#include <iostream>\nint main(){auto r=PortCheck::verify();std::cout<<r.checks<<","<<r.matched<<","<<r.firstMismatchFrame;}\n');
 for(const [check,expected] of [[r,'280,280,-1'],[mismatch,'280,210,1']]){
 fs.writeFileSync(path.join(dir,'port_replay.h'),C.replayHeader(check));
 execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+dir,path.join(dir,'game_engine.cpp'),path.join(dir,'test.cpp'),'-o',path.join(dir,'test')],{stdio:'pipe'});
 assert.equal(execFileSync(path.join(dir,'test'),{encoding:'utf8'}),expected);
 }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
console.log('Porting: 280/280 RAM checks, wrong offset 210/280, C++11 replay matches both; schema, cancellation, PPU imports OK.');
