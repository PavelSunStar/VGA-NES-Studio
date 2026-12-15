/* MIT — bounded, authored FSM action adapter for the native engine. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./fsm-schema.js'):root.NESFSM,c?require('./object-engine.js'):root.NESObjectEngine,c?require('./entity-system.js'):root.NESEntities,typeof module==='object'&&module.exports?require('./game-events.js'):root.NESGameEvents,typeof module==='object'&&module.exports?require('./inventory.js'):root.NESInventory);if(c)module.exports=api;else root.NESActionEngine=api;})(typeof globalThis==='object'?globalThis:this,function(F,O,G,Q,I){
'use strict';
const phases=['enter','tick','exit','hit','death'],conditions=['always','grounded','airborne','near'],kinds=['mode','velocity','direction','animation','clearAnimation','sound','shot','spawn','disable'];
const fresh=()=>({version:1,bindings:[],dormant:[],actions:[]});
const config=p=>p.actionEngine||fresh(),used=p=>!!(config(p).bindings.length||config(p).dormant.length||p.entitySystem?.bindings.some(b=>G.at(p,b.level,b.object)?.machine));
const key=(l,o)=>l*64+o, same=(r,l,o)=>r.level===l&&r.object===o,has=(rows,l,o)=>rows.some(r=>same(r,l,o));
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b,need=(b,m)=>{if(!b)throw Error('Game Action Engine: '+m);};
function validate(p,c=config(p)){
 need(c&&c.version===1&&Array.isArray(c.bindings)&&c.bindings.length<=32&&Array.isArray(c.dormant)&&c.dormant.length<=64&&Array.isArray(c.actions)&&c.actions.length<=128,'лимиты: 32 привязки, 64 слота, 128 действий');
 const m=p.stateMachine?.machine,object=r=>{need(r&&int(r.level,0,p.levels.length-1)&&int(r.object,0,63),'неверный ID');const o=p.platformer?.levels?.[r.level]?.objects[r.object];need(o,'объект не существует');return o;},seen=new Set();
 if(c.bindings.length){need(m,'нужен автомат состояний');F.validateMachine(m);}
 for(const r of c.bindings){const o=object(r),id=key(r.level,r.object);need(!seen.has(id)&&o.type==='enemy'&&o.behavior,'привязка требует уникального врага с профилем');seen.add(id);}
 for(const r of c.dormant){const o=object(r),id=key(r.level,r.object);need(!seen.has(id)&&!o.required,'слот должен быть необязательным и без FSM');seen.add(id);}
 for(const r of c.actions){object(r);need(has(c.bindings,r.level,r.object),'нет привязки действия');validateAction(p,r,m,a=>has(c.dormant,r.level,a),false);}
 for(const t of p.entitySystem?.types||[])for(const r of t.actions)validateAction(p,r,t.machine,()=>false,true);
 return c;
}
function validateAction(p,r,m,spawnOK,typed){
  need(r&&m?.states.some(s=>s.value===r.state)&&phases.includes(r.phase)&&(typed||r.phase!=='death')&&conditions.includes(r.condition)&&kinds.includes(r.kind)&&[r.a,r.b,r.c].every(Number.isInteger),'неверное действие или ссылка на состояние');
  const {a,b,c:d}=r;let ok=false;
  switch(r.kind){
   case 'mode':ok=int(a,0,4)&&b===0&&d===0;break;
   case 'velocity':ok=int(a,-16,8)&&b===0&&d===0;break;
   case 'direction':ok=[-1,1].includes(a)&&b===0&&d===0;break;
   case 'animation':ok=int(a,0,p.sprites.length-1)&&int(b,1,8)&&a+b<=p.sprites.length&&int(d,1,60)&&p.sprites.slice(a,a+b).every(im=>im.w<=16&&im.h<=16);break;
   case 'sound':ok=int(a,0,p.tracks.length-1)&&b===0&&d===0;break;
   case 'shot':ok=int(a,-1,1)&&int(b,1,6)&&int(d,1,120);break;
   case 'spawn':ok=int(a,0,63)&&spawnOK(a)&&b===0&&d===0;break;
   case 'disable':case 'clearAnimation':ok=a===0&&b===0&&d===0;break;
  }
  need(ok,'неверные параметры '+r.kind);
 }

function deleteObject(c,l,id){
 const remap=r=>({...r,object:r.level===l&&r.object>id?r.object-1:r.object}),filter=r=>!same(r,l,id);
 return {...c,bindings:c.bindings.filter(filter).map(remap),dormant:c.dormant.filter(filter).map(remap),actions:c.actions.filter(r=>filter(r)&&!(r.level===l&&r.kind==='spawn'&&r.a===id)).map(r=>({...remap(r),a:r.level===l&&r.kind==='spawn'&&r.a>id?r.a-1:r.a}))};
}
function actorSpec(p,l,i){const t=G.at(p,l,i);if(t?.machine)return {machine:t.machine,actions:t.actions};const c=config(p);return has(c.bindings,l,i)?{machine:p.stateMachine.machine,actions:c.actions.filter(r=>same(r,l,i))}:null;}
function initActor(p,s,i){const spec=actorSpec(p,s.level,i);if(spec)s.objects[i].action={fsm:F.start(spec.machine),entered:false,animBase:0,animFrames:0,animPeriod:1,animAge:0};}
function reset(p,q,s){if(!used(p))return;s.hostileShots=Array.from({length:8},()=>({x:0,y:0,dir:1,speed:0,ttl:0}));const c=config(p);q.objects.forEach((_,i)=>{const a=s.objects[i];initActor(p,s,i);if(has(c.dormant,s.level,i))a.alive=false;});}
function initEvents(e){Object.assign(e,{actionCount:0,stateChanges:0,enemyShots:0,enemyHits:0,spawns:0});}
function phase(p,l,q,s,e,i,name,solid){const a=s.objects[i],r=a.action;if(!r)return;for(const t of actorSpec(p,s.level,i).actions){
 if(!a.alive)break;
 if(t.state!==r.fsm.value||t.phase!==name)continue;
 if(t.condition==='grounded'&&!a.grounded||t.condition==='airborne'&&a.grounded||t.condition==='near'&&(Math.abs(s.x-a.x)>48||Math.abs(s.y-a.y)>48))continue;
 e.actionCount++;switch(t.kind){
 case 'mode':a.mode=t.a;break;case 'velocity':a.vy=t.a;break;case 'direction':a.dir=t.a;break;
 case 'animation':Object.assign(r,{animBase:t.a,animFrames:t.b,animPeriod:t.c,animAge:0});break;
 case 'clearAnimation':r.animFrames=0;break;case 'sound':e.sound=t.a;break;
 case 'shot':{const b=s.hostileShots.find(b=>!b.ttl),dir=t.a||a.dir;if(b){Object.assign(b,{x:a.x+(dir>0?12:-4),y:a.y+5,dir,speed:t.b,ttl:t.c});e.enemyShots++;}break;}
 case 'spawn':if(!s.objects[t.a].alive){s.objects[t.a]=O.init(q.objects[t.a],l,solid);I.revive(p,s,t.a);G.initActor(p,s,t.a);initActor(p,s,t.a);e.spawns++;}break;
 case 'disable':a.alive=false;break;
 }
 }}
function enter(p,l,q,s,e,i,solid){const a=s.objects[i];if(!a.action.entered){a.action.entered=true;phase(p,l,q,s,e,i,'enter',solid);}}
function hit(p,l,q,s,e,i,solid){const a=s.objects[i];if(!a.action||!O.active(a))return;enter(p,l,q,s,e,i,solid);phase(p,l,q,s,e,i,'hit',solid);}
function death(p,l,q,s,e,i,solid){if(s.objects[i].action)phase(p,l,q,s,e,i,'death',solid);}
function advance(p,l,q,s,e,input,solid){
 const mask=(input.left&&!input.right?1:input.right&&!input.left?2:0)|(input.jump?4:0)|(input.fire?8:0);
 for(let i=0;i<q.objects.length;i++){const a=s.objects[i],r=a.action;if(!r||!O.active(a))continue;r.animAge=(r.animAge+1)>>>0;enter(p,l,q,s,e,i,solid);if(!a.alive)continue;
 const next=Q.transition(p,l,s,i,solid)||F.step(actorSpec(p,s.level,i).machine,{...r.fsm},mask);if(Q.used(p))a.senseHit=false;
 if(next.value!==r.fsm.value){phase(p,l,q,s,e,i,'exit',solid);r.fsm=next;e.stateChanges++;if(a.alive)phase(p,l,q,s,e,i,'enter',solid);}else r.fsm=next;
 phase(p,l,q,s,e,i,'tick',solid);
 }}
function moveHostile(l,s,e,solid){for(const b of s.hostileShots||[]){if(!b.ttl)continue;--b.ttl;for(let k=0;k<b.speed;k++){
 if(solid(l,b.x,b.y,4,4)||b.y+4>l.h*16){b.ttl=0;break;}
 if(b.x<s.x+12&&b.x+4>s.x&&b.y<s.y+14&&b.y+4>s.y){b.ttl=0;e.enemyHits++;if(s.invulnerability)break;return true;}b.x+=b.dir;
 }}return false;}
// A compact machine/action table shared by all instances of each archetype.
function plan(p){
 const c=config(p),machines=[],bindings=[],actions=[];
 if(c.bindings.length){machines.push(p.stateMachine.machine);for(const b of c.bindings)bindings.push([key(b.level,b.object),key(b.level,b.object),0]);for(const a of c.actions)actions.push({...a,owner:key(a.level,a.object)});}
 for(const t of p.entitySystem?.types||[]){if(!t.machine)continue;const bs=p.entitySystem.bindings.filter(b=>b.type===t.id);if(!bs.length)continue;const machine=machines.length,owner=4096+t.id;machines.push(t.machine);for(const b of bs)bindings.push([key(b.level,b.object),owner,machine]);for(const a of t.actions)actions.push({...a,owner});}
 return {machines,bindings,actions,dormant:c.dormant.map(b=>key(b.level,b.object))};
}
function header(p){validate(p);const x=plan(p),rules=[],defs=x.machines.map(m=>{const start=rules.length;rules.push(...m.rules.map(r=>[r.from,r.to,r.minAge,r.maxAge,r.inputMask,r.inputValue]));return [m.initial,start,m.rules.length];});
 const table=(type,name,rows)=>'static constexpr unsigned '+name+'Count='+rows.length+';\nstatic const '+type+' '+name+'[] PROGMEM={\n'+(rows.map(r=>'    {' + r.join(',')+'},').join('\n')||'    {},')+'\n};\n';
 return '#pragma once\n#include <Arduino.h>\nnamespace Relay {\nstruct ActionBinding {uint16_t key,owner;uint8_t machine;};\nstruct ActionMachine {uint16_t initial,start,count;};\nstruct ActionTransition {uint16_t from,to,minAge,maxAge;uint8_t mask,value;};\nstruct ActionDef{uint16_t key,state;uint8_t phase,condition,kind;int16_t a,b,c;};\n'+table('ActionBinding','actionBindings',x.bindings)+table('ActionMachine','actionMachines',defs)+table('ActionTransition','actionTransitions',rules)+table('ActionDef','actionDefs',x.actions.map(r=>[r.owner,r.state,phases.indexOf(r.phase),conditions.indexOf(r.condition),kinds.indexOf(r.kind),r.a,r.b,r.c]))+'static constexpr unsigned DormantCount='+x.dormant.length+';\nstatic const uint16_t DormantKeys[] PROGMEM={'+(x.dormant.join(',')||'0')+'};\n}\n';
}
const cpp=`
static bool actionKey(const uint16_t* keys,unsigned count,unsigned key){for(unsigned i=0;i<count;++i)if(keys[i]==key)return true;return false;}
static const ActionBinding* actionAt(unsigned level,unsigned id){const unsigned key=level*64+id;for(unsigned i=0;i<actionBindingsCount;++i)if(actionBindings[i].key==key)return &actionBindings[i];return nullptr;}
static void initAction(State& s,unsigned i){if(const auto* b=actionAt(s.level,i)){auto& r=s.objects[i].action;r.fsm.value=actionMachines[b->machine].initial;r.fsm.age=0;r.animPeriod=1;}}
static bool stepActionFSM(ActionState& s,const ActionMachine& m,uint8_t mask){
    for(unsigned i=0;i<m.count;++i){const auto& r=actionTransitions[m.start+i];if(s.value==r.from&&(mask&r.mask)==r.value&&s.age>=r.minAge&&s.age<=r.maxAge){s.value=r.to;s.age=0;return true;}}
    if(s.age<65535u)++s.age;
    return false;
}
static void resetActions(State& s,const SceneDef& q){
    for(auto& b:s.hostileShots)b={0,0,1,0,0};
    for(unsigned i=0;i<q.count;++i){Actor& a=s.objects[i];initAction(s,i);if(actionKey(DormantKeys,DormantCount,s.level*64+i))a.alive=false;}
}
static void actionPhase(State& s,const LevelData& l,const SceneDef& q,Events& e,unsigned i,unsigned phase){
    Actor& a=s.objects[i];auto& r=a.action;const auto* bnd=actionAt(s.level,i);if(!bnd)return;
    for(unsigned j=0;j<actionDefsCount&&a.alive;++j){const ActionDef& t=actionDefs[j];
        if(t.key!=bnd->owner||t.state!=r.fsm.value||t.phase!=phase)continue;
        if((t.condition==1&&!a.grounded)||(t.condition==2&&a.grounded)||(t.condition==3&&(absInt(s.x-a.x)>48||absInt(s.y-a.y)>48)))continue;
        ++e.actionCount;
        switch(t.kind){
        case 0:a.mode=uint8_t(t.a);break;
        case 1:a.vy=t.a;break;
        case 2:a.dir=int8_t(t.a);break;
        case 3:r.animBase=uint8_t(t.a);r.animFrames=uint8_t(t.b);r.animPeriod=uint8_t(t.c);r.animAge=0;break;
        case 4:r.animFrames=0;break;
        case 5:e.sound=int8_t(t.a);break;
        case 6:for(auto& b:s.hostileShots)if(!b.ttl){const int8_t dir=t.a?int8_t(t.a):a.dir;b={int16_t(a.x+(dir>0?12:-4)),int16_t(a.y+5),dir,uint8_t(t.b),uint8_t(t.c)};++e.enemyShots;break;}break;
        case 7:if(!s.objects[t.a].alive){s.objects[t.a]=initActor(q.objects[t.a],l,behaviorAt(s.level,t.a));initAction(s,t.a);++e.spawns;}break;
        case 8:a.alive=false;break;
        }
    }
}
static void actionEnter(State& s,const LevelData& l,const SceneDef& q,Events& e,unsigned i){
    auto& r=s.objects[i].action;if(!r.entered){r.entered=true;actionPhase(s,l,q,e,i,0);}
}
static void actionHit(State& s,const LevelData& l,const SceneDef& q,Events& e,unsigned i){
    if(!actionAt(s.level,i)||!s.objects[i].alive||!s.objects[i].awake)return;
    actionEnter(s,l,q,e,i);actionPhase(s,l,q,e,i,3);
}
static void advanceActions(State& s,const LevelData& l,const SceneDef& q,Events& e,Input input){
    const uint8_t mask=(input.left&&!input.right?1:input.right&&!input.left?2:0)|(input.jump?4:0)|(input.fire?8:0);
    for(unsigned i=0;i<q.count;++i){Actor& a=s.objects[i];auto& r=a.action;const auto* b=actionAt(s.level,i);if(!a.alive||!a.awake||!b)continue;
        ++r.animAge;actionEnter(s,l,q,e,i);if(!a.alive)continue;
        auto next=r.fsm;const bool changed=stepActionFSM(next,actionMachines[b->machine],mask);
        if(changed){actionPhase(s,l,q,e,i,2);r.fsm=next;++e.stateChanges;if(a.alive)actionPhase(s,l,q,e,i,0);}else r.fsm=next;
        actionPhase(s,l,q,e,i,1);
    }
}
static bool moveHostile(State& s,const LevelData& l,Events& e){
    for(auto& b:s.hostileShots){if(!b.ttl)continue;--b.ttl;
        for(unsigned k=0;k<b.speed;++k){
            if(solid(l,b.x,b.y,4,4)||b.y+4>l.h*16){b.ttl=0;break;}
            if(b.x<s.x+12&&b.x+4>s.x&&b.y<s.y+14&&b.y+4>s.y){b.ttl=0;++e.enemyHits;return true;}b.x+=b.dir;
        }
    }return false;
}
`;
return {fresh,config,used,has,payload:p=>{const x=plan(p);return 5*x.bindings.length+2*x.dormant.length+13*x.actions.length+6*x.machines.length+10*x.machines.reduce((n,m)=>n+m.rules.length,0);},validate,deleteObject,reset,initEvents,hit,death,advance,moveHostile,header,cpp,phases,conditions,kinds,plan};
});
