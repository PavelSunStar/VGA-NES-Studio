# Game Inventory System 0.29

Studio → Game Inventory System → Original Inventory Relay. RIGHT for +30 ticks collects a key, weapon and repair kit, then RIGHT + FIRE for two +30-tick steps unlocks the door and reaches the authored checkpoint. This lab uses original geometric sprites. Switch to Game Engine Pro for real-time play (A/D or arrows, W/space, F; E cycles owned weapons, H consumes the first available repair item, S saves, L loads). The editor also offers explicit item selection.

## Authoring

Enable inventory in the project. This initializes optional entity and event systems if missing and creates scene points from the current geometry. Create an item (stable ID 0–31, name, sprite icon ≤16×16, max stack and initial quantity). Key and token items have no direct use effect. Weapon max stack is one; weapon bonus damage is 0–16 and is added to player damage at pulse impact against typed enemies. The first weapon collected auto-equips; other owned weapons can be selected. Heal items restore 1–9 HP up to the player's health limit, consumed only if HP is below maximum. No ammo or equip-dependent sprite animation in this version.

Bind existing coin objects to item stacks. A full stack rejects the whole pickup; object remains on map. Standard score/sound/collect logic runs only after success. A key lock binds an initially closed Game Event System door to a key and required quantity. Unlock occurs on the player's attempted movement into the door cell, consumes the specified count if enabled, and persists permanently until rollback/reset. Event rules cannot bypass or re-close a locked/unlocked key door.

Bind a trigger to a checkpoint: its cell must be free, above static support, not a door and not occupied by an authored enemy/hazard. The trigger is consumed, checkpoint captured after the current tick's pickups and event rules; scene entry is also a checkpoint. Up to 128 item bindings, 32 locks and 64 checkpoints. A project with inventory disallows legacy enable/disable on coins/triggers to avoid contradictory persistence. Item deletion requires removing linked bindings/locks/rules; deletion of game objects or doors remaps inventory references.

## Event integration

Game Event System includes itemGe (owned quantity ≥ amount), flagEq (persistent F0–F15 equality), giveItem/takeItem and setFlag. Values for flags are -32767..32767. Item counts are atomic: capacity/insufficient amount rejects action, a blocked once rule is not consumed. Ordinary door states are persistent too. No arbitrary script execution.

## Save semantics

The checkpoint contains inventory and equipped ID, all 32 door/lock flags, 16 signed world flags, retired coin/trigger and typed enemy death bits for 64 scenes × 64 object slots, checkpoint scene/cell, score/lives, scene variables, gate, scene timer and once-rule state. Death with lives remaining restores this snapshot, updates its life count and recovers full HP. Undefeated enemies, spawned/transient actor motion, invulnerability, animations and projectiles reset. Changes after the checkpoint are rolled back. Re-entering another scene through the existing forward level transition creates a new checkpoint. Reset starts a new run, not a destructive erase of disk save.

Browser localStorage uses a project-signature-specific slot. Export/import checkpoint.nvgasav permits a portable copy. File is exactly 842 bytes, little-endian: NVI1 (4), project signature (4), score (4), scene tick (4), scene/x/y/lives/equipped/gate (6), quantity/door/unlocked arrays (96), world flags (32), retired bitset (512), scene vars (16), visual once flags (64), event once flags (96), FNV-1a checksum (4). The checksum is not authentication; this is local game data, not a security mechanism. Signature derives from canonical authored game data; changes to game/resource/rule configuration invalidate old save files, independent of raw/RLE encoding. Decoder verifies all references, bounds, checksum and signature before applying.

## Native ESP32-S3

Export PlatformGame.zip. inventory.h provides readonly definitions and signature; game_engine.h/.cpp includes equipItem, cycleWeapon, useHeal, encodeProgress/decodeProgress. The sketch shows owned icons and quantities (first eight) and uses the ESP32 Arduino [Preferences library](https://docs.espressif.com/projects/arduino-esp32/en/latest/libraries/preferences.html) only when ARDUINO_ARCH_ESP32 is defined. Serial S/L store/load the latest checkpoint as a binary blob in a namespace derived from game signature; writes only on explicit S. No automatic flash writes or direct PC-to-board save transfer protocol provided; the same codec lets your own transport import/export the portable bytes. Non-ESP32 host reports NVS unavailable. Raw and compressed engines have exact byte and tick comparison tests; the Preferences branch syntax is checked with an API shim, not real flash hardware. Board pinout, memory, VGA timing and persistence across power cycles need physical verification.
