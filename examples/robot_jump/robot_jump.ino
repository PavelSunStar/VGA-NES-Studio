// Робот-исследователь: прыжок на ровном полу.
// Самостоятельный Arduino-скетч: результат в Serial Monitor, 115200 baud.
// VGA, ROM, внешняя библиотека и назначение GPIO не нужны.

constexpr int JUMP_SPEED = 12;  // пикселей за тик
constexpr int GRAVITY = 1;      // пикселей за тик в квадрате
constexpr int MAX_FALL = 8;     // пикселей за тик

struct Robot {
    int tick = 0;
    int y = 0;
    int velocityY = 0;
    bool grounded = true;
};

void step(Robot& robot, bool jumpPressed) {
    if (jumpPressed && robot.grounded) {
        robot.velocityY = -JUMP_SPEED;
    }

    robot.velocityY += GRAVITY;
    if (robot.velocityY > MAX_FALL) {
        robot.velocityY = MAX_FALL;
    }

    // Пол находится в y=0. Выше пола координата отрицательная.
    robot.y += robot.velocityY;
    if (robot.y > 0) {
        robot.y = 0;
        robot.velocityY = 0;
    }
    robot.grounded = (robot.y == 0);
    ++robot.tick;
}

void setup() {
    Serial.begin(115200);
    delay(1000);
    Robot robot;
    do {
        step(robot, robot.tick == 0);
        Serial.print(robot.tick);
        Serial.print(',');
        Serial.print(robot.y);
        Serial.print(',');
        Serial.print(robot.velocityY);
        Serial.print(',');
        Serial.println(robot.grounded ? 1 : 0);
        delay(100);
    } while (!robot.grounded);
}

void loop() {
    // Один прыжок. Нажми Reset на плате для повторения.
}
