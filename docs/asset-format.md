# VGA asset ABI / Формат ресурсов

The output references [Sprite.cpp](https://github.com/PavelSunStar/VGA_esp32s3/blob/main/src/Sprite.cpp), [Sprite.h](https://github.com/PavelSunStar/VGA_esp32s3/blob/main/src/Sprite.h) and [TileMap.h](https://github.com/PavelSunStar/VGA_esp32s3/blob/main/src/TileMap.h).

## Indexed8 sprite collection

| Offset | Length | Meaning |
| --- | --- | --- |
| 0 | 1 byte | Bit depth = 8 |
| 1 | 1 byte | Image count minus 1 (1–256 images) |
| 2 | 4 × count bytes | Unsigned little-endian offsets relative to the image-data section |
| 2 + 4 × count | variable | Concatenated image records |

Each image record begins with unsigned LE16 width followed by unsigned LE16 height, then exactly width × height bytes of row-major palette indices. Images are not padded. An 8×8 record is 68 bytes, including the dimensions. A 16×16 record is 260 bytes. Index 0 is the mask when drawing transparent sprites. A map drawn opaquely can display color 0.

The pack's 8-bit field does not distinguish RGB332 from Indexed8. This lab exports Indexed8 and initializes VGA with `ColorDepth::BPP_8` and `usePal=true`. Do not interpret lab pixels as RGB332 or use automatic 8-to-16-bit conversion. `palette.h` contains 256 RGB565 entries.

`tiles.h` and `sprites.h` contain separate collections. All tile images must be 16×16; the sprite collection can have other sizes. Tile indices map directly to collection entries. The Lab validates both before export and round-trips the packed byte arrays through an independent decoder.

## Maps

Each level exports row-major `uint8_t` tile IDs and a separate row-major collision array of the same size (0 = empty/passable, 1 = solid in this test schema). Each level has width and height in cells. The image IDs must be in the range 0 to tile count − 1. There is no sentinel for empty graphics: tile 0 is a normal tile.

The demo copies a level from the constant export to a mutable RAM map and calls `TileMap::begin(map,w,h)`. This follows the caller-owned mutable pointer contract; the sample keeps the map alive while in use. Rendering uses the built-in VGA TileMap and Sprite classes.

The demo only draws maps and a moving sprite; the collision array is not simulated. Animation, object and event formats require their own contract in a future milestone. A native renderer is not the same as a full native game port.

## Project data

The editable JSON has schema `NES-VGA-Lab`, version 1, one 256-entry RGB palette, two pixel-image arrays and an array of maps. It is deliberately a prototype format, not `.vgaproject`. Exported C headers are final target assets, not the full authoring project. Preserve JSON when editing.
