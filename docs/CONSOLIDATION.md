# Три студии — один комплект

Основные репозитории:
- **[VGA Paint Studio](https://github.com/PavelSunStar/VGA-Paint-Stidio)** — графика, Rig, анимация, карты.
- **[VGA Game Constructor](https://github.com/PavelSunStar/VGA-Game-Constructor)** — игровая логика, игровой движок и C++ для VGA_esp32s3, дополнительно классические SFX/MIDI/Logic.
- **[VGA NES Studio](https://github.com/PavelSunStar/VGA-NES-Studio)** — ROM, 6502, эмуляция, учебник, классические Capture/NSF/APU/Tracker.

Для сохранения оригинальных файлов после разделения предусмотрены архивные ветки в существующих репозиториях:
- [VGA_Studio 3.26.0](https://github.com/PavelSunStar/VGA-Paint-Stidio/tree/archive/vga-studio-3.26.0), исходный commit c13883e4408e0cee76953da341d1a13ad63a0dd6.
- [NES_VGA_Studio 0.33.0](https://github.com/PavelSunStar/VGA-NES-Studio/tree/archive/nes-vga-studio-0.33.0), исходный commit d7221267d1ea975eb736f898e259f3b9cab82fd2.

Архивы содержат точные файловые снимки финальных main, включая исходники, лицензии, тесты, README, конфигурации и документацию, без смешивания интерфейсов в основных ветках. История отдельных коммитов и PR/Issues/релизы исходных репозиториев этими снимками не заменяются. Оригиналы на компьютере и пользовательские проекты, сохранённые в браузере (IndexedDB), сюда не входят. Перед удалением старых репозиториев сохраните ваши .vgaproject/.nesvga.json и при необходимости историю и вложения отдельно.

[VGA Link 1.0](VGA-LINK.md) — обмен через файлы или общий локальный IndexedDB на одном origin. Ресурсы обновляются отдельно от логики. Старайтесь держать исходные проекты, поскольку все расширенные возможности трёх форматов пока не имеют общей модели.

Библиотека VGA_esp32s3 и остальные аппаратные библиотеки — зависимости, а не старые IDE; они не удаляются.
