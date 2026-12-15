/* NES_VGA_Studio ROM Analyzer Pro — static analysis for original/authorized NROM.
 * No emulator, no ROM transfers. Public API is usable in browser or Node.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NESAnalyzer = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const MODES = Object.freeze({imp:1,acc:1,imm:2,zp:2,zpx:2,zpy:2,rel:2,izx:2,izy:2,abs:3,abx:3,aby:3,ind:3});
  // Full NMOS 6502 / Ricoh 2A03 encoding matrix; '*' marks undocumented.
  // Encoding data checked against NESdev and the vendored JSNES CPU table.
  const rows = [
    'BRK.imp ORA.izx KIL.imp* SLO.izx* NOP.zp* ORA.zp ASL.zp SLO.zp* PHP.imp ORA.imm ASL.acc ANC.imm* NOP.abs* ORA.abs ASL.abs SLO.abs*',
    'BPL.rel ORA.izy KIL.imp* SLO.izy* NOP.zpx* ORA.zpx ASL.zpx SLO.zpx* CLC.imp ORA.aby NOP.imp* SLO.aby* NOP.abx* ORA.abx ASL.abx SLO.abx*',
    'JSR.abs AND.izx KIL.imp* RLA.izx* BIT.zp AND.zp ROL.zp RLA.zp* PLP.imp AND.imm ROL.acc ANC.imm* BIT.abs AND.abs ROL.abs RLA.abs*',
    'BMI.rel AND.izy KIL.imp* RLA.izy* NOP.zpx* AND.zpx ROL.zpx RLA.zpx* SEC.imp AND.aby NOP.imp* RLA.aby* NOP.abx* AND.abx ROL.abx RLA.abx*',
    'RTI.imp EOR.izx KIL.imp* SRE.izx* NOP.zp* EOR.zp LSR.zp SRE.zp* PHA.imp EOR.imm LSR.acc ALR.imm* JMP.abs EOR.abs LSR.abs SRE.abs*',
    'BVC.rel EOR.izy KIL.imp* SRE.izy* NOP.zpx* EOR.zpx LSR.zpx SRE.zpx* CLI.imp EOR.aby NOP.imp* SRE.aby* NOP.abx* EOR.abx LSR.abx SRE.abx*',
    'RTS.imp ADC.izx KIL.imp* RRA.izx* NOP.zp* ADC.zp ROR.zp RRA.zp* PLA.imp ADC.imm ROR.acc ARR.imm* JMP.ind ADC.abs ROR.abs RRA.abs*',
    'BVS.rel ADC.izy KIL.imp* RRA.izy* NOP.zpx* ADC.zpx ROR.zpx RRA.zpx* SEI.imp ADC.aby NOP.imp* RRA.aby* NOP.abx* ADC.abx ROR.abx RRA.abx*',
    'NOP.imm* STA.izx NOP.imm* SAX.izx* STY.zp STA.zp STX.zp SAX.zp* DEY.imp NOP.imm* TXA.imp XAA.imm* STY.abs STA.abs STX.abs SAX.abs*',
    'BCC.rel STA.izy KIL.imp* AHX.izy* STY.zpx STA.zpx STX.zpy SAX.zpy* TYA.imp STA.aby TXS.imp TAS.aby* SHY.abx* STA.abx SHX.aby* AHX.aby*',
    'LDY.imm LDA.izx LDX.imm LAX.izx* LDY.zp LDA.zp LDX.zp LAX.zp* TAY.imp LDA.imm TAX.imp LXA.imm* LDY.abs LDA.abs LDX.abs LAX.abs*',
    'BCS.rel LDA.izy KIL.imp* LAX.izy* LDY.zpx LDA.zpx LDX.zpy LAX.zpy* CLV.imp LDA.aby TSX.imp LAS.aby* LDY.abx LDA.abx LDX.aby LAX.aby*',
    'CPY.imm CMP.izx NOP.imm* DCP.izx* CPY.zp CMP.zp DEC.zp DCP.zp* INY.imp CMP.imm DEX.imp AXS.imm* CPY.abs CMP.abs DEC.abs DCP.abs*',
    'BNE.rel CMP.izy KIL.imp* DCP.izy* NOP.zpx* CMP.zpx DEC.zpx DCP.zpx* CLD.imp CMP.aby NOP.imp* DCP.aby* NOP.abx* CMP.abx DEC.abx DCP.abx*',
    'CPX.imm SBC.izx NOP.imm* ISC.izx* CPX.zp SBC.zp INC.zp ISC.zp* INX.imp SBC.imm NOP.imp SBC.imm* CPX.abs SBC.abs INC.abs ISC.abs*',
    'BEQ.rel SBC.izy KIL.imp* ISC.izy* NOP.zpx* SBC.zpx INC.zpx ISC.zpx* SED.imp SBC.aby NOP.imp* ISC.aby* NOP.abx* SBC.abx INC.abx ISC.abx*'
  ];
  const baseCycles = [
    7,6,0,8,3,3,5,5,3,2,2,2,4,4,6,6,
    2,5,0,8,4,4,6,6,2,4,2,7,4,4,7,7,
    6,6,0,8,3,3,5,5,4,2,2,2,4,4,6,6,
    2,5,0,8,4,4,6,6,2,4,2,7,4,4,7,7,
    6,6,0,8,3,3,5,5,3,2,2,2,3,4,6,6,
    2,5,0,8,4,4,6,6,2,4,2,7,4,4,7,7,
    6,6,0,8,3,3,5,5,4,2,2,2,5,4,6,6,
    2,5,0,8,4,4,6,6,2,4,2,7,4,4,7,7,
    2,6,2,6,3,3,3,3,2,2,2,2,4,4,4,4,
    2,6,0,6,4,4,4,4,2,5,2,5,5,5,5,5,
    2,6,2,6,3,3,3,3,2,2,2,2,4,4,4,4,
    2,5,0,5,4,4,4,4,2,4,2,4,4,4,4,4,
    2,6,2,8,3,3,5,5,2,2,2,2,4,4,6,6,
    2,5,0,8,4,4,6,6,2,4,2,7,4,4,7,7,
    2,6,2,8,3,3,5,5,2,2,2,2,4,4,6,6,
    2,5,0,8,4,4,6,6,2,4,2,7,4,4,7,7
  ];
  // These opcodes have hardware-dependent behavior or effective-address
  // quirks; identify and disassemble, but do not generate approximate AOT.
  const UNSTABLE=new Set(['XAA','LXA','AHX','TAS','SHX','SHY','LAS']);
  const OPCODES = Object.freeze(rows.flatMap(row=>row.split(' ')).map((item,opcode)=>{
    const official=!item.endsWith('*'),[mnemonic,mode]=item.replace('*','').split('.');
    const category=official?'official':mnemonic==='KIL'?'jam':UNSTABLE.has(mnemonic)?'unstable':'undocumented';
    return Object.freeze({opcode,mnemonic,mode,size:MODES[mode],cycles:baseCycles[opcode]||null,official,category,lowerable:category==='official'||category==='undocumented'});
  }));
  if(OPCODES.length!==256||OPCODES.filter(x=>x.official).length!==151||OPCODES.filter(x=>x.category==='jam').length!==12)throw new Error('Opcode table invariant');
  const hex=(n,width=4)=>Number(n).toString(16).toUpperCase().padStart(width,'0');
  const dollar=(n,w=4)=>'$'+hex(n,w);
  const cHex=(n,w=4)=>'0x'+hex(n,w);
  const word=(lo,hi)=>lo|(hi<<8);
  const BRANCHES=new Set(['BCC','BCS','BEQ','BMI','BNE','BPL','BVC','BVS']);
  const STORE=new Set(['STA','STX','STY','SAX','AHX','TAS','SHX','SHY']);
  const RMW=new Set(['ASL','LSR','ROL','ROR','INC','DEC','SLO','RLA','SRE','RRA','DCP','ISC']);
  const READ=new Set(['ADC','SBC','AND','ORA','EOR','BIT','CMP','CPX','CPY','LDA','LDX','LDY','LAX','LAS','NOP']);
  function parseRom(input){
    const b=input instanceof Uint8Array?input:new Uint8Array(input);
    if(b.length<16||b[0]!==0x4e||b[1]!==0x45||b[2]!==0x53||b[3]!==0x1a)throw Error('Invalid iNES/NES 2.0 signature');
    const nes2=(b[7]&0x0c)===8, trainer=b[6]&4?512:0, consoleType=b[7]&3;
    const mapper=(b[6]>>4)|(b[7]&0xf0)|(nes2?(b[8]&15)<<8:0),submapper=nes2?b[8]>>4:0;
    const size=(low,high,unit)=>high===15?2**(low>>2)*((low&3)*2+1):((high<<8)|low)*unit;
    const prgBytes=size(b[4],nes2?b[9]&15:0,16384),chrBytes=size(b[5],nes2?b[9]>>4:0,8192);
    const prgOffset=16+trainer,chrOffset=prgOffset+prgBytes,end=chrOffset+chrBytes;
    if(!Number.isSafeInteger(end)||end>b.length||prgBytes===0)throw Error('Invalid or truncated PRG/CHR sizes');
    const supported=mapper===0&&submapper===0&&consoleType===0&&(prgBytes===16384||prgBytes===32768);
    return {format:nes2?'NES 2.0':'iNES',mapper,submapper,consoleType,trainer,prgBytes,chrBytes,prgOffset,chrOffset,fileBytes:b.length,extraBytes:b.length-end,mirroring:b[6]&8?'4-screen':b[6]&1?'vertical':'horizontal',supported,prg:b.slice(prgOffset,chrOffset)};
  }
  function requireNrom(rom){if(!rom.supported)throw Error('Analysis supports standard Mapper 0 NROM-128/256 only (16/32 KiB PRG).');}
  function offset(rom,addr){
    if(!Number.isInteger(addr)||addr<0x8000||addr>0xffff)return null;
    if(rom.windows){const w=rom.windows.find(w=>addr>=w.start&&addr<w.start+w.size);return w?w.offset+addr-w.start:null;}
    return (addr-0x8000)%rom.prgBytes;
  }
  function peek(rom,addr){const i=offset(rom,addr);return i===null?null:rom.prg[i];}
  function vector(rom,addr){return word(peek(rom,addr),peek(rom,addr+1));}
  function getVectors(rom){requireNrom(rom);return {NMI:vector(rom,0xfffa),RESET:vector(rom,0xfffc),IRQ:vector(rom,0xfffe)};}
  function decode(rom,addr){
    const opcode=peek(rom,addr);if(opcode===null)return {addr,error:'outside-prg'};
    const op=OPCODES[opcode];if(!op)return {addr,opcode,bytes:[opcode],error:'unsupported-opcode'};
    const bytes=[opcode];
    for(let i=1;i<op.size;i++){const v=peek(rom,addr+i);if(v===null)return {...op,addr,opcode,bytes,asm:op.mnemonic+' …',error:'truncated-instruction'};bytes.push(v);}
    const operand=op.size===3?word(bytes[1],bytes[2]):op.size===2?bytes[1]:null;
    const next=(addr+op.size)&0xffff;
    const target=op.mode==='rel'?(next+(operand&128?operand-256:operand))&0xffff:op.mnemonic==='JMP'&&op.mode==='abs'||op.mnemonic==='JSR'?operand:null;
    let resolvedIndirect=null;
    if(op.mnemonic==='JMP'&&op.mode==='ind'){
      const hiAddr=(operand&0xff00)|((operand+1)&0xff),lo=peek(rom,operand),hi=peek(rom,hiAddr);
      if(lo!==null&&hi!==null)resolvedIndirect=word(lo,hi);
    }
    let asm='';
    switch(op.mode){
      case 'acc':asm='A';break;
      case 'imm':asm='#'+dollar(operand,2);break;
      case 'zp':asm=dollar(operand,2);break;
      case 'zpx':asm=dollar(operand,2)+',X';break;
      case 'zpy':asm=dollar(operand,2)+',Y';break;
      case 'abs':asm=dollar(operand);break;
      case 'abx':asm=dollar(operand)+',X';break;
      case 'aby':asm=dollar(operand)+',Y';break;
      case 'ind':asm='('+dollar(operand)+')';break;
      case 'izx':asm='('+dollar(operand,2)+',X)';break;
      case 'izy':asm='('+dollar(operand,2)+'),Y';break;
      case 'rel':asm=dollar(target);break;
    }
    return {...op,addr,bytes,operand,next,target,resolvedIndirect,asm:op.mnemonic+(asm?' '+asm:'')};
  }
  function device(addr){
    if(addr<0x2000)return addr<0x100?'Zero page RAM':addr<0x200?'Stack RAM':'Internal RAM / mirrors';
    if(addr<0x4000)return ['PPUCTRL','PPUMASK','PPUSTATUS','OAMADDR','OAMDATA','PPUSCROLL','PPUADDR','PPUDATA'][addr&7];
    if(addr===0x4014)return 'OAM DMA';
    if(addr===0x4016)return 'Controller 1 / strobe';
    if(addr===0x4017)return 'Controller 2 / APU frame counter';
    if(addr>=0x4000&&addr<=0x4015)return 'APU';
    if(addr<0x4020)return 'Test / disabled I/O';
    if(addr<0x6000)return 'Cartridge expansion / open bus';
    if(addr<0x8000)return 'Cartridge RAM (if present)';
    return 'PRG ROM';
  }
  function memoryRef(i){
    if(i.error)return null;
    const mode=i.mode;if(!['zp','zpx','zpy','abs','abx','aby','izx','izy','ind'].includes(mode))return null;
    const m=i.mnemonic;
    if(m==='JSR'||m==='JMP'&&mode==='abs')return null;
    const kind=STORE.has(m)?'write':RMW.has(m)?'read/write':READ.has(m)||mode==='ind'?'read':null;
    if(!kind)return null;
    const dynamic=['zpx','zpy','abx','aby','izx','izy','ind'].includes(mode);
    const indirect=['izx','izy','ind'].includes(mode);
    return {pc:i.addr,address:i.operand,mode,kind,dynamic,device:indirect?'Pointer / indirect target':device(i.operand)};
  }
  function analyze(rom,options={}){
    requireNrom(rom);
    const vectors=getVectors(rom),entries=Array.isArray(options.entries)?options.entries:[], issues=[],issueKeys=new Set();
    const max=options.maxInstructions===undefined?32768:options.maxInstructions;
    if(!Number.isInteger(max)||max<1||max>32768)throw Error('Invalid analysis limit');
    if(entries.length>256||entries.some(e=>!Number.isInteger(e)||e<0||e>0xffff))throw Error('Invalid manual entries');
    const instructions=new Map(),owners=new Map(),physical=new Set(),queued=new Set(),queue=[],edges=[],leaders=new Set(),functions=new Map();
    const report=(kind,addr,message,source=null)=>{let k=kind+':'+addr+':'+source;if(!issueKeys.has(k)){issueKeys.add(k);issues.push({kind,address:addr,source,message});}};
    function enqueue(addr,from,type,leader=false){
      if(from!==null)edges.push({from,to:addr,type});
      if(leader)leaders.add(addr);
      if(offset(rom,addr)===null){report('outside-prg',addr,'Execution target outside fixed PRG space',from);return;}
      if(!queued.has(addr)){queued.add(addr);queue.push(addr);}
    }
    for(const [name,addr] of Object.entries(vectors)){functions.set(addr,[...(functions.get(addr)||[]),name]);enqueue(addr,null,name,true);}
    for(const addr of entries){functions.set(addr,[...(functions.get(addr)||[]),'manual']);enqueue(addr,null,'manual',true);}
    const vectorOffsets=new Set([0xfffa,0xfffb,0xfffc,0xfffd,0xfffe,0xffff].map(a=>offset(rom,a)));
    let index=0;
    while(index<queue.length&&instructions.size<max){
      const addr=queue[index++],i=decode(rom,addr);instructions.set(addr,i);
      i.vectorRegion=i.bytes?.some((_,j)=>vectorOffsets.has(offset(rom,addr+j)))||false;
      if(i.vectorRegion)report('vector-code',addr,'Static candidate overlaps interrupt vector bytes; verify with runtime trace');
      if(i.error){report(i.error,addr,i.error==='unsupported-opcode'?'Undocumented opcode '+dollar(i.opcode,2)+'; path stopped':'Instruction crosses PRG boundary');continue;}
      for(let j=0;j<i.size;j++){
        const a=addr+j,owner=owners.get(a);
        if(owner!==undefined&&owner!==addr){
          report('overlap',a,'Possible overlapping instructions',addr);
          const other=instructions.get(owner);
          for(const [x,y] of [[i,owner],[other,addr]])if(x&&!x.overlaps?.includes(y))(x.overlaps??=[]).push(y);
        }
        else owners.set(a,addr);
        physical.add(offset(rom,a));
      }
      const m=i.mnemonic;
      if(i.category==='jam'){report('cpu-jam',addr,'KIL/JAM would halt the CPU if executed; static path stopped');continue;}
      if(i.category==='unstable')report('unstable-opcode',addr,'Undocumented '+m+'; decoded but not lowered to C++');
      const barrier=typeof options.barrier==='function'?options.barrier(i):null;
      if(barrier){i.barrier=String(barrier);report('mapper-barrier',i.addr,i.barrier);continue;}
      if(BRANCHES.has(m)){enqueue(i.target,addr,'branch',true);enqueue(i.next,addr,'fallthrough',true);}
      else if(m==='JSR'){functions.set(i.target,[...(functions.get(i.target)||[]),'call']);enqueue(i.target,addr,'call',true);enqueue(i.next,addr,'return-site',true);}
      else if(m==='JMP'){
        if(i.mode==='abs')enqueue(i.target,addr,'jump',true);
        else if(i.resolvedIndirect!==null)enqueue(i.resolvedIndirect,addr,'indirect-rom',true);
        else report('dynamic-jump',addr,'Indirect jump needs a trace or manual target entry.');
      }
      else if(m==='BRK'){enqueue(vectors.IRQ,addr,'brk',true);enqueue((addr+2)&0xffff,addr,'brk-return-site',true);}
      else if(m!=='RTS'&&m!=='RTI')enqueue(i.next,addr,'fallthrough',false);
    }
    if(index<queue.length)report('limit',queue[index],'Instruction limit reached; remaining paths not analyzed.');
    for(const i of instructions.values())if(i.error&&i.bytes?.length){const owner=owners.get(i.addr);if(owner!==undefined&&owner!==i.addr){const other=instructions.get(owner);(i.overlaps??=[]).push(owner);if(!other.overlaps?.includes(i.addr))(other.overlaps??=[]).push(i.addr);report('overlap',i.addr,'Incomplete candidate overlaps another instruction',owner);}}
    const sorted=[...instructions.values()].sort((a,b)=>a.addr-b.addr);
    // Basic blocks are reported from an approximate control-flow graph, not recovered semantic functions.
    const blockIds=new Set(leaders),blocks=[];
    for(let n=0;n<sorted.length;n++){const i=sorted[n];if(i.error)continue;
      const prev=sorted[n-1];
      if(!prev||prev.error||prev.barrier||prev.next!==i.addr||BRANCHES.has(prev.mnemonic)||['JMP','JSR','RTS','RTI','BRK','KIL'].includes(prev.mnemonic))blockIds.add(i.addr);
    }
    let current=null;
    for(const i of sorted){
      if(i.error){current=null;continue;}
      if(!current||blockIds.has(i.addr)){current={start:i.addr,last:i.addr,count:0};blocks.push(current);}
      current.last=i.addr;current.count++;
      if(i.barrier||BRANCHES.has(i.mnemonic)||['JMP','JSR','RTS','RTI','BRK','KIL'].includes(i.mnemonic))current=null;
    }
    return {vectors,entries:[...entries],instructions:sorted,edges,blocks,functions:[...functions].map(([address,kinds])=>({address,kinds:[...new Set(kinds)]})).sort((a,b)=>a.address-b.address),memory:sorted.map(memoryRef).filter(Boolean),issues,stats:{decoded:sorted.filter(i=>!i.error).length,unsupported:sorted.filter(i=>i.error).length,undocumented:sorted.filter(i=>!i.error&&!i.official).length,jam:sorted.filter(i=>i.category==='jam').length,unstable:sorted.filter(i=>i.category==='unstable').length,physicalCodeBytes:physical.size,prgBytes:rom.prgBytes,unclassifiedBytes:rom.prgBytes-physical.size,coverage:physical.size/rom.prgBytes,complete:false}};
  }
  function disassembly(result){
    const labels=new Set([...result.functions.map(f=>f.address),...result.blocks.map(b=>b.start)]);
    return '; NES_VGA_Studio: discovered code only, not a reconstruction of the complete program\n'+result.instructions.map(i=>
      (labels.has(i.addr)?'L_'+hex(i.addr)+':\n':'')+
      dollar(i.addr)+'  '+i.bytes?.map(b=>hex(b,2)).join(' ').padEnd(8)+'  '+(i.error?'.byte '+dollar(i.opcode??0,2)+'  ; '+i.error:i.asm+(!i.official?' ; '+i.category:''))
    ).join('\n')+'\n';
  }
  function addressExpr(i){
    const op=cHex(i.operand??0,i.mode==='abs'||i.mode==='abx'||i.mode==='aby'?4:2);
    switch(i.mode){
      case 'zp':case 'abs':return op;
      case 'zpx':return 'uint8_t('+op+' + s.x)';
      case 'zpy':return 'uint8_t('+op+' + s.y)';
      case 'abx':return 'uint16_t('+op+' + s.x)';
      case 'aby':return 'uint16_t('+op+' + s.y)';
      case 'izx':return 'readZp16(bus, uint8_t('+op+' + s.x))';
      case 'izy':return 'uint16_t(readZp16(bus, '+op+') + s.y)';
      default:throw Error('Unsupported address mode '+i.mode);
    }
  }
  const valueExpr=i=>i.mode==='imm'?cHex(i.operand,2):'bus.read('+addressExpr(i)+')';
  const branchTest={BCC:'!flag(s,C)',BCS:'flag(s,C)',BEQ:'flag(s,Z)',BNE:'!flag(s,Z)',BMI:'flag(s,N)',BPL:'!flag(s,N)',BVC:'!flag(s,V)',BVS:'flag(s,V)'};
  function cppFor(i,r,valid){
    const go=a=>valid.has(a)?'goto L_'+hex(a)+';':'s.pc = '+cHex(a)+'; return Status::Untranslated;';
    if(i.error||i.category==='unstable')return 'return Status::Unsupported;';
    if(i.category==='jam')return 'return Status::Halted;';
    const m=i.mnemonic, v=()=>valueExpr(i),a=()=>addressExpr(i),next=go(i.next),p=[];
    if(BRANCHES.has(m))return 'if ('+branchTest[m]+') { '+go(i.target)+' }\n        '+next;
    if(m==='JMP'){
      if(i.mode==='abs')return go(i.target);
      if(i.resolvedIndirect!==null)return go(i.resolvedIndirect);
      return 's.pc = readJmp16(bus, '+cHex(i.operand)+'); goto dispatch;';
    }
    if(m==='JSR')return 'push16(bus, s, '+cHex((i.next-1)&0xffff)+'); '+go(i.target);
    if(m==='RTS')return 's.pc = uint16_t(pull16(bus, s) + 1); goto dispatch;';
    if(m==='RTI')return 's.p = normalized(pull(bus,s)); s.pc = pull16(bus,s); goto dispatch;';
    if(m==='BRK')return 'push16(bus,s,'+cHex((i.addr+2)&0xffff)+'); push(bus,s,uint8_t(s.p | B | U)); set(s,I,true); '+go(r.vectors.IRQ);
    if(['LDA','LDX','LDY'].includes(m)){const reg=m[2].toLowerCase();p.push('s.'+reg+' = '+v()+'; nz(s,s.'+reg+');');}
    else if(m==='LAX')p.push('s.a = s.x = '+v()+'; nz(s,s.a);');
    else if(m==='SAX')p.push('bus.write('+a()+', uint8_t(s.a & s.x));');
    else if(STORE.has(m))p.push('bus.write('+a()+', s.'+m[2].toLowerCase()+');');
    else if(['AND','ORA','EOR'].includes(m)){p.push('s.a = uint8_t(s.a '+({AND:'&',ORA:'|',EOR:'^'}[m])+' '+v()+'); nz(s,s.a);');}
    else if(m==='ADC'||m==='SBC')p.push('adc(s, '+(m==='SBC'?'uint8_t(~'+v()+')':v())+');');
    else if(['CMP','CPX','CPY'].includes(m))p.push('compare(s, s.'+(m==='CMP'?'a':m[2].toLowerCase())+', '+v()+');');
    else if(m==='BIT')p.push('const uint8_t q = '+v()+'; set(s,Z,(s.a & q)==0); set(s,N,(q & 128)!=0); set(s,V,(q & 64)!=0);');
    else if(['ANC','ALR','ARR','AXS'].includes(m)){
      if(m==='ANC')p.push('s.a = uint8_t(s.a & '+v()+'); nz(s,s.a); set(s,C,(s.a & 0x80)!=0);');
      if(m==='ALR')p.push('s.a = uint8_t(s.a & '+v()+'); set(s,C,(s.a & 1)!=0); s.a >>= 1; nz(s,s.a);');
      if(m==='ARR')p.push('s.a = uint8_t(((s.a & '+v()+') >> 1) | (flag(s,C)?128:0)); nz(s,s.a); set(s,C,(s.a & 64)!=0); set(s,V,((s.a>>6)^(s.a>>5))&1);');
      if(m==='AXS')p.push('const uint8_t q = uint8_t(s.a & s.x); compare(s,q,'+v()+'); s.x = uint8_t(q - '+v()+');');
    }
    else if(['SLO','RLA','SRE','RRA','DCP','ISC'].includes(m)){
      p.push('const uint16_t address = '+a()+';', 'uint8_t q = bus.read(address);');
      if(m==='SLO')p.push('set(s,C,(q & 128)!=0); q = uint8_t(q << 1);');
      if(m==='RLA')p.push('const bool oldCarry = flag(s,C); set(s,C,(q & 128)!=0); q = uint8_t((q << 1) | oldCarry);');
      if(m==='SRE')p.push('set(s,C,(q & 1)!=0); q >>= 1;');
      if(m==='RRA')p.push('const bool oldCarry = flag(s,C); set(s,C,(q & 1)!=0); q = uint8_t((q >> 1) | (oldCarry?128:0));');
      if(m==='DCP')p.push('q = uint8_t(q - 1);');
      if(m==='ISC')p.push('q = uint8_t(q + 1);');
      p.push('bus.write(address, q);');
      if(['SLO','RLA','SRE'].includes(m))p.push('s.a = uint8_t(s.a '+({SLO:'|',RLA:'&',SRE:'^'}[m])+' q); nz(s,s.a);');
      if(m==='RRA')p.push('adc(s,q);');
      if(m==='ISC')p.push('adc(s,uint8_t(~q));');
      if(m==='DCP')p.push('compare(s,s.a,q);');
    }
    else if(RMW.has(m)){
      const acc=i.mode==='acc';if(!acc)p.push('const uint16_t address = '+a()+';');
      p.push('uint8_t q = '+(acc?'s.a':'bus.read(address)')+';');
      if(m==='ASL')p.push('set(s,C,(q & 128)!=0); q = uint8_t(q << 1);');
      if(m==='LSR')p.push('set(s,C,(q & 1)!=0); q = uint8_t(q >> 1);');
      if(m==='ROL')p.push('const bool oldCarry = flag(s,C); set(s,C,(q & 128)!=0); q = uint8_t((q << 1) | oldCarry);');
      if(m==='ROR')p.push('const bool oldCarry = flag(s,C); set(s,C,(q & 1)!=0); q = uint8_t((q >> 1) | (oldCarry ? 128 : 0));');
      if(m==='INC')p.push('q = uint8_t(q + 1);');
      if(m==='DEC')p.push('q = uint8_t(q - 1);');
      p.push('nz(s,q); '+(acc?'s.a = q;':'bus.write(address,q);'));
    }
    else if(['INX','INY','DEX','DEY'].includes(m)){const reg=m[2].toLowerCase();p.push('s.'+reg+' = uint8_t(s.'+reg+(m[0]==='I'?' + 1':' - 1')+'); nz(s,s.'+reg+');');}
    else if(['TAX','TAY','TXA','TYA','TSX','TXS'].includes(m)){
      const from=m[1]==='S'?'sp':m[1].toLowerCase(),to=m[2]==='S'?'sp':m[2].toLowerCase();
      p.push('s.'+to+' = s.'+from+';'+(m==='TXS'?'':' nz(s,s.'+to+');'));
    }
    else if(m==='PHA')p.push('push(bus,s,s.a);');
    else if(m==='PHP')p.push('push(bus,s,uint8_t(s.p | B | U));');
    else if(m==='PLA')p.push('s.a = pull(bus,s); nz(s,s.a);');
    else if(m==='PLP')p.push('s.p = normalized(pull(bus,s));');
    else if(['CLC','CLD','CLI','CLV','SEC','SED','SEI'].includes(m))p.push('set(s,'+m[2]+','+(m[0]==='S'?'true':'false')+');');
    else if(m==='NOP'&&i.mode!=='imp'&&i.mode!=='imm')p.push('(void)bus.read('+a()+');');
    else if(m!=='NOP')throw Error('No C++ lowering for '+m);
    p.push(next);return p.join('\n        ');
  }
  function generateCpp(result){
    if(result.snapshotOnly)throw Error('Banked snapshot cannot be exported as a complete AOT program');
    const valid=new Set(result.instructions.map(i=>i.addr));
    const prefix=`// Generated by NES_VGA_Studio ROM Analyzer Pro v0.7.1.
// Partial static translation. NOT a full game port or a cycle-accurate CPU.
// Bus must provide uint8_t read(uint16_t) and void write(uint16_t,uint8_t).
// Direct code labels: no opcode fetch/decode. Dynamic control transfers use
// address dispatch only among translated labels; unknown paths stop explicitly.
// Decimal flag is retained, arithmetic is binary (Ricoh 2A03).
#pragma once
#include <stdint.h>
namespace nes_aot {
enum Flag : uint8_t { C=1, Z=2, I=4, D=8, B=16, U=32, V=64, N=128 };
enum class Status : uint8_t { BudgetExhausted, Untranslated, Unsupported, Halted };
struct State { uint8_t a=0,x=0,y=0,sp=0xFD,p=0x24; uint16_t pc=${cHex(result.vectors.RESET)}; };
inline uint8_t normalized(uint8_t p) { return uint8_t((p | U) & ~B); }
inline bool flag(const State& s, Flag f) { return (s.p & f)!=0; }
inline void set(State& s, Flag f, bool v) { s.p = normalized(uint8_t(v ? (s.p | f) : (s.p & ~f))); }
inline void nz(State& s, uint8_t v) { set(s,Z,v==0); set(s,N,(v&0x80)!=0); }
inline void adc(State& s, uint8_t v) {
    uint16_t sum=uint16_t(s.a)+v+uint8_t(flag(s,C));
    uint8_t res=uint8_t(sum);
    set(s,V,((~(s.a^v)&(s.a^res))&0x80)!=0);
    set(s,C,sum>255); s.a=res; nz(s,res);
}
inline void compare(State& s,uint8_t a,uint8_t v) { set(s,C,a>=v); nz(s,uint8_t(a-v)); }
template<class Bus> inline void push(Bus& b,State& s,uint8_t v) { b.write(uint16_t(0x100|s.sp),v); --s.sp; }
template<class Bus> inline uint8_t pull(Bus& b,State& s) { ++s.sp; return b.read(uint16_t(0x100|s.sp)); }
template<class Bus> inline void push16(Bus& b,State& s,uint16_t v) { push(b,s,uint8_t(v>>8)); push(b,s,uint8_t(v)); }
template<class Bus> inline uint16_t pull16(Bus& b,State& s) {
    uint8_t lo=pull(b,s); uint8_t hi=pull(b,s); return uint16_t(lo|(uint16_t(hi)<<8));
}
template<class Bus> inline uint16_t readZp16(Bus& b,uint8_t p) {
    uint8_t lo=b.read(p); uint8_t hi=b.read(uint8_t(p+1)); return uint16_t(lo|(uint16_t(hi)<<8));
}
template<class Bus> inline uint16_t readJmp16(Bus& b,uint16_t p) {
    uint8_t lo=b.read(p); uint8_t hi=b.read(uint16_t((p&0xff00)|uint8_t(p+1)));
    return uint16_t(lo|(uint16_t(hi)<<8));
}
// Interrupt entry is explicit; caller controls scheduling (no PPU/APU timing).
template<class Bus> inline bool interrupt(Bus& b,State& s,bool nmi) {
    if(!nmi && flag(s,I)) return false;
    push16(b,s,s.pc); push(b,s,normalized(s.p)); set(s,I,true);
    s.pc=nmi?${cHex(result.vectors.NMI)}:${cHex(result.vectors.IRQ)}; return true;
}
template<class Bus> Status run(Bus& bus,State& s,uint32_t budget) {
dispatch:
    switch(s.pc) {
`;
    const cases=result.instructions.map(i=>'    case '+cHex(i.addr)+': goto L_'+hex(i.addr)+';').join('\n');
    const labels=result.instructions.map(i=>'L_'+hex(i.addr)+': { // '+(i.error?i.error:i.asm)+'\n        s.pc = '+cHex(i.addr)+';\n        if (!budget) return Status::BudgetExhausted;\n        --budget;\n        '+cppFor(i,result,valid)+'\n    }').join('\n');
    return prefix+cases+'\n    default: return Status::Untranslated;\n    }\n'+labels+'\n}\n} // namespace nes_aot\n';
  }
  function demoRom(){
    // Original synthetic NROM program: a counter loop, a subroutine and two interrupt returns.
    const b=new Uint8Array(16+16384+8192);b.set([0x4e,0x45,0x53,0x1a,1,1,1,0]);b.fill(0xea,16,16+16384);
    const at=(addr,bytes)=>b.set(bytes,16+((addr-0x8000)&0x3fff));
    at(0xc000,[0x78,0xd8,0xa2,0x00,0xa9,0x03,0x85,0x20,0x20,0x20,0xc0,0xe8,0xe0,0x04,0xd0,0xf8,0x4c,0x10,0xc0]);
    at(0xc020,[0xa5,0x20,0x18,0x69,0x02,0x85,0x20,0x60]);
    at(0xc030,[0x40]);at(0xc040,[0x40]);at(0xfffa,[0x30,0xc0,0x00,0xc0,0x40,0xc0]);
    return b;
  }
  function opcodeDemo(){
    const b=demoRom(),at=(a,v)=>b.set(v,16+((a-0x8000)&0x3fff));
    // Original fixture: exercise one- and multi-byte NOP, LAX, SAX, SLO.
    at(0xc000,[0x78,0x1a,0x80,0x55,0x0c,0x20,0x00,0xa9,0x81,0x85,0x20,0xa7,0x20,0x87,0x21,0x07,0x21,0x4c,0x11,0xc0]);
    at(0xc040,[0x02]); // IRQ points to an intentionally unreachable JAM test.
    return b;
  }
  return Object.freeze({OPCODES,MODES,parseRom,peek,offset,getVectors,decode,device,analyze,disassembly,generateCpp,demoRom,opcodeDemo,hex});
});
