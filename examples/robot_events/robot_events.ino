#include <Arduino.h>
#include "event_model.h"

GameState game;

void setup() {
    Serial.begin(115200);
    Serial.println("0 key, 1 door, 2 switch, 3 repair, 4 checkpoint");
    Serial.println("5 damage, 6 heal, 7 exit, 8 reset");
}

void loop() {
    // Управляем моделью через Serial Monitor, дисплей не требуется.
    if (!Serial.available()) return;
    const int input = Serial.read();
    if (input < '0' || input > '8') return;

    const bool accepted = act(game, Command(input - '0'));
    Serial.printf("OK=%d KEY=%u DOOR=%d SWITCH=%d REPAIR=%u CP=%d HP=%u LIVES=%u WIN=%d OVER=%d\n",
                  int(accepted), unsigned(game.world.key), int(game.world.door),
                  int(game.world.switchOn), unsigned(game.world.repair),
                  int(game.world.checkpoint), unsigned(game.hp),
                  unsigned(game.lives), int(game.won), int(game.over));
}
