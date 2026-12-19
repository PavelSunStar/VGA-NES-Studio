const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','..','legacy','workbench.html'),'utf8');let response;
const ctx=vm.createContext({console,self:{postMessage:r=>{response=r}}});vm.runInContext(html.slice(html.indexOf('// NES Asset Studio: standalone'),html.indexOf('// END CORE:')),ctx);
vm.runInContext('capWorkerMain()',ctx);
function send(src){vm.runInContext('self.onmessage({data:'+src+'})',ctx);assert(response.ok,response.error);return response.result;}
let s=send("{id:1,type:'load',bytes:capROMDemo()}");assert.equal(s.ppu.length,16384);assert.equal(s.oam.length,256);assert.equal(s.screen.length,61440);
for(let i=0;i<10;i++)s=send("{type:'frame'}");assert(s.ppu.slice(0,128).some(Boolean));assert(new Set(s.screen).size>3);assert.equal(s.oam[1],5);
const prev=s.oam[3];send("{type:'recordStart'}");for(let i=0;i<60;i++)s=send("{type:'frame'}");assert.notEqual(s.oam[3],prev);const c=send("{type:'recordStop'}");assert(c.pcm.length>20000&&c.pcm.length<23000);assert(c.pcm.some(x=>Math.abs(x)>.01));assert(c.trace.writes.length>0);assert(!c.truncated);ctx.capture=c;assert(vm.runInContext('nesTrace(capture.trace).writes.length>0',ctx));
ctx.snap=s;assert(vm.runInContext("(()=>{const o=capOAMEntry(snap,1);return o.w===8&&o.h===8&&o.flipX&&o.rgba.some((v,i)=>i%4===3&&v===0)&&o.rgba.some((v,i)=>i%4===3&&v===255)})()",ctx));
assert(vm.runInContext("(()=>{const a=capOAMEntry(snap,1);snap.oam[6]^=64;const b=capOAMEntry(snap,1);return Array.from(a.rgba).every((v,i)=>v===b.rgba[(Math.floor(i/32)*32)+(7-Math.floor(i%32/4))*4+i%4])})()",ctx));
assert(vm.runInContext("(()=>{snap.spriteSize=1;snap.oam[1]=3;snap.oam[2]=128;const o=capOAMEntry(snap,0);return o.h===16&&o.tile===258&&o.flipY})()",ctx));
send("{type:'button',button:0,down:true}");send("{type:'button',button:0,down:false}");assert(vm.runInContext("(()=>{const a=capROMDemo();a[6]=0xf0;a[7]=0xf0;try{capValidateROM(a);return false}catch{return true}})()",ctx));console.log('PASS original executable 6502 ROM, live PPU/OAM, flips, mapper validation and APU PCM/trace');
