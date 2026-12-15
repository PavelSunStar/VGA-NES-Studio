/* NES VGA Studio 0.13 — bounded visual event/condition/action model. MIT. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESVisualRules=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const EVENTS=['enter','tick','jump','collect','trigger','near','fire','hit'];
const CONDITIONS=['always','varEq','varGe','varLt','scoreGe','livesLe','modeEq'];
const ACTIONS=['setVar','addVar','score','life','mode','enable','disable','gate','pulse','sound'];
const SUBJECT_EVENTS=['collect','trigger','near','hit'];
const OBJECT_ACTIONS=['mode','enable','disable'];
const MAX_RULES=64,MAX_PULSES=8,VAR_COUNT=8;
const isInt=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const rules=p=>p.platformer?.rules===undefined?[]:p.platformer.rules;
const defaults=level=>({level,event:'tick',subject:-1,condition:'always',slot:0,test:0,action:'addVar',target:-1,value:1,once:true});
function validate(p,rs=rules(p)){
 if(!Array.isArray(rs)||rs.length>MAX_RULES)throw Error('Visual rules: max '+MAX_RULES);
 for(const [i,r] of rs.entries()){
  const fail=()=>{throw Error('Invalid visual rule #'+(i+1));};
  if(!r||!isInt(r.level,0,p.levels.length-1)||!EVENTS.includes(r.event)||!CONDITIONS.includes(r.condition)||!ACTIONS.includes(r.action)||!isInt(r.slot,0,VAR_COUNT-1)||!isInt(r.test,-32767,32767)||!isInt(r.value,-32767,32767)||typeof r.once!=='boolean')fail();
  const objects=p.platformer?.levels?.[r.level]?.objects||[],n=objects.length,maxMode=objects[r.target]?.type==='enemy'&&objects[r.target]?.behavior?4:2;
  if(!isInt(r.subject,-1,n-1)||(!SUBJECT_EVENTS.includes(r.event)&&r.subject!==-1)||!isInt(r.target,-1,n-1))fail();
  if((OBJECT_ACTIONS.includes(r.action)||r.condition==='modeEq')&&r.target<0)fail();
  if(r.condition==='modeEq'&&!isInt(r.test,0,maxMode))fail();
  if(r.condition==='scoreGe'&&r.test<0)fail();
  if(r.condition==='livesLe'&&!isInt(r.test,0,9))fail();
  if(r.action==='mode'&&(!isInt(r.value,0,maxMode)||objects[r.target]?.type!=='enemy'))fail();
  if(r.action==='gate'&&!isInt(r.value,0,1))fail();
  if(r.action==='life'&&!isInt(r.value,0,9))fail();
  if(r.action==='sound'&&!isInt(r.value,0,p.tracks.length-1))fail();
  if(r.action==='pulse'&&r.event!=='fire')fail(); // one press; no auto-spam.
 }
 return true;
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function reset(s){s.vars=Array(VAR_COUNT).fill(0);s.ruleUsed=Array(MAX_RULES).fill(false);s.sceneTick=0;s.gate=true;s.facing=1;s.pulses=Array.from({length:MAX_PULSES},()=>({x:0,y:0,dir:1,ttl:0}));}
function isRequired(o){return o.required&&(o.type==='coin'||o.type==='trigger');}
function run(p,q,s,e,event,subject=-1){
 const rs=rules(p);
 for(let i=0;i<rs.length;i++){
  const r=rs[i];
  if(r.level!==s.level||r.event!==event||(r.subject>=0&&r.subject!==subject)||(r.once&&s.ruleUsed[i]))continue;
  const a=s.objects[r.target];
  const cond=r.condition;
  if(!(cond==='always'||(cond==='varEq'&&s.vars[r.slot]===r.test)||(cond==='varGe'&&s.vars[r.slot]>=r.test)||(cond==='varLt'&&s.vars[r.slot]<r.test)||(cond==='scoreGe'&&s.score>=r.test)||(cond==='livesLe'&&s.lives<=r.test)||(cond==='modeEq'&&a?.mode===r.test)))continue;
  if(r.once)s.ruleUsed[i]=true;e.ruleCount++;e.lastRule=i;
  switch(r.action){
   case 'setVar':s.vars[r.slot]=r.value;break;
   case 'addVar':s.vars[r.slot]=clamp(s.vars[r.slot]+r.value,-32767,32767);break;
   case 'score':s.score=clamp(s.score+r.value,0,999999);break;
   case 'life':s.lives=clamp(s.lives+r.value,1,9);break;
   case 'mode':a.mode=r.value;break;
   case 'enable':case 'disable':{
    const alive=r.action==='enable';if(a.alive!==alive){a.alive=alive;if(isRequired(q.objects[r.target]))s.remaining+=alive?1:-1;}break;
   }
   case 'gate':s.gate=!!r.value;break;
   case 'pulse':{const b=s.pulses.find(b=>!b.ttl);if(b){b.x=s.x+(s.facing>0?12:-4);b.y=s.y+5;b.dir=s.facing;b.ttl=60;e.shots++;}break;}
   case 'sound':e.sound=r.value;break;
  }
 }
}
function movePulses(p,l,q,s,e,solid,onHit){
 for(const b of s.pulses){if(!b.ttl)continue;
  b.ttl--;for(let k=0;k<4;k++){
   if(solid(l,b.x,b.y,4,4)||b.y+4>l.h*16){b.ttl=0;break;}
   let hit=-1;
   for(let i=0;i<q.objects.length;i++){
    const a=s.objects[i];if(a.alive&&a.awake!==false&&q.objects[i].type==='enemy'&&b.x<a.x+12&&b.x+4>a.x&&b.y<a.y+14&&b.y+4>a.y){hit=i;break;}
   }
   if(hit>=0){b.ttl=0;e.hits++;onHit?.(hit);run(p,q,s,e,'hit',hit);break;}
   b.x+=b.dir;
  }
 }
}
// Object IDs are positional; remove references to deleted IDs and reindex later IDs.
function deleteObject(rs,level,id){
 return rs.filter(r=>r.level!==level||(r.subject!==id&&r.target!==id)).map(r=>r.level===level?{...r,subject:r.subject>id?r.subject-1:r.subject,target:r.target>id?r.target-1:r.target}:r);
}
function cpp(p){
 const rs=rules(p),names=r=>[r.level,EVENTS.indexOf(r.event),r.subject,CONDITIONS.indexOf(r.condition),r.slot,r.test,ACTIONS.indexOf(r.action),r.target,r.value,r.once?'true':'false'].join(', ');
 return 'static constexpr unsigned RULE_COUNT = '+rs.length+';\nstatic const RuleDef visualRules[] = {\n'+(rs.length?rs.map(r=>'    {'+names(r)+'},').join('\n'):'    {0,0,-1,0,0,0,0,-1,0,false},')+'\n};\n';
}
return {EVENTS,CONDITIONS,ACTIONS,SUBJECT_EVENTS,OBJECT_ACTIONS,MAX_RULES,MAX_PULSES,VAR_COUNT,rules,defaults,validate,reset,run,movePulses,deleteObject,cpp};
});
