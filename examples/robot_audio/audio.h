#pragma once
#include <Arduino.h>
// Indexed8 / VGA_esp32s3 — original or authorized project data.
struct VGASoundNote { uint16_t hz, ms; };
struct VGASoundTrack { const VGASoundNote* notes; uint16_t count; };
static const VGASoundNote sound_0[] PROGMEM = {
    {392, 40},
    {587, 65},
};
static const VGASoundNote sound_1[] PROGMEM = {
    {659, 75},
    {988, 100},
};
static const VGASoundNote sound_2[] PROGMEM = {
    {220, 90},
    {147, 110},
};
static const VGASoundNote sound_3[] PROGMEM = {
    {392, 110},
    {523, 110},
    {659, 110},
    {784, 220},
};
static const VGASoundNote sound_4[] PROGMEM = {
    {262, 180},
    {330, 180},
    {392, 180},
    {523, 180},
    {440, 180},
    {392, 180},
    {330, 180},
    {0, 180},
    {294, 180},
    {349, 180},
    {440, 180},
    {587, 180},
    {523, 180},
    {440, 180},
    {392, 180},
    {0, 180},
};
static const VGASoundNote sound_5[] PROGMEM = {
    {196, 150},
    {294, 150},
    {392, 300},
    {0, 150},
    {349, 150},
    {294, 150},
    {262, 300},
    {220, 150},
    {330, 150},
    {440, 300},
    {0, 150},
    {392, 150},
    {330, 150},
    {294, 300},
};
static const VGASoundTrack game_sounds[] = {
    {sound_0, 2},
    {sound_1, 2},
    {sound_2, 2},
    {sound_3, 4},
    {sound_4, 16},
    {sound_5, 14},
};
static constexpr unsigned SOUND_COUNT = 6;
