# Классические инструменты захвата и звука NES

В дополнение к основному анализатору, учебнику и современному NES Preview сохранены оригинальные инструменты VGA_Studio 3.26.0:

- [NES Asset Studio](../legacy/workbench.html?tool=nes) — CHR, PPU nametable, палитры и APU trace.
- [NES Emulator Capture](../legacy/workbench.html?tool=capture) — исходный JSNES 2.0.0, захват VRAM/OAM/PPU, Scroll Map Capture, MetaSprite Studio.
- [NES Music Studio](../legacy/workbench.html?tool=nsf) — NSF / NSFe, оригинальный проигрыватель, звуковой анализ.
- [APU Channel Studio](../legacy/workbench.html?tool=apu) — каналы APU, PCM, запись и обработка.
- [Chiptune Tracker Studio](../legacy/workbench.html?tool=tracker) — редактор паттернов и мелодий, экспорт.

Профиль сохранён из исходного HTML. Демо предназначены для собственных и разрешённых ROM, ничего не загружается на сервер. Общие графические инструменты сохранены для захвата и конвертации. Проекты классического редактора используют .vgaproject, отдельную локальную автокопию и свои исходные форматы. Современная IDE использует .nesvga.json и VGA Link. Автоматический перенос всех дорожек Tracker/APU в современный проект пока не предусмотрен.

JSNES 2.0.0 — Apache-2.0; уведомление в исходнике и отдельная лицензия в legacy/LICENSE-JSNES. Оригинальный VGA_Studio — MIT.
