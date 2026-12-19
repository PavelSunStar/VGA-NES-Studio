# GUI & HUD Designer 0.33

Open the desktop Studio, select **GUI & HUD Designer**, and open the original Lantern Station demo or an existing native platformer project. Enable GUI, edit fields, and apply. Use the preview screen selector to see the appearance at 320×240, and Play to exercise the actual game.

- Title: new game or choose a level (a fresh game, not a saved campaign).
- Pause: resume, inventory, restart at the original selected level, or title.
- Inventory: page through owned item names and quantities; read-only. Equip/heal and checkpoint operations remain gameplay controls.
- Win / Game over: retry or return to title.
- HUD: HP (lives if no entity HP), score, lives, level, total owned item quantity. Label, background, foreground, position, visibility are individually editable.
- Font: 5×7, glyph rows encode five bits, click each pixel to edit. Uppercase Latin/Cyrillic, digits and basic punctuation; unsupported characters become '?'. Text beyond the right display edge is clipped. Adjust scale/position to fit; no automatic wrapping.

Keyboard in browser: W/S or arrows select, Enter or Space confirm, P/Escape back/pause, I inventory. Native serial uses W/S, Enter/Space, P and I. Existing native movement, fire, quest and inventory commands are available during Game. Menus stop the simulation and clear queued motion/audio. In native the menu is controlled by serial; GPIO controls remain the existing gameplay-only mapping.

Save the project JSON to keep the optional version-1 gui object. GUI is presentation-only and does not change checkpoint compatibility. Export headers or PlatformGame.zip; the standard generated C++ integrates all 3 headers. Custom C++ templates are not supported with GUI enabled. Screen actions are fixed in this release, not arbitrary event scripts.

Tests: JS schema, menu transitions, pixel drawing and serialization, native C++11 compilation and execution with host VGA stubs, raw/RLE variants of base, NPC and cutscene games. Actual board/VGA timing and sound are not yet hardware-verified.
