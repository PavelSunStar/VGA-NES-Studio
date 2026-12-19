import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import S from '../src/studio-core.js';import E from '../src/platformer-core.js';import X from '../src/platformer-export.js';import Demo from '../src/entity-demo.js';import {mountEntities} from '../src/entity-ui.mjs';
const html=fs.readFileSync(new URL('../studio.html',import.meta.url),'utf8');
// Evaluate actual classic browser bundle in HTML order, without CommonJS globals.
const context=vm.createContext({console,structuredClone,Uint8Array});
for(const [,src] of html.matchAll(/<script src="([^?]+)\?[^"]+"><\/script>/g)){if(src==='src/studio-ui.js')break;vm.runInContext(fs.readFileSync(new URL('../'+src,import.meta.url),'utf8'),context,{filename:src});}
assert.ok(context.NESPlatformer.entitySystem);assert.ok(context.NESPlatformer.objectEngine);const browserDemo=context.NESEntityDemo.demo();assert.equal(context.NESPlatformer.start(browserDemo.p).hp,3);assert.ok(context.NESPlatformExport.files(browserDemo.p)['PlatformGame/entity_types.h']);
class El{constructor(){this.children=[];this.value='';this.classList={toggle(){}};}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;this.value=x[0]?.value??'';}getContext(){return {fillRect(){},drawImage(){}};}}
const els=Object.fromEntries([...html.matchAll(/\bid="(ent[^"]+)"/g)].map(m=>[m[1],new El()]));els.entInput.value='0';
globalThis.document={getElementById:id=>{assert.ok(els[id],id);return els[id];},createElement:()=>new El()};globalThis.confirm=()=>true;
let p=S.project(),downloads=[],changes=0,opened=[];
const ui=mountEntities({S,E,X,Demo,getProject:()=>p,loadDemo:d=>p=d.p,download:(n,d)=>downloads.push([n,d]),onChange:()=>changes++,openGame:(l,i)=>opened.push([l,i])});
ui.show();assert.equal(els.entTypeEdit.hidden,true);assert.equal(els.entZip.disabled,true);els.entDemo.onclick();assert.match(els.entSummary.textContent,/4 типов · 5 экземпляров · 2 активных FSM/);assert.equal(els.entTypes.children.length,4);assert.match(els.entSimulation.textContent,/HP 3 \/ 3/);
els.entInput.value='8';els.entStep.onclick();assert.equal(els.entActors.children[0].children[4].textContent,'Attack');assert.equal(els.entActors.children[1].children[4].textContent,'Hover');assert.equal(els.entActors.children[3].children[4].textContent,'Guard');
els.entInput.value='0';els.entRun.onclick();assert.match(els.entSimulation.textContent,/HP 2 \/ 3/);
els.entHealth.value='5';els.entApply.onclick();assert.equal(p.entitySystem.types[0].health,5);assert.equal(els.entActors.children[0].children[3].textContent,'5 / 5');assert.equal(els.entActors.children[3].children[3].textContent,'5 / 5');
els.entMachine.value='{}';els.entApply.onclick();assert.match(els.entStatus.textContent,/автомат/);assert.equal(p.entitySystem.types[0].machine.states.length,2);
els.entType.value='10';els.entType.onchange();els.entDelete.onclick();assert.match(els.entStatus.textContent,/отвяжите/);
els.entDuplicate.onclick();assert.equal(p.entitySystem.types.length,5);const id=p.entitySystem.types.at(-1).id;els.entStarter.onclick();els.entApply.onclick();assert.equal(p.entitySystem.types.at(-1).machine.states[1].name,'Attack');
els.entBind.onclick();assert.equal(E.entitySystem.at(p,0,0).id,id);els.entUnbind.onclick();assert.equal(E.entitySystem.at(p,0,0),null);
els.entDelete.onclick();assert.equal(p.entitySystem.types.length,4);
els.entObject.value='0';els.entObject.onchange();els.entType.value='10';els.entType.onchange();els.entBind.onclick();assert.equal(E.entitySystem.at(p,0,0).id,10);
els.entPlayerhealth.value='4';els.entPlayerdamage.value='2';els.entPlayerApply.onclick();assert.equal(p.entitySystem.player.damage,2);assert.match(els.entSimulation.textContent,/HP 4 \/ 4/);
els.entHeader.onclick();assert.equal(downloads.at(-1)[0],'entity_types.h');els.entZip.onclick();assert.equal(downloads.at(-1)[0],'PlatformGame.zip');els.entGame.onclick();assert.deepEqual(opened,[[0,0]]);assert.ok(changes>=7);
console.log('Entity UI: browser globals, library, atomic type propagation, independent FSM, HP bench, copy/delete/bind/unbind, player parameters and ZIP.');
