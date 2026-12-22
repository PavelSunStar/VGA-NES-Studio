const assert=require('node:assert/strict'),L=require('../vga-link.js');
const p=L.nativeProject('Test'),q=L.nativeProject('Other');
p.palette[1]='#ff0000';p.sprites[0].p[0]=1;p.tiles[0].p[0]=1;p.levels[0].col[0]=1;p.tracks[0].notes=[{hz:440,ms:100}];p.custom={sentinel:true};
const x=L.read(L.stringify(L.bundle('game',p,{game:p})));assert.deepEqual(x.native,p);assert.deepEqual(x.documents.game,p);
const mask=3,words=Array.from({length:256},(_,i)=>i*257);
const pixels=Array(256).fill(3);pixels[0]=4;pixels[1]=0;
const proj=L.fromPaint({name:'Map',format:256,mask,palette:words,frames:[{w:16,h:16,raw:pixels,refKey:'a'}],maps:[{name:'Map',w:2,h:1,tw:16,th:16,refs:['a'],layers:[{visible:true,opacity:100,cells:[1,0]}],collision:[1,0]}]});
assert.equal(proj.native.sprites[0].p[0],4);assert.equal(proj.native.sprites[0].p[1],3);assert.equal(proj.native.sprites[0].p[2],0);assert.deepEqual(proj.native.levels[0].map,[1,0]);
const typed=L.fromPaint({name:'Typed',format:256,mask:0,palette:p.palette.map(L.rgb565),frames:[{w:8,h:8,refKey:'s',raw:p.sprites[0].p,role:'sprite',nativeIndex:0},{w:16,h:16,refKey:'t',raw:p.tiles[0].p,role:'tile',nativeIndex:0}],maps:[{name:'Level 1',w:16,h:12,tw:16,th:16,refs:['t'],layers:[{visible:true,opacity:100,cells:Array(192).fill(1)}],collision:p.levels[0].col}]});
assert.deepEqual(typed.native.sprites,p.sprites);assert.deepEqual(typed.native.tiles,p.tiles);assert.deepEqual(typed.native.levels,p.levels);
q.sprites[0].p[0]=2;q.levels[0].col[0]=0;
const merged=L.mergeGraphics(p,q);assert.equal(merged.sprites[0].p[0],2);assert.equal(merged.levels[0].col[0],1);assert.deepEqual(merged.tracks,p.tracks);assert.deepEqual(merged.custom,p.custom);
assert.equal(L.mergeGraphics(p,q,true).levels[0].col[0],0);
assert.throws(()=>L.mergeGraphics(p,{...q,sprites:[{w:1,h:1,p:[0]}]}),/безопасно/);
const h='#include <Arduino.h>\nstatic const uint8_t sample[] PROGMEM={8,0,0,0,0,0,2,0,1,0,0xe0,0x1c};';
assert.throws(()=>L.parseHeader(h),/неоднозначен/);let direct=L.parseHeader(h,'RGB332');assert.equal(direct.native.sprites[0].w,2);
const pal='static uint16_t color_Palette[256]={'+words.join(',')+'};';
const h81=h.replace('8,0,0,0','129,0,0,0');
const src=L.parseHeader(h81+'\n'+pal);assert.equal(src.native.sprites[0].p[0],224);
// Two independent RGB332 arrays share one output palette, including disjoint colors.
const rawTile=[8,0,0,0,0,0,16,0,16,0,...Array(256).fill(3)];
const dual=L.parseHeader(h+'\nstatic const uint8_t test_tiles[] = {'+rawTile.join(',')+'};','RGB332').native;
assert.equal(dual.sprites.length,1);assert.equal(dual.tiles.length,1);
assert.equal(dual.palette[dual.sprites[0].p[0]],'#ff0000');assert.equal(dual.palette[dual.tiles[0].p[0]],'#0000ff');
const rgb16=(name,w,h,c)=>'const uint8_t '+name+'[] = {'+[16,0,0,0,0,0,w,0,h,0,...Array(w*h).fill([c&255,c>>8]).flat()].join(',')+'};';
const dual16=L.parseHeader(rgb16('sprites',8,8,0xf800)+'\n'+rgb16('tiles',16,16,0x001f)).native;
assert.equal(dual16.palette[dual16.sprites[0].p[0]],'#ff0000');assert.equal(dual16.palette[dual16.tiles[0].p[0]],'#0000ff');
assert.throws(()=>L.read({schema:'VGA-Link',version:999}),/Версия/);
let rom={...p,romBase64:'TEST'};assert.equal(L.sanitizeNative(rom).romBase64,null);assert.equal(rom.romBase64,'TEST');
console.log('PASS VGA Link: project archive, indexed mask, stable IDs, map/collision, merge without logic loss, .h data parsing, ROM exclusion');

// Portable clips survive NES/Game ↔ Paint even with nonuniform times and repeated IDs.
const animated=L.nativeProject('Animation bridge');
animated.sprites.push({w:8,h:8,p:Array(64).fill(1)});
animated.spriteClips=[{name:'Walk',mode:'loop',frames:[{sprite:1,durationMs:133},{sprite:0,durationMs:83},{sprite:1,durationMs:50}]},
 {name:'Once',mode:'once',frames:[{sprite:0,durationMs:20},{sprite:1,durationMs:40}]}];
assert.deepEqual(L.read(L.stringify(L.bundle('nes',animated))).native.spriteClips,animated.spriteClips);
const groups=L.toPaintGroups(animated);
assert.deepEqual(groups[0].refs.map(r=>[r.key,r.durationMs]),[['2/single',133],['1/single',83],['2/single',50]]);
groups[0].refs[1].durationMs=120;
const rawFrames=[...animated.sprites.map((f,i)=>({...f,raw:f.p,refKey:(i+1)+'/single',role:'sprite',nativeIndex:i})),
 {...animated.tiles[0],raw:animated.tiles[0].p,refKey:'3/single',role:'tile',nativeIndex:0}];
const returned=L.fromPaint({name:'Edited',format:256,mask:0,palette:animated.palette.map(L.rgb565),frames:rawFrames,animations:groups});
assert.equal(returned.native.spriteClips[0].frames[1].durationMs,120);
assert.deepEqual(returned.native.spriteClips[0].frames.map(f=>f.sprite),[1,0,1]);
assert.equal(L.mergeGraphics(animated,returned.native).spriteClips[0].frames[1].durationMs,120);
assert.deepEqual(L.mergeGraphics(animated,{...returned.native,spriteClips:undefined}).spriteClips,animated.spriteClips);
assert.equal(L.clipFrameAt(animated.spriteClips[0],132),1);
assert.equal(L.clipFrameAt(animated.spriteClips[0],133),0);
assert.equal(L.clipFrameAt(animated.spriteClips[1],10000),1);
assert.equal(L.clipFrameAt({mode:'pingpong',frames:[{sprite:0,durationMs:10},{sprite:1,durationMs:20},{sprite:2,durationMs:30}]},65),1);
assert.match(L.clipHeader(animated),/uint32_t elapsedMs/);
assert.throws(()=>L.validateNative({...animated,spriteClips:[{...animated.spriteClips[0],frames:[{sprite:99,durationMs:0}]}]}));
const incompatible=L.fromPaint({name:'Test',format:256,mask:0,palette:animated.palette.map(L.rgb565),frames:rawFrames,animations:[{...groups[0],refs:[{...groups[0].refs[0],flipX:true}]}]});
assert.equal(incompatible.native.spriteClips.length,0);
assert.ok(incompatible.notes.some(n=>n.includes('несовместимые')));
console.log('PASS animation bridge: persisted clips, per-step duration editing, stable sprite IDs, modes, merge and incompatible Paint groups.');
