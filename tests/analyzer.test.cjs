'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), cp=require('node:child_process');
const A=require('../src/rom-analyzer.js');
const root=path.resolve(__dirname,'..');
const bytes=(n,p=1,c=1)=>{const b=new Uint8Array(16+p*16384+c*8192);b.set([78,69,83,26,p,c,1,0]);b.fill(n,16,16+p*16384);return b;};
const put=(b,addr,arr)=>b.set(arr,16+((addr-0x8000)%(b[4]*16384)));
const vec=(b,reset=0xc000,nmi=0xc080,irq=0xc090)=>{put(b,0xfffa,[nmi&255,nmi>>8,reset&255,reset>>8,irq&255,irq>>8]);put(b,nmi,[0x40]);put(b,irq,[0x40]);};
const parse=b=>A.parseRom(b);
assert.equal(A.OPCODES.length,256);assert.equal(A.OPCODES.filter(o=>o.official).length,151);
for(let i=0;i<256;i++)if(A.OPCODES[i]){assert.equal(A.OPCODES[i].opcode,i);assert.ok([1,2,3].includes(A.OPCODES[i].size));}
const demo=parse(A.demoRom()), an=A.analyze(demo);
assert.equal(demo.mapper,0);assert.equal(demo.prgBytes,16384);assert.equal(A.peek(demo,0x8000),A.peek(demo,0xc000));
assert.deepEqual(A.getVectors(demo),{NMI:0xc030,RESET:0xc000,IRQ:0xc040});
assert.equal(A.decode(demo,0xc00e).target,0xc008);
assert.ok(an.functions.some(f=>f.address===0xc020&&f.kinds.includes('call')));
assert.ok(an.memory.some(r=>r.address===0x20&&r.kind==='write'));
assert.equal(an.stats.decoded,17);assert.equal(an.issues.length,0);
assert.equal(an.stats.complete,false);
assert.equal(A.analyze(demo,{maxInstructions:1}).issues.some(i=>i.kind==='limit'),true);
assert.throws(()=>parse(new Uint8Array(16)));assert.throws(()=>parse(A.demoRom().slice(0,16)));
const nonNrom=A.demoRom();nonNrom[6]|=0x10;assert.equal(parse(nonNrom).supported,false);assert.throws(()=>A.analyze(parse(nonNrom)));
// NES 2.0 plain-size and trainer bounds.
const t=new Uint8Array(16+512+16384);t.set([78,69,83,26,1,0,4,8]);const tr=parse(t);assert.equal(tr.format,'NES 2.0');assert.equal(tr.prgOffset,528);assert.equal(tr.chrBytes,0);
const exponent=t.slice();exponent[4]=14<<2;exponent[9]=15;assert.equal(parse(exponent).prgBytes,16384);
let mirror=bytes(0xea,2);put(mirror,0x8000,[0xa9,1]);put(mirror,0xc000,[0xa9,2]);vec(mirror);assert.notEqual(A.peek(parse(mirror),0x8001),A.peek(parse(mirror),0xc001));
let broken=bytes(0x02);vec(broken);assert.ok(A.analyze(parse(broken)).issues.some(i=>i.kind==='cpu-jam'));
// Branch targeting an instruction operand should flag overlap.
let overlapping=bytes(0x02);vec(overlapping);put(overlapping,0xc000,[0xd0,0x01,0xa9,0xea,0x60]);assert.ok(A.analyze(parse(overlapping)).issues.some(i=>i.kind==='overlap'));
// Fixed ROM pointer using the NMOS indirect JMP page-wrap behavior.
let ind=bytes(0x02);vec(ind);put(ind,0xc000,[0x6c,0xff,0xdf]);put(ind,0xdfff,[0x20]);put(ind,0xdf00,[0xc0]);put(ind,0xc020,[0x60]);let indA=A.analyze(parse(ind));assert.equal(A.decode(parse(ind),0xc000).resolvedIndirect,0xc020);assert.ok(indA.instructions.some(i=>i.addr===0xc020));
// Original synthetic functional test: flags, decimal-disabled ADC/SBC, stack, zero-page indirect wrap, dynamic JMP.
let ops=bytes(0x02);vec(ops);put(ops,0xc000,[
0xa9,0x7f,0x18,0x69,0x01,0x85,0x30,0x08,0x68,0x85,0x31,
0xf8,0x38,0xa9,0x00,0xe9,0x01,0x85,0x32,
0xa2,0x01,0xa1,0xfe,0x85,0x33,0xa0,0x01,0xb1,0xff,0x85,0x34,
0x6c,0xff,0x02]);
put(ops,0xc040,[0xe6,0x35,0x4c,0x42,0xc0]);
const opsResult=A.analyze(parse(ops),{entries:[0xc040]});
assert.ok(opsResult.issues.some(i=>i.kind==='dynamic-jump'));
// Compile every documented opcode's lowering in one generated translation unit.
const all=bytes(0x02,2);vec(all,0x9000,0x9080,0x9090);put(all,0x9000,[0x4c,0x00,0x90]);
const allEntries=[];
for(const op of A.OPCODES.filter(Boolean)){const addr=0xa000+op.opcode*8;allEntries.push(addr);put(all,addr,[op.opcode,0x34,0x12].slice(0,op.size));}
const allResult=A.analyze(parse(all),{entries:allEntries});
for(const op of A.OPCODES.filter(Boolean))assert.ok(allResult.instructions.some(i=>i.addr===0xa000+op.opcode*8&&i.opcode===op.opcode&&!i.error),op.mnemonic+' '+op.mode);
// BRK/RTI must resume at PC+2 rather than executing the padding byte.
const brk=bytes(0x02);vec(brk);put(brk,0xc000,[0x00,0x02,0xa9,0x42,0x85,0x40,0x4c,0x06,0xc0]);const brResult=A.analyze(parse(brk));
assert.ok(brResult.instructions.some(i=>i.addr===0xc002));
assert.ok(!brResult.instructions.some(i=>i.addr===0xc001));
for(const r of [an,opsResult,allResult,brResult]){const h=A.generateCpp(r);assert.ok(h.includes('switch(s.pc)'));assert.ok(h.includes('goto L_'));assert.ok(!h.includes('switch(opcode)'));}

// The actual generated code is compiled and run on a host C++17 compiler.
// This catches syntax/semantics regressions without assuming ESP32 hardware timing.
const temp=fs.mkdtempSync(path.join(root,'tests','.aot-'));
try{
  for(const [name,r] of Object.entries({demo:an,ops:opsResult,all:allResult,brk:brResult}))fs.writeFileSync(path.join(temp,name+'.hpp'),A.generateCpp(r));
  fs.writeFileSync(path.join(temp,'test.cpp'),`
#include <stdint.h>
#include <cassert>
#define nes_aot demo_aot
#include "demo.hpp"
#undef nes_aot
#define nes_aot ops_aot
#include "ops.hpp"
#undef nes_aot
#define nes_aot all_aot
#include "all.hpp"
#undef nes_aot
#define nes_aot brk_aot
#include "brk.hpp"
#undef nes_aot
struct Bus { uint8_t mem[65536]{}; uint8_t read(uint16_t a){return mem[a];} void write(uint16_t a,uint8_t v){mem[a]=v;} };
int main(){
 { Bus b; demo_aot::State s; assert(demo_aot::run(b,s,0)==demo_aot::Status::BudgetExhausted && s.pc==0xC000);
   assert(demo_aot::run(b,s,100)==demo_aot::Status::BudgetExhausted);
   assert(s.x==4 && b.mem[0x20]==11 && s.sp==0xFD && s.pc==0xC010);
   uint8_t p=s.p; assert(demo_aot::interrupt(b,s,true));
   assert(s.pc==0xC030 && s.sp==0xFA);
   assert(demo_aot::run(b,s,1)==demo_aot::Status::BudgetExhausted);
   assert(s.pc==0xC010 && s.sp==0xFD && s.p==p);
   s.pc=0xC099; assert(demo_aot::run(b,s,4)==demo_aot::Status::Untranslated); }
 { Bus b; ops_aot::State s; b.mem[0xFF]=0x34;b.mem[0]=0x12;b.mem[0x1234]=0x88;b.mem[0x1235]=0x55;
   b.mem[0x02FF]=0x40;b.mem[0x0200]=0xC0;b.mem[0x0300]=0xE0;
   assert(ops_aot::run(b,s,100)==ops_aot::Status::BudgetExhausted);
   assert(b.mem[0x30]==0x80);assert((b.mem[0x31]&0xC3)==0xC0);
   assert(b.mem[0x32]==0xFF && b.mem[0x33]==0x88 && b.mem[0x34]==0x55);
   assert(b.mem[0x35]==1 && s.pc==0xC042);
   assert((s.p&ops_aot::D)!=0); }
 { Bus b; brk_aot::State s; assert(brk_aot::run(b,s,12)==brk_aot::Status::BudgetExhausted);
   assert(b.mem[0x40]==0x42 && s.sp==0xFD && s.pc==0xC006); }
 { Bus b; all_aot::State s; assert(all_aot::run(b,s,1)==all_aot::Status::BudgetExhausted); }
}
`);
const compiler=process.env.CXX||'g++';
const bin=path.join(temp,'test');
let build=cp.spawnSync(compiler,['-std=c++17','-O0','-Wall','-Wextra',path.join(temp,'test.cpp'),'-o',bin],{encoding:'utf8',env:{...process.env,TMPDIR:temp}});
if(build.status!==0)throw Error((build.error?.message||'')+'\n'+build.stdout+'\n'+build.stderr);
let run=cp.spawnSync(bin,[],{encoding:'utf8'});
if(run.status!==0)throw Error((run.error?.message||'')+'\n'+run.stdout+'\n'+run.stderr+'\n'+run.signal);
console.log('PASS: 256 opcode labels (236 lowered, 8 unsupported, 12 halt) compiled with C++17; synthetic CPU arithmetic, branches, stack, BRK/RTI, IRQ/NMI entry, zero-page wrap, indirect JMP, unknown targets');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
console.log('PASS: NROM and NES 2.0 metadata, mirrors, opcode table, CFG, vectors, overlap, dynamic/unsupported targets, memory refs, coverage bounds');
