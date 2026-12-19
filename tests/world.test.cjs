const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),D=require('../src/world-demo.js'),R=require('../src/runtime-loader.js');
const {p}=D.demo(),I=E.inventory,W=E.world;
assert.equal(E.diagnose(p).ok,true);assert.deepEqual(S.load(S.serialize(p)).p.worldGraph,p.worldGraph);assert.deepEqual(W.diagnostics(p),{reachable:[0,1,2],unreachable:[],finish:true});
const invalid=(mutate,re)=>{const v=structuredClone(p);mutate(v);assert.throws(()=>S.validate(v),re);};
invalid(v=>v.worldGraph.portals[0].tx=16,/прибытия/);
invalid(v=>v.worldGraph.portals[0].ty=10,/прибытия/);
invalid(v=>v.worldGraph.portals.push({...v.worldGraph.portals[0]}),/два портала/);
invalid(v=>v.worldGraph.portals[2].slot=31,/условие/);
invalid(v=>v.worldGraph.portals[0].consume=true,/расход/);
let s=E.start(p);const states=[],inputs=[];
function record(mask=0,x=-1,y=-1,reset=false){
 inputs.push([mask,x,y,+reset]);if(reset)s=E.start(p);if(x>=0){s.x=x;s.y=y;s.vy=0;}if(mask&64)E.loadProgress(p,s,I.encode(p,s));
 const e=E.step(p,s,{left:!!(mask&1),right:!!(mask&2),jump:!!(mask&4),fire:!!(mask&8)});
 states.push([s.level,s.x,s.y,s.vy,s.hp,s.invulnerability,s.score,s.lives,s.remaining,+s.gate,+s.won,+s.over,s.tick,s.sceneTick,e.flags,e.sound,e.portal??-1,+!!e.portalBlocked,e.itemsGranted,e.itemsSpent,...s.progress.qty,...s.progress.flags,...s.progress.world.visited,...s.progress.world.ticks,...s.progress.world.vars,...s.progress.world.gates,...s.progress.world.rules,...s.progress.world.events,...s.vars,new DataView(I.encode(p,s).buffer).getUint32(I.size(p)-4,true)].join(','));
 return e;
}
let e=record(0,242,146);assert.equal(e.portalBlocked,true);assert.equal(s.level,0);
record(0,-1,-1,true);for(let k=0;k<29;k++)record(2);assert.equal(s.level,1);assert.equal(s.saved.x,2);
for(let k=0;k<71;k++)record(2);assert.equal(s.level,0);assert.equal(s.vars[0],5);assert.equal(s.progress.qty[0],1);assert.equal(s.progress.flags[0],1);assert.equal(s.objects[0].alive,false);
const saved=I.encode(p,s);assert.equal(saved.length,2410);assert.deepEqual(I.decode(p,saved),s.saved);
const forged=saved.slice();forged[838+3]=1;new DataView(forged.buffer).setUint32(forged.length-4,I.hash(forged,forged.length-4),true);assert.throws(()=>I.decode(p,forged),/комнат/);
const broken=saved.slice();broken[40]^=1;assert.throws(()=>I.decode(p,broken),/сумма/);
for(let k=0;k<23;k++)record(2);assert.equal(s.level,2);assert.equal(s.progress.qty[0],0);
record(0,275,146);assert.equal(s.won,false);assert.equal(s.level,2);
record(0,18,146);assert.equal(s.level,0);assert.equal(s.vars[0],5);
record(0,34,300);assert.equal(s.level,0);assert.equal(s.saved.x,13);assert.equal(s.lives,2);assert.equal(s.progress.qty[0],0);
record(64);assert.equal(s.saved.x,13);
record(0,130,146);assert.equal(s.level,1);assert.equal(s.vars[0],7);assert.equal(s.objects[0].alive,false);assert.equal(s.objects[1].alive,false);
record(0,258,146);assert.equal(s.level,0);assert.equal(s.vars[0],5);assert.equal(s.progress.qty[0],0);
record(0,-1,-1,true);for(let k=0;k<220;k++)record(2);assert.equal(s.won,true);assert.equal(s.saved.x,11);
record(64);assert.equal(s.won,false);assert.equal(s.level,2);assert.equal(s.progress.flags[1],1);
// The old project fingerprint remains byte-compatible without a graph.
const legacy=require('../src/inventory-demo.js').demo().p;assert.equal(I.size(legacy),842);
const variant=structuredClone(p);variant.worldGraph.start=1;variant.worldGraph.portals.push({from:1,x:13,y:9,to:1,tx:10,ty:9,condition:'clear',slot:0,value:0,consume:false});
S.validate(variant);const vs=E.start(variant);assert.equal(vs.level,1);vs.x=210;vs.y=146;vs.gate=false;let ve=E.step(variant,vs);assert.equal(ve.portalBlocked,true);
vs.gate=true;ve=E.step(variant,vs);assert.equal(ve.portal,5);assert.equal(vs.x,162);assert.equal(vs.level,1);assert.equal(vs.vars[0],7);assert.equal(I.decode(variant,I.encode(variant,vs)).x,10);
const nonconsume=structuredClone(p);nonconsume.worldGraph.portals[2].consume=false;nonconsume.inventory.items[0].initial=1;S.validate(nonconsume);const ns=E.start(nonconsume);ns.x=242;ns.y=146;E.step(nonconsume,ns);assert.equal(ns.level,2);assert.equal(ns.progress.qty[0],1);
for(const compressed of [false,true]){
 const copy=structuredClone(p);R.setEnabled(copy,compressed);const f=X.files(copy);assert.ok(f['PlatformGame/inventory.h']);assert.ok(f['PlatformGame/game_events.h']);assert.ok(f['PlatformGame/world_graph.h']);assert.ok(f['PlatformGame/entity_types.h']);assert.match(f['PlatformGame/PlatformGame.ino'],/portalAllowed/);assert.ok(!Object.keys(f).some(k=>k.endsWith('.nes')));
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
#include "world_graph.h"
SerialType Serial;void setup();void loop();using namespace Relay;
int main(){
 setup();loop(); State s;reset(s);
 const uint8_t fixture[SAVE_BYTES]={${Array.from(saved).join(',')}},bad[SAVE_BYTES]={${Array.from(broken).join(',')}},semantic[SAVE_BYTES]={${Array.from(forged).join(',')}};
 uint8_t check[SAVE_BYTES];assert(decodeProgress(s,fixture,sizeof(fixture)));assert(encodeProgress(s,check,sizeof(check)));
 for(unsigned i=0;i<SAVE_BYTES;++i){assert(check[i]==fixture[i]);}\n assert(!decodeProgress(s,bad,sizeof(bad)));assert(!decodeProgress(s,semantic,sizeof(semantic)));assert(s.level==0&&s.saved.x==10);
 reset(s);
 const int commands[][4]={${inputs.map(c=>'{'+c.join(',')+'}').join(',')}};
 for(const auto& cmd:commands){
 if(cmd[3]){reset(s);}\n if(cmd[1]>=0){s.x=cmd[1];s.y=cmd[2];s.vy=0;}
 if(cmd[0]&64){uint8_t b[SAVE_BYTES];assert(encodeProgress(s,b,sizeof(b)));assert(decodeProgress(s,b,sizeof(b)));}
 auto e=step(s,{bool(cmd[0]&1),bool(cmd[0]&2),bool(cmd[0]&4),bool(cmd[0]&8)});
 std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.hp)<<','<<int(s.invulnerability)<<','<<s.score<<','<<int(s.lives)<<','<<int(s.remaining)<<','<<s.gate<<','<<s.won<<','<<s.over<<','<<s.tick<<','<<s.sceneTick<<','<<int(e.flags)<<','<<int(e.sound)<<','<<e.portal<<','<<e.portalBlocked<<','<<e.itemsGranted<<','<<e.itemsSpent;
 for(auto v:s.progress.qty)std::cout<<','<<int(v);
 for(auto v:s.progress.flags)std::cout<<','<<v;
 for(auto v:s.progress.world.visited)std::cout<<','<<int(v);
 for(auto v:s.progress.world.ticks)std::cout<<','<<v;
 for(auto v:s.progress.world.vars)std::cout<<','<<v;
 for(auto v:s.progress.world.gates)std::cout<<','<<int(v);
 for(auto v:s.progress.world.rules)std::cout<<','<<int(v);
 for(auto v:s.progress.world.events)std::cout<<','<<int(v);
 for(auto v:s.vars)std::cout<<','<<v;
 uint8_t save[SAVE_BYTES];assert(encodeProgress(s,save,sizeof(save)));uint32_t sum=0;for(unsigned i=0;i<4;++i)sum|=uint32_t(save[SAVE_BYTES-4+i])<<(8*i);std::cout<<','<<sum<<'\\n';
 }}
`);
 const exe=path.join(temp,'test'),sources=[path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[]),test];
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',...sources,'-o',exe],{stdio:'inherit'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 fs.writeFileSync(path.join(inc,'Preferences.h'),'#pragma once\n#include <stddef.h>\nclass Preferences {public: bool begin(const char*,bool){return true;} void end(){} size_t putBytes(const char*,const void*,size_t n){return n;} size_t getBytesLength(const char*){return 0;} size_t getBytes(const char*,void*,size_t){return 0;}};\n');
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-DARDUINO_ARCH_ESP32','-I'+inc,'-I'+dir,'-x','c++','-fsyntax-only',path.join(dir,'PlatformGame.ino')],{stdio:'inherit'});
 // Validate world graph with typed enemies, action machine, and key doors (compile-only).
 const rich=structuredClone(legacy);rich.worldGraph={version:1,start:1,portals:[{from:0,x:14,y:9,to:1,tx:2,ty:9,condition:'always',slot:0,value:0,consume:false},{from:1,x:21,y:9,to:0,tx:10,ty:9,condition:'always',slot:0,value:0,consume:false}]};R.setEnabled(rich,compressed);S.validate(rich);
 for(const [k,v] of Object.entries(X.files(rich)))fs.writeFileSync(path.join(temp,k),v);
 for(const src of [path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[])])cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++','-fsyntax-only',src],{stdio:'inherit'});

 // Compile the ESP32-only Preferences branch with an API shim; the codec is compared above.
 fs.writeFileSync(path.join(inc,'Preferences.h'),'#pragma once\n#include <stddef.h>\nclass Preferences {public: bool begin(const char*,bool){return true;} void end(){} size_t putBytes(const char*,const void*,size_t n){return n;} size_t getBytesLength(const char*){return 0;} size_t getBytes(const char*,void*,size_t){return 0;}};\n');
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-DARDUINO_ARCH_ESP32','-I'+inc,'-I'+dir,'-x','c++','-fsyntax-only',path.join(dir,'PlatformGame.ino')],{stdio:'inherit'});
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
console.log('World graph: '+states.length+' ticks × raw/RLE; return, consumed key, room state, checkpoint byte parity, finish');
