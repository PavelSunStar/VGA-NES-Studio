# Native Level Pipeline 0.21

Browser-local tools for original or authorized NES programs. Recover individual routines, keep the selected IR/data in a reusable project library, and create native VGA scenes. No whole-ROM translation or automatic object semantics.

## Original demo
1. Open Studio → **Native Level Pipeline** → **Демо конвейера**. After confirmation this replaces the active project with Original Native Pipeline Lab, with authored Indexed8 sprites/tiles and a small independent training room.
2. The tool captures one frame from RESET of the original Structure Lab ROM. Four complete observed kernels are stored in the library:
   - PRG +$001100 → RAM $0300: RLE 61 → 192 bytes (first map).
   - PRG +$001300 → RAM $0400: 7 → 6 bytes (two records).
   - PRG +$001200 → RAM $0300: RLE 59 → 192 bytes (second map).
   - PRG +$001400 → RAM $0400: 10 → 9 bytes (three records).
3. The demo pre-selects the first map and first table. Its explicit demo-only assumptions are 16×12, ID mapping 0=0,1=1,2=2,3=3, solid ID 1, start (1,9), exit (14,9), source ID 1 → coin and 2 → enemy with corresponding authored sprites. Review or edit them.
4. Click **Обновить предпросмотр** to inspect tiles and collision overlays. Click **Создать уровень → Game Engine Pro**. The new level is appended; editing settings show the new scene. Gameplay starts in the training room as usual.
5. Return to the pipeline, choose the second RLE kernel and second records kernel, click **Загрузить записи / очистить**. All newly loaded records initially have role "Не использовать"; choose roles and sprites manually. Add/delete/reposition rows and enter explicit start/exit.
6. Save the editable project (with ROM embedding off) and export PlatformGame.zip from Game Engine Pro. Both scenes and the kernel library persist. No whole .nes file is embedded by the native exporter. Selected input arrays are retained deliberately.

## Native routine library

Up to 32 entries under the optional `nativeKernels` field in the existing Studio v3 project schema. Each entry is validated JSON: `{ir,input,origin}`. IR follows the documented native-kernel-v1 schema; input is byte array; origin is either null or ROM SHA-256 and physical PRG PC/source offsets plus RAM destination. A recorded origin is historical context, not a fresh verification of the current project or proof of a file's authenticity.

- In Native Logic Translator choose a recovered candidate, apply IR, then **Сохранить в библиотеку**. Same-name replacement requires confirmation. Only an exact current observed input can carry recorded origin.
- Import a `native_kernel.json` exported by 0.20/0.21 by pasting JSON. Imported verification claims and provenance are not trusted. Duplicate entries are rejected unless renamed. Rename a saved kernel or modify its HEX/kind/count, validate/save. Data edits clear origin. Duplicate creates an author variant; deleting a kernel doesn't delete already materialized levels.
- Encode the selected existing VGA map into raw copy, RLE CV0, length-delimited RLE CV or RLE VC. These latter two formats are author codecs, not automatically recognized from the CPU trace. Collision data is separate; when encoding a map the tool intentionally clears solid IDs. A single tile ID can have varying collision per cell in Studio; adjust after import in the level editor.
- Records-FF3 requires (x, y, numeric ID) triples, terminated by FF in the first-field position. Length is 3..192 bytes divisible by 3. FF is allowed as second or third field. Empty tables are not recovered; use no table in the scene. Other record widths/encodings need manual analysis.

## Strict new recognition

Only observed `LDY #0`, then `LDA (zp),Y; CMP #$FF; BEQ exit; STA dst,Y; INY; LDA (zp),Y; STA dst,Y; INY; LDA (zp),Y; STA dst,Y; INY; JMP loop`, with contiguous physical PRG source reads and corresponding internal RAM writes, matching indexes/values/pointer/branches, and a verified terminating transition. Recognition uses the same bounded instruction tape as 0.20. The interpretation x/y/ID is a deliberately authored hypothesis used by this specific tool, not a recovered gameplay type. The original demonstration has exactly five records. Other loaders remain candidates for future analysis.

## Scene assembly and export

Choose a map kernel and exact dimensions, enter explicit source-ID to Indexed8 tile-ID mapping and collision IDs. Object rows support coin, enemy, hazard, trigger or ignore, X/Y in tile units, sprite and frame count, optional required flag, patrol range/speed and audio track. Ignored rows do not create entities. Existing project graphics/audio are reused. Start and exit must be separate valid cells. All referenced resources, scene geometry, existing visual-rule constraints and engine diagnostics are checked before committing an appended level. No prior level is replaced. A valid geometry check does not prove reachability.

A map/scene is materialized at authoring time. A change to a saved kernel won't silently overwrite a scene. Edit actual map pixels/collisions in the existing level editor; edit materialized objects in Game Engine Pro. New levels can be encoded again. Scene drafts are local until **Создать уровень**.

Combined `native_kernels.h` uses separately scoped `NESVGA::kernel_0`, etc., to avoid symbol conflicts. Each function validates the entire input before mutation, works with distinct caller-owned buffers, and has a selected data array. A PlatformGame ZIP with kernels includes this header and the sketch includes it; default native engine uses materialized `levels.h` / `game_config.h`, not on-device decompression or automatic calls to recovered functions. To run a kernel on-device, explicitly call the function with its input and an adequately sized destination.

## Tests and boundaries
Host tests compare all 399 observed map/record bytes, four author encodings, eight generated C++11 functions and 120 deterministic game states between JS and the exported C++ engine. They exercise malformed record and RLE data, bad opcode patterns, truncated capture, collision/geometry validation, cancellation, duplicate rejection, JSON roundtrip, ZIP integrity and UI. This is not a semantic whole-game conversion, mapper-wide compatibility, board timing or ESP32-S3 hardware verification.
