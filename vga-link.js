/* VGA Link v1.0 — MIT, shared portable exchange contract. No network or code execution. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.VGALink=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const SCHEMA='VGA-Link', VERSION=1, LIMIT=256*1024*1024;
const apps={paint:{name:'VGA Paint Studio',url:'https://pavelsunstar.github.io/VGA-Paint-Stidio/'},game:{name:'VGA Game Constructor',url:'https://pavelsunstar.github.io/VGA-Game-Constructor/studio.html'},nes:{name:'VGA NES Studio',url:'https://pavelsunstar.github.io/VGA-NES-Studio/studio.html'}};
const check=(x,m)=>{if(!x)throw Error(m)}, clone=x=>JSON.parse(JSON.stringify(x));
const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b, hex=x=>x.toString(16).padStart(2,'0'), color=(r,g,b)=>'#'+hex(r)+hex(g)+hex(b);
const from565=x=>color(Math.round((x>>11)*255/31),Math.round(((x>>5)&63)*255/63),Math.round((x&31)*255/31));
const from332=x=>color(Math.round((x>>5)*255/7),Math.round(((x>>2)&7)*255/7),Math.round((x&3)*255/3));
const rgb565=c=>{const x=parseInt(c.slice(1),16);return ((x>>19)&31)<<11|((x>>10)&63)<<5|((x>>3)&31)};
const blank=(w,h)=>({w,h,p:Array(w*h).fill(0)});
function nativeProject(name='VGA Link'){return {schema:'NES-VGA-Studio',version:3,name:String(name).slice(0,80),palette:Array.from({length:256},(_,i)=>from332(i)),chrPalette:[0,1,2,3],sprites:[blank(8,8)],tiles:[blank(16,16)],levels:[{name:'Level 1',w:16,h:12,map:Array(192).fill(0),col:Array(192).fill(0)}],tracks:[{name:'Sound 1',notes:[]}],entries:[],labels:{},romName:'',romBase64:null};}
// Optional portable sprite clips. Pixel IDs refer to native.sprites only.
function validateSpriteClips(project) {
 const clips=project.spriteClips;
 if(clips===undefined)return [];
 check(Array.isArray(clips)&&clips.length<=128,'Лимит 128 анимационных клипов');
 const names=new Set();
 for(const clip of clips){
  check(clip&&typeof clip.name==='string'&&clip.name.trim()===clip.name&&clip.name.length>=1&&clip.name.length<=48&&!/[\x00-\x1f\x7f]/.test(clip.name)&&!names.has(clip.name.toLowerCase()),'Некорректное или повторное имя клипа');
  names.add(clip.name.toLowerCase());
  check(['loop','once','pingpong'].includes(clip.mode)&&Array.isArray(clip.frames)&&clip.frames.length>=1&&clip.frames.length<=256,'Некорректный клип');
  check(clip.frames.every(f=>f&&int(f.sprite,0,project.sprites.length-1)&&int(f.durationMs,1,60000)),'Некорректный кадр или длительность клипа');
 }
 return clips;
}
function clipSequence(clip){
 const frames=clip.frames;
 return clip.mode==='pingpong'&&frames.length>2?frames.concat(frames.slice(1,-1).reverse()):frames;
}
function clipFrameAt(clip,elapsedMs){
 const sequence=clipSequence(clip),total=sequence.reduce((n,f)=>n+f.durationMs,0);
 let ms=Math.max(0,Math.floor(elapsedMs));
 ms=clip.mode==='once'?Math.min(ms,total-1):ms%total;
 for(const f of sequence){if(ms<f.durationMs)return f.sprite;ms-=f.durationMs;}
 return sequence[sequence.length-1].sprite;
}
// No ROM or emulator required. Integer time and frame IDs are portable C++11.
function clipHeader(project){
 const clips=validateSpriteClips(project);
 check(clips.length,'Нет клипов для экспорта');
 const lines=['#pragma once','#include <stdint.h>','','namespace VGAAnimation {',
 'struct Step { uint8_t sprite; uint16_t durationMs; };',
 'struct Clip { const Step* steps; uint16_t count; uint32_t totalMs; bool once; };',''];
 clips.forEach((clip,i)=>{
  const frames=clipSequence(clip);
  lines.push('static constexpr Step steps_'+i+'[] = {');
  for(const f of frames)lines.push('    { '+f.sprite+', '+f.durationMs+' },');
  lines.push('};','');
 });
 lines.push('static constexpr Clip clips[] = {');
 clips.forEach((clip,i)=>{
  const frames=clipSequence(clip);
  lines.push('    { steps_'+i+', '+frames.length+', '+frames.reduce((n,f)=>n+f.durationMs,0)+', '+(clip.mode==='once'?'true':'false')+' },');
 });
 lines.push('};','','inline uint8_t frameAt(uint8_t id, uint32_t elapsedMs) {',
 '    if (id >= sizeof(clips) / sizeof(clips[0])) return 0;',
 '    const Clip& clip = clips[id];',
 '    uint32_t time = clip.once && elapsedMs >= clip.totalMs',
 '        ? clip.totalMs - 1 : elapsedMs % clip.totalMs;',
 '    for (uint16_t i = 0; i < clip.count; ++i) {',
 '        if (time < clip.steps[i].durationMs) return clip.steps[i].sprite;',
 '        time -= clip.steps[i].durationMs;',
 '    }','    return clip.steps[clip.count - 1].sprite;','}','} // namespace VGAAnimation','');
 return lines.join('\n');
}
function toPaintGroups(project){
 return validateSpriteClips(project).map((clip,i)=>({
  id:i+1,name:clip.name,fps:60,mode:clip.mode,
  refs:clip.frames.map(f=>({key:(f.sprite+1)+'/single',original:f.sprite+1,durationMs:f.durationMs}))
 }));
}
function paintClips(groups,spriteIds,notes){
 const clips=[],names=new Set();
 for(const g of groups||[]){
  if(clips.length>=128||!g.refs?.length||g.refs.length>256||g.refs.some(r=>!spriteIds.has(r.key)||r.flipX||r.flipY||r.event)||
      !['loop','once','pingpong'].includes(g.mode)||typeof g.name!=='string'||!g.name.trim()||g.name.trim().length>48||names.has(g.name.trim().toLowerCase())){
   notes.push('Анимация '+String(g.name||'')+': несовместимые ссылки, события, отражения или лимит; сохранена в оригинале Paint.');continue;
  }
  const frames=g.refs.map(r=>({sprite:spriteIds.get(r.key),durationMs:r.durationMs||Math.round(1000/g.fps)}));
  if(!frames.every(f=>int(f.durationMs,1,60000))){notes.push('Анимация '+g.name+': неверная длительность; сохранена в оригинале Paint.');continue;}
  names.add(g.name.trim().toLowerCase());clips.push({name:g.name.trim(),mode:g.mode,frames});
 }
 return clips;
}
function validateNative(p){
 check(p&&p.schema==='NES-VGA-Studio'&&p.version===3&&typeof p.name==='string'&&p.name.length<=80,'Неподдерживаемый формат NES/VGA проекта.');
 check(Array.isArray(p.palette)&&p.palette.length===256&&p.palette.every(x=>typeof x==='string'&&/^#[a-f0-9]{6}$/i.test(x)),'Некорректная палитра.');
 for(const k of ['sprites','tiles'])check(Array.isArray(p[k])&&p[k].length>=1&&p[k].length<=256&&p[k].every(f=>f&&int(f.w,1,64)&&int(f.h,1,64)&&(k!=='tiles'||f.w===16&&f.h===16)&&Array.isArray(f.p)&&f.p.length===f.w*f.h&&f.p.every(x=>int(x,0,255))),'Некорректные '+k);
 check(Array.isArray(p.levels)&&p.levels.length>=1&&p.levels.length<=64&&p.levels.every(l=>l&&typeof l.name==='string'&&l.name.length<=80&&int(l.w,1,128)&&int(l.h,1,128)&&Array.isArray(l.map)&&Array.isArray(l.col)&&l.map.length===l.w*l.h&&l.col.length===l.map.length&&l.map.every(x=>int(x,0,p.tiles.length-1))&&l.col.every(x=>int(x,0,1))),'Некорректные карты.');
 validateSpriteClips(p);
 return p;
}
function paintDoc(p){return p&&p.schema==='VGA-Converter-Project'&&p.version===1&&Array.isArray(p.sources)}
function nativeDoc(p){return p&&p.schema==='NES-VGA-Studio'&&p.version===3}
function bundle(source,native,documents={},notes=[]){
 check(Object.hasOwn(apps,source),'Неизвестный источник.');
 if(native)validateNative(native);check(native||documents.paint,'Пустой пакет.');
 const docs={};for(const k of Object.keys(apps))if(documents[k]){check(k==='paint'?paintDoc(documents[k]):nativeDoc(documents[k]),'Неверный оригинал '+k);docs[k]=documents[k];}
 return {schema:SCHEMA,version:VERSION,source,createdAt:new Date().toISOString(),native:native||null,documents:docs,notes:notes.map(String).slice(0,100)};
}
function read(x){
 if(typeof x==='string'){check(x.length<=LIMIT,'Пакет превышает 256 МиБ.');x=JSON.parse(x);}
 if(x?.schema===SCHEMA){check(x.version===VERSION&&Array.isArray(x.notes)&&x.notes.every(n=>typeof n==='string')&&x.documents&&typeof x.documents==='object','Версия VGA Link не поддерживается.');
   return bundle(x.source,x.native,x.documents,x.notes);}
 if(paintDoc(x))return bundle('paint',null,{paint:x},['Оригинальный .vgaproject: для переноса в Game/NES откройте его в Paint Studio и создайте пакет VGA Link.']);
 if(nativeDoc(x)){validateNative(x);return bundle('nes',x,{nes:x});}
 if(x?.schema==='NES-VGA-Lab'&&x.version===1){const p=nativeProject(x.name||'VGA Lab');for(const k of ['palette','sprites','tiles','levels'])p[k]=x[k];return bundle('game',validateNative(p),{game:p});}
 throw Error('Неизвестный JSON-формат.');
}
function mergeGraphics(project,incoming,includeMaps=false){
 validateNative(project);validateNative(incoming);const out=clone(project);
 for(const k of ['sprites','tiles']){
  check(project[k].length===incoming[k].length&&project[k].every((f,i)=>f.w===incoming[k][i].w&&f.h===incoming[k][i].h),'Нельзя безопасно обновить '+k+': количество или размер кадров изменились. Используйте отдельный проект, чтобы не сломать ссылки.');
  out[k]=clone(incoming[k]);
 }
 out.palette=incoming.palette.slice();
 if(incoming.spriteClips!==undefined){
  const clips=clone(out.spriteClips||[]);
  for(const clip of incoming.spriteClips){
   const index=clips.findIndex(c=>c.name.toLowerCase()===clip.name.toLowerCase());
   if(index<0)clips.push(clone(clip));else clips[index]={...clone(clip),name:clips[index].name};
  }
  out.spriteClips=clips;validateSpriteClips(out);
 }
 if(includeMaps){check(project.levels.length===incoming.levels.length&&project.levels.every((l,i)=>l.w===incoming.levels[i].w&&l.h===incoming.levels[i].h),'Нельзя безопасно заменить карты: изменилось число или размер уровней.');out.levels=project.levels.map((l,i)=>({...l,map:incoming.levels[i].map.slice(),col:incoming.levels[i].col.slice()}));}
 return out;
}
function sanitizeNative(p){validateNative(p);p=clone(p);p.romBase64=null;return p;}
function quantize(frames,maskColor='#000000'){
 const freq=new Map();for(const f of frames)for(const c of f.colors)if(c!==null)freq.set(c,(freq.get(c)||0)+1);
 const keys=[...freq].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(x=>x[0]),palette=[maskColor,...keys.slice(0,255)];
 while(palette.length<256)palette.push('#000000');
 const lut=new Map(palette.slice(1,1+Math.min(keys.length,255)).map((c,i)=>[c,i+1]));
 function near(c){if(c===null)return 0;if(lut.has(c))return lut.get(c);const n=parseInt(c.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;let best=1,dist=Infinity;
 for(let i=1;i<=Math.min(keys.length,255);i++){const m=parseInt(palette[i].slice(1),16),d=(r-(m>>16))**2+(g-(m>>8&255))**2+(b-(m&255))**2;if(d<dist){best=i;dist=d;}}lut.set(c,best);return best;}
 return {palette,frames:frames.map(f=>({...f,p:f.colors.map(near)})),reduced:keys.length>255};
}
// Convert live Paint output, not raw source PNGs. Stable keys map tile references.
function fromPaint(data){
 const notes=[],p=nativeProject(data.name),mask=data.mask??-1,fmt=data.format;
 check([332,565,256].includes(fmt),'Неизвестный формат Paint.');
 let frames=data.frames.filter(f=>int(f.w,1,64)&&int(f.h,1,64));
 if(frames.length!==data.frames.length)notes.push('Кадры крупнее 64×64 не импортируются в Game/NES; исходная графика сохранена.');
 if(!frames.length){notes.push('Нет совместимых кадров; оригинал доступен в Paint.');return {native:null,notes};}
 let pal,converted;
 if(fmt===256&&mask>=0){check(data.palette?.length===256,'Нет индексной палитры');pal=Array.from(data.palette,from565);[pal[0],pal[mask]]=[pal[mask],pal[0]];converted=frames.map(f=>({...f,p:Array.from(f.raw,x=>x===mask?0:x===0?mask:x)}));}
 else{
  const c=frames.map(f=>{let colors=[];for(let i=0;i<f.w*f.h;i++){const x=fmt===565?f.raw[2*i]|f.raw[2*i+1]<<8:f.raw[i];colors.push(x===mask?null:fmt===565?from565(x):fmt===332?from332(x):from565(data.palette[x]));}return {...f,colors};});
  const q=quantize(c,mask<0?'#000000':fmt===565?from565(mask):fmt===332?from332(mask):from565(data.palette[mask]));pal=q.palette;converted=q.frames;if(q.reduced)notes.push('Цвета сокращены до 255 видимых + прозрачный индекс 0; RGB-оригинал сохранён.');
 }
 p.palette=pal;
 const ids=new Map(),plain=f=>({w:f.w,h:f.h,p:f.p});
 const typed=['sprite','tile'].map(role=>converted.filter(f=>f.role===role).sort((a,b)=>a.nativeIndex-b.nativeIndex));
 const exactRoles=typed.every((fs,i)=>fs.length>0&&fs.every((f,j)=>f.nativeIndex===j&&(!i||f.w===16&&f.h===16)))&&typed[0].length+typed[1].length===converted.length;
 if(exactRoles){p.sprites=typed[0].map(plain);p.tiles=typed[1].map(plain);typed[1].forEach((f,i)=>ids.set(f.refKey,i));}
 else{
  p.sprites=converted.map(plain);p.tiles=[blank(16,16)];
  for(const f of converted)if(f.w===16&&f.h===16){if(p.tiles.length===256){notes.push('Лимит тайлов 256: часть тайлов осталась только в оригинале.');break;}ids.set(f.refKey,p.tiles.length);p.tiles.push(plain(f));}
 }
 const spriteIds=new Map((exactRoles?typed[0]:converted).map((f,i)=>[f.refKey,i]));
 if(data.animations?.length)p.spriteClips=paintClips(data.animations,spriteIds,notes);
 const levels=[];for(const m of data.maps||[]){
  if(m.tw!==16||m.th!==16||!int(m.w,1,128)||!int(m.h,1,128)||levels.length===64){notes.push('Карта '+m.name+' осталась в оригинале: Game/NES требуются тайлы 16×16, карта ≤128×128, до 64 карт.');continue;}
  let missing=0;const map=Array(m.w*m.h).fill(0);
  for(const l of m.layers)if(l.visible&&l.opacity>0)for(let i=0;i<map.length;i++)if(l.cells[i]){const k=m.refs[l.cells[i]-1],id=ids.get(k);if(id!==undefined)map[i]=id;else missing++;}
  if(m.layers.length>1||m.layers.some(l=>l.opacity!==100))notes.push('Карта '+m.name+': видимые слои сведены по верхнему тайлу; смешивание/параллакс остаются в Paint.');
  if(missing)notes.push('Карта '+m.name+': '+missing+' ссылок не вошло в проекцию.');
  if(m.collision.some(x=>x>1))notes.push('Карта '+m.name+': сложные коллизии сведены к solid.');
  if(m.objects?.length||m.decor?.length||m.animated?.length)notes.push('Карта '+m.name+': декор, объекты и привязки анимации оставлены в исходнике.');
  levels.push({name:String(m.name).slice(0,80),w:m.w,h:m.h,map,col:Array.from(m.collision,x=>x?1:0)});
 }
 if(levels.length)p.levels=levels;
 if(data.advanced)notes.push('Слои, Rig/IK, FX, pivot, hitbox и несовместимые клипы сохраняются в .vgaproject; совместимые анимации и пиксельные кадры передаются в Game/NES.');
 return {native:validateNative(p),notes};
}
// Recognize only data declarations, never run C/C++ source.
function parseHeader(text,mode='auto',paletteText=''){
 check(typeof text==='string'&&text.length<16*1024*1024,'Слишком большой .h');
 const clean=t=>t.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,'');
 const arrays=(t,type)=>Array.from(clean(t).matchAll(new RegExp('\\b'+type+'\\s+([A-Za-z_]\\w*)\\s*\\[[^\\]]*\\]\\s*(?:PROGMEM\\s*)?=\\s*\\{([^}]*)\\}','g')),m=>{
   const body=m[2].trim();check(/^(?:\s*(?:0[xX][\da-fA-F]+|\d+)\s*,)*\s*(?:0[xX][\da-fA-F]+|\d+)?\s*$/.test(body),'В .h допускаются только обычные числовые массивы.');return {name:m[1],values:body.split(',').filter(x=>x.trim()).map(x=>Number(x.trim()))};});
 const palettes=arrays(text+'\n'+paletteText,'uint16_t').filter(a=>a.values.length===256&&a.values.every(i=>int(i,0,65535)));
 const word=palettes[0]?.values;const p=nativeProject('Импорт .h');let containers=[],notes=[];
 for(const a of arrays(text,'uint8_t')){
  const b=a.values;if(b.length<10||!b.every(x=>int(x,0,255))||![8,16,0x81].includes(b[0]))continue;
  const n=b[1]+1,base=2+n*4;if(base>b.length)continue;
  const d=new DataView(Uint8Array.from(b).buffer),frames=[];let end=base;
  for(let i=0;i<n;i++){const at=base+d.getUint32(2+i*4,true);if(at!==end||at+4>b.length){frames.length=0;break;}const w=d.getUint16(at,true),h=d.getUint16(at+2,true),size=w*h*(b[0]===16?2:1);end=at+4+size;if(!int(w,1,64)||!int(h,1,64)||end>b.length){frames.length=0;break;}frames.push({w,h,raw:b.slice(at+4,end),refKey:a.name+'/'+i});}
  if(frames.length!==n||end!==b.length)continue;
  const fmt=b[0]===16?565:b[0]===0x81?256:mode==='RGB332'?332:word?256:mode==='Indexed8'?256:0;
  check(fmt,'8-bit .h неоднозначен: добавьте palette.h или явно выберите RGB332.');
  check(fmt!==256||word,'Для Indexed8 нужен 256-элементный RGB565 массив палитры.');
  const maskMatch=clean(text).match(/\b[A-Za-z_]\w*TransparentIndex\s*=\s*(-?\d+)\s*;/);
  const mask=fmt===256?(maskMatch?Number(maskMatch[1]):0):-1;
  check(fmt!==256||int(mask,-1,255),'Некорректный прозрачный индекс.');
  const role=/tile/i.test(a.name)&&frames.every(f=>f.w===16&&f.h===16)?'tile':'sprite';
  containers.push({fmt,mask,role,frames});
 }
 check(containers.length,'Не найден поддерживаемый VGA sprite container в .h.');
 const all=containers.flatMap(c=>c.frames.map(f=>({...f,fmt:c.fmt,mask:c.mask,role:c.role})));
 const count=role=>all.filter(f=>f.role===role).length;
 check(count('sprite')<=256&&count('tile')<=256,'Лимит 256 кадров в коллекции.');
 // A header may contain separate RGB332/RGB565 sprite and tile arrays. Build one
 // common palette across every container, instead of quantizing each separately.
 let converted;
 if(all.every(f=>f.fmt===256&&f.mask===all[0].mask)&&all[0].mask>=0){
  const mask=all[0].mask;p.palette=word.map(from565);[p.palette[0],p.palette[mask]]=[p.palette[mask],p.palette[0]];
  converted=all.map(f=>({...f,p:f.raw.map(x=>x===mask?0:x===0?mask:x)}));
 }else{
  const colors=all.map(f=>({...f,colors:Array.from({length:f.w*f.h},(_,i)=>{const x=f.fmt===565?f.raw[2*i]|f.raw[2*i+1]<<8:f.raw[i];return x===f.mask?null:f.fmt===565?from565(x):f.fmt===332?from332(x):from565(word[x]);})}));
  const q=quantize(colors);p.palette=q.palette;converted=q.frames;
  if(q.reduced)notes.push('Цвета сокращены до 255 видимых + прозрачный индекс 0.');
 }
 for(const [role,key] of [['sprite','sprites'],['tile','tiles']]){const fs=converted.filter(f=>f.role===role);if(fs.length)p[key]=fs.map(f=>({w:f.w,h:f.h,p:f.p}));}
 notes.push('Из .h импортированы только пиксельные контейнеры и палитра. Карты, звук, скелет и логика требуют исходного проекта или VGA Link.');
 return bundle('game',validateNative(p),{},notes);
}
function stringify(b){const s=JSON.stringify(read(b));check(s.length<=LIMIT,'Пакет превышает 256 МиБ.');return s;}
function db(){return new Promise((ok,no)=>{const r=indexedDB.open('VGA-Link-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('inbox');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});}
async function mailbox(target,value){check(Object.hasOwn(apps,target),'Неизвестный адресат.');const d=await db();try{return await new Promise((ok,no)=>{const tx=d.transaction('inbox',value===undefined?'readonly':'readwrite'),os=tx.objectStore('inbox'),rq=value===undefined?os.get(target):value===null?os.delete(target):os.put(value,target);tx.oncomplete=()=>ok(rq.result);tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error);});}finally{d.close();}}
return {SCHEMA,VERSION,LIMIT,apps,nativeProject,validateNative,validateSpriteClips,clipFrameAt,clipHeader,toPaintGroups,paintDoc,nativeDoc,bundle,read,sanitizeNative,mergeGraphics,fromPaint,parseHeader,stringify,mailbox,rgb565,from565,from332};
});
