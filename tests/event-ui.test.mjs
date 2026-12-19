import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import S from '../src/studio-core.js';import E from '../src/platformer-core.js';import X from '../src/platformer-export.js';import Demo from '../src/event-demo.js';import {mountEvents} from '../src/event-ui.mjs';
const html=fs.readFileSync(new URL('../studio.html',import.meta.url),'utf8');
// Evaluate actual classic browser bundle in HTML order, without CommonJS globals.
const context=vm.createContext({console,structuredClone,Uint8Array});
for(const [,src] of html.matchAll(/<script src="([^?]+)\?[^"]+"><\/script>/g)){if(src==='src/studio-ui.js')break;vm.runInContext(fs.readFileSync(new URL('../'+src,import.meta.url),'utf8'),context,{filename:src});}
const browserDemo=context.NESEventDemo.demo();assert.equal(context.NESPlatformer.start(browserDemo.p).eventDoors[0],false);assert.ok(context.NESPlatformExport.files(browserDemo.p)['PlatformGame/game_events.h']);
class El{constructor(){this.children=[];this.value='';this.classList={toggle(){}};}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;this.value=x[0]?.value??'';}getContext(){return {fillRect(){},drawImage(){}};}}
const els=Object.fromEntries([...html.matchAll(/\bid="(ev[^"]+)"/g)].map(m=>[m[1],new El()]));
globalThis.document={getElementById:id=>{assert.ok(els[id],id);return els[id];},createElement:()=>new El()};globalThis.confirm=()=>true;
let p=S.project(),downloads=[],changes=0,opened=[];
const ui=mountEvents({S,E,X,Demo,getProject:()=>p,loadDemo:d=>p=d.p,download:(n,d)=>downloads.push([n,d]),onChange:()=>changes++,openGame:(l,i)=>opened.push([l,i])});
ui.show();assert.equal(els.evZip.disabled,true);els.evDemo.onclick();assert.match(els.evSummary.textContent,/8 \/ 128/);assert.equal(els.evDoorState.children[0].children[2].textContent,'CLOSED');
els.evInput.value='2';els.evStep30.onclick();assert.equal(els.evDoorState.children[0].children[2].textContent,'OPEN');assert.match(els.evVars.textContent,/V0=1/);
els.evDoor.value='0';els.evDoor.onchange();els.evX.value='2';els.evSaveDoor.onclick();assert.equal(p.eventSystem.doors[0].x,12);assert.match(els.evStatus.textContent,/занята/);
els.evX.value='13';els.evSaveDoor.onclick();assert.equal(p.eventSystem.doors[0].x,13);
els.evSensor.value='1';els.evSensor.onchange();els.evSensorValue.value='80';els.evSaveSensor.onclick();assert.equal(p.eventSystem.sensors[1].value,80);
els.evSensorUp.onclick();assert.equal(p.eventSystem.sensors[0].value,80);
els.evRule.value='2';els.evRule.onchange();els.evPeriod.value='60';els.evSaveRule.onclick();assert.equal(p.eventSystem.rules[2].period,60);
els.evHeader.onclick();assert.equal(downloads.at(-1)[0],'game_events.h');els.evZip.onclick();assert.equal(downloads.at(-1)[0],'PlatformGame.zip');els.evGame.onclick();assert.deepEqual(opened,[[0,0]]);
els.evDoor.value='0';els.evDoor.onchange();els.evDeleteDoor.onclick();assert.equal(p.eventSystem.doors.length,0);assert.equal(p.eventSystem.rules.length,2);
assert.ok(changes>=5);
console.log('Game events UI: browser globals, demo, door/sensor/rule edits, priority, validation, ZIP');
