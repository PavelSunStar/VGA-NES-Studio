import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {makeFSM} from '../src/fsm-core.mjs';
import S from '../src/studio-core.js';import A from '../src/rom-analyzer.js';import F from '../src/fsm-schema.js';import Demo from '../src/fsm-demo.js';import E from '../src/platformer-core.js';import X from '../src/platformer-export.js';
const C=makeFSM({S,A,F,Demo}),{p,bytes}=await C.demo(),saved=S.serialize(p),original=bytes.slice(),e=await C.capture({project:p,bytes}),a=C.analyze(e),m=C.propose(e,a),r=C.replay(e,m);
assert.equal(a.states.length,4);assert.equal(a.samples,121);assert.equal(a.transitions,20);assert.equal(a.candidates.length,12);assert.equal(a.ambiguities.length,0);assert.equal(r.checks,160);assert.equal(r.matched,160);assert.equal(r.runs.at(-1).verify,true);assert.equal(r.runs.at(-1).matched,35);
assert.deepEqual(bytes,original);assert.equal(S.serialize(p),saved);assert.deepEqual(S.load(saved).p.stateMachine,p.stateMachine);
for(const edge of a.edges)for(const w of edge.writers){assert.equal(bytes[16+w.prg],w.opcode);assert.equal(w.mnemonic,'STA');}
assert.equal(m.rules.find(t=>t.from===2&&t.to===0).minAge,5);assert.equal(m.rules.find(t=>t.from===3&&t.to===0).minAge,3);
assert.equal(F.read(Uint8Array.of(0x2c,0x01),{address:0,width:2,mask:0x1f0,shift:4}),18);
assert.deepEqual(C.parseScenarios(C.formatScenarios(p.stateMachine.scenarios)),p.stateMachine.scenarios);
const wrong=structuredClone(m);wrong.rules.find(t=>t.from===0&&t.inputValue===2).minAge=1;const bad=C.replay(e,wrong);assert.ok(bad.mismatched>0);assert.deepEqual(bad.firstMismatch,{run:'movement',frame:1,expected:1,actual:0});
const novel={...p.stateMachine,scenarios:[...p.stateMachine.scenarios.slice(0,3),{name:'novel',verify:true,segments:[{frames:1,mask:8},{frames:8,mask:2}]}]};const en=await C.capture({project:p,bytes,config:novel}),an=C.analyze(en);assert.deepEqual(C.propose(en,an),m);const hn=C.replay(en,m);assert.ok(hn.runs.at(-1).matched<9);assert.equal(hn.firstMismatch.run,'novel');assert.equal(hn.firstMismatch.frame,2);
const ambiguous={runs:[{name:'a',verify:false,initial:0,frames:[{frame:1,mask:2,from:0,to:1,age:0,writes:[]}]},{name:'b',verify:false,initial:0,frames:[{frame:1,mask:2,from:0,to:0,age:0,writes:[]}]}]};
const aa=C.analyze(ambiguous);assert.equal(aa.ambiguities.length,1);assert.equal(aa.candidates.length,0);assert.equal(C.replay(ambiguous,C.propose(ambiguous,aa)).matched,3);
const clash=structuredClone(m);clash.rules.unshift({from:0,to:2,inputMask:0,inputValue:0,minAge:0,maxAge:65535});assert.ok(F.conflicts(clash).some(x=>x.kind==='priority'));
const invalid={...p.stateMachine,mask:256};assert.throws(()=>F.validate(invalid));assert.throws(()=>F.validate({...p.stateMachine,scenarios:[{...p.stateMachine.scenarios[0],verify:true}]}));
await assert.rejects(C.capture({project:p,bytes,config:{...p.stateMachine,romSha256:'0'.repeat(64)}}),/SHA-256/);await assert.rejects(C.capture({project:p,bytes,cancel:()=>true}),/отменён/);
const stored=S.load(saved).p;stored.stateMachine.machine=m;assert.deepEqual(S.load(S.serialize(stored)).p.stateMachine.machine,m);
const game=E.demo().p;game.stateMachine=stored.stateMachine;assert.equal(X.files(game)['PlatformGame/state_machine.h'],F.header(m));
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'fsm-'));
try{
 fs.writeFileSync(path.join(temp,'test.cpp'),'#include "fsm_replay.h"\n#include <iostream>\nint main(){auto r=FSMCheck::verify();std::cout<<r.checks<<","<<r.matched<<","<<r.firstRun<<","<<r.firstFrame;}');
 for(const [evidence,machine,js] of [[e,m,r],[e,wrong,bad],[en,m,hn]]){
  fs.writeFileSync(path.join(temp,'state_machine.h'),F.header(machine));fs.writeFileSync(path.join(temp,'fsm_replay.h'),C.replayHeader(evidence,machine));
  execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+temp,path.join(temp,'test.cpp'),'-o',path.join(temp,'test')]);
  const i=js.firstMismatch?evidence.runs.findIndex(x=>x.name===js.firstMismatch.run):-1,frame=js.firstMismatch?.frame??-1;
  assert.equal(execFileSync(path.join(temp,'test'),{encoding:'utf8'}),[js.checks,js.matched,i,frame].join(','));
 }
}finally{fs.rmSync(temp,{recursive:true,force:true});}
console.log('FSM: 4 states, 20 observed transitions, 12 proposed rules, 160/160 incl. hold-out, unseen input mismatch, ambiguity detection, ZIP header and 3 compiled C++11 replays.');
