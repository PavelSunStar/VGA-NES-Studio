# Control & Address Flow Analyzer 0.19

This browser tool observes **effective CPU addresses**, dynamic control transitions, and conditional flags for original or authorized cartridges. It extends the value-provenance engine of 0.18 rather than mixing pointer/index dependencies into byte-value dependencies. It is not a general native decompiler.

## Original Control Flow Lab

Open Studio → Control & Address Flow → **Original Control Flow Lab**. This replaces the current project. Record the default `1 NONE` script from RESET. The original synthetic cartridge yields 36 address events, 12 conditional branch observations, two backward-branch candidates and two fully observed copy loops.

- The first loop initializes Y=0 and uses `LDA ($FF),Y; STA ($20),Y; INY; CPY #8; BNE loop`. Actual pointer reads at `$00FF` and `$0000` produce `$D1FC`. Source data crosses the page boundary into `$D200`, and 8 bytes are written to RAM `$0300–$0307`. The PRG source range begins at offset `$0011FC`.
- The second loop initializes X=0, copies 4 bytes from `$D210` (PRG offset `$001210`) into `$0310–$0313`, increments X, compares with 4 and branches.
- The `izx` read uses operand `$FD` and X=2. Its pointer location wraps from `$FF` to `$00` for the high byte.
- `JMP ($02FF)` reads the high byte from `$0200`, not `$0300`. The target fetch is observed at `$C043`.
- Search PRG offset `001000` (the low byte of the first pointer). Nine effective-address observations depend on it; the bytes written to RAM depend on the actual PRG data fetched, not implicitly on the pointer root.
- Select a branch observation to inspect the flag DAG. The two branch sites have 7 and 3 taken transitions respectively and one exit each (8 and 4 visits). The idle self-jump is reported as a transition, not a conditional loop.

## Exact copy-to-C++ export

The recognizer accepts only the following contiguous observed instruction sequence, with an immediate zero initialization immediately before the first iteration:

```asm
    LDY #0
loop:
    LDA (src),Y
    STA (dst),Y
    INY
    CPY #N
    BNE loop
```

It also accepts X/absolute indexed and Y/absolute indexed variants, with the same strict five-instruction shape. N is an observed immediate in 1..255. Each iteration must execute the expected contiguous instructions from verified PRG offsets, use the expected index before and after increment, fetch a byte from a known contiguous physical PRG range, store that identical byte into consecutive internal RAM addresses below $0800, and take the branch exactly until the final exit. Missing evidence, interrupts, unknown physical mapping, nonzero initial index, altered shape or truncated capture prevent confirmation of that run.

Choose a confirmed copy and export `recovered_copy.h`. The header includes the originating ROM SHA-256, PC/PRG metadata and a bounded C++11 copy function. Pass a caller-owned source array and a distinct destination buffer of sufficient length. The header contains **no ROM data and no emulator**. Host C++ tests run both demo kernels and compare all 12 output bytes to emulated RAM, including null/undersized buffer rejection. This is a reusable data-copy kernel; it does not reproduce CPU flags, registers, cycles, side effects, pointer evolution, or general game semantics.

## Inspecting level loaders

Use Game Structure Analyzer's original Structure Lab, then open Control & Address Flow, record `1 NONE`. PRG `$001000` is a pointer-table byte; the query shows the observed access at CPU `$D100`. The repeat count `$001100` appears in the branch-condition graph; it is not implicitly assigned as the value provenance of the tile write. The RLE decompressor does not match the copy recognizer and does not generate a false C++ copy.

## Evidence model and limits

- For documented data read/store/RMW instructions, compute addresses from observed operand bytes, pre-instruction X/Y and actual pointer bus reads. Compare with the real effective operand read or write. For RMW compare the read, dummy write and final write; PRG offset refers to the read. Extra bus reads are never performed. JMP indirect is checked against the observed next PC.
- The address graph tracks code operand bytes (physical PRG offsets when known), index values and pointer read versions. Address edges never silently feed value nodes. Relative branch destinations and direct control transfers are reported in the transition graph; flag dependencies are separate. It does not infer control-dependent data, formal dominance, unseen paths or structural equivalence of arbitrary loops.
- Transition destination PRG offset is the verified next opcode fetch, not a speculative mapping. Last/truncated or ambiguous fetches remain unknown. UxROM test distinguishes two targets at the same CPU address. Backward-branch groups count visits to a branch until a non-taken occurrence, not proven identical loop bodies. Unknown bank contexts can coalesce.
- Bounds: 120 frames, 60,000 graph nodes, 12,000 address records, 2,048 aggregated transition edges, 512 backward-branch groups, 128 confirmed copy runs and 4,096 condition events. Counters disclose losses. Slices are limited to 4,000 nodes. DMA and interrupted/unsupported address observations are excluded; no complete instruction/control-flow coverage claim.
- Export full JSON or a selected backward slice. No ROM image is embedded. Tests run JSNES and host C++11; physical ESP32-S3 verification is still needed.

## Reference
- [NESdev: CPU addressing modes](https://www.nesdev.org/wiki/CPU_addressing_modes)
- [NESdev: CPU errata](https://www.nesdev.org/wiki/Errata)
- [NESdev: Emulator tests](https://www.nesdev.org/wiki/Emulator_tests)
