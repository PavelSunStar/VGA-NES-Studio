/* Native Game Builder. Original, portable grid-game template. MIT. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./studio-core.js'):root.NESStudio);if(typeof module==='object'&&module.exports)module.exports=api;else root.NESNative=api;})(typeof globalThis==='object'?globalThis:this,function(S){
'use strict';
const W=320,H=240,TILE=16;
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const dirs=[[0,0],[0,-1],[0,1],[-1,0],[1,0]];
function walk(l,x,y){return int(x,0,l.w-1)&&int(y,0,l.h-1)&&l.col[y*l.w+x]===0;}
function distances(l,x,y){
 const d=new Int32Array(l.w*l.h).fill(-1);if(!walk(l,x,y))return d;
 const start=y*l.w+x,queue=[start];d[start]=0;
 for(let i=0;i<queue.length;i++){const n=queue[i],cx=n%l.w,cy=Math.floor(n/l.w);for(const [dx,dy] of dirs.slice(1)){const nx=cx+dx,ny=cy+dy,k=ny*l.w+nx;if(walk(l,nx,ny)&&d[k]<0){d[k]=d[n]+1;queue.push(k);}}}return d;
}
function defaultPoints(l){
 const first=l.col.indexOf(0);if(first<0)return {sx:0,sy:0,gx:0,gy:0};
 const sx=first%l.w,sy=Math.floor(first/l.w),d=distances(l,sx,sy);let far=first;for(let i=0;i<d.length;i++)if(d[i]>d[far])far=i;
 return {sx,sy,gx:far%l.w,gy:Math.floor(far/l.w)};
}
function config(p){return p.native||{version:1,sprite:0,sound:0,points:{},code:''};}
function point(p,i){return config(p).points[i]||defaultPoints(p.levels[i]);}
function diagnose(p){
 S.validate(p);const c=config(p),issues=[],levels=[];
 for(let i=0;i<p.levels.length;i++){const l=p.levels[i],q=point(p,i);let dist=-1,msg='';
  if(!walk(l,q.sx,q.sy))msg='Старт вне карты или занят стеной';
  else if(!walk(l,q.gx,q.gy))msg='Выход вне карты или занят стеной';
  else if(q.sx===q.gx&&q.sy===q.gy)msg='Старт и выход должны отличаться';
  else {dist=distances(l,q.sx,q.sy)[q.gy*l.w+q.gx];if(dist<0)msg='Нет пути от старта до выхода';}
  if(msg)issues.push('Уровень '+(i+1)+': '+msg);levels.push({i,...q,dist,msg});
 }
 const image=p.sprites[c.sprite];if(!image)issues.push('Выберите существующий спрайт');else if(image.w>16||image.h>16)issues.push('Игрок должен помещаться в клетку 16×16');
 const spriteBytes=p.sprites.reduce((n,x)=>n+x.p.length,0),tileBytes=p.tiles.length*256,mapBytes=Math.max(...p.levels.map(l=>l.map.length));
 return {ok:issues.length===0,issues,levels,spriteBytes,tileBytes,mapBytes,framebufferBytes:W*H*2,knownBufferBytes:spriteBytes+tileBytes+mapBytes+W*H*2};
}
function start(p,i=0){const q=point(p,i);return {level:i,x:q.sx,y:q.sy,steps:0,cleared:0,won:false};}
function step(p,s,dir){
 if(s.won||!int(dir,1,4))return 'none';
 const [dx,dy]=dirs[dir],l=p.levels[s.level],x=s.x+dx,y=s.y+dy;if(!walk(l,x,y))return 'blocked';
 s.x=x;s.y=y;s.steps++;const q=point(p,s.level);if(x!==q.gx||y!==q.gy)return 'moved';
 s.cleared++;if(s.level+1===p.levels.length){s.won=true;return 'win';}
 s.level++;const n=point(p,s.level);s.x=n.sx;s.y=n.sy;return 'level';
}
function camera(p,s){const l=p.levels[s.level],clamp=(x,max)=>Math.max(0,Math.min(x,Math.max(0,max)));return {x:clamp(s.x*TILE+8-W/2,l.w*TILE-W),y:clamp(s.y*TILE+8-H/2,l.h*TILE-H)};}
const LOGIC_H=`#pragma once
#include <stdint.h>
namespace NativeGame {
enum Direction : uint8_t { Idle, Up, Down, Left, Right };
enum Event : uint8_t { None, Blocked, Moved, NextLevel, Won };
struct State { uint16_t level, x, y; uint32_t steps; uint16_t cleared; bool won; };
struct Camera { int x,y; };
void reset(State& state);
Event step(State& state, Direction direction);
Camera camera(const State& state);
}
`;
const DEFAULT_LOGIC=`#include "game_logic.h"
#include "game_config.h"
#include "levels.h"

namespace NativeGame {
static bool walk(uint16_t level, int x, int y) {
    const LevelData& l = levels[level];
    return x >= 0 && y >= 0 && x < l.w && y < l.h &&
           l.collision[y * l.w + x] == 0;
}
void reset(State& s) {
    s = {0, game_points[0].sx, game_points[0].sy, 0, 0, false};
}
// Pure native game rules. Replace this function to implement your own mechanics.
Event step(State& s, Direction dir) {
    if (s.won || dir < Up || dir > Right) return None;
    int x = s.x, y = s.y;
    switch(dir) {
        case Up: --y; break; case Down: ++y; break;
        case Left: --x; break; case Right: ++x; break;
        default: return None;
    }
    if (!walk(s.level, x, y)) return Blocked;
    s.x = x; s.y = y; ++s.steps;
    const GamePoints& q = game_points[s.level];
    if (x != q.gx || y != q.gy) return Moved;
    ++s.cleared;
    if (s.level + 1u >= LEVEL_COUNT) { s.won = true; return Won; }
    ++s.level; s.x = game_points[s.level].sx; s.y = game_points[s.level].sy;
    return NextLevel;
}
static int clampCamera(int value, int limit) {
    if (limit < 0) limit = 0;
    return value < 0 ? 0 : (value > limit ? limit : value);
}
Camera camera(const State& s) {
    const LevelData& l = levels[s.level];
    return {clampCamera(s.x * 16 + 8 - SCREEN_W / 2, l.w * 16 - SCREEN_W),
            clampCamera(s.y * 16 + 8 - SCREEN_H / 2, l.h * 16 - SCREEN_H)};
}
}
`;
const PLATFORM_H=`#pragma once
// Optional active-low buttons and passive buzzer: OFF by default.
// Set only after checking your exact board and VGA pin assignments.
// -1 means disabled. Serial W/A/S/D/R always works.
constexpr int PIN_UP = -1;
constexpr int PIN_DOWN = -1;
constexpr int PIN_LEFT = -1;
constexpr int PIN_RIGHT = -1;
constexpr int PIN_AUDIO = -1;
`;
const INO=`#include <Arduino.h>
#include <cstring>
#include <VGA_esp32.h>
#include <Sprite.h>
#include <TileMap.h>
#include "platform_config.h"
#include "game_config.h"
#include "game_logic.h"
#include "palette.h"
#include "sprites.h"
#include "tiles.h"
#include "levels.h"
#include "audio.h"

using namespace NativeGame;
VGA_esp32 vga;
Sprite tileImages(vga), figures(vga);
TileMap tileMap(vga, tileImages);
static State state;
static uint8_t activeMap[MAX_MAP_CELLS];
static uint16_t loadedLevel = 0;
static uint16_t soundIndex = 0;
static uint32_t soundAt = 0, buttonAt = 0;
static bool soundPlaying = false;
static const int inputPins[] = {PIN_UP, PIN_DOWN, PIN_LEFT, PIN_RIGHT};
static void fail(const char* reason) {
    Serial.println(reason);
    for (;;) delay(1000);
}
static void loadLevel() {
    const LevelData& l = levels[state.level];
    memcpy(activeMap, l.map, size_t(l.w) * l.h);
    if (!tileMap.begin(activeMap, l.w, l.h)) fail("TileMap begin failed");
    tileMap.setWrap(false, false);
    loadedLevel = state.level;
}
// Hook for a passive buzzer on the user's explicitly configured GPIO.
static void outputHz(uint16_t hz) {
    if (PIN_AUDIO < 0) return;
    if (hz) tone(PIN_AUDIO, hz); else noTone(PIN_AUDIO);
}
static void stopSound() { soundPlaying = false; outputHz(0); }
static void playGoalSound(uint32_t now) {
    stopSound();
    if (GOAL_SOUND >= 0 && GOAL_SOUND < int(SOUND_COUNT)) {
        soundIndex = 0; soundAt = now; soundPlaying = true;
    }
}
static void updateSound(uint32_t now) {
    if (!soundPlaying || GOAL_SOUND < 0 || GOAL_SOUND >= int(SOUND_COUNT)) return;
    const VGASoundTrack& t = game_sounds[GOAL_SOUND < 0 ? 0 : GOAL_SOUND];
    if (int32_t(now - soundAt) < 0) return;
    if (soundIndex >= t.count) { stopSound(); return; }
    const VGASoundNote& n = t.notes[soundIndex++];
    outputHz(n.hz); soundAt = now + n.ms;
}
static bool down(int pin) { return pin >= 0 && digitalRead(pin) == LOW; }
static Direction readDirection(uint32_t now) {
    // One command per loop, so queued serial input is bounded by the render cadence.
    if (Serial.available()) {
        switch(Serial.read()) {
            case 'w': case 'W': return Up; case 's': case 'S': return Down;
            case 'a': case 'A': return Left; case 'd': case 'D': return Right;
            case 'r': case 'R': reset(state); loadLevel(); stopSound(); return Idle;
        }
    }
    if (uint32_t(now - buttonAt) < 150) return Idle;
    for (unsigned i=0;i<4;i++) if (down(inputPins[i])) {
        buttonAt=now; return Direction(i+1);
    }
    return Idle;
}
void setup() {
    Serial.begin(115200);
    for (int pin : inputPins) if (pin >= 0) pinMode(pin, INPUT_PULLUP);
    if (!vga.init(Mode320x240, ColorDepth::BPP_8, true, true)) fail("VGA init failed");
    vga.paletteLoad(0, 256, game_palette);
    if (!tileImages.loadSprites(game_tiles) || !figures.loadSprites(game_sprites))
        fail("Sprite allocation failed");
    figures.prepareMask(0);
    reset(state); loadLevel();
    Serial.println("Native game ready: W/A/S/D move, R reset");
}
void loop() {
    const uint32_t now = millis();
    const Event event = step(state, readDirection(now));
    if (state.level != loadedLevel) loadLevel();
    if (event == NextLevel || event == Won) playGoalSound(now);
    updateSound(now);
    const Camera c = camera(state);
    tileMap.setCamera(c.x, c.y);
    vga.cls(0); tileMap.draw();
    const GamePoints& q = game_points[state.level];
    const int gx = q.gx*16-c.x, gy = q.gy*16-c.y;
    if (gx+15 >= 0 && gy+15 >= 0 && gx < SCREEN_W && gy < SCREEN_H)
        vga.rect(gx+1, gy+1, gx+14, gy+14, GOAL_COLOR);
    const int px = state.x*16-c.x + (16-figures.Width(PLAYER_SPRITE))/2;
    const int py = state.y*16-c.y + (16-figures.Height(PLAYER_SPRITE))/2;
    figures.putSprite(px, py, 0, PLAYER_SPRITE);
    vga.putPrintf(2, 2, HUD_COLOR, "Level %u/%u | Steps %lu", unsigned(state.level+1), unsigned(LEVEL_COUNT), (unsigned long)state.steps);
    if (state.won) vga.putString(2, 18, "Complete! R to restart", HUD_COLOR);
    vga.swap();
}
`;
function files(p){
 const d=diagnose(p);if(!d.ok)throw Error(d.issues.join('; '));const c=config(p);
 const cfg='#pragma once\n#include <stdint.h>\nstruct GamePoints { uint16_t sx, sy, gx, gy; };\nstatic constexpr int SCREEN_W = 320, SCREEN_H = 240;\nstatic constexpr uint8_t PLAYER_SPRITE = '+c.sprite+';\nstatic constexpr int GOAL_SOUND = '+c.sound+';\nstatic constexpr uint8_t GOAL_COLOR = 2, HUD_COLOR = 3;\nstatic constexpr unsigned MAX_MAP_CELLS = '+d.mapBytes+';\nstatic const GamePoints game_points[] = {\n'+d.levels.map(q=>'    {'+[q.sx,q.sy,q.gx,q.gy].join(', ')+'},').join('\n')+'\n};\n';
 const q={...p,romName:'',romBase64:null,entries:[],labels:{}};delete q.analysis;delete q.logic;
 const root='NativeGame/';const out={};
 for(const [name,content] of Object.entries({'NativeGame.ino':INO,'platform_config.h':PLATFORM_H,'game_config.h':cfg,'game_logic.h':LOGIC_H,'game_logic.cpp':c.code||DEFAULT_LOGIC,'palette.h':S.header(p,'palette'),'sprites.h':S.header(p,'sprites'),'tiles.h':S.header(p,'tiles'),'levels.h':S.header(p,'levels'),'audio.h':S.header(p,'audio'),'project.nesvga.json':S.serialize(q),'README.md':'# Native Game Builder 0.11\n\nOriginal grid-game template, not an emulator and not a translated ROM.\nOpen NativeGame.ino in Arduino IDE. Install the VGA_esp32s3 library from https://github.com/PavelSunStar/VGA_esp32s3 and select your ESP32-S3 board with PSRAM configured as appropriate. Uses 320×240 Indexed8, palette, double buffering.\n\nSerial Monitor 115200 baud: W/A/S/D moves one tile, R resets. Optional buttons and passive buzzer are disabled until you verify your board pinout and edit platform_config.h. Game rules: game_logic.cpp. Native input/render/audio: NativeGame.ino. Resource headers and original editable project are included; no ROM or emulator.\n\nKnown pixel/map/framebuffer buffers: '+d.knownBufferBytes+' B (excludes driver, sprite metadata, stack, runtime and DMA buffers). Hardware performance and available memory must be verified. Custom C++ must be compiled and tested separately. The browser preview only runs the standard rule template.\n'}))out[root+name]=content;
 return out;
}
function zip(files){
 const enc=new TextEncoder(),chunks=[],central=[];let offset=0,size=0;
 const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);return n>>>0;});
 const crc=b=>{let c=0xffffffff;for(const x of b)c=(c>>>8)^crcTable[(c^x)&255];return (c^0xffffffff)>>>0;};
 const h=(n)=>new Uint8Array(n),w16=(a,i,v)=>new DataView(a.buffer).setUint16(i,v,true),w32=(a,i,v)=>new DataView(a.buffer).setUint32(i,v,true);
 for(const [name,value] of Object.entries(files)){
  const n=enc.encode(name),b=enc.encode(value),c=crc(b),l=h(30+n.length),z=h(46+n.length);
  w32(l,0,0x04034b50);w16(l,4,20);w16(l,6,0x800);w16(l,12,33);w32(l,14,c);w32(l,18,b.length);w32(l,22,b.length);w16(l,26,n.length);l.set(n,30);
  w32(z,0,0x02014b50);w16(z,4,20);w16(z,6,20);w16(z,8,0x800);w16(z,14,33);w32(z,16,c);w32(z,20,b.length);w32(z,24,b.length);w16(z,28,n.length);w32(z,42,offset);z.set(n,46);
  chunks.push(l,b);central.push(z);offset+=l.length+b.length;size+=z.length;
 }
 const end=h(22);w32(end,0,0x06054b50);w16(end,8,central.length);w16(end,10,central.length);w32(end,12,size);w32(end,16,offset);
 const out=h(offset+size+22);let at=0;for(const chunk of [...chunks,...central,end]){out.set(chunk,at);at+=chunk.length;}return out;
}
function demo(){
 const p=S.project();p.name='Original Beacon Trail';
 p.palette.splice(0,8,'#101b25','#337c72','#ffcd72','#f6f4e7','#1c3440','#436d89','#78e8c9','#15262f');
 const tile=(fn)=>({w:16,h:16,p:Array.from({length:256},(_,i)=>fn(i%16,i>>4))});
 p.tiles=[tile((x,y)=>x===0||y===0?7:(x===8&&y===8?1:4)),tile((x,y)=>x===0||y===0?0:((y>>2)&1?5:7)),tile((x,y)=>x===0||y===0?7:((x+y)%7===0?6:4))];
 p.sprites=[{w:12,h:12,p:Array.from({length:144},(_,i)=>{const x=i%12,y=Math.floor(i/12);return x===0||x===11||y===0||y===11?0:(y<4?2:x===3||x===8?3:6);})}];
 p.tracks=[{name:'Beacon chime',notes:[{hz:523,ms:90},{hz:659,ms:90},{hz:784,ms:160}]}];
 p.levels=[S.level('Signal garden',20,15),S.level('Relay passage',25,17)];p.levels.forEach((l,i)=>{for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++){const k=y*l.w+x,wall=x===0||y===0||x===l.w-1||y===l.h-1||(x===7&&y>2&&y<l.h-3&&y!==7)||(i===1&&x===16&&y>4&&y<l.h-2&&y!==12);l.col[k]=wall?1:0;l.map[k]=wall?1:(x+y)%11===0?2:0;}});
 p.native={version:1,sprite:0,sound:0,points:{0:{sx:1,sy:1,gx:18,gy:13},1:{sx:1,sy:1,gx:23,gy:15}},code:''};return {p,bytes:null};
}
return {W,H,TILE,dirs,walk,distances,point,config,diagnose,start,step,camera,DEFAULT_LOGIC,files,zip,demo};
});
