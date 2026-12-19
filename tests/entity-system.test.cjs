const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),D=require('../src/entity-demo.js'),R=require('../src/runtime-loader.js'),G=E.entitySystem,J=E.actionEngine,O=E.objectEngine;
const {p}=D.demo();assert.equal(E.diagnose(p).ok,true);assert.deepEqual(S.load(S.serialize(p)).p.entitySystem,p.entitySystem);
assert.equal(J.plan(p).machines.length,2);assert.equal(J.plan(p).actions.length,14);assert.equal(J.plan(p).bindings.length,3);
const invalid=(fn,re)=>{const q=structuredClone(p);fn(q);assert.throws(()=>S.validate(q),re);};
invalid(q=>q.entitySystem.types[0].health=0,/тип/);
invalid(q=>q.entitySystem.types[0].actions[0].state=999,/состояние/);
invalid(q=>q.entitySystem.types[0].actions.push({state:0,phase:'tick',condition:'always',kind:'spawn',a:2,b:0,c:0}),/spawn/);
invalid(q=>q.entitySystem.bindings.push(q.entitySystem.bindings[0]),/дублируется/);
invalid(q=>q.platformer.levels[0].objects[0].sprite=0,/библиотеке типов/);
invalid(q=>q.entitySystem.bindings[0].type=99,/привязка/);
invalid(q=>q.actionEngine={version:1,bindings:[{level:0,object:0}],dormant:[],actions:[]},/legacy/);
assert.throws(()=>O.assign(p,0,0,null),/Game Entity System/);
const copy=structuredClone(p),c=structuredClone(copy.entitySystem);c.types[0].speed=3;c.types[0].health=5;G.apply(copy,c,S.validate);assert.equal(copy.platformer.levels[0].objects[0].speed,3);assert.equal(copy.platformer.levels[0].objects[3].speed,3);assert.equal(copy.platformer.levels[0].objects[3].x,30);assert.equal(E.start(copy).objects[3].hp,5);
const before=S.serialize(copy),bad=structuredClone(c);bad.types[0].role='coin';assert.throws(()=>G.apply(copy,bad,S.validate),/роль/);assert.equal(S.serialize(copy),before);
assert.equal(G.deleteObject(p.entitySystem,0,1).bindings.find(b=>b.type===40).object,3);
const inputs=[],states=[];let s=E.start(p);
function record(mask=0,x=-1,y=-1,reset=false){
 inputs.push([mask,x,y,+reset]);if(reset)s=E.start(p);if(x>=0){s.x=x;s.y=y;s.vy=0;}
 const e=E.step(p,s,{left:!!(mask&1),right:!!(mask&2),jump:!!(mask&4),fire:!!(mask&8)}),q=E.level(p,s.level);
 states.push([s.level,s.x,s.y,s.vy,s.lives,s.hp,s.invulnerability,s.score,s.remaining,+s.grounded,+s.moving,+s.won,+s.over,s.tick,s.sceneTick,e.flags,e.sound,e.ruleCount,e.shots,e.hits,e.actionCount,e.stateChanges,e.enemyShots,e.enemyHits,e.spawns,e.damageTaken,e.enemyDamage,e.entityDeaths,...s.objects.flatMap((a,i)=>[a.hp,a.x,a.y,+a.alive,a.dir,a.mode,+a.awake,a.vy,+a.grounded,+a.moving,a.age,a.pose,a.poseTick,O.frame(q.objects[i],a,s,E.config(p).animTicks),a.action?.fsm.value||0,a.action?.fsm.age||0,+(a.action?.entered||false),a.action?.animBase||0,a.action?.animFrames||0,a.action?.animPeriod||0,a.action?.animAge||0]),...s.pulses.flatMap(b=>[b.x,b.y,b.dir,b.ttl]),...s.hostileShots.flatMap(b=>[b.x,b.y,b.dir,b.speed,b.ttl])].join(','));
 return e;
}
assert.deepEqual(s.objects.map(a=>a.hp),[3,2,1,3,1]);assert.equal(s.objects[1].action.fsm.value,10);assert.equal(s.objects[3].awake,false);
let e=record(8,130,146);assert.equal(e.enemyDamage,1);assert.equal(s.objects[0].hp,2);assert.equal(s.objects[3].hp,3);assert.equal(s.objects[0].action.fsm.value,1);assert.equal(s.objects[3].action.fsm.value,0);assert.equal(s.hp,2);
record(8,130,146);assert.equal(s.objects[0].hp,1);
e=record(8,130,146);assert.equal(e.entityDeaths,1);assert.equal(e.sound,3);assert.equal(s.objects[0].hp,0);assert.equal(s.objects[0].alive,false);assert.equal(s.score,100);assert.equal(s.objects[3].alive,true);
record(0,82,146);assert.equal(s.score,175);assert.equal(s.remaining,0);
e=record(0,146,146,true);assert.equal(e.damageTaken,2);assert.equal(s.hp,1);assert.equal(s.invulnerability,12);assert.equal(s.lives,3);
for(let i=0;i<11;i++){e=record();assert.equal(e.damageTaken,0);}
e=record();assert.equal(e.damageTaken,1);assert.equal(s.lives,2);assert.equal(s.hp,3);assert.equal(s.objects[0].hp,3);
record(4,320,146,true);assert.equal(s.objects[1].action.fsm.value,11);assert.equal(s.objects[0].action.fsm.value,0);assert.ok(s.objects[1].vy<0);
record(8,34,146,true);for(let i=0;i<35;i++)record();assert.equal(s.hp,2);
record(0,34,300,true);assert.equal(s.lives,2);assert.equal(s.hp,3);
record(0,34,146,true);for(let i=0;i<240;i++)record((i%80<45?2:1)|(i%43===0?4:0)|(i%29===0?8:0));
const count=states.length;
// Use a second original fixture to test legacy FSM, typed dormant spawn, no global FSM, and entity-only export.
const mixed=D.demo().p,legacy={...structuredClone(mixed.platformer.levels[0].objects[0]),x:16};
mixed.platformer.levels[0].objects.push(legacy);mixed.actionEngine={version:1,bindings:[{level:0,object:5}],dormant:[{level:0,object:3}],actions:[{level:0,object:5,state:3,phase:'enter',condition:'always',kind:'spawn',a:3,b:0,c:0}]};
S.validate(mixed);const ms=E.start(mixed);assert.equal(ms.objects[3].alive,false);const me=E.step(mixed,ms,{fire:true});assert.equal(me.spawns,1);assert.equal(ms.objects[3].hp,3);assert.equal(ms.objects[3].action.fsm.value,0);assert.equal(ms.objects[3].alive,true);
assert.equal(J.plan(mixed).machines.length,3);
const only=D.demo().p;delete only.stateMachine;for(const t of only.entitySystem.types){t.machine=null;t.actions=[];}S.validate(only);assert.ok(X.files(only)['PlatformGame/entity_types.h']);assert.ok(!X.files(only)['PlatformGame/game_actions.h']);
const noGlobal=D.demo().p;delete noGlobal.stateMachine;S.validate(noGlobal);assert.ok(X.files(noGlobal)['PlatformGame/game_actions.h']);assert.ok(!X.files(noGlobal)['PlatformGame/state_machine.h']);
for(const compressed of [false,true]){
 const copy=structuredClone(p);R.setEnabled(copy,compressed);const f=X.files(copy);assert.ok(f['PlatformGame/game_actions.h']);assert.ok(f['PlatformGame/entity_types.h']);assert.match(f['PlatformGame/PlatformGame.ino'],/state.hostileShots/);assert.ok(!Object.keys(f).some(k=>k.endsWith('.nes')));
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
 std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.lives)<<','<<int(s.hp)<<','<<int(s.invulnerability)<<','<<s.score<<','<<int(s.remaining)<<','<<s.grounded<<','<<s.moving<<','<<s.won<<','<<s.over<<','<<s.tick<<','<<s.sceneTick<<','<<int(e.flags)<<','<<int(e.sound)<<','<<e.ruleCount<<','<<int(e.shots)<<','<<int(e.hits)<<','<<e.actionCount<<','<<e.stateChanges<<','<<int(e.enemyShots)<<','<<int(e.enemyHits)<<','<<int(e.spawns)<<','<<e.damageTaken<<','<<e.enemyDamage<<','<<e.entityDeaths;
 for(unsigned i=0;i<q.count;i++){const auto& a=s.objects[i];const auto& r=a.action;std::cout<<','<<int(a.hp)<<','<<a.x<<','<<a.y<<','<<a.alive<<','<<int(a.dir)<<','<<int(a.mode)<<','<<a.awake<<','<<a.vy<<','<<a.grounded<<','<<a.moving<<','<<a.age<<','<<int(a.pose)<<','<<a.poseTick<<','<<int(objectFrame(s,q,i))<<','<<r.fsm.value<<','<<r.fsm.age<<','<<r.entered<<','<<int(r.animBase)<<','<<int(r.animFrames)<<','<<int(r.animPeriod)<<','<<r.animAge;}
 for(auto& b:s.pulses)std::cout<<','<<b.x<<','<<b.y<<','<<int(b.dir)<<','<<int(b.ttl);
 for(auto& b:s.hostileShots)std::cout<<','<<b.x<<','<<b.y<<','<<int(b.dir)<<','<<int(b.speed)<<','<<int(b.ttl);
 std::cout<<'\n';
 }}
`.replace("<<'\n';","<<'\\n';"));
 const exe=path.join(temp,'test'),sources=[path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[]),test];
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',...sources,'-o',exe],{stdio:'inherit'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 for(const variant of [mixed,only,noGlobal]){
  const q=structuredClone(variant);R.setEnabled(q,compressed);const files=X.files(q);
  for(const [name,data] of Object.entries(files))fs.writeFileSync(path.join(temp,name),data);
  // Compile-only exercise of all generated headers/engine/sketch; runtime parity above.
  for(const src of [path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[])])cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++','-fsyntax-only',src],{stdio:'inherit'});
 }
 const zip=path.join(temp,'game.zip');fs.writeFileSync(zip,X.zip(copy));cp.execFileSync('python',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert "PlatformGame/game_actions.h" in z.namelist(); assert "PlatformGame/entity_types.h" in z.namelist(); assert not any(n.endswith(".nes") for n in z.namelist())',zip]);
 console.log('PASS '+(compressed?'compressed':'raw')+' '+states.length+' exact JS/C++ ticks — multi-FSM, independent HP, player protection, damage, death/reward and VGA shim');
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
