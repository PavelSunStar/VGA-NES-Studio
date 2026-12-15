/* Bounded ROM-to-native comparison project schema. MIT. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESPortSchema=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const FORMATS=['u8','s8','u16le','s16le'],TARGETS=['x','y','vy','score','lives','level','remaining','gate','v0','v1','v2','v3','v4','v5','v6','v7'];
const MAX_MAPS=16,MAX_SEGMENTS=32,MAX_FRAMES=600,MAX_WARMUP=300;
const integer=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const width=f=>f.endsWith('16le')?2:1;
function validate(c){
 if(!c||c.version!==1||!/^[0-9a-f]{64}$/.test(c.romSha256||'')||!integer(c.warmup,0,MAX_WARMUP)||!Array.isArray(c.mappings)||c.mappings.length>MAX_MAPS||!Array.isArray(c.segments)||c.segments.length<1||c.segments.length>MAX_SEGMENTS)throw Error('Некорректная конфигурация Porting Assistant');
 const names=new Set();
 for(const m of c.mappings){
  if(!m||typeof m.name!=='string'||!/^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(m.name)||names.has(m.name)||!FORMATS.includes(m.format)||!integer(m.address,0,2048-width(m.format))||!TARGETS.includes(m.target)||!integer(m.scale,-16,16)||m.scale===0||!integer(m.offset,-65535,65535)||!integer(m.tolerance,0,255))throw Error('Некорректное сопоставление RAM: '+(m?.name||'?'));
  names.add(m.name);
 }
 let frames=0;
 for(const seg of c.segments){if(!seg||!integer(seg.frames,1,MAX_FRAMES)||!integer(seg.mask,0,15)||(seg.mask&3)===3)throw Error('Некорректный сегмент управления');frames+=seg.frames;}
 if(frames>MAX_FRAMES)throw Error('Максимум '+MAX_FRAMES+' кадров');
 return c;
}
function fresh(hash){return {version:1,romSha256:hash,warmup:8,mappings:[],segments:[{mask:2,frames:30},{mask:0,frames:10},{mask:1,frames:20}]};}
function mapping(name='ram_0020'){return {name,address:0x20,format:'u8',target:'x',scale:1,offset:0,tolerance:0};}
function read(mem,m){
 const low=mem[m.address]&255;let v=low;if(width(m.format)===2)v|=(mem[m.address+1]&255)<<8;
 if(m.format[0]==='s'){const bits=width(m.format)*8,half=2**(bits-1);if(v>=half)v-=half*2;}
 return v;
}
const target=(s,t)=>t==='gate'?Number(s.gate):t[0]==='v'&&t!=='vy'?s.vars[Number(t[1])]:s[t];
return {FORMATS,TARGETS,MAX_MAPS,MAX_SEGMENTS,MAX_FRAMES,MAX_WARMUP,validate,fresh,mapping,read,target};
});
