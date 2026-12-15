import {RuntimeProfile} from './runtime-profile.mjs?v=0.8.0';
/* MIT — runtime instrumentation of the vendored JSNES 3.1.0 instance.
 * No changes to upstream CPU/PPU/APU source; no extra bus reads.
 */
export const hex=(n,w=4)=>Number(n).toString(16).toUpperCase().padStart(w,'0');
export const addr=(n,w=4)=>n==null?'—':'$'+hex(n,w);
export function parseHex(s,max=65535){
  const v=String(s).trim().replace(/^\$|^0x/i,'');
  if(!/^[0-9a-f]{1,8}$/i.test(v)||parseInt(v,16)>max)throw Error('Введите hex: $0000–'+addr(max,max<256?2:4));
  return parseInt(v,16);
}
export class Ring {
  constructor(limit){this.limit=limit;this.clear();}
  clear(){this.buf=new Array(this.limit);this.count=0;this.cursor=0;this.dropped=0;}
  push(x){if(this.count===this.limit)this.dropped++;else this.count++;this.buf[this.cursor]=x;this.cursor=(this.cursor+1)%this.limit;}
  values(){return Array.from({length:this.count},(_,i)=>this.buf[(this.cursor-this.count+i+this.limit)%this.limit]);}
  tail(n){n=Math.min(n,this.count);return Array.from({length:n},(_,i)=>this.buf[(this.cursor-n+i+this.limit)%this.limit]);}
}
const TRACE_LIMIT=16384,EVENT_LIMIT=4096,COVER_LIMIT=65536;
export function registers(cpu){
  return {pc:cpu.REG_PC,a:cpu.REG_ACC,x:cpu.REG_X,y:cpu.REG_Y,sp:cpu.REG_SP,p:cpu.getStatus(),cycles:cpu.cycles,resetPending:!!cpu.resetPending};
}
const MOD=(a,b)=>((a%b)+b)%b;
// The direct-PRG core copies 8/16 KiB banks to CPU memory. Initial windows
// are matched against whole source banks; identical banks are deliberately
// ambiguous. Mappers with custom reads (MMC5) cannot use this attribution.
function initialPrg(nes){
  const windows=new Array(4).fill(null),rom=nes.rom;
  if(!nes.mmap.readsPrgFromCpuMem())return windows;
  if(rom.mapperType===0){for(let i=0;i<4;i++)windows[i]=i%(rom.romCount*2);return windows;}
  for(let slot=0;slot<4;slot++){
    const base=0x8000+slot*8192;let found=null;
    for(let b=0;b<rom.romCount*2;b++){
      const data=rom.rom[b>>1],off=(b&1)*8192;let j=0;
      while(j<8192&&nes.cpu.mem[base+j]===data[off+j])j++;
      if(j===8192){if(found!==null){found=null;break;}found=b;}
    }
    windows[slot]=found;
  }
  return windows;
}
export class DebugSession {
  constructor(nes,{opcodes={},traceLimit=TRACE_LIMIT,eventLimit=EVENT_LIMIT,coverageLimit=COVER_LIMIT}={}){
    this.nes=nes;this.cpu=nes.cpu;this.ppu=nes.ppu;this.apu=nes.papu;this.mapper=nes.mmap;this.opcodes=opcodes;
    this.enabled=false;this.recording=false;this.breakpoints=new Set();this.watches=new Set();
    this.trace=new Ring(traceLimit);this.events=new Ring(eventLimit);this.coverage=new Map();this.coverageLimit=coverageLimit;this.coverageDropped=0;this.instructions=0;this.profile=new RuntimeProfile();
    this.prg=initialPrg(nes);this.directPrg=this.mapper.readsPrgFromCpuMem();this.frameOpen=false;this.frameCount=0;this.lastStop=null;this.skipOnce=null;this.current=null;this.lastInstruction=null;this.crashed=false;
    const self=this,cpu=this.cpu;
    const oldFetch=cpu._fetch,oldRead=cpu.read,oldWrite=cpu.write;
    // Only collect the opcode and instruction operand fetches made by the
    // actual CPU. The immediate operand and JSR high byte use read() rather
    // than _fetch() in JSNES. No speculative mapper/IO accesses.
    cpu._fetch=function(){
      if(!self.capture)return oldFetch.call(this);
      const pc=this.REG_PC;
      if(!self.current){const r=registers(this);self.current={pc,a:r.a,x:r.x,y:r.y,sp:r.sp,p:r.p,cycle:r.cycles,physicalOffset:null,bytes:[],byteOffsets:[]};}
      const o=self.physical(pc),v=oldFetch.call(this);
      if(self.current&&self.current.bytes.length<(self.opcodes[self.current.bytes[0]]?.size??3)){self.current.bytes.push(v);self.current.byteOffsets.push(self.checkedOffset(o,v));}
      return v;
    };
    cpu.read=function(a){
      const o=self.capture?self.physical(a):null,v=oldRead.call(this,a),r=self.current;
      if(self.capture&&self.recording)self.profile.access(a,v,false,r?.pc);
      if(self.capture&&r&&r.bytes.length>0){
        const info=self.opcodes[r.bytes[0]];
        if(info?.mode==='imm'&&r.bytes.length===1&&a===((r.pc+1)&65535)){r.immediate=v;r.immediateOffset=self.checkedOffset(o,v);}
        if(info?.mnemonic==='JSR'&&r.bytes.length===2&&a===((r.pc+2)&65535)){r.jsrHigh=v;r.jsrHighOffset=self.checkedOffset(o,v);}
      }
      return v;
    };
    cpu.write=function(a,v){
      if(self.capture&&self.recording)self.profile.access(a,v,true,self.current?.pc);
      if(self.enabled){
        if(a>=0x4000&&a<=0x4013||a===0x4015||a===0x4017)self.event('APU write',{address:a,value:v},this.cycles+1);
        else if(a>=0x2000&&a<0x4000||a===0x4014)self.event('PPU write',{address:a>=0x2000&&a<0x4000?0x2000+(a&7):a,value:v},this.cycles+1);
        else if(a>=0x4020&&a<0x6000||a>=0x8000)self.event('Cartridge write',{address:a,value:v},this.cycles+1);
        else if(a<0x2000&&self.watches.has(a&0x7ff))self.event('RAM watch write',{address:a&0x7ff,value:v},this.cycles+1);
      }
      return oldWrite.call(this,a,v);
    };
    const oldInterrupt=cpu._interruptSequence;
    if(typeof oldInterrupt==='function')cpu._interruptSequence=function(vector,brk){
      if(self.capture&&self.current)self.current.interrupt=brk?'BRK':'hardware interrupt';
      return oldInterrupt.apply(this,arguments);
    };
    // These methods are the actual bank copy operations used by the core.
    // Keep map attribution current even during fast, non-debug playback.
    const specs={loadRomBank:['PRG',16384,16384],load8kRomBank:['PRG',8192,8192],loadVromBank:['CHR',4096,4096],load1kVromBank:['CHR',1024,1024],load2kVromBank:['CHR',2048,2048]};
    for(const [method,[region,size,unit]] of Object.entries(specs)){
      const original=this.mapper[method];if(typeof original!=='function')continue;
      this.mapper[method]=function(bank,address){
        const value=original.call(this,bank,address);
        const count=region==='PRG'?nes.rom.romCount*16384/unit:nes.rom.vromCount*4096/unit;
        if(count&&Number.isInteger(bank)&&bank>=0){
          const offset=MOD(bank,count)*unit;
          if(region==='PRG'&&self.directPrg&&address>=0x8000&&address+size<=0x10000&&address%8192===0){
            for(let j=0;j<size/8192;j++)self.prg[(address-0x8000)/8192+j]=offset/8192+j;
          }
          if(self.enabled)self.event(region+' bank load',{address,offset,size,bank:MOD(bank,count)});
        }
        return value;
      };
    }
  }
  physical(pc){
    if(!this.directPrg||pc<0x8000)return null;
    const b=this.prg[(pc-0x8000)>>13];return b==null?null:b*8192+(pc&8191);
  }
  checkedOffset(o,v){return o!==null&&this.nes.rom.rom[o>>14]?.[o&0x3fff]===v?o:null;}
  event(type,detail,cycle=this.cpu.cycles){const e={type,cycle,pc:this.current?.pc??null,...detail};this.events.push(e);if(this.capture&&this.recording)this.profile.event(e);}
  setEnabled(v){this.enabled=!!v;if(!this.enabled){this.setRecording(false);this.lastStop=null;this.skipOnce=null;}}
  setRecording(v){if(this.recording&&!v)this.profile.disconnect();this.recording=!!v; if(v)this.enabled=true;}
  clearTrace(){this.trace.clear();this.events.clear();this.coverage.clear();this.coverageDropped=0;this.instructions=0;this.profile.clear();}
  beginFrame(){if(!this.frameOpen){this.nes.controllers[1].clock();this.nes.controllers[2].clock();this.ppu.startFrame();this.frameOpen=true;}}
  finishFrame(){
    if(!this.ppu.frameEnded)return false;
    this.ppu.frameEnded=false;this.apu.flushAudioOutput();this.nes.fpsFrameCount++;this.frameCount++;this.frameOpen=false;return true;
  }
  prepare(){
    if(this.crashed||this.nes.crashed)throw Error('Эмуляция остановлена после ошибки. Перезагрузите ROM.');
    this.beginFrame();
    if(this.cpu.resetPending){this.cpu.emulate(false);if(this.enabled)this.event('RESET vector',{target:this.cpu.REG_PC});}
  }
  // Single actual instruction; IRQ/NMI servicing at its end is included.
  execute(){
    this.capture=this.enabled;this.current=null;
    try{this.cpu.emulate(false);}
    catch(e){this.crashed=true;this.nes.crashed=true;throw e;}
    finally{this.capture=false;}
    const r=this.current;this.current=null;
    if(r){
      const info=this.opcodes[r.bytes[0]];
      if(info?.mode==='imm'&&r.bytes.length===1&&r.immediate!==undefined){r.bytes.push(r.immediate);r.byteOffsets.push(r.immediateOffset);}
      if(info?.mnemonic==='JSR'&&r.bytes.length===2&&r.jsrHigh!==undefined){r.bytes.push(r.jsrHigh);r.byteOffsets.push(r.jsrHighOffset);}
      delete r.immediate;delete r.jsrHigh;delete r.immediateOffset;delete r.jsrHighOffset;
      r.opcode=r.bytes[0];r.mnemonic=info?.mnemonic||'UNDOC';r.nextPC=this.cpu.REG_PC;r.cycles=this.cpu.cycles-r.cycle;
      // Direct mapped PRG attribution must also match actual fetched opcode.
      r.physicalOffset=r.byteOffsets[0]??null;
      this.lastInstruction=r;
      if(this.recording){
        this.instructions++;this.trace.push(r);this.profile.instruction(r);
        const k=r.pc+':'+r.bytes.join(',')+':'+r.byteOffsets.join(',');
        let c=this.coverage.get(k);
        if(c)c.count++;
        else if(this.coverage.size<this.coverageLimit)this.coverage.set(k,{pc:r.pc,physicalOffset:r.physicalOffset,opcode:r.opcode,mnemonic:r.mnemonic,bytes:r.bytes,byteOffsets:r.byteOffsets,count:1});
        else this.coverageDropped++;
      }
    }
    return this.finishFrame();
  }
  step(){
    this.prepare();this.lastStop=null;this.skipOnce=null;if(this.finishFrame())this.prepare();
    return {completed:this.execute(),instruction:this.lastInstruction};
  }
  resume(){if(this.lastStop===this.cpu.REG_PC)this.skipOnce=this.lastStop;this.lastStop=null;}
  runFrame(){
    if(!this.enabled&&!this.frameOpen){this.nes.frame();this.frameCount++;return {completed:true};}
    this.prepare();
    if(this.finishFrame())return {completed:true};
    // A frame has ~30k CPU cycles; bound work defensively.
    for(let i=0;i<40000;i++){
      const pc=this.cpu.REG_PC;
      if(this.enabled&&this.breakpoints.has(pc)&&this.skipOnce!==pc){this.lastStop=pc;return {completed:false,breakpoint:pc};}
      this.skipOnce=null;
      if(this.execute())return {completed:true};
    }
    return {completed:false,budget:true};
  }
  ram(a){return this.cpu.mem[a&0x7ff];}
  snapshot(){
    const p=this.ppu,a=this.apu;
    // Cached PPU/APU state: no read $2002/$2007/$4015 or controller I/O.
    const channels=['square1','square2','triangle','noise','dmc'].map(name=>{
      const c=a[name];return {name,enabled:!!c.isEnabled,length:c.lengthCounter??c.bytesRemaining??null,timer:c.progTimerMax??c.timer??null,sample:c.sampleValue??c.sample??null};
    });
    return {cpu:registers(this.cpu),ppu:{line:p.line,dot:p.dot,pendingDots:p.dotTarget-p.dotsRun+3*(this.cpu.cycles-this.cpu.ppuCycles),v:p.vramAddress,t:p.vramTmpAddress,fineX:p.fineX,oamAddress:p.sramAddress,backgroundPattern:p.f_bgPatternTable,spritePattern:p.f_spPatternTable,spriteSize:p.f_spriteSize?16:8,vblank:!!p.vblankFlag,sprite0:!!p.sprite0HitFlag,overflow:!!p.spriteOverflowFlag},channels,prgWindows:this.prg.map((b,i)=>({address:0x8000+i*8192,size:8192,offset:b===null?null:b*8192})),lastInstruction:this.lastInstruction,frames:this.frameCount};
  }
  report(meta={}){
    return {schema:'nes-vga-runtime-trace-v1',...meta,mapper:this.nes.rom.mapperType,frames:this.frameCount,recordedInstructions:this.instructions,traceDropped:this.trace.dropped,eventsDropped:this.events.dropped,coverageDropped:this.coverageDropped,trace:this.trace.values(),coverage:[...this.coverage.values()],events:this.events.values(),profile:this.profile.report(),snapshot:this.snapshot(),limitations:['Recording only while enabled; trace and events are bounded rings.','CPU offsets unknown for custom/ambiguous PRG mapping; no automatic native game reconstruction.','PPU/APU values are cached snapshots, no side-effectful bus reads.']};
  }
}
// Read-only visualizations of raw current mapped pattern/nametable RAM.
// Per-tile MMC5 overrides/scrolling and sprite composition are intentionally
// not applied; this is a diagnostic view, not the game framebuffer.
export function palette(p,index){return p.pixColors[index&31]??0;}
function patternPixel(p,tile,x,y){const b=(tile&511)*16+y;return ((p.vramMem[b]>>(7-x))&1)|(((p.vramMem[b+8]>>(7-x))&1)<<1);}
export function renderPatterns(p,pal=0){
  const out=new Uint32Array(256*128);
  for(let tile=0;tile<512;tile++)for(let y=0;y<8;y++)for(let x=0;x<8;x++)out[((tile>>5)*8+y)*256+(tile&31)*8+x]=palette(p,pal*4+patternPixel(p,tile,x,y));
  return out;
}
export function renderNametable(p,table=0){
  const out=new Uint32Array(256*240),base=0x2000+(table&3)*1024,read=a=>p.vramMem[p.vramMirrorTable[a]];
  for(let y=0;y<30;y++)for(let x=0;x<32;x++){
    const tile=read(base+y*32+x)+p.f_bgPatternTable*256,at=read(base+960+(y>>2)*8+(x>>2)),pal=(at>>(((y&2)<<1)|(x&2)))&3;
    for(let py=0;py<8;py++)for(let px=0;px<8;px++)out[(y*8+py)*256+x*8+px]=palette(p,pal*4+patternPixel(p,tile,px,py));
  }
  return out;
}
export function sprites(p){return Array.from({length:64},(_,i)=>{const [y,tile,attr,x]=p.spriteMem.slice(i*4,i*4+4);return {i,y,x,tile,attr,palette:attr&3,flipX:!!(attr&64),flipY:!!(attr&128),behind:!!(attr&32)};});}
