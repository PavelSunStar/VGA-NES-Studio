'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'studio.html'),'utf8'),A=require('../src/rom-analyzer.js'),S=require('../src/studio-core.js'),M=require('../src/analysis-pro.js');
const downloads=[],blobs=[],listeners={},launches=[];let remembered;
const ctx={clearRect(){},fillRect(){},strokeRect(){},createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},drawImage(){}};
class Element{
 constructor(tag='div',id=''){this.tagName=tag;this.id=id;this.children=[];this.value='';this.style={};this.dataset={};this.classList={toggle(){}};this.width=384;this.height=384;}
 append(...x){this.children.push(...x);}
 replaceChildren(...x){this.children=x;if(this.tagName==='select')this.value=x[0]?.value??'';}
 getContext(){return ctx;}
 setAttribute(){}
 getBoundingClientRect(){return {left:0,top:0,width:this.width,height:this.height};}
 setPointerCapture(){}
 querySelector(tag){return this.children.find(i=>i.tagName===tag);}
 click(){if(this.download)downloads.push(this.download);if(!this.disabled)return this.onclick?.({clientX:10,clientY:10});}
 remove(){}
}
const elements=Object.fromEntries([...html.matchAll(/<([a-z0-9]+)[^>]*\bid="([^"]+)"[^>]*>/g)].map(m=>[m[2],new Element(m[1],m[2])]));
for(const [id,value] of Object.entries({assetKind:'sprites',assetW:'8',assetH:'8',hexRegion:'PRG',mapMode:'tile',levelW:'16',levelH:'12',noteHz:'440',noteMs:'100',ink:'1',romHeaderSource:'working',romHeaderFormat:'arduino'}))elements[id].value=value;
const tabs=[...html.matchAll(/data-tab="([^"]+)"/g)].map(m=>{const e=new Element('button');e.dataset.tab=m[1];return e;});
const headers=[...html.matchAll(/data-header="([^"]+)"/g)].map(m=>{const e=new Element('button');e.dataset.header=m[1];return e;});
const sections=tabs.map(t=>elements[t.dataset.tab]);
const outputs=[...html.matchAll(/data-output="([^"]+)"/g)].map(m=>{const e=new Element('button');e.dataset.output=m[1];return e;});
const document={body:new Element(),getElementById:id=>{assert.ok(elements[id],id);return elements[id];},createElement:t=>new Element(t),querySelectorAll:q=>q==='[data-tab]'?tabs:q==='[data-header]'?headers:q==='.section'?sections:q==='[data-output]'?outputs:[]};
// Substitute only the asynchronous preview module boundary; preview behavior itself is tested with the real module.
const uiSource=fs.readFileSync(path.join(root,'src/studio-ui.js'),'utf8');
assert.ok(uiSource.includes("import('./nes-preview.mjs?v=0.13.0')"));
const G=require('../src/graphics-core.js'),Music=require('../src/music-core.js');
const sampleChannels=Music.CHANNELS.map((_,i)=>({active:i===0,hz:i===0?440:0}));const capture={romName:'Original APU fixture',source:'original',frames:2,reason:'manual',cpuHz:Music.CPU_HZ,durationCycles:Math.round(Music.CPU_HZ*.2),events:[{cycle:10,address:0x4000,value:0xba}],samples:[{cycle:0,channels:sampleChannels},{cycle:Math.round(Music.CPU_HZ*.2),channels:sampleChannels}]};
const snapshot={schema:'nes-vga-ppu-capture-v1',romName:'Original fixture',source:'original',frame:40,mapper:0,patterns:Array(8192).fill(0),tables:Array.from({length:4},()=>Array(1024).fill(0)),paletteRAM:Array(32).fill(0),colors:Array(32).fill('#101923'),oam:Array(256).fill(0),bgTable:0,spriteTable:0,spriteHeight:8};
const previewModule={mount:({getSource})=>({show(){},hide(){},invalidate(){},workingChanged(){},getGraphicsSnapshot(){return snapshot;},getApuCapture(){return capture;},async startApuCapture(){},async start(source){launches.push({source,name:getSource(source).name,bytes:getSource(source).bytes.slice()});}})};
const localStore={get:async()=>remembered,save:async(name,bytes)=>{remembered={name,bytes:bytes.slice()};},clear:async()=>{remembered=undefined;}};
const runUI=()=>vm.runInNewContext(uiSource.replace("import('./nes-preview.mjs?v=0.13.0')","loadPreview()"),{loadPreview:async()=>previewModule,window:{NESStudio:S,NESAnalyzer:A,NESAnalysisPro:M,NESGraphics:G,NESMusic:Music,NESNative:require('../src/native-builder.js'),NESPlatformer:require('../src/platformer-core.js'),NESVisualRules:require('../src/visual-rules.js'),NESPlatformExport:require('../src/platformer-export.js'),NESAPUDemo:require('../src/apu-demo.js'),NESDefaultROM:{store:()=>localStore},indexedDB:{},NESPreviewDemo:require('../src/preview-demo.js')},document,Uint8Array,Blob,URL:{createObjectURL:b=>{blobs.push(b);return 'blob:test';},revokeObjectURL(){}},setTimeout(){},confirm:()=>true});runUI();
const tab=id=>tabs.find(x=>x.dataset.tab===id).click();
(async()=>{
 await new Promise(r=>setImmediate(r));assert.match(elements.status.textContent,/Original Pixel Pad/);elements.demo.click();assert.match(elements.status.textContent,/Original counter/);assert.ok(elements.deepRows.children.length>0);tab('chr');assert.match(elements.chrInfo.textContent,/512/);
 elements.chrSprite.click();assert.match(elements.assetTitle.textContent,/Спрайт 1/);assert.equal(elements.assetGrid.children.length,2);
 elements.assetNew.click();assert.equal(elements.assetGrid.children.length,3);
 elements.assetExport.click();assert.equal(downloads.at(-1),'sprites.h');
 tab('chr');elements.quadIds.value='0001 0002 0003 0004';elements.quadTile.click();assert.match(elements.assetTitle.textContent,/Тайл 2/);
 tab('levels');elements.levelName.value='Test map';elements.levelAdd.click();assert.equal(elements.levelSelect.children.length,2);elements.levelExport.click();assert.equal(downloads.at(-1),'levels.h');
 tab('hex');elements.hexGo.value='0005';elements.hexJump.click();assert.equal(elements.hexByte.value,'03');elements.hexByte.value='08';elements.hexPatch.click();assert.equal(elements.hexByte.value,'08');
 elements.romHeaderFromHex.click();
 const extract=async()=>Uint8Array.from([...(await blobs.at(-1).text()).split('= {\n')[1].split('};')[0].matchAll(/0x([A-F0-9]{2})/g)],m=>parseInt(m[1],16));
 elements.romHeaderName.value='test_rom';elements.romHeaderName.oninput();assert.equal(elements.romHeaderDownload.disabled,false);
 elements.romHeaderDownload.click();assert.equal(downloads.at(-1),'test_rom.h');let working=await extract();let original=S.demo().bytes;assert.equal(working[16+5],8);
 elements.romHeaderSource.value='original';elements.romHeaderSource.onchange();elements.romHeaderDownload.click();assert.deepEqual(await extract(),original);
 elements.romHeaderFormat.value='portable';elements.romHeaderFormat.onchange();elements.romHeaderDownload.click();assert.doesNotMatch(await blobs.at(-1).text(),/PROGMEM/);
 elements.romHeaderName.value='class';elements.romHeaderName.oninput();assert.equal(elements.romHeaderDownload.disabled,true);
 elements.romHeaderName.value='test_rom';elements.romHeaderName.oninput();assert.equal(elements.romHeaderDownload.disabled,false);
 tab('code');assert.match(elements.pseudo.textContent,/A = 0x08/);elements.labelName.value='counter_reset';elements.labelSave.click();assert.match(elements.pseudo.textContent,/counter_reset/);elements.cppExport.click();assert.equal(downloads.at(-1),'rom_logic.hpp');
 tab('hex');elements.hexUndo.click();assert.equal(elements.hexByte.value,'03');
 tab('memory');assert.equal(elements.memoryTable.children.length,9);
 tab('audio');elements.noteAdd.click();assert.equal(elements.notes.children.length,3);elements.audioExport.click();assert.equal(downloads.at(-1),'audio.h');
 tab('project');elements.embedRom.checked=true;elements.projectSave.click();const json=await blobs.at(-1).text();const data=S.load(json);assert.equal(data.p.levels.length,2);assert.equal(data.p.labels.C000,'counter_reset');assert.equal(data.p.sprites.length,3);assert.equal(data.p.tiles.length,3);assert.ok(data.bytes);
 headers.find(e=>e.dataset.header==='all').click();assert.equal(downloads.at(-1),'vga_assets.h');assert.match(await blobs.at(-1).text(),/game_tiles/);
 elements.projectFile.files=[{size:json.length,text:async()=>json}];await elements.projectFile.onchange();assert.match(elements.status.textContent,/Original counter/);
 elements.romFile.files=[{size:4,name:'invalid.nes',arrayBuffer:async()=>new ArrayBuffer(4)}];await elements.romFile.onchange();await new Promise(r=>setImmediate(r));assert.equal(elements.status.className,'bottom-status error');
 elements.mapperDemo.value='2';elements.loadMapperDemo.click();tab('deep');assert.match(elements.mapperInfo.textContent,/UxROM/);assert.equal(elements.bankWindows.children.length,2);
 elements.deepEntry.value='8000';elements.deepAdd.click();
 tab('code');elements.func.value=String(0x8000);elements.func.onchange();assert.match(elements.pseudo.textContent,/A = 0x00/);assert.equal(elements.cppExport.disabled,true);elements.labelName.value='bank_zero';elements.labelSave.click();
 tab('deep');let sel=elements.mapperControls.children[0].children[0];sel.value='1';sel.onchange();elements.deepEntry.value='8000';elements.deepAdd.click();
 tab('code');elements.func.value=String(0x8000);elements.func.onchange();assert.match(elements.pseudo.textContent,/A = 0x01/);elements.labelName.value='bank_one';elements.labelSave.click();
 tab('deep');sel=elements.mapperControls.children[0].children[0];sel.value='0';sel.onchange();tab('code');elements.func.value=String(0x8000);elements.func.onchange();assert.match(elements.pseudo.textContent,/bank_zero/);
 tab('deep');outputs.find(e=>e.dataset.output==='candidates').click();assert.ok(elements.bottomBody.children.length>0);
 elements.deepReport.click();const report=JSON.parse(await blobs.at(-1).text());assert.equal(report.mapper,undefined);assert.equal(report.result.mapper,2);assert.equal(report.windows[0].bank,0);
 tab('project');elements.embedRom.checked=true;elements.projectSave.click();let saved=S.load(await blobs.at(-1).text());assert.equal(saved.p.analysis.contexts['{"bank":1}'].labels['8000'],'bank_one');assert.equal(saved.p.analysis.contexts['{"bank":0}'].labels['8000'],'bank_zero');
 
 elements.newProject.click();elements.romHeaderOpen.click();assert.equal(elements.romHeaderDownload.disabled,true);assert.match(elements.romHeaderInfo.textContent,/Откройте ROM/);
 const launchBytes=require('../src/preview-demo.js').rom();
 const fixture={name:'authorized-fixture.nes',size:launchBytes.length,arrayBuffer:async()=>launchBytes.slice().buffer};
 elements.openPlayRom.click();elements.romFile.files=[fixture];await elements.romFile.onchange();
 assert.equal(elements.preview.hidden,false);assert.equal(launches.length,1);assert.equal(launches[0].source,'original');assert.equal(launches[0].name,fixture.name);assert.deepEqual(launches[0].bytes,launchBytes);
 elements.openPlayRom.click();elements.romFile.files=[{name:'bad.nes',size:1,arrayBuffer:async()=>new ArrayBuffer(1)}];await elements.romFile.onchange();
 assert.equal(launches.length,1);assert.equal(elements.status.className,'bottom-status error');
 elements.openRom.click();elements.romFile.files=[fixture];await elements.romFile.onchange();assert.equal(launches.length,1);
 await elements.previewDemo.click();assert.equal(launches.length,2);assert.equal(launches[1].name,'original-preview-demo.nes');
 // Late file reads cannot restart or replace a newly reset project.
 let finish;elements.openPlayRom.click();elements.romFile.files=[{...fixture,arrayBuffer:()=>new Promise(r=>finish=r)}];const pending=elements.romFile.onchange();elements.newProject.click();finish(launchBytes.slice().buffer);await pending;assert.equal(launches.length,2);
 console.log('PASS: one-action local ROM launch, invalid file, analysis-only open, original demo autoplay and stale file cancellation');
  // Save a selected local default. Reload UI and verify the default is automatically loaded; clear only the saved copy.
 elements.defaultRomOpen.click();elements.defaultRomChoose.click();elements.romFile.files=[fixture];await elements.romFile.onchange();
 assert.equal(remembered.name,fixture.name);assert.deepEqual(remembered.bytes,launchBytes);assert.match(elements.defaultRomStatus.textContent,/authorized-fixture/);
 runUI();await new Promise(r=>setImmediate(r));assert.match(elements.status.textContent,/Локальная default ROM загружена/);
 elements.defaultRomOpen.click();await elements.defaultRomPlay.click();assert.equal(launches.at(-1).name,fixture.name);assert.equal(elements.preview.hidden,false);
 // Capture and import from running-preview boundary, then use existing resource exporters.
 elements.previewCapture.click();assert.equal(elements.graphics.hidden,false);assert.match(elements.graphicsStatus.textContent,/кадр 40/);
 elements.graphicsExport.click();assert.equal(downloads.at(-1),'ppu_capture.json');assert.equal(JSON.parse(await blobs.at(-1).text()).patterns.length,8192);
 elements.graphicsImportMap.click();assert.equal(elements.levels.hidden,false);assert.match(elements.levelInfo.textContent,/16 × 15/);
 elements.levelExport.click();assert.match(await blobs.at(-1).text(),/level_1_map/);
 tab('graphics');elements.graphicsImportSprite.click();assert.equal(elements.assets.hidden,false);assert.match(elements.assetTitle.textContent,/Спрайт 1/);
 tab('audio');elements.apuTake.click();assert.match(elements.apuStatus.textContent,/1 событий/);assert.equal(elements.apuChannels.children.length,5);assert.equal(elements.apuEvents.children.length,1);
 elements.apuImportChannel.value='0';elements.apuImport.click();assert.equal(elements.notes.children.length,1);elements.trackMIDI.click();assert.match(downloads.at(-1),/\.mid$/);assert.equal(new Uint8Array(await blobs.at(-1).arrayBuffer())[0],77);
 elements.apuHeader.click();assert.match(await blobs.at(-1).text(),/0x4000/);elements.apuJson.click();assert.equal(JSON.parse(await blobs.at(-1).text()).events.length,1);await elements.apuDemo.click();assert.match(launches.at(-1).name,/original-apu-test/);
 elements.defaultRomOpen.click();await elements.defaultRomClear.click();assert.equal(remembered,undefined);assert.equal(elements.defaultRomLoad.disabled,true);
 console.log('PASS: local default on restart, clear, preview capture JSON, editable level and sprite imports');
 tab('native');elements.nativeDemo.click();assert.match(elements.nativeStatus.textContent,/Маршруты проверены/);assert.equal(elements.nativeChecks.children.length,2);
 elements.nativeStart.click();assert.match(elements.nativePlayStatus.textContent,/X 1 Y 1/);elements.nativeUp.click();assert.match(elements.nativePlayStatus.textContent,/шагов 0/);elements.nativeRight.click();assert.match(elements.nativePlayStatus.textContent,/X 2 Y 1/);
 elements.nativeSX.value='0';elements.nativeApply.click();assert.equal(elements.nativeExport.disabled,true);elements.nativeAuto.click();assert.equal(elements.nativeExport.disabled,false);
 elements.nativeCode.value+='\n// Custom test';elements.nativeCode.oninput();elements.nativeSaveProject.click();let nativeSaved=S.load(await blobs.at(-1).text());assert.match(nativeSaved.p.native.code,/Custom test/);assert.equal(nativeSaved.bytes,null);
 elements.nativeExport.click();assert.equal(downloads.at(-1),'NativeGame.zip');assert.deepEqual(Array.from(new Uint8Array(await blobs.at(-1).arrayBuffer()).slice(0,4)),[80,75,3,4]);elements.nativeEditLevel.click();assert.equal(elements.levels.hidden,false);
 console.log('PASS: Native Game Builder UI demo, collision, movement, validation, C++ persistence and ZIP');
 tab('engine');elements.engineDemo.click();assert.match(elements.engineStatus.textContent,/2 уровней · 8 объектов/);
 elements.engineRestart.click();assert.match(elements.engineHud.textContent,/Тик 0 · X 18 Y 194/);
 elements.engineRight.click();assert.match(elements.engineHud.textContent,/Тик 1 · X 21 Y 194/);
 elements.engineJump.click();assert.match(elements.engineHud.textContent,/Тик 2 · X 21 Y 185/);assert.match(elements.engineEvents.textContent,/прыжок/);
 elements.engineAdd.click();assert.equal(elements.engineObjectRows.children.length,5);
 elements.engineType.value='trigger';elements.engineOX.value='8';elements.engineOY.value='12';elements.engineOSprite.value='5';elements.engineOFrames.value='1';elements.engineRequired.checked=true;elements.engineApplyObject.click();assert.equal(elements.engineObjectRows.children[4].children[1].textContent,'Триггер');
 elements.engineDelete.click();assert.equal(elements.engineObjectRows.children.length,4);
 elements.engineSX.value='127';elements.engineApplyPoints.click();assert.equal(elements.engineExport.disabled,true);elements.engineAutoPoints.click();assert.equal(elements.engineExport.disabled,false);
 elements.engineCode.value+='\n// Custom platform rules';elements.engineCode.oninput();elements.engineSave.click();let engineSaved=S.load(await blobs.at(-1).text());assert.match(engineSaved.p.platformer.code,/Custom platform rules/);assert.equal(engineSaved.bytes,null);
 elements.engineExport.click();assert.equal(downloads.at(-1),'PlatformGame.zip');assert.deepEqual(Array.from(new Uint8Array(await blobs.at(-1).arrayBuffer()).slice(0,4)),[80,75,3,4]);elements.engineEditMap.click();assert.equal(elements.levels.hidden,false);
 console.log('PASS: Game Engine Pro demo, tick controls, objects, geometry validation, C++ persistence and ZIP');
 tab('visual');elements.visualDemo.click();assert.match(elements.visualStatus.textContent,/18 \/ 64 правил/);assert.equal(elements.visualRows.children.length,18);
 elements.visualAdd.click();assert.equal(elements.visualRows.children.length,19);elements.visualEvent.value='tick';elements.visualCondition.value='varGe';elements.visualSlot.value='1';elements.visualTest.value='0';elements.visualAction.value='score';elements.visualValue.value='5';elements.visualOnce.checked=true;elements.visualApply.click();assert.match(elements.visualSentence.textContent,/Изменить очки · 5/);
 elements.visualUp.click();assert.match(elements.visualSentence.textContent,/Изменить очки · 5/);elements.visualDown.click();
 elements.visualSave.click();let visualSaved=S.load(await blobs.at(-1).text());assert.equal(visualSaved.p.platformer.rules.length,19);assert.equal(visualSaved.p.platformer.rules[18].value,5);assert.equal(visualSaved.bytes,null);
 elements.visualDelete.click();assert.equal(elements.visualRows.children.length,18);elements.visualExport.click();assert.equal(downloads.at(-1),'PlatformGame.zip');elements.visualPlay.click();assert.equal(elements.engine.hidden,false);
 elements.engineFire.click();assert.match(elements.engineRuleState.textContent,/Замок: закрыт/);assert.match(elements.engineEvents.textContent,/импульсы 1/);assert.match(elements.engineHud.textContent,/Тик 1/);
 console.log('PASS: Visual Game Logic editor demo, rule creation/ordering/deletion, project save, export, gate and pulse preview');
  console.log('PASS: Studio UI DOM contract, CHR composition, VGA painting workflow, levels, HEX patch/undo, code names, memory map, sounds, project and headers');
})().catch(e=>{console.error(e);process.exitCode=1});
