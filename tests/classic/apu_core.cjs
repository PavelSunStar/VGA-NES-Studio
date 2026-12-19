const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','..','legacy','workbench.html'),'utf8');
let response;const ctx=vm.createContext({console,TextDecoder,TextEncoder,self:{postMessage:r=>{response=r}}}),run=s=>vm.runInContext(s,ctx);
run(html.slice(html.indexOf('// NES Asset Studio: standalone'),html.indexOf('// END CORE:')));
run('var f=nmParse(acDemoData()),r=nmRenderNSF(f,0,2),cfg={start:0,end:r.pcm.length,levels:[1,1,1,1,1],master:1,fadeIn:0,fadeOut:0},original=acMix(r,cfg)');
assert(run('acValid(r)&&r.pcm.length===44100&&r.channels.length===220500&&original.original&&original.pcm.every((x,i)=>x===r.pcm[i])'));
for(let i=0;i<5;i++){
 const stats=run(`(()=>{let lo=65535,hi=0;for(let n=0;n<r.pcm.length;n++){const x=r.channels[5*n+${i}];lo=Math.min(lo,x);hi=Math.max(hi,x);}const s=acMix(r,acSoloConfig(cfg,${i}));return {lo,hi,peak:s.peak,finite:s.pcm.every(Number.isFinite),size:s.pcm.length}})()`);
 console.log('channel',i,stats);assert(stats.hi>stats.lo&&stats.peak>0.001&&stats.finite&&stats.size===44100);
}
assert(run('acMix(r,{...cfg,levels:[0,0,0,0,0]}).pcm.every(x=>x===0)'));
assert(run('(()=>{let s=acMix(r,{...cfg,start:22050,end:33075,fadeIn:20,fadeOut:20});return s.pcm.length===11025&&s.pcm[0]===0&&s.pcm.at(-1)===0})()'));
assert(run('(()=>{const a=acMix(r,acSoloConfig(cfg,0)),b=acMix(r,{...acSoloConfig(cfg,0),levels:[.5,0,0,0,0]});return a.peak>b.peak&&b.peak>0})()'));
assert.throws(()=>run('acMix(r,{...cfg,end:44101})'));assert.throws(()=>run('acMix(r,{...cfg,levels:[NaN,0,0,0,0]})'));
run('capWorkerMain()');function send(src){run('self.onmessage({data:'+src+'})');assert(response.ok,response.error);return response.result;}
send("{type:'load',bytes:capROMDemo()}");for(let i=0;i<15;i++)send("{type:'frame'}");send("{type:'recordStart'}");for(let i=0;i<20;i++)send("{type:'frame'}");ctx.cap=send("{type:'recordStop'}");assert(run('acValid(cap)&&cap.pcm.length>5000&&cap.channels.some(x=>x>0)'));
console.log('PASS NSF five-channel DAC capture, all solos, exact neutral PCM, mute, gain, crop/fades, bounded inputs, ROM capture parity');
// V3.25: lossless portable project, viewport, approximate note lookup and header.
run('var st={...cfg,start:123,end:12345,gain:[.25,.5,1,0,1],mute:[false,true,false,false,false],solo:[false,false,true,false,false],loop:true,zoom:8,pan:417,cursor:321};var packed=acProjectEncode(r,"Lab",st),restored=acProjectDecode(packed)');
assert(run('restored.name==="Lab"&&restored.state.cursor===321&&restored.state.loop&&restored.state.zoom===8&&restored.state.pan===417&&restored.state.mute[1]&&restored.state.solo[2]&&restored.state.gain[0]===.25&&restored.state.start===123&&restored.state.end===12345'));
assert(run('restored.source.pcm.every((x,i)=>x===r.pcm[i])&&restored.source.channels.every((x,i)=>x===r.channels[i])'));
assert(run('acView(100,4,1000).start===75&&acView(100,4,1000).end===100&&acView(5,16,0).end===1'));
assert(run('acNoteEvents(restored.source).length>0&&acNotesAt(acNoteEvents(restored.source),22050).some(n=>n!=="—")'));
assert(run('acPCMHeader(new Float32Array([0,-1,1])).includes("0, -32768, 32767,")'));
// Reject truncated payload, bad magic, invalid mixer configuration and NaN PCM.
assert.throws(()=>run('acProjectDecode(packed.subarray(0,packed.length-1))'));
assert.throws(()=>run('acProjectDecode(new Uint8Array(packed.length))'));
assert.throws(()=>run('acProjectEncode(r,"Lab",{...st,pan:1001})'));
assert.throws(()=>run('(()=>{const b=packed.slice();const v=new DataView(b.buffer);v.setFloat32(12+v.getUint32(8,true),NaN,true);return acProjectDecode(b)})()'));
run('var capPacked=acProjectEncode(cap,"ROM",{...st,start:0,end:cap.pcm.length,cursor:0});var capRestored=acProjectDecode(capPacked)');
assert(run('capRestored.source.channels.every((x,i)=>x===cap.channels[i])'));
console.log('PASS APU Pro project roundtrip, malformed payload rejection, note lookup, zoom, C header and ROM project');
