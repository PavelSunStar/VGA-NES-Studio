const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),D=require('../src/inventory-demo.js'),R=require('../src/runtime-loader.js'),G=E.entitySystem,J=E.actionEngine,O=E.objectEngine;
const {p}=D.demo(),I=E.inventory,Q=E.eventSystem;assert.equal(E.diagnose(p).ok,true);assert.deepEqual(S.load(S.serialize(p)).p.inventory,p.inventory);
const invalid=(mutate,re)=>{const copy=structuredClone(p);mutate(copy);assert.throws(()=>S.validate(copy),re);};
invalid(q=>q.inventory.items[1].max=2,/предмет/);invalid(q=>q.inventory.pickups[0].object=0,/coin/);invalid(q=>q.inventory.locks[0].item=1,/ключ/);invalid(q=>q.inventory.checkpoints[0].object=6,/checkpoint/);
invalid(q=>q.eventSystem.rules[0].target=16,/действие/);
assert.equal(I.deleteObject(p.inventory,0,6).pickups.length,4);assert.equal(I.deleteDoor(p.inventory,0).locks.length,0);
const inputs=[],states=[];let s=E.start(p);
function record(mask=0,x=-1,y=-1,reset=false){
 inputs.push([mask,x,y,+reset]);if(reset)s=E.start(p);if(x>=0){s.x=x;s.y=y;s.vy=0;}if(mask&16)I.useHeal(p,s);if(mask&32)I.cycleWeapon(p,s);if(mask&64)E.loadProgress(p,s,I.encode(p,s));
 const e=E.step(p,s,{left:!!(mask&1),right:!!(mask&2),jump:!!(mask&4),fire:!!(mask&8)}),q=E.level(p,s.level);
 states.push([s.level,s.x,s.y,s.vy,s.lives,s.hp,s.invulnerability,s.score,s.remaining,+s.grounded,+s.moving,+s.won,+s.over,s.tick,s.sceneTick,e.flags,e.sound,e.ruleCount,e.shots,e.hits,e.actionCount,e.stateChanges,e.enemyShots,e.enemyHits,e.spawns,e.damageTaken,e.enemyDamage,e.entityDeaths,e.eventCount,e.doorsChanged,e.doorBlocked,e.lastEvent,e.itemsGranted,e.itemsSpent,e.unlocks,e.checkpointObject,s.progress.equipped,...s.progress.qty,...s.progress.flags,...s.progress.unlocked,...s.progress.retired,new DataView(I.encode(p,s).buffer).getUint32(I.SIZE-4,true),...s.eventDoors.map(Number),...s.vars,...s.objects.flatMap((a,i)=>[a.hp,a.x,a.y,+a.alive,a.dir,a.mode,+a.awake,a.vy,+a.grounded,+a.moving,a.age,a.pose,a.poseTick,O.frame(q.objects[i],a,s,E.config(p).animTicks),a.action?.fsm.value||0,a.action?.fsm.age||0,+(a.action?.entered||false),a.action?.animBase||0,a.action?.animFrames||0,a.action?.animPeriod||0,a.action?.animAge||0]),...s.pulses.flatMap(b=>[b.x,b.y,b.dir,b.ttl]),...s.hostileShots.flatMap(b=>[b.x,b.y,b.dir,b.speed,b.ttl])].join(','));
 return e;
}
assert.equal(E.tileAt(p,s,12,9),2);
let e=record(2,180,146);assert.equal(s.x,180);assert.equal(s.eventDoors[0],false);
e=record(0,50,146);assert.equal(e.itemsGranted,1);assert.equal(s.progress.qty[0],1);
record(0,66,146);assert.equal(s.progress.flags[0],1);assert.equal(s.progress.qty[3],1);
record(0,98,146);assert.equal(s.progress.equipped,1);assert.equal(I.damage(p,s),3);assert.equal(s.progress.flags[1],1);
record(0,130,146);assert.equal(s.progress.qty[2],1);
e=record(2,180,146);assert.equal(s.x,183);assert.equal(e.unlocks,1);assert.equal(e.itemsSpent,1);assert.equal(s.progress.qty[0],0);assert.equal(s.eventDoors[0],true);
e=record(8,244,146);assert.equal(e.entityDeaths,1);
e=record(0,226,146);assert.equal(e.checkpointObject,9);assert.equal(s.saved.x,14);assert.equal(s.progress.flags[2],1);assert.equal(s.progress.qty[3],0);
const saved=I.encode(p,s);assert.equal(saved.length,842);assert.deepEqual(I.decode(p,saved),s.saved);
const broken=saved.slice();broken[40]^=1;assert.throws(()=>I.decode(p,broken),/сумма/);const other=structuredClone(p);other.inventory.items[0].max=4;assert.throws(()=>I.decode(other,saved),/другой версии/);
const forged=saved.slice();forged[22]=255;new DataView(forged.buffer).setUint32(I.SIZE-4,I.hash(forged,I.SIZE-4),true);assert.throws(()=>I.decode(p,forged),/количества/);
e=record(0,34,300);assert.equal(s.lives,2);assert.equal(s.x,226);assert.equal(s.eventDoors[0],true);assert.equal(s.objects[0].alive,false);assert.equal(s.objects[6].alive,false);
record(64,50,146);assert.equal(s.x,226);assert.equal(s.saved.lives,2);
record(0,594,146);assert.equal(s.level,1);assert.equal(s.progress.equipped,1);assert.equal(s.progress.flags[2],1);
record(0,82,146);assert.equal(s.progress.qty[2],2);
record(64);assert.equal(s.progress.qty[2],1);assert.equal(s.x,34);
record(0,34,146,true);
for(let i=0;i<235;i++)record((i%100<85?2:1)|(i%39===0?4:0)|(i%7===0?8:0)|(i%57===0?16:0)|(i%29===0?32:0));
const count=states.length;
// Locked door cannot be opened by generic rule; stack overflow and nonconsuming keys.
const variant=structuredClone(p);const open={level:0,event:'timer',subject:-1,period:1,condition:'always',slot:0,test:0,action:'openDoor',target:0,value:0,once:true};
variant.eventSystem.rules.push(open);variant.inventory.items[0].initial=3;variant.inventory.locks[0].consume=false;S.validate(variant);
const vs=E.start(variant);let ve=E.step(variant,vs);assert.equal(ve.doorBlocked,1);assert.equal(vs.eventDoors[0],false);assert.equal(vs.eventUsed.at(-1),false);
vs.x=50;vs.y=146;E.step(variant,vs);assert.equal(vs.objects[6].alive,true);assert.equal(vs.progress.qty[0],3);
vs.x=180;vs.y=146;ve=E.step(variant,vs,{right:true});assert.equal(ve.unlocks,1);assert.equal(vs.progress.qty[0],3);
ve=E.step(variant,vs);assert.equal(vs.eventUsed.at(-1),true);
assert.equal(I.change(variant,vs,2,1),true);vs.hp=1;assert.equal(I.useHeal(variant,vs,2),true);assert.equal(vs.hp,3);assert.equal(vs.progress.qty[2],0);

for(const compressed of [false,true]){
 const copy=structuredClone(p);R.setEnabled(copy,compressed);const f=X.files(copy);assert.ok(f['PlatformGame/inventory.h']);assert.ok(f['PlatformGame/game_events.h']);assert.ok(f['PlatformGame/game_actions.h']);assert.ok(f['PlatformGame/entity_types.h']);assert.match(f['PlatformGame/PlatformGame.ino'],/state.hostileShots/);assert.ok(!Object.keys(f).some(k=>k.endsWith('.nes')));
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
#include "inventory.h"
#include <cassert>
SerialType Serial;
void setup();void loop();
using namespace Relay;
int main(){
 setup();loop(); State s;reset(s);
 const uint8_t fixture[SAVE_BYTES]={${Array.from(saved).join(',')}};
 uint8_t check[SAVE_BYTES];
 assert(decodeProgress(s,fixture,sizeof(fixture)));assert(encodeProgress(s,check,sizeof(check)));
 for(unsigned i=0;i<SAVE_BYTES;++i)assert(check[i]==fixture[i]);
 const uint8_t bad[SAVE_BYTES]={${Array.from(broken).join(',')}},semantic[SAVE_BYTES]={${Array.from(forged).join(',')}};
 assert(!decodeProgress(s,bad,sizeof(bad)));assert(!decodeProgress(s,semantic,sizeof(semantic)));assert(s.x==226&&s.saved.x==14);
 reset(s);
 const int commands[][4]={${inputs.map(c=>'{'+c.join(',')+'}').join(',')}};
 for(const auto& cmd:commands){
 if(cmd[3])reset(s);
 if(cmd[1]>=0){s.x=cmd[1];s.y=cmd[2];s.vy=0;}
 if(cmd[0]&16)useHeal(s);
 if(cmd[0]&32)cycleWeapon(s);
 if(cmd[0]&64){uint8_t b[SAVE_BYTES];assert(encodeProgress(s,b,sizeof(b)));assert(decodeProgress(s,b,sizeof(b)));}
 auto e=step(s,{bool(cmd[0]&1),bool(cmd[0]&2),bool(cmd[0]&4),bool(cmd[0]&8)});
 const SceneDef& q=${compressed?'runtimeScene()':'scenes[s.level]'};
 std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.lives)<<','<<int(s.hp)<<','<<int(s.invulnerability)<<','<<s.score<<','<<int(s.remaining)<<','<<s.grounded<<','<<s.moving<<','<<s.won<<','<<s.over<<','<<s.tick<<','<<s.sceneTick<<','<<int(e.flags)<<','<<int(e.sound)<<','<<e.ruleCount<<','<<int(e.shots)<<','<<int(e.hits)<<','<<e.actionCount<<','<<e.stateChanges<<','<<int(e.enemyShots)<<','<<int(e.enemyHits)<<','<<int(e.spawns)<<','<<e.damageTaken<<','<<e.enemyDamage<<','<<e.entityDeaths<<','<<e.eventCount<<','<<e.doorsChanged<<','<<e.doorBlocked<<','<<e.lastEvent<<','<<e.itemsGranted<<','<<e.itemsSpent<<','<<int(e.unlocks)<<','<<int(e.checkpointObject)<<','<<int(s.progress.equipped);for(auto v:s.progress.qty)std::cout<<','<<int(v);for(auto v:s.progress.flags)std::cout<<','<<v;for(auto v:s.progress.unlocked)std::cout<<','<<int(v);for(auto v:s.progress.retired)std::cout<<','<<int(v);uint8_t save[SAVE_BYTES];assert(encodeProgress(s,save,sizeof(save)));uint32_t sum=0;for(unsigned i=0;i<4;++i)sum|=uint32_t(save[SAVE_BYTES-4+i])<<(8*i);std::cout<<','<<sum<<','<<s.eventDoors[0];for(auto v:s.vars)std::cout<<','<<v;
 for(unsigned i=0;i<q.count;i++){const auto& a=s.objects[i];const auto& r=a.action;std::cout<<','<<int(a.hp)<<','<<a.x<<','<<a.y<<','<<a.alive<<','<<int(a.dir)<<','<<int(a.mode)<<','<<a.awake<<','<<a.vy<<','<<a.grounded<<','<<a.moving<<','<<a.age<<','<<int(a.pose)<<','<<a.poseTick<<','<<int(objectFrame(s,q,i))<<','<<r.fsm.value<<','<<r.fsm.age<<','<<r.entered<<','<<int(r.animBase)<<','<<int(r.animFrames)<<','<<int(r.animPeriod)<<','<<r.animAge;}
 for(auto& b:s.pulses)std::cout<<','<<b.x<<','<<b.y<<','<<int(b.dir)<<','<<int(b.ttl);
 for(auto& b:s.hostileShots)std::cout<<','<<b.x<<','<<b.y<<','<<int(b.dir)<<','<<int(b.speed)<<','<<int(b.ttl);
 std::cout<<'\n';
 }}
`.replace("<<'\n';","<<'\\n';"));
 const exe=path.join(temp,'test'),sources=[path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[]),test];
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',...sources,'-o',exe],{stdio:'inherit'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 // Compile the ESP32-only Preferences branch with an API shim; the codec is compared above.
 fs.writeFileSync(path.join(inc,'Preferences.h'),'#pragma once\n#include <stddef.h>\nclass Preferences {public: bool begin(const char*,bool){return true;} void end(){} size_t putBytes(const char*,const void*,size_t n){return n;} size_t getBytesLength(const char*){return 0;} size_t getBytes(const char*,void*,size_t){return 0;}};\n');
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-DARDUINO_ARCH_ESP32','-I'+inc,'-I'+dir,'-x','c++','-fsyntax-only',path.join(dir,'PlatformGame.ino')],{stdio:'inherit'});
 // Empty inventory configuration without any actor FSM is supported.
 const basic=E.demo().p;basic.entitySystem=G.fresh();basic.eventSystem=Q.fresh();basic.inventory=I.fresh();R.setEnabled(basic,compressed);
 for(const [k,v] of Object.entries(X.files(basic)))fs.writeFileSync(path.join(temp,k),v);
 for(const src of [path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[])])cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++','-fsyntax-only',src],{stdio:'inherit'});
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
console.log('Game inventory: '+count+' deterministic ticks × raw/RLE, checkpoint checksum parity and native Preferences branch');
