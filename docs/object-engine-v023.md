# Native Object Engine — version 0.23

An optional authoring layer for native VGA_esp32s3 games. The editor operates on authored scene objects, including objects explicitly mapped and imported through Native Level Pipeline; it does not copy game-specific AI or reconstruct arbitrary NES machine code.

## Use the editor

1. Choose Native Object Engine → Демо Object Engine for an original two-level game, 10 objects, 6 profiles. The lab enables Native Runtime Loader so the ZIP exercises both systems. Or open a permitted editable project and place/create objects in Game Engine Pro.
2. Choose a level and object. Profiles are optional. An object without a profile retains its old behavior and global animation. Roles (coin, enemy, hazard, trigger), positions, required status, patrol range, movement speed and sound are edited in Game Engine Pro.
3. Choose AI (enemies only: patrol, idle, chase, guard/return or hop). Other roles support idle profiles and camera activation. Select Always or Camera + margin (0–128 px). Radius (16–256 px per axis) applies to guard and hop; chase always pursues while active. Jump strength 4–16, gravity 1–3, period 8–180 active ticks, animation speed 1–60 ticks/frame. Set three independently validated contiguous sprite frame ranges (idle/move/air; 1–8 frames each).
4. Save profile, copy/paste to another compatible object or remove it. A profile retains independent animation ranges when the base sprite changes. Removing a profile referenced by a visual rule mode 3/4 is rejected until the rule is updated/deleted.
5. In the test bench, choose +1 tick, direction for 30 ticks, jump or fire; jump+right is one jump followed by right for 29 ticks. Test from the chosen scene; the main Game Engine starts at level 1. The table reports position, vertical speed, active/sleep/removed, pose, frame and active tick count.
6. Open Scene / Play for the regular playable demo. Export object_behaviors.h alone, or PlatformGame.zip (Arduino C++11, VGA_esp32s3) with the standard engine template. Save project through the normal project tools or Game Engine Pro. No ROM is embedded in the native ZIP. The generated source and header are editable after export.

## Runtime rules

Profile definitions are sparse, sorted by key = level*64+objectID, accessed using binary search; no JS interpreter or CPU 6502 on hardware. The C++ struct BehaviorDef has 17 logical data bytes per entry (ABI padding and metadata not counted). Runtime state uses 64 Actor slots just like prior engine; the profiled build extends each actor with activation/physics/animation fields. These are not separately allocated when waking up.

Camera activation is evaluated before the object update and after player motion. Only active and alive actors receive near events, participate in pulse hits, damage/pickups, physics, and local animation. Global visual rules can enable/disable an actor while it is asleep; this changes the alive flag, not the camera predicate. Leaving the camera area freezes position, vertical velocity and timers; moving back resumes the same instance. Death/scene reset recreates authored roles with startup AI and resets local timers. A profiled enemy falling below the map returns to its authored spawn. Idle/move/air pose clock resets on the change of pose; old objects keep their old rendering cadence.

Enemies use 12×14 pixel tile collision, swept horizontal and vertical steps and maximum fall speed 8 px/tick. Patrol reverses at a wall/edge/radius; chase follows player X and respects obstacles; guard follows within detection square then returns toward patrol bounds; hopper moves within its patrol radius and jumps when in range, grounded and on its period. No general navigation or collision between enemy bodies. Existing visual mode rules use 0 patrol, 1 idle, 2 chase and additionally 3 guard, 4 hop only for objects with validated enemy profiles.

## Memory and compatibility

The original demo has 6 profiles × 17 = 102 logical bytes; runtime report counts them as part of asset payload and compressed map bytes separately. Actual linked sizes may differ due to padding, code and linker placement. The compressed loader still reuses one map/collision/object-definition buffer; profiles remain immutable in a separate Flash table, keyed by scene and object ID, so the 9-byte packed object records do not change. Up to 64 objects per scene. Unprofiled projects keep the old C++ ABI and export layout. Custom engine source cannot automatically incorporate profiles; revert template or remove profiles.

Host tests compile both raw and compressed C++11 sketch with VGA API shims, compare the same 342-state script each (102 scripted coverage steps, then 240 controller-only steps), and validate wake/sleep, timers, state modes, animations, transitions, rules and project/ZIP/UI. No device build, Flash/PSRAM placement measurement, frame timing or native equivalence to an arbitrary NES game is claimed.
