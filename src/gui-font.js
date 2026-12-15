/* MIT — original 5x7 pixel font. Each row is a five-bit bitmap. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESGuiFont=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const shapes={
 ' ': '00 00 00 00 00 00 00','?':'0e 11 01 02 04 00 04','!':'04 04 04 04 04 00 04',
 A:'0e 11 11 1f 11 11 11',B:'1e 11 11 1e 11 11 1e',C:'0e 11 10 10 10 11 0e',D:'1e 11 11 11 11 11 1e',E:'1f 10 10 1e 10 10 1f',F:'1f 10 10 1e 10 10 10',G:'0e 11 10 17 11 11 0f',H:'11 11 11 1f 11 11 11',I:'0e 04 04 04 04 04 0e',J:'07 02 02 02 02 12 0c',K:'11 12 14 18 14 12 11',L:'10 10 10 10 10 10 1f',M:'11 1b 15 15 11 11 11',N:'11 19 15 13 11 11 11',O:'0e 11 11 11 11 11 0e',P:'1e 11 11 1e 10 10 10',Q:'0e 11 11 11 15 12 0d',R:'1e 11 11 1e 14 12 11',S:'0f 10 10 0e 01 01 1e',T:'1f 04 04 04 04 04 04',U:'11 11 11 11 11 11 0e',V:'11 11 11 11 11 0a 04',W:'11 11 11 15 15 1b 11',X:'11 11 0a 04 0a 11 11',Y:'11 11 0a 04 04 04 04',Z:'1f 01 02 04 08 10 1f',
 '0':'0e 11 13 15 19 11 0e','1':'04 0c 04 04 04 04 0e','2':'0e 11 01 06 08 10 1f','3':'1e 01 01 06 01 01 1e','4':'02 06 0a 12 1f 02 02','5':'1f 10 10 1e 01 01 1e','6':'0e 10 10 1e 11 11 0e','7':'1f 01 02 04 08 08 08','8':'0e 11 11 0e 11 11 0e','9':'0e 11 11 0f 01 01 0e',
 '-':'00 00 00 1f 00 00 00','+':'00 04 04 1f 04 04 00',':':'00 04 04 00 04 04 00',';':'00 04 04 00 04 04 08','.':'00 00 00 00 00 0c 0c',',':'00 00 00 00 00 04 08','/':'01 01 02 04 08 10 10','\\':'10 10 08 04 02 01 01','(':'02 04 08 08 08 04 02',')':'08 04 02 02 02 04 08','[':'0e 08 08 08 08 08 0e',']':'0e 02 02 02 02 02 0e','<':'01 02 04 08 04 02 01','>':'10 08 04 02 04 08 10','=':'00 00 1f 00 1f 00 00','_':'00 00 00 00 00 00 1f','#':'0a 0a 1f 0a 1f 0a 0a','%':'18 19 02 04 08 13 03','*':'00 11 0a 1f 0a 11 00','"':'0a 0a 00 00 00 00 00',"'":'04 04 00 00 00 00 00','&':'0c 12 14 08 15 12 0d','|':'04 04 04 04 04 04 04','^':'04 0a 11 00 00 00 00','@':'0e 11 17 15 17 10 0e',
 Б:'1f 10 10 1e 11 11 1e',Г:'1f 10 10 10 10 10 10',Д:'06 0a 0a 0a 12 1f 11',Ё:'0a 00 1f 10 1e 10 1f',Ж:'15 15 0e 04 0e 15 15',З:'1e 01 01 0e 01 01 1e',И:'11 11 13 15 19 11 11',Й:'0a 04 11 13 15 19 11',Л:'07 09 09 09 09 09 11',П:'1f 11 11 11 11 11 11',У:'11 11 0a 04 04 08 10',Ф:'04 0e 15 15 0e 04 04',Ц:'11 11 11 11 11 1f 01',Ч:'11 11 11 0f 01 01 01',Ш:'15 15 15 15 15 15 1f',Щ:'15 15 15 15 15 1f 01',Ъ:'18 08 08 0e 09 09 0e',Ы:'11 11 11 1d 15 15 1d',Ь:'10 10 10 1e 11 11 1e',Э:'0e 11 01 0f 01 11 0e',Ю:'12 15 15 1d 15 15 12',Я:'0f 11 11 0f 05 09 11'
};
for(const [a,b] of Object.entries({А:'A',В:'B',Е:'E',К:'K',М:'M',Н:'H',О:'O',Р:'P',С:'C',Т:'T',Х:'X'}))shapes[a]=shapes[b];
const chars=[...Object.keys(shapes)].sort((a,b)=>a.charCodeAt(0)-b.charCodeAt(0));
const base=Object.fromEntries(chars.map(c=>[c,shapes[c].split(' ').map(r=>parseInt(r,16))]));
const normalize=s=>Array.from(String(s).toUpperCase()).map(c=>Object.hasOwn(base,c)?c:'?').join('');
const rows=(font,c)=>font?.[c]||base[c]||base['?'];
function draw(ctx,p,font,text,x,y,scale,color){
 ctx.fillStyle=p.palette[color];
 for(const c of normalize(text)){
  if(x+5*scale>320)break;
  const r=rows(font,c);
  for(let j=0;j<7;j++)for(let i=0;i<5;i++)if(r[j]&(16>>i))ctx.fillRect(x+i*scale,y+j*scale,scale,scale);
  x+=6*scale;
 }
}
function header(font){
 return '#pragma once\n#include <Arduino.h>\nnamespace Relay {\nstruct FontGlyph { uint16_t code; uint8_t rows[7]; };\nstatic constexpr unsigned FONT_COUNT='+chars.length+';\nstatic const FontGlyph guiFont[] PROGMEM={\n'+chars.map(c=>' {'+c.charCodeAt(0)+',{'+rows(font,c).join(',')+'}}').join(',\n')+'\n};\n}\n';
}
return {chars,base,normalize,rows,draw,header};
});
