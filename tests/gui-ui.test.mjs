import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import S from '../src/studio-core.js';import E from '../src/platformer-core.js';import X from '../src/platformer-export.js';import Demo from '../src/gui-demo.js';import {mountGUI} from '../src/gui-ui.mjs';
const html=fs.readFileSync(new URL('../studio.html',import.meta.url),'utf8'),context=vm.createContext({console,structuredClone,Uint8Array});
for(const [,src] of html.matchAll(/<script src="([^?]+)\?[^"]+"><\/script>/g)){if(src==='src/studio-ui.js')break;vm.runInContext(fs.readFileSync(new URL('../'+src,import.meta.url),'utf8'),context,{filename:src});}
assert.ok(context.NESGUIDemo);assert.ok(context.NESPlatformExport.files(context.NESGUIDemo.demo().p)['PlatformGame/fonts.h']);
let pixels=0;const ctx={fillRect(){pixels++;}};class El{constructor(){this.children=[];this.value='';this.style={};this.attrs={};this.dataset={};}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}getContext(){return ctx;}setAttribute(k,v){this.attrs[k]=v;}querySelectorAll(){return this.children.flatMap(c=>c.children).filter(c=>c.dataset.field);}}
const els=Object.fromEntries([...html.matchAll(/\bid="(gui[^"]+)"/g)].map(m=>[m[1],new El()]));
globalThis.document={getElementById:id=>{assert.ok(els[id],id);return els[id];},createElement:()=>new El()};globalThis.confirm=()=>true;
let p=S.project(),downloads=[],changed=0,opened=0;const ui=mountGUI({S,E,X,Demo,getProject:()=>p,loadDemo:d=>p=d.p,download:(n,v)=>downloads.push([n,v]),onChange:()=>changed++,openGame:()=>opened++});
ui.show();assert.equal(els.guiGlyphGrid.children.length,35);assert.ok(pixels>1);els.guiDemo.onclick();assert.ok(p.gui.enabled);
const title=els.guiScreenFields.querySelectorAll().find(e=>e.dataset.field==='title');title.value='МОЯ ИГРА';els.guiScreenFields.onchange();
els.guiGlyphGrid.children[0].onclick();els.guiApply.onclick();assert.equal(p.gui.screens.title.title,'МОЯ ИГРА');assert.ok(p.gui.glyphs['А']);assert.equal(changed,1);
els.guiScreen.value='game';els.guiScreen.onchange();const hp=els.guiHudFields.querySelectorAll().find(e=>e.dataset.field==='label');hp.value='ЗДОРОВЬЕ';els.guiApply.onclick();assert.equal(p.gui.hud.hp.label,'ЗДОРОВЬЕ');
els.guiHeaders.onclick();assert.deepEqual(downloads.map(d=>d[0]),['gui.h','hud.h','fonts.h']);els.guiZip.onclick();assert.equal(downloads.at(-1)[0],'PlatformGame.zip');
els.guiPlay.onclick();assert.equal(opened,1);
console.log('PASS: GUI editor demo, pixel glyph painting, screen/HUD editing, applying, headers, ZIP and play');
