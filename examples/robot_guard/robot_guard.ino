// Робот-исследователь: охранник на горизонтальной площадке.
// ESP32-S3, Serial Monitor 115200. Без дисплея и дополнительных GPIO.
#include <Arduino.h>

enum Phase { Patrol, Chase, Return };

struct Guard {
    int x = 114;
    int direction = 1;
    unsigned tick = 0;
    int pose = 0;
    unsigned poseTick = 0;
    Phase phase = Patrol;
    bool blocked = false;
};

void stepGuard(Guard& guard, int targetX, int radius, int speed) {
    const int home = 114;
    const int patrolMin = home - 32;
    const int patrolMax = home + 32;

    const bool close = abs(targetX - guard.x) <= radius;
    const bool outside = guard.x < patrolMin || guard.x > patrolMax;
    guard.phase = close ? Chase : outside ? Return : Patrol;
    const bool follow = guard.phase != Patrol;
    const int target = close ? targetX : home;
    const int oldX = guard.x;
    guard.blocked = false;

    if (follow && guard.x != target) {
        guard.direction = target > guard.x ? 1 : -1;
    }

    if (!follow || guard.x != target) {
        for (int i = 0; i < speed; i++) {
            const int next = guard.x + guard.direction;
            const bool routeEnd = !follow &&
                (next < patrolMin || next > patrolMax);
            const bool overshoot = follow &&
                (guard.direction > 0 ? next > target : next < target);
            // Хитбокс не может войти в стену или потерять опору.
            const bool wallOrEdge = next < 64 || next >= 176;

            if (routeEnd || overshoot || wallOrEdge) {
                guard.direction = -guard.direction;
                guard.blocked = true;
                break;
            }
            guard.x = next;
        }
    }

    const int pose = guard.x != oldX ? 1 : 0;
    guard.poseTick = pose == guard.pose ? guard.poseTick + 1 : 0;
    guard.pose = pose;
    guard.tick++;
}

int guardFrame(const Guard& guard) {
    return guard.pose == 1 ? 10 + (guard.poseTick / 6) % 2 : 3;
}

void setup() {
    Serial.begin(115200);
    Guard guard;
    for (int i = 0; i < 180; i++) {
        const int target = i < 40 ? 20 : i < 110 ? 180 : 20;
        stepGuard(guard, target, 64, 1);
        Serial.printf("tick=%u x=%d phase=%d frame=%d\n",
            guard.tick, guard.x, int(guard.phase), guardFrame(guard));
    }
}

void loop() {
}
