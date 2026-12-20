// Робот-исследователь: учебная комната коллизий.
// Arduino IDE / ESP32-S3. Serial Monitor 115200. Без VGA, ROM и GPIO.
constexpr int TILE = 16;
constexpr int WIDTH = 12;
constexpr int HEIGHT = 14;
constexpr int COLS = 12;
constexpr int ROWS = 10;
const char room[ROWS][COLS + 1] = {
    "............",
    "............",
    "............",
    "............",
    "............",
    "............",
    ".......###..",
    "............",
    ".....#......",
    "############"
};

struct Robot {
    int x = 18;
    int y = 130;
    int vy = 0;
    bool grounded = true;
    int tick = 0;
    int hitX = 0;
    int hitY = 0;
};

bool solid(int x, int y) {
    if (x < 0 || y < 0 || x + WIDTH > COLS * TILE) {
        return true;
    }

    for (int row = y / TILE; row < ROWS && row <= (y + HEIGHT - 1) / TILE; row++) {
        for (int col = x / TILE; col <= (x + WIDTH - 1) / TILE; col++) {
            if (room[row][col] == '#') {
                return true;
            }
        }
    }
    return false;
}

void step(Robot& robot, int direction, bool jump, int speed = 3) {
    ++robot.tick;
    robot.hitX = 0;
    robot.hitY = 0;

    // Сначала движение по X: стена не пропускает даже один пиксель.
    for (int i = 0; i < speed && direction != 0; i++) {
        if (solid(robot.x + direction, robot.y)) {
            robot.hitX = direction;
            break;
        }
        robot.x += direction;
    }

    robot.grounded = solid(robot.x, robot.y + 1);
    if (jump && robot.grounded) {
        robot.vy = -12;
    }
    robot.vy += 1;
    if (robot.vy > 8) {
        robot.vy = 8;
    }

    // Движение по Y: остановить вертикальную скорость при столкновении.
    const int vertical = (robot.vy > 0) - (robot.vy < 0);
    const int distance = robot.vy * vertical;
    for (int i = 0; i < distance; i++) {
        if (solid(robot.x, robot.y + vertical)) {
            robot.hitY = vertical;
            robot.vy = 0;
            break;
        }
        robot.y += vertical;
    }
    robot.grounded = solid(robot.x, robot.y + 1);
}

void printState(const Robot& robot) {
    Serial.print(robot.tick);
    Serial.print(',');
    Serial.print(robot.x);
    Serial.print(',');
    Serial.print(robot.y);
    Serial.print(',');
    Serial.print(robot.vy);
    Serial.print(',');
    Serial.print(robot.grounded ? 1 : 0);
    Serial.print(',');
    Serial.print(robot.hitX);
    Serial.print(',');
    Serial.println(robot.hitY);
}

void setup() {
    Serial.begin(115200);
    delay(1000);
    Robot robot;
    for (int tick = 0; tick < 60; tick++) {
        // 22 тика к стене, затем прыжок вправо и остановка.
        step(robot, tick < 42 ? 1 : 0, tick == 22);
        printState(robot);
        delay(100);
    }
}

void loop() {
    // Нажми Reset, чтобы повторить эксперимент.
}
