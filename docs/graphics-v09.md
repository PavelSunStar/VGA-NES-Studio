# Graphics Extractor Pro — Studio 0.9.0

Use only your own or authorized ROMs and resources. No game ROM or captured game data is distributed.

1. Open a local authorized ROM or the built-in original Pixel Pad demonstration.
2. In NES Preview play until at least one frame completes. Select original or working ROM. Click **Захват PPU → Graphics**. Playback pauses and the currently mapped PPU data are copied.
3. The Graphics Extractor shows 512 current pattern tiles; select a BG or SPR palette and a tile (0–511). Import an 8×8 tile as an editable VGA sprite.
4. Select any OAM entry (0–63). The preview applies 8×8/8×16 selection, pattern bank, flip X/Y, palette and transparency. X/Y, priority and offscreen information are displayed separately; importing creates image data, not the NES entity logic.
5. Select a logical nametable $2000/$2400/$2800/$2C00. Each 32×30 map is converted to a 16×15 editable level with 16×16 blocks, per-cell attribute palettes and deduplicated Indexed8 tiles. Four logical pages can alias the same physical memory; this is not four guaranteed distinct maps.
6. Use existing Studio editors and export **sprites.h**, **tiles.h**, **levels.h** and **palette.h**, or the combined **vga_assets.h**. Import preserves used palette entries and allocates unused indices, reserving index zero for transparent sprite pixels. If the available palette, tiles, sprites or levels are exceeded, import fails instead of partially changing assets. Collision flags start at zero.
7. **PPU JSON** saves the captured pattern bytes, four logical tables (including attributes), palette RAM/render colors, OAM, source, frame and flags for private diagnostics. The snapshot is not the screen framebuffer or original game-format level; it omits scroll composition, per-scanline changes, mapper-specific per-tile overrides (e.g. MMC5) and gameplay logic.

## Default ROM, local only

In **Default ROM** / Project & Export choose **Выбрать default ROM** to select and remember a local file, or **Запомнить открытую исходную ROM** for a file already open. This stores the original byte image in a single-key IndexedDB record in the currently used browser. The next visit automatically opens it for analysis, then Play can start it. **Играть default** opens and runs it immediately; **Удалить default** deletes the local record without changing the open working project. If there is no saved file, the original Pixel Pad homebrew demo is loaded. This does not ship any external game in the GitHub repository, and storage does not sync to another browser/device. Clearing site data or private-mode restrictions may remove/prevent persistence.
