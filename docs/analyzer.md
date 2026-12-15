# NES ROM Analyzer Pro / Анализатор 6502

## Scope

The browser analyzes original/authorized iNES and NES 2.0 images locally. The static memory adapter is deliberately limited to standard NES console, mapper 0/submapper 0 with 16/32 KiB PRG. Other valid headers can be inspected, without pretending their bank mapping is known.

All 256 Ricoh 2A03 opcode values are decoded. 151 documented and 85 additional stable encodings have logical C++ lowering; 8 hardware-dependent encodings are decode-only, and 12 KIL/JAM values terminate the affected path. See [opcode guide](opcodes-v071.md). Base-cycle values are informational, not a cycle-accurate CPU implementation.

## Static analysis

- Read RESET, NMI and IRQ/BRK vectors; follow reachable conditional branches, direct JMP/JSR and return sites.
- Resolve indirect JMP only when both pointer bytes are in fixed PRG-ROM; include the NMOS page-wrap behavior. RAM indirect JMP remains a diagnostic; known destinations can be entered manually.
- Record discovered instructions, approximate basic blocks, entry-point candidates, edges, static memory reference bases (PPU/APU/controller/DMA/RAM/ROM), unsupported instructions, overlaps and targets outside PRG.
- Coverage is the unique **physical PRG byte count of decoded instructions**, including 16 KiB NROM mirrors only once. Remaining bytes are unclassified, not assumed to be data. Coverage is not a completeness proof.

Export the address-level disassembly as ASM or structural analysis as JSON. Neither is a recreation of source-level game objects, variables or algorithms.

## Generated native C++

The generated header defines a State (A, X, Y, SP, P, PC), flags, stack and arithmetic helpers. Each discovered instruction becomes compiled C++ statements. Direct flow uses labels and gotos; returns and unresolved indirect transfers use an **address-only dispatch** among translated locations. There is no runtime opcode fetch/decode switch.

The caller supplies a Bus with:
```cpp
uint8_t read(uint16_t address);
void write(uint16_t address, uint8_t value);
```

`nes_aot::run(bus, state, instructionBudget)` executes at most the given number of compiled instructions and returns BudgetExhausted, Unsupported, Untranslated or Halted (KIL/JAM). On suspension, PC identifies the next address (or the failing target). State defaults to deterministic synthetic reset values. `interrupt(bus, state, nmi)` provides explicit entry into the discovered handler; the host chooses timing and polling. This helper does not simulate interrupt-edge and IRQ polling timing.

The lowering handles binary ADC/SBC regardless of decimal flag (Ricoh 2A03), arithmetic and status flags, 8-bit / 16-bit wrapping, stack push/pull, JSR/RTS, BRK/RTI and indirect JMP behavior at instruction level. The C++ tests compile all supported opcode lowerings, then execute selected original synthetic programs. That **does not** mean all opcode/address/flag combinations were exhaustively validated.

### Deliberate limitations

- No cycle timing, dummy bus accesses, DMA, APU/PPU register effects or interrupt-polling accuracy. Read/modify/write uses a single logical final write; this is not a bus-accurate NES emulator.
- Dynamic jumps can reach only previously analyzed labels. Code in RAM, non-NROM mappers, unstable undocumented opcodes, self-modification and other indirect/unknown paths require further work.
- PRG data reads are not included in the generated header. A Bus adapter or recovered typed data tables must supply authorized data used by a program.
- No automatic variable/function naming or semantic code/data recovery. The analysis does not claim to recover complete gameplay from arbitrary ROMs.
- No automatic conversion of PPU/APU hardware accesses into native VGA/audio APIs. A separate native gameplay runtime and authoring abstractions are required.
- Native C++ is not a fully built or hardware-tested firmware. See the independent original [NROM AOT VGA demo](../examples/NROM_AOT_Demo/).

## References

- [NESdev Instruction reference](https://www.nesdev.org/wiki/Instruction_reference)
- [NESdev 2A03](https://www.nesdev.org/wiki/2A03)
- [NESdev CPU unofficial opcodes](https://www.nesdev.org/wiki/CPU_unofficial_opcodes)
- [NESdev Programming NROM](https://www.nesdev.org/wiki/Programming_NROM)
- [NESdev NES 2.0](https://www.nesdev.org/wiki/NES_2.0)
- [NESdev Emulator tests](https://www.nesdev.org/wiki/Emulator_tests)
