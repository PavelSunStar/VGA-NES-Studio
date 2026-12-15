# Native AOT counter demo / Демонстрация трансляции

This sketch uses a generated C++ header from the original synthetic NROM demo included in ROM Analyzer Pro. It increments a RAM counter four times via a native translated subroutine. Expected result: RAM[$20] = 11, X = 4, PC = $C010, SP = $FD. It starts in a fixed synthetic reset state; the example provides only a RAM bus because the program uses no PPU/APU or PRG data reads.

Install the VGA_esp32s3 library and select the actual ESP32-S3 board and PSRAM setting. Open NROM_AOT_Demo.ino in the Arduino IDE. The screen displays the result. The generated core has been executed in host C++ tests; the Arduino sketch and VGA output have not been tested on a physical device.

No ROM or opcode interpreter is needed to execute this known synthetic program. For real authorized ROM programs, the Bus contract and useful game logic still need to be separated from NES hardware dependencies.
