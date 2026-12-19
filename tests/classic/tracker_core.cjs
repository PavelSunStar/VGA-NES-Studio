const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','..','legacy','workbench.html'),'utf8'),ctx=vm.createContext({console,TextEncoder,TextDecoder,self:{postMessage(){}}}),run=s=>vm.runInContext(s,ctx);
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
run(slice('const PROJECT_SCHEMA=','function encodeProjectBytes('));
run(slice('const MIDI_LIMIT=','function validateProjectDocument('));
run(slice('// NES Asset Studio: standalone','// END CORE:'));
run('var demo=ctDemoData(),r=ctRender(demo)');
assert(run('demo.patterns.length===2&&demo.order.length===4&&r.pcm.length===Math.round(64*15/132*22050)&&r.peak>0.001&&r.pcm.every(Number.isFinite)'));
assert(run('ctRender(demo).pcm.every((x,i)=>x===r.pcm[i])'));
for(let c=0;c<5;c++){const v=run('ctRender(demo,null,CT_CHANNELS.map((_,i)=>i==='+c+')).peak');console.log(CT_CHANNEL(c),v);assert(v>.001);}
function CT_CHANNEL(i){return ['Pulse 1','Pulse 2','Triangle','Noise','DMC'][i];}
assert(run('ctRender(demo,null,[false,false,false,false,false]).pcm.every(x=>x===0)'));
assert(run('ctRender(ctNew()).peak===0&&ctRender(demo,1).rows===16&&ctBounds(demo)[16]===Math.round(16*22050*15/132)'));
assert(run('ctParseNote("C4")===60&&ctParseNote("Db4")===61&&ctParseNote("C-4")===60&&ctParseNote("OFF")===-1'));
assert.throws(()=>run('ctParseNote("Q9")'));assert.throws(()=>run('ctValidate({...demo,bpm:0})'));assert.throws(()=>run('ctValidate({...demo,order:[9]})'));assert.throws(()=>run('ctValidate({...demo,order:Array(64).fill(0)})'));
assert.throws(()=>run('ctValidate({...demo,instruments:[]})'));assert.throws(()=>run('(()=>{let q=ctNew();q.patterns[0][0][0]={n:200,i:0,v:12,g:1};ctValidate(q)})()'));
assert(run('JSON.stringify(ctValidate(JSON.parse(JSON.stringify(demo))))===JSON.stringify(demo)'));
assert(run('(()=>{const q=ctNew();q.patterns[0][0][0]={n:60,i:0,v:15,g:4};const a=ctRender(q);q.instruments[0][0].duty=0;const b=ctRender(q);return a.pcm.some((x,i)=>x!==b.pcm[i])})()'));
run('var mid=ctToMIDI(demo,3),round=midiReadSMF(midiWriteSMF(mid),"Roundtrip",4),imported=ctFromMIDI(round,132)');
assert(run('mid.tracks.length===5&&midiNotes(mid).length>20&&midiNotes(round).length===midiNotes(mid).length&&imported.imported>20&&ctValidate(imported.song)'));
run('var apu=nmRenderNSF(nmParse(acDemoData()),0,2),apumid=nesTraceMIDI(nesTrace(apu.trace),1,"APU fixture"),apuimport=ctFromMIDI(apumid,120)');
assert(run('apuimport.imported>0&&apuimport.song.patterns.some(p=>p.some(row=>row.slice(0,3).some(Boolean)))'));
assert(run('acPCMHeader(r.pcm).includes("VGA_APU_SAMPLE_RATE = 22050u")'));
console.log('PASS Tracker five audible voices, deterministic PCM, pattern timing, validation, JSON, MIDI/APU import and PCM export');
