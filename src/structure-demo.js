/* Original educational cartridge: two compressed maps and two object tables. MIT. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESStructureDemo=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const W=16,H=12;
function map(level){return Array.from({length:W*H},(_,i)=>{const x=i%W,y=i>>4;return y>=10?1:(level===0?x===5&&y>=7:x===10&&y>=6)?1:(x*3+y*5+level)%19===0?2:(y===8&&(x+level)%5===0)?3:0;});}
function rle(a){const b=[];let i=0;while(i<a.length){let n=1;while(i+n<a.length&&a[i+n]===a[i]&&n<255)n++;b.push(n,a[i]);i+=n;}return [...b,0];}
const objects=[[[3,9,1],[9,9,2]],[[4,9,2],[12,9,1],[8,5,3]]];
function pixel(id,x,y){if(id===0)return (x===3&&y===3)?1:0;if(id===1)return x===0||y===0?3:(x+y)%3?2:1;if(id===2)return Math.abs(x-3.5)+Math.abs(y-3.5)<4?3:0;return y>=6?2:0;}
function rom(){
 const out=new Uint8Array(16+16384+8192);out.set([78,69,83,26,1,1,1,0]);out.fill(0xea,16,16+16384);
 const c=[],l={},f=[],base=0xc000;
 const e=(...v)=>c.push(...v),mark=n=>l[n]=base+c.length,abs=(op,a)=>e(op,a&255,a>>8),lda=v=>e(0xa9,v),sta=a=>abs(0x8d,a);
 const ref=(op,n,rel=false)=>{e(op,0);f.push({at:c.length-1,n,rel});if(!rel)e(0);};const j=n=>ref(0x4c,n),call=n=>ref(0x20,n),b=(op,n)=>ref(op,n,true);
 mark('reset');e(0x78,0xd8,0xa2,0xff,0x9a,0xe8);abs(0x8e,0x2000);abs(0x8e,0x2001);abs(0x8e,0x4010);abs(0x8e,0x4015);
 lda(0);e(0x85,0x25);call('load');lda(2);e(0x85,0x25);call('load');
 // Draw the second decoded map in the PPU after initialization. CPU RAM holds the metatile IDs.
 abs(0x2c,0x2002);mark('wait1');abs(0x2c,0x2002);b(0x10,'wait1');mark('wait2');abs(0x2c,0x2002);b(0x10,'wait2');
 lda(0x3f);sta(0x2006);lda(0);sta(0x2006);e(0xa2,0);mark('pal');ref(0xbd,'palette');sta(0x2007);e(0xe8,0xe0,32);b(0xd0,'pal');
 lda(0x20);sta(0x2006);lda(0);sta(0x2006);lda(0);e(0x85,0x26,0x85,0x27);
 mark('row');e(0xa5,0x26,0xaa,0xa0,16);mark('first');abs(0xbd,0x0300);sta(0x2007);sta(0x2007);e(0xe8,0x88);b(0xd0,'first');
 e(0xa5,0x26,0xaa,0xa0,16);mark('second');abs(0xbd,0x0300);sta(0x2007);sta(0x2007);e(0xe8,0x88);b(0xd0,'second');e(0x86,0x26,0xe6,0x27,0xa5,0x27,0xc9,12);b(0xd0,'row');
 e(0xa2,192);lda(0);mark('blank');sta(0x2007);e(0xca);b(0xd0,'blank');e(0xa2,64);mark('attr');sta(0x2007);e(0xca);b(0xd0,'attr');
 lda(0);sta(0x2005);sta(0x2005);sta(0x2000);lda(0x0a);sta(0x2001);mark('idle');j('idle');
 mark('load');e(0xa6,0x25);abs(0xbd,0xd000);e(0x85,0x20);abs(0xbd,0xd001);e(0x85,0x21);e(0xa2,0,0xa0,0);
 mark('pair');e(0xb1,0x20);b(0xf0,'endmap');e(0x85,0x22,0xc8,0xb1,0x20,0xc8);
 mark('repeat');abs(0x9d,0x0300);e(0xe8,0xc6,0x22);b(0xd0,'repeat');j('pair');
 mark('endmap');e(0x86,0x24,0xa6,0x25);abs(0xbd,0xd010);e(0x85,0x20);abs(0xbd,0xd011);e(0x85,0x21,0xa0,0);
 mark('object');e(0xb1,0x20,0xc9,0xff);b(0xf0,'endobject');abs(0x99,0x0400);e(0xc8,0xb1,0x20);abs(0x99,0x0400);e(0xc8,0xb1,0x20);abs(0x99,0x0400);e(0xc8);j('object');
 mark('endobject');e(0x84,0x28,0x60);mark('irq');e(0x40);
 mark('palette');e(...Array.from({length:8},()=>[0x01,0x11,0x19,0x29]).flat());
 for(const q of f){const a=l[q.n];if(a===undefined)throw Error(q.n);if(q.rel){const d=a-(base+q.at+1);if(d<-128||d>127)throw Error('branch '+q.n);c[q.at]=d&255;}else{c[q.at]=a&255;c[q.at+1]=a>>8;}}
 out.set(c,16);for(const [at,n] of [[0x3ffa,'irq'],[0x3ffc,'reset'],[0x3ffe,'irq']]){out[16+at]=l[n]&255;out[17+at]=l[n]>>8;}
 out.set([0,0xd1,0,0xd2],16+0x1000);out.set([0,0xd3,0,0xd4],16+0x1010);
 for(let i=0;i<2;i++){out.set(rle(map(i)),16+0x1100+i*256);out.set([...objects[i].flat(),255],16+0x1300+i*256);}
 for(let t=0;t<4;t++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){const n=pixel(t,x,y),at=16+16384+t*16+y;out[at]|=(n&1)<<(7-x);out[at+8]|=(n>>1)<<(7-x);}
 return out;
}
function project(S){
 const p=S.project();p.name='Original Structure Lab';p.romName='original-structure-lab.nes';
 // Authored Indexed8 tile set matching the four numeric IDs; no inferred CHR relationship.
 p.palette[1]='#002a88';p.palette[2]='#155fd9';p.palette[3]='#1b8c12';p.palette[4]='#5fcd4e';
 p.tiles=Array.from({length:4},(_,t)=>({w:16,h:16,p:Array.from({length:256},(_,i)=>1+pixel(t,i&7,(i>>4)&7))}));
 return p;
}
return {rom,project,map,rle,objects,W,H};
});
