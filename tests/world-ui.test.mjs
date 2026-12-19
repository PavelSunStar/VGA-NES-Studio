import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import S from '../src/studio-core.js';import E from '../src/platformer-core.js';import X from '../src/platformer-export.js';import Demo from '../src/world-demo.js';import {mountWorld} from '../src/world-ui.mjs';
const html=fs.readFileSync(new URL('../studio.html',import.meta.url),'utf8');
const context=vm.createContext({console,structuredClone,Uint8Array});
for(const [,src] of html.matchAll(/<script src="([^?]+)\?[^"]+"><\/script>/g)){if(src==='src/studio-ui.js')break;vm.runInContext(fs.readFileSync(new URL('../'+src,import.meta.url),'utf8'),context,{filename:src});}
const b=context.NESWorldDemo.demo();assert.equal(context.NESInventory.encode(b.p,context.NESPlatformer.start(b.p)).length,2410);assert.ok(context.NESPlatformExport.files(b.p)['PlatformGame/world_graph.h']);
const ctx={fillRect(){},strokeRect(){},fillText(){},beginPath(){},arc(){},stroke(){},moveTo(){},quadraticCurveTo(){},lineTo(){},closePath(){},fill(){},drawImage(){}};
class El{constructor(){this.children=[];this.value='';this.classList={toggle(){}};}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;this.value=x[0]?.value??'';}getContext(){return ctx;}getBoundingClientRect(){return {left:0,top:0,width:this.width,height:this.height};}}
const els=Object.fromEntries([...html.matchAll(/\bid="(wg[^"]+)"/g)].map(m=>[m[1],new El()]));
globalThis.document={getElementById:id=>{assert.ok(els[id],id);return els[id];},createElement:()=>new El()};globalThis.confirm=()=>true;
let p=S.project(),downloads=[],changes=0,opened=[];const memory=new Map(),storage={setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)??null};
const ui=mountWorld({S,E,X,Demo,getProject:()=>p,loadDemo:d=>p=d.p,download:(n,d)=>downloads.push([n,d]),onChange:()=>changes++,openGame:l=>opened.push(l),openInventory:()=>opened.push('inventory'),storage});
ui.show();assert.equal(els.wgZip.disabled,true);els.wgActivate.onclick();assert.ok(p.worldGraph);assert.equal(els.wgEdit.hidden,false);
els.wgDemo.onclick();assert.match(els.wgSummary.textContent,/3 \/ 64 сцен · 5 \/ 128 порталов/);
els.wgInput.value='2';els.wgStep30.onclick();assert.match(els.wgHud.textContent,/Crystal chamber/);
for(let n=0;n<3;n++)els.wgStep30.onclick();assert.match(els.wgHud.textContent,/Central hub/);assert.match(els.wgBag.textContent,/Access crystal ×1/);
els.wgSaveLocal.onclick();assert.match(els.wgStatus.textContent,/сохранён/);els.wgReset.onclick();assert.match(els.wgBag.textContent,/Access crystal ×0/);els.wgLoadLocal.onclick();assert.match(els.wgBag.textContent,/Access crystal ×1/);assert.match(els.wgCheckpoint.textContent,/10, 9/);
els.wgStep30.onclick();assert.match(els.wgHud.textContent,/Signal vault/);assert.match(els.wgBag.textContent,/Access crystal ×0/);
els.wgPortal.value='2';els.wgPortal.onchange();assert.equal(els.wgCondition.value,'itemGe');els.wgConsume.checked=false;els.wgSave.onclick();assert.equal(p.worldGraph.portals[2].consume,false);
els.wgPortal.value='0';els.wgPortal.onchange();els.wgTX.value='16';els.wgSave.onclick();assert.match(els.wgStatus.textContent,/прибытия/);assert.equal(p.worldGraph.portals[0].tx,2);
els.wgPortal.value='-1';els.wgPortal.onchange();els.wgFrom.value='2';els.wgX.value='7';els.wgY.value='9';els.wgTo.value='2';els.wgTo.onchange();els.wgDestMap.onclick({clientX:12*8+2,clientY:9*8+2});els.wgSave.onclick();assert.equal(p.worldGraph.portals.length,6);assert.equal(p.worldGraph.portals.at(-1).tx,12);
els.wgDelete.onclick();assert.equal(p.worldGraph.portals.length,5);els.wgStart.value='1';els.wgStart.onchange();assert.match(els.wgHud.textContent,/Crystal chamber/);els.wgHeader.onclick();assert.equal(downloads.at(-1)[0],'world_graph.h');els.wgZip.onclick();assert.equal(downloads.at(-1)[0],'PlatformGame.zip');els.wgGame.onclick();els.wgInventory.onclick();assert.deepEqual(opened,[1,'inventory']);assert.ok(changes>=4);
console.log('World UI: classic bundle, portal creation/edit/delete/map picking, graph, traversal, checkpoint local roundtrip, exports');
