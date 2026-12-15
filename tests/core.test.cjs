'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');

// Lightweight DOM/canvas stubs exercise the source embedded in the offline HTML.
// This is not a substitute for a real-browser interaction test.
function node() {
  return {
    children: [], style: {}, value: '', textContent: '',
    classList: {toggle(){}},
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    addEventListener(){}, setAttribute(){},
    getContext() {
      return {fillRect(){}, strokeRect(){}, drawImage(){},
        createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},
        putImageData(){}};
    }
  };
}
const nodes = new Map();
const document = {
  getElementById(id) {
    if (!nodes.has(id)) nodes.set(id,node());
    return nodes.get(id);
  },
  createElement: node,
  createTextNode: x => x,
};
document.getElementById('zoom').value='2';
document.getElementById('layer').value='tiles';
const ctx = vm.createContext({document, Option:function(a,b){this.name=a;this.value=b;}, console, TextEncoder, Uint8Array, DataView, Uint8ClampedArray, assert});
const html = fs.readFileSync(path.join(root,'NES_VGA_Lab.html'),'utf8');
const src = html.match(/<script>([\s\S]*)<\/script>/);
assert.ok(src,'inline app script missing');
vm.runInContext(src[1], ctx, {filename:'NES_VGA_Lab.html'});
const run = (code) => vm.runInContext(code,ctx);
run(`
  assert.match($('validation').textContent,/PASS/);
  // Generate synthetic headers in memory; no actual game bytes or commercial ROMs.
  function fixture({prg=1, chr=1, trainer=false, nes2=false, mapper=0}={}) {
    let b=new Uint8Array(16+(trainer?512:0)+prg*16384+chr*8192);
    b.set([78,69,83,26,prg,chr,(mapper&15)<<4|(trainer?4:0)|1,(mapper&240)|(nes2?8:0)]);
    if(nes2)b[8]=(mapper>>8)&15;
    return b;
  }
  let m=parseRom(fixture());
  assert.equal(m.format,'iNES'); assert.equal(m.mapper,0);
  assert.equal(m.prg,16384); assert.equal(m.chr,8192); assert.equal(m.chrOffset,16400);
  m=parseRom(fixture({trainer:true,nes2:true,mapper:0x123}));
  assert.equal(m.format,'NES 2.0'); assert.equal(m.mapper,0x123); assert.equal(m.trainer,512); assert.equal(m.chrOffset,16912);
  assert.equal(parseRom(fixture({chr:0})).chr,0);
  assert.throws(()=>parseRom(new Uint8Array(16)));
  assert.throws(()=>parseRom(fixture().slice(0,16)));
  let p=pack([{w:2,h:2,p:[1,2,3,4]},{w:1,h:1,p:[5]}]);
  assert.equal(p[0],8); assert.equal(p[1],1);
  assert.equal(le32(p,2),0); assert.equal(le32(p,6),8);
  assert.equal(le16(p,10),2); assert.equal(le16(p,12),2);
  assert.equal(JSON.stringify(unpack(p)),JSON.stringify([{w:2,h:2,p:[1,2,3,4]},{w:1,h:1,p:[5]}]));
  let full=Array.from({length:256},()=>asset(8,8,()=>1));
  assert.equal(unpack(pack(full)).length,256); assert.throws(()=>pack([...full,full[0]]));
  assert.throws(()=>unpack(p.slice(0,12)));
  assert.equal(rgb565('#ff0000'),0xf800); assert.equal(rgb565('#00ff00'),0x07e0); assert.equal(rgb565('#0000ff'),0x001f);
  let invalid=JSON.parse(JSON.stringify(project)); invalid.levels[0].map[0]=255;
  assert.throws(()=>validateProject(invalid));
  assert.equal(JSON.stringify(unpack(pack(project.tiles))),JSON.stringify(project.tiles));
`);
const generated=run('headers()');
const example=path.join(root,'examples','NES_VGA_Demo');
for(const [name,content] of Object.entries(generated))assert.equal(fs.readFileSync(path.join(example,name),'utf8'),content,'generated demo drift: '+name);
assert.equal(fs.readFileSync(path.join(example,'NES_VGA_Demo.ino'),'utf8'),run('sketch()'));
run(`
  $('addLevel').onclick(); assert.equal(project.levels.length,2);
  $('mapW').value='12'; $('mapH').value='10'; $('resize').onclick();
  assert.equal(level().w,12); assert.equal(level().h,10);
  $('addAsset').onclick(); assert.equal(project.tiles.length,6); assert.equal(selected.tiles,5);
  $('fill').onclick(); assert.equal(current().p[0],4); $('undo').onclick(); assert.equal(current().p[0],1);
  $('tabSprites').onclick(); assert.equal(current().w,16);
  assert.match($('validation').textContent,/PASS/);
`);
const zip=Buffer.from(run('buildZip()'));
const names=[];
let pos=0;
while(zip.readUInt32LE(pos)===0x04034b50){
  const len=zip.readUInt32LE(pos+18), nameLen=zip.readUInt16LE(pos+26), extra=zip.readUInt16LE(pos+28);
  names.push(zip.subarray(pos+30,pos+30+nameLen).toString('utf8'));
  pos+=30+nameLen+extra+len;
}
assert.equal(names.length,7);
assert.ok(names.includes('NES_VGA_Demo/NES_VGA_Demo.ino'));
assert.ok(names.includes('NES_VGA_Demo/tiles.h'));
assert.ok(names.includes('NES_VGA_Demo/levels.h'));
assert.equal(zip.readUInt32LE(pos),0x02014b50);
assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50);
console.log('PASS: synthetic ROM metadata, palette conversion, binary pack/offsets, 256-image limit, bounds, project validation, level/asset edits, committed demo parity, ZIP structure');
