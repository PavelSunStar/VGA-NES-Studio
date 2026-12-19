'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process'),S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js');
const R=require('../src/runtime-loader.js'),K=require('../src/native-kernels.js');
const p=E.demo().p,c=E.config(p),d=E.diagnose(p);
assert.ok(d.ok,d.issues.join('; '));assert.equal(d.objects,8);
const saved=S.load(S.serialize(p));assert.deepEqual(saved.p.platformer,c);assert.equal(saved.bytes,null);
const bad=structuredClone(p);bad.platformer.levels[0].sx=127;assert.equal(E.diagnose(bad).ok,false);assert.throws(()=>X.files(bad));
const invalid=structuredClone(p);invalid.platformer.frames=8;assert.throws(()=>S.validate(invalid));
const map=S.level('Wall',4,4);map.col[2*4+2]=1;assert.equal(E.solid(map,20,34),false);assert.equal(E.solid(map,21,34),true);assert.equal(E.solid(map,0,64),false);assert.equal(E.solid(map,-1,0),true);
let s=E.start(p),flags=0;const actions=[],states=[];
function move(input){
 actions.push((input.left?1:0)|(input.right?2:0)|(input.jump?4:0));const e=E.step(p,s,input);flags|=e.flags;
 const cam=E.camera(p,s),q=E.level(p,s.level);
 states.push([s.level,s.x,s.y,s.vy,s.lives,s.score,s.checkpoint,s.remaining,+s.grounded,+s.moving,+s.won,+s.over,s.tick,e.flags,e.sound,cam.x,cam.y,E.frame(c.sprite,c.frames,s.tick,c.animTicks,s.moving),...s.objects.flatMap((a,i)=>[a.x,a.y,+a.alive,a.dir,E.frame(q.objects[i].sprite,q.objects[i].frames,s.tick,c.animTicks)])].join(','));
}
for(let t=0;t<1000&&!s.won&&!s.over;t++){
 let jump=false;
 if(s.grounded){const l=p.levels[s.level],q=E.level(p,s.level);
 for(let dx=12;dx<=27;dx+=3)if(!E.solid(l,s.x+dx,s.y+1)){jump=true;break;}
 for(let i=0;i<q.objects.length;i++){const o=q.objects[i],a=s.objects[i];if(a.alive&&['enemy','hazard'].includes(o.type)&&a.x-s.x>0&&a.x-s.x<27)jump=true;}}
 move({right:true,jump});
}
assert.ok(s.won);assert.equal(s.lives,3);assert.equal(s.score,20);assert.equal(s.tick,400);
assert.equal(flags,1|2|4|16|32);move({left:true});assert.equal(s.tick,400);
actions.push(8);s=E.start(p);flags=0;
for(let t=0;t<1000&&!s.over;t++)move({right:true});
assert.ok(s.over);assert.equal(s.lives,0);assert.ok(flags&E.EVENTS.hurt);assert.ok(flags&E.EVENTS.over);
move({jump:true});
R.setEnabled(p,true);
const auto=R.plan(p,S,E);assert.equal(auto.stats.rawBytes,2548);assert.equal(auto.stats.encodedBytes,88);assert.equal(auto.stats.activeMapBuffersBytes,1408);assert.equal(auto.stats.activeObjectSlots,4);assert.equal(auto.stats.framebufferEstimate,153600);
const ir={schema:'nes-vga-native-kernel-v1',kind:'rle-cv0',name:'nes_demo_map',outputCount:p.levels[0].map.length};
K.saveEntry(p,{ir,input:K.encodeMap(p.levels[0].map,ir.kind),origin:null});
R.setChoice(p,0,{map:'library',collision:'rle-cv0',kernel:ir.name});
R.setChoice(p,1,{map:'rle-vc',collision:'copy',kernel:null});
const report=R.plan(p,S,E);assert.ok(report.ok,report.issues.join('; '));assert.equal(report.rows[0].map.kernel.name,ir.name);
assert.deepEqual(S.load(S.serialize(p)).p.runtimeLoader,p.runtimeLoader);
const stale=structuredClone(p);stale.levels[0].map[0]=(stale.levels[0].map[0]+1)%p.tiles.length;assert.equal(R.plan(stale,S,E).ok,false);assert.throws(()=>X.files(stale),/не совпадает/);
const missing=structuredClone(p);missing.nativeKernels=[];assert.equal(R.plan(missing,S,E).ok,false);
const custom=structuredClone(p);custom.platformer.code='// custom';assert.throws(()=>X.files(custom),/стандартный/);R.setEnabled(custom,false);assert.equal(X.files(custom)['PlatformGame/game_engine.cpp'],'// custom');
assert.throws(()=>R.setChoice(p,3,{map:'auto',collision:'auto',kernel:null}));
const f=X.files(p),zip=X.zip(p);assert.equal(Object.keys(f).length,15);assert.ok(!f['PlatformGame/game_config.h'].includes('static const SceneDef scenes'));assert.ok(f['PlatformGame/runtime_levels.cpp'].includes('NESVGA::kernel_0::nes_demo_map'));assert.ok(!f['PlatformGame/PlatformGame.ino'].includes('static uint8_t activeMap'));assert.ok(!Object.keys(f).some(x=>x.endsWith('.nes')));assert.equal(JSON.parse(f['PlatformGame/project.nesvga.json']).romBase64,null);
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
#include <cassert>
#include "levels.h"
#include "game_engine.h"
#include "game_config.h"
SerialType Serial;
void setup(); void loop();
int main(){
 setup();loop();using namespace Relay;
 const auto mem=runtimeMemory();assert(mem.mapBuffers==1408);assert(mem.objectBuffer==4*sizeof(ObjectDef));assert(mem.state==sizeof(State));
 assert(loadRuntimeLevel(0));auto ptr=runtimeLevel().map;auto col=runtimeLevel().collision;
 ${p.levels.map((l,i)=>`{assert(loadRuntimeLevel(${i}));const auto& l=runtimeLevel();assert(l.map==ptr&&l.collision==col);assert(l.w==${l.w}&&l.h==${l.h});const uint8_t m[]={${l.map}},c[]={${l.col}};for(size_t j=0;j<sizeof m;j++){assert(l.map[j]==m[j]);assert(l.collision[j]==c[j]);}assert(runtimeScene().count==${E.level(p,i).objects.length});}`).join('\n')}
 assert(!loadRuntimeLevel(255));assert(runtimeLevel().map==nullptr);assert(!runtimeReady(0));assert(loadRuntimeLevel(0));
 uint8_t dst[]={0xcd,0xcd,0xcd,0xcd};const uint8_t good[]={4,7,0},zero[]={0,7},over[]={5,7},shortInput[]={4},extra[]={4,7,0,1},reverse[]={7,4},raw[]={1,2,3,4};
 const Stream bad[]={{zero,2,4,CountValue,nullptr},{over,2,4,CountValue,nullptr},{shortInput,1,4,CountValue,nullptr},{extra,4,4,CountValueZero,nullptr},{good,2,4,CountValueZero,nullptr},{good,3,3,CountValueZero,nullptr},{raw,3,4,Raw,nullptr},{raw,4,4,Codec(99),nullptr},{nullptr,4,4,Raw,nullptr},{raw,4,4,BoundKernel,nullptr}};
 for(const auto& b:bad){assert(!decodeStream(b,dst,4));for(auto v:dst)assert(v==0xcd);}
 assert(decodeStream({good,3,4,CountValueZero,nullptr},dst,4));for(auto v:dst)assert(v==7);
 assert(decodeStream({reverse,2,4,ValueCount,nullptr},dst,4));for(auto v:dst)assert(v==7);
 assert(decodeStream({raw,4,4,Raw,nullptr},dst,4));for(unsigned i=0;i<4;i++)assert(dst[i]==raw[i]);
 State s;reset(s);
 const int commands[]={${actions.join(',')}};
 for(int cmd:commands){
  if(cmd==8){reset(s);continue;}
  auto e=step(s,{bool(cmd&1),bool(cmd&2),bool(cmd&4)});auto cam=camera(s);
  std::cout<<int(s.level)<<','<<s.x<<','<<s.y<<','<<s.vy<<','<<int(s.lives)<<','<<s.score<<','<<s.checkpoint<<','<<int(s.remaining)<<','<<s.grounded<<','<<s.moving<<','<<s.won<<','<<s.over<<','<<s.tick<<','<<int(e.flags)<<','<<int(e.sound)<<','<<cam.x<<','<<cam.y<<','<<int(frameAt(PLAYER_SPRITE,PLAYER_FRAMES,s.tick,s.moving));
  const SceneDef& q=runtimeScene();assert(runtimeReady(s.level));
  for(int i=0;i<q.count;i++){const Actor& a=s.objects[i];const ObjectDef& o=q.objects[i];std::cout<<','<<a.x<<','<<a.y<<','<<a.alive<<','<<int(a.dir)<<','<<int(frameAt(o.sprite,o.frames,s.tick));}
  std::cout<<std::endl;
 }
}
`);
 const exe=path.join(temp,'platformer-test');cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',path.join(dir,'PlatformGame.ino'),path.join(dir,'game_engine.cpp'),path.join(dir,'runtime_levels.cpp'),test,'-o',exe],{stdio:'pipe'});
 assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),states);
 fs.writeFileSync(path.join(temp,'PlatformGame.zip'),zip);
 cp.execFileSync('python',['-c','import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert len(z.namelist())==15',path.join(temp,'PlatformGame.zip')]);
 console.log('Runtime Loader: active buffers reused, bound map kernel and all codecs, malformed-stream refusal, two levels, '+states.length+' JS/C++ state comparisons, all seven event flags, VGA API shim, valid ZIP, no ROM');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
