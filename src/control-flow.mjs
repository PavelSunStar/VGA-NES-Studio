/* MIT — runtime address evidence and bounded control-flow observations.
 * Address and condition dependencies are kept separate from data values.
 * No speculative reads of the emulated CPU bus.
 */
export const MAX_ADDRESSES=12000,MAX_EDGES=2048,MAX_LOOPS=512,MAX_COPIES=128,MAX_STEPS=20000;
const DATA_READ=new Set(['LDA','LDX','LDY','ADC','SBC','AND','ORA','EOR','CMP','CPX','CPY','BIT']);
const DATA_WRITE=new Set(['STA','STX','STY']);
const RMW=new Set(['ASL','LSR','ROL','ROR','INC','DEC']);
const BRANCH={BCC:['C',0,1],BCS:['C',1,1],BEQ:['Z',1,2],BNE:['Z',0,2],BMI:['N',1,128],BPL:['N',0,128],BVC:['V',0,64],BVS:['V',1,64]};
const byte=(n)=>n&255,word=(n)=>n&65535,relative=(pc,v)=>word(pc+2+(v<128?v:v-256));
const hex=(n,w=4)=>n.toString(16).toUpperCase().padStart(w,'0');
const check=(ok,m)=>{if(!ok)throw Error(m);};
function consecutive(r,next){return word(r.pc+r.bytes.length)===next.pc&&r.pcOffset!=null&&next.pcOffset===r.pcOffset+r.bytes.length;}
function knownCode(s){return s.pcOffset!=null&&s.byteOffsets.length===s.bytes.length&&s.byteOffsets.every((n,i)=>n===s.pcOffset+i);}
function signature(s){return s.pc+':'+s.pcOffset+':'+s.bytes.join(',');}
/* Derive, then verify against actual effective accesses. Pointer reads are
 * identified by the documented bus sequence of this pinned JSNES core. */
export function decodeAddress(r,info,reads,stores){
 if(r.interrupt||!info?.official||r.bytes.length!==info.size)return null;
 const m=info.mnemonic,mode=info.mode,b=r.bytes[1],abs=b|(r.bytes[2]<<8);
 let kind=DATA_READ.has(m)?'read':DATA_WRITE.has(m)?'write':RMW.has(m)&&mode!=='acc'?'rmw':m==='JMP'&&mode==='ind'?'jump':null;
 if(!kind)return null;
 let base=null,index=null,indexValue=null,pointer=null,pointerReads=[],address=null;
 const ix=k=>{index=k;indexValue=k==='X'?r.x:r.y;return indexValue;};
 const ptr=(lo,hi,start)=>{
  const a=reads[start],z=reads[start+1];if(!a||!z||a.address!==lo||z.address!==hi)return false;
  pointer=lo;pointerReads=[a,z];base=a.value|(z.value<<8);return true;
 };
 switch(mode){
  case 'zp':base=b;address=b;break;
  case 'zpx':base=b;address=byte(b+ix('X'));break;
  case 'zpy':base=b;address=byte(b+ix('Y'));break;
  case 'abs':base=abs;address=abs;break;
  case 'abx':base=abs;address=word(abs+ix('X'));break;
  case 'aby':base=abs;address=word(abs+ix('Y'));break;
  case 'izx':{const p=byte(b+ix('X'));if(!ptr(p,byte(p+1),1))return null;address=base;break;}
  case 'izy':if(!ptr(b,byte(b+1),0))return null;address=word(base+ix('Y'));break;
  case 'ind':if(kind!=='jump'||!ptr(abs,(abs&0xff00)|byte(abs+1),0))return null;address=base;break;
  default:return null;
 }
 let value=null,dataOffset=null,readValue=null;
 if(kind==='jump'){if(r.nextPC!==address)return null;}
 else if(kind==='read'){
  const a=reads.at(-1);if(!a||a.address!==address)return null;value=a.value;readValue=a.value;dataOffset=a.offset??null;
 }else if(kind==='write'){
  const a=stores.at(-1);if(stores.length!==1||!a||a.address!==address)return null;value=a.value;
 }else{
  const a=reads.at(-1),w=stores.at(-1);
  if(!a||a.address!==address||!w||stores.length!==2||stores.some(s=>s.address!==address)||stores[0].value!==a.value)return null;
  value=w.value;readValue=a.value;dataOffset=a.offset??null;
 }
 return {kind,mode,address,base,index,indexValue,pointer,pointerReads,readValue,pageCross:(mode==='abx'||mode==='aby'||mode==='izy')&&(base&0xff00)!==(address&0xff00),value,dataOffset};
}
function eligible(r,info){return !!info?.official&&((DATA_READ.has(r.mnemonic)||DATA_WRITE.has(r.mnemonic)||RMW.has(r.mnemonic))&&['zp','abs','zpx','zpy','abx','aby','izx','izy'].includes(info.mode)||r.mnemonic==='JMP'&&info.mode==='ind');}
export class ControlRecorder {
 constructor({recordSteps=false}={}){this.steps=recordSteps?[]:null;this.droppedSteps=0;this.addresses=[];this.edges=new Map();this.loops=new Map();this.copies=[];this.history=[];this.candidate=null;this.pending=null;this.droppedAddresses=0;this.droppedEdges=0;this.droppedLoops=0;this.droppedCopies=0;this.unverifiedAddresses=0;this.excludedInterrupts=0;}
 edge(e,next){
  const toOffset=next&&next.pc===e.nextPC?next.physicalOffset:null;
  const key=[e.pc,e.pcOffset,e.op,e.nextPC,toOffset,e.taken].join(':');
  let x=this.edges.get(key);
  if(!x){
   if(this.edges.size>=MAX_EDGES){this.droppedEdges++;return;}
   x={...e,toOffset,count:0,firstFrame:e.frame,lastFrame:e.frame};this.edges.set(key,x);
  }
  x.count++;x.lastFrame=e.frame;x.node=e.node;
 }
 observe(r,info,reads,stores,{frame,sequence,get,operand,root,add}){
  if(this.pending){this.edge(this.pending,r);this.pending=null;}
  if(r.interrupt){this.excludedInterrupts++;this.history=[];this.candidate=null;return;}
  const pc=r.pc,pcOffset=r.physicalOffset,op=r.mnemonic;
  let addressEvent=null;
  if(eligible(r,info)){
   const a=decodeAddress(r,info,reads,stores);
   if(!a)this.unverifiedAddresses++;
   else if(this.addresses.length>=MAX_ADDRESSES)this.droppedAddresses++;
   else{
    const deps=[];
    for(let i=1;i<r.bytes.length;i++){const offset=r.byteOffsets[i]??null,p=word(pc+i);deps.push(offset!==null?root('address-byte',r.bytes[i],p,offset):p<0x2000?operand({address:p,value:r.bytes[i],offset:null}):0);}
    if(a.index)deps.push(get(a.index));
    const pointers=a.pointerReads.map(v=>({...v,node:operand(v)}));deps.push(...pointers.map(p=>p.node));
    const detail={frame,sequence,pc,pcOffset,op,mode:a.mode,address:a.address};
    const node=add('address',a.address,deps,detail);
    addressEvent={...detail,...a,pointerReads:pointers,node};
    this.addresses.push(addressEvent);
   }
  }
  let b=null;
  if(info?.official&&BRANCH[op]&&r.bytes.length===2){
   const [flag,want,mask]=BRANCH[op],value=+(!!(r.p&mask)),taken=value===want,target=relative(pc,r.bytes[1]),expected=taken?target:word(pc+2);
   if(r.nextPC===expected){b={frame,pc,pcOffset,op,flag,value,node:get(flag),taken,target,nextPC:r.nextPC};this.pending=b;
    if(target<pc){
     const key=[pc,pcOffset,target,r.bytes[1]].join(':');let loop=this.loops.get(key);
     if(!loop&&this.loops.size<MAX_LOOPS){loop={pc,pcOffset,target,op,taken:0,exits:0,open:0,minVisits:null,maxVisits:0,firstFrame:frame,lastFrame:frame,node:b.node};this.loops.set(key,loop);}
     if(loop){
      loop.lastFrame=frame;loop.node=b.node;
      if(taken){loop.taken++;loop.open++;}
      else{const visits=loop.open+1;loop.exits++;loop.minVisits=loop.minVisits===null?visits:Math.min(loop.minVisits,visits);loop.maxVisits=Math.max(loop.maxVisits,visits);loop.open=0;}
     }else this.droppedLoops++;
    }
   }
  }else if(info?.official&&['JMP','JSR','RTS','RTI'].includes(op)){
   this.pending={frame,pc,pcOffset,op,nextPC:r.nextPC,taken:null,target:r.nextPC,node:addressEvent?.node??0};
  }
  const step={frame,sequence,pc,pcOffset,op,mode:info?.mode,bytes:r.bytes.slice(),byteOffsets:r.byteOffsets.slice(),a:r.a,x:r.x,y:r.y,sp:r.sp,official:!!info?.official,nextPC:r.nextPC,address:addressEvent,branch:b};
  if(this.steps){if(this.steps.length<MAX_STEPS)this.steps.push(step);else this.droppedSteps++;}
  this.history.push(step);if(this.history.length>6)this.history.shift();
  if(b?.op==='BNE')this.copyStep();
 }
 copyStep(){
  const h=this.history,body=h.slice(-5);
  if(body.length!==5){this.candidate=null;return;}
  const [ld,st,inc,cmp,br]=body,idx=inc.op==='INX'?'X':inc.op==='INY'?'Y':null,k=idx?.toLowerCase();
  const allowed=idx==='X'?['abx']:['aby','izy'],count=cmp.bytes[1],i=ld[k],a=ld.address,z=st.address;
  const valid=idx&&ld.op==='LDA'&&st.op==='STA'&&allowed.includes(ld.mode)&&allowed.includes(st.mode)&&cmp.op==='CP'+idx&&cmp.mode==='imm'&&count>0&&i<count&&st[k]===i&&inc[k]===i&&cmp[k]===i+1&&br[k]===i+1&&
   br.branch.target===ld.pc&&br.branch.taken===(i+1<count)&&body.every(knownCode)&&body.slice(1).every((s,j)=>consecutive(body[j],s)&&s.sequence===body[j].sequence+1)&&
   a?.kind==='read'&&z?.kind==='write'&&a.node!==0&&z.node!==0&&a.address>=0x8000&&a.dataOffset!=null&&z.address<0x800&&a.value===z.value&&st.a===a.value;
  if(!valid){this.candidate=null;return;}
  const sig=body.map(signature).join('|');
  if(i===0){
   const init=h.length===6?h[0]:null;
   if(!init||init.op!=='LD'+idx||init.mode!=='imm'||init.bytes[1]!==0||!knownCode(init)||!consecutive(init,ld)||init.sequence+1!==ld.sequence){this.candidate=null;return;}
   this.candidate={sig,pc:ld.pc,pcOffset:ld.pcOffset,branchPC:br.pc,index:idx,count,sourceAddress:a.address,sourceOffset:a.dataOffset,destAddress:z.address,firstFrame:ld.frame,firstSequence:ld.sequence,lastSequence:ld.sequence-1,iterations:0,mode:ld.mode+' → '+st.mode,sourceNode:a.node,destNode:z.node,values:[]};
  }
  const c=this.candidate;
  if(!c||c.sig!==sig||c.count!==count||i!==c.iterations||ld.sequence!==c.lastSequence+1||a.address!==c.sourceAddress+i||a.dataOffset!==c.sourceOffset+i||z.address!==c.destAddress+i){this.candidate=null;return;}
  c.values.push(a.value);c.iterations++;c.lastSequence=br.sequence;
  if(!br.branch.taken){
   if(c.iterations===c.count){if(this.copies.length<MAX_COPIES){const {sig,values,...meta}=c;this.copies.push({...meta,lastFrame:br.frame,verifiedBytes:values.length});}else this.droppedCopies++;}
   this.candidate=null;
  }
 }
 finish(){
  if(this.pending){this.edge(this.pending,null);this.pending=null;}
  return {...(this.steps?{steps:this.steps,droppedSteps:this.droppedSteps}:{}),addresses:this.addresses,edges:[...this.edges.values()].sort((a,b)=>b.count-a.count),loops:[...this.loops.values()].sort((a,b)=>b.taken-a.taken),copies:this.copies,partialCopy:this.candidate?{pc:this.candidate.pc,observed:this.candidate.iterations,expected:this.candidate.count}:null,droppedAddresses:this.droppedAddresses,droppedEdges:this.droppedEdges,droppedLoops:this.droppedLoops,droppedCopies:this.droppedCopies,unverifiedAddresses:this.unverifiedAddresses,excludedInterrupts:this.excludedInterrupts};
 }
}
export function findAddressUses(report,offset){
 check(Number.isInteger(offset)&&offset>=0&&offset<report.prgBytes,'PRG offset вне ROM');
 const hit=new Uint8Array(report.nodes.length),roots=[];
 for(const n of report.nodes){
  if(['address-byte','prg','immediate'].includes(n.kind)&&n.offset===offset){hit[n.id]=1;roots.push(n.id);}
  else if(n.parents.some(p=>hit[p]))hit[n.id]=1;
 }
 return {offset,roots,addresses:report.control.addresses.filter(a=>hit[a.node]),branches:report.branches.filter(b=>hit[b.node])};
}
/* Export only the verified counted-copy shape, not an arbitrary function.
 * Caller supplies source bytes and a non-overlapping destination. */
export function copyHeader(report,index){
 check(Number.isInteger(index)&&index>=0&&index<report.control.copies.length,'Выберите подтверждённый цикл');
 const c=report.control.copies[index];
 check(c.count===c.verifiedBytes&&c.count>0&&c.count<=255&&c.destAddress+c.count<=2048&&c.sourceOffset+c.count<=report.prgBytes,'Неполная проверка цикла');
 return [
 '#pragma once','#include <stdint.h>','#include <stddef.h>','',
 '// Observed copy loop, not a general NES CPU translation.',
 '// ROM SHA-256: '+report.romSha256,
 '// CPU $'+hex(c.pc)+' / PRG +$'+hex(c.pcOffset,6)+'; source PRG +$'+hex(c.sourceOffset,6)+'; RAM $'+hex(c.destAddress),
 '// Caller supplies source and non-overlapping destination; flags, timing and side effects omitted.',
 'static constexpr size_t recovered_copy_count = '+c.count+';',
 'static inline bool recovered_copy(const uint8_t* src, size_t src_size, uint8_t* dst, size_t dst_size) {',
 '    if (!src || !dst || src_size < recovered_copy_count || dst_size < recovered_copy_count) return false;',
 '    for (size_t i = 0; i < recovered_copy_count; ++i) {',
 '        dst[i] = src[i];',
 '    }',
 '    return true;',
 '}',''
 ].join('\n');
}
