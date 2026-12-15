/* MIT — Deterministic authored object behavior and native C++11 profile table. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESObjectEngine=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const modes=['patrol','idle','chase','guard','hop'],poses=['idle','move','air'],activation=['always','camera'];
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k));
const defaults=o=>({version:1,ai:o.type==='enemy'?'patrol':'idle',activation:'camera',margin:32,radius:96,jump:8,gravity:1,period:45,animTicks:8,...Object.fromEntries(poses.map(k=>[k,{sprite:o.sprite,frames:o.frames}]))});
function validate(b,o,p){
 const fail=()=>{throw Error('Invalid object behavior / animation profile');};
 if(!keys(b,['version','ai','activation','margin','radius','jump','gravity','period','animTicks',...poses])||b.version!==1||!modes.includes(b.ai)||(o.type!=='enemy'&&b.ai!=='idle')||!activation.includes(b.activation)||!int(b.margin,0,128)||!int(b.radius,16,256)||!int(b.jump,4,16)||!int(b.gravity,1,3)||!int(b.period,8,180)||!int(b.animTicks,1,60))fail();
 for(const k of poses){const a=b[k];if(!keys(a,['sprite','frames'])||!int(a.sprite,0,p.sprites.length-1)||!int(a.frames,1,8)||a.sprite+a.frames>p.sprites.length)fail();}
 return b;
}
function entries(p){return Object.entries(p.platformer?.levels||{}).flatMap(([level,q])=>q.objects.flatMap((o,id)=>o.behavior?[{level:Number(level),id,o,b:o.behavior,key:Number(level)*64+id}]:[])).sort((a,b)=>a.key-b.key);}
function used(p){return entries(p).length>0;}
function payload(p){return entries(p).length*17;}
function assign(p,level,id,b){if(p.entitySystem?.bindings.some(r=>r.level===level&&r.object===id))throw Error('Измените профиль типа в Game Entity System');const o=p.platformer?.levels?.[level]?.objects[id];if(!o)throw Error('Нет объекта');if(b===null){if(p.actionEngine?.bindings.some(r=>r.level===level&&r.object===id))throw Error('Сначала удалите FSM-привязку объекта');if((p.platformer.rules||[]).some(r=>r.level===level&&r.target===id&&((r.action==='mode'&&r.value>2)||(r.condition==='modeEq'&&r.test>2))))throw Error('Удалите или измените визуальные правила с режимами 3/4 перед удалением профиля');delete o.behavior;}else{o.behavior=structuredClone(validate(b,o,p));}return o;}
function init(o,l,solid){const x=o.x*16+2,y=o.y*16+2;return {x,y,alive:true,dir:1,mode:o.behavior?modes.indexOf(o.behavior.ai):0,awake:true,vy:0,grounded:solid(l,x,y+1),moving:false,age:0,pose:0,poseTick:0};}
function refresh(q,s,c,W,H){for(let i=0;i<q.objects.length;i++){const a=s.objects[i],b=q.objects[i].behavior,m=b?.margin||0;a.awake=!b||b.activation==='always'||(a.x+12>c.x-m&&a.x<c.x+W+m&&a.y+14>c.y-m&&a.y<c.y+H+m);}}
function active(a){return a.alive&&a.awake!==false;}
function advance(l,o,a,s,solid){
 const b=o.behavior;if(!b||!active(a))return;
 a.age=(a.age+1)>>>0;
 const oldX=a.x;a.moving=false;
 if(o.type==='enemy'){
  const close=Math.abs(s.x-a.x)<=b.radius&&Math.abs(s.y-a.y)<=b.radius;
  const home=o.x*16+2,patrolLo=home-o.range*16,patrolHi=home+o.range*16,returning=a.mode===3&&!close&&(a.x<patrolLo||a.x>patrolHi);
  const chase=a.mode===2||(a.mode===3&&close),hop=a.mode===4,target=returning?home:s.x,follow=chase||returning,lo=follow?0:patrolLo,hi=follow?l.w*16-12:patrolHi;
  a.grounded=solid(l,a.x,a.y+1);
  if(hop&&close&&a.grounded&&a.age%b.period===1){a.vy=-b.jump;a.grounded=false;}
  if(a.mode!==1){
   if(follow&&a.x!==target)a.dir=Math.sign(target-a.x);
   if(!follow||a.x!==target)for(let j=0;j<o.speed;j++){
    const nx=a.x+a.dir;
    if(nx<lo||nx>hi||(follow&&(a.dir>0?nx>target:nx<target))||solid(l,nx,a.y)||(!hop&&a.grounded&&!solid(l,nx,a.y+1))){a.dir=-a.dir;break;}
    a.x=nx;
   }
  }
  a.vy=Math.min(8,a.vy+b.gravity);
  const d=a.vy;for(let i=0;i<Math.abs(d);i++){const ny=a.y+Math.sign(d);if(solid(l,a.x,ny)){a.vy=0;break;}a.y=ny;}
  a.grounded=solid(l,a.x,a.y+1);
  // Recycle the same instance at its authored spawn after falling outside the map.
  if(a.y>=l.h*16){a.x=home;a.y=o.y*16+2;a.vy=0;a.dir=1;a.grounded=solid(l,a.x,a.y+1);}
 }
 a.moving=a.x!==oldX;
 const pose=o.type==='enemy'&&!a.grounded?2:a.moving?1:0;
 if(a.pose!==pose){a.pose=pose;a.poseTick=0;}else a.poseTick=(a.poseTick+1)>>>0;
}
function frame(o,a,s,period){if(a.action?.animFrames)return a.action.animBase+Math.floor(a.action.animAge/a.action.animPeriod)%a.action.animFrames;const b=o.behavior;if(!b)return o.sprite+Math.floor(s.tick/period)%o.frames;const f=b[poses[a.pose]||'idle'];return f.sprite+Math.floor(a.poseTick/b.animTicks)%f.frames;}
function header(p){const es=entries(p);return `#pragma once
#include <Arduino.h>
#include <stdint.h>
namespace Relay {
struct BehaviorDef { uint16_t key,radius; uint8_t ai,activation,margin,jump,gravity,period,animTicks,idleSprite,idleFrames,moveSprite,moveFrames,airSprite,airFrames; };
static constexpr unsigned BEHAVIOR_COUNT=${es.length};
// Sparse sorted table: level * 64 + object ID. Const data in Flash on ESP32.
static const BehaviorDef behaviorDefs[] PROGMEM = {
${es.length?es.map(({key,b})=>'    {'+[key,b.radius,modes.indexOf(b.ai),activation.indexOf(b.activation),b.margin,b.jump,b.gravity,b.period,b.animTicks,...poses.flatMap(k=>[b[k].sprite,b[k].frames])].join(', ')+'},').join('\n'):'    {},'}
};
static inline const BehaviorDef* behaviorAt(unsigned level,unsigned id){
    const unsigned key=level*64+id;unsigned lo=0,hi=BEHAVIOR_COUNT;
    while(lo<hi){const unsigned mid=lo+(hi-lo)/2;if(behaviorDefs[mid].key<key)lo=mid+1;else hi=mid;}
    return lo<BEHAVIOR_COUNT&&behaviorDefs[lo].key==key?&behaviorDefs[lo]:nullptr;
}
}
`;}
const cpp=`
static Actor initActor(const ObjectDef& o,const LevelData& l,const BehaviorDef* b){
    Actor a={};a.x=int16_t(o.x*16+2);a.y=int16_t(o.y*16+2);a.alive=true;a.dir=1;a.mode=b?b->ai:0;
    a.awake=true;a.grounded=solid(l,a.x,a.y+1);return a;
}
static void refreshActors(State& s,const SceneDef& q){
    const Camera c=camera(s);
    for(unsigned i=0;i<q.count;++i){Actor& a=s.objects[i];const BehaviorDef* b=behaviorAt(s.level,i);
        const int m=b?b->margin:0;
        a.awake=!b||!b->activation||(a.x+12>c.x-m&&a.x<c.x+SCREEN_W+m&&a.y+14>c.y-m&&a.y<c.y+SCREEN_H+m);
    }
}
static void advanceActor(const LevelData& l,const ObjectDef& o,Actor& a,const State& s,const BehaviorDef& b){
    ++a.age;const int oldX=a.x;a.moving=false;
    if(o.type==Enemy){
        const bool close=absInt(s.x-a.x)<=b.radius&&absInt(s.y-a.y)<=b.radius;
        const int home=o.x*16+2,patrolLo=home-o.range*16,patrolHi=home+o.range*16;
        const bool chase=a.mode==2||(a.mode==3&&close),hop=a.mode==4,returning=a.mode==3&&!close&&(a.x<patrolLo||a.x>patrolHi),follow=chase||returning;
        const int target=returning?home:s.x,lo=follow?0:patrolLo,hi=follow?l.w*16-12:patrolHi;
        a.grounded=solid(l,a.x,a.y+1);
        if(hop&&close&&a.grounded&&a.age%b.period==1){a.vy=-int(b.jump);a.grounded=false;}
        if(a.mode!=1){
            if(follow&&a.x!=target)a.dir=int8_t(sign(target-a.x));
            if(!follow||a.x!=target)for(unsigned j=0;j<o.speed;++j){
                const int nx=a.x+a.dir;
                if(nx<lo||nx>hi||(follow&&(a.dir>0?nx>target:nx<target))||solid(l,nx,a.y)||(!hop&&a.grounded&&!solid(l,nx,a.y+1))){a.dir=-a.dir;break;}a.x=nx;
            }
        }
        a.vy=minInt(8,a.vy+b.gravity);const int d=a.vy;
        for(int j=0;j<absInt(d);++j){const int ny=a.y+sign(d);if(solid(l,a.x,ny)){a.vy=0;break;}a.y=ny;}
        a.grounded=solid(l,a.x,a.y+1);
        if(a.y>=l.h*16){a.x=home;a.y=o.y*16+2;a.vy=0;a.dir=1;a.grounded=solid(l,a.x,a.y+1);}
    }
    a.moving=a.x!=oldX;const uint8_t pose=o.type==Enemy&&!a.grounded?2:a.moving?1:0;
    if(a.pose!=pose){a.pose=pose;a.poseTick=0;}else ++a.poseTick;
}
uint8_t objectFrame(const State& s,const SceneDef& q,unsigned i){
    const ObjectDef& o=q.objects[i];const Actor& a=s.objects[i];const BehaviorDef* b=behaviorAt(s.level,i);
    if(!b)return frameAt(o.sprite,o.frames,s.tick);
    const unsigned base=a.pose==2?b->airSprite:a.pose==1?b->moveSprite:b->idleSprite,count=a.pose==2?b->airFrames:a.pose==1?b->moveFrames:b->idleFrames;
    return uint8_t(base+(a.poseTick/b->animTicks)%count);
}
`;
return {modes,poses,activation,defaults,validate,entries,used,payload,assign,init,refresh,active,advance,frame,header,cpp};
});
