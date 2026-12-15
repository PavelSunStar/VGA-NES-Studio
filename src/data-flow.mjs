/* MIT — bounded, observed value provenance; no extra emulated bus reads. */
import {ControlRecorder} from './control-flow.mjs?v=0.20.0';
import {createCore,supportedMappers} from './nes-preview.mjs?v=0.14.0';
import {DebugSession,hex} from './nes-debugger.mjs?v=0.8.0';
import {sha256} from './runtime-analysis.mjs?v=0.8.0';
import {parseScript,formatScript} from './recovery-core.mjs?v=0.15.0';
export const DEMO_SCRIPT='1 A',MAX_FRAMES=120,MAX_NODES=60000,MAX_WRITES=20000,MAX_BRANCHES=4096;
const PAD=[6,7,0,1,4,5,3,2],BITS={C:1,Z:2,V:64,N:128};
const check=(ok,message)=>{if(!ok)throw Error(message);};
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const branch={BCC:['C',0],BCS:['C',1],BEQ:['Z',1],BNE:['Z',0],BMI:['N',1],BPL:['N',0],BVC:['V',0],BVS:['V',1]};
export function area(a){return a<0x2000?'RAM':a<0x4000||a===0x4014?'PPU':a===0x4016?'PAD':a<=0x4013||a===0x4015||a===0x4017?'APU':a>=0x4020?'CARTRIDGE':'OTHER';}
export function slice(report,id,limit=4000){
 check(int(id,0,report.nodes.length-1)&&int(limit,1,MAX_NODES),'Нет узла / неверный лимит');
 const seen=new Set(),queue=[id];while(queue.length&&seen.size<limit){const n=queue.pop();if(seen.has(n))continue;seen.add(n);queue.push(...report.nodes[n].parents);}
 const nodes=[...seen].sort((a,b)=>a-b).map(i=>report.nodes[i]);
 return {node:id,nodes,roots:nodes.filter(n=>n.parents.length===0),truncated:queue.some(n=>!seen.has(n))};
}
export function forward(report,offset){
 check(int(offset,0,report.prgBytes-1),'PRG offset вне ROM');const hit=new Uint8Array(report.nodes.length),roots=[];
 for(const n of report.nodes){if((n.kind==='prg'||n.kind==='immediate')&&n.offset===offset){hit[n.id]=1;roots.push(n.id);}else if(n.parents.some(p=>hit[p]))hit[n.id]=1;}
 return {offset,roots,writes:report.writes.filter(w=>hit[w.node]),branches:report.branches.filter(b=>hit[b.node])};
}
export function makeFlow({S,A,Demo}){
 function demo(){return {p:Demo.project(S),bytes:Demo.rom()};}
 async function capture({bytes,romName='',source='original',segments=parseScript(DEMO_SCRIPT),cancel=()=>false,onProgress=()=>{},nodeLimit=MAX_NODES,controlFlow=false,routineTrace=false}){
  check(bytes instanceof Uint8Array,'Откройте ROM');check(int(nodeLimit,2,MAX_NODES),'Некорректный лимит узлов');
  check(Array.isArray(segments)&&segments.every(s=>s&&int(s.frames,1,MAX_FRAMES)&&int(s.mask,0,255)),'Некорректный сценарий: до 120 кадров');
  segments=parseScript(formatScript(segments));const total=segments.reduce((n,s)=>n+s.frames,0);check(total<=MAX_FRAMES,'Максимум 120 кадров');
  const image=bytes.slice(),rom=S.readRom(image);check(supportedMappers.includes(rom.mapper)&&(image[7]&3)===0,'Mapper / консоль не поддерживается ядром');
  const hash=await sha256(image),nes=createCore(image,{onFrame:()=>{},onAudioSample:()=>{}}),cpu=nes.cpu,d=new DebugSession(nes,{opcodes:A.OPCODES});d.setEnabled(true);
  const control=controlFlow||routineTrace?new ControlRecorder({recordSteps:routineTrace}):null;
  const nodes=[{id:0,kind:'unknown',value:null,parents:[]}],writes=[],branches=[],roots=new Map(),ram=new Int32Array(2048).fill(-1);
  const reg={A:0,X:0,Y:0,SP:0,C:0,Z:0,N:0,V:0},cpuReg={A:'REG_ACC',X:'REG_X',Y:'REG_Y',SP:'REG_SP'};
  let frame=1,recordedFrames=0,instructions=0,unsupported=0,interrupted=0,loss=0,droppedWrites=0,droppedBranches=0,stopReason='complete',fetching=false,reads=[],stores=[],r=null;
  const add=(kind,value,parents=[],extra={})=>{
   if(nodes.length>=nodeLimit){loss++;return 0;}
   const id=nodes.length;nodes.push({id,kind,value,parents:[...new Set(parents)],...extra});return id;
  };
  const at=()=>({frame,pc:r.pc,pcOffset:r.physicalOffset,op:r.mnemonic});
  const root=(kind,value,address,offset=null)=>{
   const key=offset===null?null:kind+':'+offset+':'+value;
   if(key!==null&&roots.has(key))return roots.get(key);
   const id=add(kind,value,[],{address,offset,...at()});if(key!==null&&id)roots.set(key,id);return id;
  };
  const operand=access=>{
   if(!access)return 0;
   const {address,value,offset}=access;
   if(address<0x2000){
    const a=address&2047;let n=ram[a];
    if(n===-1){n=root('ram-initial',value,a);ram[a]=n;}
    else if(n&&nodes[n].value!==value){ram[a]=n=0;}
    return n;
   }
   return root(address>=0x8000?(offset===null?'prg-unmapped':'prg'):address===0x4016||address===0x4017?'input':'external',value,address,offset);
  };
  const data=info=>info.mode==='imm'&&r.byteOffsets[1]!=null?root('immediate',r.bytes[1],(r.pc+1)&65535,r.byteOffsets[1]):operand(reads.at(-1));
  const post=k=>k in BITS?+(!!(cpu.getStatus()&BITS[k])):cpu[cpuReg[k]];
  const prior=k=>k in BITS?+(!!(r.p&BITS[k])):r[{A:'a',X:'x',Y:'y',SP:'sp'}[k]];
  const get=k=>{if(reg[k]&&nodes[reg[k]].value!==prior(k))reg[k]=0;return reg[k];};
  const set=(k,parents)=>reg[k]=add(k in BITS?'flag':'register',post(k),parents,{target:k,...at()});
  const nz=n=>{set('N',[n]);set('Z',[n]);};
  function store(w,parents,phase='write'){
   const a=w.address<0x2000?w.address&2047:w.address<0x4000?0x2000+(w.address&7):w.address;
   const n=add('write',w.value,parents,{address:a,busAddress:w.address,phase,...at()});
   if(a<2048)ram[a]=n;
   if(writes.length<MAX_WRITES)writes.push({node:n,frame,pc:r.pc,pcOffset:r.physicalOffset,op:r.mnemonic,address:a,busAddress:w.address,value:w.value,area:area(w.address),phase});
   else droppedWrites++;
   return n;
  }
  const invalidate=()=>{for(const k of Object.keys(reg))reg[k]=0;};
  const exec=d.execute.bind(d),fetch=cpu._fetch,read=cpu.read,write=cpu.write;
  cpu._fetch=function(){fetching=true;try{return fetch.call(this);}finally{fetching=false;}};
  cpu.read=function(address){const track=d.capture&&!fetching,o=track?d.physical(address):null,v=read.call(this,address);if(track)reads.push({address,value:v&255,offset:address>=0x8000?d.checkedOffset(o,v):null});return v;};
  cpu.write=function(address,value){if(d.capture)stores.push({address,value:value&255});return write.call(this,address,value);};
  d.execute=function(){
   reads=[];stores=[];d.lastInstruction=null;const done=exec();r=d.lastInstruction;if(!r)return done;instructions++;
   if(nodes.length>=nodeLimit){loss++;droppedWrites+=stores.length;if(branch[r.mnemonic])droppedBranches++;return done;}
   const info=A.OPCODES[r.opcode],m=r.mnemonic;let handledStores=false;
   if(control)control.observe(r,info,reads,stores,{frame,sequence:instructions,get,operand,root,add});
   if(r.interrupt){interrupted++;invalidate();}
   else if(!info?.official){unsupported++;invalidate();}
   else if(['LDA','LDX','LDY'].includes(m)){nz(set(m[2],[data(info)]));}
   else if(['STA','STX','STY','PHA'].includes(m)){
    const n=get(m==='PHA'?'A':m[2]);for(const w of stores)store(w,[n]);handledStores=true;if(m==='PHA')set('SP',[get('SP')]);
   }
   else if(m==='PLA'){const n=data(info);nz(set('A',[n]));set('SP',[get('SP')]);}
   else if(['TAX','TAY','TXA','TYA','TSX','TXS'].includes(m)){
    const from=m[1]==='S'?'SP':m[1],to=m[2]==='S'?'SP':m[2],n=set(to,[get(from)]);if(to!=='SP')nz(n);
   }
   else if(['ADC','SBC','AND','ORA','EOR'].includes(m)){
    const deps=[get('A'),data(info)];if(m==='ADC'||m==='SBC')deps.push(get('C'));
    nz(set('A',deps));if(deps.length===3){set('C',deps);set('V',deps);}
   }
   else if(['CMP','CPX','CPY','BIT'].includes(m)){
    const n=data(info),deps=[get(m==='CPX'?'X':m==='CPY'?'Y':'A'),n];set('Z',deps);
    if(m==='BIT'){set('N',[n]);set('V',[n]);}else{set('N',deps);set('C',deps);}
   }
   else if(['INX','INY','DEX','DEY'].includes(m)){const k=m[2];nz(set(k,[get(k)]));}
   else if(['ASL','LSR','ROL','ROR','INC','DEC'].includes(m)){
    const acc=info.mode==='acc',old=acc?get('A'):data(info),deps=[old];
    if(m==='ROL'||m==='ROR')deps.push(get('C'));
    let n=0;
    if(acc)n=set('A',deps);
    else{for(let i=0;i<stores.length;i++){const final=i===stores.length-1;n=store(stores[i],final?deps:[old],final?'write':'rmw-dummy');}handledStores=true;}
    nz(n);if(!['INC','DEC'].includes(m))set('C',[old]);
   }
   else if(['CLC','SEC','CLV'].includes(m)){const k=m==='CLV'?'V':'C';reg[k]=add('constant',post(k),[],{target:k,...at()});}
   else if(branch[m]){
    const [k,v]=branch[m],node=get(k);
    if(branches.length<MAX_BRANCHES)branches.push({frame,pc:r.pc,pcOffset:r.physicalOffset,op:m,flag:k,value:prior(k),node,taken:prior(k)===v,nextPC:r.nextPC});else droppedBranches++;
   }
   else if(['NOP','JMP','CLI','SEI','CLD','SED'].includes(m)){}
   else if(['JSR','RTS','PHP','PLP','RTI'].includes(m)){reg.SP=0;if(m==='PLP'||m==='RTI')for(const k of Object.keys(BITS))reg[k]=0;unsupported++;}
   else{unsupported++;invalidate();}
   if(!handledStores)for(const w of stores)store(w,[0]);
   return done;
  };
  const cancelled=()=>check(!cancel(),'Запись отменена');cancelled();
  outer:for(const seg of segments){
   for(let i=0;i<8;i++)if(seg.mask&(1<<i))nes.buttonDown(1,PAD[i]);else nes.buttonUp(1,PAD[i]);
   for(let i=0;i<seg.frames;i++){
    cancelled();const result=d.runFrame();check(result.completed,'Лимит инструкций / остановка ядра');recordedFrames++;onProgress(frame,total);frame++;
    if(nodes.length>=nodeLimit){stopReason='node-limit';break outer;}
    if(frame%2===0){await new Promise(resolve=>setTimeout(resolve,0));cancelled();}
   }
  }
  cancelled();return {schema:control?'nes-vga-control-address-v1':'nes-vga-value-flow-v1',...(control?{control:control.finish()}:{}),romSha256:hash,romName,source,mapper:rom.mapper,prgBytes:rom.prgBytes,segments,requestedFrames:total,recordedFrames,stopReason,instructions,unsupported,interrupted,loss,droppedWrites,droppedBranches,nodes,writes,branches,
  limitations:[control?'Observed address and condition evidence, separate from value provenance; no general implicit control-dependence inference.':'Observed value dependencies only, not address-selection or control dependencies.','Initial RAM, external I/O and unmapped PRG are roots, not verified ROM data.','Unsupported opcodes and interrupt/stack effects are conservatively unknown; PPU/APU are bus writes, not pixels/samples.',control?'Bounded from reset; DMA transactions, global dominance and unobserved paths excluded; no ROM embedded.':'Bounded from reset; DMA transactions and address/control dependencies excluded; no ROM embedded.']};
 }
 function nameRam(project,report,address,name){
  check(int(address,0,2047)&&typeof name==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name),'Имя C++: латиница, цифры, _, до 64 знаков');
  check(/^[a-f0-9]{64}$/.test(report.romSha256)&&report.writes.some(w=>w.area==='RAM'&&w.address===address),'Нет наблюдаемой записи RAM');
  const logic={...(project.logic||{})},h=report.romSha256;check(logic[h]||Object.keys(logic).length<8,'Максимум 8 ROM-контекстов');
  const context=logic[h]||{ram:{},functions:{}};logic[h]={...context,ram:{...context.ram,[hex(address)]:name}};S.validate({...project,logic});project.logic=logic;
 }
 return {demo,capture,nameRam};
}
