'use strict';
const assert=require('node:assert/strict'),A=require('../src/rom-analyzer.js'),M=require('../src/analysis-pro.js'),S=require('../src/studio-core.js');
const raw=m=>A.parseRom(M.synthetic(m));
const banks=(r,c)=>M.snapshot(r,c).windows.map(w=>w.bank);
assert.deepEqual(banks(raw(0),{}),[0,0]);
assert.deepEqual(banks(raw(1),{mode:0,bank:3}),[2,3]);
assert.deepEqual(banks(raw(1),{mode:2,bank:2}),[0,2]);
assert.deepEqual(banks(raw(1),{mode:3,bank:1}),[1,3]);
assert.deepEqual(banks(raw(2),{bank:2}),[2,3]);
assert.deepEqual(banks(raw(3),{}),[0,1]);
assert.deepEqual(banks(raw(4),{mode:0,r6:2,r7:3}),[2,3,6,7]);
assert.deepEqual(banks(raw(4),{mode:1,r6:2,r7:3}),[6,3,2,7]);
assert.deepEqual(banks(raw(7),{bank:3}),[3]);
assert.deepEqual(banks(raw(66),{bank:3}),[3]);
const u=raw(2),s=M.snapshot(u,{bank:2});assert.equal(A.offset(s,0x8000),32768);assert.equal(A.offset(s,0xbfff),49151);assert.equal(A.offset(s,0xc000),49152);assert.equal(A.peek(s,0x8001),2);assert.equal(A.offset(s,0x7fff),null);
assert.throws(()=>M.snapshot(u,{bank:4}));assert.throws(()=>M.snapshot(raw(4),{mode:3,r6:1,r7:2}));
assert.equal(M.describe({...raw(1),prgBytes:512*1024}).ok,false);assert.equal(M.describe({...raw(4),submapper:1}).ok,false);
for(const m of [0,1,2,3,4,7,66]){
 const r=raw(m),cfg=M.defaults(r),p=M.analyze(r,cfg),total=p.classification;
 assert.equal(Object.values(total).reduce((a,b)=>a+b,0),r.prgBytes,m);
 assert.equal(p.banks.reduce((n,b)=>n+b.size,0),r.prgBytes);
 assert.ok(p.converged);assert.ok(p.result.stats.decoded>0);
 assert.equal(p.result.snapshotOnly,m!==0);
 if(m===0){assert.match(A.generateCpp(p.result),/namespace nes_aot/);continue;}
 assert.throws(()=>A.generateCpp(p.result),/Banked snapshot/);
 assert.ok(p.candidates.some(x=>x.pc===0xe00e&&x.target===0xe030),m);
 assert.ok(p.refs.some(x=>x.address===0xe050&&x.value===0x42),m);
 assert.equal(total.data,1);
 assert.ok(p.calls.some(x=>x.pc===0xe000&&x.target===0xe020&&x.callerCandidates.includes(0xe000)));
 assert.ok(p.facts.some(x=>x.pc===0xe00e&&x.a===0x42&&x.zp['16']===0x30&&x.zp['17']===0xe0));
 const added=M.analyze(r,cfg,[0xe030]);const write=added.writes.find(x=>x.pc===0xe032);
 assert.equal(write.address,0x8000);assert.equal(write.value,1);assert.equal(write.barrier,m!==3);
 assert.equal(added.result.instructions.some(i=>i.addr===0xe035),m===3);
 if(m!==3)assert.ok(added.result.issues.some(x=>x.kind==='mapper-barrier'));
}
// Distinct bank configurations read distinct operands; never conflate CPU and physical offsets.
for(const bank of [0,1,2]){const a=M.analyze(u,{bank},[0x8000]);const i=a.result.instructions.find(i=>i.addr===0x8000);assert.equal(i.operand,bank);}
const b=M.synthetic(2),rb=A.parseRom(b),snap=M.snapshot(rb,M.defaults(rb));
// Two possible branches assign conflicting A; merging must discard A and not invent a mapper value.
const code=[0xd0,0x05,0xa9,0x01,0x4c,0x09,0xe1,0xa9,0x02,0x8d,0x00,0x80,0x60];
for(let i=0;i<code.length;i++)b[16+A.offset(snap,0xe100+i)]=code[i];
const merged=M.analyze(A.parseRom(b),{bank:0},[0xe100]);const w=merged.writes.find(x=>x.pc===0xe109);assert.equal(w.value,null);assert.ok(w.barrier);
// Optional project contexts preserve annotations across mapper snapshots without changing old JSON schema.
const pr=S.demo().p;pr.analysis={mapper:2,active:{bank:1},contexts:{'{"bank":0}':{entries:[0x8000],labels:{'8000':'first_bank'}},'{"bank":1}':{entries:[0x8000],labels:{'8000':'second_bank'}}}};
assert.deepEqual(S.load(S.serialize(pr)).p.analysis,pr.analysis);
pr.analysis.active.bank=-1;assert.throws(()=>S.validate(pr));
console.log('PASS: 7 mapper snapshots, mode and bank mapping, physical offsets, static constants, indirect candidates, mapper barriers, conflict merge, PRG classification, context persistence and safe AOT rejection');
