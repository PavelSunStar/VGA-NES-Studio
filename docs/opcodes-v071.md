# Ricoh 2A03 opcode support 0.7.1

The analyzer distinguishes byte decoding from executable lowering. All 256 values have a mnemonic, addressing mode, length, and category. 244 non-JAM values also have nominal base cycle counts; branch/page crossing, memory bus timing and DMA can add cycles.

| Category | Values | Static CFG | Generated C++ |
|---|---:|---|---|
| Official | 151 | Normal | Logical lowering |
| Stable undocumented | 85 | Normal | Logical lowering |
| Hardware-dependent/complex | 8 | Decode + diagnostic, conservative state | Explicit Unsupported |
| KIL/JAM | 12 | Terminal, no sequential successor | Explicit Halted |

The conservative decode-only group is XAA ($8B), LXA ($AB), AHX ($93/$9F), TAS ($9B), SHY ($9C), SHX ($9E), LAS ($BB). The names may differ in emulator implementations (ANE, SHA, SHS, LAE). We deliberately do not approximate tricky silicon-dependent/addressing behavior in native lowering.

Single-byte $1A is NOP, size 1, base cycles 2. Operand-bearing NOPs consume the correct length; memory-addressed forms perform a logical read in generated C++, but this is not cycle-level dummy bus emulation. The additional stable lowerings include SLO/RLA/SRE/RRA/DCP/ISC, LAX/SAX, ANC/ALR/ARR/AXS and the immediate SBC alias. These instructions are also recognized by Debugger Pro, so observed immediate bytes are included in runtime evidence.

Select **Opcode demo** in Studio's demo selector or **Демо opcode** in ROM Analyzer Pro. The original fixture runs instructions at $C000 and loops at $C011; a distinct IRQ target contains KIL for static analysis. No third-party game data or emulator source is included. Static paths, especially IRQ vectors, can point to bytes that never execute; use Dynamic Analysis to distinguish observed code. The C++ lowering is instruction-level only; it is not a complete native ESP32-S3 game or a cycle-accurate emulator.

Tests check all 256 encodings and compare 85 stable undocumented encodings × 3 register/memory patterns with the existing JSNES core. Hardware timing, all possible register inputs, and actual ESP32-S3 performance are not certified.

References: [NESdev unofficial opcodes](https://www.nesdev.org/wiki/CPU_unofficial_opcodes), [Visual6502 opcode matrix](https://www.nesdev.org/wiki/Visual6502wiki/6502_all_256_Opcodes), vendored JSNES CPU definitions.
