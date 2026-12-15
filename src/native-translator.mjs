/* MIT. Native kernel recovery is deliberately limited to demonstrated instruction
 * shapes. It does not claim semantics for arbitrary NES code or unseen paths. */
import * as NativeKernelModule from './native-kernels.js?v=0.21.0';
const K=NativeKernelModule.default||globalThis.NESNativeKernels;
export const {makeIR,validateIR,parseIR,parseInput,formatInput,runIR,compareIR,generateHeader,inputHeader}=K;
import {makeFlow} from './data-flow.mjs?v=0.20.0';
export const MAX_KERNELS=128,MAX_CALLS=256,MAX_OUTPUT=K.MAX_OUTPUT,MAX_INPUT=K.MAX_INPUT;
const byte=n=>n&255,word=n=>n&65535,hex=(n,w=4)=>n.toString(16).toUpperCase().padStart(w,'0');
const known=s=>s&&s.official&&s.pcOffset!=null&&s.bytes.length>0&&s.byteOffsets.length===s.bytes.length&&s.byteOffsets.every((x,i)=>x===s.pcOffset+i);
const connected=(a,b)=>a&&b&&a.sequence+1===b.sequence&&a.nextPC===b.pc;
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const regs=s=>({a:s.a,x:s.x,y:s.y,sp:s.sp});
function observedIO(steps){
 const written=new Set(),inputs=new Set(),prg=new Set();
 const read=a=>{if(a<0x2000){const addr=a&2047;if(!written.has(addr))inputs.add(addr);}};
 for(const s of steps){const a=s.address;if(!a)continue;for(const p of a.pointerReads)read(p.address);
  if(a.kind==='read'||a.kind==='rmw'){read(a.address);if(a.dataOffset!==null)prg.add(a.dataOffset);}
  if((a.kind==='write'||a.kind==='rmw')&&a.address<0x2000)written.add(a.address&2047);
 }
 return {ramInputs:[...inputs].sort((a,b)=>a-b),ramWrites:[...written].sort((a,b)=>a-b),prgReadBytes:prg.size};
}
export function recoverCalls(steps){
 const active=[],calls=[];let rejected=0,dropped=0,previous=null;
 for(let i=0;i<steps.length;i++){
  const s=steps[i],next=steps[i+1];
  if(previous&&!connected(previous,s)){rejected+=active.length;active.length=0;}
  previous=s;
  if(!known(s)){if(active.length){rejected+=active.length;active.length=0;}continue;}
  if(s.op==='JSR'){
   const target=s.bytes[1]|(s.bytes[2]<<8);
   if(s.bytes.length!==3||s.nextPC!==target||!known(next)||!connected(s,next)||next.sp!==byte(s.sp-2)||active.length>=128){rejected+=active.length+1;active.length=0;continue;}
   active.push({index:i,caller:s,entry:next});
  }else if(s.op==='RTS'){
   const c=active.pop();
   if(!c||!known(next)||!connected(s,next)||s.sp!==byte(c.caller.sp-2)||next.sp!==c.caller.sp||next.pc!==word(c.caller.pc+3)||next.pcOffset!==c.caller.pcOffset+3){rejected+=1+active.length;active.length=0;continue;}
   if(calls.length>=MAX_CALLS){dropped++;continue;}
   calls.push({callerPC:c.caller.pc,callerOffset:c.caller.pcOffset,entryPC:c.entry.pc,entryOffset:c.entry.pcOffset,returnPC:next.pc,returnOffset:next.pcOffset,startSequence:c.entry.sequence,endSequence:s.sequence,frame:c.entry.frame,instructions:i-c.index,entry:regs(c.entry),exit:regs(next),...observedIO(steps.slice(c.index+1,i+1))});
  }else if(['RTI','BRK'].includes(s.op)){rejected+=active.length;active.length=0;}
 }
 return {calls:calls.sort((a,b)=>a.startSequence-b.startSequence),rejected,dropped,open:active.length};
}
/* Exact compiler-idiom: LDX #0; LDY #0; pair: LDA (zp),Y; BEQ exit;
 * STA counter; INY; LDA (zp),Y; INY; repeat: STA abs,X; INX;
 * DEC counter; BNE repeat; JMP pair; exit.
 * Every instruction, edge, pointer/PRG read, counter update and destination
 * byte must be observed in one contiguous trace. */
function detectRle(steps,start,prgBytes){
 const x0=steps[start],y0=steps[start+1],first=steps[start+2];
 if(!known(x0)||!known(y0)||!known(first)||!same(x0.bytes,[0xa2,0])||!same(y0.bytes,[0xa0,0])||first.bytes[0]!==0xb1||!connected(x0,y0)||!connected(y0,first)||y0.pcOffset!==x0.pcOffset+2||first.pcOffset!==y0.pcOffset+2||y0.pc!==word(x0.pc+2)||first.pc!==word(y0.pc+2))return null;
 const q=first.pc,off=first.pcOffset,ptr=first.bytes[1],src=first.address;
 if(q+21>65535||!src||src.mode!=='izy'||src.kind!=='read'||src.address<0x8000||src.dataOffset==null||src.indexValue!==0||src.node===0)return null;
 const sourceAddress=src.address,sourceOffset=src.dataOffset;
 let i=start+2,ip=0,out=0,counter=null,dest=null;const input=[],expected=[],runs=[],code={};
 function take(at,op,nextAt,bytes=null){
  const s=steps[i],prev=steps[i-1];if(!known(s)||!connected(prev,s)||s.pc!==q+at||s.pcOffset!==off+at||s.bytes[0]!==op||s.nextPC!==q+nextAt||bytes&&!same(s.bytes,bytes))throw Error('shape');
  if(code[at]&&!same(s.bytes,code[at]))throw Error('code changed');code[at]=s.bytes.slice();i++;return s;
 }
 function readPair(at,index,nextAt){
  const s=take(at,0xb1,nextAt,[0xb1,ptr]),a=s.address;
  if(!a||a.kind!=='read'||a.node===0||a.indexValue!==index||s.y!==index||a.base!==sourceAddress||a.address!==sourceAddress+index||a.dataOffset!==sourceOffset+index||a.dataOffset>=prgBytes||a.pointerReads.length!==2||a.pointerReads[0].address!==ptr||a.pointerReads[1].address!==byte(ptr+1))throw Error('source');
  return a.value;
 }
 try{
  for(let pair=0;pair<128;pair++){
   if(ip>254||out>255)throw Error('wrap');
   const count=readPair(0,ip,2);input.push(count);
   const beq=take(2,0xf0,count===0?21:4,[0xf0,17]);
   if(beq.a!==count||beq.branch?.taken!==(count===0)||beq.branch?.target!==q+21)throw Error('exit');
   if(count===0){
    const next=steps[i];
    if(!runs.length||out!==expected.length||!known(next)||!connected(beq,next)||next.pcOffset!==off+21||next.x!==out||next.y!==ip)throw Error('incomplete');
    return {kind:'rle-cv0',pc:q,pcOffset:off,sourceAddress,sourceOffset,destAddress:dest,count:out,input,expected,runs,encodedBytes:input.length,firstSequence:first.sequence,lastSequence:beq.sequence,frame:first.frame,lastFrame:beq.frame,counterAddress:counter,pointerAddress:ptr,exitPC:next.pc};
   }
   if(ip+2>254||out+count>255)throw Error('wrap');
   const st=take(4,0x85,6),a=st.address;
   if(counter===null)counter=st.bytes[1];
   if(!a||a.node===0||a.kind!=='write'||a.address!==counter||st.bytes[1]!==counter||a.value!==count||st.a!==count||counter===ptr||counter===byte(ptr+1))throw Error('counter');
   const iy=take(6,0xc8,7,[0xc8]);if(iy.y!==ip)throw Error('index');
   const v=readPair(7,ip+1,9);input.push(v);
   const iy2=take(9,0xc8,10,[0xc8]);if(iy2.y!==ip+1)throw Error('index');
   runs.push({inputOffset:sourceOffset+ip,count,value:v,outputStart:out});
   for(let n=0;n<count;n++){
    const w=take(10,0x9d,13),z=w.address;
    if(dest===null)dest=w.bytes[1]|(w.bytes[2]<<8);
    if(!z||z.node===0||z.kind!=='write'||dest<0x200||dest+out>=0x800||z.base!==dest||z.address!==dest+out||z.indexValue!==out||w.x!==out||w.a!==v||z.value!==v||w.y!==ip+2)throw Error('destination');
    const ix=take(13,0xe8,14,[0xe8]);if(ix.x!==out)throw Error('index');out++;expected.push(z.value);
    const dec=take(14,0xc6,16,[0xc6,counter]),d=dec.address;
    if(!d||d.node===0||d.kind!=='rmw'||d.address!==counter||d.readValue!==count-n||d.value!==count-n-1||dec.x!==out)throw Error('counter');
    const b=take(16,0xd0,n+1<count?10:18,[0xd0,0xf8]);
    if(b.branch?.target!==q+10||b.branch?.taken!==(n+1<count)||b.x!==out)throw Error('loop');
   }
   const jump=take(18,0x4c,0,[0x4c,q&255,q>>8]);if(jump.x!==out||jump.y!==ip+2)throw Error('index');ip+=2;
  }
 }catch{return null;}
 return null;
}
/* Strict three-byte records ending with FF at the first field. */
function detectRecords(steps,start,prgBytes){
 const init=steps[start],first=steps[start+1];
 if(!known(init)||!known(first)||!same(init.bytes,[0xa0,0])||first.bytes[0]!==0xb1||first.pcOffset!==init.pcOffset+2||first.pc!==word(init.pc+2)||!connected(init,first))return null;
 const q=first.pc,off=first.pcOffset,ptr=first.bytes[1],src=first.address;
 if(q+25>65535||!src||src.mode!=='izy'||src.kind!=='read'||src.address<0x8000||src.dataOffset==null||src.indexValue!==0||src.node===0)return null;
 const sourceAddress=src.address,sourceOffset=src.dataOffset;let i=start+1,dest=null,y=0;const input=[],expected=[],records=[];
 function take(at,bytes,nextAt){
  const s=steps[i];if(!known(s)||!connected(steps[i-1],s)||s.pc!==q+at||s.pcOffset!==off+at||!same(s.bytes,bytes)||s.nextPC!==q+nextAt||s.y!==y)throw Error('shape');i++;return s;
 }
 function read(at,nextAt){
  const s=take(at,[0xb1,ptr],nextAt),a=s.address;
  if(!a||a.node===0||a.kind!=='read'||a.base!==sourceAddress||a.address!==sourceAddress+y||a.dataOffset!==sourceOffset+y||a.dataOffset>=prgBytes||a.indexValue!==y||a.pointerReads.length!==2||a.pointerReads[0].address!==ptr||a.pointerReads[1].address!==byte(ptr+1))throw Error('source');
  input.push(a.value);return a.value;
 }
 function write(at,nextAt,v){
  const b=steps[i]?.bytes;if(!b||b.length!==3||b[0]!==0x99)throw Error('store');if(dest===null)dest=b[1]|(b[2]<<8);
  const s=take(at,[0x99,dest&255,dest>>8],nextAt),a=s.address;
  if(!a||a.node===0||a.kind!=='write'||dest<0x200||dest+y>=0x800||a.base!==dest||a.address!==dest+y||a.indexValue!==y||a.value!==v||s.a!==v)throw Error('destination');
  expected.push(v);
 }
 try{
  for(let n=0;n<=64;n++){
   const x=read(0,2);const cmp=take(2,[0xc9,0xff],4);if(cmp.a!==x)throw Error('cmp');
   const br=take(4,[0xf0,0x13],x===255?25:6);
   if(br.a!==x||br.branch?.taken!==(x===255)||br.branch?.target!==q+25)throw Error('branch');
   if(x===255){const next=steps[i];if(!records.length||!known(next)||!connected(br,next)||next.pcOffset!==off+25||next.y!==y)throw Error('incomplete');return {kind:'records-ff3',pc:q,pcOffset:off,sourceAddress,sourceOffset,destAddress:dest,count:expected.length,input,expected,records,encodedBytes:input.length,firstSequence:first.sequence,lastSequence:br.sequence,frame:first.frame,lastFrame:br.frame,exitPC:next.pc,pointerAddress:ptr};}
   if(n===64)throw Error('limit');
   const base=y;write(6,9,x);take(9,[0xc8],10);y++;
   const yy=read(10,12);write(12,15,yy);take(15,[0xc8],16);y++;
   const type=read(16,18);write(18,21,type);take(21,[0xc8],22);y++;
   take(22,[0x4c,q&255,q>>8],0);records.push({inputOffset:sourceOffset+base,x,y:yy,type});
  }
 }catch{return null;}
 return null;
}
export function recognize(report){
 const steps=report.control.steps||[],{calls,rejected,dropped,open}=recoverCalls(steps),kernels=[];let omitted=0;
 function add(k){if(kernels.length>=MAX_KERNELS){omitted++;return;}const call=calls.filter(c=>c.startSequence<=k.firstSequence&&c.endSequence>=k.lastSequence).sort((a,b)=>b.startSequence-a.startSequence)[0];kernels.push({...k,call:call?{entryPC:call.entryPC,entryOffset:call.entryOffset,callerPC:call.callerPC}:null});}
 for(let i=0;i<steps.length-2;i++){
  const a=steps[i];if(a.bytes[1]!==0)continue;
  const k=a.bytes[0]===0xa2?detectRle(steps,i,report.prgBytes):a.bytes[0]===0xa0?detectRecords(steps,i,report.prgBytes):null;if(k)add(k);
 }
 // Copy proofs were validated by 0.19; independently recover the actual byte
 // pairs by sequence and verify contiguous input/output ranges.
 for(const c of report.control.copies){
  const events=report.control.addresses.filter(a=>a.sequence>=c.firstSequence&&a.sequence<=c.lastSequence),read=events.filter(a=>a.kind==='read'),write=events.filter(a=>a.kind==='write');
  if(read.length!==c.count||write.length!==c.count||read.some((a,i)=>a.dataOffset!==c.sourceOffset+i||a.address!==c.sourceAddress+i||write[i].address!==c.destAddress+i||write[i].value!==a.value||a.sequence>=write[i].sequence))continue;
  add({kind:'copy',pc:c.pc,pcOffset:c.pcOffset,sourceAddress:c.sourceAddress,sourceOffset:c.sourceOffset,destAddress:c.destAddress,count:c.count,input:read.map(a=>a.value),expected:write.map(a=>a.value),encodedBytes:c.count,firstSequence:c.firstSequence,lastSequence:c.lastSequence,frame:c.firstFrame,lastFrame:c.lastFrame,index:c.index});
 }
 kernels.sort((a,b)=>a.firstSequence-b.firstSequence);
 return {schema:'nes-vga-native-recovery-v1',romSha256:report.romSha256,romName:report.romName,source:report.source,mapper:report.mapper,prgBytes:report.prgBytes,recordedFrames:report.recordedFrames,requestedFrames:report.requestedFrames,instructions:report.instructions,traceSteps:steps.length,droppedSteps:report.control.droppedSteps||0,interrupted:report.interrupted,loss:report.loss,droppedAddresses:report.control.droppedAddresses,droppedCopies:report.control.droppedCopies,unverifiedAddresses:report.control.unverifiedAddresses,stopReason:report.stopReason,kernels,calls,rejectedCalls:rejected,droppedCalls:dropped,openCalls:open,omittedKernels:omitted,
 limitations:['Strict observed RLE count/value/zero, three-byte FF-terminated records and indexed-copy idioms only.','JSR/RTS pairing and RAM reads before writes are observed candidates, not inferred function signatures; nested calls included.','No implicit control dependence, complete routine reconstruction, flags/timing/I/O or general decompilation.','Bounds: 20000 recorded steps, 128 kernels, 256 calls, underlying flow/address caps; truncated paths are not proved.']};
}
export function makeTranslator({S,A,Demo}){
 const C=makeFlow({S,A,Demo});
 return {demo:C.demo,capture:async options=>recognize(await C.capture({...options,controlFlow:true,routineTrace:true}))};
}
