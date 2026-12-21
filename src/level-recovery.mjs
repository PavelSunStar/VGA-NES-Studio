/* Original/authorized ROM recovery. Observed pixels and collision hypotheses, not semantic levels. MIT. */
import {createCore,supportedMappers,rgba} from './nes-preview.mjs?v=0.14.0';
import {DebugSession} from './nes-debugger.mjs?v=0.8.0';
import {sha256} from './runtime-analysis.mjs?v=0.8.0';
import {parseScript,formatScript,MAX_FRAMES,MAX_WARMUP} from './recovery-core.mjs?v=0.15.0';
export const DEMO_SCRIPT='210 RIGHT\n16 LEFT';
export const LIMIT=128, MAX_ART=512, MAX_OBJECT_SAMPLES=4096;
const PAD=[6,7,0,1,4,5,3,2],mod=(v,n)=>((v%n)+n)%n;
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const check=(p,m)=>{if(!p)throw Error(m);};
export function scroll(ppu){
 const t=ppu.vramTmpAddress,cy=(t>>5)&31;
 if(cy>=30)return null;
 return {x:((t>>10)&1)*256+(t&31)*8+ppu.fineX,y:((t>>11)&1)*240+cy*8+((t>>12)&7)};
}
export function unwrap(prev,raw,period){return prev+mod(raw-mod(prev,period)+period/2,period)-period/2;}
const key=(x,y)=>x+','+y;
export function makeLevelRecovery({S,G,A,E,Demo}){
 function demo(){const p=S.project();p.name='Original Scroll Lab';p.romName='original-scroll-lab.nes';return {p,bytes:Demo.rom()};}
 function artAt(s,x,y){
  const p=[];
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){
   const xx=mod(x+i,512),yy=mod(y+j,480),page=(xx>=256?1:0)+(yy>=240?2:0);
   const lx=xx%256,ly=yy%240,tx=lx>>3,ty=ly>>3,nt=s.tables[page];
   const pal=(nt[960+(ty>>2)*8+(tx>>2)]>>(((ty&2)<<1)|(tx&2)))&3;
   const n=G.pixel(s,s.bgTable*256+nt[ty*32+tx],lx&7,ly&7);
   p.push(s.colors[n?pal*4+n:0]);
  }
  return p;
 }
 function merger(){
  const cells=new Map(),arts=[],artIndex=new Map(),objects=[],sprites=[],spriteIndex=new Map();
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,overflow=0,artOverflow=0,objectOverflow=0,samples=0,prior=null,held=0,moved=false,stalled=0;
  const cell=(x,y)=>{const k=key(x,y);if(!cells.has(k))cells.set(k,{x,y,variants:[],pass:0,blocked:0,solid:0,selected:null});return cells.get(k);};
  function track(s,w,mask,slot,frame){
   const o=s.spritesEnabled?G.object(s.g,slot):null;
   const player=o&&!o.hidden?{x:w.x+o.x,y:w.y+o.y+1,h:s.g.spriteHeight,frame}:null;
   const d=mask&51,dir=[1,2,16,32].includes(d)?d:0;
   const inBounds=(x,y)=>x>=minX&&x<=maxX&&y>=minY&&y<=maxY;
   if(player){
    const x=Math.floor((player.x+4)/16),y=Math.floor((player.y+player.h/2)/16);
    if(inBounds(x,y))cell(x,y).pass++;
    if(dir!==held||!prior||frame!==prior.frame+1){moved=false;stalled=0;}
    else if(dir){
     const delta=dir===1?prior.x-player.x:dir===2?player.x-prior.x:dir===16?prior.y-player.y:player.y-prior.y;
     if(delta>0){moved=true;stalled=0;}else if(player.x===prior.x&&player.y===prior.y&&moved)stalled++;else stalled=0;
     if(stalled>=3){
      const fx=dir===1?Math.floor((player.x-1)/16):dir===2?Math.floor((player.x+8)/16):x;
      const fy=dir===16?Math.floor((player.y-1)/16):dir===32?Math.floor((player.y+player.h)/16):y;
      if(inBounds(fx,fy))cell(fx,fy).blocked++;
     }
    }
   }else{moved=false;stalled=0;}
   prior=player;held=dir;
  }
  function add(s,w,frame,sample,mask=0,slot=0){
   if(sample){
    const a=Math.ceil(w.x/16),b=Math.ceil(w.y/16),c=Math.floor((w.x+256)/16)-1,d=Math.floor((w.y+240)/16)-1;
    if(Math.max(maxX,c)-Math.min(minX,a)>=LIMIT||Math.max(maxY,d)-Math.min(minY,b)>=LIMIT){overflow++;prior=null;return;}
    minX=Math.min(minX,a);minY=Math.min(minY,b);maxX=Math.max(maxX,c);maxY=Math.max(maxY,d);samples++;
    for(let y=b;y<=d;y++)for(let x=a;x<=c;x++){
     const p=artAt(s.g,s.raw.x+x*16-w.x,s.raw.y+y*16-w.y),k=p.join(',');
     let id=artIndex.get(k);
     if(id===undefined){
      if(arts.length>=MAX_ART){artOverflow++;continue;}
      id=arts.length;arts.push({id,p});artIndex.set(k,id);
     }
     const q=cell(x,y);let v=q.variants.find(v=>v.id===id);
     if(!v){v={id,count:0,last:frame};q.variants.push(v);}
     v.count++;v.last=frame;
     q.variants.sort((a,b)=>b.count-a.count||b.last-a.last||a.id-b.id);q.selected=q.variants[0].id;
    }
    if(s.spritesEnabled)for(let i=0;i<64;i++){
     const o=G.object(s.g,i);if(o.hidden)continue;
     if(objects.length>=MAX_OBJECT_SAMPLES){objectOverflow++;continue;}
     const im=G.sprite(s.g,i),colors=s.g.colors,k=im.w+'x'+im.h+':'+im.p.map(n=>n===32?'T':colors[n]).join(',');
     let art=spriteIndex.get(k);
     if(art===undefined){if(sprites.length>=256){objectOverflow++;continue;}art=sprites.length;sprites.push({id:art,...im,colors:[...colors]});spriteIndex.set(k,art);}
     objects.push({id:objects.length,frame,slot:i,x:w.x+o.x,y:w.y+o.y+1,h:im.h,art});
    }
   }
   track(s,w,mask,slot,frame);
  }
  function finish(){
   if(!samples)return {x:0,y:0,w:0,h:0,cells:[],arts,objects,sprites,placements:[],samples,overflow,artOverflow,objectOverflow};
   const w=maxX-minX+1,h=maxY-minY+1;
   return {x:minX,y:minY,w,h,cells:Array.from({length:w*h},(_,i)=>cell(minX+i%w,minY+Math.floor(i/w))),arts,objects,sprites,placements:[],samples,overflow,artOverflow,objectOverflow};
  }
  return {add,finish};
 }
 async function capture({bytes,romName='',source='original',segments=parseScript(DEMO_SCRIPT),warmup=8,stride=4,playerSlot=0,cameraMode='ppu',ramX=0x22,ramY=null,cancel=()=>false,onProgress=()=>{}}){
  check(int(warmup,0,MAX_WARMUP),'Прогрев 0–300');check(int(stride,1,30),'Шаг съёмки 1–30');check(int(playerSlot,0,63),'Слот игрока 0–63');
  check(cameraMode==='ppu'||cameraMode==='ram','Источник координат камеры');
  if(cameraMode==='ram')check(int(ramX,0,2046)&&(ramY===null||int(ramY,0,2046)),'Камера: 16-bit RAM адреса $0000–$07FE');
  check(Array.isArray(segments)&&segments.every(s=>s&&int(s.mask,0,255)&&int(s.frames,1,MAX_FRAMES)),'Сценарий');segments=parseScript(formatScript(segments));
  const image=bytes?.slice();check(image instanceof Uint8Array,'Откройте ROM');
  const rom=S.readRom(image);check(supportedMappers.includes(rom.mapper)&&(image[7]&3)===0,'Mapper / консоль не поддерживается ядром');
  const romSha256=await sha256(image);let pixels=null;
  const nes=createCore(image,{onFrame:f=>{pixels=Uint32Array.from(f);},onAudioSample:()=>{}}),ppu=nes.ppu,cpu=nes.cpu;
  const debug=new DebugSession(nes,{opcodes:A.OPCODES});debug.setEnabled(true);
  let snap=null,dirty=false,record=false,world=null,ramOffset=null;
  const next=ppu._nextLine;ppu._nextLine=function(){const r=next.call(this);if(record&&this.line===0){
   const raw=scroll(this);dirty=false;
   snap=raw&&this.f_bgVisibility?{raw,g:G.capture(this,{}),spritesEnabled:!!this.f_spVisibility,ram:cameraMode==='ram'?[cpu.mem[ramX]|(cpu.mem[ramX+1]<<8),ramY===null?0:cpu.mem[ramY]|(cpu.mem[ramY+1]<<8)]:null}:null;
  }return r;};
  for(const n of ['scrollWrite','writeVRAMAddress','updateControlReg1','updateControlReg2','vramWrite','vramLoad','sramWrite']){
   const orig=ppu[n];ppu[n]=function(...args){if(record&&this.line<240)dirty=true;return orig.apply(this,args);};
  }
  // Mapper register writes during the visible field can change CHR or mirroring.
  const write=cpu.write;cpu.write=function(a,v){if(record&&ppu.line<240&&(a===0x4014||a>=0x4020))dirty=true;return write.call(this,a,v);};
  const m=merger(),trajectory=[],total=segments.reduce((n,s)=>n+s.frames,0),planned=warmup+total;
  let done=0,frame=0,skipped=0,jumps=0,bankChanges=0,anchor=null,anchorFrame=null;
  const checkCancel=()=>check(!cancel(),'Запись отменена');
  async function step(){
   checkCancel();snap=null;dirty=false;const r=debug.runFrame();check(r.completed,'Лимит инструкций или остановка ядра');done++;
   if(done%6===0){onProgress(done,planned);await new Promise(r=>setTimeout(r,0));checkCancel();}
  }
  for(let i=0;i<warmup;i++)await step();
  record=true;
  for(const seg of segments){
   for(let i=0;i<8;i++)if(seg.mask&(1<<i))nes.buttonDown(1,PAD[i]);else nes.buttonUp(1,PAD[i]);
   for(let i=0;i<seg.frames;i++){
    await step();frame++;
    if(!snap||dirty){skipped++;continue;}
    // Some mapper latch changes do not pass through CPU mapper writes. Compare end-of-frame cached graphics.
    const end=G.capture(ppu,{});
    if(snap.g.patterns.some((v,i)=>v!==end.patterns[i])||snap.g.tables.some((t,j)=>t.some((v,i)=>v!==end.tables[j][i]))||snap.g.colors.some((v,i)=>v!==end.colors[i])){bankChanges++;skipped++;continue;}
    const raw=snap.raw;
    if(cameraMode==='ram'){
     world={x:snap.ram[0],y:ramY===null?raw.y:snap.ram[1]};
     const offset=[mod(world.x-raw.x,512),mod(world.y-raw.y,480)];
     if(ramOffset&&offset.some((v,i)=>v!==ramOffset[i])){skipped++;jumps++;continue;}
     ramOffset=offset;
    }else{
     const candidate=world?{x:unwrap(world.x,raw.x,512),y:unwrap(world.y,raw.y,480)}:{...raw};
     if(world&&Math.max(Math.abs(candidate.x-world.x),Math.abs(candidate.y-world.y))>128){skipped++;jumps++;continue;}
     world=candidate;
    }
    if(anchor===null){
     // The first accepted viewport anchors independent reset runs. No ROM bytes in report.
     const g=snap.g;
     anchor=JSON.stringify({world,raw,patterns:g.patterns,tables:g.tables,colors:g.colors,bgTable:g.bgTable});
     anchorFrame=frame;
    }
    trajectory.push({frame,...world,ppuX:raw.x,ppuY:raw.y});
    m.add(snap,world,frame,trajectory.length===1||(frame-1)%stride===0||frame===total,seg.mask,playerSlot);
   }
  }
  checkCancel();onProgress(done,planned);
  const anchorSha256=anchor===null?null:await sha256(new TextEncoder().encode(anchor));checkCancel();
  const report={schema:'nes-vga-level-recovery-v1',anchorSha256,anchorFrame,romSha256,romName,source,mapper:rom.mapper,warmup,stride,playerSlot,cameraMode,ramX,ramY,segments,trajectory,skipped,jumps,bankChanges,...m.finish(),limitations:['Cached PPU state at start of visible scanline 0; not a full raster replay. Visible register/mapper writes and detectable bank changes are skipped. Internal mapper latch effects may remain.','Scroll unwrapping assumes continuous motion; RAM camera requires a fixed modulo relation. HUDs and repeated rooms may be spliced incorrectly. Only fully visible 16×16 cells are observed.','Blocked movement is a hypothesis, not proof of a collision. OAM slot positions are not semantic objects. Unknown cells import as a transparent blank tile with no collision. All collisions and objects require manual review.']};
  return {report,pixels:pixels?rgba(pixels,new Uint8ClampedArray(256*240*4)):null};
 }
 function place(report,id,type){
  const o=report.objects[id];check(o&&E.TYPES.includes(type),'Выберите наблюдение и роль');check(report.placements.length<64,'Лимит 64 объекта');
  const x=Math.floor((o.x+4)/16)-report.x,y=Math.floor((o.y+o.h/2)/16)-report.y;
  check(int(x,0,report.w-1)&&int(y,0,report.h-1)&&!report.cells[y*report.w+x].solid,'Объект вне карты или внутри стены');
  check(!report.placements.some(p=>p.x===x&&p.y===y),'В этой ячейке уже есть объект');
  report.placements.push({observation:id,type,x,y,art:o.art});
 }
 function importLevel(p,r,name){
  check(r.w&&r.h&&p.levels.length<64&&int(r.w,1,LIMIT)&&int(r.h,1,LIMIT)&&r.cells.length===r.w*r.h,'Нет карты / лимит уровней');
  const temp={...p,palette:p.palette.slice(),tiles:p.tiles.slice(),sprites:p.sprites.slice(),levels:p.levels.slice(),platformer:{...E.config(p),levels:{...E.config(p).levels}}};
  const used=new Set([0,...temp.chrPalette]);for(const group of [temp.tiles,temp.sprites])for(const im of group)for(const v of im.p)used.add(v);
  const color=c=>{check(typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c),'Некорректный цвет');let i=temp.palette.findIndex((v,j)=>j>0&&v.toLowerCase()===c.toLowerCase());if(i<0){i=temp.palette.findIndex((_,j)=>!used.has(j));check(i>0,'Нет свободных цветов VGA');temp.palette[i]=c;}used.add(i);return i;};
  const tiles=new Map(temp.tiles.map((t,i)=>[t.p.join(','),i])),cached=new Map(),level=S.level(name,r.w,r.h),idx=temp.levels.length;
  const addTile=pixels=>{const k=pixels.join(',');if(tiles.has(k))return tiles.get(k);check(temp.tiles.length<256,'Лимит 256 тайлов; импорт отменён');const i=temp.tiles.length;temp.tiles.push({w:16,h:16,p:pixels});tiles.set(k,i);return i;};
  const blank=()=>addTile(Array(256).fill(0));
  for(let i=0;i<r.cells.length;i++){
   const q=r.cells[i],id=q.selected;
   if(id===null)level.map[i]=blank();
   else{check(r.arts[id]&&r.arts[id].p.length===256,'Нет варианта тайла');if(!cached.has(id))cached.set(id,addTile(r.arts[id].p.map(color)));level.map[i]=cached.get(id);}
   check(int(q.solid,0,1),'Коллизия');level.col[i]=q.solid;
  }
  temp.levels.push(level);const config={...E.level(temp,idx),objects:[]},spriteIds=new Map();
  for(const o of r.placements){
   check(E.TYPES.includes(o.type)&&E.freeCell(level,o.x,o.y),'Объект вне карты или внутри стены');const a=r.sprites[o.art];check(a,'Нет графики объекта');
   if(!spriteIds.has(o.art))spriteIds.set(o.art,G.importSprite(temp,{colors:a.colors},a));
   config.objects.push({type:o.type,x:o.x,y:o.y,sprite:spriteIds.get(o.art),frames:1,required:false,range:0,speed:1,sound:-1});
  }
  temp.platformer.levels[idx]=config;S.validate(temp);
  for(const k of ['palette','tiles','sprites','levels','platformer'])p[k]=temp[k];
  return idx;
 }
 return {demo,capture,merger,place,importLevel,artAt};
}
