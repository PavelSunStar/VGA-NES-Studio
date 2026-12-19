# VGA NES Studio

NES ROM analysis and educational laboratory, separated from NES_VGA_Studio 0.33.0.

[Open online](https://pavelsunstar.github.io/VGA-NES-Studio/) · [ROM Analyzer Pro](analyzer.html) · [NES Emulator Handbook 1.27](book.html) · [Native game constructor](https://github.com/PavelSunStar/VGA-Game-Constructor)

- iNES/NES 2.0 metadata, 6502 disassembly, mapper snapshots, static analysis, decompiler, ROM to C++ header.
- JSNES preview/debugger, runtime tracing, memory and flow analysis, graphics/CHR extraction, music/APU capture, levels, recovery, native translator and porting tools.
- Russian interactive NES handbook and reference literature.

## Transfer to the constructor
Save a .nesvga.json project without embedding ROM. Open it in VGA Game Constructor to edit gameplay and build native C++ for ESP32-S3. Resource panels here exist to inspect, edit and export extracted NES data; the independent game engine UI is only in the constructor. Some shared native schema and simulation modules are retained internally for porting validation and differential analysis.

ROM files are processed locally. Use only your own or authorized ROMs. No commercial games are included. MIT; vendored JSNES licensing retained.

## VGA Link 1.0

Единая экосистема Paint / Game / NES: файл `.vgalink.json`, локальная передача и обмен ресурсами. [Руководство](docs/VGA-LINK.md).

## Единая экосистема
[Состав трёх студий и архивы оригиналов](docs/CONSOLIDATION.md).

[Классические Capture, NSF, APU и Tracker](docs/legacy-tools.md).
