#pragma once

// A small FSM: age is the number of completed ticks in the current state.
enum class BossState { Guard, Charge, Fire, Rage };

struct Boss {
    int hp = 6;
    BossState state = BossState::Guard;
    unsigned age = 0;
    bool doorOpen = false;
    unsigned shots = 0;
};

inline bool updateBoss(Boss& boss, bool near, int damage) {
    if (boss.hp == 0) {
        return false;
    }

    boss.hp -= damage;
    if (boss.hp <= 0) {
        boss.hp = 0;
        boss.doorOpen = true;
        return false;
    }

    BossState next = boss.state;
    switch (boss.state) {
        case BossState::Guard:
            if (boss.hp <= 3) next = BossState::Rage;
            else if (near) next = BossState::Charge;
            break;
        case BossState::Charge:
            if (boss.hp <= 3) next = BossState::Rage;
            else if (boss.age >= 30) next = BossState::Fire;
            break;
        case BossState::Fire:
            if (boss.hp <= 3 && boss.age >= 20) next = BossState::Rage;
            else if (boss.age >= 50) next = BossState::Guard;
            break;
        case BossState::Rage:
            if (boss.age >= 18) next = BossState::Fire;
            break;
    }

    if (next == boss.state) {
        if (boss.age < 65535) ++boss.age;
        return false;
    }

    boss.state = next;
    boss.age = 0;
    const bool shot = next == BossState::Fire || next == BossState::Rage;
    if (shot) ++boss.shots;
    return shot;
}
