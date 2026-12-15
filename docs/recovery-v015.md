# Game Logic Recovery 0.15

This laboratory is for original/authorized ROMs, processed locally in the browser. The output is observed hardware evidence and candidate relationships, not automatically recovered game code.

## Record a controlled experiment

- Select original or working ROM, set 0–300 warmup frames, enter 1–32 segments totaling 1–360 frames. Each line is a frame count and button combination, e.g. `30 RIGHT+A` or `10 NONE`. LEFT/RIGHT/UP/DOWN/A/B/START/SELECT are accepted; opposite directions are rejected.
- Original Recovery Lab starts with a new original NROM. Default scenario: 8 warmup, then 40 RIGHT, 20 NONE, 24 LEFT, 16 A.
- Run recording. A separate JSNES instance samples cached internal RAM ($0000–$07FF) and all 256 OAM bytes at completed frames, with baseline frame 0. The input ROM is unchanged. Per-frame changed bytes include last CPU instruction context, known physical PRG offset and bus write count. Stack/interrupt writer attribution can be ambiguous, and ambiguous mapped banks have null PRG offset.
- Recordings are local and transient, and are invalidated by ROM/working-byte changes; hide during capture cancels. Export the detailed JSON if needed. It includes raw RAM, OAM, sampled sprite pixels/palettes, input and observed events, but no ROM image.

## Objects, animation, candidate relationships

- Continuous visible-position OAM slots are split on visibility gaps or coordinate jumps over 48px. Slot is not persistent object identity. X is raw OAM X; Y is OAM Y+1. Actual rendering may differ due to priority, sprite clipping/limit, scroll and mapper-specific CHR state.
- Co-motion pairs: among the longest up to 64 moving tracks, proximity within 32px, stable relative displacement, six or more moving samples and ≥90% agreement. Shared camera movement can cause false positives.
- Art identity is derived from cached mapped CHR pixels, palette colors, dimensions and flips; at most 256 distinct art states. Repeated state sequence at the end of a track is a cycle candidate, with two observed dwell times; recording may cut off a state.
- Import one state or up to 8 contiguous cycle states into Indexed8 sprites. Atomic on palette/asset capacity failure. Assign frame speed and behavior manually in Game Engine Pro, use normal sprites.h export.
- Compare changing RAM (excluding stack) and moving axes of up to 64 longest tracks. Constant modulo-256 offset and delta agreement ≥80%, minimum 3 agreeing movements and 6 samples. Top 5 links per axis, with observed last writer PCs/PRG offsets. No semantic inference from a constant field or coincident correlation.
- OAM AABB overlap/visibility events are geometric, not the ROM's collision test. View nearby changed RAM ±1 frame, inspect actual disassembly and compare additional experiments. Name selected RAM address manually; names persist in project under ROM SHA-256, and are available to Game Logic Analyzer and Porting Assistant.

## Expected original fixture

- 100 recorded frames plus baseline: 4 continuous slot tracks, 5 distinct visual states, 1 co-motion pair (slots 0 and 3, dx=0, dy=-8).
- Player slot 0 X: RAM $0020, all 101 samples and all 64 movements agree. Drone slot 2 X: $0025, 50 moves.
- Slot 0 has a repeated two-state animation. Slot 1 stationary target intersects slot 0's rectangle at frame 25, disappears at 27; same frame $0022 changes from 0 to 10 and $0023 from 0 to 1. Last actual CPU writes have PC/PRG evidence.
- Repeat a different input schedule to distinguish candidate variables from genuine behavior. Transfer chosen names into Porting Assistant and manually build matching native rules.

## Limits

360 frames, 300 warmup, 32 segments, 256 art states, 4096 events, 128 co-motion pairs; truncation is reported. RAM intermediate values can be missed. The bounded correlation phase is synchronous in the browser. No general game-specific object semantics, FSM recovery, collision logic, or complete C++ reconstruction. Host tests validate behavior on original fixtures; physical ESP32-S3 hardware remains unverified.
