import assert from 'node:assert/strict';
import fs from 'node:fs';
import cp from 'node:child_process';
import path from 'node:path';
import A from '../src/rom-analyzer.js';
import M from '../src/analysis-pro.js';
import {createCore} from '../src/nes-preview.mjs';
import {DebugSession} from '../src/nes-debugger.mjs?v=0.7.1';
const groups=Object.groupBy?Object.groupBy(A.OPCODES,o=>o.category):A.OPCODES.reduce((g,o)=>((g[o.category]??=[]).push(o),g),{});
assert.deepEqual(Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.length])),{official:151,jam:12,undocumented:85,unstable:8});
const demo=A.parseRom(A.opcodeDemo()),res=A.analyze(demo);
assert.equal(A.decode(demo,0xc001).asm,'NOP');assert.equal(A.decode(demo,0xc001).cycles,2);
assert.deepEqual(A.decode(demo,0xc002).bytes,[0x80,0x55]);
assert.ok(res.instructions.some(i=>i.addr===0xc011&&i.mnemonic==='JMP'));
assert.ok(res.issues.some(i=>i.kind==='cpu-jam'));assert.ok(!res.edges.some(e=>e.from===0xc040));
const core=createCore(A.opcodeDemo()),debug=new DebugSession(core,{opcodes:A.OPCODES});
debug.setRecording(true);debug.runFrame();
assert.deepEqual(debug.coverage.get([...debug.coverage.keys()].find(k=>k.startsWith('49154:')))?.bytes,[0x80,0x55]);
assert.ok([...debug.coverage.values()].some(x=>x.opcode===0x1a&&x.mnemonic==='NOP'));
// Every stable undocumented encoding, across three register/memory patterns,
// compared to the actual independent vendored emulator at instruction granularity.
const rom=new Uint8Array(16+32768+8192);rom.set([78,69,83,26,2,1,0,0]);rom.fill(2,16,16+32768);
const addr=op=>0x9000+op*8;
for(const o of A.OPCODES)rom.set([o.opcode,0x40,0].slice(0,o.size),16+addr(o.opcode)-0x8000);
rom.set([0,0x80,0,0x80,0,0x80],16+32768-6);
const parsed=A.parseRom(rom),all=A.analyze(parsed,{entries:A.OPCODES.map(o=>addr(o.opcode))});
const init=[
 {a:0xa5,x:3,y:5,p:0x24,sp:0xfd,q:0x81},
 {a:0x7f,x:1,y:2,p:0xe5,sp:0x90,q:0x7f},
 {a:0,x:0,y:0,p:0x2d,sp:0x55,q:0xff}
];
const cases=[];
for(const op of groups.undocumented)for(const st of init){
 const nes=createCore(rom);nes.cpu.emulate(false);const c=nes.cpu;
 c.REG_PC=addr(op.opcode);c.REG_ACC=st.a;c.REG_X=st.x;c.REG_Y=st.y;c.REG_SP=st.sp;c.setStatus(st.p);
 for(let i=0;i<256;i++)c.mem[i]=st.q;
 // Indirect operands point to internal RAM; all other addressing modes remain in RAM.
 if(op.mode==='izx'){c.mem[0x40+st.x]=0x80;c.mem[0x41+st.x]=0;}
 if(op.mode==='izy'){c.mem[0x40]=0x80;c.mem[0x41]=0;}
 const before=Array.from(c.mem.slice(0,256));
 c.emulate(false);
 assert.equal(c.REG_PC,addr(op.opcode)+op.size);
 const after=Array.from(c.mem.slice(0,256));
 const changes=after.map((v,i)=>v!==before[i]?[i,v]:null).filter(Boolean);
 const seed=before.map((v,i)=>v!==st.q?[i,v]:null).filter(Boolean);
 cases.push(`{ Bus b; for(int i=0;i<256;i++)b.mem[i]=${st.q}; ${seed.map(([i,v])=>`b.mem[${i}]=${v};`).join(' ')}
 State s; s.pc=${addr(op.opcode)}; s.a=${st.a}; s.x=${st.x}; s.y=${st.y}; s.sp=${st.sp}; s.p=${st.p};
 assert(run(b,s,1)==Status::BudgetExhausted);
 assert(s.pc==${c.REG_PC} && s.a==${c.REG_ACC} && s.x==${c.REG_X} && s.y==${c.REG_Y} && s.sp==${c.REG_SP} && s.p==${c.getStatus()});
 ${changes.map(([i,v])=>`b.mem[${i}]==${v} ? void() : abort();`).join(' ')}
 const uint8_t expected[256]={${after.join(',')}}; for(int i=0;i<256;i++)assert(b.mem[i]==expected[i]); }`);
}
for(const op of groups.jam)cases.push(`{ Bus b; State s; s.pc=${addr(op.opcode)}; assert(run(b,s,1)==Status::Halted && s.pc==${addr(op.opcode)}); }`);
for(const op of groups.unstable)cases.push(`{ Bus b; State s; s.pc=${addr(op.opcode)}; assert(run(b,s,1)==Status::Unsupported && s.pc==${addr(op.opcode)}); }`);
const tmp=fs.mkdtempSync(path.resolve('tests/.opcode-'));
try{
 fs.writeFileSync(path.join(tmp,'logic.hpp'),A.generateCpp(all));
 fs.writeFileSync(path.join(tmp,'test.cpp'), '#include <cassert>\n#include <cstdlib>\n#include "logic.hpp"\nusing namespace nes_aot;\nstruct Bus{uint8_t mem[65536]{};uint8_t read(uint16_t a){return mem[a];}void write(uint16_t a,uint8_t v){mem[a]=v;}};\nint main(){\n'+cases.join('\n')+'\n}\n');
 const bin=path.join(tmp,'test');
 const build=cp.spawnSync(process.env.CXX||'g++',['-std=c++17','-O0',path.join(tmp,'test.cpp'),'-o',bin],{encoding:'utf8',env:{...process.env,TMPDIR:tmp}});assert.equal(build.status,0,build.stderr);
 const run=cp.spawnSync(bin,[],{encoding:'utf8'});assert.equal(run.status,0,run.stderr);
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
// Mapper barrier recognizes unofficial write and RMW, not just official STA.
const ux=M.synthetic(2);const last=16+3*16384+8192;ux.set([0x0f,0x00,0x80,0x60],last);
const u=M.analyze(A.parseRom(ux),M.defaults(A.parseRom(ux)));
assert.ok(u.result.instructions.some(i=>i.mnemonic==='SLO'&&i.barrier));
console.log('PASS: all 256 encodings · exact NOP length and live operand bytes · 255 stable undocumented execution comparisons with JSNES · JAM and unstable AOT stops · unofficial mapper barrier');
