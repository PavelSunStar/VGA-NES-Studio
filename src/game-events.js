/* MIT — deterministic scene events, door overlays and autonomous entity sensors. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./entity-system.js'):root.NESEntities,typeof module==='object'&&module.exports?require('./inventory.js'):root.NESInventory);if(c)module.exports=api;else root.NESGameEvents=api;})(typeof globalThis==='object'?globalThis:this,function(G,I){
'use strict';
const sensors=['near','far','grounded','airborne','wallAhead','touchPlayer','hit','lowHp','elapsed'];
const events=['enter','timer','switch','collect','hit','death','hurt','contact'];
const conditions=['always','varEq','varGe','varLt','scoreGe','doorOpen','doorClosed','itemGe','flagEq'];
const actions=['openDoor','closeDoor','toggleDoor','setVar','addVar','gate','sound','setFlag','giveItem','takeItem'];
const fresh=()=>({version:1,sensors:[],doors:[],rules:[]}),used=p=>p.eventSystem!==undefined,config=p=>p.eventSystem||fresh();
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b,need=(ok,msg)=>{if(!ok)throw Error('Game Event System: '+msg);};
const scene=(p,i)=>p.platformer?.levels[i];
function validate(p){
 const c=p.eventSystem;need(c&&c.version===1&&Array.isArray(c.sensors)&&c.sensors.length<=128&&Array.isArray(c.doors)&&c.doors.length<=32&&Array.isArray(c.rules)&&c.rules.length<=96,'неверная схема или лимит');
 const cells=new Set();
 for(const d of c.doors){const l=p.levels[d?.level],q=scene(p,d?.level);need(d&&int(d.level,0,p.levels.length-1)&&l&&q&&int(d.x,0,l.w-1)&&int(d.y,0,l.h-1)&&!l.col[d.y*l.w+d.x]&&int(d.closedTile,0,p.tiles.length-1)&&int(d.openTile,0,p.tiles.length-1)&&typeof d.initialOpen==='boolean','неверная дверь: нужна свободная клетка заданной сцены');const key=[d.level,d.x,d.y].join(':');need(!cells.has(key),'повтор клетки двери');cells.add(key);
 if(!d.initialOpen)need(![{x:q.sx,y:q.sy},{x:q.gx,y:q.gy},...q.objects].some(o=>o.x===d.x&&o.y===d.y),'закрытая дверь занята на старте');}
 for(const r of c.sensors){need(r&&typeof r==='object','неверный датчик');const t=p.entitySystem?.types.find(t=>t.id===r.type),m=t?.machine;need(m&&m.states.some(s=>s.value===r.from)&&m.states.some(s=>s.value===r.to)&&r.from!==r.to&&sensors.includes(r.condition)&&int(r.minAge,0,65535)&&int(r.maxAge,r.minAge,65535),'неверный переход датчика');need(r.condition==='near'||r.condition==='far'?int(r.value,1,256):r.condition==='lowHp'?int(r.value,1,255):r.value===0,'неверный порог датчика');}
 const door=(id,l)=>int(id,0,c.doors.length-1)&&c.doors[id].level===l;
 for(const r of c.rules){need(r&&typeof r==='object','неверное правило');const q=scene(p,r.level);need(int(r.level,0,p.levels.length-1)&&q&&events.includes(r.event)&&conditions.includes(r.condition)&&actions.includes(r.action)&&typeof r.once==='boolean','неверное правило');const roles={switch:['trigger'],collect:['coin'],hit:['enemy'],death:['enemy'],contact:['enemy','hazard']};need(r.subject===-1||roles[r.event]&&int(r.subject,0,q.objects.length-1)&&roles[r.event].includes(q.objects[r.subject].type),'неверный объект события');need(r.event==='timer'?int(r.period,1,3600):r.period===0,'неверный период таймера');
 need(r.condition==='itemGe'?I.used(p)&&I.item(p,r.slot)&&int(r.test,1,255):r.condition==='flagEq'?I.used(p)&&int(r.slot,0,15)&&int(r.test,-32767,32767):r.condition.startsWith('var')?int(r.slot,0,7)&&int(r.test,-32767,32767):r.condition.startsWith('door')?door(r.slot,r.level)&&r.test===0:r.condition==='scoreGe'?r.slot===0&&int(r.test,0,32767):r.slot===0&&r.test===0,'неверное условие');
 need(r.action==='setFlag'?I.used(p)&&int(r.target,0,15)&&int(r.value,-32767,32767):['giveItem','takeItem'].includes(r.action)?I.used(p)&&I.item(p,r.target)&&int(r.value,1,255):r.action.endsWith('Door')?door(r.target,r.level)&&r.value===0:r.action.endsWith('Var')?int(r.target,0,7)&&int(r.value,-32767,32767):r.action==='gate'?r.target===-1&&int(r.value,0,1):r.target===-1&&int(r.value,0,p.tracks.length-1),'неверное действие');}
 return c;
}
function reset(p,s){if(!used(p))return;const c=config(p);s.eventDoors=c.doors.map((d,i)=>s.progress?!!s.progress.doors[i]:d.initialOpen);s.eventUsed=c.rules.map(()=>false);}
function initEvents(p,e){if(used(p))Object.assign(e,{eventCount:0,doorsChanged:0,doorBlocked:0,lastEvent:-1});}
function doorAt(p,s,x,y){return config(p).doors.findIndex(d=>d.level===s.level&&d.x===x&&d.y===y);}
function cell(p,s,l,x,y){const i=doorAt(p,s,x,y);return i<0?l.col[y*l.w+x]:+!s.eventDoors[i];}
function tile(p,s,l,x,y){const i=doorAt(p,s,x,y);return i<0?l.map[y*l.w+x]:config(p).doors[i][s.eventDoors[i]?'openTile':'closedTile'];}
const overlap=(x,y,a,b,w=12,h=14)=>x<a+w&&x+12>a&&y<b+h&&y+14>b;
function transition(p,l,s,i,solid){if(!used(p))return null;const a=s.objects[i],t=G.at(p,s.level,i),f=a.action.fsm,dx=Math.abs(s.x-a.x),dy=Math.abs(s.y-a.y);
 for(const r of config(p).sensors){if(r.type!==t?.id||r.from!==f.value||f.age<r.minAge||f.age>r.maxAge)continue;
 const ok=[()=>dx<=r.value&&dy<=r.value,()=>dx>r.value||dy>r.value,()=>a.grounded,()=>!a.grounded,()=>solid(l,a.x+a.dir,a.y),()=>overlap(s.x,s.y,a.x,a.y),()=>a.senseHit,()=>a.hp<=r.value,()=>true][sensors.indexOf(r.condition)]();
 if(ok)return {value:r.to,age:0};}return null;}
function run(p,q,s,e,event,subject=-1){if(!used(p))return;const c=config(p);for(let i=0;i<c.rules.length;i++){const r=c.rules[i];if(r.level!==s.level||r.event!==event||r.subject>=0&&r.subject!==subject||r.once&&s.eventUsed[i]||event==='timer'&&s.sceneTick%r.period)continue;
 const v=s.vars[r.slot];if(![true,v===r.test,v>=r.test,v<r.test,s.score>=r.test,s.eventDoors[r.slot],!s.eventDoors[r.slot],s.progress?.qty[r.slot]>=r.test,s.progress?.flags[r.slot]===r.test][conditions.indexOf(r.condition)])continue;
 e.eventCount++;e.lastEvent=i;
 if(r.action.endsWith('Door')){const d=c.doors[r.target],old=s.eventDoors[r.target],next=r.action==='openDoor'||r.action==='toggleDoor'&&!old;
 if(!I.doorAllowed(p,s,r.target,next)){e.doorBlocked++;continue;}
 if(!next&&old&&[s,...s.objects.filter(a=>a.alive)].some(a=>overlap(a.x,a.y,d.x*16,d.y*16,16,16))){e.doorBlocked++;continue;}
 s.eventDoors[r.target]=next;if(s.progress)s.progress.doors[r.target]=+next;if(next!==old)e.doorsChanged++;
 }else if(r.action==='setVar')s.vars[r.target]=r.value;else if(r.action==='addVar')s.vars[r.target]=Math.max(-32767,Math.min(32767,s.vars[r.target]+r.value));else if(r.action==='gate')s.gate=!!r.value;else if(r.action==='setFlag')s.progress.flags[r.target]=r.value;else if(r.action==='giveItem'||r.action==='takeItem'){if(!I.change(p,s,r.target,r.action==='giveItem'?r.value:-r.value,e))continue;}else e.sound=r.value;
 if(r.once)s.eventUsed[i]=true;
 }}
function deleteObject(c,l,id){return {...c,rules:c.rules.filter(r=>r.level!==l||r.subject!==id).map(r=>({...r,subject:r.level===l&&r.subject>id?r.subject-1:r.subject}))};}
function deleteDoor(c,id){return {...c,doors:c.doors.filter((_,i)=>i!==id),rules:c.rules.filter(r=>!(r.action.endsWith('Door')&&r.target===id||r.condition.startsWith('door')&&r.slot===id)).map(r=>({...r,target:r.action.endsWith('Door')&&r.target>id?r.target-1:r.target,slot:r.condition.startsWith('door')&&r.slot>id?r.slot-1:r.slot}))};}
function header(p){const c=validate(p),table=(type,name,rows)=>'static constexpr unsigned '+name+'Count='+rows.length+';\nstatic const '+type+' '+name+'Defs[] PROGMEM={'+(rows.length?rows.map(row=>'{'+row.join(',')+'}').join(','):'{}')+'};\n';
 return '#pragma once\n#include <Arduino.h>\nnamespace Relay {\nstruct DoorDef {uint8_t level,x,y,closedTile,openTile;bool initialOpen;};\nstruct SensorDef {uint16_t owner,from,to,minAge,maxAge;uint8_t condition;uint16_t value;};\nstruct SceneEventDef {uint8_t level,event;int8_t subject;uint16_t period;uint8_t condition,slot;int16_t test;uint8_t action;int8_t target;int16_t value;bool once;};\n'+table('DoorDef','door',c.doors.map(d=>[d.level,d.x,d.y,d.closedTile,d.openTile,+d.initialOpen]))+table('SensorDef','sensor',c.sensors.map(r=>[4096+r.type,r.from,r.to,r.minAge,r.maxAge,sensors.indexOf(r.condition),r.value]))+table('SceneEventDef','sceneEvent',c.rules.map(r=>[r.level,events.indexOf(r.event),r.subject,r.period,conditions.indexOf(r.condition),r.slot,r.test,actions.indexOf(r.action),r.target,r.value,+r.once]))+'}\n';}
const cpp=`
static int eventDoorAt(const State& s,int x,int y){for(unsigned i=0;i<doorCount;++i){const auto& d=doorDefs[i];if(d.level==s.level&&d.x==x&&d.y==y)return int(i);}return -1;}
static void resetEvents(State& s){for(unsigned i=0;i<doorCount;++i)s.eventDoors[i]=doorDefs[i].initialOpen;for(auto& u:s.eventUsed)u=false;}
static bool eventCell(const State& s,const LevelData& l,int x,int y){const int i=eventDoorAt(s,x,y);return i<0?bool(l.collision[y*l.w+x]):!s.eventDoors[i];}
static bool doorOverlap(int x,int y,const DoorDef& d){return x<d.x*16+16&&x+PW>d.x*16&&y<d.y*16+16&&y+PH>d.y*16;}
static void eventRun(State& s,const SceneDef& q,Events& e,unsigned ev,int subject=-1){
 for(unsigned i=0;i<sceneEventCount;++i){const auto& r=sceneEventDefs[i];if(r.level!=s.level||r.event!=ev||(r.subject>=0&&r.subject!=subject)||(r.once&&s.eventUsed[i])||(ev==1&&s.sceneTick%r.period))continue;
 bool pass=false;switch(r.condition){case 0:pass=true;break;case 1:pass=s.vars[r.slot]==r.test;break;case 2:pass=s.vars[r.slot]>=r.test;break;case 3:pass=s.vars[r.slot]<r.test;break;case 4:pass=s.score>=unsigned(r.test);break;case 5:pass=s.eventDoors[r.slot];break;case 6:pass=!s.eventDoors[r.slot];break;}if(!pass)continue;
 ++e.eventCount;e.lastEvent=int16_t(i);
 if(r.action<=2){const auto& d=doorDefs[r.target];const bool old=s.eventDoors[r.target],next=r.action==0||(r.action==2&&!old);
 if(!next&&old){bool blocked=doorOverlap(s.x,s.y,d);for(unsigned j=0;j<q.count;++j)if(s.objects[j].alive&&doorOverlap(s.objects[j].x,s.objects[j].y,d))blocked=true;if(blocked){++e.doorBlocked;continue;}}
 s.eventDoors[r.target]=next;if(next!=old)++e.doorsChanged;
 }else if(r.action==3)s.vars[r.target]=r.value;else if(r.action==4)s.vars[r.target]=int16_t(maxInt(-32767,minInt(32767,s.vars[r.target]+r.value)));else if(r.action==5)s.gate=bool(r.value);else e.sound=int8_t(r.value);
 if(r.once)s.eventUsed[i]=true;
 }}
`;
const sensorCpp=`
static bool eventTransition(const State& s,const LevelData& l,const Actor& a,unsigned owner,ActionState& next){
 const int dx=absInt(s.x-a.x),dy=absInt(s.y-a.y);
 for(unsigned i=0;i<sensorCount;++i){const auto& r=sensorDefs[i];if(r.owner!=owner||r.from!=next.value||next.age<r.minAge||next.age>r.maxAge)continue;
 bool pass=false;switch(r.condition){case 0:pass=dx<=r.value&&dy<=r.value;break;case 1:pass=dx>r.value||dy>r.value;break;case 2:pass=a.grounded;break;case 3:pass=!a.grounded;break;case 4:pass=solid(s,l,a.x+a.dir,a.y);break;case 5:pass=overlap(s.x,s.y,a.x,a.y);break;case 6:pass=a.senseHit;break;case 7:pass=a.hp<=r.value;break;case 8:pass=true;break;}
 if(pass){next.value=r.to;next.age=0;return true;}}
 return false;
}
`.replace('overlap(s.x,s.y,a.x,a.y)','(s.x<a.x+PW&&s.x+PW>a.x&&s.y<a.y+PH&&s.y+PH>a.y)');
return {sensors,events,conditions,actions,fresh,used,config,validate,reset,initEvents,cell,tile,transition,run,deleteObject,deleteDoor,header,cpp,sensorCpp};
});
