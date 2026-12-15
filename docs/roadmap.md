# Roadmap / План разработки

## 0.1 — Compatibility lab
- [x] NES header inspector.
- [x] Original demo assets, pixel editor, level editor and collision layer.
- [x] Indexed8 packed `.h` collections and palette.
- [x] Arduino demonstration export.
- [x] Synthetic format and project tests.
- [ ] Real browser and ESP32-S3 hardware validation.

## 0.2 — Initial ROM Analyzer Pro
- [x] Standard NROM parsing, vectors and manual entry points.
- [x] All 256 opcode values decoded; 236 logical C++ lowerings, 12 JAM stops and 8 decode-only values.
- [x] Static control-flow and memory-reference reports, explicit missing paths.
- [x] Synthetic host compilation/execution tests and a native VGA counter example.
- [ ] Dynamic tracing, hardware adapters and validated code/data classification.

## 0.3 — Integrated resource and project editor
- [x] Physical CHR-ROM bank viewer and planar pixel editor.
- [x] Indexed8 sprite/tile composition, painting and compatible header exports.
- [x] Editable maps and collision layers in shared project; legacy Lab JSON migration.
- [x] HEX inspection/editing, CPU map of static references, named entry candidates and C++-like pseudocode.
- [x] Original frequency-duration track editor, preview and table export.
- [ ] Direct VGA_Studio header import and .vgaproject exchange.
- [ ] PPU snapshots, animation authoring and Russian/English switching.

## 0.4 — Desktop IDE and bank-aware static analysis
- [x] Project tree, central editors, inspector, resizable lower analysis pane.
- [x] Static PRG snapshots for mappers 0/1/2/3/4/7/66; stop at possible PRG mapping changes.
- [x] Physical code/read/vector/unknown classification, conservative constant/zero-page analysis.
- [x] Callsite and indirect-target candidates, bank-specific annotations and synthetic tests.
- [ ] Runtime mapper state and dynamic traces, control flow across banks, semantic code/data recovery.
- [ ] Native VGA/APU/input adapters and hardware testing.

## 0.5 — Native runtime
- Separate engine state, level/object definitions, physics, input, game events and audio.
- Compile original authored game logic to native ESP32-S3 C++.
- Preserve data-driven editing and replace NES hardware dependencies with VGA, controller and audio abstractions.
- Run deterministic tests for input, physics, level transitions and resource IDs.
- Compare known original homebrew behavior and measure real hardware performance.

The end goal is a native executable with editable levels/assets/logic rather than an interpreter of the NES ROM on ESP32. Game-specific recovery requires original/authorized sources or format information. Public repository tests must never include commercial game assets or ROMs.


## 0.11 — Native Game Builder
- [x] Grid-game authoring: spawn/exit, BFS path validation, sprite and sound selection.
- [x] Original two-level native rule template, scroll camera, collision and transitions.
- [x] Editable C++ logic, ROM-free Arduino sketch ZIP and platform adapter with existing Indexed8 resources.
- [x] Host rule parity, shim compile and ZIP validation.
- [ ] Hardware compile and VGA frame timing on the actual ESP32-S3 board.
- [x] Expand native rule templates to platformer, scrolling objects, entities, triggers and animation; game-specific recovery remains author-driven.

## 0.12 — Game Engine Pro
- [x] Platformer authoring: integer movement, gravity, swept tile collisions, horizontal patrols, tokens, hazards, triggers, lives, checkpoint scores and scrolling.
- [x] Edit per-level entities and frame ranges; reuse resource and sound editors.
- [x] Pause / step / play standard rules, inspect events, export ROM-free C++ and project.
- [x] Original two-level demo, JavaScript/C++ deterministic state parity and host VGA compatibility shim.
- [ ] Hardware timing, actual ESP32-S3 compilation and validation.
- [x] Configurable event/condition/action authoring (0.13); semantic ROM recovery still requires game-specific information.
- [ ] Richer animation states and graph editing.

## 0.13 — Visual Game Logic
- [x] Ordered event rules, variables, conditions, object activation, three enemy states and exit gating.
- [x] Player pulse and collision event rules, score/health/sounds, deterministic simulation and native C++ export.
- [x] Original demo, validation, project persistence, native parity, documentation.
- [ ] Real ESP32-S3 compilation/timing and physical control validation.
- [ ] Next: richer action chains, named persistent variables, reusable behavior templates and multi-scene conditions.



## 0.14 — Game Porting Assistant
- [x] RAM mapping with exact ROM SHA-256, bounded input scripts and reports.
- [x] Compare reference NES frames with native ticks; import final-frame assets.
- [x] Draft explicit editable event rules and export C++ replay checker.
- [x] Original fixture and positive/negative host checks.
- [ ] Hardware verification, longer sequences, synchronization and event coverage.

## 0.15 — Game Logic Recovery
- [x] Deterministic input recording, frame RAM/OAM, writer context and exact ROM SHA-256.
- [x] OAM motion, visibility gaps, co-motion, repeated visual states, candidate coordinate addresses and overlap evidence.
- [x] Animation import, RAM names shared with analyzer/porting tools, JSON report and teaching fixture.
- [ ] Repeated comparative experiments, object lifetime/state models, map collision inference and structured authored behavior.
- [ ] Actual ESP32-S3 verification.

## 0.16 — Level Recovery Pro
- [x] Bounded viewport alignment, variant counts, camera trajectory and ambiguity reporting.
- [x] Collision candidates, manual map editing, OAM object placements and transactional Indexed8 imports.
- [x] Original fixture, JSON report, regression tests and handbook lab.
- [ ] Multiple runs / rooms, region anchors, raster-aware capture, original level-format inference and actual device verification.

## 0.17 — Game Structure Analyzer
- [x] Effective PRG operand reads and contiguous RAM write evidence; physical bank attribution tested with UxROM.
- [x] Little-endian pointer candidates, bounded raw/RLE format search and fixed object record decoding.
- [x] Explicit VGA tile-ID mapping, editable map import, raw structure header, JSON, original fixture and handbook.
- [ ] Trace decompression source-to-destination causality, more codecs, split pointer tables and banked pointers, hardware validation.

## 0.18 — Data Flow Analyzer
- [x] Observed PRG/immediate → register/flag → RAM/stack → CPU port value provenance, branch conditions and physical-bank offsets.
- [x] Backward slice, forward use query, scoped RAM symbols, reports and original lab with regression tests.
- [ ] Address and control dependence, bit-level influence, interrupt context, unofficial opcode provenance, cross-run comparison and native implementation validation.

## 0.19 — Control & Address Flow Analyzer
- [x] Separate verified address, pointer and index provenance from value dependencies; observed control edges, conditional backward-branch visits and PRG source queries.
- [x] Strict complete indexed-copy run proof and standalone checked C++11 kernel, original ROM and cross-runtime tests, JSON/slice export and handbook.
- [ ] Recover additional loop idioms (RLE/split tables), control dependence of writes, routine inputs/outputs, authored structured IR, multi-run verification and native target integration.

## 0.20 — Native Logic Translator
- [x] Bounded instruction tape and physically matched completed JSR/RTS with candidate inputs/outputs.
- [x] Fully observed count/value/zero RLE and indexed-copy translation, constrained editable IR, input/output comparison and native C++11 headers.
- [x] Explicit level import (dimensions, VGA ID mapping, collision IDs); original demos, positive/negative tests and handbook.
- [ ] Next: reusable saved kernel library, multi-run verification, richer codecs/record loaders and native level pipeline; general gameplay behavior recovery and ESP32-S3 hardware validation remain future work.

## 0.21 — Native Level Pipeline
- [x] Persist validated reusable kernels and selected data; unique function names, explicit provenance, safe author JSON import.
- [x] Recognize FF-terminated triplet loaders; two more manually authored RLE layouts, encode editable VGA levels.
- [x] Preview maps, edit source object records and map to native scene roles, append validated scenes; export optional native library in PlatformGame ZIP with materialized levels and object definitions.
- [x] Original lab, cross-runtime tests, backwards-compatible project schema and handbook.
- [ ] Next: typed object-record encode/repack and per-level asset/codec bindings, multi-run semantic validation, native compressed map loader integrated with runtime; ESP32-S3 hardware validation.

## 0.22 — Native Runtime Loader
- [x] Raw / RLE packed maps and collisions, automatic smaller encoding, persistent per-level codec and exact library bindings.
- [x] Packed native object definitions, bounded C++ runtime decoding, reusable scene buffers, export ZIP without original ROM, memory report.
- [x] Author demo, genuinely recovered kernel binding tests, game state parity, invalid-stream and UI tests, handbook.
- [ ] Next: native logic/event semantic validation, dynamic object spawning, banked/streamed large worlds, actual ESP32-S3 Flash/DRAM/PSRAM measurements and hardware profiling.

## 0.23 — Native Object Engine
- [x] Validated per-object profiles, five AI modes, camera activation, suspend/resume local state, three pose animation ranges and visual rule integration.
- [x] Editor, reusable profile clipboard, live test bench, sparse C++11 behavior table, raw/compressed game ZIP and project persistence.
- [x] Original lab, host runtime comparison, regression and UI tests, handbook.
- [ ] Next: observed NES-to-native behavior evidence and comparison (position/velocity/state/timing with explicit RAM and object mappings), richer scripted state machines and reusable named archetype library; dynamic spawn/despawn pool and real ESP32-S3 hardware measurement.

## 0.24 — Game Behavior Analyzer
- [x] ROM-scoped RAM-to-native object/player mappings and deterministic frame control.
- [x] Actual watched CPU write attribution, per-frame plots and first divergence, JSON/CSV/C++11 replay.
- [x] Original 100-frame fixture and host-compiled raw/compressed parity; mismatches and unavailable levels.
- [ ] State-transition hypotheses from multiple input scenarios, editable action graphs and device verification.

## 0.25 — State Machine Recovery
- [x] Independent training and held-out ROM runs; bit-field state observation and CPU writer evidence.
- [x] Editable state graph, input masks, dwell age intervals, priority/conflict diagnostics, JSON/C++11 export and replay verification.
- [x] Original lab and deliberate unseen-input and ambiguous-context tests.
- [ ] Next: explicit state entry/tick/exit actions bound to native animation, movement, sound and object spawning; per-actor runtime controller and device measurements.

## 0.26 — Game Action Engine
- [x] Per-enemy FSM with independent age and enter/tick/exit/hit actions.
- [x] Animation overrides, movement, audio, eight hostile projectiles with collision, fixed dormant-slot activation and resets.
- [x] Native C++11 adapter with raw/compressed exports, editor, original lab, validation and regression, Handbook 1.20.
- [ ] Next: multiple named FSM archetypes, richer environment-driven transition conditions and observed event-to-action comparison; actual board validation.

## 0.27 — Game Entity System
- [x] Reusable named archetypes, instance bindings, HP, contact/pulse damage, protection, rewards and independent FSM per enemy type.
- [x] Native consolidated machine/action data, fixed per-instance state, removal/reference checks, raw/RLE parity, original lab and handbook.
- [ ] Next: game events and environment-driven AI transitions, visible action graph editing for each archetype, richer inventory/items and original native configuration presets. Hardware validation remains open.

## 0.28 — Game Event System
- [x] Autonomous environment-driven per-type FSM sensor transitions, ordered scene event rules and timers.
- [x] Door overlays with shared visual/collision state, safe close, scene-local variables and one-shot switches.
- [x] Visual editor, original lab, game_events.h and native raw/RLE ZIP validation, Handbook 1.22.
- [ ] Next: inventory, items and persistent world flags, reusable events and richer scene graphs; compare against observed authorized ROM events, verify device performance.

## 0.29 — Game Inventory System
- [x] Stable item types, stacks, weapons, healing, collectible bindings and keyed doors.
- [x] Persistent world flags, inventory event rules, checkpoint rollback and scene-entry saves.
- [x] Browser slot, portable validated binary save, native NVS adapter, exact cross-runtime save parity and Handbook 1.23.
- [ ] Next: multi-route world/scene graph, branching portals and backtracking, richer item effects and dialogue/quests, hardware verification.
