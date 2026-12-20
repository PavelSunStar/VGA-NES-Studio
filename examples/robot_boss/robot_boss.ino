#include "boss_model.h"

Boss boss;
bool near = false;

void setup() {
    Serial.begin(115200);
    Serial.println("N: near/far, T: one tick, A: 30 ticks, H: hit, R: reset");
}

void loop() {
    if (!Serial.available()) return;
    const char command = Serial.read();
    switch (command) {
        case 'N': case 'n': near = !near; break;
        case 'T': case 't': updateBoss(boss, near, 0); break;
        case 'A': case 'a':
            for (int i = 0; i < 30; ++i) updateBoss(boss, near, 0);
            break;
        case 'H': case 'h': updateBoss(boss, near, 1); break;
        case 'R': case 'r': boss = Boss{}; break;
        default: return;
    }
    Serial.printf("HP=%d state=%d age=%u shots=%u door=%d\n",
                  boss.hp, int(boss.state), boss.age, boss.shots, boss.doorOpen);
}
