#pragma once
#include "audio.h"

enum AudioSource { Silence, Music, Effect };
struct AudioTone {
    uint16_t hz;
    AudioSource source;
};

inline int toneAt(int trackId, uint32_t elapsed, bool loop = false) {
    if (trackId < 0 || trackId >= int(SOUND_COUNT)) return -1;
    const VGASoundTrack& track = game_sounds[trackId];
    uint32_t total = 0;
    for (unsigned i = 0; i < track.count; ++i) {
        total += track.notes[i].ms;
    }
    if (!total || (!loop && elapsed >= total)) return -1;

    uint32_t position = elapsed % total;
    for (unsigned i = 0; i < track.count; ++i) {
        const VGASoundNote& note = track.notes[i];
        if (position < note.ms) return note.hz;
        position -= note.ms;
    }
    return -1;
}

inline AudioTone selectTone(int musicId, uint32_t musicMs,
                            int effectId, uint32_t effectMs) {
    const int effect = toneAt(effectId, effectMs);
    if (effect >= 0) return {uint16_t(effect), Effect};

    const int music = toneAt(musicId, musicMs, true);
    if (music >= 0) return {uint16_t(music), Music};
    return {0, Silence};
}
