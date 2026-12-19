import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import S from '../src/studio-core.js';import E from '../src/platformer-core.js';import X from '../src/platformer-export.js';import Demo from '../src/npc-demo.js';import {mountNPC} from '../src/npc-ui.mjs';
const html=fs.readFileSync(new URL('../studio.html',import.meta.url),'utf8');
const context=vm.createContext({console,structuredClone,Uint8Array});
for(const [,src] of html.matchAll(/<script src="([^?]+)\?[^"]+"><\/script>/g)){if(src==='src/studio-ui.js')break;vm.runInContext(fs.readFileSync(new URL('../'+src,import.meta.url),'utf8'),context,{filename:src});}
const b=context.NESNPCDemo.demo();assert.equal(context.NESInventory.encode(b.p,context.NESPlatformer.start(b.p)).length,2442);assert.ok(context.NESPlatformExport.files(b.p)['PlatformGame/npc.h']);
const ctx={fillRect(){},strokeRect(){},drawImage(){}};
class El{constructor(){this.children=[];this.value='';this.classList={toggle(){}};}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;this.value=x[0]?.value??'';}getContext(){return ctx;}}
const els=Object.fromEntries([...html.matchAll(/\bid="(nq[^"]+)"/g)].map(m=>[m[1],new El()]));
globalThis.document={getElementById:id=>{assert.ok(els[id],id);return els[id];},createElement:()=>new El()};globalThis.confirm=()=>true;
let p=S.project(),downloads=[],changes=0,opened=[];const memory=new Map(),storage={setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)??null};
const ui=mountNPC({S,E,X,Demo,getProject:()=>p,loadDemo:d=>p=d.p,download:(n,d)=>downloads.push([n,d]),onChange:()=>changes++,openGame:l=>opened.push(l),storage});
ui.show();assert.equal(els.nqZip.disabled,true);els.nqEnable.onclick();assert.ok(p.npcSystem);els.nqDemo.onclick();assert.match(els.nqSummary.textContent,/2 \/ 32 NPC · 6 \/ 128 узлов · 1 \/ 32 заданий/);
els.nqTalk.onclick();assert.match(els.nqSpeaker.textContent,/Keeper/);assert.equal(els.nqAnswer1.disabled,true);els.nqAnswer2.onclick();assert.match(els.nqLine.textContent,/return portal/);els.nqAnswer0.onclick();els.nqAnswer0.onclick();assert.equal(els.nqJournal.children[0].children[1].textContent,'Активно');els.nqAnswer0.onclick();
els.nqInput.value='2';for(let i=0;i<6;i++)els.nqStep30.onclick();assert.match(els.nqHud.textContent,/Lantern station/);assert.match(els.nqBag.textContent,/Glow ore ×1/);
els.nqInput.value='1';for(let i=0;i<40;i++)els.nqStep.onclick();els.nqTalk.onclick();assert.match(els.nqSpeaker.textContent,/Keeper/);els.nqAnswer1.onclick();assert.equal(els.nqJournal.children[0].children[1].textContent,'Завершено');assert.match(els.nqBag.textContent,/Signal key ×1/);els.nqAnswer0.onclick();els.nqSaveLocal.onclick();els.nqReset.onclick();assert.match(els.nqBag.textContent,/Signal key ×0/);els.nqLoadLocal.onclick();assert.match(els.nqBag.textContent,/Signal key ×1/);assert.match(els.nqStatus.textContent,/восстановлены/);
els.nqNode.value='-1';els.nqNode.onchange();els.nqText.value='Extra text.';els.nqNodeSave.onclick();assert.equal(p.npcSystem.nodes.length,7);
els.nqLabel.value='End';els.nqChoiceSave.onclick();assert.equal(p.npcSystem.nodes.at(-1).choices[0].label,'End');els.nqChoiceDelete.onclick();assert.equal(p.npcSystem.nodes.at(-1).choices.length,0);els.nqNodeDelete.onclick();assert.equal(p.npcSystem.nodes.length,6);
els.nqNode.value='0';els.nqNode.onchange();els.nqNodeDelete.onclick();assert.match(els.nqStatus.textContent,/NPC/);assert.equal(p.npcSystem.nodes.length,6);
els.nqQuest.value='0';els.nqQuest.onchange();els.nqRewardScore.value='150';els.nqQuestSave.onclick();assert.equal(p.npcSystem.quests[0].rewardScore,150);
els.nqNPC.value='1';els.nqNPC.onchange();els.nqName.value='Trader';els.nqNPCSave.onclick();assert.equal(p.npcSystem.npcs[1].name,'Trader');
els.nqHeaderNPC.onclick();els.nqHeaderDialogue.onclick();els.nqHeaderQuest.onclick();els.nqZip.onclick();assert.deepEqual(downloads.map(d=>d[0]),['npc.h','dialogues.h','quests.h','PlatformGame.zip']);els.nqGame.onclick();assert.deepEqual(opened,[0]);assert.ok(changes>=5);
console.log('NPC UI: classic bundle, conversations, quest journal, local save, editing validation, stable IDs and export');
