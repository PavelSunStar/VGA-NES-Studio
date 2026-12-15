# Level Recovery Pro 0.16

For original or authorized ROM projects. The goal is to convert **observed** scrolling
backgrounds, sprite samples and manually reviewed collision/object annotations into the
existing native Indexed8 project, not to guess a game's original level encoding.

## Scroll Lab

1. Open Studio → Level Recovery Pro → Original Scroll Lab. Confirm replacing the
   current project (save it first).
2. Keep warmup 8, stride 4, OAM slot 0, PPU camera. Run the default input script
   (210 RIGHT, 16 LEFT). Each line specifies a frame count and NES buttons.
3. The original NROM fixture draws two adjacent nametables. Expected result:
   226 accepted frames, 58 snapshots, 32×15 cells, all 480 observed, 11 unique
   graphics patterns, 256px camera travel, no conflicting cells. The selected
   OAM stops before cell (26,12); 20 frame samples meet the sustained-stall
   heuristic. These values are regression-tested, not a compatibility guarantee.
4. Click cells to inspect variants and observations. Choose another variant,
   paint a captured tile, clear it, or set/clear collision with the brush.
   No collision is assigned automatically. Explicitly approve candidates if justified.
5. Choose the OAM #1 observation near (224,200), assign a role (e.g. coin), place it.
   This imports a single 8×8/8×16 sprite image and a manually assigned object.
6. Add the level to the current project. Existing assets and palette allocations
   are preserved, and an import that exceeds capacity rolls back completely.
   Edit in Levels; configure spawn, exit, player image, physics, floor collision,
   object parameters and gameplay in Game Engine Pro. Export assets as Indexed8
   C++ headers in Project / Export or a native PlatformGame ZIP after validation.
7. Export the JSON evidence if needed, before a new capture. Save the normal
   project for edited assets/levels; raw evidence is a separate session report.

## Sampling and alignment

The emulator runs the requested sequence from reset. After the warmup we capture
cached CHR, logical nametables (including mirroring), attributes, palette and
OAM at the start of visible line 0. The camera is decoded from the temporary PPU
VRAM address and fine X. A coarse Y outside 0…29 is rejected. With a contiguous
camera, unwrap horizontal modulo 512 and vertical modulo 480 via the shortest
displacement; jumps >128 pixels are rejected. This assumes a single viewport.
For a known camera variable, select RAM mode and supply little-endian u16 internal
RAM addresses; optional Y uses PPU Y. The RAM-to-PPU modulo offset must stay
constant. Camera placement is relative to the first observed viewport unless
reliable world camera variables are supplied.

The PPU cache is not an exact raster capture. Visible PPU or cartridge writes,
and detectable changes to mapped patterns, nametables or colors during the frame
are conservatively skipped. Some mapper-internal changes can go undetected. We
do not reconstruct split-screen, sprite-zero HUD, per-scanline CHR selection,
special background rendering, or offscreen content. Only fully visible 16×16
cells enter the map. Pixel-identical graphics are deduplicated; per-cell distinct
observations retain counts and last frame. The most frequent variant is selected
initially, most recent on ties. Changes may be animation, palette changes,
overlaid HUD, different rooms, or bad alignment, not necessarily a different
semantic tile. Inspect them manually.

For the designated OAM slot, the center is mapped to world cells. A candidate
front cell is counted after three consecutive stopped frames under a single
direction that previously produced movement. A stop can be caused by game
logic, a cutscene, animation or timing, not only a wall. A visited center is
not proof that an entire cell is passable. OAM indices can be reused and objects
can span multiple slots. No identity or gameplay role is inferred.

## Bounds and formats

- Up to 360 input frames, 300 warmup frames, capture stride 1–30; maps ≤128×128.
- Up to 512 captured graphic variants, 256 sprite artworks, 4,096 OAM samples.
  Limit losses and skipped frames appear in the report.
- Project format: up to 256 tiles, 256 sprites, 64 levels, 64 objects per level.
  Blank/unknown cells become transparent tiles; collision stays clear unless authored.
- Export preserves the existing Indexed8 VGA headers. The recovered map origin
  is in the JSON report; imported levels start at local (0,0).
- JSON contains derived artwork, camera path, cell variants, evidence and
  annotations, not the ROM. Never distribute protected art without permission.
- Actual ESP32-S3 compile, hardware performance and gameplay parity still need
  verification.

Technical references: [PPU scrolling](https://www.nesdev.org/wiki/PPU_scrolling),
[PPU nametables](https://www.nesdev.org/wiki/PPU_nametables), and
[emulator tests](https://www.nesdev.org/wiki/Emulator_tests).
