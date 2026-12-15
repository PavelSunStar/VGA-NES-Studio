/* NES VGA Studio 0.4: static mapper snapshots and conservative abstract analysis. */
(function(root,factory){
const api=factory(typeof module==='object'&&module.exports?require('./rom-analyzer.js'):root.NESAnalyzer);
if(typeof module==='object'&&module.exports)module.exports=api;else root.NESAnalysisPro=api;
})(typeof globalThis==='object'?globalThis:this,function(A){
'use strict';
const names={0:'NROM',1:'MMC1',2:'UxROM',3:'CNROM',4:'MMC3',7:'AxROM',66:'GxROM'};
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const h=(v,w=4)=>A.hex(v,w);
const fail=m=>{throw Error(m);};
function describe(rom){
 if(!rom)return {ok:false,reason:'No ROM'};
 const m=rom.mapper,name=names[m]||'Unknown mapper',k=rom.prgBytes/1024;
 const expected=m===0||m===3?[16,32].includes(k):m===1||m===2?k>=32&&k<=256&&k%16===0:m===4?k>=32&&k<=512&&k%8===0:m===7?k>=32&&k<=256&&k%32===0:m===66?k>=32&&k<=128&&k%32===0:false;
 // For iNES, submapper is not encoded. For NES2 keep scope to common compatible boards.
 const powerOfTwo=k>0&&Number.isInteger(k)&&((k&(k-1))===0);
 const sub=rom.submapper===0||[2,3,7,66].includes(m)&&[1,2].includes(rom.submapper);
 if(!expected||!powerOfTwo||!sub||rom.consoleType!==0)return {ok:false,name,reason:'Unsupported mapper, submapper, PRG size or console variant'};
 const specs=m===1?[{id:'mode',title:'PRG mode',values:[0,2,3],labels:['32 KiB','Fixed first','Fixed last']},{id:'bank',title:'PRG bank (16 KiB)',max:k/16-1}]:m===2?[{id:'bank',title:'PRG bank (16 KiB)',max:k/16-1}]:m===4?[{id:'mode',title:'PRG mode',values:[0,1],labels:['R6 at $8000','R6 at $C000']},{id:'r6',title:'R6 bank (8 KiB)',max:k/8-1},{id:'r7',title:'R7 bank (8 KiB)',max:k/8-1}]:m===7||m===66?[{id:'bank',title:'PRG bank (32 KiB)',max:k/32-1}]:[];
 return {ok:true,name,specs,bankSize:m===4?8192:m===7||m===66?32768:16384,switchesPrg:[1,2,4,7,66].includes(m)};
}
function defaults(rom){const d=describe(rom);if(!d.ok)return {};return rom.mapper===1?{mode:3,bank:0}:rom.mapper===4?{mode:0,r6:0,r7:1}:d.specs.length?{bank:0}:{};}
function snapshot(rom,config=defaults(rom)){
 const d=describe(rom);if(!d.ok)fail(d.reason);const m=rom.mapper,b=d.bankSize,n=rom.prgBytes/b;
 for(const s of d.specs)if(s.values?!s.values.includes(config[s.id]):!int(config[s.id],0,s.max))fail('Invalid '+s.title);
 let banks;
 if(m===0||m===3)banks=n===1?[0,0]:[0,1];
 else if(m===1){const k=config.bank; if(config.mode===0){const even=k&~1;if(even+1>=n)fail('32 KiB pair exceeds ROM');banks=[even,even+1];}else banks=config.mode===2?[0,k]:[k,n-1];}
 else if(m===2)banks=[config.bank,n-1];
 else if(m===4)banks=config.mode===0?[config.r6,config.r7,n-2,n-1]:[n-2,config.r7,config.r6,n-1];
 else banks=[config.bank];
 const windows=banks.map((bank,i)=>({start:0x8000+i*b,size:b,offset:bank*b,bank}));
 return {...rom,supported:true,windows,snapshotConfig:{...config},snapshotName:d.name,switchesPrg:d.switchesPrg};
}
function writeCandidate(i){
 if(i.error||!['STA','STX','STY','ASL','LSR','ROL','ROR','INC','DEC','SAX','SLO','RLA','SRE','RRA','DCP','ISC','AHX','TAS','SHX','SHY'].includes(i.mnemonic)||i.mode==='acc')return false;
 if(i.category==='unstable'||['izx','izy'].includes(i.mode))return true;
 if(['abs','abx','aby'].includes(i.mode))return i.operand>=0x8000||(['abx','aby'].includes(i.mode)&&i.operand>=0x7f01);
 return false;
}
function mapperRegister(m,addr){
 if(addr===null||addr<0x8000)return 'Possible mapper write / unknown target';
 if(m===1)return ['MMC1 control / serial','MMC1 CHR0 / serial','MMC1 CHR1 / serial','MMC1 PRG / serial'][(addr-0x8000)>>13];
 if(m===2)return 'UxROM PRG bank select (bus conflict possible)';
 if(m===3)return 'CNROM CHR bank select';
 if(m===4)return ['MMC3 bank select / mode','MMC3 bank data','MMC3 mirroring','MMC3 RAM protect','MMC3 IRQ latch','MMC3 IRQ reload','MMC3 IRQ disable','MMC3 IRQ enable'][(((addr-0x8000)>>13)*2)+(addr&1)];
 if(m===7)return 'AxROM PRG bank / nametable';
 if(m===66)return 'GxROM PRG / CHR bank';
 return 'Cartridge write';
}
// Null means unknown, including initial RAM/register state. Only facts shared by all observed paths survive merges.
const unknown=()=>({a:null,x:null,y:null,c:null,z:null,n:null,v:null,zp:{}});
const clone=s=>({...s,zp:{...s.zp}});
const keys=['a','x','y','c','z','n','v'];
function merge(a,b){if(!a)return clone(b);const m=unknown();for(const k of keys)m[k]=a[k]===b[k]?a[k]:null;for(const k of Object.keys(a.zp))if(a.zp[k]===b.zp[k])m.zp[k]=a.zp[k];return m;}
function same(a,b){return !!a&&keys.every(k=>a[k]===b[k])&&Object.keys(a.zp).length===Object.keys(b.zp).length&&Object.keys(a.zp).every(k=>a.zp[k]===b.zp[k]);}
function ramKey(a){return a!==null&&a<0x2000&&(a&0x7ff)<256?a&255:null;}
function ramRead(s,a){const z=ramKey(a);return z===null?null:s.zp[z]??null;}
function byteAt(rom,s,a){if(a===null)return null;return a>=0x8000?A.peek(rom,a):ramRead(s,a);}
function indirect(rom,s,a,wrap){if(a===null)return null;const lo=byteAt(rom,s,a),hi=byteAt(rom,s,wrap==='zp'?(a+1)&255:(a&0xff00)|((a+1)&255));return lo===null||hi===null?null:lo|(hi<<8);}
function address(rom,s,i){const o=i.operand;switch(i.mode){case 'zp':case 'abs':return o;case 'zpx':return s.x===null?null:(o+s.x)&255;case 'zpy':return s.y===null?null:(o+s.y)&255;case 'abx':return s.x===null?null:(o+s.x)&65535;case 'aby':return s.y===null?null:(o+s.y)&65535;case 'izx':return s.x===null?null:indirect(rom,s,(o+s.x)&255,'zp');case 'izy':{const b=indirect(rom,s,o,'zp');return b===null||s.y===null?null:(b+s.y)&65535;}case 'ind':return o;default:return null;}}
function transfer(rom,i,input){
 const s=clone(input),m=i.mnemonic,addr=address(rom,input,i),val=i.mode==='imm'?i.operand:i.mode==='acc'?s.a:byteAt(rom,s,addr);
 const nz=v=>{s.z=v===null?null:Number(v===0);s.n=v===null?null:(v>>7)&1;};
 const store=(a,v)=>{const z=ramKey(a);if(a===null)s.zp={};else if(z!==null){if(v===null)delete s.zp[z];else if(Object.hasOwn(s.zp,z)||Object.keys(s.zp).length<16)s.zp[z]=v;}};
 if(i.error||i.category==='unstable'||i.category==='jam')return unknown();
 if(/^LD[AXY]$/.test(m)){const k=m[2].toLowerCase();s[k]=val;nz(val);}
 else if(m==='LAX'){s.a=s.x=val;nz(val);}
 else if(m==='SAX')store(addr,s.a===null||s.x===null?null:s.a&s.x);
 else if(/^ST[AXY]$/.test(m))store(addr,s[m[2].toLowerCase()]);
 else if(['TAX','TAY','TXA','TYA'].includes(m)){s[m[2].toLowerCase()]=s[m[1].toLowerCase()];nz(s[m[2].toLowerCase()]);}
 else if(m==='TSX'){s.x=null;nz(null);}
 else if(['INX','INY','DEX','DEY'].includes(m)){const k=m[2].toLowerCase();s[k]=s[k]===null?null:(s[k]+(m[0]==='I'?1:-1))&255;nz(s[k]);}
 else if(['AND','ORA','EOR'].includes(m)){s.a=val===null||s.a===null?null:m==='AND'?s.a&val:m==='ORA'?s.a|val:s.a^val;nz(s.a);}
 else if(['ADC','SBC'].includes(m)){const a=s.a,b=val===null?null:m==='ADC'?val:val^255;if(a===null||b===null||s.c===null)s.a=s.c=s.v=null;else{const t=a+b+s.c;s.a=t&255;s.c=Number(t>255);s.v=Number(((~(a^b)&(a^s.a))&128)!==0);}nz(s.a);}
 else if(['CMP','CPX','CPY'].includes(m)){const a=s[m==='CMP'?'a':m==='CPX'?'x':'y'];s.c=a===null||val===null?null:Number(a>=val);nz(a===null||val===null?null:(a-val)&255);}
 else if(m==='BIT'){s.z=val===null||s.a===null?null:Number((val&s.a)===0);s.n=val===null?null:val>>7;s.v=val===null?null:(val>>6)&1;}
 else if(['INC','DEC','ASL','LSR','ROL','ROR'].includes(m)){
  let v=val,c=s.c;if(m==='INC'||m==='DEC')v=v===null?null:(v+(m==='INC'?1:-1))&255;
  else {s.c=v===null?null:m==='ASL'||m==='ROL'?v>>7:v&1;v=v===null||(['ROL','ROR'].includes(m)&&c===null)?null:m==='ASL'?(v<<1)&255:m==='LSR'?v>>1:m==='ROL'?((v<<1)|c)&255:(v>>1)|(c<<7);}
  nz(v);if(i.mode==='acc')s.a=v;else store(addr,v);
 }
 else if(m==='CLC')s.c=0;else if(m==='SEC')s.c=1;else if(m==='CLV')s.v=0;
 else if(m==='PLA'){s.a=null;nz(null);}else if(m==='PLP'||m==='RTI'){s.c=s.z=s.n=s.v=null;}
 else if(m==='BRK'||!i.official&&m!=='NOP'){return unknown();}
 return s;
}
function flow(rom,result){
 const ins=new Map(result.instructions.map(i=>[i.addr,i])),edges=new Map();
 for(const e of result.edges){if(!edges.has(e.from))edges.set(e.from,[]);edges.get(e.from).push(e);}
 const states=new Map(),queue=[],queued=new Set();
 function put(a,s){if(!ins.has(a))return;const prev=states.get(a),next=merge(prev,s);if(!same(prev,next)){states.set(a,next);if(!queued.has(a)){queue.push(a);queued.add(a);}}}
 for(const a of [...Object.values(result.vectors),...result.entries])put(a,unknown());
 let iter=0,limit=Math.max(1000,ins.size*48);
 for(let n=0;n<queue.length&&iter<limit;n++,iter++){
  const pc=queue[n];queued.delete(pc);const i=ins.get(pc),s=states.get(pc),post=transfer(rom,i,s);
  for(const e of edges.get(pc)||[])put(e.to,['return-site','brk-return-site','brk'].includes(e.type)?unknown():post);
 }
 // If bounded worklist does not converge, don't claim partial constants.
 if(queued.size)return {states:new Map(),converged:false};
 return {states,converged:true};
}
// Approximate caller ownership: propagate entry roots along intraprocedural CFG
// (never along call/BRK targets). Keep at most two distinct candidates per PC.
function owners(result){
 const known=new Set(result.instructions.map(i=>i.addr)),edges=new Map(),seen=new Map(),q=[];
 for(const e of result.edges)if(e.type!=='call'&&e.type!=='brk'){if(!edges.has(e.from))edges.set(e.from,[]);edges.get(e.from).push(e.to);}
 for(const f of result.functions)if(known.has(f.address))q.push([f.address,f.address]);
 for(let n=0;n<q.length;n++){const [pc,root]=q[n];if(!known.has(pc))continue;let list=seen.get(pc);if(!list){list=[];seen.set(pc,list);}if(list.includes(root)||list.length>=2)continue;list.push(root);for(const to of edges.get(pc)||[])q.push([to,root]);}
 return seen;
}
const READ=new Set(['ADC','SBC','AND','ORA','EOR','BIT','CMP','CPX','CPY','LDA','LDX','LDY','ASL','LSR','ROL','ROR','INC','DEC','LAX','LAS','NOP','SLO','RLA','SRE','RRA','DCP','ISC']);
function analyze(raw,cfg=defaults(raw),entries=[]){
 const rom=snapshot(raw,cfg),desc=describe(raw);
 const r=A.analyze(rom,{entries,barrier:i=>desc.switchesPrg&&writeCandidate(i)?'Possible PRG mapping change; path stopped. Select a new snapshot and enter the continuation manually.':null});
 r.snapshotOnly=raw.mapper!==0;r.mapper=raw.mapper;r.config={...cfg};r.windows=rom.windows;
 const f=flow(rom,r),owner=owners(r),cls=new Uint8Array(raw.prgBytes),refs=[],writes=[],candidates=[],facts=[],calls=[];
 const mark=(a,bit)=>{const o=A.offset(rom,a);if(o!==null)cls[o]|=bit;return o;};
 for(let a=0xfffa;a<=0xffff;a++)mark(a,4);
 for(const i of r.instructions){if(i.error)continue;for(let x=0;x<i.size;x++)mark(i.addr+x,1);
  const s=f.states.get(i.addr)||unknown(),m=i.mnemonic,a=i.category==='unstable'&&writeCandidate(i)?null:address(rom,s,i);
  if(READ.has(m)&&a!==null&&a>=0x8000&&i.mode!=='ind'&&i.mode!=='acc'&&i.mode!=='imm'){const o=mark(a,2);refs.push({pc:i.addr,address:a,physical:o,value:A.peek(rom,a),kind:'ROM read'});}
  if(m==='JMP'&&i.mode==='ind'){if(i.operand>=0x8000){for(const a of [i.operand,(i.operand&0xff00)|((i.operand+1)&255)]){const o=mark(a,2);refs.push({pc:i.addr,address:a,physical:o,value:A.peek(rom,a),kind:'JMP pointer'});}}
   if(i.resolvedIndirect===null){const target=indirect(rom,s,i.operand,'page');if(target!==null)candidates.push({pc:i.addr,target,reason:'Constant pointer bytes on observed CFG'});}
  }
  if(raw.mapper!==0&&writeCandidate(i)&&(a===null||a>=0x8000)){writes.push({pc:i.addr,address:a,value:['STA','STX','STY'].includes(m)?s[m[2].toLowerCase()]:null,register:mapperRegister(raw.mapper,a),next:i.next,barrier:!!i.barrier});}
  if(m==='JSR')calls.push({pc:i.addr,target:i.target,physical:A.offset(rom,i.target),callerCandidates:owner.get(i.addr)||[]});
  if(keys.some(k=>s[k]!==null)||Object.keys(s.zp).length)facts.push({pc:i.addr,...s});
 }
 const total={code:0,data:0,vectors:0,overlap:0,unknown:0},banks=[];for(let o=0;o<cls.length;o+=desc.bankSize){const end=Math.min(cls.length,o+desc.bankSize),b={bank:o/desc.bankSize,start:o,size:end-o,code:0,data:0,vectors:0,overlap:0,unknown:0};for(let i=o;i<end;i++){const v=cls[i],k=v===0?'unknown':v===1?'code':v===2?'data':v===4?'vectors':'overlap';b[k]++;total[k]++;}banks.push(b);}
 return {result:r,windows:rom.windows,description:desc,classification:total,banks,classes:cls,refs,writes,candidates,facts,calls,converged:f.converged};
}
function synthetic(mapper=2){
 if(mapper===0)return A.demoRom();
 const unit=mapper===4?8192:mapper===7||mapper===66?32768:16384,n=mapper===4?8:mapper===3?2:4,k=unit*n;
 const b=new Uint8Array(16+k+8192);b.set([0x4e,0x45,0x53,0x1a,k/16384,1,(mapper&15)<<4,mapper&0xf0]);b.fill(0xea,16,16+k);
 const routine=[0x20,0x20,0xe0,0xa9,0x30,0x85,0x10,0xa9,0xe0,0x85,0x11,0xad,0x50,0xe0,0x6c,0x10,0x00];
 for(let i=0;i<n;i++)b.set([0xa9,i,0x60],16+i*unit);
 // Any selectable final window contains original fixture vectors/routines. MMC3's final slot is fixed.
 const slots=mapper===4?[n-1]:Array.from({length:n},(_,i)=>i);
 for(const i of slots){const base=16+i*unit+(unit-8192);b.set(routine,base);b.set([0x60],base+0x20);b.set([0xa9,0x01,0x8d,0x00,0x80,0x60],base+0x30);b.set([0x40],base+0x40);b.set([0x42],base+0x50);b.set([0x40,0xe0,0x00,0xe0,0x40,0xe0],16+(i+1)*unit-6);}
 return b;
}
return {names,describe,defaults,snapshot,analyze,synthetic,mapperRegister};
});
