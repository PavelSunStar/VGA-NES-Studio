const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),D=require('../src/event-demo.js'),R=require('../src/runtime-loader.js'),G=E.entitySystem,J=E.actionEngine,O=E.objectEngine;
const {p}=D.demo(),Q=E.eventSystem;assert.equal(E.diagnose(p).ok,true);assert.deepEqual(S.load(S.serialize(p)).p.eventSystem,p.eventSystem);
const invalid=(mutate,re)=>{const copy=structuredClone(p);mutate(copy);assert.throws(()=>S.validate(copy),re);};
invalid(q=>q.eventSystem.doors.push(q.eventSystem.doors[0]),/повтор/);
invalid(q=>q.eventSystem.doors[0].x=2,/занята/);
invalid(q=>q.eventSystem.rules[2].period=0,/период/);
invalid(q=>q.eventSystem.sensors[0].to=999,/датчика/);
invalid(q=>q.eventSystem.rules[0].subject=0,/объект/);
assert.equal(Q.deleteDoor(p.eventSystem,0).rules.length,2);
assert.equal(Q.deleteObject(p.eventSystem,0,5).rules.length,2);
const inputs=[],states=[];let s=E.start(p);
function record(mask=0,x=-1,y=-1,reset=false){
 inputs.push([mask,x,y,+reset]);if(reset)s=E.start(p);if(x>=0){s.x=x;s.y=y;s.vy=0;}
 const e=E.step(p,s,{left:!!(mask&1),right:!!(mask&2),jump:!!(mask&4),fire:!!(mask&8)}),q=E.level(p,s.level);
 states.push([s.level,s.x,s.y,s.vy,s.lives,s.hp,s.invulnerability,s.score,s.remaining,+s.grounded,+s.moving,+s.won,+s.over,s.tick,s.sceneTick,e.flags,e.sound,e.ruleCount,e.shots,e.hits,e.actionCount,e.stateChanges,e.enemyShots,e.enemyHits,e.spawns,e.damageTaken,e.enemyDamage,e.entityDeaths,e.eventCount,e.doorsChanged,e.doorBlocked,e.lastEvent,...s.eventDoors.map(Number),...s.vars,...s.objects.flatMap((a,i)=>[a.hp,a.x,a.y,+a.alive,a.dir,a.mode,+a.awake,a.vy,+a.grounded,+a.moving,a.age,a.pose,a.poseTick,O.frame(q.objects[i],a,s,E.config(p).animTicks),a.action?.fsm.value||0,a.action?.fsm.age||0,+(a.action?.entered||false),a.action?.animBase||0,a.action?.animFrames||0,a.action?.animPeriod||0,a.action?.animAge||0]),...s.pulses.flatMap(b=>[b.x,b.y,b.dir,b.ttl]),...s.hostileShots.flatMap(b=>[b.x,b.y,b.dir,b.speed,b.ttl])].join(','));
 return e;
}
assert.equal(E.tileAt(p,s,12,9),2);
let e=record(2,180,146);assert.equal(s.x,180);assert.equal(s.eventDoors[0],false);
e=record(0,66,146,true);assert.equal(e.doorsChanged,1);assert.equal(s.eventDoors[0],true);assert.equal(s.vars[0],1);assert.equal(E.tileAt(p,s,12,9),0);assert.equal(s.objects[0].action.fsm.value,1);
e=record(2,180,146);assert.equal(s.x,183);
for(let i=0;i<87;i++)record(0,194,146);
e=record(0,194,146);assert.equal(s.sceneTick,90);assert.equal(e.doorBlocked,1);assert.equal(s.eventDoors[0],true);
for(let i=0;i<89;i++)record(0,34,146);
e=record(0,34,146);assert.equal(s.sceneTick,180);assert.equal(e.doorsChanged,1);assert.equal(s.eventDoors[0],false);
record(8,130,146,true);assert.equal(s.objects[0].action.fsm.value,2);
for(let i=0;i<240;i++)record((i%80<45?2:1)|(i%43===0?4:0)|(i%29===0?8:0));
const count=states.length;
for(const compressed of [false,true]){
 const copy=structuredClone(p);R.setEnabled(copy,compressed);const f=X.files(copy);assert.ok(f['PlatformGame/game_events.h']);assert.ok(f['PlatformGame/game_actions.h']);assert.ok(f['PlatformGame/entity_types.h']);assert.match(f['PlatformGame/PlatformGame.ino'],/state.hostileShots/);assert.ok(!Object.keys(f).some(k=>k.endsWith('.nes')));
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'entity-engine-')),dir=path.join(temp,'PlatformGame'),inc=path.join(temp,'include');
 try{
 for(const [k,v] of Object.entries(f)){const dest=path.join(temp,k);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,v);}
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
#include "game_engine.h"
#include "game_config.h"
#include "levels.h"
SerialType Serial;
void setup();void loop();
using namespace Relay;
int main(){
 setup();loop(); State s;reset(s);
 const int commands[][4]={${inputs.map(c=>'{'+c.join(',')+'}').join(',')}};
 for(const auto& cmd:commands){
 if(cmd[3])reset(s);
 if(cmd[1]>=0){s.x=cmd[1];s.y=cmd[2];s.vy=0;}
 auto e=step(s,{bool(cmd[0]&1),bool(cmd[0]&2),bool(cmd[0]&4),bool(cmd[0]&8)});
 const SceneDef& q=${compressed?'runtimeScene()':'scenes[s.level]'};
 std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.lives)<<','<<int(s.hp)<<','<<int(s.invulnerability)<<','<<s.score<<','<<int(s.remaining)<<','<<s.grounded<<','<<s.moving<<','<<s.won<<','<<s.over<<','<<s.tick<<','<<s.sceneTick<<','<<int(e.flags)<<','<<int(e.sound)<<','<<e.ruleCount<<','<<int(e.shots)<<','<<int(e.hits)<<','<<e.actionCount<<','<<e.stateChanges<<','<<int(e.enemyShots)<<','<<int(e.enemyHits)<<','<<int(e.spawns)<<','<<e.damageTaken<<','<<e.enemyDamage<<','<<e.entityDeaths<<','<<e.eventCount<<','<<e.doorsChanged<<','<<e.doorBlocked<<','<<e.lastEvent<<','<<s.eventDoors[0];for(auto v:s.vars)std::cout<<','<<v;
 for(unsigned i=0;i<q.count;i++){const auto& a=s.objects[i];const auto& r=a.action;std::cout<<','<<int(a.hp)<<','<<a.x<<','<<a.y<<','<<a.alive<<','<<int(a.dir)<<','<<int(a.mode)<<','<<a.awake<<','<<a.vy<<','<<a.grounded<<','<<a.moving<<','<<a.age<<','<<int(a.pose)<<','<<a.poseTick<<','<<int(objectFrame(s,q,i))<<','<<r.fsm.value<<','<<r.fsm.age<<','<<r.entered<<','<<int(r.animBase)<<','<<int(r.animFrames)<<','<<int(r.animPeriod)<<','<<r.animAge;}
 for(auto& b:s.pulses)std::cout<<','<<b.x<<','<<b.y<<','<<int(b.dir)<<','<<int(b.ttl);
 for(auto& b:s.hostileShots)std::cout<<','<<b.x<<','<<b.y<<','<<int(b.dir)<<','<<int(b.speed)<<','<<int(b.ttl);
 std::cout<<'\n';
 }}
`.replace("<<'\n';","<<'\\n';"));
 const exe=path.join(temp,'test'),sources=[path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[]),test];
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',...sources,'-o',exe],{stdio:'inherit'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 // Events-only project and empty optional table compile without an entity or action FSM.
 const basic=E.demo().p;basic.eventSystem={...Q.fresh(),doors:[{level:0,x:10,y:11,closedTile:1,openTile:0,initialOpen:false}],rules:[{level:0,event:'timer',subject:-1,period:1,condition:'always',slot:0,test:0,action:'openDoor',target:0,value:0,once:true}]};
 const bs=E.start(basic);const be=E.step(basic,bs);assert.equal(bs.eventDoors[0],true);assert.equal(be.eventCount,1);assert.equal(E.step(basic,bs).eventCount,0);
 for(const variant of [basic,{...basic,eventSystem:Q.fresh()}]){
  const q=structuredClone(variant);R.setEnabled(q,compressed);for(const [name,data] of Object.entries(X.files(q)))fs.writeFileSync(path.join(temp,name),data);
  for(const src of [path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[])])cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++','-fsyntax-only',src],{stdio:'inherit'});
 }

 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
console.log('Game events: '+count+' deterministic ticks × raw/RLE, sensors, doors and rules');
