#include "upgrade_model.h"

Robot robot;

void setup() {
    Serial.begin(115200);
    Serial.println("2/3: weapons, b: battery, e: equip, k: kit, h: heal, d: damage, n: next world");
}

void loop() {
    if (!Serial.available()) return;
    const char command = Serial.read();
    if (command == 'r') robot = Robot{};
    else upgrade(robot, command);
    Serial.printf("HP=%u/%d DMG=%d weapon=%u kit=%u\n",
                  robot.hp, capacity(robot), damage(robot), robot.weapon, robot.kit);
}
