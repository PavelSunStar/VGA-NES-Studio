/* MIT — Native level packer and memory accounting for VGA_esp32s3. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./native-kernels.js'):root.NESNativeKernels);if(typeof module==='object'&&module.exports)module.exports=api;else root.NESRuntimeLoader=api;})(typeof globalThis==='object'?globalThis:this,function(K){
'use strict';
const modes=['auto','copy','rle-cv0','rle-cv','rle-vc'],types=['coin','enemy','hazard','trigger'];
const check=(ok,m)=>{if(!ok)throw Error(m);},int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const defaults=()=>({version:1,enabled:false,levels:{}});
function validateSettings(v,n){
 check(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===3&&v.version===1&&typeof v.enabled==='boolean'&&v.levels&&typeof v.levels==='object'&&!Array.isArray(v.levels)&&Object.keys(v.levels).length<=64,'Invalid runtime loader settings');
 for(const [id,q] of Object.entries(v.levels)){
  check(/^(0|[1-9][0-9]?)$/.test(id)&&int(Number(id),0,n-1)&&q&&typeof q==='object'&&Object.keys(q).length===3&&[...modes,'library'].includes(q.map)&&modes.includes(q.collision),'Invalid level codec');
  check(q.map==='library'?typeof q.kernel==='string'&&/^nes_[a-zA-Z0-9_]{1,48}$/.test(q.kernel)&&!q.kernel.includes('__'):q.kernel===null,'Invalid bound kernel');
 }
 return v;
}
function config(p){return p.runtimeLoader||defaults();}
function choice(p,i){return config(p).levels[i]||{map:'auto',collision:'auto',kernel:null};}
function setChoice(p,i,v){
 const old=config(p),next={version:1,enabled:old.enabled,levels:{...old.levels,[i]:v}};
 validateSettings(next,p.levels.length);p.runtimeLoader=next;
}
function setEnabled(p,enabled){const next={...config(p),enabled};validateSettings(next,p.levels.length);p.runtimeLoader=next;}
function matching(p,i){const l=p.levels[i];if(!l)return [];return K.validateLibrary(p.nativeKernels||[]).flatMap((e,index)=>e.ir.kind!=='records-ff3'&&same(K.runIR(e.ir,e.input),l.map)?[{index,name:e.ir.name,kind:e.ir.kind,bytes:e.input.length,origin:!!e.origin}]:[]);}
function stream(data,mode){
 check(modes.includes(mode),'Неизвестный формат');
 if(mode==='auto'){const rle=K.encodeMap(data,'rle-cv');return rle.length<data.length?{kind:'rle-cv',bytes:rle,kernel:null}:{kind:'copy',bytes:data.slice(),kernel:null};}
 return {kind:mode,bytes:K.encodeMap(data,mode),kernel:null};
}
function plan(p,S,E){
 S.validate(p);const d=E.diagnose(p),issues=d.issues.slice(),warnings=d.warnings.slice(),lib=K.validateLibrary(p.nativeKernels||[]),rows=[];
 if(E.config(p).code)issues.push('Runtime Loader требует стандартный C++ шаблон Game Engine Pro');
 for(const [i,l] of p.levels.entries()){
  const q=choice(p,i),scene=E.level(p,i);let map;
  if(q.map==='library'){
   const ix=lib.findIndex(e=>e.ir.name===q.kernel),e=lib[ix];
   if(!e||e.ir.kind==='records-ff3'||!same(K.runIR(e.ir,e.input),l.map)){issues.push('Уровень '+(i+1)+': ядро '+q.kernel+' отсутствует или выход не совпадает с текущей картой');map=null;}
   else map={kind:'library',bytes:e.input.slice(),kernel:{index:ix,name:e.ir.name,kind:e.ir.kind}};
  }else map=stream(l.map,q.map);
  const collision=stream(l.col,q.collision);
  const objects=scene.objects.flatMap(o=>[types.indexOf(o.type),o.x,o.y,o.sprite,o.frames,+o.required,o.range,o.speed,o.sound===-1?255:o.sound]);
  rows.push({index:i,name:l.name,w:l.w,h:l.h,cells:l.map.length,map,collision,objects,count:scene.objects.length,points:[scene.sx,scene.sy,scene.gx,scene.gy]});
 }
 const sum=(arr,f)=>arr.reduce((n,v)=>n+f(v),0),cells=sum(rows,v=>v.cells),maxCells=Math.max(...rows.map(v=>v.cells)),maxObjects=Math.max(1,...rows.map(v=>v.count)),rawBytes=2*cells;
 const complete=rows.every(r=>r.map),encodedBytes=complete?sum(rows,r=>r.map.bytes.length+r.collision.bytes.length):null;
 const standaloneBytes=complete?sum(rows,r=>(r.map.kernel?0:r.map.bytes.length)+r.collision.bytes.length):null;
 const objectBytes=sum(rows,r=>r.objects.length),objectArrayBytes=sum(rows,r=>Math.max(1,r.objects.length));
 const libraryBytes=sum(lib,e=>e.input.length),assetBytes={tiles:S.pack(p.tiles).length,sprites:S.pack(p.sprites).length,palette:512,audio:sum(p.tracks,t=>Math.max(1,t.notes.length)*4)};
 if(E.objectEngine?.used(p))assetBytes.behaviors=E.objectEngine.payload(p);
 if(E.actionEngine?.used(p))assetBytes.actions=E.actionEngine.payload(p);
 if(E.entitySystem?.used(p))assetBytes.entities=E.entitySystem.payload(p);
 const assets=sum(Object.values(assetBytes),x=>x);
 return {schema:'nes-vga-runtime-plan-v1',enabled:config(p).enabled,ok:issues.length===0,issues,warnings,rows,stats:{rawBytes,encodedBytes,standaloneBytes,objectBytes,objectArrayBytes,libraryBytes,assetBytes,assetPayloadBytes:assets,
  dataPayloadBytes:complete?standaloneBytes+objectArrayBytes+libraryBytes+assets:null,activeMapBytes:maxCells,activeCollisionBytes:maxCells,activeObjectSlots:maxObjects,activeMapBuffersBytes:2*maxCells,framebufferEstimate:2*E.W*E.H}};
}
function array(name,data){return 'static const uint8_t '+name+'[] PROGMEM = {\n'+Array.from({length:Math.ceil(data.length/16)},(_,i)=>'    '+data.slice(i*16,i*16+16).join(', ')+',').join('\n')+'\n};\n';}
const header=(r,p)=>`#pragma once
#include <stdint.h>
#include <stddef.h>
#include "game_engine.h"
struct LevelData { uint8_t* map; const uint8_t* collision; uint16_t w,h; };
static constexpr unsigned LEVEL_COUNT = ${r.rows.length};
namespace Relay {
enum Codec : uint8_t { Raw, CountValueZero, CountValue, ValueCount, BoundKernel };
using Decoder = bool (*)(const uint8_t*,size_t,uint8_t*,size_t);
struct Stream { const uint8_t* bytes; size_t size,decodedSize; Codec codec; Decoder decoder; };
struct RuntimeMemory { size_t mapBuffers,objectBuffer,state,levelDescriptors; };
bool decodeStream(const Stream& stream,uint8_t* dst,size_t need);
bool loadRuntimeLevel(uint8_t index);
bool runtimeReady(uint8_t index);
const LevelData& runtimeLevel();
const SceneDef& runtimeScene();
RuntimeMemory runtimeMemory();
}
`;
const CPP_CORE=`
bool decodeStream(const Stream& s,uint8_t* dst,size_t need){
    if(!s.bytes||!dst||!need||need>MAX_MAP_CELLS||s.decodedSize!=need||s.size>32769)return false;
    if(s.codec==BoundKernel)return s.decoder&&s.decoder(s.bytes,s.size,dst,need);
    if(s.codec==Raw){if(s.size!=need)return false;for(size_t i=0;i<need;++i)dst[i]=s.bytes[i];return true;}
    if(s.codec!=CountValueZero&&s.codec!=CountValue&&s.codec!=ValueCount)return false;
    const bool terminated=s.codec==CountValueZero,reverse=s.codec==ValueCount;
    size_t i=0,out=0;bool ended=false;
    while(i<s.size){
        const uint8_t a=s.bytes[i++];
        if(terminated&&a==0){ended=true;break;}
        if(i==s.size)return false;
        const uint8_t b=s.bytes[i++],count=reverse?b:a;
        if(!count||count>need-out)return false;
        out+=count;
    }
    if(i!=s.size||out!=need||(terminated&&!ended))return false;
    i=0;out=0;
    while(i<s.size){
        const uint8_t a=s.bytes[i++];if(terminated&&!a)break;
        const uint8_t b=s.bytes[i++],count=reverse?b:a,value=reverse?a:b;
        for(unsigned j=0;j<count;++j)dst[out++]=value;
    }
    return true;
}
bool runtimeReady(uint8_t i){return active==i&&i<LEVEL_COUNT;}
const LevelData& runtimeLevel(){return activeLevel;}
const SceneDef& runtimeScene(){return activeScene;}
RuntimeMemory runtimeMemory(){return {sizeof activeMap+sizeof activeCollision,sizeof activeObjects,sizeof(State),sizeof descriptors};}
static bool validId(unsigned id,unsigned count){return id<count;}
bool loadRuntimeLevel(uint8_t index){
    if(runtimeReady(index))return true;
    // Never expose partially decoded data as a valid level.
    active=255;activeLevel={nullptr,nullptr,0,0};activeScene={0,0,0,0,0,nullptr};
    if(index>=LEVEL_COUNT)return false;
    const PackedLevel& d=descriptors[index];
    const size_t n=size_t(d.w)*d.h;
    if(!d.w||!d.h||d.w>128||d.h>128||n>MAX_MAP_CELLS||d.count>MAX_ACTIVE_OBJECTS||d.count>64||d.objectSize!=size_t(d.count)*9||!d.objects)return false;
    if(!decodeStream(d.map,activeMap,n)||!decodeStream(d.collision,activeCollision,n))return false;
    for(size_t i=0;i<n;++i)if(!validId(activeMap[i],TILE_COUNT)||activeCollision[i]>1)return false;
    if(d.sx>=d.w||d.sy>=d.h||d.gx>=d.w||d.gy>=d.h||(d.sx==d.gx&&d.sy==d.gy)||activeCollision[size_t(d.sy)*d.w+d.sx]||activeCollision[size_t(d.gy)*d.w+d.gx])return false;
    for(unsigned j=0;j<d.count;++j){
        const uint8_t* b=d.objects+j*9;
        if(b[0]>3||b[1]>=d.w||b[2]>=d.h||!validId(b[3],SPRITE_COUNT)||!b[4]||b[4]>8||unsigned(b[3])+b[4]>SPRITE_COUNT||b[5]>1||b[6]>8||!b[7]||b[7]>3||(b[8]!=255&&b[8]>=TRACK_COUNT)||activeCollision[size_t(b[2])*d.w+b[1]])return false;
        activeObjects[j]={ObjectType(b[0]),b[1],b[2],b[3],b[4],bool(b[5]),b[6],b[7],b[8]==255?int8_t(-1):int8_t(b[8])};
    }
    activeLevel={activeMap,activeCollision,d.w,d.h};activeScene={d.sx,d.sy,d.gx,d.gy,d.count,activeObjects};active=index;return true;
}
}
`;
function generate(p,r){
 check(r.ok&&r.enabled,'Runtime Loader: '+r.issues.join('; '));const codec={copy:'Raw','rle-cv0':'CountValueZero','rle-cv':'CountValue','rle-vc':'ValueCount'};
 let s='#include <Arduino.h>\n#include "levels.h"\n#include "game_config.h"\n'+(p.nativeKernels?.length?'#include "native_kernels.h"\n':'')+'namespace Relay {\n';
 s+='static constexpr unsigned MAX_ACTIVE_OBJECTS='+r.stats.activeObjectSlots+', TILE_COUNT='+p.tiles.length+', SPRITE_COUNT='+p.sprites.length+', TRACK_COUNT='+p.tracks.length+';\n';
 s+='static uint8_t activeMap[MAX_MAP_CELLS],activeCollision[MAX_MAP_CELLS];\nstatic ObjectDef activeObjects[MAX_ACTIVE_OBJECTS];\nstatic LevelData activeLevel={};static SceneDef activeScene={};static uint8_t active=255;\nstruct PackedLevel { Stream map,collision; const uint8_t* objects; size_t objectSize; uint16_t w,h; uint8_t sx,sy,gx,gy,count; };\n';
 function expr(t,name,need){
  if(t.kernel){const f='NESVGA::kernel_'+t.kernel.index+'::'+t.kernel.name;return '{'+f+'_input,sizeof('+f+'_input),'+need+',BoundKernel,'+f+'}';}
  s+=array(name,t.bytes);return '{'+name+',sizeof('+name+'),'+need+','+codec[t.kind]+',nullptr}';
 }
 const list=r.rows.map((l,i)=>{
  const m=expr(l.map,'map_'+i,l.cells),c=expr(l.collision,'collision_'+i,l.cells),objects='objects_'+i;
  s+=array(objects,l.objects.length?l.objects:[0]);return '    {'+[m,c,objects,l.objects.length,l.w,l.h,...l.points,l.count].join(', ')+'},';
 });
 s+='static const PackedLevel descriptors[] = {\n'+list.join('\n')+'\n};\n'+CPP_CORE;
 return {header:header(r,p),cpp:s};
}
return {modes,defaults,config,choice,setChoice,setEnabled,validateSettings,matching,plan,generate};
});
