const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','..','legacy','workbench.html'),'utf8');
const ctx=vm.createContext({console,TextDecoder,TextEncoder});
const run=s=>vm.runInContext(s,ctx);
run(html.slice(html.indexOf('// NES Asset Studio: standalone'),html.indexOf('// END CORE:')));
run('var demo=nmDemoData(),f=nmParse(demo),a=nmRenderNSF(f,0,2),b=nmRenderNSF(f,1,2)');
assert.equal(run('f.count'),2);assert.equal(run('f.labels[1]'),'Signal');assert.equal(run('a.pcm.length'),44100);
assert(run('a.pcm.every(Number.isFinite)&&a.pcm.some(x=>Math.abs(x)>.01)&&a.pcm.some((x,i)=>x!==b.pcm[i])&&a.calls>=119&&a.calls<=122'));
assert(run('nesTrace(a.trace).writes.length>25&&!a.truncated'));
assert(run('a.trace.writes.some(w=>w.addr===0x4002&&w.ms>100)'));
run(`var linear=new Uint8Array(128+f.data.length);linear.set([78,69,83,77,26,1,2,1,0,128,0,128,32,128]);linear.set(f.data,128);var u=nmParse(linear),c=nmRenderNSF(u,0,2)`);
assert(run('u.format==="NSF"&&a.pcm.every((x,i)=>x===c.pcm[i])'));
run('linear[113]=1;var banked=nmParse(linear),bankPCM=nmRenderNSF(banked,0,1)');
assert(run('banked.banks.length===8&&bankPCM.pcm.some(x=>Math.abs(x)>.01)'));
// NSF program remaps the $9000 bank to a data page and loads a timer from it.
run(`var fixture=new Uint8Array(128+8192);fixture.set(linear.subarray(0,128));fixture[113]=0;fixture[114]=1;fixture.set([0xa9,1,0x8d,0xf9,0x5f,0xad,0,0x90,0x8d,2,0x40,0xa9,1,0x8d,0x15,0x40,0xa9,0xbf,0x8d,0,0x40,0xa9,1,0x8d,3,0x40,0x60],128);fixture[128+32]=0x60;fixture[128+4096]=0x99;var bank=nmRenderNSF(nmParse(fixture),0,1)`);
assert(run('bank.trace.writes.some(w=>w.addr===0x4002&&w.value===0x99)'));
for(const expr of ['nmParse(demo.slice(0,5))','nmParse(demo.slice(0,-1))','nmRenderNSF(f,2,1)','nmRenderNSF(f,0,99)','(()=>{let a=linear.slice();a[123]=1;return nmParse(a)})()','(()=>{let a=linear.slice();a[122]=1;return nmParse(a)})()','(()=>{let a={...f,data:f.data.slice()};a.data.set([0x4c,0,0x80]);return nmRenderNSF(a,0,1)})()'])assert.throws(()=>run(expr));
console.log('PASS NSF1 / NSFe parsing, two original tracks, native 6502 APU writes, bank remap, bounded execution, malformed and unsupported input');
