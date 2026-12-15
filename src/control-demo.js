/* Original educational address/control cartridge. MIT. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESControlDemo=api;})(typeof globalThis==='object'?globalThis:this,function(){
 function rom(){
  const out=new Uint8Array(16+16384+8192);out.set([78,69,83,26,1,1,1,0]);out.fill(0xea,16,16+16384);
  const c=[],e=(...v)=>c.push(...v),here=()=>0xc000+c.length,abs=(op,a)=>e(op,a&255,a>>8),branch=(op,a)=>e(op,(a-(here()+2))&255);
  e(0x78,0xd8,0xa2,0xff,0x9a);
  // Read two source pointer bytes from PRG, high pointer wraps in zero page.
  abs(0xad,0xd000);e(0x85,0xff);abs(0xad,0xd001);e(0x85,0x00);
  // Destination pointer from explicit constants.
  e(0xa9,0,0x85,0x20,0xa9,3,0x85,0x21);
  // 8-byte copy with source crossing $D1FF into $D200, pointer $FF wraps to $00.
  e(0xa0,0);let loop=here();e(0xb1,0xff,0x91,0x20,0xc8,0xc0,8);branch(0xd0,loop);
  // Independent absolute indexed copy.
  e(0xa2,0);loop=here();abs(0xbd,0xd210);abs(0x9d,0x0310);e(0xe8,0xe0,4);branch(0xd0,loop);
  // Indexed indirect: ptr = ($FD + X) & $FF = $FF.
  e(0xa2,2,0xa1,0xfd);abs(0x8d,0x0320);
  // JMP indirect high-byte page-wrap at $02FF reads $0200 instead of $0300.
  const jump=here()+13;
  e(0xa9,jump&255);abs(0x8d,0x02ff);e(0xa9,jump>>8);abs(0x8d,0x0200);abs(0x6c,0x02ff);
  if(here()!==jump)throw Error('demo label mismatch');
  e(0xa9,0x77);abs(0x8d,0x0321);abs(0x4c,here());const irq=here();e(0x40);
  out.set(c,16);out.set([0xfc,0xd1],16+0x1000);out.set([0x11,0x23,0x45,0x67,0x89,0xab,0xcd,0xef],16+0x11fc);out.set([7,4,9,2],16+0x1210);
  out.set([irq&255,irq>>8,0,0xc0,irq&255,irq>>8],16+0x3ffa);return out;
 }
 function project(S){const p=S.project();p.name='Original Control Flow Lab';p.romName='original-control-flow-lab.nes';return p;}
 return {rom,project};
});
