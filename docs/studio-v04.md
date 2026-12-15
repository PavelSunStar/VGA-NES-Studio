# NES VGA Studio 0.4 – desktop IDE and bank-aware analysis

## Desktop workspace
The default workspace now has a project/resource explorer on the left, tabbed working editors in the center, object and CPU inspector on the right and a lower analysis panel. Drag the separator bars to adjust panel sizes (keyboard arrow keys also work). The lower panel supports issues, calls, reads, mapper writes, candidate indirect targets and the local log. All 0.3 editors remain integrated; the independent older Analyzer Pro and Lab stay available.

## Mapper snapshots

The analyzer now accepts the following **fixed PRG-window snapshots**, not fully emulated mappers:

| iNES mapper | PRG mapping | Scope |
| --- | --- | --- |
| 0 NROM | 16 KiB mirrored or 32 KiB fixed | NROM CPU lowering |
| 1 MMC1 | 32 KiB pair, fixed first or fixed last 16 KiB | Standard up to 256 KiB; no outer banking |
| 2 UxROM | selected 16 KiB and fixed last 16 KiB | Common up to 256 KiB |
| 3 CNROM | fixed 16/32 KiB PRG, physical CHR inspection | no runtime CHR selection |
| 4 MMC3 | R6/R7 8 KiB windows, last/penultimate fixed; mode 0/1 | Standard MMC3 up to 512 KiB, not MMC6 or special boards |
| 7 AxROM | selected 32 KiB | up to 256 KiB |
| 66 GxROM | selected 32 KiB | up to 128 KiB |

Only standard NES console metadata, compatible size and supported submapper are accepted. Other ROMs retain header, physical HEX and CHR editing. Initial snapshots are hypotheses selected in the inspector/workspace, not a claim about power-on bank state. CPU windows map explicitly to physical PRG offsets (not file offsets). The same CPU address in two snapshots can contain different code. Snapshot selection preserves manual entry addresses and symbols in separate project contexts, up to 64 saved configurations. Version 3 JSON stays backward compatible with optional analysis metadata.

For PRG-switching mappers, possible bank-changing stores/RMW instructions stop static traversal. The lower mapper-writes pane reports observed constant store values when known, target register family and continuation PC. Select a different bank configuration and explicitly add the next CPU address for follow-up analysis. The logic does not implement MMC1 serial writes, MMC3 IRQs, bus conflicts, mapper state execution, PRG RAM/CHR switching or runtime cross-bank control flow. Writes through dynamic addressing may stop conservatively even when the eventual address is RAM. Fixed PRG CNROM does not stop for CHR selects. AOT C++ remains restricted to Mapper 0; banked snapshots cannot masquerade as complete game code.

## Deeper analysis

- Disassembly includes CPU address, physical PRG offset, bytes, mnemonic, bank barriers and known abstract state. Search or page through discovered instructions.
- A bounded worklist merges abstract A, X, Y, C, Z, N, V and up to 16 known zero-page bytes. It uses only constants common to observed paths. Calls are conservatively unknown on return; indirect targets are reported, not silently treated as proven. Branches are not pruned. If the worklist limit is reached, constant facts are suppressed.
- ROM reads (including statically resolved indexed loads) mark physical bytes as **referenced data candidates**, not known format records. The physical map counts mutually exclusive code-only, read-only, vectors-only, overlap and unknown categories; shared mirrors are counted once. The map is for the **current** snapshot, not a complete ROM-wide semantic analysis.
- The lower calls pane lists direct JSR callsites/targets and up to two approximate caller-entry candidates, not a reconstructed source-level call tree. The candidates pane allows explicitly adding a constant RAM-pointer JMP destination. Clicking rows navigates to the disassembly.
- Export JSON contains windows, CFG, classifications, references, facts, calls, candidates and mapper writes. It does not include unreferenced raw ROM assets. Original fixture buttons generate programs in memory for mapper testing. The NROM asset demo is preserved.

## Technical references

Read against NESdev [MMC1](https://www.nesdev.org/wiki/INES_Mapper_001), [UxROM](https://www.nesdev.org/wiki/UxROM), [CNROM](https://www.nesdev.org/wiki/CNROM), [MMC3](https://www.nesdev.org/wiki/MMC3), [AxROM](https://www.nesdev.org/wiki/AxROM), [GxROM](https://www.nesdev.org/wiki/INES_Mapper_066). These describe hardware beyond this static scope. See [analyzer.md](analyzer.md) for NROM C++ limitations, [studio-v03.md](studio-v03.md) for assets, and [asset-format.md](asset-format.md) for VGA ABI.

## Tests
Synthetic mapper fixtures verify PRG offsets, MMC1/MMC3 modes, vectors, constant propagation, contradictory branches, RAM indirect targets, physical coverage, barriers, context persistence and rejection of banked AOT. This is not a cycle-accurate emulator, automatic game-port tool or hardware validation.
