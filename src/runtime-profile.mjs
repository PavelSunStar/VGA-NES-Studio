/* MIT — bounded, actual bus/flow evidence; no extra emulated reads. */
const BRANCH=/^B(?:CC|CS|EQ|MI|NE|PL|VC|VS)$/;
export class RuntimeProfile {
  constructor(limit=65536){this.limit=limit;this.clear();}
  clear(){this.edges=new Map();this.ram=new Map();this.banks=new Map();this.io=new Map();this.previous=null;this.gaps=0;this.edgesDropped=0;this.eventsDropped=0;}
  disconnect(){this.previous=null;}
  instruction(r){
    const p=this.previous;
    if(p){
      if(p.nextPC===r.pc&&p.cycle+p.cycles===r.cycle){
        const target=p.bytes[1]|(p.bytes[2]<<8),next=(p.pc+p.bytes.length)&65535;
        let kind='other / interrupt';
        if(p.interrupt)kind=p.interrupt;
        else if(p.mnemonic==='JSR'&&p.bytes.length===3&&r.pc===target)kind='JSR';
        else if(p.mnemonic==='JMP')kind='JMP';
        else if(p.mnemonic==='RTS'||p.mnemonic==='RTI')kind=p.mnemonic;
        else if(BRANCH.test(p.mnemonic)&&p.bytes.length===2){const dest=(next+((p.bytes[1]<<24)>>24))&65535;kind=r.pc===next?'branch not taken':r.pc===dest?'branch taken':kind;}
        else if(r.pc===next)kind='sequential';
        const k=[p.pc,p.physicalOffset,r.pc,r.physicalOffset,kind].join(':');
        const entry=this.edges.get(k);
        if(entry)entry.count++;
        else if(this.edges.size<this.limit)this.edges.set(k,{from:p.pc,fromOffset:p.physicalOffset,to:r.pc,toOffset:r.physicalOffset,kind,count:1});
        else this.edgesDropped++;
      }else this.gaps++;
    }
    this.previous=r;
  }
  access(address,value,write,pc){
    if(address<0||address>=0x2000)return;
    address&=2047;
    let item=this.ram.get(address);
    if(!item){item={address,reads:0,writes:0,min:value,max:value,last:value,writers:[],otherWriterAccesses:0};this.ram.set(address,item);}
    item[write?'writes':'reads']++;item.min=Math.min(item.min,value);item.max=Math.max(item.max,value);item.last=value;
    if(write&&pc!=null&&!item.writers.includes(pc)){if(item.writers.length<8)item.writers.push(pc);else item.otherWriterAccesses++;}
  }
  event(e){
    const bank=e.type.endsWith(' bank load'),io=e.type==='APU write'||e.type==='PPU write'||e.type==='Cartridge write';
    if(!bank&&!io)return;
    const map=bank?this.banks:this.io,k=bank?[e.type,e.address,e.offset,e.size].join(':'):[e.type,e.address].join(':');
    const item=map.get(k);
    if(item){item.count++;if(io){item.last=e.value;item.min=Math.min(item.min,e.value);item.max=Math.max(item.max,e.value);}}
    else if(map.size<8192)map.set(k,bank?{type:e.type,address:e.address,offset:e.offset,size:e.size,count:1}:{type:e.type,address:e.address,last:e.value,min:e.value,max:e.value,count:1});
    else this.eventsDropped++;
  }
  report(){return {schema:'nes-vga-profile-v1',edges:[...this.edges.values()],ram:[...this.ram.values()],bankLoads:[...this.banks.values()],io:[...this.io.values()],gaps:this.gaps,edgesDropped:this.edgesDropped,eventsDropped:this.eventsDropped};}
}
