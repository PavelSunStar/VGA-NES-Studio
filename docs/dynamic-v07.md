# Dynamic Analysis Pro 0.7

1. Open an original/homebrew or authorized ROM in Studio.
2. Open NES Preview / Debugger, load the working ROM, open Debugger Pro, enable Record and play through a scene. Pause.
3. Open Dynamic Analysis Pro and click **Взять живую трассу**. The source ROM bytes must exactly match the working ROM (including header and CHR). Or import a previously saved runtime trace JSON.
4. Inspect PRG coverage across 8 KiB physical groups, observed JSR targets, internal RAM access, transitions, I/O writes and observed bank loads. Export the combined JSON for further native development.

Static code classification applies to the active mapper snapshot; change it in Analyse 6502 and revisit Dynamic Analysis to compare the same recorded execution against the new snapshot. Unknown bytes are not necessarily data. Runtime-only bytes include actual fetched operands for documented instructions, not arbitrary ROM data reads. Ambiguous or custom PRG attribution remains unknown; a byte is counted only when the physical mapping and fetched value match the ROM. Unofficial instruction operand capture is not exhaustive. The SHA-256 check identifies the exact ROM copy, not the authenticity of imported observations.

Trace/event rings retain recent operations; coverage, transition, RAM and bank/I/O aggregation are separate bounded maps. The report exposes dropped aggregates. RAM observations are CPU hook reads/writes (including dummy accesses); DMA/internal accesses may bypass hooks. Mirrored internal RAM is canonicalized to 2 KiB. JSR targets are candidates, not proven source-level functions. Interrupt servicing is recorded separately where observed by CPU hooks. Legacy v0.6 reports can be imported if they contain SHA-256 and the matching ROM size; only available byte coverage is merged, without aggregate RAM/flow/bank data.

The exported JSON contains evidence, not executable code, music, level definitions or an automatic game port. Future native VGA_esp32s3 work can use this evidence to identify state and routines manually. No ROM upload or bundled third-party ROM.
