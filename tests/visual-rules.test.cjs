'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),V=require('../src/visual-rules.js');
const p=E.visualDemo().p,c=E.config(p);assert.ok(E.diagnose(p).ok);assert.equal(V.rules(p).length,18);
// Exercise the remaining action and condition codes in the same compiled fixture.
for(let i=0;i<2;i++){
 const r=(event,action,value,extra={})=>({...V.defaults(i),event,action,value,...extra});
 c.rules.push(r('enter','setVar',7,{slot:2}),r('tick','sound',1,{condition:'varEq',slot:2,test:7}),r('tick','mode',2,{condition:'scoreGe',test:25,target:1}),r('tick','mode',0,{condition:'modeEq',target:1,test:2}),r('tick','disable',0,{condition:'varLt',slot:3,test:1,target:2}),r('tick','enable',0,{condition:'livesLe',test:9,target:2}));
}
assert.ok(S.validate(p));const saved=S.load(S.serialize(p));assert.deepEqual(saved.p.platformer.rules,c.rules);assert.equal(saved.bytes,null);
for(const mutation of [r=>r.level=99,r=>r.target=99,r=>r.action='eval',r=>r.value=40000,r=>r.condition='bad',r=>r.event='bad',r=>r.once='yes']){
 const bad=structuredClone(p);mutation(bad.platformer.rules[0]);assert.throws(()=>S.validate(bad));
}
const malformed=structuredClone(p);malformed.platformer.rules=null;assert.throws(()=>S.validate(malformed));
const over=structuredClone(p);over.platformer.rules=Array(65).fill(c.rules[0]);assert.throws(()=>S.validate(over));
const custom=structuredClone(p);custom.platformer.code='// custom';assert.throws(()=>X.files(custom),/стандартный C\+\+/);
const refs=V.deleteObject(c.rules,0,1);assert.ok(refs.length<c.rules.length);assert.ok(refs.some(r=>r.level===0&&r.subject===2&&r.event==='trigger'));
let s=E.start(p),hits=0,shots=0,ruleRuns=0;const actions=[],states=[];
function move(input){
 actions.push((input.left?1:0)|(input.right?2:0)|(input.jump?4:0)|(input.fire?8:0));const e=E.step(p,s,input);hits+=e.hits;shots+=e.shots;ruleRuns+=e.ruleCount;
 const cam=E.camera(p,s),q=E.level(p,s.level);
 states.push([s.level,s.x,s.y,s.vy,s.lives,s.score,s.checkpoint,s.remaining,+s.grounded,+s.moving,+s.won,+s.over,s.tick,e.flags,e.sound,cam.x,cam.y,E.frame(c.sprite,c.frames,s.tick,c.animTicks,s.moving),...s.objects.flatMap((a,i)=>[a.x,a.y,+a.alive,a.dir,E.frame(q.objects[i].sprite,q.objects[i].frames,s.tick,c.animTicks)]),s.sceneTick,+s.gate,s.facing,e.ruleCount,e.lastRule,e.shots,e.hits,...s.vars,...s.ruleUsed.map(Number),...s.objects.map(a=>a.mode),...s.pulses.flatMap(b=>[b.x,b.y,b.dir,b.ttl])].join(','));
 return e;
}
for(let t=0;t<1800&&!s.won&&!s.over;t++){
 const input={right:true};const l=p.levels[s.level],q=E.level(p,s.level),enemy=s.objects[1],dx=enemy.x-s.x;
 if(enemy.alive&&dx>0&&dx<115&&s.grounded&&Math.abs(enemy.y-s.y)<5){input.right=false;input.fire=t%12===0;}
 if(s.grounded&&input.right){
  for(let dx=12;dx<=27;dx+=3)if(!E.solid(l,s.x+dx,s.y+1)){input.jump=true;break;}
  for(let i=0;i<q.objects.length;i++){const o=q.objects[i],a=s.objects[i];if(a.alive&&['enemy','hazard'].includes(o.type)&&a.x-s.x>0&&a.x-s.x<27)input.jump=true;}
 }
 move(input);
}
assert.ok(s.won);assert.equal(s.lives,5);assert.equal(s.score,90);assert.equal(hits,2);assert.ok(shots>=2&&ruleRuns>=18);
move({fire:true});actions.push(16);s=E.start(p);move({});
assert.equal(s.gate,false);assert.equal(s.vars[2],7);assert.equal(s.sceneTick,1);
for(let t=0;t<1000&&!s.over;t++)move({right:true});assert.ok(s.over);
const f=X.files(p),zip=X.zip(p);assert.match(f['PlatformGame/game_config.h'],/RULE_COUNT = 30/);assert.equal(JSON.parse(f['PlatformGame/project.nesvga.json']).romBase64,null);
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'platformer-'));
try{
 for(const [name,content] of Object.entries(f)){const dest=path.join(temp,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,content);}
 const dir=path.join(temp,'PlatformGame'),inc=path.join(temp,'include');fs.mkdirSync(inc);
 fs.writeFileSync(path.join(inc,'Arduino.h'),`#pragma once
#include <stdint.h>
#include <stddef.h>
#define PROGMEM
#define INPUT_PULLUP 2
#define LOW 0
struct SerialType { void begin(int){} void println(const char*){} int available(){return 0;} int read(){return 0;} };
extern SerialType Serial;
inline void delay(unsigned){} inline uint32_t millis(){return 0;} inline uint32_t micros(){return 0;}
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
#include <iostream>
#include "game_engine.h"
#include "game_config.h"
SerialType Serial;
void setup(); void loop();
int main(){
 setup();loop();using namespace Relay;
 State s;reset(s);
 const int commands[]={${actions.join(',')}};
 for(int cmd:commands){
  if(cmd==16){reset(s);continue;}
  auto e=step(s,{bool(cmd&1),bool(cmd&2),bool(cmd&4),bool(cmd&8)});auto cam=camera(s);
  std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.lives)<<','<<s.score<<','<<s.checkpoint<<','<<int(s.remaining)<<','<<s.grounded<<','<<s.moving<<','<<s.won<<','<<s.over<<','<<s.tick<<','<<int(e.flags)<<','<<int(e.sound)<<','<<cam.x<<','<<cam.y<<','<<int(frameAt(PLAYER_SPRITE,PLAYER_FRAMES,s.tick,s.moving));
  const SceneDef& q=scenes[s.level];
  for(int i=0;i<q.count;i++){const Actor& a=s.objects[i];const ObjectDef& o=q.objects[i];std::cout<<','<<a.x<<','<<a.y<<','<<a.alive<<','<<int(a.dir)<<','<<int(frameAt(o.sprite,o.frames,s.tick));}
  std::cout<<','<<s.sceneTick<<','<<s.gate<<','<<int(s.facing)<<','<<e.ruleCount<<','<<int(e.lastRule)<<','<<int(e.shots)<<','<<int(e.hits);
  for(auto v:s.vars)std::cout<<','<<v;
  for(auto u:s.ruleUsed)std::cout<<','<<u;
  for(int i=0;i<q.count;i++)std::cout<<','<<int(s.objects[i].mode);
  for(const auto& b:s.pulses)std::cout<<','<<b.x<<','<<b.y<<','<<int(b.dir)<<','<<int(b.ttl);
  std::cout<<std::endl;
 }
}
`);
 const exe=path.join(temp,'platformer-test');cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),test,'-o',exe],{stdio:'pipe'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 fs.writeFileSync(path.join(temp,'PlatformGame.zip'),zip);
 cp.execFileSync('python',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert len(z.namelist())==12',path.join(temp,'PlatformGame.zip')]);
 console.log('PASS: Visual Game Logic '+states.length+' JS/C++ full-state comparisons, rules, projectile hits, gate, variables, native adapter build, valid ZIP');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
