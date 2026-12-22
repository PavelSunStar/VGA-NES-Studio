import assert from 'node:assert/strict';
import {createChrCatalog,decodePattern,patternImage,MAX_PATTERNS} from '../src/chr-catalog.mjs';
import {assembleMetasprite,importMetasprite,findPoseCycle} from '../src/metasprite-recovery.mjs';
import {addAnimationRecording} from '../src/animation-catalog.mjs';
import {compareRecovery} from '../src/research-compare.mjs';
import {makeRecovery,parseScript,formatScript,DEMO_SCRIPT,MAX_FRAMES} from '../src/recovery-core.mjs';
import S from '../src/studio-core.js';import G from '../src/graphics-core.js';import A from '../src/rom-analyzer.js';import Demo from '../src/preview-demo.js';import {sha256} from '../src/runtime-analysis.mjs';
const C=makeRecovery({S,G,A,Demo}),{p,bytes}=C.demo(),original=bytes.slice();
assert.equal(await sha256(Demo.rom()),'075de44484ebf0bd67e05535400e3a39027a22bdc0bd89ec57371368047f5875');
assert.equal(await sha256(Demo.portRom()),'3c4156d5022241bbae0729a3f8f2889c9fa59c7461780520f565a64a1b19c2ec');
assert.equal(formatScript(parseScript(DEMO_SCRIPT)),DEMO_SCRIPT);
assert.deepEqual(parseScript('1 UP+START\n2 B+SELECT'),[{frames:1,mask:80},{frames:2,mask:136}]);
for(const s of ['','0 LEFT','360 NONE\n1 A','3 RIGHT+LEFT','2 UP+DOWN','1 NOP','4 A+A','5 A+NONE'])assert.throws(()=>parseScript(s));
const {report:r,pixels}=await C.capture({bytes,romName:p.romName});
assert.equal(r.romSha256,await sha256(bytes));assert.equal(r.frames.length,101);assert.equal(r.frames[0].ram.length,2048);assert.equal(r.frames[100].oam.length,256);assert.equal(pixels.length,256*240*4);assert.deepEqual(bytes,original);
assert.equal(r.tracks.length,4);assert.equal(r.arts.length,5);
assert.equal(r.chrCatalog.samples,101);
assert.equal(r.chrCatalog.windows.length,8);
assert.ok(r.chrCatalog.patterns.some(p=>p.spriteFrames>0));
assert.ok(r.chrCatalog.patterns.some(p=>p.backgroundFrames>0));
assert.ok(r.chrCatalog.patterns.every(p=>p.bytes.length===16&&p.addresses.length>0));
assert.ok(r.chrCatalog.windows.every(w=>w.spans.length===1)); // original demo has static CHR
const player=r.tracks.find(t=>t.slot===0),coin=r.tracks.find(t=>t.slot===1),drone=r.tracks.find(t=>t.slot===2);
assert.equal(player.moves.x,64);assert.equal(drone.moves.x,50);assert.equal(coin.end,26);
assert.equal(player.links.length,1);assert.equal(player.links[0].address,0x20);assert.equal(player.links[0].aligned,101);assert.equal(player.links[0].movementAligned,64);assert.ok(player.links[0].writers.every(w=>w.pc>=0xc000&&w.prg===w.pc-0xc000));
assert.deepEqual(player.cycle.artIds.length,2);assert.notDeepEqual(r.arts[player.cycle.artIds[0]].p,r.arts[player.cycle.artIds[1]].p);
assert.equal(drone.links[0].address,0x25);
assert.deepEqual(r.groups.map(g=>[g.tracks,g.dx,g.dy,g.aligned]),[[[0,3],0,-8,101]]);
assert.deepEqual(r.events.map(e=>[e.frame,e.type]),[[25,'overlap begin'],[27,'hide'],[27,'overlap end']]);
const e=C.eventChanges(r,1).filter(c=>[0x22,0x23].includes(c.address));assert.deepEqual(e.map(c=>[c.frame,c.address,c.from,c.to]),[[27,0x22,0,10],[27,0x23,0,1]]);
assert.ok(e.every(c=>c.pc>=0xc000&&c.prg===c.pc-0xc000&&c.writes===1));
const code=original.slice(16+e[0].prg,18+e[0].prg);assert.deepEqual([...code],[0x85,0x22]);
C.nameRam(p,r,0x20,'player_x');assert.equal(S.load(S.serialize(p)).p.logic[r.romSha256].ram['0020'],'player_x');
assert.throws(()=>C.nameRam(p,r,0x20,'bad name'));const imp=C.importArts(p,r,player.cycle.artIds);assert.deepEqual(imp,{first:1,count:2});assert.ok(S.header(p,'sprites').includes('game_sprites'));
const old=S.serialize(p);assert.throws(()=>C.importArts(p,r,[0,999]));assert.equal(S.serialize(p),old);
const idle=(await C.capture({bytes,segments:parseScript('100 NONE')})).report;assert.equal(idle.tracks.find(t=>t.slot===0).links.length,0);assert.equal(idle.events.length,0);assert.equal(idle.frames.at(-1).ram[0x22],0);assert.equal(idle.tracks.find(t=>t.slot===2).links[0].address,0x25);
const comparison=compareRecovery(idle,r);
assert.ok(comparison.ram.some(x=>x.address===0x20));
assert.ok(comparison.ram.some(x=>x.address===0x22&&x.first===27));
assert.ok(!comparison.ram.some(x=>x.address===0x25));
const idleAgain=(await C.capture({bytes,segments:parseScript('100 NONE')})).report;
assert.equal(compareRecovery(idle,idleAgain).counts.different,0);
assert.equal(compareRecovery(idle,idleAgain).oam.length,0);
await assert.rejects(C.capture({bytes,segments:parseScript('1 NONE'),cancel:()=>true}),/отменена/);
await assert.rejects(C.capture({bytes,warmup:301}),/Прогрев/);
const mock=[0,1,2,3,4,5,6,7].map((f)=>({frame:f,ram:Array(2048).fill(0),changes:[],objects:f===2?[]:[{slot:0,x:f>=6?200+f:10+f,y:50,tile:1,h:8,attr:0,art:0}]}));
assert.equal(C.analyze(mock,[{}]).tracks.length,3); // never merge after gap or discontinuity.
assert.equal(C.analyze(mock,[{}]).tracks.flatMap(t=>t.links).length,0);
console.log('Recovery: 101 samples, 4 OAM tracks, 2-pose cycle, co-motion, exact RAM candidate and real writer PC, overlap/hide events, atomic Indexed8 import and cancellation.');

// Derived original test ROM: CNROM (mapper 3), two 8 KiB CHR banks.
// Replace the demo tone enable/silence stores with mapper bank writes.
// A selects bank 1; release selects bank 0. Only tile 0 changes.
const banked=new Uint8Array(bytes.length+8192);
banked.set(bytes);
banked.set(bytes.subarray(16+16384),bytes.length);
banked[5]=2;
banked[6]=0x31;
banked[bytes.length]=0x80;
function replaceUnique(sequence,replacement){
    const hits=[];
    for(let i=16;i<16+16384-sequence.length;i++){
        if(sequence.every((v,j)=>banked[i+j]===v)) hits.push(i);
    }
    assert.equal(hits.length,1);
    banked.set(replacement,hits[0]);
}
replaceUnique([0xa9,1,0x8d,0x15,0x40,0xa9,0x3a],
    [0xa9,1,0x8d,0,0x80,0xa9,0x3a]);
replaceUnique([0xa9,0x30,0x8d,0,0x40],[0xa9,0,0x8d,0,0x80]);
const bankRun=(await C.capture({bytes:banked,segments:parseScript('3 NONE\n3 A\n3 NONE')})).report;
assert.equal(bankRun.mapper,3);
assert.equal(bankRun.chrCatalog.windows[0].spans.length,3);
assert.equal(bankRun.chrCatalog.windows[1].spans.length,1);
const [a,b,c]=bankRun.chrCatalog.windows[0].spans;
assert.equal(a.patternIds[0],c.patternIds[0]);
assert.notEqual(a.patternIds[0],b.patternIds[0]);
assert.equal(bankRun.chrCatalog.patterns[b.patternIds[0]].bytes[0],0x80);
console.log('CHR catalog: original CNROM test, bank 0 → 1 → 0 through controller A.');

/* Synthetic PPU cache: exact byte changes, deduplication, 8x16 OAM,
   role palette, disabled rendering and capacity loss. */
const chr=createChrCatalog();
const snapshot={
    patterns:Array(8192).fill(0),
    tables:Array.from({length:4},()=>Array(1024).fill(0)),
    colors:Array.from({length:32},(_,i)=>'#'+i.toString(16).padStart(6,'0')),
    oam:Array(256).fill(255),
    bgTable:0,spriteTable:0,spriteHeight:16
};
snapshot.patterns[0]=0x80;
snapshot.patterns[8]=0x40;
snapshot.patterns[16]=0x80;
snapshot.patterns[24]=0x40;
snapshot.patterns[256*16]=0x80;
snapshot.patterns[257*16+8]=0x80;
snapshot.oam.splice(0,4,0,1,3,20);
snapshot.tables[0][960]=2;
chr.observe(snapshot,0,{background:true,sprites:true});
chr.observe(snapshot,1,{background:false,sprites:false});
snapshot.patterns[1024]=1;
chr.observe(snapshot,2,{background:true,sprites:true});
snapshot.patterns[1024]=0;
chr.observe(snapshot,3,{background:true,sprites:true});
const catalog=chr.report();
assert.equal(catalog.samples,4);
const first=catalog.patterns.find(p=>p.bytes[0]===0x80&&p.bytes[8]===0x40);
assert.deepEqual(first.addresses,[0,16]);
assert.equal(first.frames,4);
assert.equal(first.backgroundFrames,3);
assert.equal(first.spriteFrames,0);
assert.deepEqual(decodePattern(first.bytes).slice(0,8),[1,2,0,0,0,0,0,0]);
assert.equal(first.background.palette,2);
assert.deepEqual(catalog.windows[1].spans.map(s=>[s.first,s.last]),[[0,1],[2,2],[3,3]]);
assert.equal(catalog.windows[0].spans.length,1);
const sprite=catalog.patterns.find(p=>p.addresses.includes(257*16));
assert.equal(sprite.spriteFrames,3);
assert.equal(sprite.sprite.palette,7);
assert.equal(patternImage(sprite,'sprite').image.p[0],2);
assert.equal(patternImage(sprite,'sprite').image.p[1],32);
assert.throws(()=>patternImage(sprite,'raw'));
assert.throws(()=>chr.observe(snapshot,5,{background:true,sprites:true}));

const bounded=createChrCatalog();
for(let frame=0;frame<10;frame++){
    for(let tile=0;tile<512;tile++){
        const n=frame*512+tile;
        snapshot.patterns[tile*16]=n&255;
        snapshot.patterns[tile*16+1]=n>>8;
        snapshot.patterns[tile*16+8]=0;
    }
    bounded.observe(snapshot,frame,{background:false,sprites:false});
}
const limited=bounded.report();
assert.equal(limited.patterns.length,MAX_PATTERNS);
assert.equal(limited.droppedObservations,1024);
assert.equal(limited.windows[0].spans.length,10);
assert.ok(limited.windows[0].spans[9].patternIds.every(id=>id===null));
console.log('CHR catalog: real recovery capture, raw byte decoding, exact 1 KiB change spans, 8x16 OAM, palette samples, and explicit capacity loss.');

// Real original demo: OAM 0 (body) and 3 (head) move together.
const meta=assembleMetasprite(r,r.groups[0].tracks);
assert.deepEqual(meta.slots,[0,3]);
assert.deepEqual([meta.w,meta.h,meta.anchor.x,meta.anchor.y],[8,16,0,8]);
assert.equal(meta.observations.length,101);
assert.equal(meta.poses.length,2);
assert.ok(meta.observations.every(o=>o.parts[0].dy===0&&o.parts[1].dy===-8));
assert.ok(meta.cycle.repetitions>=2);
assert.equal(meta.cycle.uniformFrames,8);
assert.ok(meta.cycle.durations.flat().every(n=>n===8));
assert.equal(meta.runs[0].partialStart,true);
assert.equal(meta.runs.at(-1).partialEnd,true);
const firstMeta=p.sprites.length;
assert.deepEqual(importMetasprite(p,meta,meta.cycle.poseIds,G,S),{first:firstMeta,count:2});
assert.equal(p.sprites[firstMeta].h,16);
assert.equal(S.load(S.serialize(p)).p.sprites[firstMeta].h,16);
assert.ok(S.header(p,'sprites').includes('game_sprites'));
const metaBefore=S.serialize(p);
assert.throws(()=>importMetasprite(p,meta,[0,999],G,S));
assert.equal(S.serialize(p),metaBefore);
assert.throws(()=>assembleMetasprite(r,[0,0]));
assert.throws(()=>assembleMetasprite(r,[0,999]));

// Synthetic overlapping parts exercise priority, transparency, movement
// relative to anchor, RGB deduplication and missing-art refusal.
const solid=(color)=>({w:8,h:8,p:Array(64).fill(0),colors:[color]});
const red=solid('#ff0000'),blue=solid('#0000ff');
red.p[0]=32;
const synthetic={
    romSha256:r.romSha256, mapper:0, source:'original', warmup:0, segments:[],
    arts:[red,blue],
    tracks:[
        {id:0,slot:3,start:0,end:1,samples:[
            {frame:0,x:10,y:10,art:1},{frame:1,x:11,y:10,art:1}]},
        {id:1,slot:0,start:0,end:1,samples:[
            {frame:0,x:10,y:10,art:0},{frame:1,x:10,y:10,art:0}]}
    ]
};
const overlap=assembleMetasprite(synthetic,[0,1]);
assert.deepEqual([overlap.w,overlap.h,overlap.anchor.x],[9,8,1]);
const image=overlap.poses[0];
assert.equal(image.p[0],32);
assert.equal(image.colors[image.p[1]],'#0000ff');
assert.equal(image.colors[image.p[2]],'#ff0000');
assert.equal(overlap.poses.length,2);
assert.equal(overlap.cycle,null);
synthetic.tracks[1].samples[1].art=null;
assert.throws(()=>assembleMetasprite(synthetic,[0,1]),/пропущенный/);
synthetic.tracks[1].samples[1].art=0;
synthetic.tracks[1].samples[1].x=100;
assert.throws(()=>assembleMetasprite(synthetic,[0,1]),/64×64/);
const durations=[1,3,7,3,8,1].map((frames,i)=>({pose:i%2,frames,first:i,last:i}));
const variable=findPoseCycle(durations);
assert.equal(variable.repetitions,2);
assert.equal(variable.uniformFrames,null);
assert.deepEqual(variable.durations,[[3,3],[7,8]]);
console.log('Metasprite Recovery: real 2-part 8x16 character, 8-frame phases, stable anchor, RGB overlap/priority, atomic native resource import and variable durations.');

// Two independent real captures, with and without player input.
const idleMeta=assembleMetasprite(idle,[0,3]);
const catalog1=addAnimationRecording(null,meta,'Движение');
const originalCatalog=JSON.stringify(catalog1);
const catalog2=addAnimationRecording(catalog1,idleMeta,'Без кнопок');
assert.equal(JSON.stringify(catalog1),originalCatalog);
assert.equal(catalog2.recordings.length,2);
assert.equal(catalog2.poses.length,2);
assert.equal(catalog2.cycleGroups.length,1);
assert.deepEqual(catalog2.cycleGroups[0].recordings,[0,1]);
assert.ok(catalog2.poses.every(pose=>pose.sources.length===2));
assert.deepEqual(catalog2.recordings[1].segments,[{frames:100,mask:0}]);
assert.deepEqual(catalog2.recordings[1].cycle.durations,idleMeta.cycle.durations);
assert.equal(catalog2.recordings[1].observations.length,101);
assert.throws(()=>addAnimationRecording(catalog2,idleMeta,'duplicate'),/уже добавлен/);
assert.throws(()=>addAnimationRecording(catalog2,{...idleMeta,romSha256:'0'.repeat(64)},'wrong'),/Другая ROM/);
assert.equal(JSON.stringify(catalog1),originalCatalog);

// Union canvas grows to the left; old IDs and visible pixels survive.
const expanded=addAnimationRecording(catalog2,overlap,'Другой размер');
assert.deepEqual([expanded.w,expanded.h,expanded.anchor.x,expanded.anchor.y],[9,16,1,8]);
assert.equal(expanded.poses[0].p[0],32);
for(let y=0;y<16;y++){
    assert.deepEqual(expanded.poses[0].p.slice(y*9+1,y*9+9),catalog2.poses[0].p.slice(y*8,y*8+8));
}
assert.deepEqual(expanded.recordings[0].cycle,catalog2.recordings[0].cycle);
const firstCatalogSprite=p.sprites.length;
assert.deepEqual(importMetasprite(p,expanded,expanded.recordings[0].cycle.poseIds,G,S),
    {first:firstCatalogSprite,count:2});
assert.equal(p.sprites[firstCatalogSprite].w,9);
assert.equal(S.load(S.serialize(p)).p.sprites[firstCatalogSprite].w,9);

// Rotation groups visual phases; different durations remain separate.
const rotated={...meta,warmup:9,cycle:{...meta.cycle,
    poseIds:meta.cycle.poseIds.slice().reverse(),
    durations:meta.cycle.durations.slice().reverse().map(phase=>phase.map(n=>n+1)),
    uniformFrames:9}};
const rotation=addAnimationRecording(catalog2,rotated,'Другая скорость');
assert.equal(rotation.cycleGroups.length,1);
assert.deepEqual(rotation.cycleGroups[0].recordings,[0,1,2]);
assert.equal(rotation.recordings[0].cycle.uniformFrames,8);
assert.equal(rotation.recordings[2].cycle.uniformFrames,9);
let full=catalog2;
for(let warmup=20;warmup<26;warmup++){
    full=addAnimationRecording(full,{...meta,warmup},'Запись '+warmup);
}
assert.equal(full.recordings.length,8);
assert.throws(()=>addAnimationRecording(full,{...meta,warmup:26},'extra'),/Лимит 8/);
assert.throws(()=>addAnimationRecording(catalog2,{...meta,warmup:27,w:64,anchor:{x:63,y:8}},'wide'),/64×64/);
// Distinct RGB patterns exhaust the bounded common catalog atomically.
function manyPoses(start,warmup){
    const poses=Array.from({length:128},(_,id)=>({
        id,w:meta.w,h:meta.h,colors:['#'+(start+id+1).toString(16).padStart(6,'0')],
        p:Array(meta.w*meta.h).fill(0)
    }));
    return {...meta,warmup,poses,first:0,last:127,cycle:null,
        runs:poses.map(pose=>({pose:pose.id,first:pose.id,last:pose.id,frames:1})),
        observations:poses.map(pose=>({frame:pose.id,pose:pose.id,parts:[]}))};
}
const max1=addAnimationRecording(null,manyPoses(0,40),'first');
const max2=addAnimationRecording(max1,manyPoses(128,41),'second');
assert.equal(max2.poses.length,256);
const maxBefore=JSON.stringify(max2);
assert.throws(()=>addAnimationRecording(max2,manyPoses(256,42),'third'),/Лимит 256 поз/);
assert.equal(JSON.stringify(max2),maxBefore);
console.log('Animation catalog: 2 real recordings, 2 shared poses, visual cycle rotation, independent durations, stable anchor expansion, atomic limits and Indexed8 import.');
