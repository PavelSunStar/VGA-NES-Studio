const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),D=require('../src/npc-demo.js'),R=require('../src/runtime-loader.js');
const {p}=D.demo(),N=E.npc,I=E.inventory;assert.equal(E.diagnose(p).ok,true);assert.deepEqual(S.load(S.serialize(p)).p.npcSystem,p.npcSystem);
const invalid=(mutate,re)=>{const v=structuredClone(p);mutate(v);assert.throws(()=>S.validate(v),re);};
invalid(v=>v.npcSystem.npcs[0].x=4,/NPC/);invalid(v=>v.npcSystem.nodes[0].choices[0].next=99,/ветка/);invalid(v=>v.npcSystem.nodes[3].choices[0].offer=2,/действие/);invalid(v=>v.npcSystem.quests[0].needAmount=99,/задание/);invalid(v=>v.npcSystem.nodes[0].text='Русский',/ASCII/);
let s=E.start(p);const states=[],inputs=[];
function record(mask=0,choice=-1,x=-1,y=-1,reset=false){
 inputs.push([mask,choice,x,y,+reset]);if(reset)s=E.start(p);if(x>=0){s.x=x;s.y=y;s.vy=0;}if(mask&64)E.loadProgress(p,s,I.encode(p,s));
 const e=E.step(p,s,{left:!!(mask&1),right:!!(mask&2),jump:!!(mask&4),fire:!!(mask&8),talk:!!(mask&16),choice});
 states.push([s.level,s.x,s.y,s.vy,s.hp,s.invulnerability,s.score,s.lives,s.remaining,+s.won,+s.over,s.tick,s.sceneTick,s.talkNPC,s.talkNode,e.flags,e.portal??-1,+!!e.portalBlocked,e.questChanged??-1,+!!e.trade,+!!e.dialogueBlocked,e.itemsGranted,e.itemsSpent,...s.progress.qty,...s.progress.flags,...s.progress.quests,...s.progress.world.visited,...s.progress.world.ticks,...s.progress.world.vars,...s.progress.world.gates,...s.progress.world.rules,...s.progress.world.events,new DataView(I.encode(p,s).buffer).getUint32(I.size(p)-4,true)].join(','));
 return e;
}
record(16);assert.equal(s.talkNode,0);let e=record(2,1);assert.equal(e.dialogueBlocked,true);assert.equal(s.tick,0);record(0,2);assert.equal(s.talkNode,4);record(0,0);assert.equal(s.talkNode,0);
e=record(0,0);assert.equal(e.questChanged,0);assert.equal(s.progress.quests[0],1);assert.equal(s.saved.x,3);record(0,0);assert.equal(s.talkNode,-1);
for(let k=0;k<220&&!(s.level===0&&s.progress.qty[0]);k++)record(2);assert.equal(s.level,0);assert.equal(s.progress.qty[0],1);
for(let k=0;k<10;k++)record(1);record(16);assert.equal(s.talkNode,0);e=record(0,1);assert.equal(e.questChanged,0);assert.equal(s.progress.quests[0],2);assert.equal(s.progress.qty[0],0);assert.equal(s.progress.qty[1],1);assert.equal(s.score,120);record(0,0);
assert.equal(s.progress.flags[2],1);const saved=I.encode(p,s);assert.equal(saved.length,2442);assert.deepEqual(I.decode(p,saved),s.saved);const bad=saved.slice();bad[32]^=1;
const semantic=saved.slice();semantic[semantic.length-5]=1;new DataView(semantic.buffer).setUint32(semantic.length-4,I.hash(semantic,semantic.length-4),true);assert.throws(()=>I.decode(p,semantic),/журнал/);
record(64);assert.equal(s.talkNode,-1);assert.equal(s.progress.quests[0],2);record(16);e=record(0,1);assert.equal(e.dialogueBlocked,true);assert.equal(s.score,120);record(16);
record(16,-1,194,146);assert.equal(s.talkNPC,1);e=record(0,0);assert.equal(e.trade,true);assert.equal(s.progress.qty[2],0);assert.equal(s.progress.qty[3],1);record(0,0);record(16);assert.equal(record(0,0).dialogueBlocked,true);record(16);
for(let k=0;k<120&&!s.won;k++)record(2);assert.equal(s.won,true);assert.equal(s.progress.qty[1],0);
const variant=structuredClone(p);variant.inventory.items[1].initial=1;const v=E.start(variant);v.progress.quests[0]=1;v.progress.qty[0]=1;E.step(variant,v,{talk:true});assert.equal(E.step(variant,v,{choice:1}).dialogueBlocked,true);assert.equal(v.progress.qty[0],1);assert.equal(v.progress.quests[0],1);
const bare=structuredClone(p);delete bare.worldGraph;S.validate(bare);assert.equal(I.size(bare),874);
for(const compressed of [false,true]){
 const copy=structuredClone(p);R.setEnabled(copy,compressed);const f=X.files(copy);assert.ok(f['PlatformGame/inventory.h']);assert.ok(f['PlatformGame/game_events.h']);assert.ok(f['PlatformGame/world_graph.h']);for(const name of ['npc','dialogues','quests'])assert.ok(f['PlatformGame/'+name+'.h']);assert.ok(f['PlatformGame/entity_types.h']);assert.match(f['PlatformGame/PlatformGame.ino'],/portalAllowed/);assert.ok(!Object.keys(f).some(k=>k.endsWith('.nes')));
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
#include <cassert>
#include "game_engine.h"
#include "game_config.h"
#include "levels.h"
#include "inventory.h"
#include "npc.h"
SerialType Serial;void setup();void loop();using namespace Relay;
int main(){
 setup();loop(); State s;reset(s);
 const uint8_t fixture[SAVE_BYTES]={${Array.from(saved).join(',')}},bad[SAVE_BYTES]={${Array.from(bad).join(',')}},semantic[SAVE_BYTES]={${Array.from(semantic).join(',')}};
 uint8_t check[SAVE_BYTES];assert(decodeProgress(s,fixture,sizeof(fixture)));assert(encodeProgress(s,check,sizeof(check)));
 for(unsigned i=0;i<SAVE_BYTES;++i){assert(check[i]==fixture[i]);}
 assert(!decodeProgress(s,bad,sizeof(bad)));assert(!decodeProgress(s,semantic,sizeof(semantic)));assert(s.level==0&&s.saved.x==3);
 reset(s);
 const int commands[][5]={${inputs.map(c=>'{'+c.join(',')+'}').join(',')}};
 for(const auto& cmd:commands){
 if(cmd[4]){reset(s);}
 if(cmd[2]>=0){s.x=cmd[2];s.y=cmd[3];s.vy=0;}
 if(cmd[0]&64){uint8_t b[SAVE_BYTES];assert(encodeProgress(s,b,sizeof(b)));assert(decodeProgress(s,b,sizeof(b)));}
 auto e=step(s,{bool(cmd[0]&1),bool(cmd[0]&2),bool(cmd[0]&4),bool(cmd[0]&8),bool(cmd[0]&16),int8_t(cmd[1])});
 std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.hp)<<','<<int(s.invulnerability)<<','<<s.score<<','<<int(s.lives)<<','<<int(s.remaining)<<','<<s.won<<','<<s.over<<','<<s.tick<<','<<s.sceneTick<<','<<s.talkNPC<<','<<s.talkNode<<','<<int(e.flags)<<','<<e.portal<<','<<e.portalBlocked<<','<<int(e.questChanged)<<','<<e.trade<<','<<e.dialogueBlocked<<','<<e.itemsGranted<<','<<e.itemsSpent;
 for(auto v:s.progress.qty)std::cout<<','<<int(v);
 for(auto v:s.progress.flags)std::cout<<','<<v;
 for(auto v:s.progress.quests)std::cout<<','<<int(v);
 for(auto v:s.progress.world.visited)std::cout<<','<<int(v);
 for(auto v:s.progress.world.ticks)std::cout<<','<<v;
 for(auto v:s.progress.world.vars)std::cout<<','<<v;
 for(auto v:s.progress.world.gates)std::cout<<','<<int(v);
 for(auto v:s.progress.world.rules)std::cout<<','<<int(v);
 for(auto v:s.progress.world.events)std::cout<<','<<int(v);
 uint8_t save[SAVE_BYTES];assert(encodeProgress(s,save,sizeof(save)));uint32_t sum=0;for(unsigned i=0;i<4;++i)sum|=uint32_t(save[SAVE_BYTES-4+i])<<(8*i);std::cout<<','<<sum<<'\\n';
 }}
`);
 const exe=path.join(temp,'test'),sources=[path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[]),test];
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',...sources,'-o',exe],{stdio:'inherit'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 fs.writeFileSync(path.join(inc,'Preferences.h'),'#pragma once\n#include <stddef.h>\nclass Preferences {public: bool begin(const char*,bool){return true;} void end(){} size_t putBytes(const char*,const void*,size_t n){return n;} size_t getBytesLength(const char*){return 0;} size_t getBytes(const char*,void*,size_t){return 0;}};\n');
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-DARDUINO_ARCH_ESP32','-I'+inc,'-I'+dir,'-x','c++','-fsyntax-only',path.join(dir,'PlatformGame.ino')],{stdio:'inherit'});
 // No-world and empty NPC configurations still compile against legacy level sequence.
 for(const variant of [bare,{...bare,npcSystem:N.fresh()}]){
  R.setEnabled(variant,compressed);
  for(const [k,v] of Object.entries(X.files(variant)))fs.writeFileSync(path.join(temp,k),v);
  for(const src of [path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[])])cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++','-fsyntax-only',src],{stdio:'inherit'});
 }

 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
console.log('NPC & quest: '+states.length+' ticks × raw/RLE, quest, trade, blocked rewards, checksum parity');
