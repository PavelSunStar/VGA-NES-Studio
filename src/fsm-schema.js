/* MIT — bounded, ROM-scoped finite state machines. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESFSM=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const MAX_STATES=32,MAX_RULES=96,MAX_RUNS=4,MAX_FRAMES=240,MAX_TOTAL=720,MAX_AGE=65535;
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b,need=(v,m)=>{if(!v)throw Error(m);},identifier=s=>typeof s==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(s),maskOK=n=>int(n,0,15)&&(n&3)!==3;
function validateMachine(m){
 need(m&&Array.isArray(m.states)&&int(m.states.length,1,MAX_STATES)&&Array.isArray(m.rules)&&m.rules.length<=MAX_RULES,'Некорректный автомат: до 32 состояний / 96 переходов');
 const vals=new Set(),names=new Set();
 for(const s of m.states){need(s&&int(s.value,0,65535)&&identifier(s.name)&&!vals.has(s.value)&&!names.has(s.name),'Уникальные состояния: значение 0–65535 и имя C++');vals.add(s.value);names.add(s.name);}
 need(vals.has(m.initial),'Начальное состояние отсутствует');
 for(const t of m.rules)need(t&&vals.has(t.from)&&vals.has(t.to)&&t.from!==t.to&&int(t.inputMask,0,15)&&maskOK(t.inputValue)&&(t.inputValue&t.inputMask)===t.inputValue&&int(t.minAge,0,MAX_AGE)&&int(t.maxAge,t.minAge,MAX_AGE),'Некорректный переход: from/to, mask/value, min/max age');
 return m;
}
function validate(c){
 need(c&&c.version===1&&/^[a-f0-9]{64}$/.test(c.romSha256||'')&&int(c.warmup,0,120)&&[1,2].includes(c.width)&&int(c.address,0,2048-c.width)&&int(c.mask,1,c.width===1?255:65535)&&int(c.shift,0,c.width*8-1)&&(c.mask>>>c.shift)>0&&Array.isArray(c.scenarios)&&int(c.scenarios.length,1,MAX_RUNS),'Некорректная конфигурация State Machine Recovery');
 let total=0;const names=new Set();for(const r of c.scenarios){need(r&&identifier(r.name)&&!names.has(r.name)&&Array.isArray(r.segments)&&int(r.segments.length,1,32),'Некорректный сценарий');need(typeof r.verify==='boolean','Сценарий должен быть обучающим или проверочным');names.add(r.name);let frames=0;for(const s of r.segments){need(s&&int(s.frames,1,MAX_FRAMES)&&maskOK(s.mask),'Некорректный ввод');frames+=s.frames;}need(frames<=MAX_FRAMES,'До 240 кадров в сценарии');total+=frames;}need(total<=MAX_TOTAL,'До 720 кадров суммарно');need(c.scenarios.some(s=>!s.verify),'Нужен хотя бы один обучающий сценарий');
 if(c.machine!==null)validateMachine(c.machine);return c;
}
function fresh(hash){return {version:1,romSha256:hash,address:0x20,width:1,mask:255,shift:0,warmup:8,scenarios:[{name:'run_1',verify:false,segments:[{frames:30,mask:2},{frames:20,mask:0},{frames:20,mask:1}]}],machine:null};}
function read(mem,c){return (((mem[c.address]&255)|(c.width===2?(mem[c.address+1]&255)<<8:0))&c.mask)>>>c.shift;}
function start(m){return {value:m.initial,age:0};}
function step(m,s,input){need(maskOK(input),'Некорректный ввод');const t=m.rules.find(t=>s.value===t.from&&(input&t.inputMask)===t.inputValue&&s.age>=t.minAge&&s.age<=t.maxAge);if(t){s.value=t.to;s.age=0;}else s.age=Math.min(MAX_AGE,s.age+1);return s;}
function conflicts(m){validateMachine(m);const out=[];for(let i=0;i<m.rules.length;i++)for(let j=i+1;j<m.rules.length;j++){const a=m.rules[i],b=m.rules[j];if(a.from!==b.from||a.maxAge<b.minAge||b.maxAge<a.minAge)continue;const masks=Array.from({length:16},(_,x)=>x).filter(x=>maskOK(x)&&(x&a.inputMask)===a.inputValue&&(x&b.inputMask)===b.inputValue);if(masks.length)out.push({first:i,second:j,kind:a.to===b.to?'overlap':'priority',masks});}return out;}
function header(m){
 validateMachine(m);return ['#pragma once','#include <stdint.h>','// Authored FSM. One step per game tick; first matching rule wins.','namespace RecoveredFSM {','struct State { uint16_t value, age; };','struct Rule { uint16_t from, to, minAge, maxAge; uint8_t inputMask, inputValue; };',...m.states.map(s=>'static constexpr uint16_t State_'+s.value+' = '+s.value+'; // '+s.name),'static constexpr uint16_t Initial = '+m.initial+';','static constexpr unsigned RuleCount = '+m.rules.length+';','static const Rule Rules[] = {',...(m.rules.length?m.rules.map(t=>'  {'+[t.from,t.to,t.minAge,t.maxAge,t.inputMask,t.inputValue].join(', ')+'},'):['  {0,0,0,0,0,0},']),'};','inline void reset(State& s){ s.value=Initial; s.age=0; }','inline bool step(State& s,uint8_t buttons){','  if(buttons>15 || (buttons&3)==3) return false;','  for(unsigned i=0;i<RuleCount;++i){','    const Rule& r=Rules[i];','    if(s.value==r.from && (buttons&r.inputMask)==r.inputValue && s.age>=r.minAge && s.age<=r.maxAge){s.value=r.to;s.age=0;return true;}','  }','  if(s.age<65535u) ++s.age;','  return false;','}','} // namespace RecoveredFSM',''].join('\n');
}
return {MAX_STATES,MAX_RULES,MAX_RUNS,MAX_FRAMES,MAX_TOTAL,MAX_AGE,maskOK,validate,validateMachine,fresh,read,start,step,conflicts,header};
});
