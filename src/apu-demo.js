/* Original APU register-test ROM, no third-party sounds or art. MIT. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESAPUDemo=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
function rom(){
 const b=new Uint8Array(16+16384+8192);b.set([0x4e,0x45,0x53,0x1a,1,1,0,0]);b.fill(0xea,16,16+16384);
 const code=[],labels={},fix=[],base=0xc000;
 const emit=(...v)=>code.push(...v),mark=n=>labels[n]=base+code.length;
 const lda=v=>emit(0xa9,v),sta=a=>emit(0x8d,a&255,a>>8),write=(a,v)=>{lda(v);sta(a);};
 const branch=(op,name)=>{emit(op,0);fix.push({at:code.length-1,name,rel:true});};
 const jump=(op,name)=>{emit(op,0,0);fix.push({at:code.length-2,name,rel:false});};
 mark('reset');emit(0x78,0xd8,0xa2,0xff,0x9a);
 write(0x2000,0);write(0x2001,0);write(0x4017,0x40);write(0x4010,0);write(0x4015,0x0f);
 write(0x4000,0xba);write(0x4001,0);write(0x4004,0x76);write(0x4005,0);
 write(0x4006,0x53);write(0x4007,0x09);
 write(0x4008,0xff);write(0x400a,0x7f);write(0x400b,0x09);
 write(0x400c,0x32);write(0x400e,0x07);write(0x400f,0xf8);
 emit(0xa2,0);
 mark('tone');jump(0xbd,'lo');sta(0x4002);jump(0xbd,'hi');sta(0x4003);
 emit(0xa0,24);
 mark('frame');emit(0x2c,0x02,0x20);branch(0x10,'frame');emit(0x88);branch(0xd0,'frame');
 emit(0xe8,0xe0,4);branch(0xd0,'tone');emit(0xa2,0);jump(0x4c,'tone');
 mark('irq');emit(0x40);mark('lo');emit(0x2a,0x7b,0xc5,0x90);mark('hi');emit(0x08,0x09,0x08,0x09);
 for(const f of fix){const v=labels[f.name];if(v===undefined)throw Error('Missing label');if(f.rel){const d=v-(base+f.at+1);if(d< -128||d>127)throw Error('Branch range');code[f.at]=d&255;}else{code[f.at]=v&255;code[f.at+1]=v>>8;}}
 b.set(code,16);for(const [at,n] of [[0x3ffa,'irq'],[0x3ffc,'reset'],[0x3ffe,'irq']]){const v=labels[n];b[16+at]=v&255;b[16+at+1]=v>>8;}
 return b;
}
return {rom};
});
