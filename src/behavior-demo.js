/* MIT — original NROM behavior test cartridge, no external game code or assets. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESBehaviorDemo=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const RAM={playerX:0x20,playerY:0x21,score:0x22,coin:0x23,enemyX:0x30,enemyY:0x31,dir:0x32,vy:0x33,mode:0x34,age:0x35,phase:0x36,pose:0x37,poseTick:0x38,frame:0x39,moving:0x3a,grounded:0x3b,awake:0x3c,alive:0x3d,oldX:0x3e,started:0x40,keys:0x41,remaining:0x42,newPose:0x43};
function pixel(t,x,y){
 if(t===0)return (x*3+y*5)%43===0?1:0;
 if(t===1)return y===0?3:(x+y)%4===0?2:1;
 if(t===2)return x>0&&x<7&&y>0&&y<7?(y===2&&x===5?3:2):0;
 if(t===3)return Math.abs(x-3.5)+Math.abs(y-3.5)<4?3:0;
 return x>0&&x<7&&y>0&&y<7?(y===2&&(x===2||x===5)?3:y===6&&((x+t)%3===0)?0:(t===7?3:t===4?1:2)):0;
}
function rom(){
 const out=new Uint8Array(16+16384+8192);out.set([78,69,83,26,1,1,1,0]);out.fill(0xea,16,16+16384);const code=[],labels={},fix=[],base=0xc000;
 const emit=(...v)=>code.push(...v),mark=n=>labels[n]=base+code.length,abs=(op,v)=>emit(op,v&255,v>>8),lda=v=>emit(0xa9,v),ldx=v=>emit(0xa2,v),sta=v=>abs(0x8d,v),ld=v=>emit(0xa5,RAM[v]),st=v=>emit(0x85,RAM[v]),inc=v=>emit(0xe6,RAM[v]),dec=v=>emit(0xc6,RAM[v]),set=(k,n)=>{lda(n);st(k);};
 const ref=(op,n,rel=false)=>{emit(op,0);fix.push({at:code.length-1,n,rel});if(!rel)emit(0);},j=n=>ref(0x4c,n),call=n=>ref(0x20,n),b=(op,n)=>ref(op,n,true);
 const cmp=n=>emit(0xc9,n),and=n=>emit(0x29,n),adc=n=>emit(0x69,n),adcZ=k=>emit(0x65,RAM[k]);
 mark('reset');emit(0x78,0xd8,0xa2,0xff,0x9a,0xe8);for(const a of [0x2000,0x2001,0x4010,0x4015])abs(0x8e,a);
 abs(0x2c,0x2002);mark('wait1');abs(0x2c,0x2002);b(0x10,'wait1');mark('wait2');abs(0x2c,0x2002);b(0x10,'wait2');
 lda(0x3f);sta(0x2006);lda(0);sta(0x2006);ldx(0);mark('pal');ref(0xbd,'palette');sta(0x2007);emit(0xe8,0xe0,32);b(0xd0,'pal');
 lda(0x20);sta(0x2006);lda(0);sta(0x2006);emit(0xa0,2);mark('blankPage');ldx(0);lda(0);mark('blank');sta(0x2007);emit(0xe8);b(0xd0,'blank');emit(0x88);b(0xd0,'blankPage');
 lda(1);ldx(0);mark('ground1');sta(0x2007);emit(0xe8);b(0xd0,'ground1');ldx(192);mark('ground2');sta(0x2007);emit(0xca);b(0xd0,'ground2');lda(0);ldx(64);mark('attrs');sta(0x2007);emit(0xca);b(0xd0,'attrs');
 lda(0);sta(0x2003);ldx(0);lda(255);mark('clear');sta(0x2004);emit(0xe8);b(0xd0,'clear');
 for(const [k,n] of Object.entries({playerX:34,playerY:114,score:0,coin:1,enemyX:194,enemyY:114,dir:1,vy:0,mode:4,age:0,phase:0,pose:0,poseTick:0,frame:2,moving:0,grounded:1,awake:1,alive:1,started:0,keys:0,remaining:1}))set(k,n);
 call('draw');lda(0);sta(0x2005);sta(0x2005);lda(0x1e);sta(0x2001);lda(0x80);sta(0x2000);mark('idle');j('idle');
 mark('nmi');emit(0x48,0x8a,0x48,0x98,0x48);call('input');ld('started');b(0xd0,'running');ld('keys');b(0xf0,'nmiEnd');set('started',1);
 mark('running');call('player');call('enemy');call('draw');mark('nmiEnd');lda(0);sta(0x2005);sta(0x2005);emit(0x68,0xa8,0x68,0xaa,0x68,0x40);
 mark('input');lda(1);sta(0x4016);lda(0);sta(0x4016);st('keys');
 // Actual NES controller order: A, B, Select, Start, Up, Down, Left, Right.
 abs(0xad,0x4016);and(1);b(0xf0,'noA');ld('keys');emit(0x09,4);st('keys');mark('noA');
 abs(0xad,0x4016);and(1);b(0xf0,'noB');ld('keys');emit(0x09,8);st('keys');mark('noB');
 for(let i=0;i<4;i++)abs(0xad,0x4016);
 abs(0xad,0x4016);and(1);b(0xf0,'noL');ld('keys');emit(0x09,1);st('keys');mark('noL');
 abs(0xad,0x4016);and(1);b(0xf0,'noR');ld('keys');emit(0x09,2);st('keys');mark('noR');emit(0x60);
 mark('player');ld('keys');and(1);b(0xf0,'playerRight');ld('playerX');b(0xf0,'playerRight');dec('playerX');
 mark('playerRight');ld('keys');and(2);b(0xf0,'playerCoin');ld('playerX');cmp(244);b(0xb0,'playerCoin');inc('playerX');
 mark('playerCoin');ld('coin');b(0xf0,'playerEnd');ld('playerX');cmp(71);b(0x90,'playerEnd');cmp(94);b(0xb0,'playerEnd');set('coin',0);set('remaining',0);set('score',10);mark('playerEnd');emit(0x60);
 mark('enemy');ld('keys');and(8);b(0xf0,'modeReady');set('mode',1);mark('modeReady');inc('age');inc('phase');ld('phase');cmp(24);b(0x90,'phaseReady');set('phase',0);mark('phaseReady');
 ld('enemyX');st('oldX');set('moving',0);
 ld('mode');cmp(4);b(0xd0,'horizontalDone');ld('phase');cmp(1);b(0xd0,'horizontal');ld('enemyY');cmp(114);b(0xd0,'horizontal');set('vy',248);
 mark('horizontal');ld('dir');b(0x30,'left');ld('enemyX');cmp(226);b(0xb0,'turnLeft');inc('enemyX');j('moved');
 mark('turnLeft');set('dir',255);j('horizontalDone');mark('left');ld('enemyX');cmp(162);b(0x90,'turnRight');b(0xf0,'turnRight');dec('enemyX');j('moved');mark('turnRight');set('dir',1);j('horizontalDone');mark('moved');set('moving',1);
 mark('horizontalDone');call('vertical');call('animate');emit(0x60);
 mark('vertical');ld('vy');emit(0x18);adc(1);st('vy');b(0x30,'gravityDone');cmp(9);b(0x90,'gravityDone');set('vy',8);
 mark('gravityDone');ld('enemyY');emit(0x18);adcZ('vy');cmp(115);b(0x90,'yReady');set('vy',0);lda(114);mark('yReady');st('enemyY');cmp(114);b(0xd0,'airborne');set('grounded',1);emit(0x60);mark('airborne');set('grounded',0);emit(0x60);
 mark('animate');ld('grounded');b(0xf0,'poseAir');ld('moving');b(0xf0,'poseIdle');lda(1);j('poseReady');mark('poseAir');lda(2);j('poseReady');mark('poseIdle');lda(0);
 mark('poseReady');st('newPose');emit(0xc5,RAM.pose);b(0xf0,'samePose');ld('newPose');st('pose');set('poseTick',0);j('selectFrame');mark('samePose');inc('poseTick');
 mark('selectFrame');ld('pose');cmp(2);b(0xf0,'frameAir');cmp(1);b(0xf0,'frameMove');lda(2);j('frameReady');mark('frameAir');lda(5);j('frameReady');mark('frameMove');ld('poseTick');and(4);b(0xf0,'frameMoveA');lda(4);j('frameReady');mark('frameMoveA');lda(3);mark('frameReady');st('frame');emit(0x60);
 mark('draw');lda(0);sta(0x2003);
 function sprite(y,t,x,attr){ld(y);emit(0x38,0xe9,1);sta(0x2004);typeof t==='number'?lda(t):(()=>{ld(t);emit(0x18);adc(2);})();sta(0x2004);lda(attr);sta(0x2004);typeof x==='number'?lda(x):ld(x);sta(0x2004);}
 sprite('playerY',2,'playerX',0);
 ld('coin');b(0xf0,'coinHide');lda(113);j('coinY');mark('coinHide');lda(255);mark('coinY');sta(0x2004);lda(3);sta(0x2004);lda(1);sta(0x2004);lda(82);sta(0x2004);
 sprite('enemyY','frame','enemyX',2);emit(0x60);mark('irq');emit(0x40);
 mark('palette');emit(...[0x0f,0x01,0x11,0x21,0x0f,0x06,0x16,0x26,0x0f,0x09,0x19,0x29,0x0f,0x0c,0x1c,0x2c,0x0f,0x27,0x17,0x30,0x0f,0x14,0x24,0x34,0x0f,0x12,0x22,0x32,0x0f,0x15,0x25,0x35]);
 for(const f of fix){const a=labels[f.n];if(a===undefined)throw Error('Missing label '+f.n);if(f.rel){const d=a-(base+f.at+1);if(d<-128||d>127)throw Error('Branch '+f.n+' '+d);code[f.at]=d&255;}else{code[f.at]=a&255;code[f.at+1]=a>>8;}}
 out.set(code,16);for(const [a,n] of [[0x3ffa,'nmi'],[0x3ffc,'reset'],[0x3ffe,'irq']]){out[16+a]=labels[n]&255;out[17+a]=labels[n]>>8;}
 for(let t=0;t<8;t++)for(let y=0;y<8;y++)for(let x=0;x<8;x++){const c=pixel(t,x,y),a=16+16384+t*16+y;out[a]|=(c&1)<<(7-x);out[a+8]|=(c>>1)<<(7-x);}
 return out;
}
function project(S,E,V){
 const p=S.project();p.name='Original Behavior Lab';p.romName='original-behavior-lab.nes';p.palette.splice(0,8,'#101929','#294a66','#6eb6db','#dcebf6','#344b79','#f5d16f','#e97572','#87e2af');
 const image=(t,w,h)=>({w,h,p:Array.from({length:w*h},(_,i)=>pixel(t,Math.floor((i%w)*8/w),Math.floor(Math.floor(i/w)*8/h)))});
 p.tiles=[image(0,16,16),image(1,16,16)];p.sprites=Array.from({length:6},(_,i)=>image(i+2,8,8));const l=S.level('Behavior test room',16,15);for(let y=8;y<15;y++)for(let x=0;x<16;x++){l.map[y*16+x]=1;l.col[y*16+x]=1;}p.levels=[l];
 const enemy={type:'enemy',x:12,y:7,sprite:2,frames:1,range:2,speed:1,required:false,sound:-1};
 enemy.behavior={...E.objectEngine.defaults(enemy),ai:'hop',activation:'always',radius:256,period:24,animTicks:4,idle:{sprite:2,frames:1},move:{sprite:3,frames:2},air:{sprite:5,frames:1}};
 const coin={type:'coin',x:5,y:7,sprite:1,frames:1,required:true,range:0,speed:1,sound:-1};
 p.platformer={...E.config(p),speed:1,levels:{0:{sx:2,sy:7,gx:15,gy:7,objects:[enemy,coin]}},rules:[{...V.defaults(0),event:'fire',action:'mode',target:0,value:1,once:true}]};
 return p;
}
return {rom,project,RAM};
});
