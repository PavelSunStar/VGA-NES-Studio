import assert from 'node:assert/strict';import fs from 'node:fs';
import {mountPorting} from '../src/porting-ui.mjs';import {makePorting} from '../src/porting-core.mjs';
import S from '../src/studio-core.js';import E from '../src/platformer-core.js';import V from '../src/visual-rules.js';import P from '../src/porting-schema.js';import G from '../src/graphics-core.js';import Demo from '../src/preview-demo.js';
const html=fs.readFileSync(new URL('../studio.html',import.meta.url),'utf8');
class El{constructor(tag){this.tag=tag;this.children=[];this.value='';this.width=256;this.height=240;}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;if(this.tag==='select')this.value=x[0]?.value??'';}getContext(){return {createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};}}
const els=Object.fromEntries([...html.matchAll(/<([a-z0-9]+)[^>]*\bid="(port[^"]+)"[^>]*>/g)].map(m=>[m[2],new El(m[1])]));
els.portNative.width=320;els.portSource.value='original';els.portPageSelect.value='0';els.portOam.value='0';
globalThis.document={getElementById:id=>{assert.ok(els[id],id);return els[id];},createElement:t=>new El(t)};globalThis.confirm=()=>true;
let {p,bytes}=await makePorting({S,E,V,P,G,Demo}).demo(),exports=[],draft=null,sprite=null,map=null;
const ui=mountPorting({S,E,V,P,G,Demo,getSource:()=>({project:p,bytes}),loadDemo:d=>{p=d.p;bytes=d.bytes;},getLogicModel:()=>null,download:(n,d)=>exports.push([n,d]),status(){},addRule:r=>{draft=r;},importSprite:(s,i)=>{sprite=i;},importMap:(s,i)=>{map=i;}});
await ui.show();assert.equal(els.portRun.disabled,false);
await els.portRun.onclick();assert.match(els.portResult.textContent,/280 \/ 280/);assert.equal(els.portStats.children.length,4);assert.equal(els.portResults.hidden,false);
await els.portReport.onclick();await els.portReplay.onclick();assert.equal(exports[0][0],'porting-report.json');assert.match(exports[1][1],/namespace PortCheck/);
els.portResultMap.value='3';els.portResultMap.onchange();await els.portAddRule.onclick();assert.equal(draft.action,'setVar');assert.equal(draft.value,1);await els.portSprite.onclick();await els.portMapImport.onclick();assert.equal(sprite,0);assert.equal(map,0);
els.portOffset.value='-5';await els.portMapApply.onclick();assert.equal(els.portResults.hidden,true);await els.portRun.onclick();assert.match(els.portResult.textContent,/210 \/ 280/);
ui.hide();assert.equal(els.portResults.hidden,true);assert.equal(els.portRun.disabled,true);
console.log('Porting UI: exact binding, report, C++ header, draft, PPU import, deliberate mismatch and hide OK.');
