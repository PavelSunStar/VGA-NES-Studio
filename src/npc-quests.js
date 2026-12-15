/* MIT — bounded NPC conversations, atomic trade and persistent quests. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESNPC=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const MAX_NPC=32,MAX_NODE=128,MAX_QUEST=32,EXTRA=32;
const conditions=['always','itemGe','flagEq','questEq'],actions=['none','startQuest','completeQuest','trade','setFlag'],states=['Не начато','Активно','Завершено'];
const used=p=>p.npcSystem!==undefined,fresh=()=>({version:1,npcs:[],nodes:[],quests:[]}),config=p=>p.npcSystem||fresh();
const int=(n,l,h)=>Number.isInteger(n)&&n>=l&&n<=h,need=(b,m)=>{if(!b)throw Error('NPC & Quest: '+m);};
const ascii=(s,n)=>typeof s==='string'&&s.length>=1&&s.length<=n&&/^[ -~]+$/.test(s)&&!!s.trim();
const item=(p,id)=>p.inventory?.items.find(t=>t.id===id),quest=(p,id)=>config(p).quests.find(q=>q.id===id),node=(p,id)=>config(p).nodes.find(q=>q.id===id),npc=(p,id)=>config(p).npcs.find(q=>q.id===id);
const legalItem=(p,id,n)=>!!item(p,id)&&int(n,1,item(p,id).max);
const optionalItem=(p,id,n)=>id===-1?n===0:legalItem(p,id,n);
function safe(p,l,x,y){const m=p.levels[l];return !!m&&int(x,0,m.w-1)&&int(y,0,m.h-2)&&!m.col[y*m.w+x]&&!!m.col[(y+1)*m.w+x]&&!p.eventSystem.doors.some(d=>d.level===l&&d.x===x&&d.y===y)&&!p.platformer.levels[l]?.objects.some(o=>o.x===x&&o.y===y)&&!p.worldGraph?.portals.some(r=>r.from===l&&r.x===x&&r.y===y);}
function validate(p){
 const c=p.npcSystem;need(p.inventory&&p.platformer&&p.eventSystem&&c?.version===1&&Array.isArray(c.npcs)&&Array.isArray(c.nodes)&&Array.isArray(c.quests),'нужны инвентарь и корректная схема');
 for(const [a,limit] of [[c.npcs,MAX_NPC],[c.nodes,MAX_NODE],[c.quests,MAX_QUEST]])need(a.length<=limit&&a.every(x=>x&&int(x.id,0,limit-1))&&new Set(a.map(x=>x.id)).size===a.length,'неверный или повторяющийся ID');
 const cells=new Set();
 for(const n of c.npcs){need(ascii(n.name,24)&&int(n.level,0,p.levels.length-1)&&safe(p,n.level,n.x,n.y)&&int(n.sprite,0,p.sprites.length-1)&&p.sprites[n.sprite].w<=16&&p.sprites[n.sprite].h<=16&&node(p,n.root),'NPC: имя ASCII, безопасная клетка, спрайт ≤16 и существующий диалог');const k=[n.level,n.x,n.y].join(':');need(!cells.has(k),'NPC в одной клетке');cells.add(k);}
 for(const q of c.quests){need(ascii(q.title,30)&&ascii(q.description,92)&&optionalItem(p,q.needItem,q.needAmount)&&typeof q.consume==='boolean'&&(!q.consume||q.needItem>=0)&&optionalItem(p,q.rewardItem,q.rewardAmount)&&!(q.needItem>=0&&q.needItem===q.rewardItem)&&int(q.rewardScore,0,9999),'задание: ASCII, требование, награда или количество');}
 for(const d of c.nodes){need(ascii(d.text,120)&&Array.isArray(d.choices)&&d.choices.length<=4,'диалог: ASCII 1–120, до 4 ответов');for(const o of d.choices){need(o&&ascii(o.label,30)&&conditions.includes(o.condition)&&actions.includes(o.action)&&(o.next===-1||node(p,o.next)),'ответ/ветка диалога');
 need(o.condition==='always'?o.slot===0&&o.test===0:o.condition==='itemGe'?legalItem(p,o.slot,o.test):o.condition==='flagEq'?int(o.slot,0,15)&&int(o.test,-32767,32767):!!quest(p,o.slot)&&int(o.test,0,2),'условие ответа');
 need(o.action==='none'?o.target===0&&o.value===0&&o.offer===0&&o.amount===0:['startQuest','completeQuest'].includes(o.action)?!!quest(p,o.target)&&o.value===0&&o.offer===0&&o.amount===0:o.action==='setFlag'?int(o.target,0,15)&&int(o.value,-32767,32767)&&o.offer===0&&o.amount===0:legalItem(p,o.target,o.value)&&legalItem(p,o.offer,o.amount)&&o.target!==o.offer,'действие ответа');}}
 return c;
}
const init=()=>Array(MAX_QUEST).fill(0);
function verify(p,q){need(q.length===32&&q.every((v,i)=>int(v,0,quest(p,i)?2:0)),'неверный журнал');}
function arrival(p,l,x,y){return config(p).npcs.some(n=>n.level===l&&n.x===x&&n.y===y);}
function clear(p,s){if(used(p)){s.talkNPC=-1;s.talkNode=-1;}}
function nearest(p,s){let best=null,dist=Infinity;for(const n of config(p).npcs){if(n.level!==s.level)continue;const dx=Math.abs(s.x-(n.x*16+2)),dy=Math.abs(s.y-(n.y*16+2)),d=dx+dy;if(dx<=24&&dy<=18&&(d<dist||d===dist&&n.id<best.id)){best=n;dist=d;}}return best;}
function condition(p,s,o){return o.condition==='always'||o.condition==='itemGe'&&s.progress.qty[o.slot]>=o.test||o.condition==='flagEq'&&s.progress.flags[o.slot]===o.test||o.condition==='questEq'&&s.progress.quests[o.slot]===o.test;}
const capacity=(p,s,id,n)=>s.progress.qty[id]+n<=item(p,id).max;
function available(p,s,o){if(!condition(p,s,o))return false;const q=quest(p,o.target),state=s.progress.quests[o.target];
 if(o.action==='startQuest')return state===0;
 if(o.action==='completeQuest')return state===1&&(q.needItem<0||s.progress.qty[q.needItem]>=q.needAmount)&&(q.rewardItem<0||capacity(p,s,q.rewardItem,q.rewardAmount));
 if(o.action==='trade')return s.progress.qty[o.target]>=o.value&&capacity(p,s,o.offer,o.amount);
 return true;
}
function transact(p,s,o,e,I){if(!available(p,s,o))return false;const q=quest(p,o.target);
 if(o.action==='startQuest'){s.progress.quests[o.target]=1;e.questChanged=o.target;}
 else if(o.action==='completeQuest'){if(q.consume)I.change(p,s,q.needItem,-q.needAmount,e);if(q.rewardItem>=0)I.change(p,s,q.rewardItem,q.rewardAmount,e);s.score=Math.min(999999,s.score+q.rewardScore);s.progress.quests[o.target]=2;e.questChanged=o.target;}
 else if(o.action==='trade'){I.change(p,s,o.target,-o.value,e);I.change(p,s,o.offer,o.amount,e);e.trade=true;}
 else if(o.action==='setFlag')s.progress.flags[o.target]=o.value;
 if(o.action!=='none'){const n=npc(p,s.talkNPC);I.capture(p,s,n.x,n.y);}
 s.talkNode=o.next;if(o.next<0)clear(p,s);return true;
}
function step(p,s,input,e,I){if(!used(p))return false;Object.assign(e,{questChanged:-1,trade:false,dialogueBlocked:false});
 if(input.talk){if(s.talkNode>=0){clear(p,s);return true;}const n=nearest(p,s);if(n){s.talkNPC=n.id;s.talkNode=n.root;return true;}return false;}
 if(s.talkNode<0)return false;
 if(int(input.choice,0,3)){const o=node(p,s.talkNode).choices[input.choice];if(!o||!transact(p,s,o,e,I))e.dialogueBlocked=true;}
 return true; // freeze simulation while conversation is open
}
function referencesItem(p,id){return config(p).quests.some(q=>q.needItem===id||q.rewardItem===id)||config(p).nodes.some(d=>d.choices.some(o=>o.condition==='itemGe'&&o.slot===id||o.action==='trade'&&(o.target===id||o.offer===id)));}
function header(p,part){const c=validate(p),str=s=>JSON.stringify(s).replace(/\?/g,'\\?'),table=(type,name,a)=>'static constexpr unsigned '+name+'Count='+a.length+';\nstatic const '+type+' '+name+'Defs[] PROGMEM={'+(a.join(',\n')||'{}')+'};\n';
 let body='';
 if(part==='quests')body='struct QuestDef {uint8_t id;const char* title;const char* description;int8_t needItem;uint8_t needAmount;bool consume;int8_t rewardItem;uint8_t rewardAmount;uint16_t rewardScore;};\n'+table('QuestDef','quest',c.quests.map(q=>'{'+[q.id,str(q.title),str(q.description),q.needItem,q.needAmount,+q.consume,q.rewardItem,q.rewardAmount,q.rewardScore].join(',')+'}'));
 else if(part==='dialogues')body='struct ChoiceDef {const char* label;uint8_t condition,slot;int16_t test;uint8_t action,target;int16_t value;uint8_t offer,amount;int16_t next;};\nstruct DialogueDef {uint8_t id;const char* text;uint8_t count;ChoiceDef choices[4];};\n'+table('DialogueDef','dialogue',c.nodes.map(d=>'{'+[d.id,str(d.text),d.choices.length,'{'+d.choices.map(o=>'{'+[str(o.label),conditions.indexOf(o.condition),o.slot,o.test,actions.indexOf(o.action),o.target,o.value,o.offer,o.amount,o.next].join(',')+'}').join(',')+'}'].join(',')+'}'));
 else body='struct NPCDef {uint8_t id,level,x,y,sprite,root;const char* name;};\n'+table('NPCDef','npc',c.npcs.map(n=>'{'+[n.id,n.level,n.x,n.y,n.sprite,n.root,str(n.name)].join(',')+'}'));
 return '#pragma once\n#include <Arduino.h>\n'+(part==='npc'?'#include "dialogues.h"\n#include "quests.h"\n':'')+'namespace Relay {\n'+body+'}\n';
}
const cpp=`
const NPCDef* findNPC(int id){for(unsigned i=0;i<npcCount;++i)if(npcDefs[i].id==id)return &npcDefs[i];return nullptr;}
const DialogueDef* findDialogue(int id){for(unsigned i=0;i<dialogueCount;++i)if(dialogueDefs[i].id==id)return &dialogueDefs[i];return nullptr;}
static const QuestDef* findQuest(int id){for(unsigned i=0;i<questCount;++i)if(questDefs[i].id==id)return &questDefs[i];return nullptr;}
static const NPCDef* nearbyNPC(const State& s){const NPCDef* best=nullptr;int dist=9999;for(unsigned i=0;i<npcCount;++i){const auto& n=npcDefs[i];if(n.level!=s.level)continue;const int dx=absInt(s.x-(n.x*16+2)),dy=absInt(s.y-(n.y*16+2)),d=dx+dy;if(dx<=24&&dy<=18&&(d<dist||(d==dist&&best&&n.id<best->id))){best=&n;dist=d;}}return best;}
static bool choiceCondition(const State& s,const ChoiceDef& o){return o.condition==0||(o.condition==1&&s.progress.qty[o.slot]>=o.test)||(o.condition==2&&s.progress.flags[o.slot]==o.test)||(o.condition==3&&s.progress.quests[o.slot]==o.test);}
static bool roomFor(const State& s,unsigned id,unsigned n){const auto* t=inventoryItem(id);return t&&unsigned(s.progress.qty[id])+n<=t->max;}
bool choiceAvailable(const State& s,const ChoiceDef& o){
 if(!choiceCondition(s,o))return false;
 if(o.action==1)return s.progress.quests[o.target]==0;
 if(o.action==2){const auto* q=findQuest(o.target);return q&&s.progress.quests[o.target]==1&&(q->needItem<0||s.progress.qty[q->needItem]>=q->needAmount)&&(q->rewardItem<0||roomFor(s,unsigned(q->rewardItem),q->rewardAmount));}
 if(o.action==3)return s.progress.qty[o.target]>=o.value&&roomFor(s,o.offer,o.amount);
 return true;
}
static bool dialogueStep(State& s,Input input,Events& e){
 if(input.talk){if(s.talkNode>=0){s.talkNPC=s.talkNode=-1;return true;}const auto* n=nearbyNPC(s);if(n){s.talkNPC=n->id;s.talkNode=n->root;return true;}return false;}
 if(s.talkNode<0)return false;
 if(input.choice<0||input.choice>3)return true;
 const auto* d=findDialogue(s.talkNode);if(!d||input.choice>=d->count){e.dialogueBlocked=true;return true;}
 const auto& o=d->choices[input.choice];if(!choiceAvailable(s,o)){e.dialogueBlocked=true;return true;}
 if(o.action==1){s.progress.quests[o.target]=1;e.questChanged=o.target;}
 else if(o.action==2){const auto& q=*findQuest(o.target);if(q.consume)inventoryChange(s,unsigned(q.needItem),-int(q.needAmount),e);if(q.rewardItem>=0)inventoryChange(s,unsigned(q.rewardItem),q.rewardAmount,e);s.score=uint32_t(minInt(999999,int(s.score)+q.rewardScore));s.progress.quests[o.target]=2;e.questChanged=o.target;}
 else if(o.action==3){inventoryChange(s,o.target,-int(o.value),e);inventoryChange(s,o.offer,o.amount,e);e.trade=true;}
 else if(o.action==4)s.progress.flags[o.target]=o.value;
 if(o.action){const auto* n=findNPC(s.talkNPC);captureCheckpoint(s,n->x,n->y);}
 s.talkNode=o.next;if(o.next<0)s.talkNPC=-1;return true;
}
`;
return {MAX_NPC,MAX_NODE,MAX_QUEST,EXTRA,conditions,actions,states,used,fresh,config,validate,init,verify,arrival,clear,nearest,condition,available,step,referencesItem,quest,node,npc,header,cpp};
});
