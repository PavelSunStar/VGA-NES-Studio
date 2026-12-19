const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','..','legacy','workbench.html'),'utf8');let response;
const ctx=vm.createContext({console,self:{postMessage:r=>{response=r}}});vm.runInContext(html.slice(html.indexOf('// NES Asset Studio: standalone'),html.indexOf('// END CORE:')),ctx);vm.runInContext('capWorkerMain()',ctx);
function send(src){vm.runInContext('self.onmessage({data:'+src+'})',ctx);assert(response.ok,response.error);return response.result;}
function run(s){return vm.runInContext(s,ctx);}
assert(run("(()=>{let t=smTrack(null,{valid:true,x:508,y:476});t=smTrack(t,{valid:true,x:4,y:4});return t.x===516&&t.y===484&&smTrack(t,{valid:true,x:508,y:476}).x===508})()"));
assert(run("(()=>{try{smDelta(0,256,512);return false}catch{return true}})()"));
assert(run("(()=>{const p=new Uint8Array(16384);p.set(nesDefaultPalette(),0x3f00);p[16]=255;p[32+8]=255;for(let n=0;n<4;n++){p.fill(n===1?1:n===2?2:0,8192+n*1024,8192+n*1024+960);}const s={ppu:p,scroll:{valid:true,x:248,y:232,bank:0}};const v=smViewport(s);return v.w===32&&v.h===30&&v.tiles[0].tile===0&&v.tiles[1].tile===1&&v.tiles[v.w].tile===2&&v.tiles[v.w+1].tile===0})()"));
assert(run("(()=>{const p=new Uint8Array(16384),s={ppu:p,scroll:{valid:true,x:1,y:3,bank:0}};const v=smViewport(s,{left:2,right:1,top:1,bottom:2});return v.w===28&&v.h===26&&v.tiles.length===728})()"));
let s=send("{type:'load',bytes:capROMDemo(true)}");assert(!s.scroll.valid);for(let i=0;i<12;i++)s=send("{type:'frame'}");ctx.s=s;assert(s.scroll.valid&&!s.scroll.split);assert(s.scroll.x>0);
run('var m=smNew(),track=smTrack(null,s.scroll),v=smViewport(s),first=smPlace(m,v,Math.ceil(track.x/8),Math.ceil(track.y/8))');assert(run('first.added===v.w*v.h&&first.changed===0'));
for(let i=0;i<160;i++){ctx.s=send("{type:'frame'}");run('track=smTrack(track,s.scroll)');if(i%8===0)run('smPlace(m,smViewport(s),Math.ceil(track.x/8),Math.ceil(track.y/8))');}
assert(run('track.x>512&&smSize(m.bounds).w>64&&m.conflicts.size===0'));assert(run('smCompact(m).holes===0'));
assert(run("(()=>{const p=smNew(),a={rgba:new Uint8ClampedArray(256),key:'a'},b={rgba:new Uint8ClampedArray(256),key:'b'},v={w:1,h:1,crop:{left:0,top:0},tiles:[a]};smPlace(p,v,-2,3);const r=smPlace(p,{...v,tiles:[b]},-2,3,'first');if(r.changed!==1||p.variants.length!==1||p.conflicts.size!==1)return false;smUndo(p);if(p.conflicts.size!==0)return false;smPlace(p,{...v,tiles:[b]},-2,3,'latest');if(smCompact(p).variants[0].key!=='b')return false;smUndo(p);if(smCompact(p).variants[0].key!=='a'||p.variants.length!==1)return false;smPlace(p,v,0,3);if(smCompact(p).holes!==1)return false;let n=p.cells.size;try{smPlace(p,v,300,3);return false}catch{return p.cells.size===n}})()"));
console.log('PASS PPU scroll register capture, two-axis nametable seams, live wrap, crop, conflict policy, undo, holes and atomic limits');
