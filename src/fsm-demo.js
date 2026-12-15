/* MIT — original state machine ROM fixture, generated from source. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESFSMDemo=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const RAM={state:0x20,age:0x21,keys:0x22,next:0x23};
function rom(){
 const out=new Uint8Array(16+16384+8192);out.set([78,69,83,26,1,1,1,0]);out.fill(0xea,16,16+16384);
 const bytes=[],labels={},fix=[],base=0xc000,emit=(...a)=>bytes.push(...a),mark=n=>labels[n]=base+bytes.length,abs=(op,a)=>emit(op,a&255,a>>8),lda=n=>emit(0xa9,n),sta=a=>abs(0x8d,a),ld=k=>emit(0xa5,RAM[k]),st=k=>emit(0x85,RAM[k]),set=(k,n)=>{lda(n);st(k);},cmp=n=>emit(0xc9,n),and=n=>emit(0x29,n);
 const ref=(op,n,rel=false)=>{emit(op,0);fix.push({n,at:bytes.length-1,rel});if(!rel)emit(0);},b=(op,n)=>ref(op,n,true),jump=n=>ref(0x4c,n),call=n=>ref(0x20,n);
 mark('reset');emit(0x78,0xd8,0xa2,0xff,0x9a,0xe8);for(const a of [0x2000,0x2001,0x4010,0x4015])abs(0x8e,a);abs(0x2c,0x2002);
 mark('wait1');abs(0x2c,0x2002);b(0x10,'wait1');mark('wait2');abs(0x2c,0x2002);b(0x10,'wait2');
 lda(0x3f);sta(0x2006);lda(0);sta(0x2006);emit(0xa2,0);mark('pal');ref(0xbd,'palette');sta(0x2007);emit(0xe8,0xe0,32);b(0xd0,'pal');
 lda(0x20);sta(0x2006);lda(0);sta(0x2006);emit(0xa0,4);mark('page');lda(0);emit(0xa2,0);mark('blank');sta(0x2007);emit(0xe8);b(0xd0,'blank');emit(0x88);b(0xd0,'page');
 lda(0);sta(0x2003);lda(255);emit(0xa2,0);mark('clear');sta(0x2004);emit(0xe8);b(0xd0,'clear');
 set('state',0);set('age',0);set('keys',0);call('draw');lda(0);sta(0x2005);sta(0x2005);lda(0x1e);sta(0x2001);lda(0x80);sta(0x2000);mark('idle');jump('idle');
 mark('nmi');emit(0x48,0x8a,0x48,0x98,0x48);call('input');call('logic');call('draw');lda(0);sta(0x2005);sta(0x2005);emit(0x68,0xa8,0x68,0xaa,0x68,0x40);
 mark('input');lda(1);sta(0x4016);lda(0);sta(0x4016);st('keys');
 for(const [name,bit] of [['a',4],['b',8]]){abs(0xad,0x4016);and(1);b(0xf0,'no'+name);ld('keys');emit(0x09,bit);st('keys');mark('no'+name);}
 for(let i=0;i<4;i++)abs(0xad,0x4016);
 for(const [name,bit] of [['l',1],['r',2]]){abs(0xad,0x4016);and(1);b(0xf0,'no'+name);ld('keys');emit(0x09,bit);st('keys');mark('no'+name);}emit(0x60);
 // States: idle, run, jump (min 5 completed ticks), action (min 3).
 mark('logic');ld('state');cmp(2);b(0xd0,'notJump');ld('age');cmp(5);b(0x90,'stay');mark('notJump');ld('state');cmp(3);b(0xd0,'choose');ld('age');cmp(3);b(0x90,'stay');
 mark('choose');ld('keys');and(4);b(0xd0,'jumpState');ld('keys');and(8);b(0xd0,'actionState');ld('keys');and(3);b(0xd0,'runState');lda(0);jump('candidate');mark('jumpState');lda(2);jump('candidate');mark('actionState');lda(3);jump('candidate');mark('runState');lda(1);
 mark('candidate');st('next');emit(0xc5,RAM.state);b(0xf0,'stay');ld('next');st('state');set('age',0);emit(0x60);
 mark('stay');ld('age');cmp(255);b(0xf0,'done');emit(0xe6,RAM.age);mark('done');emit(0x60);
 mark('draw');lda(0);sta(0x2003);lda(108);sta(0x2004);ld('state');emit(0x18,0x69,1);sta(0x2004);ld('state');sta(0x2004);lda(124);sta(0x2004);emit(0x60);
 mark('irq');emit(0x40);mark('palette');emit(...[0x0f,0x01,0x11,0x21,0x0f,0x06,0x16,0x26,0x0f,0x09,0x19,0x29,0x0f,0x0c,0x1c,0x2c,0x0f,0x11,0x21,0x31,0x0f,0x17,0x27,0x37,0x0f,0x1a,0x2a,0x3a,0x0f,0x14,0x24,0x34]);
 for(const f of fix){const a=labels[f.n];if(a===undefined)throw Error('Missing '+f.n);if(f.rel){const d=a-(base+f.at+1);if(d<-128||d>127)throw Error('Branch '+f.n);bytes[f.at]=d&255;}else{bytes[f.at]=a&255;bytes[f.at+1]=a>>8;}}
 out.set(bytes,16);for(const [a,n] of [[0x3ffa,'nmi'],[0x3ffc,'reset'],[0x3ffe,'irq']]){out[16+a]=labels[n]&255;out[17+a]=labels[n]>>8;}
 for(let t=1;t<=4;t++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){const c=x>0&&x<7&&y>0&&y<7?(y===2&&x===5?3:((x+y+t)%5===0?1:2)):0,a=16+16384+t*16+y;out[a]|=(c&1)<<(7-x);out[a+8]|=(c>>1)<<(7-x);}
 return out;
}
return {ROM_NAME:'original-state-machine-lab.nes',RAM,rom};
});
