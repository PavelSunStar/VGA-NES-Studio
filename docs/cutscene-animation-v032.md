# Cutscene & Animation Studio — 0.32

This is an authored native game subsystem, not a ROM decompiler or emulator.
Open **Cutscene & Animation Studio** and load **Original Beacon Courier**. The first scene is a four-second intro with a panning camera, three-frame courier beacon, captions, two sound cues and a variable assignment. The second scene has a two-second establishing shot.

## Editor

1. Select the destination level. Enter an ASCII name and duration (1–3600 ticks); choose Create / update.
2. Select New key or an existing key from the inspector or a marker in the timeline. Enter the tick (0–duration−1) and track; save the key.
3. Scrub the playhead, step one tick, or press Play. Sound cues play only on playback, not during scrub. The preview shows the authored base tilemap, starting hero, static object placements and cinematic overlay; live game state, collision overlays and physics are intentionally not simulated by this authoring preview.
4. Open Game Engine Pro for the real level. It pauses gameplay during the scene and returns control automatically. Start the exported game from its configured first level (or the world graph start).
5. Export cutscenes.h, animations.h or the complete PlatformGame.zip.

## Deterministic data model

Project extension: `cutscenes: {version:1, clips:[...]}`. Optional; at most 32 clips and at most one per level, each with up to 64 keys sorted by integer tick. At most one key of each track kind per tick.

| kind | fields besides type and at | interpretation |
|---|---|---|
| camera | x,y | Top-left world pixel; clamps by validation to viewport boundaries. |
| actor | x,y,sprite,frames,period,visible | One presentation-only actor. Position in world pixels; 1–8 contiguous sprite frames, 1–60 ticks/frame, each sprite at most 16×16. |
| caption | text | Printable ASCII, up to 108 characters. Holds until next caption; empty clears. |
| sound | track | Index in authored sound tracks; triggers at the exact tick. |
| variable | slot,value | Assign local signed game variable V0–V7, range −32767..32767. Triggers at the exact tick. |

Between adjacent camera/actor keys, coordinate interpolation is integer linear and truncates toward zero. The active animation key chooses frame range, visibility and period; animation phase starts at its key. Before first camera key the game camera follows the player; before first actor key the actor is hidden. Keys do not move gameplay entities or modify collision. One sound cue per tick; existing audio engine is monophonic and the next cue replaces the current track. Caption tracks are noninteractive, distinct from branching NPC dialogue.

## Native execution

`State.cutTime` is the next timeline tick (−1 means inactive). Each call to step consumes one cinematic tick and bypasses all ordinary gameplay/AI/scene timers. The final cinematic frame is presented until the next call; then normal simulation resumes. Input during the cutscene is ignored by the engine (held movement may resume after it ends). Scene-entry cuts replay on each new arrival. When restoring inventory checkpoints, clips replay only for an initial checkpoint with sceneTick=0; later checkpoints resume directly. Timeline is transient, no extra checkpoint bytes. Authored timeline data changes the save fingerprint so incompatible saves are rejected. Projects without this extension keep previous signatures and native ABI.

The exporter emits C++11 tables in `cutscenes.h` and `animations.h`; game_engine.cpp implements integer sampling and sound/variable cues; PlatformGame.ino renders the camera, overlay sprite and up to three caption lines. No 6502/PPU runtime is used. A custom game engine C++ override is not supported with active cutscenes, to prevent incompatible schemas. Browser sound uses Web Audio; native uses the existing optional tone output, so the GPIO must be checked on the real hardware.

## Tests

- Validation, JSON roundtrip, key positions, visibility, interpolation, duration limits, sound and local variable cues.
- Generated C++ sketch plus engine compiled under C++11 with warnings as errors using host VGA stubs, raw/RLE, baseline and world/inventory/NPC combination.
- Compared 363 ticks in each baseline storage mode and 9 ticks in each NPC/checkpoint mode, with exact output parity (camera, sprite frame, caption, tick, player, sound, variables and dialogue state).
- Editor test covers creating clips, selecting/scrubbing tracks, playback, editing, duplicate keys, deleting, export and selected level launching.
- Hardware RAM/VGA, audio GPIO, real display font and performance remain to be validated on ESP32-S3.
