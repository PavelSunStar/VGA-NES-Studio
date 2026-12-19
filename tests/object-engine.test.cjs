'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const S=require('../src/studio-core'),E=require('../src/platformer-core'),X=require('../src/platformer-export'),R=require('../src/runtime-loader'),O=E.objectEngine,V=require('../src/visual-rules');
const original=E.objectDemo().p;assert.ok(E.diagnose(original).ok);assert.equal(O.entries(original).length,6);assert.equal(O.payload(original),102);
assert.deepEqual(S.load(S.serialize(original)).p.platformer,original.platformer);
const before=S.serialize(original),profile=original.platformer.levels[0].objects[1].behavior;
for(const b of [{...profile,radius:0},{...profile,activation:'invalid'},{...profile,air:{sprite:255,frames:8}},{...profile,margin:129},{...profile,extra:1}])assert.throws(()=>O.assign(original,0,1,b));
assert.throws(()=>O.assign(original,0,0,{...profile,ai:'hop'}));assert.equal(S.serialize(original),before);
const custom=structuredClone(original);custom.platformer.code='// user';assert.throws(()=>X.files(custom),/стандартный/);
const base=E.demo().p;assert.equal(Object.keys(X.files(base)).length,12);assert.ok(!X.files(base)['PlatformGame/object_behaviors.h']);
const p=structuredClone(original);p.name='Original Object Parity Lab';
function room(name,w){const l=S.level(name,w,15);for(let y=13;y<15;y++)for(let x=0;x<w;x++){l.map[y*w+x]=1;l.col[y*w+x]=1;}return l;}
p.levels=[room('Wide object lab',72),room('Small object lab',20)];
function make(type,x,ai='idle',extra={},required=false){
 const o={type,x,y:12,sprite:type==='enemy'?6:type==='trigger'?5:2,frames:1,range:2,speed:1,required,sound:-1};o.behavior={...O.defaults(o),ai,margin:8,radius:96,animTicks:3,period:24,...(type==='enemy'?{idle:{sprite:6,frames:1},move:{sprite:7,frames:2},air:{sprite:9,frames:1}}:{}),...extra};return o;
}
const q=p.platformer.levels={0:{sx:1,sy:12,gx:70,gy:12,objects:[make('coin',3,'idle',{},true),make('enemy',6,'idle'),make('enemy',15,'patrol'),make('enemy',25,'guard',{activation:'always',radius:64}),make('enemy',38,'hop',{radius:128}),make('enemy',56,'chase',{activation:'always'}),make('trigger',68,'idle',{},true)]},1:{sx:1,sy:12,gx:18,gy:12,objects:[make('enemy',8,'hop',{activation:'always'}),make('coin',3,'idle',{},false),{type:'hazard',x:16,y:12,sprite:4,frames:1,required:false,range:0,speed:1,sound:-1}]}};
p.platformer.rules=[{...V.defaults(0),event:'fire',action:'pulse',once:false,value:0},{...V.defaults(0),event:'near',subject:1,action:'mode',target:1,value:1,once:false}];
assert.ok(E.diagnose(p).ok,E.diagnose(p).issues.join(';'));assert.equal(O.entries(p).length,9);
const modeRule={...V.defaults(0),event:'enter',action:'mode',target:4,value:4};V.validate(p,[modeRule]);
const rr=structuredClone(p);rr.platformer.rules=[modeRule];assert.throws(()=>O.assign(rr,0,4,null),/правила/);assert.throws(()=>V.validate(rr,[{...modeRule,level:1,target:2}]));
p.platformer.rules.push(modeRule);
const guard=O.init(q[0].objects[3],p.levels[0],E.solid);guard.x+=64;const prev=guard.x;O.advance(p.levels[0],q[0].objects[3],guard,{x:0,y:194},E.solid);assert.ok(guard.x<prev,'guard returns towards home');

let s=E.start(p),commands=[],states=[];
function record(bits=0,x=-1,y=-1,restart=false){
 commands.push([bits,x,y,+restart]);if(restart)s=E.start(p);if(x>=0){s.x=x;s.y=y;s.vy=0;}
 const e=E.step(p,s,{left:!!(bits&1),right:!!(bits&2),jump:!!(bits&4),fire:!!(bits&8)}),q=E.level(p,s.level),cam=E.camera(p,s);
 states.push([s.level,s.x,s.y,s.vy,s.lives,s.score,s.checkpoint,s.remaining,+s.grounded,+s.moving,+s.won,+s.over,s.tick,s.sceneTick,+s.gate,e.flags,e.sound,e.ruleCount,e.shots,e.hits,cam.x,cam.y,...s.objects.flatMap((a,i)=>[a.x,a.y,+a.alive,a.dir,a.mode,+a.awake,a.vy,+a.grounded,+a.moving,a.age,a.pose,a.poseTick,O.frame(q.objects[i],a,s,E.config(p).animTicks)]),...s.pulses.flatMap(b=>[b.x,b.y,b.dir,b.ttl])].join(','));
 return e;
}
assert.equal(s.objects[4].awake,false);assert.equal(s.objects[1].mode,1);assert.equal(s.objects[2].mode,0);
for(let i=0;i<10;i++)record();assert.equal(s.objects[4].age,0);assert.equal(s.objects[2].age,10);
for(let i=0;i<12;i++)record(2|(i===1?8:0));assert.equal(s.objects[0].alive,false);assert.equal(s.remaining,1);
const guardStart=s.objects[3].x;record(0,guardStart-48,194);assert.ok(s.objects[3].x<guardStart);assert.equal(s.objects[3].pose,1);
for(let i=0;i<10;i++)record();
record(0,18,194); // Always-active guard stays live; elsewhere the hopper is asleep.
assert.ok(s.objects[3].awake);assert.equal(s.objects[4].age,0);
record(0,38*16-76,194);assert.ok(s.objects[4].awake);assert.equal(s.objects[4].age,1);assert.ok(s.objects[4].vy<0);assert.equal(s.objects[4].pose,2);assert.equal(O.frame(q[0].objects[4],s.objects[4],s,8),9);
const asleep={...s.objects[4]};record(0,18,194);assert.equal(s.objects[4].awake,false);
for(let i=0;i<10;i++)record();for(const k of ['x','y','vy','age','pose','poseTick'])assert.equal(s.objects[4][k],asleep[k]);
record(0,38*16-76,194);assert.equal(s.objects[4].age,asleep.age+1);
for(let i=0;i<30;i++)record(i===3?8:0);
assert.ok(s.objects[4].age>asleep.age);
record(0,68*16+2,194);assert.equal(s.remaining,0);record(0,70*16+2,194);assert.equal(s.level,1);assert.equal(s.objects.length,3);assert.equal(s.objects[0].age,0);
for(let i=0;i<20;i++)record();
record(0,s.objects[0].x,s.objects[0].y);assert.equal(s.lives,2);assert.equal(s.objects[0].age,0);
record(0,18*16+2,194);assert.equal(s.won,true);record(0,-1,-1,true);assert.equal(s.level,0);
// Normal controller input only after the explicit coverage scenarios above.
for(let i=0;i<240;i++)record((i%80<60?2:1)|(i%29===0?4:0)|(i%23===0?8:0));
const testCases=[false,true];
for(const compressed of testCases){
 const copy=structuredClone(p);R.setEnabled(copy,compressed);
 if(compressed){const r=R.plan(copy,S,E);assert.equal(r.stats.assetBytes.behaviors,153);assert.equal(r.stats.activeObjectSlots,7);}
 const f=X.files(copy);assert.equal(Object.keys(f).length,compressed?15:13);assert.match(f['PlatformGame/object_behaviors.h'],/BEHAVIOR_COUNT=9/);assert.ok(f['PlatformGame/game_engine.cpp'].includes('advanceActor'));assert.ok(f['PlatformGame/PlatformGame.ino'].includes('objectFrame(state,q,i)'));assert.equal(JSON.parse(f['PlatformGame/project.nesvga.json']).romBase64,null);
 const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'objects-')),dir=path.join(temp,'PlatformGame'),inc=path.join(temp,'include');
 try{
  for(const [name,data] of Object.entries(f)){const dest=path.join(temp,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,data);}
  fs.mkdirSync(inc);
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
#include "object_behaviors.h"
SerialType Serial;
void setup();void loop();
using namespace Relay;
int main(){
 setup();loop();assert(behaviorAt(0,4)->ai==4);assert(behaviorAt(1,0)->ai==4);assert(behaviorAt(1,2)==nullptr);
 State s;reset(s);
 const int commands[][4]={${commands.map(c=>'{'+c.join(',')+'}').join(',')}};
 for(const auto& cmd:commands){
  if(cmd[3]){reset(s);}
  if(cmd[1]>=0){s.x=cmd[1];s.y=cmd[2];s.vy=0;}
  auto e=step(s,{bool(cmd[0]&1),bool(cmd[0]&2),bool(cmd[0]&4),bool(cmd[0]&8)});auto cam=camera(s);
  const SceneDef& q=${compressed?'runtimeScene()':'scenes[s.level]'};
  std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.lives)<<','<<s.score<<','<<s.checkpoint<<','<<int(s.remaining)<<','<<s.grounded<<','<<s.moving<<','<<s.won<<','<<s.over<<','<<s.tick<<','<<s.sceneTick<<','<<s.gate<<','<<int(e.flags)<<','<<int(e.sound)<<','<<e.ruleCount<<','<<int(e.shots)<<','<<int(e.hits)<<','<<cam.x<<','<<cam.y;
  for(unsigned i=0;i<q.count;i++){const auto& a=s.objects[i];std::cout<<','<<a.x<<','<<a.y<<','<<a.alive<<','<<int(a.dir)<<','<<int(a.mode)<<','<<a.awake<<','<<a.vy<<','<<a.grounded<<','<<a.moving<<','<<a.age<<','<<int(a.pose)<<','<<a.poseTick<<','<<int(objectFrame(s,q,i));}
  for(auto& b:s.pulses)std::cout<<','<<b.x<<','<<b.y<<','<<int(b.dir)<<','<<int(b.ttl);
  std::cout<<'\\n';
 }
}
`);
  const exe=path.join(temp,'test'),sources=[path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[]),test];
  cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',...sources,'-o',exe],{stdio:'pipe'});
  assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
  const zip=path.join(temp,'game.zip');fs.writeFileSync(zip,X.zip(copy));cp.execFileSync('python',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert "PlatformGame/object_behaviors.h" in z.namelist(); assert not any(n.endswith(".nes") for n in z.namelist())',zip]);
  console.log('PASS: '+(compressed?'compressed':'raw')+' '+states.length+' exact JS/C++ states, AI, camera, physics, pose, rules, transitions and VGA shim.');
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
