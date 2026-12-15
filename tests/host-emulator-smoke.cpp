#include "bus.h"
#include "cpu6502.h"
#include <vector>
#include <fstream>
#include <iterator>
#include <cstdio>
#include <cassert>
#include <set>
// Integration test for an external compatible emulator source tree. Not itself an emulator.
int main(int argc,char**argv){
 assert(argc==4);
 for(int i=1;i<argc;i++){
  std::ifstream in(argv[i],std::ios::binary);std::vector<uint8_t> rom{std::istreambuf_iterator<char>(in),{}};
  Cartridge cart;CPU6502 cpu;Bus bus;PPU ppu;ApuMidi apu;std::vector<uint8_t> fb(256*240);
  assert(cart.load(rom.data(),rom.size()));bus.connectCartridge(&cart);bus.connectPPU(&ppu);bus.connectAPU(&apu);cpu.connectBus(&bus);ppu.connect(&cart,&cpu);bus.clearRam();apu.reset();ppu.reset();ppu.setFramebuffer(fb.data());cpu.reset();
  uint32_t ticks=0;
  while(ppu.frames()<60&&ticks<2000000&&!cpu.halted()){
   bus.setController1(ppu.frames()>=30?0x80:0);
   auto n=cpu.runCycles(8);ppu.advance(n);apu.advance(n);ticks+=n;
   uint8_t page;if(bus.takeDMA(page)){for(int b=0;b<256;b++)ppu.dmaByte(bus.cpuRead((page<<8)|b));ppu.advance(513);apu.advance(513);ticks+=513;}
  }
  auto r=cpu.registers();std::set<uint8_t> colors(fb.begin(),fb.end());
  printf("%s frames=%u ticks=%u PC=%04X A=%02X X=%02X RAM20=%02X RAM21=%02X VRAM writes=%u APU writes=%u colors=%zu halted=%d\n",argv[i],ppu.frames(),ticks,r.PC,r.A,r.X,bus.cpuRead(0x20),bus.cpuRead(0x21),ppu.vramWrites(),apu.writes(),colors.size(),cpu.halted());
  assert(!cpu.halted()&&ppu.frames()==60);
  if(i==1)assert(bus.cpuRead(0x20)==11&&r.PC==0xc010&&r.X==4);
  if(i==2)assert(bus.cpuRead(0x20)==0x81&&bus.cpuRead(0x21)==2&&r.A==0x83);
  if(i==3)assert(ppu.vramWrites()==1056&&colors.size()>1&&apu.writes()>0&&bus.cpuRead(0x20)==150&&bus.cpuRead(0x21)==112);
 }
}
