/* Native ESP32-S3 export for Game Engine Pro, MIT. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./studio-core.js'):root.NESStudio,c?require('./native-builder.js'):root.NESNative,c?require('./platformer-core.js'):root.NESPlatformer,c?require('./visual-rules.js'):root.NESVisualRules,c?require('./native-kernels.js'):root.NESNativeKernels,c?require('./runtime-loader.js'):root.NESRuntimeLoader,c?require('./fsm-schema.js'):root.NESFSM,c?require('./action-engine.js'):root.NESActionEngine);if(c)module.exports=api;else root.NESPlatformExport=api;})(typeof globalThis==='object'?globalThis:this,function(S,B,E,V,K,R,F,J){
'use strict';
const HPP=`#pragma once
#include <stdint.h>
namespace Relay {
enum ObjectType : uint8_t { Coin, Enemy, Hazard, Trigger };
enum EventFlag : uint8_t { Jump=1, Collect=2, Activate=4, Hurt=8, Next=16, Win=32, Over=64 };
struct ObjectDef { ObjectType type; uint8_t x,y,sprite,frames; bool required; uint8_t range,speed; int8_t sound; };
struct SceneDef { uint8_t sx,sy,gx,gy,count; const ObjectDef* objects; };
struct Actor { int16_t x,y; bool alive; int8_t dir; uint8_t mode; };
struct Pulse { int16_t x,y; int8_t dir; uint8_t ttl; };
struct RuleDef { uint8_t level,event; int8_t subject; uint8_t condition,slot; int16_t test; uint8_t action; int8_t target; int16_t value; bool once; };
struct State {
    uint8_t level,lives,remaining;
    int16_t x,y,vy;
    bool grounded,moving,won,over;
    uint32_t tick,score,checkpoint;
    Actor objects[64];
    int16_t vars[8]; bool ruleUsed[64],gate; int8_t facing; uint32_t sceneTick; Pulse pulses[8];
};
struct Input { bool left,right,jump,fire; Input(bool l=false,bool r=false,bool j=false,bool f=false):left(l),right(r),jump(j),fire(f){} };
struct Events { uint8_t flags; int8_t sound; uint16_t ruleCount; int8_t lastRule; uint8_t shots,hits; };
struct Camera { int x,y; };
void reset(State& s);
Events step(State& s, Input input);
Camera camera(const State& s);
uint8_t frameAt(uint8_t base,uint8_t count,uint32_t tick,bool animate=true);
}
`;
const CPP=`#include "game_engine.h"
#include "game_config.h"
#include "levels.h"
namespace Relay {
constexpr int PW=12,PH=14;
static int minInt(int a,int b){return a<b?a:b;}
static int maxInt(int a,int b){return a>b?a:b;}
static int absInt(int a){return a<0?-a:a;}
static int sign(int a){return a<0?-1:a>0?1:0;}
static bool solid(const LevelData& l,int x,int y,int w=PW,int h=PH){
    if(x<0||y<0||x+w>l.w*16)return true;
    for(int ty=y/16;ty<=minInt(l.h-1,(y+h-1)/16);++ty)
        for(int tx=x/16;tx<=(x+w-1)/16;++tx)
            if(l.collision[ty*l.w+tx])return true;
    return false;
}
static void resetLevel(State& s,uint8_t i){
    const SceneDef& q=scenes[i];s.level=i;s.x=q.sx*16+2;s.y=q.sy*16+2;s.vy=0;
    s.grounded=solid(levels[i],s.x,s.y+1);s.moving=false;s.remaining=0;
    s.gate=true;s.facing=1;s.sceneTick=0;for(auto& v:s.vars)v=0;for(auto& u:s.ruleUsed)u=false;for(auto& b:s.pulses)b={0,0,1,0};
    for(unsigned j=0;j<q.count;++j){
        const ObjectDef& o=q.objects[j];s.objects[j]={int16_t(o.x*16+2),int16_t(o.y*16+2),true,1,0};
        if(o.required&&(o.type==Coin||o.type==Trigger))++s.remaining;
    }
}
void reset(State& s){s={};s.lives=START_LIVES;resetLevel(s,0);}
static bool overlap(int x,int y,int a,int b){return x<a+PW&&x+PW>a&&y<b+PH&&y+PH>b;}
static void emit(Events& e,uint8_t flag,int sound){e.flags|=flag;if(sound>=0)e.sound=sound;}
static void hurt(State& s,Events& e){
    emit(e,Hurt,HURT_SOUND);--s.lives;
    if(!s.lives){s.over=true;emit(e,Over,-1);}
    else{s.score=s.checkpoint;resetLevel(s,s.level);}
}
// Rule table emitted directly from the visual editor; fixed capacity, no script interpreter.
enum RuleEvent : uint8_t { EnterRule,TickRule,JumpRule,CollectRule,TriggerRule,NearRule,FireRule,HitRule };
static int clampValue(int v,int lo,int hi){return maxInt(lo,minInt(hi,v));}
static void runRules(State& s,const SceneDef& q,Events& e,RuleEvent event,int subject=-1){
    for(unsigned i=0;i<RULE_COUNT;++i){
        const RuleDef& r=visualRules[i];
        if(r.level!=s.level||r.event!=event||(r.subject>=0&&r.subject!=subject)||(r.once&&s.ruleUsed[i]))continue;
        Actor* a=r.target>=0?&s.objects[r.target]:nullptr;
        bool pass=false;
        switch(r.condition){
            case 0:pass=true;break;
            case 1:pass=s.vars[r.slot]==r.test;break;
            case 2:pass=s.vars[r.slot]>=r.test;break;
            case 3:pass=s.vars[r.slot]<r.test;break;
            case 4:pass=int32_t(s.score)>=r.test;break;
            case 5:pass=int(s.lives)<=r.test;break;
            case 6:pass=a&&a->mode==r.test;break;
        }
        if(!pass)continue;
        if(r.once)s.ruleUsed[i]=true;
        ++e.ruleCount;e.lastRule=int8_t(i);
        switch(r.action){
            case 0:s.vars[r.slot]=r.value;break;
            case 1:s.vars[r.slot]=int16_t(clampValue(s.vars[r.slot]+r.value,-32767,32767));break;
            case 2:s.score=uint32_t(clampValue(int32_t(s.score)+r.value,0,999999));break;
            case 3:s.lives=uint8_t(clampValue(int(s.lives)+r.value,1,9));break;
            case 4:if(a)a->mode=uint8_t(r.value);break;
            case 5:case 6:if(a){bool alive=r.action==5;if(a->alive!=alive){a->alive=alive;const ObjectDef& o=q.objects[r.target];if(o.required&&(o.type==Coin||o.type==Trigger))s.remaining=uint8_t(int(s.remaining)+(alive?1:-1));}}break;
            case 7:s.gate=r.value!=0;break;
            case 8:for(auto& b:s.pulses)if(!b.ttl){b={int16_t(s.x+(s.facing>0?12:-4)),int16_t(s.y+5),s.facing,60};++e.shots;break;}break;
            case 9:e.sound=int8_t(r.value);break;
        }
    }
}
static void movePulses(State& s,const LevelData& l,const SceneDef& q,Events& e){
    for(auto& b:s.pulses){if(!b.ttl)continue;
        --b.ttl;
        for(int k=0;k<4;++k){
            if(solid(l,b.x,b.y,4,4)||b.y+4>l.h*16){b.ttl=0;break;}
            int hit=-1;
            for(unsigned i=0;i<q.count;++i){const Actor& a=s.objects[i];
                if(a.alive&&q.objects[i].type==Enemy&&b.x<a.x+12&&b.x+4>a.x&&b.y<a.y+14&&b.y+4>a.y){hit=i;break;}
            }
            if(hit>=0){b.ttl=0;++e.hits;runRules(s,q,e,HitRule,hit);break;}
            b.x+=b.dir;
        }
    }
}
// Deterministic fixed tick; axis-separated swept one-pixel movement.
Events step(State& s,Input input){
    Events e={0,-1,0,-1,0,0};if(s.won||s.over)return e;
    const LevelData& l=levels[s.level];const SceneDef& q=scenes[s.level];
    ++s.tick;if(!s.sceneTick)runRules(s,q,e,EnterRule);++s.sceneTick;runRules(s,q,e,TickRule);
    const int dx=(int(input.right)-int(input.left))*MOVE_SPEED;s.moving=false;if(dx)s.facing=int8_t(sign(dx));
    if(input.fire)runRules(s,q,e,FireRule);
    for(int i=0;i<absInt(dx);++i){int x=s.x+sign(dx);if(solid(l,x,s.y))break;s.x=x;s.moving=true;}
    s.grounded=solid(l,s.x,s.y+1);
    if(input.jump&&s.grounded){s.vy=-JUMP_SPEED;s.grounded=false;emit(e,Jump,JUMP_SOUND);runRules(s,q,e,JumpRule);}
    s.vy=minInt(MAX_FALL,s.vy+GRAVITY);const int dy=s.vy;
    for(int i=0;i<absInt(dy);++i){int y=s.y+sign(dy);if(solid(l,s.x,y)){s.vy=0;break;}s.y=y;}
    s.grounded=solid(l,s.x,s.y+1);
    if(s.y>=l.h*16){hurt(s,e);return e;}
    for(unsigned i=0;i<q.count;++i){const Actor& a=s.objects[i];if(a.alive&&absInt(s.x-a.x)<=48&&absInt(s.y-a.y)<=48)runRules(s,q,e,NearRule,i);}
    movePulses(s,l,q,e);
    for(unsigned i=0;i<q.count;++i){
        const ObjectDef& o=q.objects[i];Actor& a=s.objects[i];if(!a.alive||o.type!=Enemy||a.mode==1)continue;
        const int home=o.x*16+2,lo=a.mode==2?0:home-o.range*16,hi=a.mode==2?l.w*16-PW:home+o.range*16;
        if(a.mode==2){if(a.x==s.x)continue;a.dir=int8_t(sign(s.x-a.x));}
        for(unsigned j=0;j<o.speed;++j){int nx=a.x+a.dir;if(nx<lo||nx>hi||(a.mode==2&&(a.dir>0?nx>s.x:nx<s.x))||solid(l,nx,a.y)||!solid(l,nx,a.y+1)){a.dir=-a.dir;break;}a.x=nx;}
    }
    for(unsigned i=0;i<q.count;++i){const ObjectDef& o=q.objects[i];const Actor& a=s.objects[i];if(a.alive&&(o.type==Enemy||o.type==Hazard)&&overlap(s.x,s.y,a.x,a.y)){hurt(s,e);return e;}}
    for(unsigned i=0;i<q.count;++i){
        const ObjectDef& o=q.objects[i];Actor& a=s.objects[i];if(!a.alive||!overlap(s.x,s.y,a.x,a.y))continue;
        if(o.type==Coin||o.type==Trigger){a.alive=false;if(o.required)--s.remaining;if(o.type==Coin){s.score=uint32_t(minInt(999999,int(s.score)+10));emit(e,Collect,o.sound);runRules(s,q,e,CollectRule,i);}else{emit(e,Activate,o.sound);runRules(s,q,e,TriggerRule,i);}}
    }
    if(s.gate&&!s.remaining&&overlap(s.x,s.y,q.gx*16+2,q.gy*16+2)){
        if(s.level+1u>=LEVEL_COUNT){s.won=true;emit(e,Win,GOAL_SOUND);}
        else{s.checkpoint=s.score;resetLevel(s,s.level+1);emit(e,Next,GOAL_SOUND);}
    }
    return e;
}
static int clampCam(int v,int limit){return maxInt(0,minInt(v,maxInt(0,limit)));}
Camera camera(const State& s){const LevelData& l=levels[s.level];return {clampCam(s.x+PW/2-SCREEN_W/2,l.w*16-SCREEN_W),clampCam(s.y+PH/2-SCREEN_H/2,l.h*16-SCREEN_H)};}
uint8_t frameAt(uint8_t base,uint8_t count,uint32_t tick,bool animate){return base+(animate?(tick/ANIM_TICKS)%count:0);}
}
`;
const PLATFORM=`#pragma once
// No GPIO assignments until the actual board / VGA pinout has been verified.
// Serial: A/D hold direction, X stops, W or space jumps once, F fires, R resets.
constexpr int PIN_LEFT=-1,PIN_RIGHT=-1,PIN_JUMP=-1,PIN_FIRE=-1,PIN_AUDIO=-1;
`;
const INO=`#include <Arduino.h>
#include <cstring>
#include <VGA_esp32.h>
#include <Sprite.h>
#include <TileMap.h>
#include "game_engine.h"
#include "game_config.h"
#include "platform_config.h"
#include "tiles.h"
#include "sprites.h"
#include "palette.h"
#include "levels.h"
#include "audio.h"
using namespace Relay;
VGA_esp32 vga;
Sprite tileImages(vga), figures(vga);
TileMap tileMap(vga,tileImages);
static State state;
static uint8_t activeMap[MAX_MAP_CELLS];
static uint8_t loadedLevel=255;
static int8_t trackID=-1;
static uint16_t noteIndex=0;
static uint32_t noteAt=0,lastTick=0,acc=0;
static bool serialLeft=false,serialRight=false,jumpQueued=false,lastJump=false,fireQueued=false,lastFire=false;
static void fail(const char* why){Serial.println(why);for(;;)delay(1000);}
static void loadLevel(){
    const LevelData& l=levels[state.level];memcpy(activeMap,l.map,size_t(l.w)*l.h);
    if(!tileMap.begin(activeMap,l.w,l.h))fail("TileMap init failed");
    tileMap.setWrap(false,false);loadedLevel=state.level;
}
static void outputHz(unsigned hz){if(PIN_AUDIO<0)return;if(hz)tone(PIN_AUDIO,hz);else noTone(PIN_AUDIO);}
static void stopSound(){trackID=-1;outputHz(0);}
static void playSound(int8_t id,uint32_t now){if(id<0||id>=int(SOUND_COUNT))return;stopSound();trackID=id;noteIndex=0;noteAt=now;}
static void updateSound(uint32_t now){
    if(trackID<0||int32_t(now-noteAt)<0)return;
    const VGASoundTrack& t=game_sounds[trackID];if(noteIndex>=t.count){stopSound();return;}
    const VGASoundNote& n=t.notes[noteIndex++];outputHz(n.hz);noteAt=now+n.ms;
}
static bool down(int pin){return pin>=0&&digitalRead(pin)==LOW;}
static void readControls(){
    for(int i=0;i<32&&Serial.available();++i)switch(Serial.read()){
      case 'a':case 'A':serialLeft=true;serialRight=false;break;
      case 'd':case 'D':serialRight=true;serialLeft=false;break;
      case 'x':case 'X':serialLeft=serialRight=false;break;
      case 'w':case 'W':case ' ':jumpQueued=true;break;
      case 'f':case 'F':fireQueued=true;break;
      case 'r':case 'R':reset(state);loadedLevel=255;serialLeft=serialRight=jumpQueued=fireQueued=false;stopSound();break;
    }
    const bool j=down(PIN_JUMP);if(j&&!lastJump)jumpQueued=true;lastJump=j;const bool f=down(PIN_FIRE);if(f&&!lastFire)fireQueued=true;lastFire=f;
}
static void drawPlayerOrObject(int x,int y,uint8_t id,Camera c){
    const int px=x-c.x+(12-figures.Width(id))/2,py=y-c.y+(14-figures.Height(id))/2;figures.putSprite(px,py,0,id);
}
static void render(){
    if(loadedLevel!=state.level)loadLevel();
    const Camera c=camera(state);const SceneDef& q=scenes[state.level];
    tileMap.setCamera(c.x,c.y);vga.cls(0);tileMap.draw();
    int gx=q.gx*16-c.x,gy=q.gy*16-c.y;
    if(gx+15>=0&&gy+15>=0&&gx<SCREEN_W&&gy<SCREEN_H)vga.rect(gx+1,gy+1,gx+14,gy+14,(state.remaining||(RULE_COUNT&&!state.gate))?8:2);
    for(unsigned i=0;i<q.count;++i)if(state.objects[i].alive){
        const ObjectDef& o=q.objects[i];const Actor& a=state.objects[i];drawPlayerOrObject(a.x,a.y,frameAt(o.sprite,o.frames,state.tick),c);
    }
    for(const auto& b:state.pulses)if(b.ttl&&b.x>=c.x&&b.y>=c.y&&b.x+3<c.x+SCREEN_W&&b.y+3<c.y+SCREEN_H)vga.rect(b.x-c.x,b.y-c.y,b.x-c.x+3,b.y-c.y+3,2);
    drawPlayerOrObject(state.x,state.y,frameAt(PLAYER_SPRITE,PLAYER_FRAMES,state.tick,state.moving),c);
    vga.putPrintf(2,2,3,"Level %u/%u | Score %lu | HP %u | Keys %u",unsigned(state.level+1),unsigned(LEVEL_COUNT),(unsigned long)state.score,unsigned(state.lives),unsigned(state.remaining));
    if(state.won)vga.putString(2,18,"Complete! R to reset",3);
    if(state.over)vga.putString(2,18,"Game over. R to reset",3);
    vga.swap();
}
void setup(){
    Serial.begin(115200);const int pins[]={PIN_LEFT,PIN_RIGHT,PIN_JUMP,PIN_FIRE};for(int pin:pins)if(pin>=0)pinMode(pin,INPUT_PULLUP);
    if(!vga.init(Mode320x240,ColorDepth::BPP_8,true,true))fail("VGA init failed");
    vga.paletteLoad(0,256,game_palette);if(!tileImages.loadSprites(game_tiles)||!figures.loadSprites(game_sprites))fail("Sprite load failed");
    figures.prepareMask(0);reset(state);loadLevel();lastTick=micros();
    Serial.println("PlatformGame: A/D move, X stop, W jump, F fire, R reset");
}
void loop(){
    readControls();const uint32_t now=micros();const uint32_t elapsed=now-lastTick;lastTick=now;acc+=(elapsed>66668?66668:elapsed);
    for(unsigned n=0;n<4&&acc>=16667;++n){acc-=16667;
        const Events e=step(state,{serialLeft||down(PIN_LEFT),serialRight||down(PIN_RIGHT),jumpQueued,fireQueued});jumpQueued=fireQueued=false;
        if(e.sound>=0)playSound(e.sound,millis());
    }
    if(acc>=16667)acc%=16667;
    updateSound(millis());render();
}
`;
// Opt-in adapter. Keep the existing default/custom C++ ABI unchanged.
function replaceOnce(src,old,next){if(src.split(old).length!==2)throw Error('Runtime adapter mismatch');return src.replace(old,next);}
function runtimeEngine(){
 let s=CPP;
 for(const [a,b] of [
 ['const SceneDef& q=scenes[i];s.level=i;', 's.level=i;if(!loadRuntimeLevel(i)){s.over=true;s.remaining=0;return;}const SceneDef& q=runtimeScene();'],
 ['solid(levels[i],s.x,s.y+1)','solid(runtimeLevel(),s.x,s.y+1)'],
 ['else{s.score=s.checkpoint;resetLevel(s,s.level);}','else{s.score=s.checkpoint;resetLevel(s,s.level);if(s.over)emit(e,Over,-1);}'],
 ['const LevelData& l=levels[s.level];const SceneDef& q=scenes[s.level];','if(!loadRuntimeLevel(s.level)){s.over=true;emit(e,Over,-1);return e;}const LevelData& l=runtimeLevel();const SceneDef& q=runtimeScene();'],
 ['resetLevel(s,s.level+1);emit(e,Next,GOAL_SOUND);','resetLevel(s,s.level+1);if(s.over)emit(e,Over,-1);else emit(e,Next,GOAL_SOUND);'],
 ['const LevelData& l=levels[s.level];return {clampCam','if(!loadRuntimeLevel(s.level))return {0,0};const LevelData& l=runtimeLevel();return {clampCam']
 ])s=replaceOnce(s,a,b);
 return s;
}
function runtimeSketch(){
 let s=INO;
 for(const [a,b] of [
 ['static uint8_t activeMap[MAX_MAP_CELLS];\n',''],
 ['const LevelData& l=levels[state.level];memcpy(activeMap,l.map,size_t(l.w)*l.h);\n    if(!tileMap.begin(activeMap,l.w,l.h))','if(!loadRuntimeLevel(state.level))fail("Level decode failed");\n    const LevelData& l=runtimeLevel();\n    if(!tileMap.begin(l.map,l.w,l.h))'],
 ['if(loadedLevel!=state.level)loadLevel();','if(!runtimeReady(state.level)||loadedLevel!=state.level)loadLevel();'],
 ['const SceneDef& q=scenes[state.level];','const SceneDef& q=runtimeScene();']
 ])s=replaceOnce(s,a,b);
 return s;
}
function objectEngineSource(s,runtime){
 const O=E.objectEngine;
 const loopStart='    for(unsigned i=0;i<q.count;++i){\n        const ObjectDef& o=q.objects[i];Actor& a=s.objects[i];if(!a.alive||o.type!=Enemy||a.mode==1)continue;';
 const l=runtime?'runtimeLevel()':'levels[i]';
 for(const [a,b] of [
 ['#include "levels.h"','#include "levels.h"\n#include "object_behaviors.h"'],
 ['static void resetLevel(State& s,uint8_t i){',O.cpp+'\nstatic void resetLevel(State& s,uint8_t i){'],
 ['s.objects[j]={int16_t(o.x*16+2),int16_t(o.y*16+2),true,1,0};','s.objects[j]=initActor(o,'+l+',behaviorAt(i,j));'],
 ['if(o.required&&(o.type==Coin||o.type==Trigger))++s.remaining;\n    }\n}', 'if(o.required&&(o.type==Coin||o.type==Trigger))++s.remaining;\n    }\n    refreshActors(s,q);\n}'],
 ['if(s.y>=l.h*16){hurt(s,e);return e;}','if(s.y>=l.h*16){hurt(s,e);return e;}\n    refreshActors(s,q);'],
 ['if(a.alive&&absInt(s.x-a.x)', 'if(a.alive&&a.awake&&absInt(s.x-a.x)'],
 ['if(a.alive&&q.objects[i].type==Enemy','if(a.alive&&a.awake&&q.objects[i].type==Enemy'],
 [loopStart,'    for(unsigned i=0;i<q.count;++i){\n        const ObjectDef& o=q.objects[i];Actor& a=s.objects[i];if(!a.alive||!a.awake)continue;\n        if(const BehaviorDef* b=behaviorAt(s.level,i)){advanceActor(l,o,a,s,*b);continue;}\n        if(o.type!=Enemy||a.mode==1)continue;'],
 ['if(a.alive&&(o.type==Enemy||o.type==Hazard)', 'if(a.alive&&a.awake&&(o.type==Enemy||o.type==Hazard)'],
 ['if(!a.alive||!overlap(s.x,s.y,a.x,a.y))','if(!a.alive||!a.awake||!overlap(s.x,s.y,a.x,a.y))']
 ])s=replaceOnce(s,a,b);
 return s;
}
function objectHeader(){return replaceOnce(replaceOnce(HPP,'struct Actor { int16_t x,y; bool alive; int8_t dir; uint8_t mode; };','struct Actor { int16_t x,y; bool alive; int8_t dir; uint8_t mode; bool awake,grounded,moving; int16_t vy; uint32_t age,poseTick; uint8_t pose; };'),'void reset(State& s);','uint8_t objectFrame(const State& s,const SceneDef& q,unsigned i);\nvoid reset(State& s);');}
function objectSketch(s){return replaceOnce(replaceOnce(s,'if(state.objects[i].alive){','if(state.objects[i].alive&&state.objects[i].awake){'),'const ObjectDef& o=q.objects[i];const Actor& a=state.objects[i];drawPlayerOrObject(a.x,a.y,frameAt(o.sprite,o.frames,state.tick),c);','const Actor& a=state.objects[i];drawPlayerOrObject(a.x,a.y,objectFrame(state,q,i),c);');}
function actionHeader(s){
 for(const [a,b] of [
 ['struct Actor {','struct ActionState {uint16_t value,age; };\nstruct ActionRuntime { ActionState fsm; bool entered; uint8_t animBase,animFrames,animPeriod; uint32_t animAge; };\nstruct Actor {'],
 ['uint8_t pose; };','uint8_t pose; ActionRuntime action; };'],
 ['struct Pulse {','struct HostileShot { int16_t x,y; int8_t dir; uint8_t speed,ttl; };\nstruct Pulse {'],
 ['Pulse pulses[8];','Pulse pulses[8]; HostileShot hostileShots[8];'],
 ['uint8_t shots,hits; };','uint8_t shots,hits; uint16_t actionCount,stateChanges; uint8_t enemyShots,enemyHits,spawns; };']
 ])s=replaceOnce(s,a,b);return s;
}
function actionSource(s){
 for(const [a,b] of [
 ['#include "object_behaviors.h"','#include "object_behaviors.h"\n#include "game_actions.h"'],
 ['if(!b)return frameAt(o.sprite,o.frames,s.tick);','if(a.action.animFrames)return uint8_t(a.action.animBase+(a.action.animAge/a.action.animPeriod)%a.action.animFrames);\n    if(!b)return frameAt(o.sprite,o.frames,s.tick);'],
 ['static void resetLevel(State& s,uint8_t i){',J.cpp+'\nstatic void resetLevel(State& s,uint8_t i){'],
 ['refreshActors(s,q);\n}','refreshActors(s,q);resetActions(s,q);\n}'],
 ['++e.hits;runRules(s,q,e,HitRule,hit);','++e.hits;actionHit(s,l,q,e,unsigned(hit));runRules(s,q,e,HitRule,hit);'],
 ['Events e={0,-1,0,-1,0,0};','Events e={0,-1,0,-1,0,0,0,0,0,0,0};'],
 ['movePulses(s,l,q,e);','movePulses(s,l,q,e);advanceActions(s,l,q,e,input);if(e.spawns)refreshActors(s,q);if(moveHostile(s,l,e)){hurt(s,e);return e;}']
 ])s=replaceOnce(s,a,b);return s;
}
function actionSketch(s){const a='for(const auto& b:state.pulses)if(b.ttl&&b.x>=c.x&&b.y>=c.y&&b.x+3<c.x+SCREEN_W&&b.y+3<c.y+SCREEN_H)vga.rect(b.x-c.x,b.y-c.y,b.x-c.x+3,b.y-c.y+3,2);';return replaceOnce(s,a,a+'\n    '+a.replace('state.pulses','state.hostileShots').replace(',2);',',8);'));}
function entityHeader(s){
 for(const [a,b] of [
 ['struct Actor {','struct Actor { uint8_t hp;'],
 ['uint8_t level,lives,remaining;','uint8_t level,lives,remaining,hp,invulnerability;'],
 ['struct Events {','struct Events { uint16_t damageTaken,enemyDamage,entityDeaths;']
 ])s=replaceOnce(s,a,b);return s;
}
function entitySource(s,actions){
 const cpp=E.entitySystem.cpp;
 s=replaceOnce(s,'#include "object_behaviors.h"','#include "object_behaviors.h"\n#include "entity_types.h"');
 const before=actions?'static bool actionKey(':'static void resetLevel(State& s,uint8_t i){';
 s=replaceOnce(s,before,cpp+'\n'+before);
 const reset=actions?'refreshActors(s,q);resetActions(s,q);':'refreshActors(s,q);';
 s=replaceOnce(s,reset+'\n}',reset+'resetEntities(s,q);\n}');
 s=replaceOnce(s,'static void hurt(State& s,Events& e){\n    emit(e,Hurt,HURT_SOUND);--s.lives;', 'static bool hurt(State& s,Events& e,unsigned amount=1,bool force=false){\n    if(!force&&(!amount||s.invulnerability))return false;\n    const unsigned damage=force?s.hp:minInt(s.hp,amount);s.hp-=damage;e.damageTaken+=damage;emit(e,Hurt,HURT_SOUND);if(s.hp){s.invulnerability=PLAYER_INVULN;return true;}--s.lives;');
 const hurtEnd=s.indexOf('\n}',s.indexOf('static bool hurt('));
 s=s.slice(0,hurtEnd)+'\n    return true;'+s.slice(hurtEnd);
 const oldHit=actions?'++e.hits;actionHit(s,l,q,e,unsigned(hit));runRules(s,q,e,HitRule,hit);':'++e.hits;runRules(s,q,e,HitRule,hit);';
 s=replaceOnce(s,oldHit,'++e.hits;const bool killed=damageEntity(s,e,unsigned(hit));'+(actions?'actionHit(s,l,q,e,unsigned(hit));':'')+'if(killed){'+(actions?'actionPhase(s,l,q,e,unsigned(hit),4);':'')+'killEntity(s,e,unsigned(hit));}runRules(s,q,e,HitRule,hit);');
 if(actions){
  s=replaceOnce(s,'initAction(s,t.a);++e.spawns;','initEntity(s,t.a);initAction(s,t.a);++e.spawns;');
  s=replaceOnce(s,'++e.enemyHits;return true;', '++e.enemyHits;if(s.invulnerability)break;return true;');
  s=replaceOnce(s,'if(moveHostile(s,l,e)){hurt(s,e);return e;}','if(moveHostile(s,l,e)&&hurt(s,e))return e;');
 }
 const oldEvents=actions?'Events e={0,-1,0,-1,0,0,0,0,0,0,0};':'Events e={0,-1,0,-1,0,0};';
 s=replaceOnce(s,oldEvents,oldEvents.replace('={','={0,0,0,'));
 for(const [a,b] of [
 ['++s.tick;if(!s.sceneTick)','++s.tick;if(s.invulnerability)--s.invulnerability;if(!s.sceneTick)'],
 ['if(s.y>=l.h*16){hurt(s,e);return e;}','if(s.y>=l.h*16){hurt(s,e,1,true);return e;}'],
 ['&&overlap(s.x,s.y,a.x,a.y)){hurt(s,e);return e;}','&&overlap(s.x,s.y,a.x,a.y)&&hurt(s,e,touchDamage(s,i)))return e;'],
 ['s.score=uint32_t(minInt(999999,int(s.score)+10));','award(s,entityReward(s,i,10));'],
 ['else{emit(e,Activate,o.sound);','else{award(s,entityReward(s,i,0));emit(e,Activate,o.sound);']
 ])s=replaceOnce(s,a,b);
 return s;
}
function entitySketch(s){return replaceOnce(s,'HP %u | Keys %u",unsigned(state.level+1),unsigned(LEVEL_COUNT),(unsigned long)state.score,unsigned(state.lives),unsigned(state.remaining)', 'HP %u Lives %u K %u",unsigned(state.level+1),unsigned(LEVEL_COUNT),(unsigned long)state.score,unsigned(state.hp),unsigned(state.lives),unsigned(state.remaining)');}
function eventSource(s,p){
 const Q=E.eventSystem;
 s=s.replace(/\bsolid\(/g,'solid(s,').replace('static bool solid(s,','static bool solid(const State& s,');
 s=s.replace('static Actor initActor(const ObjectDef& o','static Actor initActor(const State& s,const ObjectDef& o').replace(/=initActor\(/g,'=initActor(s,');
 s=s.replace('l.collision[ty*l.w+tx]','eventCell(s,l,tx,ty)').replace('static bool solid(',Q.cpp+'\nstatic bool solid(');
 s=s.replace('#include "object_behaviors.h"','#include "object_behaviors.h"\n#include "game_events.h"');
 s=s.replace('s.level=i;','s.level=i;resetEvents(s);').replace('Events e={','Events e={0,0,0,-1,');
 s=s.replace('hurt(State& s,Events& e','hurt(State& s,const SceneDef& q,Events& e').replace(/hurt\(s,e/g,'hurt(s,q,e');
 s=s.replace('emit(e,Hurt,HURT_SOUND);','emit(e,Hurt,HURT_SOUND);eventRun(s,q,e,6);');
 s=s.replace('if(!s.sceneTick)runRules(s,q,e,EnterRule);++s.sceneTick;runRules(s,q,e,TickRule);','if(!s.sceneTick){runRules(s,q,e,EnterRule);eventRun(s,q,e,0);}++s.sceneTick;runRules(s,q,e,TickRule);eventRun(s,q,e,1);');
 s=s.replace('++e.hits;','++e.hits;s.objects[hit].senseHit=true;');
 if(E.entitySystem.used(p)){s=s.replace('if(killed){','eventRun(s,q,e,4,hit);if(killed){').replace('killEntity(s,e,unsigned(hit));','killEntity(s,e,unsigned(hit));eventRun(s,q,e,5,hit);');
 s=s.replace('&&overlap(s.x,s.y,a.x,a.y)&&hurt(s,q,e,touchDamage(s,i)))return e;','&&overlap(s.x,s.y,a.x,a.y)){eventRun(s,q,e,7,i);if(hurt(s,q,e,touchDamage(s,i)))return e;}');
 }else{s=s.replace('runRules(s,q,e,HitRule,hit);','eventRun(s,q,e,4,hit);runRules(s,q,e,HitRule,hit);').replace('&&overlap(s.x,s.y,a.x,a.y)){hurt(s,q,e);return e;}','&&overlap(s.x,s.y,a.x,a.y)){eventRun(s,q,e,7,i);hurt(s,q,e);return e;}');}
 s=s.replace('runRules(s,q,e,CollectRule,i);','runRules(s,q,e,CollectRule,i);eventRun(s,q,e,3,i);').replace('runRules(s,q,e,TriggerRule,i);','runRules(s,q,e,TriggerRule,i);eventRun(s,q,e,2,i);');
 if(J.used(p)){
  if(Q.config(p).sensors.length)s=s.replace('static void advanceActions(',Q.sensorCpp+'\nstatic void advanceActions(').replace('const bool changed=stepActionFSM(next,actionMachines[b->machine],mask);','const bool changed=eventTransition(s,l,a,b->owner,next)||stepActionFSM(next,actionMachines[b->machine],mask);');
  s=s.replace('if(changed){actionPhase','a.senseHit=false;if(changed){actionPhase');
 }
 return s;
}
function eventSketch(s,runtime){
 return '#include "game_events.h"\n'+s.replace('(RULE_COUNT&&!state.gate)','!state.gate').replace('tileMap.setCamera(c.x,c.y);', 'for(unsigned i=0;i<doorCount;++i){const auto& d=doorDefs[i];if(d.level==state.level)'+(runtime?'runtimeLevel().map[d.y*runtimeLevel().w+d.x]':'activeMap[d.y*levels[state.level].w+d.x]')+'=state.eventDoors[i]?d.openTile:d.closedTile;}\n    tileMap.setCamera(c.x,c.y);');
}
function inventorySource(s,p,runtime){
 const I=E.inventory;
 s=s.replace('#include "game_events.h"','#include "game_events.h"\n#include "inventory.h"');
 s=s.replace('static int eventDoorAt(',I.cpp+'\nstatic int eventDoorAt(');
 // Revive is used only when action bindings can spawn an authored slot.
 if(!J.used(p)||!J.plan(p).actions.some(a=>a.kind==='spawn'))s=s.replace('static void reviveObject(', 'static inline void reviveObject(');
 s=s.replace('s.eventDoors[i]=doorDefs[i].initialOpen','s.eventDoors[i]=bool(s.progress.doors[i])');
 s=s.replace('case 6:pass=!s.eventDoors[r.slot];break;','case 6:pass=!s.eventDoors[r.slot];break;case 7:pass=s.progress.qty[r.slot]>=r.test;break;case 8:pass=s.progress.flags[r.slot]==r.test;break;');
 s=s.replace('if(!next&&old){bool blocked','if(!inventoryDoorAllowed(s,r.target,next)){++e.doorBlocked;continue;}if(!next&&old){bool blocked');
 s=s.replace('s.eventDoors[r.target]=next;if(next!=old)','s.eventDoors[r.target]=next;s.progress.doors[r.target]=next;if(next!=old)');
 s=s.replace('else if(r.action==5)s.gate=bool(r.value);else e.sound=int8_t(r.value);','else if(r.action==5)s.gate=bool(r.value);else if(r.action==7)s.progress.flags[r.target]=r.value;else if(r.action==8||r.action==9){if(!inventoryChange(s,r.target,r.action==8?r.value:-r.value,e))continue;}else e.sound=int8_t(r.value);');
 s=s.replace('resetEntities(s,q);','resetEntities(s,q);restoreRetired(s,q);');
 s=s.replace('void reset(State& s){',I.restoreCpp.replace('INVENTORY_LEVEL',runtime?'runtimeLevel()':'levels[s.level]').replace('INVENTORY_SCENE',runtime?'runtimeScene()':'scenes[s.level]')+'\nvoid reset(State& s){');
 s=s.replace('s={};s.lives=START_LIVES;resetLevel(s,0);','s={};s.lives=START_LIVES;initInventory(s);resetLevel(s,0);captureCheckpoint(s,inventorySceneDefs[0].x,inventorySceneDefs[0].y);');
 s=s.replace('else{s.score=s.checkpoint;resetLevel(s,s.level);','else{restoreCheckpoint(s,s.saved,true);');
 s=s.replace('Events e={','Events e={0,0,0,-1,');
 s=s.replace('if(solid(s,l,x,s.y))break;','inventoryTryUnlock(s,x,s.y,e);if(solid(s,l,x,s.y))break;');
 s=s.replace('if(solid(s,l,s.x,y)){','inventoryTryUnlock(s,s.x,y,e);if(solid(s,l,s.x,y)){');
 s=s.replace('minInt(a.hp,PLAYER_DAMAGE)','minInt(a.hp,inventoryDamage(s))');
 s=s.replace('killEntity(s,e,unsigned(hit));','killEntity(s,e,unsigned(hit));retireObject(s,unsigned(hit));');
 s=s.replace('initEntity(s,t.a);initAction(s,t.a);','reviveObject(s,t.a);initEntity(s,t.a);initAction(s,t.a);');
 s=s.replace('if(o.type==Coin||o.type==Trigger){a.alive=false;','if(o.type==Coin||o.type==Trigger){if(!inventoryCollect(s,i,e))continue;a.alive=false;');
 s=s.replace('if(s.gate&&!s.remaining&&overlap','if(e.checkpointObject>=0){const auto& o=q.objects[e.checkpointObject];captureCheckpoint(s,o.x,o.y);}\n    if(s.gate&&!s.remaining&&overlap');
 s=s.replace('resetLevel(s,s.level+1);','resetLevel(s,s.level+1);if(!s.over)captureCheckpoint(s,inventorySceneDefs[s.level].x,inventorySceneDefs[s.level].y);');
 s=s.replace('static int clampCam(',I.saveCpp+'\nstatic int clampCam(');
 return s;
}
function worldSource(s,p,runtime){
 const W=E.world,lev=runtime?'runtimeLevel()':'levels[s.level]',scene=runtime?'runtimeScene()':'scenes[s.level]';
 s=s.replace('#include "inventory.h"','#include "inventory.h"\n#include "world_graph.h"');
 s=s.replace('static void captureCheckpoint(',W.cpp+'\nstatic void captureCheckpoint(').replace('auto& d=s.saved;d.progress=s.progress;','rememberWorld(s);auto& d=s.saved;d.progress=s.progress;');
 s=s.replace('resetLevel(s,0);captureCheckpoint(s,inventorySceneDefs[0].x,inventorySceneDefs[0].y);','resetLevel(s,WORLD_START);if(!s.over)captureCheckpoint(s,inventorySceneDefs[WORLD_START].x,inventorySceneDefs[WORLD_START].y);');
 s=s.replace('Events e={','Events e={-1,false,');
 const a=s.indexOf('    if(s.gate&&!s.remaining&&overlap'),b=s.indexOf('    return e;',a);
 if(a<0||b<0)throw Error('World engine template changed');
 s=s.slice(0,a)+`    for(unsigned i=0;i<portalCount;++i){const auto& r=portalDefs[i];if(r.from!=s.level||!overlap(s.x,s.y,r.x*16+2,r.y*16+2))continue;
      e.portal=int16_t(i);if(!portalAllowed(s,r)){e.portalBlocked=true;return e;}if(r.consume)inventoryChange(s,r.slot,-r.value,e);
      if(r.to<0){s.won=true;emit(e,Win,GOAL_SOUND);return e;}
      rememberWorld(s);const auto hp=s.hp,inv=s.invulnerability;resetLevel(s,uint8_t(r.to));if(s.over){emit(e,Over,-1);return e;}
      enterWorld(s);s.hp=hp;s.invulnerability=inv;s.x=r.tx*16+2;s.y=r.ty*16+2;s.grounded=solid(s,${lev},s.x,s.y+1);refreshActors(s,${scene});
      captureCheckpoint(s,r.tx,r.ty);emit(e,Next,GOAL_SOUND);return e;
    }
`+s.slice(b);
 s=s.replace('if(w.i!=SAVE_BYTES-4)',`for(auto v:p.world.visited)w.u8(v);
 for(auto v:p.world.ticks)w.u32(v);
 for(auto v:p.world.vars)w.u16(uint16_t(v));
 for(auto v:p.world.gates)w.u8(v);
 for(auto v:p.world.rules)w.u8(v);
 for(auto v:p.world.events)w.u8(v);
 if(w.i!=SAVE_BYTES-4)`);
 s=s.replace('if(d.level>=inventorySceneCount',`for(auto& v:p.world.visited)v=r.u8();
 for(auto& v:p.world.ticks)v=r.u32();
 for(auto& v:p.world.vars)v=r.i16();
 for(auto& v:p.world.gates)v=r.u8();
 for(auto& v:p.world.rules)v=r.u8();
 for(auto& v:p.world.events)v=r.u8();
 if(d.level>=inventorySceneCount`);
 s=s.replace('if(!spawn)return false;','for(unsigned i=0;i<portalCount;++i){const auto& a=portalDefs[i];if(a.to==d.level&&a.tx==d.x&&a.ty==d.y)spawn=true;}if(!spawn)return false;');
 s=s.replace('return restoreCheckpoint(s,d,false);',W.verifyCpp+'\n return restoreCheckpoint(s,d,false);');
 return s;
}
function worldSketch(s){const a=s.indexOf('    int gx=q.gx*16-c.x'),b=s.indexOf('\n',s.indexOf('vga.rect(gx+1',a));if(a<0||b<0)throw Error('World renderer template changed');return '#include "world_graph.h"\n'+s.slice(0,a)+`    for(unsigned i=0;i<portalCount;++i){const auto& r=portalDefs[i];if(r.from!=state.level)continue;const int x=r.x*16-c.x,y=r.y*16-c.y;if(x>=0&&y>=0&&x+15<SCREEN_W&&y+15<SCREEN_H)vga.rect(x+1,y+1,x+14,y+14,portalAllowed(state,r)?2:8);}`+s.slice(b);}
function npcSource(s,p){
 const N=E.npc;
 s=s.replace('#include "inventory.h"','#include "inventory.h"\n#include "npc.h"').replace('static void resetLevel(State& s,uint8_t i){','static void resetLevel(State& s,uint8_t i){s.talkNPC=s.talkNode=-1;');
 s=s.replace('Events step(State& s,Input input){',N.cpp+'\nEvents step(State& s,Input input){').replace('Events e={','Events e={-1,false,false,').replace('if(s.won||s.over)return e;','if(s.won||s.over)return e;if(dialogueStep(s,input,e))return e;');
 s=s.replace('if(w.i!=SAVE_BYTES-4)','for(auto v:p.quests)w.u8(v);\n if(w.i!=SAVE_BYTES-4)');
 s=s.replace('if(d.level>=inventorySceneCount','for(auto& v:p.quests)v=r.u8();\n if(d.level>=inventorySceneCount');
 s=s.replace('if(!spawn)return false;','for(unsigned i=0;i<npcCount;++i){const auto& a=npcDefs[i];if(a.level==d.level&&a.x==d.x&&a.y==d.y)spawn=true;}if(!spawn)return false;');
 s=s.replace('return restoreCheckpoint(s,d,false);','for(unsigned i=0;i<32;++i)if(p.quests[i]>(findQuest(i)?2:0))return false;\n return restoreCheckpoint(s,d,false);');
 return s;
}
function npcSketch(s){
 const overlay=`
static bool journalShown=false,talkQueued=false;
static int8_t choiceQueued=-1;
static unsigned journalPage=0;
static int wrapText(const char* text,int y,uint16_t color){
    while(*text){char line[38];unsigned n=0;while(*text&&n<37)line[n++]=*text++;line[n]=0;vga.putString(4,y,line,color);y+=12;}return y;
}
static void drawConversation(){
    if(state.talkNode>=0){const auto* n=findNPC(state.talkNPC);const auto* d=findDialogue(state.talkNode);if(!n||!d)return;
        vga.cls(0);vga.putString(4,4,n->name,2);int y=wrapText(d->text,24,3)+8;
        for(unsigned i=0;i<d->count;++i){const auto& o=d->choices[i];vga.putPrintf(4,y,choiceAvailable(state,o)?3:8,"%u. %s",i+1,o.label);y+=16;}
        vga.putString(4,218,"1-4 choose | T close",2);
    }else if(journalShown){vga.cls(0);vga.putString(4,4,"QUEST JOURNAL",2);const unsigned total=questCount?((questCount+5)/6):1;vga.putPrintf(4,20,3,"Page %u/%u",journalPage+1,total);
        for(unsigned i=journalPage*6,y=40;i<questCount&&i<journalPage*6+6;++i,y+=27){const auto& q=questDefs[i];vga.putString(4,int(y),q.title,3);vga.putString(4,int(y+12),state.progress.quests[q.id]==0?"Not started":state.progress.quests[q.id]==1?"Active":"Completed",2);}
        vga.putString(4,218,"N next page | J close",2);
    }
}
`;
 s='#include "npc.h"\n'+s.replace('static void readControls(){',overlay+'\nstatic void readControls(){');
 s=s.replace("case 'a':case 'A':",`case 't':case 'T':talkQueued=true;journalShown=false;serialLeft=serialRight=false;break;
      case '1':case '2':case '3':case '4':choiceQueued=int8_t(0);break;
      case 'j':case 'J':if(state.talkNode<0){journalShown=!journalShown;serialLeft=serialRight=false;talkQueued=false;choiceQueued=-1;}break;
      case 'n':case 'N':if(journalShown){const unsigned total=questCount?((questCount+5)/6):1;journalPage=(journalPage+1)%total;}break;
      case 'a':case 'A':`);
 // Read serial byte once to map 1..4, preserving existing commands.
 s=s.replace('for(int i=0;i<32&&Serial.available();++i)switch(Serial.read()){','for(int i=0;i<32&&Serial.available();++i){const int key=Serial.read();switch(key){').replace("choiceQueued=int8_t(0);","choiceQueued=int8_t(key-'1');").replace('    }\n    const bool j=down(PIN_JUMP);','    }}\n    const bool j=down(PIN_JUMP);');
 s=s.replace("case 'r':case 'R':reset(state);","case 'r':case 'R':journalShown=false;talkQueued=false;choiceQueued=-1;reset(state);");
 s=s.replace('drawPlayerOrObject(state.x,state.y,','for(unsigned i=0;i<npcCount;++i){const auto& n=npcDefs[i];if(n.level==state.level)drawPlayerOrObject(n.x*16+2,n.y*16+2,n.sprite,c);}\n    drawPlayerOrObject(state.x,state.y,');
 s=s.replace('    vga.swap();','    vga.putString(4,46,"T talk | J journal",3);drawConversation();vga.swap();');
 s=s.replace('const Events e=step(state,{serialLeft||down(PIN_LEFT),serialRight||down(PIN_RIGHT),jumpQueued,fireQueued});jumpQueued=fireQueued=false;','if(journalShown){jumpQueued=fireQueued=talkQueued=false;choiceQueued=-1;continue;}const Events e=step(state,{serialLeft||down(PIN_LEFT),serialRight||down(PIN_RIGHT),jumpQueued,fireQueued,talkQueued,choiceQueued});jumpQueued=fireQueued=talkQueued=false;choiceQueued=-1;');
 return s;
}
function inventorySketch(s,p){
 const ns='nvg'+E.inventory.fingerprint(p).toString(16).padStart(8,'0');
 const io=`
#if defined(ARDUINO_ARCH_ESP32)
#include <Preferences.h>
static void saveGame(){
    uint8_t data[Relay::SAVE_BYTES];Preferences prefs;
    if(!Relay::encodeProgress(state,data,sizeof(data))||!prefs.begin("${ns}",false)){Serial.println("Save failed");return;}
    const bool ok=prefs.putBytes("checkpoint",data,sizeof(data))==sizeof(data);prefs.end();Serial.println(ok?"Checkpoint saved":"Save failed");
}
static void loadGame(){
    uint8_t data[Relay::SAVE_BYTES];Preferences prefs;
    if(!prefs.begin("${ns}",true)){Serial.println("No saved checkpoint");return;}
    const bool valid=prefs.getBytesLength("checkpoint")==sizeof(data)&&prefs.getBytes("checkpoint",data,sizeof(data))==sizeof(data);prefs.end();
    const bool ok=valid&&Relay::decodeProgress(state,data,sizeof(data));if(ok){loadedLevel=255;serialLeft=serialRight=jumpQueued=fireQueued=false;stopSound();}Serial.println(ok?"Checkpoint loaded":"Invalid or missing checkpoint");
}
#else
static void saveGame(){Serial.println("NVS unavailable");}
static void loadGame(){Serial.println("NVS unavailable");}
#endif
`;
 return '#include "inventory.h"\n'+s.replace('static void readControls(){',io+'\nstatic void readControls(){').replace("case 'r':case 'R':","case 'e':case 'E':cycleWeapon(state);break;\n      case 'h':case 'H':useHeal(state);break;\n      case 's':case 'S':saveGame();break;\n      case 'l':case 'L':loadGame();break;\n      case 'r':case 'R':").replace('if(state.won)vga.putString','vga.putPrintf(2,30,3,"Weapon %d | DMG %u | Checkpoint %u:%u,%u",int(state.progress.equipped),inventoryDamage(state),unsigned(state.saved.level+1),unsigned(state.saved.x),unsigned(state.saved.y));\n    for(unsigned i=0,shown=0;i<itemCount&&shown<8;++i){const auto& t=itemDefs[i];if(!state.progress.qty[t.id])continue;const int x=2+int(shown++)*39;figures.putSprite(x,SCREEN_H-18,0,t.sprite);vga.putPrintf(x+17,SCREEN_H-16,3,"%u",unsigned(state.progress.qty[t.id]));}\n    if(state.won)vga.putString');
}

function cutsceneExport(f,p){
 const C=E.cutscenes;
 f['cutscenes.h']=C.header(p,'cutscenes');f['animations.h']=C.header(p,'animations');
 f['game_engine.h']=f['game_engine.h'].replace('struct State {','struct State { int16_t cutTime;').replace('void reset(State& s);','struct CutFrame { bool active,camera,actor; int16_t cx,cy,x,y,sprite; const char* caption; };\nCutFrame cutFrame(const State& s);\nvoid reset(State& s);');
 let cpp=f['game_engine.cpp'];
 cpp=replaceOnce(cpp,'#include "game_engine.h"','#include "game_engine.h"\n#include "cutscenes.h"\n#include "animations.h"');
 cpp=replaceOnce(cpp,'static void resetLevel(State& s,uint8_t i){','static void resetLevel(State& s,uint8_t i){s.cutTime=-1;for(unsigned k=0;k<cutCount;++k)if(cutDefs[k].level==i)s.cutTime=0;');
 cpp=replaceOnce(cpp,'Events step(State& s,Input input){',C.cpp+'\nEvents step(State& s,Input input){');
 cpp=replaceOnce(cpp,'if(s.won||s.over)return e;','if(s.won||s.over)return e;if(advanceCut(s,e))return e;');
 if(E.inventory.used(p))cpp=replaceOnce(cpp,'s.sceneTick=d.sceneTick;s.gate=d.gate;','s.sceneTick=d.sceneTick;if(d.sceneTick)s.cutTime=-1;s.gate=d.gate;');
 f['game_engine.cpp']=cpp;
 let sketch=f['PlatformGame.ino'];
 sketch=replaceOnce(sketch,'const Camera c=camera(state);','const CutFrame cine=cutFrame(state);const Camera c=cine.camera?Camera{cine.cx,cine.cy}:camera(state);');
 sketch=replaceOnce(sketch,'vga.swap();',[
 'if(cine.active){',
 '        if(cine.actor)drawPlayerOrObject(cine.x,cine.y,uint8_t(cine.sprite),c);',
 '        const char* p=cine.caption;for(int y=182;*p&&y<=206;y+=12){char line[37];unsigned n=0;while(*p&&n<36)line[n++]=*p++;line[n]=0;vga.putString(4,y,line,3);}',
 '    }','    vga.swap();'].join('\n'));
 f['PlatformGame.ino']=sketch;
 f['README.md']+='\nCutscene & Animation Studio 0.32: cutscenes.h and animations.h contain authored camera/overlay sprite keys, ASCII captions, sound cues and V0-V7 assignments. Plays once on each scene entry at 60 Hz while physics is frozen. Timeline state is transient; a checkpoint with nonzero sceneTick resumes gameplay. Camera is presentation-only and does not alter collision. Native hardware testing pending.\n';
}
function guiExport(f,p){
 const G=E.gui,I=E.inventory.used(p);Object.assign(f,G.headers(p));
 f['game_engine.h']=f['game_engine.h'].replace('void reset(State& s);','void reset(State& s);\nvoid resetAt(State& s,uint8_t i);');
 f['game_engine.cpp']=f['game_engine.cpp'].replace(/void reset\(State& s\)\{([^\n]*)\}/,(_,body)=>'void resetAt(State& s,uint8_t i){if(i>=LEVEL_COUNT)i='+G.startLevel(p)+';'+body.replace(/resetLevel\(s,(?:0|WORLD_START)\)/,'resetLevel(s,i)').replace(/inventorySceneDefs\[(?:0|WORLD_START)\]/g,'inventorySceneDefs[i]')+'}\nvoid reset(State& s){resetAt(s,'+G.startLevel(p)+');}');
 let s=f['PlatformGame.ino'];
 const code=`
static GuiState guiState;
static unsigned guiItems(){
    ${I?'unsigned n=0;for(unsigned i=0;i<itemCount;++i)if(state.progress.qty[itemDefs[i].id])++n;return n;':'return 0;'}
}
static unsigned guiQuantity(){
    ${I?'unsigned n=0;for(unsigned i=0;i<itemCount;++i)n+=state.progress.qty[itemDefs[i].id];return n;':'return 0;'}
}
static uint16_t guiCode(const char*& p){
    const unsigned a=uint8_t(*p++);if(a<128)return a;
    if((a&224)==192&&*p){const unsigned b=uint8_t(*p++);return uint16_t(((a&31)<<6)|(b&63));}return '?';
}
static void guiText(const char* p,int x,int y,int scale,uint8_t fg){
    while(*p&&x+5*scale<=320){const uint16_t c=guiCode(p);const FontGlyph* g=nullptr;
        for(unsigned i=0;i<FONT_COUNT;++i)if(guiFont[i].code==c){g=&guiFont[i];break;}
        if(!g)for(unsigned i=0;i<FONT_COUNT;++i)if(guiFont[i].code=='?'){g=&guiFont[i];break;}
        if(g)for(int j=0;j<7;++j)for(int i=0;i<5;++i)if(g->rows[j]&(16>>i))vga.fillRect(x+i*scale,y+j*scale,x+(i+1)*scale-1,y+(j+1)*scale-1,fg);
        x+=6*scale;
    }
}
static void drawGui(){
    const GuiMenu& d=guiMenus[guiState.screen];vga.cls(d.bg);guiText(d.title,d.tx,d.ty,d.scale,d.accent);
    unsigned n=guiState.screen==Levels?LEVEL_COUNT:guiState.screen==Inventory?guiItems():d.count;
    unsigned first=guiState.cursor/6*6;
    if(!n)guiText("\\320\\237\\320\\243\\320\\241\\320\\242\\320\\236",d.x,d.y,1,d.fg);
    for(unsigned i=first;i<n&&i<first+6;++i){
        const unsigned y=d.y+(i-first)*d.gap;const uint8_t fg=i==guiState.cursor?d.accent:d.fg;
        if(i==guiState.cursor)guiText(">",d.x,y,1,fg);
        if(guiState.screen==Levels)guiText(guiLevelNames[i],d.x+12,y,1,fg);
        else if(guiState.screen==Inventory){
            ${I?'unsigned index=0;for(unsigned j=0;j<itemCount;++j){const auto& t=itemDefs[j];if(!state.progress.qty[t.id])continue;if(index++==i){char row[160];snprintf(row,sizeof(row),"%s X%u",guiItemNames[j],unsigned(state.progress.qty[t.id]));guiText(row,d.x+12,y,1,fg);break;}}':''}
        }else guiText(d.labels[i],d.x+12,y,1,fg);
    }
    if(n>6){char page[24];snprintf(page,sizeof(page),"%u/%u",first/6+1,(n+5)/6);guiText(page,4,230,1,d.fg);}
}
static void drawHUD(){
    for(unsigned i=0;i<5;++i){const auto& h=hudWidgets[i];if(!h.enabled)continue;char val[32],row[100];
        switch(i){case 0:snprintf(val,sizeof(val),"%u",unsigned(${E.entitySystem.used(p)?'state.hp':'state.lives'}));break;case 1:snprintf(val,sizeof(val),"%lu",(unsigned long)state.score);break;case 2:snprintf(val,sizeof(val),"%u",unsigned(state.lives));break;case 3:snprintf(val,sizeof(val),"%u/%u",unsigned(state.level+1),unsigned(LEVEL_COUNT));break;default:snprintf(val,sizeof(val),"%u",guiQuantity());break;}
        snprintf(row,sizeof(row),"%s %s",h.label,val);int width=0;const char* q=row;while(*q){guiCode(q);width+=6;}int end=h.x+width-1;if(end>319)end=319;if(end>=h.x)vga.fillRect(h.x,h.y,end,h.y+6,h.bg);guiText(row,h.x,h.y,1,h.fg);
    }
}
static bool guiHandle(int key){
    int cmd=-1;switch(key){case 'p':case 'P':case 27:cmd=3;break;case 'i':case 'I':cmd=4;break;
        case 'w':case 'W':cmd=0;break;case 's':case 'S':cmd=1;break;case '\\r':case ' ':cmd=2;break;}
    if(guiState.screen==Game&&cmd!=3&&cmd!=4)return false;
    if(cmd>=0){const int launch=guiCommand(guiState,cmd,LEVEL_COUNT,guiItems());if(launch>=0){resetAt(state,uint8_t(launch));loadedLevel=255;}serialLeft=serialRight=jumpQueued=fireQueued=false;stopSound();${E.npc.used(p)?'talkQueued=false;choiceQueued=-1;journalShown=false;':''}}
    return true;
}
`;
 // Insert helpers after all optional subsystem declarations.
 s='#include "gui.h"\n#include "hud.h"\n#include "fonts.h"\n#include <stdio.h>\n'+s.replace('static void readControls(){',code+'\nstatic void readControls(){');
 if(s.includes('const int key=Serial.read();switch(key)'))s=s.replace('const int key=Serial.read();switch(key)','const int key=Serial.read();if(guiHandle(key))continue;switch(key)');
 else {s=s.replace('for(int i=0;i<32&&Serial.available();++i)switch(Serial.read()){','for(int i=0;i<32&&Serial.available();++i){const int key=Serial.read();if(guiHandle(key))continue;switch(key){');s=s.replace('    const bool j=down(PIN_JUMP);','    }\n    const bool j=down(PIN_JUMP);');}
 s=s.replace('static void render(){','static void render(){\n    if(guiState.screen!=Game){drawGui();vga.swap();return;}');
 s=s.replace(/^    vga\.putPrintf\(2,2,3,"Level .*$/m,'    drawHUD();').replace(/^    vga\.putPrintf\(2,30,3,"Weapon .*\n/m,'').replace(/^    for\(unsigned i=0,shown=0;.*\n/m,'').replace(/^    if\(state\.(?:won|over)\)vga\.putString.*\n/gm,'');
 s=s.replace('for(unsigned n=0;n<4&&acc>=16667;++n){','if(guiState.screen!=Game){acc=0;jumpQueued=fireQueued=false;render();return;}\n    for(unsigned n=0;n<4&&acc>=16667;++n){');
 s=s.replace('if(e.sound>=0)playSound(e.sound,millis());','if(e.sound>=0)playSound(e.sound,millis());\n        if(state.won||state.over){guiOpen(guiState,state.won?GuiWin:GuiOver);stopSound();acc=0;break;}');
 f['PlatformGame.ino']=s;f['README.md']+='\nGUI & HUD 0.33: gui.h, hud.h and fonts.h contain editable Indexed8 screens and 5x7 pixel font. Serial W/S navigate, Enter/Space confirm, P back/pause, I inventory. Choose level starts a fresh game; inventory is read-only. Gameplay controls unchanged. Hardware testing pending.\n';
}

function files(p){
 const d=E.diagnose(p);if(!d.ok)throw Error(d.issues.join('; '));const c=E.config(p),runtime=R.config(p).enabled?R.plan(p,S,E):null;if(runtime&&!runtime.ok)throw Error(runtime.issues.join('; '));if(V.rules(p).length&&c.code)throw Error('Визуальные правила требуют стандартный C++ шаблон');const q={...p,romName:'',romBase64:null,entries:[],labels:{}};delete q.analysis;delete q.logic;
 const names=['Coin','Enemy','Hazard','Trigger'];
 let cfg='#pragma once\n#include "game_engine.h"\nnamespace Relay {\n';
 const values={SCREEN_W:E.W,SCREEN_H:E.H,MAX_MAP_CELLS:d.mapBytes,PLAYER_SPRITE:c.sprite,PLAYER_FRAMES:c.frames,ANIM_TICKS:c.animTicks,MOVE_SPEED:c.speed,JUMP_SPEED:c.jump,GRAVITY:c.gravity,MAX_FALL:c.maxFall,START_LIVES:c.lives,JUMP_SOUND:c.jumpSound,HURT_SOUND:c.hurtSound,GOAL_SOUND:c.goalSound};
 for(const [k,v] of Object.entries(values))cfg+='static constexpr int '+k+' = '+v+';\n';
 if(!runtime){for(let i=0;i<p.levels.length;i++){const l=E.level(p,i);cfg+='static const ObjectDef scene_'+i+'[] = {\n'+(l.objects.length?l.objects.map(o=>'    {'+[names[E.TYPES.indexOf(o.type)],o.x,o.y,o.sprite,o.frames,o.required?'true':'false',o.range,o.speed,o.sound].join(', ')+'},').join('\n'):'    {Coin,0,0,0,1,false,0,1,-1},')+'\n};\n';}
 cfg+='static const SceneDef scenes[] = {\n'+p.levels.map((_,i)=>{const l=E.level(p,i);return '    {'+[l.sx,l.sy,l.gx,l.gy,l.objects.length,'scene_'+i].join(', ')+'},';}).join('\n')+'\n};\n';}cfg+=V.cpp(p)+'}\n';
 const root='PlatformGame/',f={'PlatformGame.ino':INO,'game_engine.h':HPP,'game_engine.cpp':c.code||CPP,'game_config.h':cfg,'platform_config.h':PLATFORM,'tiles.h':S.header(p,'tiles'),'sprites.h':S.header(p,'sprites'),'palette.h':S.header(p,'palette'),'levels.h':S.header(p,'levels'),'audio.h':S.header(p,'audio'),'project.nesvga.json':S.serialize(q),'README.md':'# PlatformGame / NES VGA Studio 0.13\nOriginal native platformer, no ROM/emulator. Open PlatformGame.ino in Arduino IDE with VGA_esp32s3 installed and correct ESP32-S3 board/PSRAM settings. Serial 115200: A/D hold horizontal direction, X stops, W/space jumps, F fires, R resets. Configure optional buttons/buzzer only after checking GPIO assignments. engine rules use deterministic integer 60 Hz ticks; a fixed accumulator limits catch-up. Browser plays standard JS rules; edited C++ runs only after compilation. Exit requires collection/activation of required objects and the visual gate. Visual rule definitions are generated in game_config.h. Host tests use VGA API stubs; hardware validation required.\n'};
 if(runtime){const generated=R.generate(p,runtime);f['levels.h']=generated.header;f['runtime_levels.cpp']=generated.cpp;f['game_engine.cpp']=runtimeEngine();f['PlatformGame.ino']=runtimeSketch();f['README.md']+='\nRuntime Loader 0.22: levels.h + runtime_levels.cpp store raw/RLE streams and packed object records. A single active map/collision/object buffer is loaded at scene transitions. Bound kernels are called when selected; no original NES runtime. See runtime-memory.json for logical payload estimates. Use Relay::runtimeMemory() for compiled structure sizes; verify actual Flash/RAM/PSRAM on hardware.\n';f['runtime-memory.json']=JSON.stringify({schema:runtime.schema,stats:runtime.stats,levels:runtime.rows.map(l=>({index:l.index,name:l.name,w:l.w,h:l.h,map:l.map.kind,mapBytes:l.map.bytes.length,collision:l.collision.kind,collisionBytes:l.collision.bytes.length,objects:l.count,kernel:l.map.kernel}))},null,2);}
 if(E.objectEngine.used(p)||J.used(p)||E.entitySystem.used(p)||E.eventSystem.used(p)){f['game_engine.h']=objectHeader();f['game_engine.cpp']=objectEngineSource(f['game_engine.cpp'],!!runtime);f['PlatformGame.ino']=objectSketch(f['PlatformGame.ino']);f['object_behaviors.h']=E.objectEngine.header(p);f['README.md']+='\nNative Object Engine 0.23: object_behaviors.h is an authored sparse behavior table keyed by scene and object ID. Initial modes, camera activation, swept enemy motion and animation frame ranges use C++11, no NES CPU. Up to 64 fixed object instances per level; sleeping objects preserve position and local timers. Requires standard engine source.\n';}
 if(p.nativeKernels?.length){f['native_kernels.h']=K.libraryHeader(p.nativeKernels);f['PlatformGame.ino']='#include "native_kernels.h"\n'+f['PlatformGame.ino'];f['README.md']+=runtime?'\nNative kernels: explicitly bound and byte-checked map routines are invoked by the loader; unbound ones are optional.\n':'\nNative kernels: optional standalone routines and explicitly selected input arrays. Level maps and object definitions are materialized at authoring time; the engine does not automatically run these routines.\n';}
 if(p.stateMachine?.machine){f['state_machine.h']=F.header(p.stateMachine.machine);f['README.md']+='\nState Machine Recovery 0.25: optional state_machine.h contains authored deterministic transition rules. game_actions.h compiles the bound legacy and archetype automata into a shared table; standalone state_machine.h remains available for your own adapter; see docs/game-fsm-v025.md in Studio.\n';}
 if(J.used(p)){
  f['game_actions.h']=J.header(p);
  f['game_engine.h']=actionHeader(f['game_engine.h']);
  f['game_engine.cpp']=actionSource(f['game_engine.cpp']);
  f['PlatformGame.ino']=actionSketch(f['PlatformGame.ino']);
  f['README.md']+='\nGame Action Engine 0.26: game_actions.h links the authored FSM to per-enemy enter/tick/exit/hit actions. Eight fixed hostile projectiles; dormant non-required authored slots can be activated by spawn. No NES emulation.\n';
 }
 if(E.entitySystem.used(p)){
  f['entity_types.h']=E.entitySystem.header(p);
  f['game_engine.h']=entityHeader(f['game_engine.h']);
  f['game_engine.cpp']=entitySource(f['game_engine.cpp'],J.used(p));
  f['PlatformGame.ino']=entitySketch(f['PlatformGame.ino']);
  f['README.md']+='\nGame Entity System 0.27: reusable archetypes with a separate FSM per type, independent state/HP per actor, player hit points and invulnerability, contact damage, reward points and death actions. entity_types.h stores attributes and instance bindings; game_actions.h contains the compiled machines.\n';
 }
 if(E.eventSystem.used(p)){
  f['game_events.h']=E.eventSystem.header(p);
  f['game_engine.h']=f['game_engine.h'].replace('struct Actor {','struct Actor { bool senseHit;').replace('struct State {','struct State { bool eventDoors[32],eventUsed[96];').replace('struct Events {','struct Events { uint16_t eventCount,doorsChanged,doorBlocked; int16_t lastEvent;');
  f['game_engine.cpp']=eventSource(f['game_engine.cpp'],p);
  f['PlatformGame.ino']=eventSketch(f['PlatformGame.ino'],!!runtime);
  f['README.md']+='\nGame Event System 0.28: game_events.h stores autonomous sensors, door overlays and ordered scene event rules. Door collision is shared by actors and projectiles; occupied doors cannot close. State resets per scene; no NES CPU or ROM.\n';
 }
 if(E.inventory.used(p)){
  const I=E.inventory;f['inventory.h']=I.header(p);
  f['game_engine.h']=f['game_engine.h'].replace('struct State {',I.structs+'\nstruct State { InventoryProgress progress; SavedProgress saved;').replace('struct Events {','struct Events { uint16_t itemsGranted,itemsSpent;uint8_t unlocks;int8_t checkpointObject;').replace('void reset(State& s);','void reset(State& s);\nbool equipItem(State& s,unsigned id);bool cycleWeapon(State& s);bool useHeal(State& s,int id=-1);unsigned inventoryDamage(const State& s);bool encodeProgress(const State& s,uint8_t* data,unsigned n);bool decodeProgress(State& s,const uint8_t* data,unsigned n);');
  f['game_engine.cpp']=inventorySource(f['game_engine.cpp'],p,!!runtime);f['PlatformGame.ino']=inventorySketch(f['PlatformGame.ino'],p);
  f['README.md']+='\nGame Inventory System 0.29: inventory.h defines item, pickup, key lock, checkpoint and project signature tables. E cycles owned weapons, H uses a heal item; S writes and L reads the latest checkpoint in ESP32 Preferences/NVS (host builds report unavailable). The portable checkpoint save has a project signature and checksum, no ROM. Checkpoints capture inventory, flags, door state, collected objects and typed defeats; enemies not defeated and transient movement/projectiles reset. Native HP recovers on restore. Device NVS and timing require board tests.\n';
 }
 if(E.world.used(p)){
  const W=E.world;f['world_graph.h']=W.header(p);
  f['game_engine.h']=f['game_engine.h'].replace('struct InventoryProgress {',W.structs+'struct InventoryProgress { WorldProgress world;').replace('struct Events {','struct Events { int16_t portal;bool portalBlocked;').replace('void reset(State& s);','struct PortalDef;bool portalAllowed(const State& s,const PortalDef& r);\nvoid reset(State& s);');
  f['game_engine.cpp']=worldSource(f['game_engine.cpp'],p,!!runtime);f['PlatformGame.ino']=worldSketch(f['PlatformGame.ino']);
  f['README.md']+='\nWorld & Scene Graph 0.30: world_graph.h defines directional portals, arrival cells and conditions. World checkpoints are 2410 bytes, including visited rooms, local variables, gates, scene timers and once flags. Actors and projectiles reset on entry; inventory, doors and retired objects persist. No emulation. Hardware RAM, NVS and VGA timing need verification.\n';
 }
 if(E.npc.used(p)){
  const N=E.npc;for(const part of ['npc','dialogues','quests'])f[part+'.h']=N.header(p,part);
  f['game_engine.h']=f['game_engine.h'].replace('struct InventoryProgress {','struct InventoryProgress { uint8_t quests[32];').replace('struct State {','struct State { int16_t talkNode,talkNPC;').replace('struct Events {','struct Events { int8_t questChanged;bool trade,dialogueBlocked;').replace('bool left,right,jump,fire; Input(bool l=false,bool r=false,bool j=false,bool f=false):left(l),right(r),jump(j),fire(f){}','bool left,right,jump,fire,talk;int8_t choice; Input(bool l=false,bool r=false,bool j=false,bool f=false,bool t=false,int8_t c=-1):left(l),right(r),jump(j),fire(f),talk(t),choice(c){}').replace('void reset(State& s);','struct NPCDef;struct DialogueDef;struct ChoiceDef;const NPCDef* findNPC(int id);const DialogueDef* findDialogue(int id);bool choiceAvailable(const State& s,const ChoiceDef& o);\nvoid reset(State& s);');
  f['game_engine.cpp']=npcSource(f['game_engine.cpp'],p);f['PlatformGame.ino']=npcSketch(f['PlatformGame.ino']);
  f['README.md']+='\nNPC & Quest System 0.31: npc.h, dialogues.h and quests.h define static NPCs, branching dialogue, item trades and one-time quest rewards. T talk/close, 1-4 select, J journal, N next journal page via serial. NPC transactions create a checkpoint at the NPC cell. 32 journal bytes extend prior progress format. ASCII text for VGA font, host-verified; board test pending.\n';
 }
 if(E.cutscenes.used(p))cutsceneExport(f,p);
 if(E.gui?.used(p))guiExport(f,p);
 return Object.fromEntries(Object.entries(f).map(([k,v])=>[root+k,v]));
}
return {CPP,files,zip:p=>B.zip(files(p))};
});
