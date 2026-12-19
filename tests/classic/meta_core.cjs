const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','..','legacy','workbench.html'),'utf8');let response;
const ctx=vm.createContext({console,self:{postMessage:r=>{response=r}}});vm.runInContext(html.slice(html.indexOf('// NES Asset Studio: standalone'),html.indexOf('// END CORE:')),ctx);vm.runInContext('capWorkerMain()',ctx);
function send(src){vm.runInContext('self.onmessage({data:'+src+'})',ctx);assert(response.ok,response.error);return response.result;}
function run(s){return vm.runInContext(s,ctx);}
let s=send("{type:'load',bytes:capROMDemo()}");for(let i=0;i<12;i++)s=send("{type:'frame'}");ctx.s=s;
assert.equal(run('mcCluster(s,0,1).join(",")'),'0,1,2');assert.equal(run('mcCluster(s,63,1).length'),0);
assert(run('(()=>{const f=mcCompose(s,[0,1,2],0);return f.w===16&&f.h===16&&f.parts===3&&f.x===0&&f.y===0&&f.rgba.some((v,i)=>i%4===3&&v===255)&&f.rgba.some((v,i)=>i%4===3&&v===0)})()'));
run('var rec=mcNew(1,true),a=mcCompose(s,[0,1,2],0);mcAdd(rec,a);mcAdd(rec,a);');assert.equal(run('rec.frames.length'),1);assert.equal(run('rec.steps[0].samples'),2);
assert(run('(()=>{const t={...s,oam:s.oam.slice()};for(const i of [0,1,2])t.oam[i*4+3]+=10;return mcEqual(a,mcCompose(t,[0,1,2],0))})()'));
for(let i=0;i<36;i++){ctx.s=send("{type:'frame'}");run('mcAdd(rec,mcCompose(s,[0,1,2],0))');}
assert.equal(run('rec.frames.length'),2);assert(run('rec.steps.length>=4&&mcSteps(rec).reduce((a,b)=>a+b.durationMs,0)===Math.round(rec.samples*1000/MC_NTSC_FPS)'));
assert(run('(()=>{const l=mcLayout(rec.frames);return l.w===16&&l.h===16&&l.regions.length===2&&l.pivot.x===0&&l.pivot.y===0})()'));
assert(run('(()=>{const a={x:-3,y:-4,w:8,h:8},b={x:0,y:0,w:16,h:16};const l=mcLayout([a,b]);return l.w===19&&l.h===20&&l.pivot.x===3&&l.pivot.y===4})()'));
assert(run('(()=>{const r=mcNew(2,false);mcAdd(r,a);mcAdd(r,a);return r.frames.length===2&&r.steps.length===2&&r.samples===2})()'));
assert(run('(()=>{const t={...s,oam:s.oam.slice()};t.oam[0]=255;try{mcCompose(t,[0,1,2],0);return false}catch{return true}})()'));
console.log('PASS MetaSprite OAM grouping, alpha compositing, relative anchor, deduplication, aligned sheet and timing');
