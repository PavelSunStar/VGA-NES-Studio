/* MIT — bounded and ROM-scoped behavior comparison configuration. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESBehaviorSchema=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const FORMATS=['u8','s8','u16le','s16le'];
const GLOBAL=['x','y','vy','grounded','moving','frame','score','lives','remaining','gate','level','tick','cameraX','cameraY'];
const ACTOR=['x','y','dir','mode','alive','awake','vy','grounded','moving','age','pose','poseTick','frame'];
const PROFILE=['awake','vy','grounded','moving','age','pose','poseTick','frame'];
const TARGETS=[...GLOBAL.map(k=>'game.'+k),...ACTOR.map(k=>'actor.'+k)];
const MAX_FIELDS=24,MAX_FRAMES=240,MAX_SEGMENTS=32,MAX_WARMUP=120;
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,ok=(c,m)=>{if(!c)throw Error(m);};
const width=f=>f.endsWith('16le')?2:1;
function validate(c){
 ok(c&&typeof c==='object'&&c.version===1&&/^[a-f0-9]{64}$/.test(c.romSha256||'')&&int(c.warmup,0,MAX_WARMUP)&&Array.isArray(c.mappings)&&c.mappings.length<=MAX_FIELDS&&Array.isArray(c.segments)&&int(c.segments.length,1,MAX_SEGMENTS),'Некорректная конфигурация Behavior Analyzer');
 const names=new Set();
 for(const m of c.mappings){
  ok(m&&typeof m.name==='string'&&/^[a-zA-Z_][a-zA-Z0-9_]{0,39}$/.test(m.name)&&!names.has(m.name)&&FORMATS.includes(m.format)&&int(m.address,0,2048-width(m.format))&&TARGETS.includes(m.target)&&int(m.scale,-16,16)&&m.scale!==0&&int(m.offset,-65535,65535)&&int(m.tolerance,0,255),'Некорректное поле сравнения: '+(m?.name||'?'));
  ok(m.target.startsWith('actor.')?int(m.level,0,63)&&int(m.object,0,63):m.level===null&&m.object===null,'Некорректная привязка объекта: '+m.name);names.add(m.name);
 }
 let total=0;for(const s of c.segments){ok(s&&int(s.frames,1,MAX_FRAMES)&&int(s.mask,0,15)&&(s.mask&3)!==3,'Некорректный сценарий');total+=s.frames;}ok(total<=MAX_FRAMES,'Максимум '+MAX_FRAMES+' кадров');return c;
}
function fresh(hash){return {version:1,romSha256:hash,warmup:8,mappings:[],segments:[{frames:30,mask:2},{frames:20,mask:0},{frames:20,mask:1}]};}
function mapping(name='field_0020'){return {name,address:32,format:'u8',target:'game.x',level:null,object:null,scale:1,offset:0,tolerance:0};}
function read(mem,m){let n=mem[m.address]&255;if(width(m.format)===2)n|=(mem[m.address+1]&255)<<8;const mod=width(m.format)===2?65536:256;return m.format[0]==='s'&&n>=mod/2?n-mod:n;}
function validateTargets(p,c,E){validate(c);for(const m of c.mappings){if(!m.target.startsWith('actor.'))continue;
 const o=p.levels[m.level]&&E.level(p,m.level).objects[m.object];ok(o,'Поле '+m.name+': объект или уровень отсутствует');
 ok(!PROFILE.includes(m.target.slice(6))||o.behavior,'Поле '+m.name+': требуется профиль Native Object Engine');
 }return c;}
function deleteObject(c,level,id){if(!c)return c;return {...c,mappings:c.mappings.filter(m=>m.level!==level||m.object!==id).map(m=>m.level===level&&m.object>id?{...m,object:m.object-1}:m)};}
return {FORMATS,GLOBAL,ACTOR,PROFILE,TARGETS,MAX_FIELDS,MAX_FRAMES,MAX_SEGMENTS,MAX_WARMUP,width,validate,fresh,mapping,read,validateTargets,deleteObject};
});
