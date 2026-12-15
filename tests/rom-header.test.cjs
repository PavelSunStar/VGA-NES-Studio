'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),A=require('../src/rom-analyzer.js'),M=require('../src/analysis-pro.js');
const decode=text=>Uint8Array.from([...text.split('= {\n')[1].split('};')[0].matchAll(/0x([0-9A-F]{2})/g)],m=>parseInt(m[1],16));
const demo=S.demo().bytes;
// Preserve a trainer, all payloads, odd-size trailer and nonzero header bytes.
const augmented=new Uint8Array(demo.length+512+7);
augmented.set(demo.subarray(0,16));augmented[6]|=4;augmented[12]=0x17;
for(let i=0;i<512;i++)augmented[16+i]=i&255;
augmented.set(demo.subarray(16),528);augmented.set([255,0,1,2,3,4,5],augmented.length-7);
const nes2=demo.slice();nes2[7]=8;nes2[8]=0x13; // NES 2.0 with mapper 768 and submapper 1 (not supported by analyzer).
const chrRam=new Uint8Array(16+16384);chrRam.set(demo.subarray(0,16));chrRam[5]=0;chrRam.set(demo.subarray(16,16+16384),16);
const originals=[demo,augmented,nes2,chrRam,M.synthetic(2),M.synthetic(4),A.opcodeDemo()];
for(const bytes of originals)for(const format of ['arduino','portable']){
 const before=bytes.slice(),name='test_rom',parts=S.romHeaderParts(bytes,name,format),text=parts.join('');
 assert.equal(parts.length,Math.ceil(bytes.length/16384)+2);
 assert.deepEqual(decode(text),before);
 assert.deepEqual(bytes,before);
 assert.ok(text.startsWith('#pragma once\n'));
 assert.ok(text.includes('const uint8_t test_rom[]'+(format==='arduino'?' PROGMEM':'')+' = {'));
 assert.match(text,new RegExp('static_assert\\(sizeof\\(test_rom\\) == '+bytes.length));
 assert.equal(text.includes('PROGMEM'),format==='arduino');
}
assert.equal(S.romHeaderName('My ROM (World).nes'),'my_rom_world_rom');
assert.equal(S.romHeaderName('Mario ROM.NES'),'mario_rom');
assert.equal(S.romHeaderName('123.nes'),'rom_123_rom');
assert.equal(S.romHeaderName('Игра.nes'),'game_rom');
for(const name of ['','class','PROGMEM','_reserved','name__bad','2rom','hello;','foo\nbar','x'.repeat(65)])assert.throws(()=>S.romHeaderParts(demo,name));
assert.throws(()=>S.romHeaderParts(new Uint8Array(16),'bad_rom'));
assert.throws(()=>S.romHeaderParts(demo.subarray(0,100),'short_rom'));
assert.throws(()=>S.romHeaderParts(demo,'test_rom','unknown'));
// Compile both headers under C++11 (Arduino.h is only a host stub for syntax).
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'nes-header-'));
try{
 fs.writeFileSync(path.join(tmp,'Arduino.h'),'#pragma once\n#include <stdint.h>\n#include <stddef.h>\n#define PROGMEM\n');
 fs.writeFileSync(path.join(tmp,'flash_rom.h'),S.romHeaderParts(augmented,'flash_rom').join(''));
 fs.writeFileSync(path.join(tmp,'host_rom.h'),S.romHeaderParts(augmented,'host_rom','portable').join(''));
 fs.writeFileSync(path.join(tmp,'test.cpp'),`#include "flash_rom.h"
#include "flash_rom.h"
#include "host_rom.h"
#include <cstdio>
#include <cstring>
int main(){ if(sizeof(flash_rom)!=sizeof(host_rom) || memcmp(flash_rom,host_rom,sizeof(flash_rom)))return 1;
return fwrite(flash_rom,1,sizeof(flash_rom),stdout)==sizeof(flash_rom)?0:2; }
`);
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I',tmp,path.join(tmp,'test.cpp'),'-o',path.join(tmp,'test')]);
 assert.deepEqual(new Uint8Array(cp.execFileSync(path.join(tmp,'test'))),augmented);
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
console.log('PASS: exact ROM header round trips, trainer/trailing bytes, NES 2.0, mapper independence, CHR RAM, safe names, Arduino-style and portable C++11 host compile');
