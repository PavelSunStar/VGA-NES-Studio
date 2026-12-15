/* Original homebrew visual fixture. No third-party game graphics, ROM or music. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESPreviewDemo=api;
})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
function rom(porting=false,recovery=false){
 const bytes=new Uint8Array(16+16384+8192);bytes.set([0x4e,0x45,0x53,0x1a,1,1,1,0]);bytes.fill(0xea,16,16+16384);
 const code=[],labels={},fix=[],base=0xc000;
 const emit=(...v)=>code.push(...v),mark=n=>labels[n]=base+code.length;
 const imm=(op,v)=>emit(op,v),abs=(op,v)=>emit(op,v&255,v>>8);
 const jump=(op,name)=>{emit(op,0,0);fix.push({at:code.length-2,name,rel:false});};
 const branch=(op,name)=>{emit(op,0);fix.push({at:code.length-1,name,rel:true});};
 const lda=v=>imm(0xa9,v),ldx=v=>imm(0xa2,v),ldy=v=>imm(0xa0,v),sta=v=>abs(0x8d,v),stx=v=>abs(0x8e,v);
 mark('reset');emit(0x78,0xd8);ldx(0xff);emit(0x9a,0xe8);stx(0x2000);stx(0x2001);stx(0x4010);stx(0x4015);
 abs(0x2c,0x2002);mark('wait1');abs(0x2c,0x2002);branch(0x10,'wait1');mark('wait2');abs(0x2c,0x2002);branch(0x10,'wait2');
 lda(0x3f);sta(0x2006);lda(0);sta(0x2006);ldx(0);mark('palette_loop');jump(0xbd,'palette');sta(0x2007);emit(0xe8);imm(0xe0,32);branch(0xd0,'palette_loop');
 lda(0x20);sta(0x2006);lda(0);sta(0x2006);ldx(0);ldy(3);
 mark('page');emit(0x8a);imm(0x29,3);imm(0x09,4);sta(0x2007);emit(0xe8);branch(0xd0,'page');emit(0x88);branch(0xd0,'page');
 ldx(192);mark('remaining');lda(4);sta(0x2007);emit(0xca);branch(0xd0,'remaining');ldx(64);lda(0);mark('attributes');sta(0x2007);emit(0xca);branch(0xd0,'attributes');
 lda(0);sta(0x2003);ldx(0);lda(0xff);mark('clear_oam');sta(0x2004);emit(0xe8);branch(0xd0,'clear_oam');
 lda(120);emit(0x85,0x20);lda(112);emit(0x85,0x21);
 if(porting){lda(0);emit(0x85,0x22,0x85,0x23);if(recovery){emit(0x85,0x24);lda(56);emit(0x85,0x25);}}
 lda(0);sta(0x2005);sta(0x2005);sta(0x2000);lda(0x1e);sta(0x2001);
 if(porting){lda(0x80);sta(0x2000);mark('idle');jump(0x4c,'idle');mark('nmi');}else{mark('frame');abs(0x2c,0x2002);branch(0x10,'frame');}
 lda(1);sta(0x4016);lda(0);sta(0x4016);
 // A makes a short square tone while held. B/Select/Start are read and ignored by this tiny fixture.
 abs(0xad,0x4016);imm(0x29,1);branch(0xf0,'silence');
 lda(1);sta(0x4015);lda(0x3a);sta(0x4000);lda(0xfd);sta(0x4002);lda(0x08);sta(0x4003);jump(0x4c,'other_buttons');
 mark('silence');lda(0x30);sta(0x4000);
 mark('other_buttons');abs(0xad,0x4016);abs(0xad,0x4016);abs(0xad,0x4016);
 for(const [name,op,z] of [['up',0xc6,0x21],['down',0xe6,0x21],['left',0xc6,0x20],['right',0xe6,0x20]]){
  abs(0xad,0x4016);imm(0x29,1);branch(0xf0,'skip_'+name);emit(op,z);mark('skip_'+name);
 }
 if(recovery){emit(0xe6,0x24,0xa5,0x24);imm(0x29,1);branch(0xd0,'drone_skip');emit(0xe6,0x25);mark('drone_skip');}
 if(porting){emit(0xa5,0x23);branch(0xd0,'no_token');emit(0xa5,0x20);imm(0xc9,recovery?147:141);branch(0x90,'no_token');imm(0xc9,164);branch(0xb0,'no_token');lda(10);emit(0x85,0x22);lda(1);emit(0x85,0x23);mark('no_token');}
 lda(0);sta(0x2003);emit(0xa5,0x21);sta(0x2004);if(recovery){emit(0xa5,0x24);imm(0x29,8);branch(0xf0,'pose_a');lda(8);jump(0x4c,'pose_ready');mark('pose_a');lda(2);mark('pose_ready');}else lda(2);sta(0x2004);lda(0);sta(0x2004);emit(0xa5,0x20);sta(0x2004);
 if(porting){emit(0xa5,0x23);branch(0xd0,'hide_token');lda(112);jump(0x4c,'token_y');mark('hide_token');lda(255);mark('token_y');sta(0x2004);lda(3);sta(0x2004);lda(0);sta(0x2004);lda(152);sta(0x2004);}
 if(recovery){lda(72);sta(0x2004);lda(9);sta(0x2004);lda(1);sta(0x2004);emit(0xa5,0x25);sta(0x2004);emit(0xa5,0x21,0x38,0xe9,8);sta(0x2004);lda(10);sta(0x2004);lda(0);sta(0x2004);emit(0xa5,0x20);sta(0x2004);}
 lda(0);sta(0x2005);sta(0x2005);if(porting)emit(0x40);else jump(0x4c,'frame');
 mark('irq');emit(0x40);
 mark('palette');emit(0x0f,0x01,0x11,0x21,0x0f,0x06,0x16,0x26,0x0f,0x09,0x19,0x29,0x0f,0x0c,0x1c,0x2c,0x0f,0x27,0x17,0x30,0x0f,0x14,0x24,0x34,0x0f,0x12,0x22,0x32,0x0f,0x15,0x25,0x35);
 for(const f of fix){const v=labels[f.name];if(v===undefined)throw Error('Missing demo label');if(f.rel){const delta=v-(base+f.at+1);if(delta<-128||delta>127)throw Error('Demo branch out of range');code[f.at]=delta&255;}else{code[f.at]=v&255;code[f.at+1]=v>>8;}}
 bytes.set(code,16);for(const [at,n] of [[0x3ffa,porting?'nmi':'irq'],[0x3ffc,'reset'],[0x3ffe,'irq']]){const v=labels[n];bytes[16+at]=v&255;bytes[16+at+1]=v>>8;}
 const chr=16+16384;
 function tile(i,fn){for(let y=0;y<8;y++){let lo=0,hi=0;for(let x=0;x<8;x++){const c=fn(x,y)&3;lo|=(c&1)<<(7-x);hi|=(c>>1)<<(7-x);}bytes[chr+i*16+y]=lo;bytes[chr+i*16+y+8]=hi;}}
 tile(2,(x,y)=>x===0||x===7||y===0||y===7?0:(x===1||x===6||y===1||y===6?1:(x+y)%3?3:2));
 if(recovery){tile(8,(x,y)=>x===0||x===7||y===0||y===7?0:y===1||y===6?1:(x+y)%3?2:3);tile(9,(x,y)=>Math.abs(x-3.5)+Math.abs(y-3.5)<5?(x+y)%2?2:3:0);tile(10,(x,y)=>y>=4&&x>=2&&x<=5?(y===4?2:1):0);}
 if(porting)tile(3,(x,y)=>Math.abs(x-3.5)+Math.abs(y-3.5)<4?2:0);
 for(let i=4;i<8;i++)tile(i,(x,y)=>x===0||y===0?1:((x+y+i)%5===0?2:0));
 return bytes;
}
return {rom,portRom:()=>rom(true),recoveryRom:()=>rom(true,true)};
});
