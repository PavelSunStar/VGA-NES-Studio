# Game Logic Analyzer · 0.8
1. Open an original or authorized ROM. Select its mapper snapshot in Analysis 6502.
2. Open NES Preview / Debugger, load the exact working ROM, open Debugger Pro, enable trace recording, and run/step through relevant behaviors.
3. Open Game Logic Analyzer and select "Взять живую трассу", or import a runtime trace in Dynamic Analysis Pro and select "Из Dynamic Analysis". SHA-256 and known physical PRG bytes must agree.
4. Review functions, RAM, call graph edges, backward transitions and contested code. Filter by CPU address, physical offset, mnemonic or name.
5. Click a RAM or PRG address; enter an identifier and save. Save the Studio project JSON to keep symbols. Symbols are scoped to ROM SHA-256; a changed ROM uses another context. Export the JSON model and game_symbols.h separately.

Static calls and loops belong to the selected mapper snapshot. A runtime edge or instruction fetch shows an observed event, not a proven high-level function, gameplay loop or variable. A PRG byte can legitimately be both an opcode and operand in different paths. Incomplete instructions at the end of the mapped PRG retain the decoded mnemonic and available bytes without fabricating operands beyond the mapped range. Unknown execution is not data. Imported reports are not authenticated; hardware-dependent opcodes and memory mapped I/O retain prior limitations. Coverage may be dropped by bounded recording. The C++ header declares **user-named** symbols and a zero-initialized state scaffold, not a native game implementation. The header uses fixed-width integer types, independent of VGA asset headers.

## External C++ emulator test on desktop
The browser continues using JSNES. An external, compatible user-owned emulator may be built without the ESP32 board using:
```sh
bash tests/host-emulator-smoke.sh /path/to/emulator/include
```
Requires a desktop C++17 compiler and Node.js. The source directory must provide the CPU6502, Bus, Cartridge, PPU and ApuMidi interfaces used by the harness. The script generates three original NROM ROMs in a temporary directory and uses empty host definitions of ESP placement attributes. It does not redistribute any external source.
The smoke test executes 60 PPU frames for each fixture, verifies the counter, stable undocumented instructions, background and sprite rendering, controller movement and APU register writes. It is not cycle-accuracy validation, PCM audio validation, mapper-wide validation or an ESP32/VGA hardware test. The scheduler is a host-only integration approximation.
