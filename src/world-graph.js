/* MIT — authored scene graph, persistent scene-local state and native tables. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESWorldGraph=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const conditions=['always','itemGe','flagEq','clear'],EXTRA=1568,MAX_PORTALS=128;
const used=p=>p.worldGraph!==undefined,fresh=()=>({version:1,start:0,portals:[]}),config=p=>p.worldGraph||fresh(),int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,need=(s,m)=>{if(!s)throw Error('World & Scene Graph: '+m);},zero=n=>Array(n).fill(0);
function safe(p,l,x,y){const m=p.levels[l];return !!m&&int(x,0,m.w-1)&&int(y,0,m.h-2)&&!m.col[y*m.w+x]&&!!m.col[(y+1)*m.w+x]&&!p.eventSystem.doors.some(d=>d.level===l&&d.x===x&&d.y===y)&&!p.platformer.levels[l]?.objects.some(o=>['enemy','hazard'].includes(o.type)&&o.x===x&&o.y===y);}
function validate(p){
 const c=p.worldGraph;need(p.inventory&&p.platformer&&p.eventSystem&&c&&c.version===1&&int(c.start,0,p.levels.length-1)&&Array.isArray(c.portals)&&c.portals.length<=MAX_PORTALS,'нужны инвентарь и корректная схема');
 const cells=new Set();
 for(const r of c.portals){need(r&&int(r.from,0,p.levels.length-1)&&safe(p,r.from,r.x,r.y)&&int(r.to,-1,p.levels.length-1)&&conditions.includes(r.condition)&&typeof r.consume==='boolean','неверный портал или небезопасная клетка');
 const k=[r.from,r.x,r.y].join(':');need(!cells.has(k),'два портала в одной клетке');cells.add(k);
 need(r.to===-1?r.tx===0&&r.ty===0:safe(p,r.to,r.tx,r.ty),'небезопасная точка прибытия');
 const t=p.inventory.items.find(t=>t.id===r.slot);need(r.condition==='itemGe'?!!t&&int(r.value,1,t.max):r.condition==='flagEq'?int(r.slot,0,15)&&int(r.value,-32767,32767):r.slot===0&&r.value===0,'неверное условие перехода');need(!r.consume||r.condition==='itemGe','расход возможен только для предмета');}
 for(const r of c.portals)if(r.to>=0)need(!cells.has([r.to,r.tx,r.ty].join(':')),'точка прибытия не должна быть порталом');
 return c;
}
function diagnostics(p){const c=config(p),seen=new Set([c.start]);let changed=true;while(changed){changed=false;for(const r of c.portals)if(seen.has(r.from)&&r.to>=0&&!seen.has(r.to)){seen.add(r.to);changed=true;}}
 return {reachable:[...seen].sort((a,b)=>a-b),unreachable:p.levels.map((_,i)=>i).filter(i=>!seen.has(i)),finish:c.portals.some(r=>r.to<0&&seen.has(r.from))};}
function init(){return {visited:zero(64),ticks:zero(64),vars:zero(512),gates:zero(64),rules:zero(64),events:zero(96)};}
function remember(p,s){if(!used(p))return;const w=s.progress.world,l=s.level;w.visited[l]=1;w.ticks[l]=s.sceneTick>>>0;w.gates[l]=+s.gate;for(let i=0;i<8;i++)w.vars[l*8+i]=s.vars[i];(p.platformer.rules||[]).forEach((r,i)=>{if(r.level===l)w.rules[i]=+!!s.ruleUsed[i];});p.eventSystem.rules.forEach((r,i)=>{if(r.level===l)w.events[i]=+!!s.eventUsed[i];});}
function enter(p,s){if(!used(p))return;const w=s.progress.world,l=s.level;if(!w.visited[l])return;s.sceneTick=w.ticks[l];s.gate=!!w.gates[l];s.vars=w.vars.slice(l*8,l*8+8);s.ruleUsed=w.rules.map((v,i)=>!!v&&p.platformer.rules?.[i]?.level===l);s.eventUsed=w.events.slice(0,p.eventSystem.rules.length).map((v,i)=>!!v&&p.eventSystem.rules[i].level===l);}
function arrival(p,l,x,y){return config(p).portals.some(r=>r.to===l&&r.tx===x&&r.ty===y);}
function allowed(s,r){return r.condition==='always'||r.condition==='clear'&&s.gate&&!s.remaining||r.condition==='itemGe'&&s.progress.qty[r.slot]>=r.value||r.condition==='flagEq'&&s.progress.flags[r.slot]===r.value;}
function at(p,s){return config(p).portals.findIndex(r=>r.from===s.level&&s.x<r.x*16+14&&s.x+12>r.x*16+2&&s.y<r.y*16+16&&s.y+14>r.y*16+2);}
function write(w,u8,u16,u32){w.visited.forEach(u8);w.ticks.forEach(u32);w.vars.forEach(u16);for(const a of [w.gates,w.rules,w.events])a.forEach(u8);}
function read(array,u16,u32){return {visited:array(64),ticks:array(64,u32),vars:array(512,u16),gates:array(64),rules:array(64),events:array(96)};}
function verify(p,w,l,sceneTick,gate,vars,ruleUsed,eventUsed){
 const n=p.levels.length;need(w.visited.every((v,i)=>v<=1&&(i<n||!v))&&w.gates.every((v,i)=>v<=1&&(w.visited[i]||!v))&&w.ticks.every((v,i)=>w.visited[i]||!v)&&w.vars.every((v,i)=>v>=-32767&&(w.visited[i>>3]||!v)),'некорректные данные комнат');
 need(w.rules.every((v,i)=>v<=1&&(!v||w.visited[p.platformer.rules?.[i]?.level]))&&w.events.every((v,i)=>v<=1&&(!v||w.visited[p.eventSystem.rules[i]?.level])),'некорректные флаги комнат');
 need(w.visited[l]&&w.ticks[l]===sceneTick&&w.gates[l]===+gate&&vars.every((v,i)=>v===w.vars[l*8+i])&&ruleUsed.every((v,i)=>v===(p.platformer.rules?.[i]?.level===l?w.rules[i]:0))&&eventUsed.every((v,i)=>v===(p.eventSystem.rules[i]?.level===l?w.events[i]:0)),'несогласованный checkpoint мира');
}
function header(p){const c=validate(p);return '#pragma once\n#include <Arduino.h>\nnamespace Relay {\nstatic constexpr int WORLD_START='+c.start+';\nstruct PortalDef {uint8_t from,x,y;int8_t to;uint8_t tx,ty,condition,slot;int16_t value;bool consume;};\nstatic constexpr unsigned portalCount='+c.portals.length+';\nstatic const PortalDef portalDefs[] PROGMEM={'+(c.portals.map(r=>'{'+[r.from,r.x,r.y,r.to,r.tx,r.ty,conditions.indexOf(r.condition),r.slot,r.value,+r.consume].join(',')+'}').join(',')||'{}')+'};\n}\n';}
const structs='struct WorldProgress {uint8_t visited[64];uint32_t ticks[64];int16_t vars[512];uint8_t gates[64],rules[64],events[96];};\n';
const cpp=`
static void rememberWorld(State& s){
 auto& w=s.progress.world;const unsigned l=s.level;w.visited[l]=1;w.ticks[l]=s.sceneTick;w.gates[l]=s.gate;
 for(unsigned i=0;i<8;++i)w.vars[l*8+i]=s.vars[i];
 for(unsigned i=0;i<RULE_COUNT;++i)if(visualRules[i].level==l)w.rules[i]=s.ruleUsed[i];
 for(unsigned i=0;i<sceneEventCount;++i)if(sceneEventDefs[i].level==l)w.events[i]=s.eventUsed[i];
}
static void enterWorld(State& s){
 const auto& w=s.progress.world;const unsigned l=s.level;if(!w.visited[l])return;
 s.sceneTick=w.ticks[l];s.gate=w.gates[l];for(unsigned i=0;i<8;++i)s.vars[i]=w.vars[l*8+i];
 for(unsigned i=0;i<RULE_COUNT;++i)s.ruleUsed[i]=visualRules[i].level==l&&w.rules[i];
 for(unsigned i=0;i<sceneEventCount;++i)s.eventUsed[i]=sceneEventDefs[i].level==l&&w.events[i];
}
bool portalAllowed(const State& s,const PortalDef& r){return r.condition==0||(r.condition==3&&s.gate&&!s.remaining)||(r.condition==1&&s.progress.qty[r.slot]>=r.value)||(r.condition==2&&s.progress.flags[r.slot]==r.value);}
`;
const verifyCpp=`
 const auto& w=p.world;
 for(unsigned i=0;i<64;++i){if(w.visited[i]>1||(i>=inventorySceneCount&&w.visited[i])||w.gates[i]>1||(!w.visited[i]&&(w.gates[i]||w.ticks[i])))return false;}
 for(unsigned i=0;i<512;++i)if(w.vars[i]<-32767||(!w.visited[i/8]&&w.vars[i]))return false;
 for(unsigned i=0;i<64;++i)if(w.rules[i]>1||(w.rules[i]&&(i>=RULE_COUNT||!w.visited[visualRules[i].level])))return false;
 for(unsigned i=0;i<96;++i)if(w.events[i]>1||(w.events[i]&&(i>=sceneEventCount||!w.visited[sceneEventDefs[i].level])))return false;
 if(!w.visited[d.level]||w.ticks[d.level]!=d.sceneTick||w.gates[d.level]!=d.gate)return false;
 for(unsigned i=0;i<8;++i)if(d.vars[i]!=w.vars[d.level*8+i])return false;
 for(unsigned i=0;i<64;++i)if(d.ruleUsed[i]!=(i<RULE_COUNT&&visualRules[i].level==d.level?w.rules[i]:0))return false;
 for(unsigned i=0;i<96;++i)if(d.eventUsed[i]!=(i<sceneEventCount&&sceneEventDefs[i].level==d.level?w.events[i]:0))return false;
`;
return {conditions,MAX_PORTALS,EXTRA,used,fresh,config,safe,validate,diagnostics,init,remember,enter,arrival,allowed,at,write,read,verify,header,structs,cpp,verifyCpp};
});
