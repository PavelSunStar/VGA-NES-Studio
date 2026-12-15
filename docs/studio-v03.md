# Studio 0.3

Open the root [index.html](../index.html) or [Studio](../studio.html). The advanced Analyzer Pro and standalone VGA Lab remain available in separate tabs; their sessions are independent. Studio 0.3 has one shared project across all its own tools.

## Workflow

1. Open an original or authorized .nes file (or the original built-in counter/graphics demo). PRG/CHR offsets come from iNES/NES 2.0 metadata, including trainer offset. Other mappers support physical inspection/editing; static CPU analysis is only NROM-128/256.
2. **CHR Viewer** shows pages of 256 physical 8×8 two-bitplane tiles. Click a tile and paint indices 0–3. Assign four VGA palette indices, copy one tile as an 8×8 sprite or explicitly compose four tile IDs (hex, TL TR BL BR) into a 16×16 tile/sprite. CHR edits target the local working ROM; copied resources are independent. CHR-RAM carts have no CHR-ROM to extract.
3. **Sprites and tiles** supports 1–64 pixel sprites, 16×16 tiles, duplication, Indexed8 painting and 256 editable palette entries. A collection has 1–256 images; zero is the transparency mask when drawn as a transparent sprite.
4. **Levels** holds up to 64 editable maps of 1–128 cells on each axis, with tile indices and separate collision flags. New levels are user-authored; arbitrary game-specific level formats are not inferred.
5. **HEX Editor** pages through physical PRG/CHR bytes, explicitly patches a byte and provides last HEX-edit undo. A conflicting later CHR paint prevents unsafe HEX undo. PRG edits re-run analysis. The header is not editable. Save an authorized patched ROM locally if needed.
6. **Memory Map** groups CPU memory reference bases from analysis into address ranges. Counts are static read/write references, not runtime measurements. Indexed and indirect bases are marked dynamic.
7. **6502 Decompiler** selects an entry candidate, adds explicit entry addresses and names a candidate. Inspect C++-like pseudocode with register/flag helpers, labels and readable statements. Shared blocks may appear in multiple functions; labels are user annotations, not recovered source. The pseudocode is not compilable and does not prove function boundaries. Export the existing tested AOT C++ header separately.
8. **Sound** creates/edit original frequency-duration tracks (0 Hz is a rest), previews them using Web Audio and exports a simple note table for a future target player. No APU music conversion or automatic extraction yet.
9. **Project and export** saves a version 3 JSON project and any individual header or a combined vga_assets.h. Import the older Lab JSON with automatic migration of assets, palettes and levels.

## Project format

Schema NES-VGA-Studio, version 3. Contains the Indexed8 palette, CHR palette mapping, images, levels, collision flags, tracks, named CPU entries, ROM filename and optional base64 working ROM. By default the saved JSON does not embed ROM bytes; select the checkbox only for your original/authorized ROM if you want a self-contained local project. Open the corresponding ROM again to restore analysis without an embedded ROM; patched bytes cannot be recovered without the patched image. No local file is sent to the server.

## Export ABI

See [asset-format.md](asset-format.md). No private proprietary game data is bundled. Individual headers or vga_assets.h provide game_tiles and game_sprites, game_palette (RGB565), levels and collision maps. The packed format is compatible with Sprite::loadSprites in VGA_esp32s3; TileMap uses 16×16 indexed tiles and caller-owned mutable map. Use BPP_8 with usePal=true. The new game_sounds note table is an authoring format, not a built-in audio API. Do not include both combined and individual headers in the same compilation unit.

## Limitations

Native C++ lowering is not a complete native game port. No mapper banking beyond NROM for analysis, PPU/APU conversion, gameplay semantic recovery, arbitrary map/music recovery, animations or direct .vgaproject interchange. Hardware compilation and timing still need target testing. Studio JSON is a local editable authoring format; C header export is one-way. See [analyzer.md](analyzer.md).
