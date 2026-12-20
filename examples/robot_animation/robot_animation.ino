// Робот-исследователь: выбор кадра по состоянию.
// ESP32-S3, Serial Monitor 115200. Без дисплея, ROM и GPIO.
enum Pose { Idle, Walk, Jump, Fall, Hurt };

struct Player {
    bool grounded;
    bool moving;
    int velocityY;
    bool hurt;
};

struct Clip {
    int firstFrame;
    int frameCount;
};

const Clip clips[] = {
    {0, 1}, // покой
    {5, 2}, // ходьба
    {7, 1}, // прыжок
    {8, 1}, // падение
    {9, 1}  // урон
};

Pose choosePose(const Player& player) {
    if (player.hurt) {
        return Hurt;
    }
    if (!player.grounded) {
        return player.velocityY < 0 ? Jump : Fall;
    }
    return player.moving ? Walk : Idle;
}

int chooseFrame(const Player& player, int tick, int period) {
    const Clip& clip = clips[choosePose(player)];
    return clip.firstFrame + (tick / period) % clip.frameCount;
}

void setup() {
    Serial.begin(115200);
    delay(1000);
    const Player examples[] = {
        {true, false, 0, false},
        {true, true, 0, false},
        {false, true, -5, false},
        {false, true, 5, false},
        {false, true, 5, true}
    };
    for (int i = 0; i < 5; i++) {
        for (int tick = 0; tick < 16; tick++) {
            Serial.print(i);
            Serial.print(',');
            Serial.print(tick);
            Serial.print(',');
            Serial.println(chooseFrame(examples[i], tick, 8));
        }
    }
}

void loop() {
    // Нажми Reset, чтобы повторить эксперимент.
}
