// Original synthetic NROM counter compiled to native C++.
// No ROM image or CPU opcode interpreter is included.
#include <Arduino.h>
#include <VGA_esp32.h>
#include "rom_logic.hpp"

VGA_esp32 vga;
nes_aot::State cpu;
struct DemoBus {
    uint8_t ram[2048]{};
    bool unexpectedAccess = false;
    uint8_t read(uint16_t address) {
        if (address < 0x2000) return ram[address & 0x07FF];
        unexpectedAccess = true;
        return 0;
    }
    void write(uint16_t address, uint8_t value) {
        if (address < 0x2000) ram[address & 0x07FF] = value;
        else unexpectedAccess = true;
    }
} bus;
nes_aot::Status result;
void setup() {
    Serial.begin(115200);
    if (!vga.init(Mode320x240, ColorDepth::BPP_8, true, true))
        while (true) delay(1000);
    vga.loadFont(Font::Arcade8x8);
    vga.setPalette(0, 12, 20, 27);
    vga.setPalette(1, 128, 230, 196);
    vga.setPalette(2, 255, 135, 110);
    result = nes_aot::run(bus, cpu, 100);
    Serial.printf("A=%u X=%u RAM[20]=%u PC=%04X SP=%02X\n",
        unsigned(cpu.a),unsigned(cpu.x),unsigned(bus.ram[0x20]),unsigned(cpu.pc),unsigned(cpu.sp));
}
void loop() {
    const bool ok = result == nes_aot::Status::BudgetExhausted
        && bus.ram[0x20] == 11 && cpu.x == 4 && cpu.pc == 0xC010
        && cpu.sp == 0xFD && !bus.unexpectedAccess;
    vga.cls(0);
    vga.putString(12, 18, "NROM AOT DEMO", 1);
    vga.putPrintf(12, 50, 1, "RAM[$20] = %u", unsigned(bus.ram[0x20]));
    vga.putPrintf(12, 70, 1, "X = %u   PC = $%04X", unsigned(cpu.x), unsigned(cpu.pc));
    vga.putString(12, 105, ok ? "PASS: native C++" : "FAIL", ok ? 1 : 2);
    vga.putString(12, 125, "No ROM interpreter", 1);
    vga.swap();
}
