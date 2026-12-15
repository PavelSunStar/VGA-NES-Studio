import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import A from '../src/rom-analyzer.js';
import M from '../src/analysis-pro.js';
import S from '../src/studio-core.js';
import {createCore} from '../src/nes-preview.mjs';
import {DebugSession} from '../src/nes-debugger.mjs';
import {sha256} from '../src/runtime-analysis.mjs';
import {buildLogic,makeSymbols} from '../src/game-logic.mjs';
async function fixture(bytes,entries=[]){
 const rom=A.parseRom(bytes),config=M.defaults(rom),pro=M.analyze(rom,config,entries),hash=await sha256(bytes,webcrypto);
 const d=new DebugSession(createCore(bytes),{opcodes:A.OPCODES,traceLimit:8});d.setRecording(true);d.runFrame();
 return {rom,config,pro,hash,report:d.report({romBytes:bytes.length,romSha256:hash})};
}
const f=await fixture(A.demoRom()),st=buildLogic({...f,report:null}),m=buildLogic(f);
assert.equal(st.trace,null);
assert.equal(st.ram.find(x=>x.address===0x20).writes,null);
assert.equal(m.functions.find(x=>x.address===0xc020).calls,4);
assert.equal(m.calls.find(x=>x.to===0xc020).count,4);
assert.ok(m.loops.some(e=>e.from===0xc00e&&e.to===0xc008&&e.count===3));
assert.ok(m.loops.some(e=>e.from===0xc010&&e.to===0xc010&&e.count>100));
assert.deepEqual(m.ram.find(x=>x.address===0x20).writers,[0xc006,0xc025]);
assert.equal(m.ram.find(x=>x.address===0x20).last,11);
assert.throws(()=>buildLogic({...f,hash:'0'.repeat(64)}),/SHA-256/);
// A branch into an operand: overlapping paths remain candidates. The non-taken branch
// isn't confirmed just because its bytes were fetched by another instruction.
const b=A.demoRom();b.set([0xa9,0,0xd0,0x01,0xa9,0x12,0x4c,0x06,0xc0],16);
b[16+0x3fff]=0xff; // IRQ points outside PRG; explicitly inspect the truncated vector byte.
const o=await fixture(b,[0xffff]);const c=buildLogic(o);
const conflict=c.conflicts.find(x=>x.address===0xc005);
assert.ok(conflict.flags.includes('KIL/JAM')&&conflict.flags.includes('overlap'));
assert.equal(conflict.starts,0);assert.ok(conflict.operandFetches>0);
assert.ok(c.conflicts.find(x=>x.address===0xc004).overlaps.includes(0xc005));
const last=o.pro.result.instructions.find(x=>x.addr===0xffff);
assert.equal(last.error,'truncated-instruction');assert.equal(last.mnemonic,'ISC');assert.equal(last.size,3);assert.equal(last.bytes.length,1);assert.ok(last.vectorRegion);
const anns={ram:{'0020':'counter'},functions:{'00000020':'increment'}};
const named=buildLogic({...f,annotations:anns});
assert.equal(named.ram.find(x=>x.address===0x20).name,'counter');assert.match(makeSymbols(named),/RAM_counter_0020 = 0x0020/);
const p=S.project();p.logic={[f.hash]:anns};assert.equal(S.validate(JSON.parse(JSON.stringify(p))).logic[f.hash].ram['0020'],'counter');
assert.throws(()=>S.validate({...p,logic:{[f.hash]:{ram:{'2000':'bad'},functions:{}}}}),/Invalid logic/);
const tmp=mkdtempSync(join(process.cwd(),'nes-logic-'));try{
 writeFileSync(join(tmp,'game_symbols.h'),makeSymbols(named));
 writeFileSync(join(tmp,'test.cpp'),'#include "game_symbols.h"\nstatic_assert(nes_vga_logic::RAM_counter_0020==0x20);\nint main(){nes_vga_logic::GameState s;return s.ram_counter_0020;}\n');
 const g=spawnSync('g++',['-std=c++17','-fsyntax-only',join(tmp,'test.cpp')],{encoding:'utf8'});assert.equal(g.status,0,g.stderr);
}finally{rmSync(tmp,{recursive:true,force:true});}
// UxROM: observed physical bank must not be conflated with the same CPU address in bank 0.
const ux=new Uint8Array(16+4*16384+8192);ux.set([78,69,83,26,4,1,0x20,0]);ux.fill(0xea,16,16+4*16384);ux.set([0xa9,0x27,0x60],16+16384);const end=16+3*16384;
ux.set([0xa9,1,0x8d,0,0x80,0x20,0,0x80,0x4c,8,0xc0],end);ux.set([0,0xc0,0,0xc0,0,0xc0],end+0x3ffa);
const u=await fixture(ux,[0x8000]),um=buildLogic(u);
assert.ok(um.functions.some(x=>x.address===0x8000&&x.offset===16384&&x.calls===1));
assert.ok(um.functions.some(x=>x.address===0x8000&&x.offset===0&&x.staticCandidate&&x.starts===0));
console.log('PASS: logic candidates, observed calls/back edges/RAM, trace conflict evidence, truncated opcode, ROM-scoped symbols, C++ header and UxROM bank separation');

// Real HTML IDs and UI interactions without a browser: load, label, export, invalidate.
const {readFileSync}=await import('node:fs');
const {mountLogic}=await import('../src/game-logic-ui.mjs');
const html=readFileSync(new URL('../studio.html',import.meta.url),'utf8');
class Element{
 constructor(){this.children=[];this.value='';this.textContent='';this.classList={toggle(){}};}
 append(...x){this.children.push(...x);}
 replaceChildren(...x){this.children=x;}
 click(){if(!this.disabled)return this.onclick?.();}
}
const elements=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(x=>[x[1],new Element()]));
const $=id=>{assert.ok(elements.has(id),id);return elements.get(id);};
globalThis.document={getElementById:$,createElement:()=>new Element()};
const source={bytes:A.demoRom(),rom:f.rom,pro:f.pro,cfg:f.config,project:S.project()},exports=[];
const ui=mountLogic({getSource:()=>source,getLiveReport:async()=>f.report,getDynamicEvidence:()=>({report:f.report}),download:(name,data)=>exports.push({name,data}),status(){}});
await ui.show();assert.match($('logicInfo').textContent,/Статический/);
await $('logicLive').click();assert.match($('logicStatus').textContent,/совпадают/);
$('logicTab-ram').click();
const row=$('logicRows').children.find(r=>r.children[0].children[0]?.textContent==='$0020');
assert.ok(row);row.children[0].children[0].click();$('logicName').value='counter';$('logicSave').click();
assert.equal(source.project.logic[f.hash].ram['0020'],'counter');
$('logicHeader').click();assert.equal(exports.at(-1).name,'game_symbols.h');assert.match(exports.at(-1).data,/RAM_counter_0020/);
$('logicExport').click();assert.equal(JSON.parse(exports.at(-1).data).schema,'nes-vga-game-logic-v1');
$('logicTab-conflicts').click();assert.ok($('logicHead').children.length);
await $('logicDynamic').click();assert.match($('logicStatus').textContent,/совпадают/);
source.bytes=A.opcodeDemo();source.rom=A.parseRom(source.bytes);source.cfg=M.defaults(source.rom);source.pro=M.analyze(source.rom,source.cfg);ui.invalidate();assert.equal($('logicHeader').disabled,true);
await ui.show();await $('logicLive').click();assert.match($('logicStatus').textContent,/SHA-256/);assert.match($('logicInfo').textContent,/Статический/);
console.log('PASS: Game Logic UI DOM · trace ingest · RAM naming · JSON/header exports · ROM change and mismatch rejection');
