/* Read-only runtime PPU snapshot and Indexed8 imports. MIT. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESGraphics=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const color=n=>'#'+[n&255,(n>>>8)&255,(n>>>16)&255].map(v=>v.toString(16).padStart(2,'0')).join('');
function capture(p,meta){
 const read=a=>p.vramMem[p.vramMirrorTable[a]]&255;
 return {schema:'nes-vga-ppu-capture-v1',...meta,
 patterns:Array.from(p.vramMem.slice(0,8192)),tables:Array.from({length:4},(_,page)=>Array.from({length:1024},(_,i)=>read(0x2000+page*1024+i))),
 paletteRAM:Array.from({length:32},(_,i)=>read(0x3f00+i)),colors:Array.from(p.pixColors,color),
 oam:Array.from(p.spriteMem.slice(0,256)),bgTable:p.f_bgPatternTable?1:0,spriteTable:(p.f_spPatternTable??p.f_spritePatternTable)?1:0,spriteHeight:p.f_spriteSize?16:8};
}
function pixel(s,t,x,y){const b=t*16+y;return ((s.patterns[b]>>(7-x))&1)|(((s.patterns[b+8]>>(7-x))&1)<<1);}
function tile(s,t,pal){
 check(int(t,0,511)&&int(pal,0,7),'Тайл 0–511, палитра 0–7');
 return {w:8,h:8,p:Array.from({length:64},(_,n)=>{const v=pixel(s,t,n&7,n>>3);return pal>=4&&!v?32:pal*4+v;})};
}
function sheet(s,pal){const out={w:256,h:128,p:new Array(256*128)};for(let t=0;t<512;t++){let im=tile(s,t,pal),x=(t&31)*8,y=(t>>5)*8;for(let j=0;j<8;j++)for(let i=0;i<8;i++)out.p[(y+j)*256+x+i]=im.p[j*8+i];}return out;}
function object(s,i){check(int(i,0,63),'OAM 0–63');const [y,t,attr,x]=s.oam.slice(i*4,i*4+4);return {i,y,x,tile:t,palette:attr&3,flipX:!!(attr&64),flipY:!!(attr&128),behind:!!(attr&32),hidden:y>=239};}
function sprite(s,i){
 const o=object(s,i),h=s.spriteHeight;
 return {w:8,h,p:Array.from({length:8*h},(_,n)=>{
  const x=o.flipX?7-(n&7):n&7,y=o.flipY?h-1-(n>>3):n>>3;
  const t=h===16?(o.tile&1)*256+(o.tile&254)+(y>>3):s.spriteTable*256+o.tile;
  const v=pixel(s,t,x,y&7);return v?16+o.palette*4+v:32;
 })};
}
function table(s,page){
 check(int(page,0,3),'Nametable 0–3');const data=s.tables[page],out={w:256,h:240,p:new Array(256*240)};
 for(let y=0;y<30;y++)for(let x=0;x<32;x++){
  const t=s.bgTable*256+data[y*32+x],attr=data[960+(y>>2)*8+(x>>2)],pal=(attr>>(((y&2)<<1)|(x&2)))&3;
  for(let py=0;py<8;py++)for(let px=0;px<8;px++)out.p[(y*8+py)*256+x*8+px]=pal*4+pixel(s,t,px,py);
 }return out;
}
// Reserve every color currently referenced by existing project data and CHR mapping.
// Preserve existing colors; allocate unused palette entries only. Index zero is transparent.
function remapper(project,s){
 const palette=project.palette.slice(),used=new Set([0,...project.chrPalette]),mapped=new Map();
 for(const group of [project.tiles,project.sprites])for(const im of group)for(const v of im.p)used.add(v);
 const index=n=>{
  if(n===32)return 0;if(mapped.has(n))return mapped.get(n);
  const c=s.colors[n];check(typeof c==='string','Некорректный цвет снимка');
  let i=palette.findIndex((v,j)=>j>0&&v.toLowerCase()===c.toLowerCase());
  if(i<0){i=palette.findIndex((_,j)=>j>0&&!used.has(j));check(i>0,'В палитре VGA нет свободного индекса; импорт отменён');palette[i]=c;}
  used.add(i);mapped.set(n,i);return i;
 };
 return {palette,image:im=>({w:im.w,h:im.h,p:im.p.map(index)})};
}
function importSprite(project,s,im){
 check(project.sprites.length<256,'Лимит 256 спрайтов');const r=remapper(project,s),asset=r.image(im);
 project.palette=r.palette;project.sprites.push(asset);return project.sprites.length-1;
}
function importMap(project,s,page,name){
 check(project.levels.length<64,'Лимит 64 уровня');const r=remapper(project,s),screen=table(s,page),tiles=project.tiles.slice(),map=[];
 const key=im=>im.p.join(','),known=new Map();tiles.forEach((t,i)=>{const k=key(t);if(!known.has(k))known.set(k,i);});
 for(let y=0;y<15;y++)for(let x=0;x<16;x++){
  const im=r.image({w:16,h:16,p:Array.from({length:256},(_,n)=>screen.p[(y*16+(n>>4))*256+x*16+(n&15)])}),k=key(im);
  if(!known.has(k)){check(tiles.length<256,'Лимит 256 тайлов; импорт отменён');known.set(k,tiles.length);tiles.push(im);}
  map.push(known.get(k));
 }
 const level={name:String(name||'PPU capture').slice(0,80),w:16,h:15,map,col:Array(240).fill(0)};
 project.palette=r.palette;project.tiles=tiles;project.levels.push(level);
 return project.levels.length-1;
}
return {capture,pixel,tile,sheet,object,sprite,table,importSprite,importMap};
});
