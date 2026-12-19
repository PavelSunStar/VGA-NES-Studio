# Native Runtime Loader — 0.22

An optional native level loader for original or permitted assets in Game Engine Pro, compatible with the generated VGA_esp32s3 sketch. The ESP32-S3 build is **not an NES emulator**.

## Work in the IDE

1. Open Native Runtime Loader → Демо Runtime Loader to load the original two-level example. Or open/create an editable project and build scenes with Game Engine Pro.
2. Enable Runtime Loader. Select each level and choose Auto, Raw copy, count/value/zero, count/value, value/count; choose a collision codec independently. Apply. Auto selects the smaller of raw and length-delimited count/value RLE (raw wins ties). The two non-terminated layouts have the same compressed length; zero termination adds a byte.
3. If Native Level Pipeline already contains a map kernel, the list offers it only when the decoded bytes exactly equal the current VGA tile IDs. Choosing the kernel calls that actual C++ function on its saved input at load time. A changed map or deleted kernel blocks the compressed export until rebound or switched to Auto.
4. Inspect the per-level table and memory report, save the project JSON, or export PlatformGame.zip. Open PlatformGame.ino with the VGA_esp32s3 library in Arduino IDE. This optional export needs the standard Game Engine Pro C++ template (including generated visual rules); custom engine source can still use the original uncompressed export.

## Data and RAM

The original lab includes an author kernel for the first map, 23 bytes. The two maps plus collisions total 2548 bytes raw, 89 packed (96.5% reduction); Auto for all: 88 bytes. The largest map is 704 cells. Two active buffers total 1408 B. Four object definition slots, active level/scene descriptors, engine State and other runtime structures also use RAM. Object arrays use 9 bytes per record in Flash (type, x, y, sprite, frames, required, range, speed, sound; 255 = no sound). These are native definitions edited in the scene editor, not automatic execution of original object-loader code.

The memory report counts stream bytes, native object array bytes, all saved kernel input arrays, packed tile/sprite headers, 512-byte RGB565 palette and 4 bytes per sound note (a placeholder for empty arrays). A selected kernel input is counted only once. This is logical payload, not actual linked binary size: alignment, descriptors, code, linker optimizations and project JSON are excluded. Framebuffer estimate is two 320×240×1 B buffers, 153600 B, without VGA DMA overhead.

## C++ API

- `runtime_levels.cpp` contains streams, descriptors, reusable map/collision/object buffers and checked decoders.
- `levels.h` exposes `Relay::loadRuntimeLevel(index)`, `runtimeReady(index)`, `runtimeLevel()`, `runtimeScene()`, `runtimeMemory()`.
- Raw input length and each RLE run are checked before writing. Wrong length, unsupported codec or malformed stream returns false; invalid level/object data is not exposed as an active scene. The generated native kernel routines themselves validate the supplied input/output extent. A failed game scene load produces a terminal error rather than using a partially loaded map.
- TileMap uses the active map directly; no duplicate mutable map array is exported. The engine reads active collisions and object definitions and reloads upon scene change. Scene buffers are shared, not suitable for concurrent independent game instances.

The original demo and recovered original map functions have been compiled and tested on a host C++11 compiler with VGA API stubs (game-state and map byte parity). The actual Arduino linker, VGA DMA behavior, PSRAM placement, throughput and physical board have not been tested. Compressed export has no embedded NES ROM or 6502 emulator. The browser's project JSON retains editable uncompressed arrays for authoring (not compiled into the firmware).
