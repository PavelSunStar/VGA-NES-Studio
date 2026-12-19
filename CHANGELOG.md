# Changelog

## 0.33.0 — GUI & HUD Designer

- Opt-in title/level selection, pause, read-only inventory, victory and game-over screens; editable Indexed8 layout, titles, fixed action labels and palette indexes.
- Five HUD fields (HP, score, lives, level, item total) and a 97-character original 5×7 Cyrillic/Latin uppercase bitmap font with per-glyph editing.
- Original Lantern Station demo, gui.h / hud.h / fonts.h and native C++ integration. Six host build variants (raw/RLE with base, NPC and cutscene projects); GUI leaves checkpoint fingerprint unchanged. Handbook 1.27. Physical hardware validation pending.

## 0.32.0 — Cutscene & Animation Studio

- Optional 32 scene-entry clips of up to 3600 ticks and 64 keys each, five tracks: camera, animated overlay actor, ASCII caption, sound, scene variable. Integer linear interpolation and frame playback; deterministic 60 Hz cutscene freezes gameplay.
- Timeline transport, scrub, key inspector, Original Beacon Courier two-level demo, selected level launch, direct cutscenes.h and animations.h and full PlatformGame export.
- Host C++/JS parity for raw/RLE and NPC/world/checkpoint combinations; existing non-cutscene checkpoint ABI preserved. Handbook 1.26. Physical ESP32-S3 verification pending.

## 0.31.0 — NPC & Quest System

- 32 static NPC actors, 128 editable branching dialogue nodes, 32 quest records, stable IDs and up to four conditions/actions per dialogue node (one condition/action per choice).
- Item/flag/quest conditions, accept/complete actions, atomic barter, single-use rewards and story flags. Dialogue pauses the simulation; successful transactions checkpoint at the NPC. Quest journal persists through rooms and rollback.
- Original Lantern Station, authoring forms, branching table, playable bench, Game Engine Pro controls T/1–4, local save/load, native NPC/dialogue/quest headers, VGA journal and serial controls. ASCII text for native VGA. Handbook 1.25. Host tests raw/RLE share exact checkpoint bytes; real ESP32-S3 validation pending.

## 0.30.0 — World & Scene Graph

- Optional directed graph with selectable start, up to 128 routes, return and same-room teleport, item cost, flag/gate conditions, explicit FINISH.
- Scene-local variables, gate, timer and once flags survive room transitions; retired actors and doors remain persistent, living actor motion resets. Graph-aware checkpoint codec extends 842 bytes to 2410 without changing non-graph projects.
- Visual graph and topology diagnostics, source/destination map picking, step bench, original Crystal Circuit demo, browser/portable checkpoint and native world_graph.h/PlatformGame.zip. Handbook 1.24; JS/C++ tick and save parity for raw/RLE. Physical ESP32-S3 verification pending.

## 0.29.0 — Game Inventory System

- Bounded item library, collectible bindings, stack capacity, weapon selection and bonus damage, explicit healing, consumable/nonconsumable key locks.
- Persistent door/lock state, retired pickups and defeated typed enemies, 16 world flags, item/flag event conditions and actions. Scene-entry and trigger checkpoints restore progress and position; transient actors/projectiles reset.
- Browser inventory editor and bench, full-game controls E/H/S/L, browser slot scoped to project signature, portable 842-byte save file with validation and checksum. Native inventory.h, codec and opt-in ESP32 Preferences/NVS save/load commands.
- Original two-scene relay, host JS/C++ parity for 249 ticks in each raw/RLE build, exact JS save-byte import/export, malformed save checks and host NVS shim compile, Handbook 1.23. Actual hardware/NVS verification remains open.

## 0.28.0 — Game Event System

- Ordered autonomous transitions per enemy type: proximity, ground/air, wall, contact, hit, low HP, elapsed state age; fall back to authored input transitions.
- Ordered scene events, periodic timers, shared variables, goal gate, sound and dynamic tile/door collision overlays; occupied doors refuse closure.
- Editor, original event lab, deterministic tick bench, game_events.h and PlatformGame ZIP, raw/RLE native parity, Handbook 1.22. Scene-local state, fixed tables; no automatic semantic recovery or board validation.

## 0.27.0 — Game Entity System

- Reusable named enemy, coin, hazard and trigger archetypes, stable IDs, same-role scene bindings, transactional propagation of shared sprite/AI settings, independent HP and FSM state per instance.
- Per-type machine/action JSON authoring, copy existing ROM-derived FSM, reusable compiled tables, hit and death phases. Player HP per life, configurable contact and pulse damage, timed invulnerability and rewards.
- Original Game Entity Lab, native entity_types.h / multi-FSM game_actions.h, raw/compressed C++11 parity over 592 ticks; mixed legacy/type spawn and entity-only builds, browser-script and UI regression, Handbook 1.21.
- Authored enemy FSM only; fixed actor/projectile pools, no arbitrary ROM semantic conversion or physical ESP32-S3 validation.

## 0.26.0 — Game Action Engine

- Bind a shared authored FSM to independent native enemy instances; ordered enter/tick/exit/hit actions, grounded/airborne/near conditions; movement, animation overrides, sound, disable, hostile shots, preallocated dormant-slot spawn.
- Eight bounded hostile shots, swept tile/player collision, damage and scene reset; profile and state reference validation, object deletion remapping, editor with 1/30-tick preview.
- Original Game Action Lab, raw/compressed C++11 export with game_actions.h and state_machine.h, 588 exact host JS/C++ tick comparisons, editor regression and Handbook 1.20. Authored geometry and action mapping; no arbitrary object allocation or hardware verification.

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

## 0.23.0 — Native Object Engine

- Optional authored object profiles with five AI modes, camera + margin activation, suspended local timers, swept tile movement/gravity, guard return and hopper, idle/move/air animation ranges.
- New desktop IDE editor and deterministic 60 Hz test bench: select scene/object, copy and paste profiles, inspect actor state, preview step inputs and export `object_behaviors.h` or PlatformGame.zip.
- Existing visual rules can select modes 3/4 for profiled enemies; invalid profile removals are rejected. Compressed and raw game exports share the same native behavior logic; old exports unchanged without profiles.
- Original lab: 10 authored objects, 6 profiles, 102 logical bytes; 684 state comparisons in host C++ and JS, UI and persistence tests, Handbook 1.17. Camera activation uses fixed 64 actor slots, not a dynamic allocation system. No arbitrary 6502 routine-to-class translation or physical board verification.

## 0.22.0 — Native Runtime Loader

- Optional raw/RLE per-level map and collision streams, Auto codec selection, exact-output library bindings, reusable active map/collision/object buffers, validated record loading and clean failure handling.
- Runtime Loader IDE tab, persistent selections, stale binding diagnostics, example, ZIP/C++/memory JSON exports, backwards-compatible raw export.
- Original two-level lab: 2548 → 89 bytes (88 Auto); active map/collision buffers 1408 bytes. 621 native/JS states and 120 states with recovered kernels, malformed codec and UI tests. Handbook 1.16.
- Estimates exclude compiled metadata and code; no actual device link, timing or PSRAM verification. Custom C++ requires standard raw export.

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

## 0.13.0 — Visual Game Logic
- Add a visual event/condition/action editor with ordered rules, 8 variables, one-shot behavior, conditional exit lock, object activation, patrol/idle/chase, score/life bonuses and sounds.
- Abstract F-key pulses with bounded lifetime, wall collision, enemy hit events and configurable hit actions; original Relay Rules example and runtime inspection.
- Generate native C++ RuleDef arrays; validate references and reindex rules on object deletion. Preserve old projects and explicitly reject mixed custom C++/visual-rule export.
- Compare 665 full JS/C++ states with a 30-rule test fixture; host VGA API shim, ZIP integrity, UI tests and Handbook 1.7. No physical board test.

## 0.12.0 — Game Engine Pro
- Add a platform game authoring tab, configurable 60 Hz integer physics, collision, camera, animation, lives, score, patrol enemies, hazards, one-shot tokens/triggers and gated exits.
- Original playable two-level Skyline Relay demo, object editing, preview/pause/tick, event log and project persistence.
- Export independent PlatformGame Arduino C++ ZIP with unchanged Indexed8 VGA resource headers and optional disabled-by-default GPIO audio/input.
- Compare 621 browser/native state ticks, all seven event flags, host VGA API shim build and archive integrity; expand Handbook chapter 12. No hardware test or automatic semantic ROM translation.

## 0.11.0 — Native Game Builder
- Configure spawn/exit, player sprite and goal sound across editable levels; check collision reachability and report known buffer sizes.
- Original two-level Beacon Trail grid-game demo and native-rule preview with keyboard, collision, level changes, camera scrolling and goal sound.
- Edit and persist C++ rules. Export a full ROM-free Arduino project ZIP with separate VGA_esp32s3 adapter, platform configuration, native logic and existing resource headers. Serial input works without selecting GPIO; optional buttons/buzzer are disabled by default.
- Host C++11 build against VGA API shims, full two-level JS/C++ state comparison, ZIP CRC and UI tests. No general automatic semantic ROM translation or hardware validation claimed.
- Handbook chapter 12 expanded with native builder exercise.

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

## Handbook 1.0 (Studio 0.8.0)
- Add a Russian-language, independently authored 12-chapter NES emulator textbook integrated into the Studio navigation.
- Include six local learning laboratories (ROM, bus, ADC, CHR, UxROM and frame timing), a manual testing checklist, full-text search, reading progress, print/PDF and links to public specifications.
- Add pure model and UI contract tests. This documentation edition does not change the emulator core.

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
