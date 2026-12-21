import assert from 'node:assert/strict';
import {mergeLevelReports,MAX_RUNS} from '../src/level-merge.mjs';

function capture(x, colors) {
    const arts=colors.map((c,id)=>({id,p:Array(256).fill(c)}));
    return {
        schema:'nes-vga-level-recovery-v1',romSha256:'a'.repeat(64),anchorSha256:'b'.repeat(64),
        anchorFrame:1,mapper:0,warmup:8,stride:4,playerSlot:0,cameraMode:'ppu',ramX:0,ramY:null,
        segments:[{frames:2,mask:2}],trajectory:[{frame:1,x:0,y:0}],
        x,y:0,w:colors.length,h:1,arts,
        cells:arts.map((a,i)=>({x:x+i,y:0,variants:[{id:i,count:1,last:1}],pass:1,blocked:0,solid:0,selected:i})),
        sprites:[],objects:[],placements:[],samples:1,overflow:0,artOverflow:0,objectOverflow:0,
        skipped:0,jumps:0,bankChanges:0,limitations:[]
    };
}
const a=capture(0,['#000000','#ff0000']),b=capture(-1,['#ffffff','#00ff00','#ff0000']);
a.cells[0].solid=1;a.cells[0].selected=null;a.cells[0].manualSelection=true;
a.sprites=[{id:0,w:8,h:8,p:Array(64).fill(1),colors:['#000000','#ffffff']}];
a.objects=[{id:0,frame:1,slot:0,x:16,y:0,h:8,art:0}];
a.placements=[{observation:0,type:'coin',x:1,y:0,art:0}];
b.sprites=[structuredClone(a.sprites[0])];b.objects=[{...a.objects[0],x:0}];
const beforeA=structuredClone(a),beforeB=structuredClone(b),r=mergeLevelReports(a,b);
assert.deepEqual([r.x,r.w,r.h],[-1,3,1]);
assert.deepEqual(r.lastMerge,{run:2,newCells:1,overlapCells:2,conflicts:1});
assert.equal(r.arts.length,4);assert.equal(r.sprites.length,1);
assert.deepEqual(r.objects.map(o=>[o.id,o.art,o.run]),[[0,0,1],[1,0,2]]);
assert.equal(r.cells[1].solid,1);assert.equal(r.cells[1].selected,null);
assert.equal(r.cells[1].variants.length,2);
assert.deepEqual(r.cells[2].variants[0].runs,[{run:1,count:1,last:1},{run:2,count:1,last:1}]);
assert.equal(r.placements[0].x,2);assert.equal(r.placements[0].observation,0);
assert.deepEqual(r.cells[2].runEvidence,[{run:1,pass:1,blocked:0},{run:2,pass:1,blocked:0}]);
assert.deepEqual(a,beforeA);assert.deepEqual(b,beforeB);
for(const field of ['romSha256','anchorSha256','warmup','cameraMode','playerSlot','anchorFrame']){
    const bad=structuredClone(b);bad[field]=field.endsWith('256')?'c'.repeat(64):'different';
    assert.throws(()=>mergeLevelReports(a,bad));assert.deepEqual(a,beforeA);
}
assert.throws(()=>mergeLevelReports(a,capture(200,['#000000'])),/128/);
let accum=r;for(let i=2;i<MAX_RUNS;i++)accum=mergeLevelReports(accum,b);
assert.equal(accum.runs.length,MAX_RUNS);assert.throws(()=>mergeLevelReports(accum,b),/8/);
console.log('PASS level merge: visual dedup, conflicting art, per-run provenance, negative origin, manual edits, rollback and bounds');
