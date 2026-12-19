const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),D=require('../src/cutscene-demo.js'),N=require('../src/npc-demo.js'),R=require('../src/runtime-loader.js'),C=E.cutscenes;
const {p}=D.demo(),q=C.clip(p,0);
assert.equal(E.diagnose(p).ok,true);assert.deepEqual(S.load(S.serialize(p)).p.cutscenes,p.cutscenes);
assert.deepEqual(C.sample(q,30).camera,{x:48,y:0});
assert.deepEqual(C.sample(q,30).actor,{x:98,y:78,sprite:8});
assert.equal(C.sample(q,119).caption,q.keys.find(k=>k.at===60&&k.type==='caption').text);
assert.equal(C.sample(q,210).actor,null);assert.equal(C.sample(q,239).caption,'');
for(const mutate of [v=>v.cutscenes=null,v=>v.cutscenes.clips[0].duration=0,v=>v.cutscenes.clips[0].keys[0].x=999,v=>v.cutscenes.clips[0].keys[1].frames=9,v=>v.cutscenes.clips[0].keys[2].text='Кириллица',v=>v.cutscenes.clips[0].keys[3].track=64,v=>v.cutscenes.clips[0].keys.splice(1,0,structuredClone(v.cutscenes.clips[0].keys[0])),v=>v.cutscenes.clips.push(structuredClone(v.cutscenes.clips[0])),v=>v.platformer.code='custom',v=>v.cutscenes.clips[0].keys.at(-1).at=1]){const x=structuredClone(p);mutate(x);assert.throws(()=>S.validate(x),/Cutscene/);}
const npc=N.demo().p;npc.cutscenes={version:1,clips:[{level:0,name:'Intro',duration:4,keys:[{type:'caption',at:0,text:'Hello "courier" ??/'},{type:'actor',at:0,x:20,y:140,sprite:0,frames:2,period:1,visible:true},{type:'sound',at:0,track:0},{type:'variable',at:2,slot:1,value:-7}]}]};
const fixture=(project,withNpc)=>{
 let s=E.start(project);const states=[],commands=[];
 function tick(mask=0){
  commands.push(mask);
  if(mask&64)E.loadProgress(project,s,E.inventory.encode(project,s));
  if(mask&128){const g=E.level(project,s.level);s.remaining=0;s.x=g.gx*16+2;s.y=g.gy*16+2;s.vy=0;}
  const e=E.step(project,s,{left:!!(mask&1),right:!!(mask&2),jump:!!(mask&4),fire:!!(mask&8),talk:!!(mask&16),choice:mask&32?0:-1});
  const f=C.frame(project,s);states.push([s.level,s.x,s.y,s.vy,s.tick,s.sceneTick,s.cutTime,s.vars[0],s.vars[1],e.flags,e.sound,+!!f,+!!f?.camera,f?.camera?.x||0,f?.camera?.y||0,+!!f?.actor,f?.actor?.x||0,f?.actor?.y||0,f?.actor?.sprite||0,f?.caption||'',s.talkNode??-1].join('|'));
  return e;
 }
 if(withNpc){
  assert.equal(tick(16).sound,0);assert.equal(s.talkNode,-1);tick(64|16);assert.equal(s.cutTime,1);tick(16);tick(16);tick(16);assert.equal(s.vars[1],-7);assert.equal(s.tick,0);tick();assert.equal(s.tick,1);tick(16);assert.equal(s.talkNode,0);tick(32);assert.equal(s.progress.quests[0],1);tick(64);assert.equal(s.cutTime,-1);assert.equal(s.vars[1],-7);assert.equal(s.talkNode,-1);
 }else{
  assert.equal(tick(2).sound,4);for(let i=1;i<240;i++)tick(i%2?4:2);assert.equal(s.x,18);assert.equal(s.tick,0);assert.equal(s.vars[0],1);tick(2);assert.equal(s.cutTime,-1);assert.equal(s.tick,1);assert.equal(s.x,21);tick(128);assert.equal(s.level,1);assert.equal(s.cutTime,0);for(let i=0;i<120;i++)tick(2);assert.equal(s.tick,2);tick(2);assert.equal(s.cutTime,-1);assert.equal(s.tick,3);
 }
 return {states,commands};
};
for(const [project,withNpc] of [[p,false],[npc,true]])for(const compressed of [false,true]){
 const copy=structuredClone(project);R.setEnabled(copy,compressed);const {states,commands}=fixture(copy,withNpc),f=X.files(copy);assert.ok(f['PlatformGame/cutscenes.h']);assert.ok(f['PlatformGame/animations.h']);assert.match(f['PlatformGame/PlatformGame.ino'],/const CutFrame cine/);assert.ok(!Object.keys(f).some(k=>k.endsWith('.nes')));
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'cutscene-')),dir=path.join(temp,'PlatformGame'),inc=path.join(temp,'include');
 try{
 for(const [k,v] of Object.entries(f)){const dest=path.join(temp,k);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,v);}fs.mkdirSync(inc);
  fs.writeFileSync(path.join(inc,'Arduino.h'),`#pragma once
#include <stdint.h>
#include <stddef.h>
#define PROGMEM
#define INPUT_PULLUP 2
#define LOW 0
struct SerialType { void begin(int){} void println(const char*){} int available(){return 0;} int read(){return 0;} };
extern SerialType Serial;
inline void delay(unsigned){} inline uint32_t millis(){return 0;} inline uint32_t micros(){return 0;}
inline void pinMode(int,int){} inline int digitalRead(int){return 1;} inline void tone(int,unsigned){} inline void noTone(int){}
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
#include <iostream>
#include <cassert>
#include "game_engine.h"
#include "game_config.h"
#include "levels.h"
#include "cutscenes.h"
#include "animations.h"
${withNpc?'#include "inventory.h"':''}
SerialType Serial;void setup();void loop();using namespace Relay;
int main(){
 setup();loop();State s;reset(s);
 const int commands[]={${commands.join(',')}};
 for(int m:commands){
 ${withNpc?'if(m&64){uint8_t b[SAVE_BYTES];assert(encodeProgress(s,b,sizeof(b)));assert(decodeProgress(s,b,sizeof(b)));}':''}
 ${withNpc?'':('if(m&128){const auto& q='+ (compressed?'runtimeScene()':'scenes[s.level]') +';s.remaining=0;s.x=q.gx*16+2;s.y=q.gy*16+2;s.vy=0;}')}
 auto e=step(s,{bool(m&1),bool(m&2),bool(m&4),bool(m&8)${withNpc?',bool(m&16),int8_t(m&32?0:-1)':''}});
 auto f=cutFrame(s);
 std::cout<<int(s.level)<<'|'<<s.x<<'|'<<s.y<<'|'<<s.vy<<'|'<<s.tick<<'|'<<s.sceneTick<<'|'<<s.cutTime<<'|'<<s.vars[0]<<'|'<<s.vars[1]<<'|'<<int(e.flags)<<'|'<<int(e.sound)<<'|'<<f.active<<'|'<<f.camera<<'|'<<f.cx<<'|'<<f.cy<<'|'<<f.actor<<'|'<<f.x<<'|'<<f.y<<'|'<<f.sprite<<'|'<<f.caption<<'|'<<${withNpc?'s.talkNode':'-1'}<<std::endl;
 }}
`);
 const exe=path.join(temp,'test'),sources=[path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[]),test];
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',...sources,'-o',exe],{stdio:'inherit'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 console.log('Cutscene native parity: '+states.length+' ticks, '+(compressed?'RLE':'raw')+', '+(withNpc?'inventory / world / NPC':'basic game'));
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
const old=N.demo().p;assert.equal(C.used(old),false);assert.ok(!X.files(old)['PlatformGame/cutscenes.h']);const altered=structuredClone(old);altered.cutscenes=npc.cutscenes;assert.equal(E.inventory.size(old),E.inventory.size(altered));assert.notEqual(E.inventory.fingerprint(old),E.inventory.fingerprint(altered));
