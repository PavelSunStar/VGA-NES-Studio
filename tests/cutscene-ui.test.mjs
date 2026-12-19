import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import S from '../src/studio-core.js';import E from '../src/platformer-core.js';import X from '../src/platformer-export.js';import Demo from '../src/cutscene-demo.js';import {mountCutscenes} from '../src/cutscene-ui.mjs';
const html=fs.readFileSync(new URL('../studio.html',import.meta.url),'utf8');
const context=vm.createContext({console,structuredClone,Uint8Array});
for(const [,src] of html.matchAll(/<script src="([^?]+)\?[^"]+"><\/script>/g)){if(src==='src/studio-ui.js')break;vm.runInContext(fs.readFileSync(new URL('../'+src,import.meta.url),'utf8'),context,{filename:src});}
assert.ok(context.NESCutsceneDemo);assert.ok(context.NESPlatformExport.files(context.NESCutsceneDemo.demo().p)['PlatformGame/animations.h']);
const ctx={fillRect(){},drawImage(){}};class El{constructor(){this.children=[];this.value='';this.style={};this.attrs={};}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;this.value=x[0]?.value??'';}getContext(){return ctx;}setAttribute(k,v){this.attrs[k]=v;}}
const els=Object.fromEntries([...html.matchAll(/\bid="(cs[^"]+)"/g)].map(m=>[m[1],new El()]));
els.csType.value='camera';globalThis.document={getElementById:id=>{assert.ok(els[id],id);return els[id];},createElement:()=>new El()};globalThis.confirm=()=>true;let cb,raf=0;globalThis.requestAnimationFrame=f=>{cb=f;return ++raf;};globalThis.cancelAnimationFrame=()=>{cb=null;};
let p=S.project(),downloads=[],changed=0,opened=[];const ui=mountCutscenes({S,E,X,Demo,getProject:()=>p,loadDemo:d=>p=d.p,download:(n,v)=>downloads.push([n,v]),onChange:()=>changed++,openGame:l=>opened.push(l)});
ui.show();assert.equal(els.csEditor.hidden,true);assert.equal(els.csZip.disabled,true);
els.csName.value='Intro';els.csDuration.value='90';els.csClipSave.onclick();assert.equal(p.cutscenes.clips[0].duration,90);assert.equal(els.csEditor.hidden,false);
els.csDemo.onclick();assert.match(els.csSummary.textContent,/2 \/ 32 сцен/);assert.equal(els.csTimeline.children.length,5);assert.match(els.csPreviewCaption.textContent,/courier/);
els.csSeek.value='30';els.csSeek.oninput();assert.match(els.csFrame.textContent,/Камера 48,0/);assert.match(els.csFrame.textContent,/Спрайт #8/);
els.csSeek.value='120';els.csSeek.oninput();assert.match(els.csPreviewEvents.textContent,/Relay/);els.csStep.onclick();assert.match(els.csFrame.textContent,/Тик 121/);
els.csKey.value='-1';els.csKey.onchange();els.csType.value='caption';els.csType.onchange();els.csAt.value='45';els.csText.value='New caption';els.csSaveKey.onclick();assert.equal(p.cutscenes.clips[0].keys.find(k=>k.at===45).text,'New caption');assert.equal(els.csPreviewCaption.textContent,'New caption');
els.csAt.value='60';els.csSaveKey.onclick();assert.match(els.csStatus.textContent,/уже есть/);assert.ok(p.cutscenes.clips[0].keys.find(k=>k.at===45));els.csDeleteKey.onclick();assert.ok(!p.cutscenes.clips[0].keys.find(k=>k.at===45));
els.csReset.onclick();els.csPlay.onclick();assert.ok(cb);cb(100);cb(150);assert.match(els.csFrame.textContent,/Тик [23]/);ui.hide();assert.equal(cb,null);
els.csHeaders.onclick();els.csAnimations.onclick();els.csZip.onclick();assert.deepEqual(downloads.map(d=>d[0]),['cutscenes.h','animations.h','PlatformGame.zip']);
els.csLevel.value='1';els.csLevel.onchange();assert.equal(els.csDuration.value,'120');els.csGame.onclick();assert.deepEqual(opened,[1]);els.csClipDelete.onclick();assert.equal(p.cutscenes.clips.length,1);assert.equal(els.csEditor.hidden,true);assert.ok(changed>=4);
console.log('Cutscene editor: classic scripts, new sequence, lanes, key editing, seek, playback, validation, delete, native export');
