# VGA NES Studio

NES ROM analysis and educational laboratory, separated from NES_VGA_Studio 0.33.0.

[Open online](https://pavelsunstar.github.io/VGA-NES-Studio/) · [ROM Analyzer Pro](analyzer.html) · [NES Emulator Handbook 1.27](book.html) · [Native game constructor](https://github.com/PavelSunStar/VGA-Game-Constructor)

- iNES/NES 2.0 metadata, 6502 disassembly, mapper snapshots, static analysis, decompiler, ROM to C++ header.
- JSNES preview/debugger, runtime tracing, memory and flow analysis, graphics/CHR extraction, music/APU capture, levels, recovery, native translator and porting tools.
- Russian interactive NES handbook and reference literature.

## Transfer to the constructor
Save a .nesvga.json project without embedding ROM. Open it in VGA Game Constructor to edit gameplay and build native C++ for ESP32-S3. Resource panels here exist to inspect, edit and export extracted NES data; the independent game engine UI is only in the constructor. Some shared native schema and simulation modules are retained internally for porting validation and differential analysis.

ROM files are processed locally. Use only your own or authorized ROMs. No commercial games are included. MIT; vendored JSNES licensing retained.

## VGA Link 1.0

Единая экосистема Paint / Game / NES: файл `.vgalink.json`, локальная передача и обмен ресурсами. [Руководство](docs/VGA-LINK.md).

## Единая экосистема
[Состав трёх студий и архивы оригиналов](docs/CONSOLIDATION.md).

[Классические Capture, NSF, APU и Tracker](docs/legacy-tools.md).

## Единая стратегия и roadmap

[Общая концепция, этапы E00–E15 и критерии готовности](docs/ECOSYSTEM-ROADMAP.md) · [Интерактивный учебник](https://pavelsunstar.github.io/VGA-NES-Studio/book.html) · [VGA Link](docs/VGA-LINK.md).

Цель: создавать оригинальные самостоятельные игры для ESP32-S3 с нуля или на основе разрешённого исследования, свободно редактировать миры, графику, персонажей, механику, музыку и звуки. Исходный ROM и эмулятор не нужны конечной игре.

## Учебный проект: Робот-исследователь

[Практический урок](book.html#robot-explorer): оригинальные спрайты, карты, игровая логика и экспорт C++ без ROM.

## Редактор кода

Редакторы IR/JSON, HEX, сценарии и предпросмотры C++/6502, примеры книги: общая тёмная подсветка синтаксиса, номера строк, моноширинный шрифт и синхронная прокрутка. Исходный текст остаётся в обычном textarea/pre; подсветка не изменяет сохраняемый код. Для очень больших исходников подсветка отключается, чтобы не перегружать браузер. Общий модуль `code-editor.js` / `code-editor.css` не требует сети и зависимостей.

## Единый стандарт разработки и обучения

[Читаемый код, интерактивные уроки и проверка готовности](docs/DEVELOPMENT-STANDARD.md) — обязательные правила всех трёх проектов.

## Исследование ROM: контрольный запуск E05/E09

[Сравнение записи с NONE](docs/research-comparison.md) в Game Logic Recovery: разные наблюдения RAM/OAM, первый кадр расхождения, последние наблюдавшиеся PC/PRG и экспорт отчёта без ROM. Проверяется знанием поведения оригинальной тестовой ROM; семантика остаётся гипотезой.

## Multi-run PPU Recovery (E06/E07)

[Объединение записей Level Recovery](docs/level-recovery-v016.md#multi-run-recovery-017) — до восьми запусков одной ROM, проверка начального PPU, каталог визуальных тайлов и спрайтов, варианты по ячейкам и сохранение правок автора. [Урок](book.html#multi-run-map-lab).

## CHR Research Catalog (E06)

[Динамический каталог CHR](docs/chr-catalog.md): 8×8, точная дедупликация 16 байт, ссылки фона/OAM, история восьми окон PPU, JSON и импорт Indexed8. [Интерактивный урок](book.html#chr-catalog-lab).

## Sprite & Animation Recovery (E06)

[Составной персонаж из OAM](docs/metasprite-recovery.md): единая рамка, позы, измеренные длительности, импорт последовательности Indexed8, JSON с происхождением. [Интерактивный урок](book.html#metasprite-lab).

## Animation Research Catalog (E06)

[Мультизапись анимаций](docs/animation-catalog.md): общие RGB-позы, стабильный якорь, визуальные группы циклов, независимые длительности и происхождение. [Интерактивный урок](book.html#animation-catalog-lab).
