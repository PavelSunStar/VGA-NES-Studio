const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const S=require('../src/studio-core.js'),E=require('../src/platformer-core.js'),X=require('../src/platformer-export.js'),D=require('../src/gui-demo.js'),R=require('../src/runtime-loader.js'),G=E.gui;
const {p}=D.demo();assert.equal(E.diagnose(p).ok,true);assert.deepEqual(S.load(S.serialize(p)).p.gui,p.gui);
const m=G.start(p);assert.equal(m.screen,'title');
G.command(p,m,'down');G.command(p,m,'ok');assert.equal(m.screen,'levels');G.command(p,m,'down');assert.deepEqual(G.command(p,m,'ok'),{start:1});const s=E.start(p,1);assert.equal(s.level,1);
G.command(p,m,'back',s);assert.equal(m.screen,'pause');G.command(p,m,'down',s);G.command(p,m,'ok',s);assert.equal(m.screen,'inventory');G.command(p,m,'back',s);assert.equal(m.screen,'pause');G.command(p,m,'ok',s);assert.equal(m.screen,'game');s.won=true;G.sync(m,s);assert.equal(m.screen,'win');assert.deepEqual(G.command(p,m,'ok',s),{start:1});
assert.ok(G.font.chars.includes('Ё'));assert.equal(G.font.normalize('Привет'),'ПРИВЕТ');
const bad=structuredClone(p);bad.gui.glyphs.A=[32];assert.throws(()=>S.validate(bad),/GUI/);
const old=structuredClone(p);delete old.gui;assert.equal(E.inventory.fingerprint(p),E.inventory.fingerprint(old));assert.ok(!X.files(old)['PlatformGame/gui.h']);
const calls=[];const ctx={fillRect:(...a)=>calls.push(a)};G.drawMenu(ctx,p,G.start(p),s);G.drawHUD(ctx,p,s);assert.ok(calls.length>100);assert.ok(calls.every(a=>a.every(Number.isFinite)));
for(const project of [E.demo().p,p,require('../src/cutscene-demo.js').demo().p])for(const compressed of [false,true]){
 const copy=structuredClone(project);copy.gui=G.fresh();R.setEnabled(copy,compressed);const files=X.files(copy);assert.ok(files['PlatformGame/fonts.h']);assert.ok(files['PlatformGame/hud.h']);assert.ok(!Object.keys(files).some(k=>k.endsWith('.nes')));
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'gui-')),dir=path.join(temp,'PlatformGame'),inc=path.join(temp,'include');
 try{for(const [k,v] of Object.entries(files)){const dest=path.join(temp,k);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,v);}fs.mkdirSync(inc);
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
class VGA_esp32 {public: bool init(ScreenMode,ColorDepth,bool,bool){return true;} void paletteLoad(uint8_t,uint16_t,const uint16_t*){} void cls(uint16_t){} void rect(int,int,int,int,uint16_t){} void fillRect(int,int,int,int,uint16_t){} void putPrintf(int,int,uint16_t,const char*,...){} void putString(int,int,const char*,uint16_t){} void swap(){} };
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
#include <cassert>
#include "PlatformGame.ino"
SerialType Serial;
int main(){setup();loop();assert(guiState.screen==Title);guiHandle('s');guiHandle(' ');assert(guiState.screen==Levels);guiHandle('s');guiHandle(' ');assert(guiState.screen==Game);assert(state.level==1);const auto tick=state.tick;guiHandle('p');assert(guiState.screen==Pause);loop();assert(state.tick==tick);guiHandle('s');guiHandle(' ');assert(guiState.screen==Inventory);loop();guiHandle('p');assert(guiState.screen==Pause);guiHandle(' ');assert(guiState.screen==Game);state.won=true;guiOpen(guiState,GuiWin);guiHandle(' ');assert(state.level==1&&!state.won);render();return 0;}
`);
 const exe=path.join(temp,'test'),sources=[path.join(dir,'game_engine.cpp'),...(compressed?[path.join(dir,'runtime_levels.cpp')]:[]),test];
 cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+inc,'-I'+dir,'-x','c++',...sources,'-o',exe],{stdio:'inherit'});cp.execFileSync(exe);
 console.log('GUI native: '+(compressed?'RLE':'raw')+' '+copy.name);
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
