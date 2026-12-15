// Local-only NES smoke test. No ROM data, video, or audio is written or uploaded.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import A from '../src/rom-analyzer.js';
import demo from '../src/preview-demo.js';
import {createCore,buttons} from '../src/nes-preview.mjs';
import {DebugSession} from '../src/nes-debugger.mjs';

const [arg,frameArg='600']=process.argv.slice(2);
const file=arg==='--demo'?null:arg;
const count=Number(frameArg);
if(!Number.isInteger(count)||count<1||count>3600)throw Error('Frames must be in 1..3600');
if(file&&fs.statSync(file).size>64*1024*1024)throw Error('ROM > 64 MiB');
const bytes=file?new Uint8Array(fs.readFileSync(file)):demo.rom();
const rom=A.parseRom(bytes);
const digest=b=>createHash('sha256').update(b).digest('hex'),before=digest(bytes);
let frames=0,maxColors=0,changedSamples=0,last=null,peak=0;
const nes=createCore(bytes,{onFrame:p=>{
  frames++;
  if(frames===1||frames%30===0){
    maxColors=Math.max(maxColors,new Set(p).size);
    let h=2166136261;for(let i=0;i<p.length;i++)h=Math.imul(h^p[i],16777619)>>>0;
    if(last!==null&&last!==h)changedSamples++;last=h;
  }
},onAudioSample:(l,r)=>{peak=Math.max(peak,Math.abs(l),Math.abs(r));}});
const debug=new DebugSession(nes,{opcodes:A.OPCODES});
const first=Math.floor(count/3),second=Math.floor(count*2/3);
for(let i=0;i<count;i++){
  if(i===first)nes.buttonDown(1,buttons.BUTTON_START);
  if(i===first+3)nes.buttonUp(1,buttons.BUTTON_START);
  if(i===second)nes.buttonDown(1,buttons.BUTTON_RIGHT);
  if(i===Math.max(second+1,count-30))nes.buttonUp(1,buttons.BUTTON_RIGHT);
  const result=debug.runFrame();if(!result.completed)throw Error('Frame '+i+' did not complete');
}
nes.buttonUp(1,buttons.BUTTON_START);nes.buttonUp(1,buttons.BUTTON_RIGHT);
if(frames!==count||debug.frameCount!==count||before!==digest(bytes))throw Error('Frame counter or input integrity mismatch');
console.log(JSON.stringify({format:rom.format,mapper:rom.mapper,bytes:bytes.length,frames,uniqueColorsMax:maxColors,changedFrameSamples:changedSamples,audioPeak:Number(peak.toFixed(4)),inputRomUnchanged:true,sha256:before},null,2));
