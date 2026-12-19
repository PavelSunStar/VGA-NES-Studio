import assert from 'node:assert/strict';import fs from 'node:fs';
import S from '../src/studio-core.js';import E from '../src/platformer-core.js';import X from '../src/platformer-export.js';import Demo from '../src/action-demo.js';import {mountActions} from '../src/action-ui.mjs';
const J=E.actionEngine,html=fs.readFileSync(new URL('../studio.html',import.meta.url),'utf8');
class El{
 constructor(){this.children=[];this.value='';this.classList={toggle(){}};}
 append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;this.value=x[0]?.value??'';}
 getContext(){return {fillRect(){},drawImage(){}};}
}
const els=Object.fromEntries([...html.matchAll(/\bid="(act[^"]+)"/g)].map(m=>[m[1],new El()]));
for(const k of ['A','B','C'])els['act'+k].value='0';els.actInput.value='0';
globalThis.document={getElementById:id=>{assert.ok(els[id],id);return els[id];},createElement:()=>new El()};
globalThis.confirm=()=>true;
let p=S.project(),downloads=[],changes=0,open=[];
const ui=mountActions({S,E,J,X,Demo,getProject:()=>p,loadDemo:d=>p=d.p,download:(n,d)=>downloads.push([n,d]),onChange:()=>changes++,openGame:(l,i)=>open.push([l,i]),openFSM:()=>open.push('fsm')});
ui.show();assert.equal(els.actBind.disabled,true);assert.equal(els.actZip.disabled,true);
els.actDemo.onclick();assert.match(els.actSummary.textContent,/2 FSM-привязок/);assert.match(els.actSimulation.textContent,/Тик 0/);
els.actInput.value='8';els.actStep.onclick();assert.match(els.actSimulation.textContent,/Тик 1.*Выстрелов 1.*Spawn 1.*Sound 1/);assert.equal(els.actActors.children[0].children[3].textContent,'Action');assert.equal(els.actActors.children[1].children[2].textContent,'SLEEP');
els.actInput.value='0';els.actRun.onclick();assert.match(els.actSimulation.textContent,/HP 2.*Попаданий 1/);els.actReset.onclick();assert.equal(els.actActors.children[2].children[2].textContent,'INACTIVE');
const n=p.actionEngine.actions.length,prev=p.actionEngine.actions.findLastIndex(a=>a.object===0);els.actState.value='0';els.actPhase.value='tick';els.actCondition.value='grounded';els.actKind.value='direction';els.actKind.onchange();els.actAdd.onclick();assert.equal(p.actionEngine.actions.length,n+1);assert.equal(p.actionEngine.actions.at(-1).a,1);
els.actA.value='0';els.actApply.onclick();assert.match(els.actStatus.textContent,/direction/);assert.equal(p.actionEngine.actions.at(-1).a,1);
els.actA.value='-1';els.actApply.onclick();assert.equal(p.actionEngine.actions.at(-1).a,-1);els.actUp.onclick();assert.equal(p.actionEngine.actions[prev].kind,'direction');els.actDelete.onclick();assert.equal(p.actionEngine.actions.length,n);
els.actObject.value='2';els.actObject.onchange();els.actDormant.onclick();assert.match(els.actStatus.textContent,/spawn/);assert.equal(p.actionEngine.dormant.length,1);
els.actObject.value='0';els.actObject.onchange();els.actHeader.onclick();assert.equal(downloads.at(-1)[0],'game_actions.h');els.actZip.onclick();assert.equal(downloads.at(-1)[0],'PlatformGame.zip');els.actGame.onclick();els.actFSM.onclick();assert.deepEqual(open,[[0,0],'fsm']);
els.actUnbind.onclick();assert.equal(p.actionEngine.bindings.length,1);assert.ok(!p.actionEngine.actions.some(a=>a.object===0));els.actBind.onclick();assert.equal(p.actionEngine.bindings.length,2);assert.ok(changes>=5);
console.log('Action editor: bindings, phases, parameters, validation, order, spawn references, frame bench, hit/damage, headers and project export.');
