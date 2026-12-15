/* MIT. Author-controlled native map/scene assembly. No guessed game semantics. */
import * as KM from './native-kernels.js?v=0.21.0';
import {assetMapping} from './structure-core.mjs?v=0.17.0';
const K=KM.default||globalThis.NESNativeKernels;
const check=(ok,m)=>{if(!ok)throw Error(m);},int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
export function uniqueName(entries,base='nes_level'){
 let n=1;while(entries.some(e=>e.ir.name===base+'_'+n))n++;return base+'_'+n;
}
export function makePipeline({S,E,Demo}){
 function demo(){
  const p=Demo.project(S);p.name='Original Native Pipeline Lab';
  // Authored VGA artwork and a small independent starting level.
  const sprite=(id)=>({w:12,h:14,p:Array.from({length:168},(_,i)=>{const x=i%12,y=i/12|0;if(id===0)return x>=2&&x<=9&&y>=1&&y<=12?(y<4?2:4):0;if(id===1)return Math.abs(x-5.5)+Math.abs(y-6.5)<5?4:0;if(id===2)return x>=1&&x<=10&&y>=4&&y<=12?3:0;return y>=6&&Math.abs(x-5.5)<(y-4)/1.5?2:0;})});
  p.sprites=[0,1,2,3].map(sprite);const l=S.level('Training room',8,6);for(let x=0;x<l.w;x++){l.map[5*l.w+x]=1;l.col[5*l.w+x]=1;}p.levels=[l];
  p.platformer={...E.config(p),levels:{0:{sx:1,sy:4,gx:6,gy:4,objects:[]}}};
  S.validate(p);return {p,bytes:Demo.rom()};
 }
 function entry(p,i){const a=K.validateLibrary(p.nativeKernels||[]);check(int(i,0,a.length-1),'Выберите ядро библиотеки');return a[i];}
 function map(p,i,{w,h,mapping,solidIds,name='Decoded level'}){
  const e=entry(p,i);check(e.ir.kind!=='records-ff3','Выберите ядро карты');
  const raw=K.runIR(e.ir,e.input);
  check(int(w,1,128)&&int(h,1,128)&&w*h===raw.length,'Размер карты должен совпадать с выходом ядра');
  const ids=[...new Set(raw)],m=assetMapping(mapping,ids,p);
  check(Array.isArray(solidIds)&&solidIds.every(v=>ids.includes(v)),'ID коллизии отсутствует в выходе карты');
  const l=S.level(name,w,h);l.map=raw.map(v=>m.get(v));l.col=raw.map(v=>+solidIds.includes(v));return l;
 }
 function records(p,i){
  const e=entry(p,i);check(e.ir.kind==='records-ff3','Требуется ядро records-ff3');
  const a=K.runIR(e.ir,e.input),rows=[];
  for(let j=0;j<a.length;j+=3)rows.push({x:a[j],y:a[j+1],sourceId:a[j+2],type:'ignore',sprite:0,frames:1,required:false,range:1,speed:1,sound:-1});
  return rows;
 }
 function append(p,{mapIndex,w,h,mapping,solidIds,name,points,rows}){
  S.validate(p);check(p.levels.length<64,'Лимит 64 уровня');
  const l=map(p,mapIndex,{w,h,mapping,solidIds,name}),i=p.levels.length;
  check(points&&['sx','sy','gx','gy'].every(k=>int(points[k],0,127)),'Укажите координаты старта и выхода');
  check(Array.isArray(rows)&&rows.length<=64,'Лимит 64 объекта');
  const objects=rows.filter(o=>o.type!=='ignore').map(o=>{
   check(o&&E.TYPES.includes(o.type)&&int(o.x,0,w-1)&&int(o.y,0,h-1)&&int(o.sprite,0,p.sprites.length-1)&&int(o.frames,1,8)&&o.sprite+o.frames<=p.sprites.length&&typeof o.required==='boolean'&&int(o.range,0,8)&&int(o.speed,1,3)&&int(o.sound,-1,p.tracks.length-1),'Некорректные поля игрового объекта');
   return {type:o.type,x:o.x,y:o.y,sprite:o.sprite,frames:o.frames,required:(o.type==='coin'||o.type==='trigger')&&o.required,range:o.range,speed:o.speed,sound:o.sound};
  });
  const scene={sx:points.sx,sy:points.sy,gx:points.gx,gy:points.gy,objects},platformer={...E.config(p),levels:{...E.config(p).levels,[i]:scene}};
  const next={...p,levels:[...p.levels,l],platformer};S.validate(next);const d=E.diagnose(next);
  check(d.ok,d.issues.join('; '));p.levels=next.levels;p.platformer=platformer;return {index:i,warnings:d.warnings};
 }
 function encodeLevel(p,i,kind,name){
  S.validate(p);check(int(i,0,p.levels.length-1),'Нет уровня');
  const l=p.levels[i],ir={schema:'nes-vga-native-kernel-v1',kind,name,outputCount:l.map.length};
  return K.validateEntry({ir,input:K.encodeMap(l.map,kind),origin:null});
 }
 return {demo,entry,map,records,append,encodeLevel};
}
