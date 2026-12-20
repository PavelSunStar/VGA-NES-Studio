#include "platform_model.h"

PlatformModel platform;
int speed = 2;
bool enabled = true;
bool blink = false;
uint32_t lastTick = 0;

void setup() {
    Serial.begin(115200);
    Serial.println("1/2/3: speed, B: blink, E: enable, R: reset, S: board");
}

void loop() {
    while (Serial.available()) {
        const char command = Serial.read();
        if (command >= '1' && command <= '3') {
            speed = command - '0';
        } else if (command == 'b' || command == 'B') {
            blink = !blink;
        } else if (command == 'e' || command == 'E') {
            enabled = !enabled;
        } else if (command == 'r' || command == 'R') {
            platform = PlatformModel{};
        } else if ((command == 's' || command == 'S') && platform.active) {
            platform.robot = platform.position;
            platform.rider = true;
        }
    }

    // One step every ~16.667 ms. The full game uses a fixed accumulator.
    const uint32_t now = micros();
    if (now - lastTick < 16667) {
        return;
    }
    lastTick = now;
    stepPlatform(platform, speed, enabled, blink);
    Serial.printf("tick=%u position=%d robot=%d active=%d rider=%d\n",
                  platform.tick, platform.position, platform.robot,
                  platform.active, platform.rider);
}
