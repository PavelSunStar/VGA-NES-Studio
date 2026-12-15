# Game Porting Assistant 0.14

Use original or authorized ROMs. This tool runs the reference ROM in JSNES only in the browser, then compares selected internal RAM bytes to a separate authored platformer. It neither decompiles all game rules nor embeds an emulator in native exports.

1. Open **Game Porting Assistant → Original Porting Lab**. This replaces the project with an original NROM fixture and an editable native scene.
2. Select original/working source and bind its SHA-256. Existing project mappings are reused only for the exact ROM bytes. For other ROMs, name RAM addresses in Game Logic Analyzer and select them manually.
3. Choose unsigned/signed 8-bit or little-endian 16-bit RAM, native field, integer scale/offset and tolerance. Up to 16 fields, addresses 0000–07FF. NES raw × scale + offset is the expected native value.
4. Edit a script of up to 32 segments/600 frames: left/right/A/B correspond to native left/right/jump/fire. Optional 0–300-frame NES warmup is not simulated on the native side. Start from reset; compare after each full frame. Matching one frame with one tick is not cycle-accurate.
5. Inspect the final frame buffers, counts, first mismatch, max absolute delta, and per-frame raw/expected/actual values. Original demo: four fields × 70 = 280 matches. Score increases by 10 at frame 21. Change X offset from -6 to -5 to observe 70 mismatches.
6. From observed transitions draft one explicitly chosen visual event/condition/action rule. Review event and object manually. RAM transition is not proof of cause; built-in scoring must not be duplicated. Only score, positive lives, gate and V0–V7 targets support drafts.
7. Import an OAM sprite or nametable from the last NES frame into the existing Indexed8 editor. Name, collision and game-object metadata are manual. Save the project and export existing .h formats.

## Exports

- `porting.nesvga.json`: editable project, mappings, input script; ROM excluded by default.
- `porting-report.json`: hashes, input, transformed reference and JS model measurements, transitions and statistics; no ROM image.
- `port_replay.h`: paste into the standard Game Engine Pro PlatformGame export next to game_engine.h. Invoke `PortCheck::verify()` in a diagnostic build. The returned checks, matches and firstMismatchFrame (-1 if all pass) compare compiled C++ against the recorded NES reference. Run on reset in a test build, not in the gameplay loop. Arrays use bounded but nonzero flash/RAM; do not include in a release build.

User-modified C++ is not executed by the browser. CPU RAM observations after full frames miss intermediate writes and do not cover all mapper, PPU or APU behavior. The engine is a standard integer platformer, not a universal ROM translator. Host compilation is tested; the physical ESP32-S3 board remains unverified.
