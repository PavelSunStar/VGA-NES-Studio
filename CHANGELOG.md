# VGA Link — проверка совместимости

- Исправлен совместный импорт RGB332/RGB565 sprite и tile контейнеров `.h`: общая индексная палитра.
- Обновлены регрессионные тесты после разделения IDE; проверяется связь Paint / Game / NES.
- NES сохраняет исходный снимок ROM при обновлении только графики.

# Changelog

## 0.33.0 — standalone migration

Extracted from NES_VGA_Studio commit d7221267d1ea975eb736f898e259f3b9cab82fd2. Existing Indexed8 resource and project formats remain compatible.

## История до разделения

## 0.25.0 — State Machine Recovery

- ROM SHA-256 scoped unsigned RAM byte/word bit-field observation independent of authored native scene; up to four reset-separated scenarios with explicit training/held-out roles.
- Observed state transitions, dwell age, CPU writer PC / verified PRG offset, candidate input/age intervals, ambiguous identical contexts and directed state graph.
- Editable states and priorities, first-match transition rules, overlap diagnostics, replay by scenario and first mismatch, JSON and C++11 headers. State machine header included as an optional standalone module in native PlatformGame ZIP, not automatically wired to object AI.
- Original State Machine Lab: 4 states, 20 training transitions, 12 candidates, 160/160 including held-out; novel-input mismatch and ambiguous contexts tested. Three compiled C++11 replay cases; Handbook 1.19. No claim of complete game logic recovery or physical ESP32-S3 validation.

## 0.24.0 — Game Behavior Analyzer

- ROM SHA-256 scoped mappings to native game/player and scene-specific object fields, signed 8/16-bit RAM, scaling, offsets and tolerances; deterministic input scripts and cancellation.
- Observe real per-frame CPU RAM writes, including RMW dummy writes and unchanged values. Verified physical PRG offsets when known; bounded JSR context is a hint, not semantic function recovery.
- Side-by-side final frames, selected field timeline, per-frame evidence, first mismatch, JSON/CSV/C++11 replay header, persisted project settings and object deletion remapping.
- Original Behavior Lab: 1800 exact checks across 100 frames, four C++11 replays covering raw/compressed exports, deliberate mismatch and unavailable scene. Handbook 1.18. No board timing or general automatic porting claim.

## 0.21.0 — Native Level Pipeline

- Shared bounded IR/code generator, new strict three-byte FF-terminated object-record loader recognition (6 + 9 observed bytes), plus author-only length-delimited count/value and value/count codecs.
- Persistent 32-kernel library; live save, safe import, duplication/editing, source provenance (not renewed NES verification), raw/RLE level encoding, combined namespaced C++11 header.
- Explicit source-to-VGA map/collision mapping, editable objects and spawn/exit, map preview, atomic new level/scene creation and Game Engine Pro ZIP integration. Materialized maps/objects, not automatic execution of recovered code at runtime.
- Original Native Pipeline Lab: 399 observed data bytes, two recovered maps and five record objects; eight compiled kernels, 120 JS/C++ state comparisons, JSON/ZIP and UI tests. Handbook 1.15. No physical board test.

## 0.20.0 — Native Logic Translator

- Bounded optional instruction tape, physical JSR/RTS pairing, observed register snapshots and candidate RAM inputs/writes.
- Strict complete count/value/zero RLE recognition and verified indexed-copy kernels; constrained editable JSON IR and HEX input, output comparison, checked C++11 and separate input headers.
- Import decoded output as editable Indexed8 levels with explicit dimensions, ID mapping and collisions. Two original RLE maps and two copy kernels: 396/396 compiled output bytes; malformed inputs, nonzero initial index, truncated trace, cancellation and editor tests. Handbook 1.14.
- No whole-ROM translation, complete routine signatures, arbitrary IR, or board test.

## 0.19.0 — Control & Address Flow Analyzer

- Observe verified CPU effective addresses, pointer reads, index provenance, page-wrap cases and branch flags; aggregate control transitions by observed physical PRG fetch and backward-branch visits.
- Strict observed counted-indexed-copy recognizer, C++11 copy header (caller-owned arrays, no embedded ROM or emulation), full graph / slice JSON, PRG forward query.
- Original Control Flow Lab: 36 address events, 12 conditions, 2 copy loops, 12/12 C++ output bytes; UxROM same-PC different-bank targets, RLE address and count evidence, incomplete/incorrect pattern refusal. Handbook 1.13.
- No general decompiler, implicit control dependence, DMA or hardware equivalence claim.

## 0.18.0 — Data Flow Analyzer

- Trace observed value provenance through supported 6502 operations, registers, flags, internal RAM, stack and hardware-port writes; physical PRG offsets, forward use and backward slices, branch conditions.
- Original Data Flow Lab, 19 writes and one branch; UxROM, RLE, mirror/stack/RMW, carry, unknown-op and UI tests. SHA-256-scoped RAM names and JSON export.
- Explicit limits and unknown sources; no control/address-dependency inference or full native conversion. Handbook 1.12.

## 0.17.0 — Game Structure Analyzer
- Record selected effective PRG operand reads with bank-aware offsets, grouped data regions and RAM write evidence from reset.
- Find interleaved little-endian pointer candidates; bounded raw/RLE format search with sequential RAM write comparisons.
- Decode fixed-width object records, compare RAM, explicitly map source IDs to VGA tile IDs, import editable levels and export raw source arrays and JSON.
- Original Structure Lab: 177 reads, 399 writes, two pointer tables, 384/384 decoded map bytes and 15/15 record bytes across two loads; UxROM bank attribution and Handbook 1.11. No automatic arbitrary format/semantic recovery or board test.

## 0.16.0 — Level Recovery Pro
- Assemble observed 16×16 world cells from scrolling cached PPU snapshots; PPU unwrap or u16 RAM camera, bounded map, conflicting variants and evidence counts.
- Review collision candidates, paint captured tiles, clear cells, manually place OAM observations with explicit object roles.
- Transactional import to existing Indexed8 and platformer projects; export JSON, existing VGA headers.
- Original Scroll Lab: 480/480 cells over 256px travel, 11 patterns, 20 stopped-frame candidate samples. Handbook 1.10. No automatic collision or object semantics, raster-accurate recovery, or board test.

## 0.15.0 — Game Logic Recovery
- Capture 2 KiB internal RAM, OAM, CHR visual states and last CPU/PRG writers on completed frames.
- Detect OAM tracks, co-motion candidates, repeated visual states, coordinate correlations and geometric intersections.
- Inspect nearby RAM transitions, save ROM-scoped names, import editable Indexed8 animation sequences and export bounded JSON.
- Original Recovery Lab and Handbook 1.9; fix cached sprite pattern table selection for JSNES.

## 0.14.0 — Game Porting Assistant
- Bind exact ROM SHA-256 to named RAM/native fields and input sequences; compare up to 600 frames.
- Report per-field mismatches, observed transitions and simultaneous final frames; import PPU assets and draft editable event rules.
- Original Porting Lab; C++11 reference replay verifies 280/280 checks and catches an intentional 70-check mismatch.
- Handbook 1.8 and project persistence; no ROM embedded by default.

## 0.10.0 — Music & Sound Studio
- Record successful base APU register writes with relative CPU cycles during NES Preview execution, regardless of debugger recording. Capture cached channel state on completed frames; bounded to 1800 frames or 32,768 writes.
- Inspect five channels, filter/paginate register log, view sampled activity, export JSON and Arduino-compatible `apu_events.h`.
- Import approximate tonal tracks from Pulse 1/2 and Triangle; edit pitch, duration, order and rests, audition via Web Audio and export mono MIDI or existing `audio.h`. No exact score, PCM, Noise/DMC note reconstruction or expansion audio.
- Add original APU register-test ROM, Handbook chapter 7 exercise, and regression tests for capture lifecycle, timing, bounded logging, MIDI and UI exports.

## 0.9.0 — Graphics Extractor Pro
- Capture read-only current PPU pattern memory, four logical nametables, render colors, palette RAM and OAM from the existing NES Preview. Export local JSON.
- Import 8×8/8×16 images, OAM flips/transparency, and deduplicated 16×16 blocks into editable 16×15 VGA maps with atomic palette/capacity checks. Raw snapshot, not semantic level data.
- Remember one explicitly chosen local default ROM in IndexedDB and restore it at startup; use the original playable Pixel Pad fixture when none is saved. No third-party ROM distributed.
- Expand Handbook and regression tests for PPU capture and local default persistence.

## 0.8.2 — Quick ROM play
- Add one-action local ROM selection and autoplay in the existing NES Preview / Debugger. Start the original visual fixture directly from the demo button.
- Keep playback independent of a pending Web Audio resume; expose sound state and explicit retry. Preserve source switching, pause-on-hide, debugger and local-only handling. No change to emulation accuracy or native game export.

## 0.8.1 — ROM header export
- Export the original or edited ROM as a full C++ byte array (.h), with Arduino/ESP32 PROGMEM or portable C++ format, customizable array name and compile-time size check. Preserve header, trainer, PRG, CHR and trailing data exactly.
- Add direct Studio and HEX toolbar entry points, a short preview, and Handbook guidance (chapter 2). No change to the emulator core.

## 0.8.0 — Game Logic Analyzer
- Compare static function candidates with observed CPU/physical-PRG instruction starts, JSR edges and loop candidates.
- Track internal RAM accesses, ranges and writer PCs; assign ROM-scoped C++ names and preserve them in project JSON.
- Report overlapping instruction candidates, vector-table bytes, KIL/JAM and truncated instruction metadata separately from observed execution.
- Export a game-logic JSON model and game_symbols.h scaffold.
- Add a desktop smoke harness for an external compatible C++ emulator; three original fixtures tested locally. No external emulator source or third-party ROM bundled.

## 0.7.1 — Full 2A03 opcode decoding
- Decode all 256 byte values with mnemonics, addressing modes, lengths, base cycles (except JAM) and category labels.
- Add logical C++ lowering for 85 stable undocumented encodings, including operand-bearing NOP, combined read/modify/write instructions, LAX/SAX and immediate arithmetic/flags.
- Treat 12 KIL/JAM values as terminal and 8 hardware-dependent encodings as decode-only; stop generated execution explicitly.
- Preserve mapper write barriers and invalidate unsupported abstract state conservatively. Runtime debugger now attributes documented and undocumented operands with the same table.
- Original opcode fixture and 255 instruction-level comparisons against the vendored JSNES core. No external emulator source or ROM bundled.

## 0.7.0 — Dynamic Analysis Pro
- Merge static PRG snapshot with runtime byte evidence, including exact physical operand offsets.
- Bounded aggregate flow across the retained trace window, JSR candidates, RAM read/write observations, PRG/CHR bank loads and PPU/APU/cartridge writes.
- Exact SHA-256 ROM matching for live and imported profiles, with conservative legacy trace support.
- IDE editor with physical bank coverage, paginated function/RAM/flow/I/O views and merged JSON export.
- No automatic semantic game reconstruction or executable C++ generation from runtime evidence.

## 0.6.0 — NES Debugger Pro
- Shared preview/CPU debugger with pre-instruction address breakpoints, single instruction step, register and flag snapshots.
- RAM watch/search and RAM/PPU memory inspection without side-effectful I/O reads; mapped pattern tables, palettes, nametables and all 64 OAM entries.
- Five base APU channel snapshots and register-write history; cartridge bus writes, observed bank load events and known physical PRG windows.
- Bounded runtime opcode trace, execution counters, JSON report with source identity and optional SHA-256.
- Desktop debugger controls with a mirrored live framebuffer; idle-loop skipping off in debug mode, fast preview retained otherwise.
- Trace and breakpoint attribution are conservative; no decompilation of observed traces or automatic native game conversion yet.

## 0.5.0 — Playable NES Preview
- Local vendored JSNES 3.1.0 CPU/PPU/APU, 21 mapper IDs in the core.
- Replay ROM as opened or the current CHR/PRG working copy, preserving the baseline.
- Play/pause, power-cycle reset, frame step, PNG screenshot, volume, keyboard and standard gamepad.
- Original interactive pixel fixture, frame/audio/input and baseline regression tests.
- Preview is NTSC-focused, without persistent cartridge saves; mapper compatibility is not universal. Native export unchanged.

## 0.4.0 — Desktop IDE and mapper snapshots
- Desktop project explorer, central editors, inspector and resizable analysis/output pane.
- Static PRG windows for NROM, MMC1, UxROM, CNROM, MMC3, AxROM and GxROM.
- Bank-specific manual entries and symbol contexts, explicit mapper-switch barriers.
- Conservative constant/zero-page dataflow, physical PRG classification, callsites, ROM reads, indirect candidates and JSON report.
- Original mapper fixtures and regression coverage for mapping, constants and barriers.

Limitations: static snapshots only; no mapper hardware execution, dynamic cross-bank recovery, PPU/APU timing or banked AOT export.

## 0.3.0 — Integrated Studio
- Integrated project with CHR planar pixel editing, tile composition, Indexed8 asset painting, editable maps and collisions.
- Physical PRG/CHR HEX editor and undo, static CPU memory map, annotated function pseudocode and AOT C++ export.
- Frequency-duration sound editor and local preview, project JSON v3 with optional authorized ROM, legacy Lab import.
- Individual and combined VGA-compatible asset headers; tests compile the generated combined header.
- Pages workspace defaults to Studio 0.3; previous editors remain available.

Limitations: NROM-only code analysis, pseudocode is approximate and noncompilable; no automatic PPU/APU conversion, commercial game recovery, or target hardware validation.

## 0.2.0 — ROM Analyzer Pro
- Workspace index with two retained browser tools; Analyzer Pro opens directly.
- Standard NROM-128/256 inspection, documented 6502 decoder (151 opcode encodings), vectors and manual entry points.
- Static control flow, approximate basic blocks and memory references; unknown paths are reported.
- ASM, JSON and partial native C++ header exports, with no opcode interpreter.
- Original NROM AOT counter example and generated C++ compilation/semantic host tests.
- MIT License added.

Limitations: no cycle accuracy, no semantic game recovery, no hardware-bus conversion or real ESP32 validation.

## 0.1.0 — Initial compatibility lab
- Local iNES / NES 2.0 header analysis.
- Original editable tile and sprite set, palette, level maps, collision metadata.
- Project JSON and native Indexed8 sprite pack / tile map header export.
- Arduino VGA asset demo (no CPU emulator).
- Static GitHub Pages entry, format documentation, synthetic regression tests.

Limitations: no native reconstruction of game logic, no game-specific level or audio extraction, no VGA_Studio project round-trip yet. Target compilation, hardware and full browser testing remain pending.

## VGA Link 1.0

- Общий формат обмена, локальная передача между студиями и совместимая проекция ресурсов.
- Сохранение исходников, безопасное обновление графики и импорт VGA .h.

## Консолидация

- Полный файловый снимок оригиналов в архивных ветках трёх студий.
- Классические инструменты управления звуком, логикой и захватом NES распределены по профильным проектам.
