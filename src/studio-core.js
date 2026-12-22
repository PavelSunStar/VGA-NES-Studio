/* NES VGA Studio v0.3 — editable authorized ROM projects and Indexed8 assets. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./rom-analyzer.js'):root.NESAnalyzer,typeof module==='object'&&module.exports?require('./visual-rules.js'):root.NESVisualRules,typeof module==='object'&&module.exports?require('./porting-schema.js'):root.NESPortSchema,typeof module==='object'&&module.exports?require('./native-kernels.js'):root.NESNativeKernels,typeof module==='object'&&module.exports?require('./runtime-loader.js'):root.NESRuntimeLoader,typeof module==='object'&&module.exports?require('./object-engine.js'):root.NESObjectEngine,typeof module==='object'&&module.exports?require('./behavior-schema.js'):root.NESBehaviorSchema,typeof module==='object'&&module.exports?require('./fsm-schema.js'):root.NESFSM,typeof module==='object'&&module.exports?require('./action-engine.js'):root.NESActionEngine,typeof module==='object'&&module.exports?require('./entity-system.js'):root.NESEntities,typeof module==='object'&&module.exports?require('./game-events.js'):root.NESGameEvents,typeof module==='object'&&module.exports?require('./inventory.js'):root.NESInventory,typeof module==='object'&&module.exports?require('./world-graph.js'):root.NESWorldGraph,typeof module==='object'&&module.exports?require('./npc-quests.js'):root.NESNPC,typeof module==='object'&&module.exports?require('./cutscenes.js'):root.NESCutscenes,typeof module==='object'&&module.exports?require('./gui-system.js'):root.NESGUI);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.NESStudio=api;
})(typeof globalThis==='object'?globalThis:this,function(A,V,P,K,R,O,Q,F,J,G,U,I,W,N,Cut,Gui){
'use strict';
const MAX_ROM=64*1024*1024, MAX_PROJECT=96*1024*1024;
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const hex=(n,w=4)=>A.hex(n,w), C=(n,w=4)=>'0x'+hex(n,w);
const array=(v,min,max)=>Array.isArray(v)&&int(v.length,min,max);
const validName=v=>typeof v==='string'&&v.length<=80;
const validPixels=(a,n,max)=>Array.isArray(a)&&a.length===n&&a.every(x=>int(x,0,max));
function palette(){const p=Array.from({length:256},(_,i)=>'#'+[Math.round(((i>>5)&7)*255/7),Math.round(((i>>2)&7)*255/7),Math.round((i&3)*255/3)].map(x=>hex(x,2)).join(''));p.splice(0,4,'#101923','#68d9b6','#ffca74','#e7ecff');return p;}
function blank(w,h){check(int(w,1,64)&&int(h,1,64),'Invalid image dimensions');return {w,h,p:Array(w*h).fill(0)};}
function level(name,w,h){check(validName(name)&&int(w,1,128)&&int(h,1,128),'Invalid level');return {name,w,h,map:Array(w*h).fill(0),col:Array(w*h).fill(0)};}
function project(){return {schema:'NES-VGA-Studio',version:3,name:'Новый проект',palette:palette(),chrPalette:[0,1,2,3],tiles:[blank(16,16)],sprites:[blank(8,8)],levels:[level('Level 1',16,12)],tracks:[{name:'Sound 1',notes:[{hz:660,ms:90},{hz:880,ms:120}]}],entries:[],labels:{},romName:'',romBase64:null};}
function validate(p){
  check(p&&p.schema==='NES-VGA-Studio'&&p.version===3&&validName(p.name),'Invalid project version or name');
  check(validPixels(p.chrPalette,4,255)&&array(p.palette,256,256)&&p.palette.every(x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)),'Invalid palette');
  for(const k of ['tiles','sprites']){
    check(array(p[k],1,256),'Invalid '+k+' count');
    for(const im of p[k])check(im&&int(im.w,1,64)&&int(im.h,1,64)&&(k!=='tiles'||im.w===16&&im.h===16)&&validPixels(im.p,im.w*im.h,255),'Invalid '+k+' image');
  }
  if(p.spriteClips!==undefined){
    const link=typeof module==='object'&&module.exports?require('../vga-link.js'):globalThis.VGALink;
    check(link&&typeof link.validateSpriteClips==='function','VGA Link animation contract unavailable');
    link.validateSpriteClips(p);
  }
  check(array(p.levels,1,64),'Invalid levels');
  for(const l of p.levels)check(l&&validName(l.name)&&int(l.w,1,128)&&int(l.h,1,128)&&validPixels(l.map,l.w*l.h,p.tiles.length-1)&&validPixels(l.col,l.w*l.h,1),'Invalid level data');
  check(array(p.tracks,1,64),'Invalid tracks');
  for(const t of p.tracks)check(t&&validName(t.name)&&array(t.notes,0,256)&&t.notes.every(n=>n&&int(n.hz,0,12000)&&int(n.ms,10,5000)),'Invalid note data');
  check(array(p.entries,0,256)&&p.entries.every(x=>int(x,0x8000,0xffff)),'Invalid entries');
  check(p.labels&&typeof p.labels==='object'&&!Array.isArray(p.labels)&&Object.keys(p.labels).length<=1024&&Object.entries(p.labels).every(([k,v])=>/^[0-9A-F]{4}$/.test(k)&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(v)),'Invalid labels');
  check(typeof p.romName==='string'&&p.romName.length<=255&&(p.romBase64===null||typeof p.romBase64==='string'&&p.romBase64.length<=Math.ceil(MAX_ROM/3)*4),'Invalid ROM metadata');
  if(p.analysis!==undefined){
    const a=p.analysis;
    check(a&&int(a.mapper,0,4095)&&a.active&&typeof a.active==='object'&&a.contexts&&typeof a.contexts==='object'&&!Array.isArray(a.contexts)&&Object.keys(a.contexts).length<=64,'Invalid mapper contexts');
    const cfg=c=>c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length<=3&&Object.entries(c).every(([k,v])=>['mode','bank','r6','r7'].includes(k)&&int(v,0,255));
    check(cfg(a.active),'Invalid snapshot config');
    for(const [k,c] of Object.entries(a.contexts)){let parsed;try{parsed=JSON.parse(k);}catch(e){throw Error("Invalid snapshot key");}check(cfg(parsed)&&c&&array(c.entries,0,256)&&c.entries.every(x=>int(x,0x8000,0xffff))&&c.labels&&typeof c.labels==='object'&&!Array.isArray(c.labels)&&Object.keys(c.labels).length<=1024&&Object.entries(c.labels).every(([k,v])=>/^[0-9A-F]{4}$/.test(k)&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(v)),'Invalid stored snapshot');}
  }

  if(p.platformer!==undefined){
    const c=p.platformer,track=v=>int(v,-1,p.tracks.length-1),frames=(v,n)=>int(v,0,p.sprites.length-1)&&int(n,1,8)&&v+n<=p.sprites.length;
    check(c&&c.version===1&&frames(c.sprite,c.frames)&&int(c.animTicks,1,60)&&int(c.speed,1,6)&&int(c.jump,4,16)&&int(c.gravity,1,3)&&int(c.maxFall,3,16)&&int(c.lives,1,9)&&['jumpSound','hurtSound','goalSound'].every(k=>track(c[k]))&&typeof c.code==='string'&&c.code.length<=65536&&c.levels&&typeof c.levels==='object'&&!Array.isArray(c.levels)&&Object.keys(c.levels).length<=64,'Invalid platformer config');
    for(const [k,q] of Object.entries(c.levels)){
      check(/^(0|[1-9][0-9]?)$/.test(k)&&int(Number(k),0,p.levels.length-1)&&q&&['sx','sy','gx','gy'].every(v=>int(q[v],0,127))&&array(q.objects,0,64),'Invalid platformer level');
      for(const o of q.objects){check(o&&['coin','enemy','hazard','trigger'].includes(o.type)&&int(o.x,0,127)&&int(o.y,0,127)&&frames(o.sprite,o.frames)&&typeof o.required==='boolean'&&int(o.range,0,8)&&int(o.speed,1,3)&&track(o.sound),'Invalid platformer object');if(o.behavior!==undefined)O.validate(o.behavior,o,p);}
    }
  }
  if(p.platformer?.rules!==undefined)V.validate(p);
  if(p.porting!==undefined)P.validate(p.porting);
  if(p.behaviorCompare!==undefined)Q.validate(p.behaviorCompare);
  if(p.stateMachine!==undefined)F.validate(p.stateMachine);
  if(p.entitySystem!==undefined)G.validate(p,p.entitySystem);
  if(p.actionEngine!==undefined||p.entitySystem!==undefined)J.validate(p,p.actionEngine);
  if(p.eventSystem!==undefined)U.validate(p);
  if(p.inventory!==undefined)I.validate(p);
  if(p.worldGraph!==undefined)W.validate(p);
  if(p.npcSystem!==undefined)N.validate(p);
  if(p.cutscenes!==undefined)Cut.validate(p);
  if(p.gui!==undefined&&Gui)Gui.validate(p);
  if(p.nativeKernels!==undefined)K.validateLibrary(p.nativeKernels);
  if(p.runtimeLoader!==undefined)R.validateSettings(p.runtimeLoader,p.levels.length);
  if(p.native!==undefined){
    const n=p.native;
    check(n&&n.version===1&&int(n.sprite,0,p.sprites.length-1)&&int(n.sound,-1,p.tracks.length-1)&&typeof n.code==='string'&&n.code.length<=65536&&n.points&&typeof n.points==='object'&&!Array.isArray(n.points)&&Object.keys(n.points).length<=64,'Invalid native game configuration');
    for(const [k,q] of Object.entries(n.points))check(/^(0|[1-9][0-9]?)$/.test(k)&&int(Number(k),0,p.levels.length-1)&&q&&['sx','sy','gx','gy'].every(key=>int(q[key],0,127)),'Invalid native level points');
  }
  if(p.logic!==undefined){
    const l=p.logic;
    check(l&&typeof l==='object'&&!Array.isArray(l)&&Object.keys(l).length<=8,'Invalid logic contexts');
    const symbols=(m,pattern,max,limit)=>m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).length<=limit&&Object.entries(m).every(([k,v])=>pattern.test(k)&&parseInt(k,16)<=max&&typeof v==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(v));
    for(const [hash,c] of Object.entries(l))check(/^[a-f0-9]{64}$/.test(hash)&&c&&symbols(c.ram,/^[0-9A-F]{4}$/,2047,2048)&&symbols(c.functions,/^[0-9A-F]{8}$/,MAX_ROM-1,1024),'Invalid logic symbols');
  }
  return p;
}
function migrate(p){
  if(p?.schema==='NES-VGA-Lab'&&p.version===1){const q=project();for(const k of ['palette','tiles','sprites','levels'])q[k]=p[k];q.name='Импорт VGA Lab';return validate(q);}
  return validate(p);
}
function b64encode(bytes){if(typeof Buffer!=='undefined')return Buffer.from(bytes).toString('base64');let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s);}
function b64decode(s){check(typeof s==='string'&&s.length<=Math.ceil(MAX_ROM/3)*4&&s.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(s),'Invalid embedded ROM');const b=typeof Buffer!=='undefined'?new Uint8Array(Buffer.from(s,'base64')):Uint8Array.from(atob(s),c=>c.charCodeAt(0));check(b.length<=MAX_ROM,'ROM too large');return b;}
function readRom(bytes){check(bytes instanceof Uint8Array&&bytes.length<=MAX_ROM,'Invalid ROM size');return A.parseRom(bytes);}
function serialize(p,bytes=null){const q={...p,romBase64:bytes?b64encode(bytes):null};return JSON.stringify(validate(q));}
function load(text){check(typeof text==='string'&&text.length<=MAX_PROJECT,'Project too large');const p=migrate(JSON.parse(text)),bytes=p.romBase64?b64decode(p.romBase64):null;if(bytes)readRom(bytes);p.romBase64=null;return {p,bytes};}
// Preserve the entire file, not just the mapped PRG/CHR ranges.
const CPP_RESERVED = new Set(('alignas alignof and and_eq asm auto bitand bitor bool break case catch char char8_t char16_t char32_t class compl concept const consteval constexpr constinit const_cast continue co_await co_return co_yield decltype default delete do double dynamic_cast else enum explicit export extern false float for friend goto if inline int long mutable namespace new noexcept not not_eq nullptr operator or or_eq private protected public register reinterpret_cast requires return short signed sizeof static static_assert static_cast struct switch template this thread_local throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t while xor xor_eq uint8_t int8_t uint16_t uint32_t size_t PROGMEM Arduino HIGH LOW NULL').split(' '));
function romHeaderName(filename){
  let stem=String(filename||'').replace(/\.nes$/i,'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,54).replace(/_+$/,'');
  if(!stem)return 'game_rom';
  if(!/^[a-z]/.test(stem))stem='rom_'+stem;
  return stem.endsWith('_rom')?stem:stem+'_rom';
}
function romHeaderIdentifier(name){
  check(typeof name==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name)&&!name.includes('__')&&!CPP_RESERVED.has(name),'Используйте допустимое имя массива C++ (например game_rom)');
  return name;
}
function romHeaderInfo(bytes,name,format='arduino'){
  check(bytes instanceof Uint8Array&&bytes.length<=MAX_ROM,'Нет ROM или файл > 64 МиБ');
  const r=readRom(bytes);
  name=romHeaderIdentifier(name);
  check(format==='arduino'||format==='portable','Неизвестный формат заголовка');
  const begin='#pragma once\n#include '+(format==='arduino'?'<Arduino.h>':'<stdint.h>')+'\n\n// Full '+r.format+' image; byte-for-byte preserved.\n// Mapper '+r.mapper+' / '+r.submapper+'; PRG '+r.prgBytes+' B; CHR '+r.chrBytes+' B; trainer '+r.trainer+' B; trailing '+r.extraBytes+' B.\nconst uint8_t '+name+'[]'+(format==='arduino'?' PROGMEM':'')+' = {\n';
  const end='};\n\nstatic_assert(sizeof('+name+') == '+bytes.length+', "Unexpected ROM size");\n';
  return {begin,end,name,filename:name+'.h',size:bytes.length,rom:r};
}
const HEX_BYTES=Array.from({length:256},(_,n)=>'0x'+n.toString(16).toUpperCase().padStart(2,'0'));
function romHeaderLine(bytes,i){
  const values=[];
  for(let j=i;j<Math.min(i+16,bytes.length);j++)values.push(HEX_BYTES[bytes[j]]);
  return '    '+values.join(', ')+',\n';
}
function romHeaderParts(bytes,name,format='arduino'){
  const info=romHeaderInfo(bytes,name,format),parts=[info.begin];
  // Chunk output to avoid constructing a single huge string or one string per byte.
  for(let i=0;i<bytes.length;){
    const lines=[],end=Math.min(i+16384,bytes.length);
    while(i<end){lines.push(romHeaderLine(bytes,i));i+=16;}
    parts.push(lines.join(''));
  }
  parts.push(info.end);
  return parts;
}
function region(rom,k){check(rom&&(k==='PRG'||k==='CHR'),'No ROM region');return k==='PRG'?{start:rom.prgOffset,size:rom.prgBytes}:{start:rom.chrOffset,size:rom.chrBytes};}
function patch(bytes,rom,k,at,value){const r=region(rom,k);check(int(at,0,r.size-1)&&int(value,0,255)&&r.start+r.size<=bytes.length,'Invalid byte address/value');const prev=bytes[r.start+at];bytes[r.start+at]=value;return prev;}
function chrOffset(rom,i){check(int(i,0,Math.floor(rom.chrBytes/16)-1),'Invalid CHR tile');return rom.chrOffset+i*16;}
function decodeCHR(bytes,rom,i){
  const o=chrOffset(rom,i);check(o+16<=bytes.length,'Truncated CHR');
  const p=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++){const shift=7-x;p.push(((bytes[o+y]>>shift)&1)|(((bytes[o+y+8]>>shift)&1)<<1));}
  return {w:8,h:8,p};
}
function encodeCHR(bytes,rom,i,p){
  check(validPixels(p,64,3),'Invalid CHR pixels');const o=chrOffset(rom,i);check(o+16<=bytes.length,'Truncated CHR');
  for(let y=0;y<8;y++){let l=0,h=0;for(let x=0;x<8;x++){const c=p[y*8+x];l|=(c&1)<<(7-x);h|=((c>>1)&1)<<(7-x);}bytes[o+y]=l;bytes[o+y+8]=h;}
}
function composeCHR(bytes,rom,ids,map,kind){
  check(validPixels(map,4,255)&&array(ids,1,4)&&(ids.length===1||ids.length===4),'Select 1 or 4 tiles');
  check(kind==='sprites'||kind==='tiles','Invalid target');check(kind!=='tiles'||ids.length===4,'VGA TileMap requires 16×16');
  const w=ids.length===1?8:16,out=blank(w,w);
  ids.forEach((id,n)=>{const im=decodeCHR(bytes,rom,id),ox=n%2*8,oy=Math.floor(n/2)*8;for(let y=0;y<8;y++)for(let x=0;x<8;x++)out.p[(oy+y)*w+ox+x]=map[im.p[y*8+x]];});
  return out;
}
function addImage(p,kind,img){check(['sprites','tiles'].includes(kind)&&p[kind].length<256&&int(img.w,1,64)&&int(img.h,1,64)&&(kind!=='tiles'||img.w===16&&img.h===16)&&validPixels(img.p,img.w*img.h,255),'Invalid image or 256-image limit');p[kind].push(img);return p[kind].length-1;}
function pack(images){
  check(array(images,1,256)&&images.every(i=>i&&int(i.w,1,64)&&int(i.h,1,64)&&validPixels(i.p,i.w*i.h,255)),'Invalid image collection');
  let base=2+images.length*4,offset=0,b=new Uint8Array(base+images.reduce((n,i)=>n+4+i.p.length,0)),d=new DataView(b.buffer);
  b[0]=8;b[1]=images.length-1;images.forEach((i,n)=>{d.setUint32(2+n*4,offset,true);d.setUint16(base+offset,i.w,true);d.setUint16(base+offset+2,i.h,true);b.set(i.p,base+offset+4);offset+=i.p.length+4;});return b;
}
function rgb565(s){const n=parseInt(s.slice(1),16);return ((n>>19)&31)<<11|((n>>10)&63)<<5|((n>>3)&31);}
function rows(values,w=2){return Array.from({length:Math.ceil(values.length/16)},(_,i)=>'    '+Array.from(values.slice(i*16,i*16+16),v=>C(v,w)).join(', ')+',').join('\n');}
function decl(name,values,word=false){return 'static const '+(word?'uint16_t':'uint8_t')+' '+name+'[] PROGMEM = {\n'+rows(values,word?4:2)+'\n};\n';}
function header(p,which){
  validate(p);const start='#pragma once\n#include <Arduino.h>\n// Indexed8 / VGA_esp32s3 — original or authorized project data.\n';
  const assets={tiles:()=>decl('game_tiles',pack(p.tiles)),sprites:()=>decl('game_sprites',pack(p.sprites)),palette:()=>decl('game_palette',p.palette.map(rgb565),true),
    levels:()=> 'struct LevelData { const uint8_t* map; const uint8_t* collision; uint16_t w, h; };\n'+p.levels.map((l,i)=>decl('level_'+i+'_map',l.map)+decl('level_'+i+'_collision',l.col)).join('\n')+'static const LevelData levels[] = {\n'+p.levels.map((l,i)=>'    {level_'+i+'_map, level_'+i+'_collision, '+l.w+', '+l.h+'},').join('\n')+'\n};\nstatic constexpr unsigned LEVEL_COUNT = '+p.levels.length+';\n',
    audio:()=> 'struct VGASoundNote { uint16_t hz, ms; };\nstruct VGASoundTrack { const VGASoundNote* notes; uint16_t count; };\n'+p.tracks.map((t,i)=>'static const VGASoundNote sound_'+i+'[] PROGMEM = {\n'+(t.notes.length?t.notes.map(n=>'    {'+n.hz+', '+n.ms+'},').join('\n'):'    {0, 0},')+'\n};\n').join('')+'static const VGASoundTrack game_sounds[] = {\n'+p.tracks.map((t,i)=>'    {sound_'+i+', '+t.notes.length+'},').join('\n')+'\n};\nstatic constexpr unsigned SOUND_COUNT = '+p.tracks.length+';\n'};
  check(which==='all'||Object.hasOwn(assets,which),'Unknown header');return start+(which==='all'?Object.values(assets).map(f=>f()).join('\n'):assets[which]());
}
const REGIONS=[
 ['Zero page','$0000–$00FF',0,0xff],['Stack RAM','$0100–$01FF',0x100,0x1ff],['RAM + mirrors','$0200–$1FFF',0x200,0x1fff],['PPU registers','$2000–$3FFF',0x2000,0x3fff],['APU / controllers / DMA','$4000–$4017',0x4000,0x4017],['Test I/O','$4018–$401F',0x4018,0x401f],['Expansion / open bus','$4020–$5FFF',0x4020,0x5fff],['Cartridge RAM (optional)','$6000–$7FFF',0x6000,0x7fff],['PRG window','$8000–$FFFF',0x8000,0xffff]
];
function memoryMap(result){return REGIONS.map(([name,range,start,end])=>{const refs=(result?.memory||[]).filter(r=>r.address>=start&&r.address<=end);return {name,range,start,end,reads:refs.filter(r=>r.kind!=='write').length,writes:refs.filter(r=>r.kind!=='read').length,dynamic:refs.filter(r=>r.dynamic).length,refs};});}
function decompile(result,entry,labels={}){
  check(result&&result.instructions.length,'No analyzed instructions');
  const ins=new Map(result.instructions.map(i=>[i.addr,i])), edges=new Map();
  for(const e of result.edges){if(!edges.has(e.from))edges.set(e.from,[]);edges.get(e.from).push(e);}
  const name=a=>labels[hex(a)]||'sub_'+hex(a), lab=a=>'L_'+hex(a);
  const seen=new Set(),q=[entry];for(let n=0;n<q.length;n++){let a=q[n];if(seen.has(a)||!ins.has(a))continue;seen.add(a);for(const e of edges.get(a)||[])if(e.type!=='call'&&e.type!=='brk'&&!seen.has(e.to))q.push(e.to);}
  const addr=i=>{const n=C(i.operand,i.mode==='zp'||i.mode==='zpx'||i.mode==='zpy'||i.mode==='izx'||i.mode==='izy'?2:4);return ({zp:n,abs:n,zpx:'u8('+n+' + X)',zpy:'u8('+n+' + Y)',abx:'u16('+n+' + X)',aby:'u16('+n+' + Y)',izx:'zp16(u8('+n+' + X))',izy:'u16(zp16('+n+') + Y)'})[i.mode]||n;};
  const cond={BCC:'!C',BCS:'C',BEQ:'Z',BNE:'!Z',BMI:'N',BPL:'!N',BVC:'!V',BVS:'V'};
  function statement(i){
    if(i.error||i.category==='unstable')return 'stop_untranslated();';
    if(i.category==='jam')return 'halt_cpu();';
    const m=i.mnemonic,a=addr(i),v=i.mode==='imm'?C(i.operand,2):i.mode==='acc'?'A':'read('+a+')';
    if(cond[m])return 'if ('+cond[m]+') goto '+lab(i.target)+'; else goto '+lab(i.next)+';';
    if(m==='JSR')return name(i.target)+'(); goto '+lab(i.next)+';';
    if(m==='JMP')return i.target!==null?'goto '+lab(i.target)+';':i.resolvedIndirect!==null?'goto '+lab(i.resolvedIndirect)+';':'jump_indirect_6502('+a+');';
    if(m==='RTS'||m==='RTI')return m==='RTS'?'return;':'return_from_interrupt();';
    if(m==='BRK')return 'software_interrupt();';
    if(m==='LAX')return 'A = X = '+v+'; set_NZ(A);';
    if(m==='SAX')return 'write('+a+', A & X);';
    if(['SLO','RLA','SRE','RRA','DCP','ISC'].includes(m))return m.toLowerCase()+'_rmw('+a+');';
    if(['ANC','ALR','ARR','AXS'].includes(m))return m.toLowerCase()+'('+v+');';
    if(m==='NOP'&&i.mode!=='imp'&&i.mode!=='imm')return '(void)read('+a+');';
    if(/^LD[AXY]$/.test(m))return m[2]+' = '+v+'; set_NZ('+m[2]+');';
    if(/^ST[AXY]$/.test(m))return 'write('+a+', '+m[2]+');';
    if(['ADC','SBC','CMP','CPX','CPY','BIT'].includes(m))return m.toLowerCase()+'('+v+');';
    if(['AND','ORA','EOR'].includes(m))return 'A '+({AND:'&=',ORA:'|=',EOR:'^='})[m]+' '+v+'; set_NZ(A);';
    if(['ASL','LSR','ROL','ROR','INC','DEC'].includes(m)){const f=m.toLowerCase();return i.mode==='acc'?'A = '+f+'(A);':'write('+a+', '+f+'('+v+'));';}
    if(/^T[AXYS][AXYS]$/.test(m))return m[2]+' = '+m[1]+';'+(m==='TXS'?'':' set_NZ('+m[2]+');');
    if(['INX','INY','DEX','DEY'].includes(m))return (m[0]==='I'?'++':'--')+m[2]+'; set_NZ('+m[2]+');';
    if(['CLC','CLD','CLI','CLV','SEC','SED','SEI'].includes(m))return m[2]+' = '+(m[0]==='S'?'true':'false')+';';
    if(m==='PHA'||m==='PHP')return 'push('+(m==='PHA'?'A':'status_for_push()')+');';
    if(m==='PLA')return 'A = pop(); set_NZ(A);';
    if(m==='PLP')return 'restore_status(pop());';
    return '// '+m;
  }
  const blocks=new Set([entry,...result.blocks.map(b=>b.start)]);
  const code=[...seen].sort((a,b)=>a-b).map(a=>{const i=ins.get(a),lines=(blocks.has(a)?lab(a)+':\n':'')+'    '+statement(i)+'  // $'+hex(a)+' '+(i.asm||i.error)+(i.barrier?' · '+i.barrier:'');const flow=(edges.get(a)||[]).filter(e=>e.type==='fallthrough');return lines+(flow.length===1&&!cond[i.mnemonic]&&(!seen.has(i.next)||blocks.has(i.next))?'\n    goto '+lab(i.next)+';':'');});
  return '// C++-like pseudocode · not compilable; register and flag helpers are abstract.\n// Function boundaries are approximate; shared blocks may appear multiple times.\nvoid '+name(entry)+'() {\n'+code.join('\n')+'\n}\n';
}
function demo(){
  const bytes=A.demoRom(),rom=readRom(bytes),p=project();p.name='Original counter & graphics';p.romName='original-demo.nes';
  for(let i=0;i<16;i++){const px=Array.from({length:64},(_,n)=>{const x=n%8,y=n>>3;return i===0?0:((x===0||x===7||y===0||y===7)?1:((x+y+i)%5===0?3:((x^y^i)&1)+1));});encodeCHR(bytes,rom,i,px);}
  p.tiles[0]=composeCHR(bytes,rom,[0,0,0,0],p.chrPalette,'tiles');p.tiles.push(composeCHR(bytes,rom,[1,2,3,4],p.chrPalette,'tiles'));
  p.sprites[0]=composeCHR(bytes,rom,[5],p.chrPalette,'sprites');
  const l=p.levels[0];for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++)if(y===l.h-1||x===0||x===l.w-1){l.map[y*l.w+x]=1;l.col[y*l.w+x]=1;}
  return {p,bytes};
}
return {MAX_ROM,MAX_PROJECT,project,validate,migrate,serialize,load,readRom,romHeaderName,romHeaderInfo,romHeaderParts,romHeaderLine,region,patch,decodeCHR,encodeCHR,composeCHR,addImage,blank,level,pack,rgb565,header,memoryMap,decompile,demo};
});
