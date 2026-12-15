'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const A=require('../src/rom-analyzer.js'),S=require('../src/studio-core.js');
const {p,bytes}=S.demo(),rom=S.readRom(bytes);
assert.equal(S.validate(p),p);
const pixels=Array.from({length:64},(_,i)=>i%4);S.encodeCHR(bytes,rom,0,pixels);
assert.deepEqual(S.decodeCHR(bytes,rom,0).p,pixels);
assert.equal(bytes[rom.chrOffset],0x55);assert.equal(bytes[rom.chrOffset+8],0x33);
assert.throws(()=>S.encodeCHR(bytes,rom,512,pixels));assert.throws(()=>S.encodeCHR(bytes,rom,0,Array(64).fill(4)));
const img=S.composeCHR(bytes,rom,[0,1,2,3],[0,25,55,120],'tiles');assert.equal(img.w,16);assert.equal(img.h,16);assert.deepEqual(img.p.slice(0,8),[0,25,55,120,0,25,55,120]);
const first=S.decodeCHR(bytes,rom,1).p.map(v=>[0,25,55,120][v]);assert.deepEqual(img.p.slice(8,16),first.slice(0,8));
assert.throws(()=>S.composeCHR(bytes,rom,[0],[0,1,2,3],'tiles'));
const id=S.addImage(p,'tiles',img);p.levels[0].map[0]=id;p.levels[0].col[0]=1;
const off=S.region(rom,'PRG');assert.equal(off.start,16);assert.throws(()=>S.patch(bytes,rom,'PRG',off.size,5));const old=S.patch(bytes,rom,'PRG',0,0xea);assert.equal(old,0x78);
const changed=S.patch(bytes,rom,'PRG',0x0004,0xa9);assert.equal(changed,0xa9);
const prgByte=S.patch(bytes,rom,'PRG',0x0005,0x07);assert.equal(prgByte,3);
const result=A.analyze(S.readRom(bytes));assert.match(S.decompile(result,0xc000,{C000:'reset_loop',C020:'add_counter'}),/void reset_loop\(\)/);assert.match(S.decompile(result,0xc000,{C020:'add_counter'}),/add_counter\(\)/);assert.match(S.decompile(result,0xc000),/A = 0x07/);
const ram=S.memoryMap(result).find(r=>r.start===0);assert.ok(ram.reads>0&&ram.writes>0);assert.equal(S.memoryMap(null).reduce((n,x)=>n+x.reads+x.writes,0),0);
const serialized=S.serialize(p,bytes),again=S.load(serialized);assert.deepEqual(again.bytes,bytes);assert.equal(again.p.levels[0].map[0],id);assert.equal(again.p.romBase64,null);
assert.equal(S.load(S.serialize(p)).bytes,null);assert.throws(()=>S.load('{"schema":"NES-VGA-Studio","version":3}'));
const lab={schema:'NES-VGA-Lab',version:1,palette:p.palette,tiles:p.tiles,sprites:p.sprites,levels:p.levels};assert.deepEqual(S.migrate(lab).tiles,p.tiles);
const b=S.pack(p.tiles),d=new DataView(b.buffer);assert.equal(b[0],8);assert.equal(b[1],p.tiles.length-1);const base=2+p.tiles.length*4;for(let i=0;i<p.tiles.length;i++){const j=base+d.getUint32(2+i*4,true);assert.equal(d.getUint16(j,true),16);assert.equal(d.getUint16(j+2,true),16);assert.deepEqual(Array.from(b.slice(j+4,j+260)),p.tiles[i].p);}
assert.equal(S.rgb565('#ffffff'),65535);assert.equal(S.rgb565('#ff0000'),0xf800);
const max=Array.from({length:256},()=>S.blank(8,8));assert.equal(S.pack(max)[1],255);assert.throws(()=>S.pack([...max,max[0]]));
const broken=JSON.parse(S.serialize(p));broken.levels[0].map[0]=255;assert.throws(()=>S.validate(broken));
const tmp=fs.mkdtempSync(path.join(__dirname,'.vga03-'));try{
 fs.writeFileSync(path.join(tmp,'Arduino.h'),'#include <stdint.h>\n#define PROGMEM\n');fs.writeFileSync(path.join(tmp,'vga_assets.h'),S.header(p,'all'));
 fs.writeFileSync(path.join(tmp,'test.cpp'),'#include "vga_assets.h"\n#include <cassert>\nint main(){assert(game_tiles[0]==8);assert(game_sprites[0]==8);assert(game_palette[0]=='+S.rgb565(p.palette[0])+');assert(levels[0].map[0]=='+id+');assert(game_sounds[0].notes[0].hz==660);return 0;}');
 cp.execFileSync(process.env.CXX||'g++',['-std=c++17','-I',tmp,path.join(tmp,'test.cpp'),'-o',path.join(tmp,'test')]);cp.execFileSync(path.join(tmp,'test'));
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
console.log('PASS: CHR planar bits, composition, byte patch, analysis, memory regions, named pseudocode, project roundtrip/migration, Indexed8 ABI, RGB565, limits and generated C++ resources');
