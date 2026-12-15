# NES Debugger Pro — Studio 0.6

Open **NES Preview / Debugger**, then **Debugger Pro**. Both the main screen and compact debugger screen show the same emulator, not a second ROM instance. Load an authorized local ROM or open the original Pixel Pad demo. Use the original/working ROM selector to choose the intended copy. Leave the debugger closed for ordinary fast preview.

## CPU and trace

- Click **Загрузить** to power on, add a CPU breakpoint (hex, e.g. C000 for the original demo), then **Run**. The emulator stops before that instruction. Breakpoints match CPU addresses in *all* banks, not a physical PRG offset; at a stop Run skips that breakpoint once. **Step +1 instruction** executes one instruction, including any interrupt entry following it; on power-on it first processes the RESET sequence.
- Registers A/X/Y/SP/PC/P and flags reflect JSNES state; B/unused bits are the core's internal status representation, not physical 6502 flags. A debugger snapshot never performs a CPU I/O read.
- Tick **Запись trace** to collect actual instruction starts. The core is executed without its idle-loop skipping in debugger mode. The trace contains CPU PC, fetched opcode and available instruction bytes, official mnemonic (undocumented opcodes may be shown as UNDOC), pre-instruction registers, next PC and elapsed cycles including DMA/interrupt entry. PC after an instruction can point at an interrupt handler.
- **Code Tracer** shows the newest 150 matching rows; export JSON contains the last 16,384 instructions, up to 65,536 unique PC/offset/opcode counters and last 4096 bus/bank events. Dropped counts are explicit. Events are recorded while the debugger is on; opcode trace/counters are only recorded while the trace checkbox is on. Long-running traces roll over, not unlimited. Clearing the logs leaves registers and breakpoints intact.
- The report includes which ROM source was selected, name, mapper, byte size, and SHA-256 of the actual loaded ROM where Web Crypto is available. These observations are evidence for subsequent dynamic/static analysis, not a fully recovered program or automatically translated C++.

## Inspectors

- **RAM Watch:** internal 2 KiB RAM, page navigation, exact byte search and up to 64 watched addresses. A watch reports values sampled when the panel updates; watched RAM write bus events appear in Code Tracer. No side-effectful reading of PPU/APU/cartridge I/O.
- **PPU / VRAM:** cached register/scanline state (with deferred dots), raw mapped patterns, palette, nametable including attributes and memory hex dump. It is not a fully composed scene: special mapper rendering overrides, scroll and sprites are not applied. PPU palette colors are from the core.
- **Sprites / OAM:** all 64 entries, raw stored Y, X, tile, palette, priority and flips. 8×8/8×16 mode from PPU.
- **APU:** five base channel snapshots (not pitch or extracted notes), CPU bus writes to base APU registers. Expansion audio is not decoded by this inspector.
- **Mapper:** real observed bank-copy operations and cartridge bus writes. For direct PRG reads, initial windows are matched against full 8 KiB ROM bank bytes; identical candidates are ambiguous. Later actual bank-copy calls update the window map. Custom PRG readers (e.g. MMC5) intentionally show unknown physical offsets. Some special CHR mapping modes are not represented by generic bank-copy events; cartridge writes are observations, not all proven mapper registers.
- APU/PPU state is the core's cached state (the core uses deferred cycles); reading it does not advance emulation.

The debugger uses locally vendored JSNES 3.1.0 without edits to its files. Studio instrumentation is MIT and the vendored JSNES source is Apache-2.0. Standard NTSC preview only; debugger overhead can lower FPS. Reset, source changes and edits of the working ROM discard its runtime session and trace, so export beforehand. Breakpoint/watch definitions are kept in the current page; there is no persistent save state or breakpoint project file yet. No third-party ROM is bundled or transmitted.

Regression tests use only original fixtures, including a four-bank UxROM with a real bank switch, a counter and the Pixel Pad graphics/audio/input fixture.
