#pragma once
#include <stdint.h>

struct Robot {
    uint8_t hp = 3;
    uint8_t cell = 0;
    uint8_t mk2 = 0;
    uint8_t mk3 = 0;
    uint8_t weapon = 0;
    uint8_t kit = 0;
};

inline int capacity(const Robot& robot) {
    return 3 + robot.cell;
}

inline int damage(const Robot& robot) {
    return 1 + robot.weapon;
}

inline void upgrade(Robot& robot, char command) {
    switch (command) {
        case '2':
            if (!robot.mk2) {
                robot.mk2 = 1;
                if (!robot.weapon) robot.weapon = 1;
            }
            break;
        case '3':
            if (!robot.mk3) {
                robot.mk3 = 1;
                if (!robot.weapon) robot.weapon = 2;
            }
            break;
        case 'b':
            if (!robot.cell) {
                robot.cell = 1;
                if (robot.hp) ++robot.hp;
            }
            break;
        case 'e':
            if (robot.mk2 && robot.mk3)
                robot.weapon = robot.weapon == 1 ? 2 : 1;
            break;
        case 'k':
            robot.kit = 1;
            break;
        case 'h':
            if (robot.kit && robot.hp && robot.hp < capacity(robot)) {
                robot.kit = 0;
                const int repaired = robot.hp + 2;
                robot.hp = repaired < capacity(robot) ? repaired : capacity(robot);
            }
            break;
        case 'd':
            if (robot.hp) --robot.hp;
            break;
        case 'n':
            robot.hp = capacity(robot);
            break;
    }
}
