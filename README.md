# NES_VGA_Studio

Browser-based NES ROM analysis, game asset editor and native C/C++ game development toolkit for ESP32-S3, compatible with VGA_Studio and VGA_esp32s3.

**v0.33.0 — GUI & HUD Designer.** Open the [online workspace](https://pavelsunstar.github.io/NES_VGA_Studio/). The root [index.html](index.html) opens the new [Studio 0.33.0](studio.html), with the original [ROM Analyzer Pro](analyzer.html) and [NES_VGA_Lab](NES_VGA_Lab.html) preserved as separate tools. See [Studio 0.4 guide](docs/studio-v04.md) and the [asset authoring guide](docs/studio-v03.md).

## NES Emulator Handbook

[Open the Russian interactive textbook](https://pavelsunstar.github.io/NES_VGA_Studio/#book) ([standalone page](book.html)). Edition 1.27 covers console architecture, ROM loading, bus, CPU, PPU, mapper, APU, timing, input/state, validation, ESP32-S3/VGA and native game architecture. Includes six local teaching labs, full-text search, locally saved reading progress and printable chapters. Examples are original teaching models; links point to public NESdev specifications. The book develops independently of the Studio version.

## GUI & HUD Designer

Optional native title, level select, pause, inventory, victory and game-over screens; five editable HUD widgets; Indexed8 5×7 uppercase Cyrillic/Latin pixel font with editable glyphs. Export gui.h, hud.h and fonts.h or a complete native sketch. [Guide](docs/gui-hud-v033.md).

## What works today

- **Cutscene & Animation Studio:** 32 scene-entry clips, 64 keys each; editable timeline tracks for interpolated camera movement, one animated cinematic actor, captions, sound cues and local variable assignments. Scrub, play, or step the original Beacon Courier demo; native C++11 export cutscenes.h / animations.h / PlatformGame.zip with raw/RLE and NPC compatibility. [Guide](docs/cutscene-animation-v032.md).

- **NPC & Quest System:** 32 NPCs, 128 dialogue nodes, up to four conditional choices per node, 32 persistent quests, one-time rewards, atomic item barter and story flags. Original Lantern Station demo, character/dialogue/quest editors, journal, checkpoint-aware progress, 2442-byte world+NPC save, direct C++11 headers npc.h/dialogues.h/quests.h. [Guide](docs/npc-quest-system-v031.md).

- **World & Scene Graph:** 64 scene nodes and up to 128 directed portals, editable source/arrival cells, item/flag/clear conditions and FINISH, return travel and compact persistent room variables/timers/gates/once flags. Original three-room playable lab, topology diagnostics, portable 2410-byte world checkpoints, native world_graph.h with raw/RLE parity. [Guide](docs/world-scene-graph-v030.md).

- **Game Inventory System:** 32 stable item IDs, bounded stacks, weapon and healing inventory, key locks, persistent world flags, collected/defeated objects and checkpoint rollback. Event conditions/actions, two-scene original lab, editor, browser slot and portable 842-byte .nvgasav, inventory.h and native C++11/NVS adapter. Exact save-byte and raw/RLE runtime parity; physical board validation remains open. [Guide](docs/game-inventory-v029.md).

- **Game Event System:** ordered autonomous environment sensors for per-type FSMs; scene event/condition/action rules, periodic timers, variables, switch/door tile and collision overlays with safe closing; visual editor and step bench, original event lab, native game_events.h, raw/RLE JS/C++ parity. [Guide](docs/game-events-v028.md).

- **Game Entity System:** reusable enemy, coin, hazard and trigger types; linked instance authoring and propagation; separate authored FSM per enemy type, independent health/state per instance, player HP/invulnerability/damage, configurable rewards and death phase. Original lab, JSON FSM/action editor, native entity_types.h and multi-FSM game_actions.h, raw/compressed parity. [Guide](docs/game-entities-v027.md).
- **Game Action Engine:** bind authored FSM states independently to profiled enemies, edit ordered enter/tick/exit/hit actions and conditions, change AI/motion/animation/audio, fire bounded hostile projectiles and activate dormant non-required scene objects. Deterministic step bench, project persistence, native game_actions.h and PlatformGame ZIP, raw/compressed JS/C++ parity. [Guide](docs/game-actions-v026.md).
- **State Machine Recovery:** independently reset NES scenarios, unsigned RAM bit-field extraction, observed state transitions, dwell time and actual CPU writer evidence. Build editable deterministic first-match rules with input masks and age intervals, visualize a directed graph, diagnose ambiguous observations and overlapping rules. Separate training and held-out replay; original lab: 4 states, 20 transitions, 12 rules, 160/160 checks including the independent fourth scenario. New input intentionally exposes a divergence. C++11 state_machine.h and fsm_replay.h, optional native ZIP header, JSON. [State machine guide](docs/game-fsm-v025.md).

- **Game Behavior Analyzer:** map signed/unsigned 8/16-bit NES internal RAM to native player and object fields, bind by ROM SHA-256, replay deterministic frame inputs, compare charts and locate first divergences. Inspect actual CPU write PCs, verified PRG offsets, bounded JSR context and same-value/dummy RMW writes; JSON/CSV and standalone C++11 replay header. Original Behavior Lab: 18 fields × 100 frames = 1800 exact matches; intentional offset error and unavailable scene detected, raw/compressed C++ tested. [Behavior Analyzer guide](docs/game-behavior-v024.md).

- **Native Object Engine:** optional per-object authored behavior profiles (patrol, idle, chase, guard/return, hop), camera-area activation and sleeping objects with retained state, swept tile collision/gravity, three animation pose ranges, copy/paste profiles, preview/step inspector and C++11 export. Native ZIP includes sparse `object_behaviors.h` compatible with Runtime Loader and Visual Game Logic; standard projects retain original ABI. Original lab: 10 scene objects, 6 profiles (102 logical bytes), 684 JS/C++ state comparisons across raw and compressed exports. [Object engine guide](docs/object-engine-v023.md).

- **Native Runtime Loader:** optional compressed level/collision streams and packed editable object records, exact library kernel bindings and reusable active scene buffers in native C++11. Raw, three RLE layouts and automatic smallest encoding; validated map identity prevents stale bindings. The original two-level lab packs 2548 map/collision bytes into 89 bytes (88 with Auto), with 1408 bytes of active map/collision RAM. Per-level report, ZIP, memory JSON, host-compiled behavior parity; no external ROM embedded in the native build. [Runtime Loader guide](docs/runtime-loader-v022.md).

- **Native Level Pipeline:** persist up to 32 bounded native kernels in the editable project, save a live recovered kernel or import an author JSON, duplicate/edit/re-encode existing level maps (raw, count/value with or without zero, value/count). Automatic strict FF-terminated three-byte record recognition adds two verified object tables (6 + 9 output bytes). Map source IDs and collision IDs explicitly, edit object roles/positions/sprite ranges/sounds and spawn/goal, preview and append a validated Game Engine Pro scene. Original demo recovers 384 map bytes and 15 record bytes; native ZIP includes optional `native_kernels.h` alongside materialized levels and objects. Eight compiled kernels and 120 native/JS engine state comparisons tested. [Pipeline guide](docs/native-pipeline-v021.md).

- **Native Logic Translator:** recognize fully observed RLE count/value/zero and indexed-copy kernels, inspect completed JSR/RTS calls with candidate register/RAM inputs and writes, edit a bounded JSON IR and input bytes, compare interpreted output against NES RAM writes and generate standalone C++11 headers. Two RLE maps (61/59 compressed bytes → 192 bytes each), two copies (8/4 bytes), host-compiled byte parity, explicit tile mapping and editable level import. Author-edited inputs are not presented as NES-verified. No generic 6502-to-C++ decompiler. [Native translator guide](docs/native-translator-v020.md).

- **Control & Address Flow Analyzer:** separate observed effective-address and flag provenance from byte values, verify zero-page and indirect pointer reads, index and page crossing, physical-bank control transition edges and backward-branch visit counts. Strict complete-run recognition of indexed PRG-to-RAM copy loops with standalone bounded C++11 .h export; Original Control Flow Lab verifies 36 address events and two copy kernels (8/8 + 4/4 bytes). UxROM target bank separation and RLE pointer/count queries tested. [Control & address guide](docs/control-flow-v019.md).

- **Data Flow Analyzer:** bounded observed 6502 value provenance from physical PRG/immediate operands through A/X/Y, flags, mirrored RAM and stack to RAM and CPU I/O writes. Backward slices, forward PRG-offset use, branch conditions, ROM-scoped RAM symbols and JSON export. Original Data Flow Lab verifies 19 writes and one branch, with UxROM and RLE source tests; no address/control dependency inference or full native decompilation. [Data flow guide](docs/data-flow-v018.md).

- **Game Structure Analyzer:** record effective PRG operand reads with physical bank-aware offsets and RAM writes from reset; group observed regions, find little-endian pointer candidates, test raw/RLE maps and fixed-width records, compare contiguous decoded outputs against RAM writes, explicitly map source tile IDs to existing Indexed8 assets and export .h/JSON. Original Structure Lab observes 177 reads, 399 writes, two pointer tables and two exact 192-byte map matches; UxROM bank attribution tested. [Structure guide](docs/structure-v017.md).

- **Level Recovery Pro:** assemble observed scrolling PPU viewports into an editable tile map, use PPU scroll or validated RAM camera coordinates, inspect competing visual variants, mark collision hypotheses, place manually classified OAM samples, and import Indexed8 tiles/levels/objects transactionally. Original Scroll Lab recovers all 480 cells of a 32×15 map. Supports bounded continuous viewport capture, not arbitrary raster effects or semantic level decoding. [Level Recovery guide](docs/level-recovery-v016.md).

- **Game Logic Recovery:** capture up to 360 frames of internal RAM, OAM and last writer CPU/PRG context; detect continuous OAM tracks, co-moving slot pairs, repeated visual states, geometric overlap and nearby RAM changes. Rank coordinate candidates by sample and movement agreement; import bounded animation sequences as editable Indexed8 sprites and save ROM-scoped RAM names for Porting Assistant. Original Recovery Lab demonstrates four tracks, a two-state cycle and a score change at frame 27. These are evidence-based hypotheses, not automatic reconstruction. [Recovery guide](docs/recovery-v015.md).

- **Game Porting Assistant:** compare selected 6502 internal RAM against editable native game state under the same bounded input sequence. ROM SHA-256 binding, signed/unsigned 8/16-bit fields, scale/offset/tolerance, per-frame differences, final frame previews, PPU resource imports, explicit visual rule drafts and exportable JSON / C++11 replay checker. Original Porting Lab gives 280/280 checks; deliberate one-pixel error gives 210/280 in both JS and compiled C++. Not automatic semantic recovery. See [Porting guide](docs/porting-v014.md).

- **Visual Game Logic:** ordered event → condition → action authoring on existing platformer scenes. Up to 64 rules and eight scene-local variables, conditional exit locks, object on/off, patrol/idle/chase, scores, life bonuses, sounds and bounded abstract pulses. Original Relay Rules demo, editable rules and generated C++ table preview, runtime rule/event HUD, ROM-free PlatformGame ZIP. Standard rule execution tested against native C++ state; user-edited C++ is deliberately not merged automatically. See [Visual Game Logic guide](docs/visual-v013.md).

- **Game Engine Pro:** data-driven platformer with fixed integer 60 Hz physics, swept tile collisions, jumps, scrolling camera, contiguous sprite-frame animations, coins, enemies, hazards, required triggers, lives and checkpoint scores. Edit scene objects, player physics, animation and sound IDs using existing Indexed8 sprites, tiles, collision maps and audio tracks. Play the original two-level Skyline Relay game, pause, step and inspect events. Save the editable project and export a ROM-free Arduino C++ ZIP with VGA_esp32s3 adapter. The default native and browser rules have deterministic state-parity tests; custom C++ runs only after compilation. Geometry checks do not prove jump reachability; real ESP32-S3 validation remains future work. See [Game Engine Pro guide](docs/engine-v012.md).

- **Native Game Builder:** configure player sprite, level spawn/exit cells and goal sound using current editable resources, verify passable routes, and play an original grid-game rule template in the browser. Edit and save native C++ rules; export a complete Arduino sketch ZIP with separate VGA_esp32s3 adapter, resource headers, platform configuration and ROM-free editable project. Original two-level Beacon Trail fixture includes collision and camera scrolling. Uses actual VGA_esp32s3 Sprite/TileMap APIs; host C++ tests compare rule state with browser model. ESP32-S3 toolchain/hardware verification is still required. See [Native Game Builder guide](docs/native-v011.md).

- **Music & Sound Studio:** record base APU register writes during NES Preview execution independently of the debugger; view all five channels and frame-sampled activity, filter and export the relative-cycle log as JSON or `apu_events.h`. Approximate Pulse 1/2 or Triangle pitch as an editable monophonic frequency/duration track, preview a square-wave version, export MIDI or `audio.h`. Includes an original APU test ROM and Handbook lab. Not exact PCM or score extraction; DMC samples and mapper expansion audio are not reconstructed. See [Music guide](docs/music-v010.md).

- **Graphics Extractor Pro:** capture the live PPU pattern banks, logical nametables with attributes, palette and OAM from the current paused frame. Import editable 8×8/8×16 sprites or a 16×15 level of deduplicated 16×16 tiles, with safe Indexed8 palette allocation and existing VGA .h exports. This is a raw snapshot, not original semantic level extraction. See [Graphics guide](docs/graphics-v09.md).
- **Local default ROM:** explicitly remember an authorized local file in IndexedDB, restore it for analysis on startup, play or remove the saved copy. The public fallback is our original Pixel Pad visual demo; no third-party ROM is bundled or transferred.

- **Open & play**: select your local .nes file from the Studio toolbar to open NES Preview and start the original ROM automatically. The playable original homebrew demo starts immediately; if browser audio is blocked, video continues and the explicit sound button retries audio. Static analysis and edited-ROM playback are still available. A local, bounded smoke test is available via `node tools/rom-smoke.mjs --demo 90` or a local authorized ROM path.

- **ROM → .h**: open an authorized iNES/NES 2.0 image, choose original or edited PRG/CHR working copy, a C++ array name and Arduino/ESP32 PROGMEM or portable C++ format. Downloads a complete byte-exact image with a compile-time size assertion. No header normalization, mapper-specific conversion or upload. For emulator loaders, not native game logic; use the array and `sizeof(array)`. See Handbook chapter 2.

- **Game Logic Analyzer**: merge the selected static mapper snapshot with a SHA-256-checked execution profile to explore JSR candidates, RAM access ranges and writers, call graph edges, backward branches/jumps and contested instruction starts. Name functions by physical PRG offset and RAM by mirrored address, save names with the project, export JSON or a C++ symbol scaffold. See [Game Logic guide](docs/game-logic-v08.md).
- **External emulator smoke test**: run original test ROMs on a compatible user-supplied C++ CPU/PPU/APU/mapper source tree on a desktop. The external implementation is not distributed and the browser still uses JSNES.

- **Opcode demo:** an original fixture for single/multi-byte NOP, LAX, SAX, SLO and a separately reachable JAM diagnostic. Compare static listing, runtime bytes and partial C++ export. See [opcode guide](docs/opcodes-v071.md).

- **Dynamic Analysis Pro** combines static, mapper-specific PRG classification with executed physical ROM bytes, observed calls and control flow, bank loads, RAM access and I/O statistics. Capture the current debugger profile or import matching runtime JSON (requires exact ROM SHA-256); export a combined evidence report. See [Dynamic Analysis guide](docs/dynamic-v07.md).

- **NES Debugger Pro** uses the same emulator instance: pre-instruction CPU breakpoints, instruction stepping, live registers, internal RAM watch/search, mapped PPU patterns/nametables/palettes, OAM, APU channel state and writes, observed PRG/CHR bank loads, bounded actual opcode trace and execution coverage JSON with ROM SHA-256 when supported. See [Debugger guide](docs/debugger-v06.md).

- NES Preview runs the original loaded ROM or the edited CHR/PRG working copy, using locally vendored JSNES 3.1.0 (Apache-2.0): keyboard/gamepad, audio, pause, frame advance, reset and PNG capture. See [Preview guide](docs/preview-v05.md).
- Desktop IDE with project tree, editors, inspector, resizable panels and lower diagnostics.
- Static PRG snapshots for mappers 0, 1, 2, 3, 4, 7 and 66; explicit mapper barriers and bank-specific contexts.
- Conservative abstract register/zero-page facts, physical PRG code/read/vector/unknown classification, JSR and indirect-target candidates.

- CHR bank viewer, two-bitplane pixel editing, 8×8 sprites and four-tile composition into 16×16 VGA tiles/sprites.
- Physical PRG/CHR HEX editor, static CPU memory map, named function candidates and C++-like pseudocode.
- Unified local project with editable Indexed8 assets, levels/collisions, original frequency-duration audio and optional authorized ROM bytes.
- Individual or combined C header exports, Lab JSON import.

- Local iNES/NES 2.0 header inspection (PRG/CHR bounds, mapper, trainer and mirroring).
- NROM 6502 static disassembly from RESET/NMI/IRQ, manual entry points, control flow, memory references and explicit diagnostics.
- Full Ricoh 2A03 decoding for all 256 opcode values: 151 documented, 85 additional stable encodings with logical C++ lowering, 8 hardware-dependent encodings decoded but not lowered and 12 KIL/JAM encodings that stop execution. See [docs/analyzer.md](docs/analyzer.md).
- Editable original Indexed8 sprites and 16×16 tiles, palette, maps and collision layers.
- Multiple levels, project JSON save/load.
- Standalone `.h` exports and Arduino ZIP demo using the public `VGA_esp32s3` API.
- Binary sprite-pack format documented in [docs/asset-format.md](docs/asset-format.md).
- Node regression checks and generated C++17 compilation tests.

No third-party ROM is uploaded or bundled with this repository. Original test ROMs are synthesized in memory. Analyzer results and ROMs stay local. The static analyzer does not execute ROMs; the separate NES Preview executes an authorized local copy for testing, not for native conversion. The graphics demo is original. Use only ROMs and assets you own or have permission to use.

This is not a complete native game recompiler. Preview emulation is distinct from native ESP32-S3 export. The initial static CPU analyzer and C++ generator do not recover all code or game semantics. Semantic level import (distinct from PPU screen-map capture), APU audio conversion, a native gameplay runtime and `.vgaproject` round-trip remain planned.

## Quick start

1. Open the [online workspace](https://pavelsunstar.github.io/NES_VGA_Studio/). For local development serve the full repository via HTTP (e.g. `python3 -m http.server`); ES modules may be blocked by browsers when opened with file://.
2. Use Studio 0.8.0 with the original built-in demo or an authorized ROM. Inspect CHR, edit pixels, compose resources and review static code results before exporting C++.
3. Paint the original test tile map, add a level or draw your own sprites.
4. Save the Lab JSON project; use **Export Arduino ZIP** for the generated sketch and headers.
5. In the Arduino IDE, install [VGA_esp32s3](https://github.com/PavelSunStar/VGA_esp32s3), select your ESP32-S3 board and PSRAM configuration, and open the sketch.

An original pre-generated sample is included under [examples/NES_VGA_Demo](examples/NES_VGA_Demo).

### GitHub Pages

The root `index.html` is ready for static hosting. Enable GitHub Pages for the repository, select **Deploy from a branch**, `main` and `/(root)`. Deployment must be confirmed in GitHub; the URL is expected to be `https://pavelsunstar.github.io/NES_VGA_Studio/`.

## Tests

Run from the root with Node.js 22 or later and a C++17 compiler (g++ by default):

```sh
node tests/core.test.cjs
node tests/analyzer.test.cjs
node tests/analyzer-ui.test.cjs
node tests/studio.test.cjs
node tests/studio-ui.test.cjs
node tests/analysis-pro.test.cjs
```

The tests exercise the actual JavaScript in the standalone HTML through a small DOM stub. Synthetic fixtures are generated in memory, with no commercial ROM files. They test binary layout, bounds, project validation, editing actions and generated ZIP data. The analyzer suite compiles generated native C++ for every documented opcode encoding and runs selected original synthetic CPU programs on the host. They do not replace real Chromium testing, Arduino target compilation or physical hardware testing.

## Русский

NES_VGA_Studio — инструмент анализа формата NES и создания редактируемых игровых проектов для ESP32-S3. В версии 0.4 — настольная IDE и статические PRG-снимки Mapper 0/1/2/3/4/7/66; AOT остаётся NROM-only. Есть интегрированный редактор CHR, HEX, карта памяти, псевдокод функций, редактор звуков и единый проект. Статический анализатор NROM: 151 документированный опкод 6502, векторы, поток выполнения, обращения к памяти и генератор частичного C++ без интерпретатора опкодов. Графика хранится в Indexed8, тайлы по 16×16, карты с индексами и отдельными коллизиями. Генератор готовит совместимые с `Sprite::loadSprites()` массивы, палитру RGB565 и скетч Arduino. Оригинальные тестовые ресурсы можно менять и добавлять новые уровни.

Для конечной цели — нативной игры без интерпретатора 6502 — потребуется отдельный анализатор логики, извлечение семантики объектов для авторизованных проектов и собственный runtime. Подробный план: [docs/roadmap.md](docs/roadmap.md).

## Companion repositories

- [VGA_Studio](https://github.com/PavelSunStar/VGA_Studio) — asset authoring and future project interchange.
- [VGA_esp32s3](https://github.com/PavelSunStar/VGA_esp32s3) — target video, sprite and tile-map library.
- [NESdev](https://www.nesdev.org/wiki/Emulator_tests) — technical test references.

## License

[MIT License](LICENSE). It covers original project source and documentation, not ownership of imported ROMs or third-party content.
