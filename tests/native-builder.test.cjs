'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),B=require('../src/native-builder.js'),S=require('../src/studio-core.js');
const p=B.demo().p,d=B.diagnose(p);assert.ok(d.ok);assert.equal(d.levels.length,2);
const q=B.start(p);assert.equal(B.step(p,q,1),'blocked');assert.equal(q.steps,0);
const actions=[],states=[];
function move(dir){actions.push(dir);const e=B.step(p,q,dir);states.push([q.level,q.x,q.y,q.steps,q.cleared,Number(q.won),['none','blocked','moved','level','win'].indexOf(e)]);}
move(1);
for(let i=0;i<p.levels.length;i++){
 const l=p.levels[i],pt=B.point(p,i),dist=B.distances(l,pt.gx,pt.gy);
 while(q.level===i&&!q.won){const at=q.y*l.w+q.x;let next=0;for(let j=1;j<=4;j++){const [dx,dy]=B.dirs[j],x=q.x+dx,y=q.y+dy;if(B.walk(l,x,y)&&dist[y*l.w+x]===dist[at]-1){next=j;break;}}assert.ok(next);move(next);}
}
assert.equal(q.won,true);assert.equal(q.steps,d.levels.reduce((n,x)=>n+x.dist,0));move(4);assert.equal(q.won,true);
const cam=B.camera(p,q);assert.ok(cam.x>0&&cam.y>0);
const broken=structuredClone(p);broken.native.points[0].sx=0;assert.equal(B.diagnose(broken).ok,false);assert.throws(()=>B.files(broken));
const split=structuredClone(p);for(let y=0;y<split.levels[0].h;y++)split.levels[0].col[y*20+10]=1;assert.match(B.diagnose(split).issues.join(' '),/Нет пути/);
const invalid=structuredClone(p);invalid.native.code='x'.repeat(65537);assert.throws(()=>S.validate(invalid));const old=S.project();assert.ok(B.diagnose(old).ok);
const saved=S.load(S.serialize(p));assert.deepEqual(saved.p.native,p.native);assert.equal(saved.bytes,null);
const f=B.files(p),zip=B.zip(f);assert.ok(Object.keys(f).length===12);
let at=0;const dv=new DataView(zip.buffer),enc=new TextDecoder(),seen=[];
while(dv.getUint32(at,true)===0x04034b50){const size=dv.getUint32(at+18,true),n=dv.getUint16(at+26,true),v=enc.decode(zip.slice(at+30,at+30+n));assert.equal(enc.decode(zip.slice(at+30+n,at+30+n+size)),f[v]);seen.push(v);at+=30+n+size;}
assert.deepEqual(seen,Object.keys(f));assert.equal(dv.getUint32(at,true),0x02014b50);
assert.doesNotMatch(JSON.stringify(f),/romBase64":"[^n]/);assert.ok(!Object.keys(f).some(x=>x.endsWith('.nes')));
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'native-builder-'));
try{
 for(const [name,s] of Object.entries(f)){const dest=path.join(temp,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,s);}
 const dir=path.join(temp,'NativeGame'),inc=path.join(temp,'include');fs.mkdirSync(inc);
 fs.writeFileSync(path.join(inc,'Arduino.h'),`#pragma once
#include <stdint.h>
#include <stddef.h>
#define PROGMEM
#define INPUT_PULLUP 2
#define LOW 0
struct SerialType { void begin(int){} void println(const char*){} int available(){return 0;} int read(){return 0;} };
extern SerialType Serial;
inline void delay(unsigned){} inline uint32_t millis(){return 0;}
inline void pinMode(int,int){} inline int digitalRead(int){return 1;}
inline void tone(int,unsigned){} inline void noTone(int){}
`);
 fs.writeFileSync(path.join(inc,'VGA_esp32.h'),`#pragma once
#include <Arduino.h>
enum ScreenMode {Mode320x240}; enum ColorDepth {BPP_8=8};
class VGA_esp32 {public: bool init(ScreenMode,ColorDepth,bool,bool){return true;} void paletteLoad(uint8_t,uint16_t,const uint16_t*){} void cls(uint16_t){} void rect(int,int,int,int,uint16_t){} void putPrintf(int,int,uint16_t,const char*,...){} void putString(int,int,const char*,uint16_t){} void swap(){} };
`);
 fs.writeFileSync(path.join(inc,'Sprite.h'),`#pragma once
#include <VGA_esp32.h>
#include <initializer_list>
class Sprite {public: Sprite(VGA_esp32&){} bool loadSprites(const uint8_t*,std::initializer_list<uint8_t> = {}){return true;} void prepareMask(uint16_t){} int Width(uint8_t){return 12;} int Height(uint8_t){return 12;} void putSprite(int,int,uint16_t,uint8_t){} };
`);
 fs.writeFileSync(path.join(inc,'TileMap.h'),`#pragma once
#include <Sprite.h>
class TileMap {public: TileMap(VGA_esp32&,Sprite&){} bool begin(uint8_t*,int,int){return true;} void setWrap(bool,bool){} void setCamera(int32_t,int32_t){} void draw(int=0,int=0,bool=false,uint16_t=0){} };
`);
 const test=path.join(temp,'test.cpp');fs.writeFileSync(test,`#include <Arduino.h>
#include <stdio.h>
#include "game_logic.h"
SerialType Serial;
void setup(); void loop();
int main(){
 setup();loop();
 NativeGame::State s;NativeGame::reset(s);
 const int commands[]={${actions.join(',')}};
 for(int dir:commands){auto e=NativeGame::step(s,NativeGame::Direction(dir));printf("%u,%u,%u,%lu,%u,%u,%u\\n",s.level,s.x,s.y,(unsigned long)s.steps,s.cleared,unsigned(s.won),unsigned(e));}
 auto c=NativeGame::camera(s);printf("%d,%d\\n",c.x,c.y);
}
`);
 const exe=path.join(temp,'native-test');cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',path.join(dir,'NativeGame.ino'),path.join(dir,'game_logic.cpp'),test,'-o',exe],{stdio:'pipe'});
 const output=cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n');
 assert.deepEqual(output,[...states.map(x=>x.join(',')),[cam.x,cam.y].join(',')]);
 fs.writeFileSync(path.join(temp,'NativeGame.zip'),zip);
 cp.execFileSync('python',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert len(z.namelist())==12',path.join(temp,'NativeGame.zip')]);
 console.log('PASS: Native Game Builder '+q.steps+' steps, '+p.levels.length+' levels, JS/C++ state parity, VGA API shim build, ZIP CRC and no embedded ROM');
} finally {fs.rmSync(temp,{recursive:true,force:true});}
