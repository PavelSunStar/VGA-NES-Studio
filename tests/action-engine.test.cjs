const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),D=require('../src/action-demo.js'),R=require('../src/runtime-loader.js'),J=E.actionEngine,O=E.objectEngine;
const {p,bytes}=D.demo();assert.equal(p.stateMachine.romSha256,crypto.createHash('sha256').update(bytes).digest('hex'));assert.equal(E.diagnose(p).ok,true);
assert.deepEqual(S.load(S.serialize(p)).p.actionEngine,p.actionEngine);
const invalid=(fn,re)=>{const q=structuredClone(p);fn(q);assert.throws(()=>S.validate(q),re);};
invalid(q=>q.stateMachine.machine=null,/автомат/);
invalid(q=>q.actionEngine.actions[0].state=999,/состояние/);
invalid(q=>q.platformer.levels[0].objects[2].required=true,/необязательным/);
invalid(q=>q.actionEngine.actions.find(a=>a.kind==='shot').b=7,/shot/);
invalid(q=>q.actionEngine.actions.find(a=>a.kind==='spawn').a=1,/spawn/);
invalid(q=>q.actionEngine.bindings.push(q.actionEngine.bindings[0]),/уникального/);
assert.throws(()=>O.assign(p,0,0,null),/FSM/);
const deleted=J.deleteObject(p.actionEngine,0,1);assert.equal(deleted.bindings.length,1);assert.equal(deleted.dormant[0].object,1);assert.equal(deleted.actions.find(a=>a.kind==='spawn').a,1);
const a=J.deleteObject(p.actionEngine,0,2);assert.equal(a.dormant.length,0);assert.ok(!a.actions.some(r=>r.kind==='spawn'));
const inputs=[],states=[];let s=E.start(p);
function record(mask=0,x=-1,y=-1,reset=false){
 inputs.push([mask,x,y,+reset]);if(reset)s=E.start(p);if(x>=0){s.x=x;s.y=y;s.vy=0;}
 const e=E.step(p,s,{left:!!(mask&1),right:!!(mask&2),jump:!!(mask&4),fire:!!(mask&8)}),q=E.level(p,s.level);
 states.push([s.level,s.x,s.y,s.vy,s.lives,s.score,+s.grounded,+s.moving,+s.won,+s.over,s.tick,s.sceneTick,e.flags,e.sound,e.ruleCount,e.shots,e.hits,e.actionCount,e.stateChanges,e.enemyShots,e.enemyHits,e.spawns,...s.objects.flatMap((a,i)=>[a.x,a.y,+a.alive,a.dir,a.mode,+a.awake,a.vy,+a.grounded,+a.moving,a.age,a.pose,a.poseTick,O.frame(q.objects[i],a,s,E.config(p).animTicks),a.action?.fsm.value||0,a.action?.fsm.age||0,+(a.action?.entered||false),a.action?.animBase||0,a.action?.animFrames||0,a.action?.animPeriod||0,a.action?.animAge||0]),...s.pulses.flatMap(b=>[b.x,b.y,b.dir,b.ttl]),...s.hostileShots.flatMap(b=>[b.x,b.y,b.dir,b.speed,b.ttl])].join(','));
 return e;
}
assert.equal(s.objects[2].alive,false);assert.equal(s.objects[1].awake,false);
let e=record(8);assert.equal(e.spawns,1);assert.equal(e.enemyShots,1);assert.equal(e.stateChanges,1);assert.equal(e.sound,1);assert.equal(s.objects[0].action.fsm.value,3);assert.equal(s.objects[1].action.fsm.age,0);
for(let i=0;i<40&&s.lives===3;i++)record();assert.equal(s.lives,2);assert.equal(s.objects[2].alive,false);assert.equal(s.objects[0].action.entered,false);
record(4,-1,-1,true);assert.ok(s.objects[0].vy<0);assert.equal(s.objects[0].action.fsm.value,2);
for(let i=0;i<10;i++)record();assert.equal(s.objects[0].action.fsm.value,0);
record(2);assert.equal(s.objects[0].action.fsm.value,1);assert.equal(O.frame(E.level(p,0).objects[0],s.objects[0],s,8),7);
record(3);assert.equal(s.objects[0].action.fsm.value,0);
let hits=record(8,130,146,true).hits;for(let i=0;i<12;i++)hits+=record().hits;assert.ok(hits>0);assert.equal(s.objects[0].alive,false);
record(2,400,146,true);assert.equal(s.objects[1].awake,true);assert.equal(s.objects[1].action.fsm.value,1);
const age=s.objects[1].action.fsm.age;record(8,34,146);assert.equal(s.objects[1].awake,false);assert.equal(s.objects[1].action.fsm.age,age);
record(0,34,146,true);
for(let i=0;i<240;i++)record((i%80<45?2:1)|(i%43===0?4:0)|(i%29===0?8:0));
const pool=structuredClone(p);pool.actionEngine.actions=[...Array.from({length:9},()=>({level:0,object:0,state:0,phase:'tick',condition:'always',kind:'shot',a:1,b:1,c:120}))];const ps=E.start(pool);assert.equal(E.step(pool,ps).enemyShots,8);assert.equal(E.step(pool,ps).enemyShots,0);
const wall=structuredClone(p);wall.levels[0].col[9*38+7]=1;const ws=E.start(wall);E.step(wall,ws,{fire:true});for(let i=0;i<40;i++)E.step(wall,ws);assert.equal(ws.lives,3);assert.equal(ws.hostileShots.filter(b=>b.ttl).length,0);
for(const compressed of [false,true]){
 const copy=structuredClone(p);R.setEnabled(copy,compressed);const f=X.files(copy);assert.ok(f['PlatformGame/game_actions.h']);assert.match(f['PlatformGame/PlatformGame.ino'],/state.hostileShots/);assert.ok(!Object.keys(f).some(k=>k.endsWith('.nes')));
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'action-engine-')),dir=path.join(temp,'PlatformGame'),inc=path.join(temp,'include');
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
 std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.lives)<<','<<s.score<<','<<s.grounded<<','<<s.moving<<','<<s.won<<','<<s.over<<','<<s.tick<<','<<s.sceneTick<<','<<int(e.flags)<<','<<int(e.sound)<<','<<e.ruleCount<<','<<int(e.shots)<<','<<int(e.hits)<<','<<e.actionCount<<','<<e.stateChanges<<','<<int(e.enemyShots)<<','<<int(e.enemyHits)<<','<<int(e.spawns);
 for(unsigned i=0;i<q.count;i++){const auto& a=s.objects[i];const auto& r=a.action;std::cout<<','<<a.x<<','<<a.y<<','<<a.alive<<','<<int(a.dir)<<','<<int(a.mode)<<','<<a.awake<<','<<a.vy<<','<<a.grounded<<','<<a.moving<<','<<a.age<<','<<int(a.pose)<<','<<a.poseTick<<','<<int(objectFrame(s,q,i))<<','<<r.fsm.value<<','<<r.fsm.age<<','<<r.entered<<','<<int(r.animBase)<<','<<int(r.animFrames)<<','<<int(r.animPeriod)<<','<<r.animAge;}
 for(auto& b:s.pulses)std::cout<<','<<b.x<<','<<b.y<<','<<int(b.dir)<<','<<int(b.ttl);
 for(auto& b:s.hostileShots)std::cout<<','<<b.x<<','<<b.y<<','<<int(b.dir)<<','<<int(b.speed)<<','<<int(b.ttl);
 std::cout<<'\n';
 }}
`.replace("<<'\n';","<<'\\n';"));
 const exe=path.join(temp,'test'),sources=[path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[]),test];
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',...sources,'-o',exe],{stdio:'inherit'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 const zip=path.join(temp,'game.zip');fs.writeFileSync(zip,X.zip(copy));cp.execFileSync('python',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert "PlatformGame/game_actions.h" in z.namelist(); assert not any(n.endswith(".nes") for n in z.namelist())',zip]);
 console.log('PASS '+(compressed?'compressed':'raw')+' '+states.length+' exact JS/C++ ticks — FSM, phases, spawn, projectile pool, damage, animation, screen and VGA shim');
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
