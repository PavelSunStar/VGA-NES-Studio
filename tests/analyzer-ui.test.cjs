'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const A = require('../src/rom-analyzer.js');
const html = fs.readFileSync(path.join(root, 'analyzer.html'), 'utf8');
const tabs = [...html.matchAll(/data-tab="([^"]+)"/g)].map(m => m[1]);
class Element {
  constructor(id='') {
    this.id=id; this.textContent=''; this.value=''; this.children=[]; this.style={}; this.dataset={};
    this.classes=new Set();
    this.classList={toggle:(name,active)=>active?this.classes.add(name):this.classes.delete(name)};
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children=nodes; }
  get firstChild() { return this.children[0]; }
  click() { if(this.onclick&&!this.disabled) this.onclick(); if(this.download) downloads.push(this.download); }
  remove() {}
}
const elements = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element(m[1])]));
const buttons = tabs.map(tab=>{const b=new Element();b.dataset.tab=tab;return b;});
const downloads=[], blobs=[];
const document = {
  body:new Element(),
  getElementById:id=>{assert.ok(elements[id], 'Missing HTML ID: '+id);return elements[id];},
  createElement:()=>new Element(),
  querySelectorAll:q=>q==='[data-tab]'?buttons:q==='.section'?tabs.map(t=>elements[t]):[],
};
vm.runInNewContext(fs.readFileSync(path.join(root,'src/analyzer-ui.js'),'utf8'),{
  window:{NESAnalyzer:A},document,Uint8Array,Blob,
  URL:{createObjectURL:b=>{blobs.push(b);return 'blob:test';},revokeObjectURL(){}},
  setTimeout:()=>{},
});
(async()=>{
  assert.match(elements.filename.textContent,/NROM/);
  assert.match(elements.status.textContent,/инструкций/);
  assert.ok(elements.asmRows.children.length>1);
  assert.ok(elements.cppCode.textContent.includes('namespace nes_aot'));
  assert.equal(elements.cppExport.disabled,false);
  buttons.find(b=>b.dataset.tab==='cpp').click();
  assert.ok(elements.cpp.classes.has('show'));
  elements.query.value='$C000';elements.query.oninput();
  assert.equal(elements.asmRows.children.length,1);
  assert.equal(elements.asmRows.children[0].children[0].textContent,'$C000');
  elements.manual.value='$C010';elements.add.click();
  assert.match(elements['manual-list'].textContent,/C010/);
  elements.clear.click();
  assert.match(elements['manual-list'].textContent,/Нет/);
  elements.asmExport.click();elements.jsonExport.click();elements.cppExport.click();
  assert.deepEqual(downloads,['rom_analysis.asm','rom_analysis.json','rom_logic.hpp']);
  assert.equal(await blobs[2].text(),A.generateCpp(A.analyze(A.parseRom(A.demoRom()))));
  elements.opcodeDemo.click();
  assert.match(elements.filename.textContent,/opcode/);
  elements.query.value='$C001';elements.query.oninput();
  assert.equal(elements.asmRows.children[0].children[1].textContent,'1A');
  assert.equal(elements.asmRows.children[0].children[2].textContent,'NOP');
  assert.match(elements.asmRows.children[0].children[3].textContent,/Undocumented/);
  const fixture=A.demoRom();
  await elements.file.onchange({target:{files:[{name:'synthetic.nes',size:fixture.length,arrayBuffer:async()=>fixture.buffer}]}});
  assert.equal(elements.filename.textContent,'synthetic.nes');
  assert.equal(elements.cppExport.disabled,false);
  await elements.file.onchange({target:{files:[{name:'invalid.nes',size:4,arrayBuffer:async()=>new ArrayBuffer(4)}]}});
  assert.equal(elements.cppExport.disabled,true);
  assert.match(elements.status.className,/bad/);
  const generated=fs.readFileSync(path.join(root,'examples/NROM_AOT_Demo/rom_logic.hpp'),'utf8');
  assert.equal(generated,A.generateCpp(A.analyze(A.parseRom(A.demoRom()))));
  console.log('PASS: analyzer DOM contract, demo, tabs, address search, manual entries, exports, file open/error and generated demo parity');
})().catch(e=>{console.error(e);process.exitCode=1;});
