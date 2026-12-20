// Робот-исследователь: фоновая мелодия и эффект на одном канале.
// ESP32-S3. Serial Monitor 115200. Вывод звука отключён по умолчанию.
#include <Arduino.h>
#include "audio_scheduler.h"

constexpr int PIN_AUDIO = -1; // Укажите только проверенный вывод вашей платы.
uint32_t startedAt = 0;
uint32_t effectAt = 0;
int musicId = 4;
int effectId = -1;
int lastHz = -1;
int lastSource = -1;

void setup() {
    Serial.begin(115200);
    startedAt = millis();
    Serial.println("1/2: world, J: jump, C: crystal, D: damage, W: win");
}

void loop() {
    const uint32_t now = millis();
    while (Serial.available()) {
        const int command = Serial.read();
        if (command == '1' || command == '2') {
            musicId = command == '1' ? 4 : 5;
            startedAt = now;
            effectId = -1;
        } else {
            const int id = command == 'j' || command == 'J' ? 0 :
                command == 'c' || command == 'C' ? 1 :
                command == 'd' || command == 'D' ? 2 :
                command == 'w' || command == 'W' ? 3 : -1;
            if (id >= 0) {
                effectId = id;
                effectAt = now;
            }
        }
    }

    // Время не останавливается, пока звучит эффект.
    const AudioTone next = selectTone(musicId, now - startedAt,
                                      effectId, now - effectAt);
    if (next.source != Effect) effectId = -1;
    if (next.hz != lastHz || int(next.source) != lastSource) {
        Serial.printf("t=%lu source=%d hz=%u\n",
            (unsigned long)(now - startedAt), int(next.source), unsigned(next.hz));
        if (PIN_AUDIO >= 0 && next.hz != lastHz) {
            if (next.hz) tone(PIN_AUDIO, next.hz);
            else noTone(PIN_AUDIO);
        }
        lastHz = next.hz;
        lastSource = int(next.source);
    }
}
