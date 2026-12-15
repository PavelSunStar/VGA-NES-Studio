#include <Arduino.h>
#include <cstring>
#include <VGA_esp32.h>
#include <Sprite.h>
#include <TileMap.h>
#include "tiles.h"
#include "sprites.h"
#include "palette.h"
#include "levels.h"

VGA_esp32 vga;
Sprite tileImages(vga), figures(vga);
TileMap tileMap(vga, tileImages);
static uint8_t activeMap[300];
static unsigned levelID = 0;
static uint32_t changedAt = 0;
static bool loadLevel(unsigned id) {
    const auto& level = levels[id];
    memcpy(activeMap, level.map, size_t(level.w) * level.h);
    if (!tileMap.begin(activeMap, level.w, level.h)) return false;
    tileMap.setWrap(false, false);
    tileMap.setCamera(0, 0);
    return true;
}
static void fail() {
    Serial.println("VGA asset demo initialization failed");
    while (true) delay(1000);
}
void setup() {
    Serial.begin(115200);
    if (!vga.init(Mode320x240, ColorDepth::BPP_8, true, true)) fail();
    for (int i=0; i<256; ++i) vga.setPalette(i, game_palette[i]);
    if (!tileImages.loadSprites(game_tiles)) fail();
    if (!figures.loadSprites(game_sprites)) fail();
    figures.prepareMask(0);
    if (!loadLevel(0)) fail();
    changedAt = millis();
}
void loop() {
    const uint32_t now = millis();
    if (LEVEL_COUNT > 1 && now - changedAt >= 6000) {
        levelID = (levelID + 1) % LEVEL_COUNT;
        if (!loadLevel(levelID)) fail();
        changedAt = now;
    }
    vga.cls(1);
    tileMap.draw();
    int x = (now / 20) % 288;
    figures.putSprite(x, 96, 0, 0);
    vga.swap();
}
