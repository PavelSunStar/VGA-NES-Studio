/* MIT — reusable native entity types, explicit bindings and bounded health. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./object-engine.js'):root.NESObjectEngine,c?require('./fsm-schema.js'):root.NESFSM);if(c)module.exports=api;else root.NESEntities=api;})(typeof globalThis==='object'?globalThis:this,function(O,F){
'use strict';
const roles=['enemy','coin','hazard','trigger'],int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,need=(b,m)=>{if(!b)throw Error('Game Entity System: '+m);};
const fresh=()=>({version:1,player:{health:3,invulnerability:30,damage:1},types:[],bindings:[]});
const config=p=>p.entitySystem||fresh(),used=p=>p.entitySystem!==undefined,at=(p,l,i)=>{const c=p.entitySystem,b=c?.bindings.find(b=>b.level===l&&b.object===i);return b?c.types.find(t=>t.id===b.type):null;};
const stable=v=>v&&typeof v==='object'?(Array.isArray(v)?v.map(stable):Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])]))):v;
const fields=['sprite','frames','range','speed','sound'];
function template(id,o,name='Entity_'+id){const type=o?.type||'enemy',b=o?.behavior??(type==='enemy'?O.defaults({type,sprite:o?.sprite??0,frames:o?.frames??1}):null);return {id,name,role:type,sprite:o?.sprite??0,frames:o?.frames??1,range:o?.range??2,speed:o?.speed??1,sound:o?.sound??-1,health:type==='enemy'?3:1,touchDamage:['enemy','hazard'].includes(type)?1:0,points:type==='enemy'?50:type==='coin'?10:0,behavior:b?structuredClone(b):null,machine:null,actions:[]};}
function materialize(o,t){const next={...o,type:t.role,...Object.fromEntries(fields.map(k=>[k,t[k]]))};if(!['coin','trigger'].includes(t.role))next.required=false;if(t.behavior)next.behavior=structuredClone(t.behavior);else delete next.behavior;return next;}
function validate(p,c=config(p)){
 need(c&&c.version===1&&c.player&&int(c.player.health,1,9)&&int(c.player.invulnerability,0,120)&&int(c.player.damage,1,16)&&Array.isArray(c.types)&&c.types.length<=32&&Array.isArray(c.bindings)&&c.bindings.length<=128,'лимиты: 32 типа, 128 привязок; HP игрока 1–9, защита 0–120, урон 1–16');
 const ids=new Set(),names=new Set(),frames=(i,n)=>int(i,0,p.sprites.length-1)&&int(n,1,8)&&i+n<=p.sprites.length&&p.sprites.slice(i,i+n).every(im=>im.w<=16&&im.h<=16);
 for(const t of c.types){
  need(t&&int(t.id,0,255)&&!ids.has(t.id)&&typeof t.name==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(t.name)&&!names.has(t.name)&&roles.includes(t.role)&&frames(t.sprite,t.frames)&&int(t.range,0,8)&&int(t.speed,1,3)&&int(t.sound,-1,p.tracks.length-1)&&int(t.health,1,255)&&int(t.touchDamage,0,9)&&int(t.points,0,9999)&&Array.isArray(t.actions)&&t.actions.length<=64,'неверный тип (имя C++, параметры или ресурсы)');
  ids.add(t.id);names.add(t.name);need(t.role==='enemy'||t.health===1,'HP противника; у остальных типов 1');need(['enemy','hazard'].includes(t.role)||t.touchDamage===0,'предметы не наносят контактный урон');
  if(t.behavior!==null){O.validate(t.behavior,{type:t.role},p);for(const k of O.poses)need(frames(t.behavior[k].sprite,t.behavior[k].frames),'кадр профиля больше 16×16');}
  if(t.machine!==null){need(t.role==='enemy'&&t.behavior,'FSM требует врага с AI-профилем');F.validateMachine(t.machine);}else need(!t.actions.length,'действия требуют FSM');
 }
 const seen=new Set();for(const b of c.bindings){need(b&&int(b.level,0,p.levels.length-1)&&int(b.object,0,63)&&ids.has(b.type),'неверная привязка');const k=b.level*64+b.object,o=p.platformer?.levels?.[b.level]?.objects[b.object],t=c.types.find(t=>t.id===b.type);need(o&&!seen.has(k),'объект не существует или дублируется');seen.add(k);
  need(o.type===t.role&&fields.every(k=>o[k]===t[k])&&JSON.stringify(stable(o.behavior??null))===JSON.stringify(stable(t.behavior)),'свойства привязанного объекта редактируются в библиотеке типов');
  need(!p.actionEngine?.bindings.some(r=>r.level===b.level&&r.object===b.object),'сначала отключите legacy FSM-привязку объекта');
  need(!(t.role==='enemy'&&(p.platformer?.rules||[]).some(r=>r.level===b.level&&r.target===b.object&&r.action==='enable')),'для повторной активации типизированного врага используйте резервный слот spawn, не visual enable');
 }
 return c;
}
// Atomic authoring: materialize static fields for both native level encodings; preserve placement.
function apply(p,c,check){const next=structuredClone(p);next.entitySystem=structuredClone(c);
 for(const b of c.bindings){const q=next.platformer?.levels?.[b.level],t=c.types.find(t=>t.id===b.type);need(q?.objects[b.object]&&t,'нет объекта или типа');need(q.objects[b.object].type===t.role,'роль связанного экземпляра нельзя менять');q.objects[b.object]=materialize(q.objects[b.object],t);}
 check(next);p.entitySystem=next.entitySystem;p.platformer=next.platformer;return p;
}
function deleteObject(c,l,id){return {...c,bindings:c.bindings.filter(b=>b.level!==l||b.object!==id).map(b=>({...b,object:b.level===l&&b.object>id?b.object-1:b.object}))};}
function initActor(p,s,i){if(!used(p))return;s.objects[i].hp=at(p,s.level,i)?.health??1;}
function reset(p,q,s){if(!used(p))return;s.hp=config(p).player.health;s.invulnerability=0;q.objects.forEach((_,i)=>initActor(p,s,i));}
function initEvents(e){Object.assign(e,{damageTaken:0,enemyDamage:0,entityDeaths:0});}
function hit(p,s,e,i,damage=config(p).player.damage){const t=at(p,s.level,i),a=s.objects[i];if(!t||t.role!=='enemy'||!a.hp)return false;const amount=Math.min(a.hp,damage);a.hp-=amount;e.enemyDamage+=amount;return a.hp===0;}
function award(s,n){s.score=Math.min(999999,s.score+n);}
function death(p,s,e,i){s.objects[i].alive=false;e.entityDeaths++;award(s,at(p,s.level,i).points);}
function contact(p,l,i){return at(p,l,i)?.touchDamage??1;}
function reward(p,l,i,base){return at(p,l,i)?.points??base;}
function header(p){const c=validate(p),rows=c.types.map(t=>'    {'+[t.id,t.health,t.touchDamage,t.points].join(',')+'},'),bind=c.bindings.map(b=>'    {'+[b.level*64+b.object,b.type].join(',')+'},');return '#pragma once\n#include <Arduino.h>\nnamespace Relay {\nstatic constexpr uint8_t PLAYER_HP='+c.player.health+', PLAYER_INVULN='+c.player.invulnerability+', PLAYER_DAMAGE='+c.player.damage+';\nstruct EntityDef { uint8_t id,hp,touch; uint16_t points; };\nstruct EntityBinding { uint16_t key; uint8_t type; };\nstatic constexpr unsigned EntityTypeCount='+rows.length+', EntityBindingCount='+bind.length+';\nstatic const EntityDef entityTypes[] PROGMEM={\n'+(rows.join('\n')||'    {},')+'\n};\nstatic const EntityBinding entityBindings[] PROGMEM={\n'+(bind.join('\n')||'    {},')+'\n};\n}\n';}
const cpp=`
static const EntityDef* entityAt(unsigned level,unsigned id){
    const unsigned key=level*64+id;
    for(unsigned i=0;i<EntityBindingCount;++i)if(entityBindings[i].key==key){
        for(unsigned j=0;j<EntityTypeCount;++j)if(entityTypes[j].id==entityBindings[i].type)return &entityTypes[j];
    }return nullptr;
}
static void initEntity(State& s,unsigned i){const auto* t=entityAt(s.level,i);s.objects[i].hp=t?t->hp:1;}
static void resetEntities(State& s,const SceneDef& q){s.hp=PLAYER_HP;s.invulnerability=0;for(unsigned i=0;i<q.count;++i)initEntity(s,i);}
static bool damageEntity(State& s,Events& e,unsigned i){
    const auto* t=entityAt(s.level,i);auto& a=s.objects[i];if(!t||!a.hp)return false;const unsigned amt=minInt(a.hp,PLAYER_DAMAGE);a.hp-=amt;e.enemyDamage+=amt;return a.hp==0;
}
static void award(State& s,unsigned n){s.score=uint32_t(minInt(999999,int(s.score)+int(n)));}
static void killEntity(State& s,Events& e,unsigned i){s.objects[i].alive=false;++e.entityDeaths;award(s,entityAt(s.level,i)->points);}
static unsigned touchDamage(const State& s,unsigned i){const auto* t=entityAt(s.level,i);return t?t->touch:1;}
static unsigned entityReward(const State& s,unsigned i,unsigned base){const auto* t=entityAt(s.level,i);return t?t->points:base;}
`;
return {fresh,config,used,at,roles,template,materialize,validate,apply,deleteObject,initActor,reset,initEvents,hit,death,contact,reward,award,header,cpp,payload:p=>config(p).types.length*5+config(p).bindings.length*3+3};
});
