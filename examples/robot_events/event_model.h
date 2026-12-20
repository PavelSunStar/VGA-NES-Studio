#pragma once
#include <stdint.h>

// Снимок хранит состояние мира, но не потерянные жизни.
struct Snapshot {
    uint8_t key = 0;
    uint8_t repair = 0;
    bool door = false;
    bool switchOn = false;
    bool keyTaken = false;
    bool repairTaken = false;
    bool checkpoint = false;
};

struct GameState {
    Snapshot world;
    Snapshot saved;
    uint8_t hp = 3;
    uint8_t lives = 3;
    bool won = false;
    bool over = false;
};

enum Command {
    Key, Door, Switch, Repair, Checkpoint, Damage, Heal, Exit, Reset
};

// Одно действие — одно событие, независимо от графики.
inline bool act(GameState& state, Command action) {
    if (action == Reset) {
        state = GameState{};
        return true;
    }
    if (state.won || state.over) return false;

    Snapshot& world = state.world;
    switch (action) {
        case Key:
            if (world.keyTaken) return false;
            world.keyTaken = true;
            ++world.key;
            return true;
        case Door:
            if (world.door || !world.key) return false;
            --world.key;
            world.door = true;
            return true;
        case Switch:
            if (!world.door || world.switchOn) return false;
            world.switchOn = true;
            return true;
        case Repair:
            if (!world.switchOn || world.repairTaken) return false;
            world.repairTaken = true;
            ++world.repair;
            return true;
        case Checkpoint:
            if (!world.switchOn || world.checkpoint) return false;
            world.checkpoint = true;
            state.saved = world;
            return true;
        case Damage:
            if (!world.switchOn) return false;
            if (--state.hp == 0) {
                --state.lives;
                if (!state.lives) {
                    state.over = true;
                    return true;
                }
                world = state.saved;
                state.hp = 3;
            }
            return true;
        case Heal:
            if (!world.repair || state.hp == 3) return false;
            --world.repair;
            state.hp += 2;
            if (state.hp > 3) state.hp = 3;
            return true;
        case Exit:
            if (!world.switchOn) return false;
            state.won = true;
            return true;
        default:
            return false;
    }
}
