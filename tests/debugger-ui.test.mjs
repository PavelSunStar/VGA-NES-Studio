import assert from 'node:assert/strict';
import fs from 'node:fs';
import A from '../src/rom-analyzer.js';
import G from '../src/graphics-core.js';
import Music from '../src/music-core.js';
import demo from '../src/preview-demo.js';
import {mount} from '../src/nes-preview.mjs';
const html=fs.readFileSync(new URL('../studio.html',import.meta.url),'utf8'),downloads=[],blobs=[];
class Element {
  constructor(tag='div',id=''){this.tagName=tag.toUpperCase();this.id=id;this.value='';this.children=[];this.style={};this.checked=false;this.hidden=false;this.disabled=false;this.textContent='';this.dataset={};this.classes=new Set();this.classList={toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};this.width=256;this.height=id==='debugPatterns'?128:240;}
  append(...e){this.children.push(...e);}
  replaceChildren(...e){this.children=e;}
  setAttribute(){}
  scrollIntoView(){}
  focus(){}
  getContext(){const self=this;return {createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(im){self.image=im.data;},fillRect(){},clearRect(){}};}
  click(){if(this.download)downloads.push(this.download);else if(!this.disabled)return this.onclick?.();}
}
const elements=new Map([...html.matchAll(/<([a-z0-9]+)[^>]*\bid="([^"]+)"[^>]*>/g)].map(m=>[m[2],new Element(m[1],m[2])]));
const $=id=>{assert.ok(elements.has(id),id);return elements.get(id);};
for(const [id,v] of Object.entries({previewSource:'original',previewVolume:'65',debugPaletteSelect:'0',debugNametableSelect:'0',debugRamAddress:'0000',debugVramAddress:'2000',debugWatchAddress:'0020',debugSearchValue:'78'}))$(id).value=v;
const tabs=[...html.matchAll(/data-debug-tab="([^"]+)"/g)].map(m=>{const e=new Element('button');e.dataset.debugTab=m[1];return e;});
globalThis.document={getElementById:$,createElement:t=>new Element(t),addEventListener(){},querySelectorAll:q=>q==='[data-debug-tab]'?tabs:q==='.debug-view'?tabs.map(e=>$('debug-'+e.dataset.debugTab)):[]};
let resumes=0,audioInstance;
class SuspendedAudio {
 constructor(){this.state='suspended';this.sampleRate=48000;audioInstance=this;}
 createGain(){return {gain:{value:1},connect(){}};}
 resume(){resumes++;return new Promise(()=>{});} // browser autoplay promise may never settle
}
globalThis.window={NESAnalyzer:A,NESGraphics:G,NESMusic:Music,addEventListener(){},AudioContext:SuspendedAudio};
const raf=new Map();let next=0,time=100;
globalThis.requestAnimationFrame=fn=>{raf.set(++next,fn);return next;};globalThis.cancelAnimationFrame=id=>raf.delete(id);
globalThis.URL.createObjectURL=b=>{blobs.push(b);return 'blob:test'};globalThis.URL.revokeObjectURL=()=>{};
const bytes=demo.rom(),p=mount({getSource:s=>({bytes:bytes.slice(),rom:A.parseRom(bytes),name:'Original Pixel Pad'})});
function advance(n=1){for(let i=0;i<n;i++){time+=17;const f=[...raf.values()];raf.clear();for(const fn of f)fn(time);}}
function tab(id){tabs.find(t=>t.dataset.debugTab===id).click();}
p.show();$('debugToggle').click();assert.equal($('debugPanel').hidden,false);
$('debugBpAddress').value='C000';await $('debugBpAdd').click();$('debugRecord').checked=true;$('debugRecord').onchange();await $('debugRun').click();advance(2);
assert.match($('previewStatus').textContent,/Breakpoint.*C000/);assert.match($('debugStatus').textContent,/BREAKPOINT.*C000/);assert.equal(raf.size,0);
await $('debugStep').click();assert.match($('debugLast').textContent,/C000.*SEI.*C001/);
$('debugBpClear').click();await $('debugRun').click();advance(40);$('debugPause').click();
assert.ok(Number($('previewFrames').textContent)>30);assert.ok($('nesScreen').image);
tab('ram');await $('debugWatchAdd').click();assert.equal($('debugWatchRows').children.length,1);await $('debugSearch').click();assert.match($('debugSearchSummary').textContent,/совпадений/);assert.match($('debugRamDump').textContent,/0000:/);
tab('ppu');assert.equal($('debugPpuRegs').children.length,8);assert.equal($('debugPatterns').image.length,256*128*4);assert.equal($('debugNametable').image.length,256*240*4);assert.equal($('debugPalettes').children.length,32);
tab('oam');assert.equal($('debugOamRows').children.length,64);
tab('apu');assert.equal($('debugApuRows').children.length,5);
tab('mapper');assert.equal($('debugPrgWindows').children.length,4);
tab('trace');assert.ok($('debugTraceRows').children.length>0);assert.match($('debugTraceInfo').textContent,/записано/);
await $('debugExport').click();assert.equal(downloads.at(-1),'nes-runtime-trace.json');const report=JSON.parse(await blobs.at(-1).text());assert.equal(report.source,'original');assert.equal(report.romName,'Original Pixel Pad');assert.ok(report.recordedInstructions>0);assert.ok(report.coverage.length>0);
$('previewSource').value='working';$('previewSource').onchange();assert.equal($('debugTraceRows').children.length,0);await $('debugRun').click();advance(5);p.hide();assert.equal(raf.size,0);
p.show();$('debugToggle').click();assert.equal($('debugPanel').hidden,true);
// The programmatic launcher starts rendering immediately even when resume() never resolves.
await p.start('original');advance(40);assert.ok(Number($('previewFrames').textContent)>30);
assert.match($('previewStatus').textContent,/Запущено/);assert.equal($('previewUnlockAudio').hidden,false);
const attempts=resumes;$('previewUnlockAudio').click();assert.equal(resumes,attempts+1);
audioInstance.state='running';audioInstance.onstatechange();assert.equal($('previewUnlockAudio').hidden,true);
const snap=p.getGraphicsSnapshot();assert.equal(snap.patterns.length,8192);assert.equal(snap.romName,'Original Pixel Pad');assert.equal(snap.source,'original');assert.equal(raf.size,0);
audioInstance.state='suspended';p.show();await p.startApuCapture();advance(5);p.hide();assert.equal(raf.size,0);const captured=p.getApuCapture();assert.ok(captured.frames>0);assert.equal(captured.reason,'editor-switch');
p.invalidate();assert.throws(()=>p.getApuCapture(),/Сначала/);
console.log('PASS: autoplay with suspended Web Audio, audio retry, no playback after editor hide');

console.log('PASS: preview/debugger DOM integration · breakpoint · step · RAM search/watch · PPU/OAM/APU/mapper · trace export · source invalidation · auto-pause');
