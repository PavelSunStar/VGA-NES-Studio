import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import S from '../src/studio-core.js';import E from '../src/platformer-core.js';import X from '../src/platformer-export.js';import Demo from '../src/inventory-demo.js';import {mountInventory} from '../src/inventory-ui.mjs';import {mountEvents} from '../src/event-ui.mjs';
const html=fs.readFileSync(new URL('../studio.html',import.meta.url),'utf8');
// Evaluate actual classic browser bundle in HTML order, without CommonJS globals.
const context=vm.createContext({console,structuredClone,Uint8Array});
for(const [,src] of html.matchAll(/<script src="([^?]+)\?[^"]+"><\/script>/g)){if(src==='src/studio-ui.js')break;vm.runInContext(fs.readFileSync(new URL('../'+src,import.meta.url),'utf8'),context,{filename:src});}
const browserDemo=context.NESInventoryDemo.demo();const browserState=context.NESPlatformer.start(browserDemo.p);assert.equal(browserState.progress.qty[0],0);assert.equal(context.NESInventory.encode(browserDemo.p,browserState).length,842);assert.ok(context.NESPlatformExport.files(browserDemo.p)['PlatformGame/inventory.h']);
class El{constructor(){this.children=[];this.value='';this.classList={toggle(){}};}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;this.value=x[0]?.value??'';}getContext(){return {fillRect(){},drawImage(){}};}}
const els=Object.fromEntries([...html.matchAll(/\bid="((?:iv|ev)[^"]+)"/g)].map(m=>[m[1],new El()]));
globalThis.document={getElementById:id=>{assert.ok(els[id],id);return els[id];},createElement:()=>new El()};globalThis.confirm=()=>true;
let p=S.project(),downloads=[],changes=0,opened=[];const memory=new Map(),storage={setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)??null};
const ui=mountInventory({S,E,X,Demo,getProject:()=>p,loadDemo:d=>p=d.p,download:(n,d)=>downloads.push([n,d]),onChange:()=>changes++,openGame:l=>opened.push(l),openEvents:()=>opened.push('events'),storage});
ui.show();assert.equal(els.ivZip.disabled,true);assert.equal(els.ivAuthor.hidden,true);els.ivActivate.onclick();assert.equal(els.ivAuthor.hidden,false);assert.ok(p.inventory);els.ivDemo.onclick();assert.match(els.ivSummary.textContent,/4 \/ 32 предметов/);assert.equal(els.ivLocks.children[0].children[4].textContent,'LOCKED');
els.ivInput.value='2';els.ivStep30.onclick();assert.equal(els.ivBag.children[0].children[3].textContent,'1 / 3');assert.equal(els.ivBag.children[1].children[4].textContent,'EQUIPPED');
els.ivInput.value='10';els.ivStep30.onclick();els.ivStep30.onclick();assert.equal(els.ivLocks.children[0].children[4].textContent,'UNLOCKED');assert.match(els.ivSaved.textContent,/14, 9/);
els.ivSaveLocal.onclick();assert.match(els.ivStatus.textContent,/сохранён/);assert.equal(memory.size,1);els.ivSaveFile.onclick();const file=downloads.at(-1)[1];assert.equal(file.length,842);els.ivReset.onclick();assert.equal(els.ivLocks.children[0].children[4].textContent,'LOCKED');els.ivLoadLocal.onclick();assert.equal(els.ivLocks.children[0].children[4].textContent,'UNLOCKED');assert.match(els.ivSaved.textContent,/14, 9/);
els.ivReset.onclick();els.ivFile.files=[{size:file.length,arrayBuffer:async()=>file.buffer}];await els.ivFile.onchange();assert.match(els.ivStatus.textContent,/из файла/);
els.ivItem.value='0';els.ivItem.onchange();els.ivMax.value='4';els.ivSaveItem.onclick();assert.equal(p.inventory.items[0].max,4);els.ivLoadLocal.onclick();assert.match(els.ivStatus.textContent,/нет сохранения/);els.ivDeleteItem.onclick();assert.match(els.ivStatus.textContent,/Сначала удалите/);
els.ivLock.value='0';els.ivLock.onchange();els.ivConsume.checked=false;els.ivSaveLock.onclick();assert.equal(p.inventory.locks[0].consume,false);
els.ivHeader.onclick();assert.equal(downloads.at(-1)[0],'inventory.h');els.ivZip.onclick();assert.equal(downloads.at(-1)[0],'PlatformGame.zip');els.ivGame.onclick();els.ivEvents.onclick();assert.deepEqual(opened,[0,'events']);assert.ok(changes>=3);
// Game Event System editor must expose inventory rules and atomically remove locks.
const ev=mountEvents({S,E,X,Demo,getProject:()=>p,loadDemo:d=>p=d.p,download:(n,d)=>downloads.push([n,d]),onChange:()=>{},openGame:()=>{}});ev.show();
els.evRule.value='1';els.evRule.onchange();assert.equal(els.evCondition.value,'flagEq');assert.equal(els.evAction.value,'giveItem');
els.evValue.value='2';els.evSaveRule.onclick();assert.equal(p.eventSystem.rules[1].value,2);
els.evDoor.value='0';els.evDoor.onchange();els.evDeleteDoor.onclick();assert.equal(p.inventory.locks.length,0);assert.equal(p.eventSystem.doors.length,0);
console.log('Inventory UI: classic browser globals, activation, demo, checkpoint slot/file, editing, export and event integration');
