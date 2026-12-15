# Data Flow Analyzer 0.18

This experimental analysis works in the browser on original or authorized cartridges. It records **observed value provenance**, not an automatically recovered game.

## Quick lab

1. Open Studio → Data Flow Analyzer → Original Data Flow Lab (this replaces the current project).
2. Record the default `1 A` input script from RESET. Expect 19 writes, one conditional branch and 128 nodes in the bounded graph.
3. Select RAM `$0300`. The graph traces `$12` at physical PRG offset `$001000` and `$07` at `$001001` through LDA, CLC, ADC, STA/LDA and ASL. The sum is `$19`; the shifted value is `$32`.
4. Find use of `001000`. Ten write events and one branch depend on this byte, including RAM, PPU `$2007 = $31`, APU `$4002 = $09`, the stack and an RMW dummy write. Events are counted, not unique addresses.
5. Select the BNE branch; Z=1, not taken. The subsequent independent immediate write to `$0022` is *not* labeled as dependent on either comparison operand.
6. Filter RAM `$0302`: PHA/PLA round-trip preserves value lineage. `$0301` reads mirrored `$0820`; `$0303` includes SEC/ROR. `$0023` comes from controller reads and an AND mask.
7. Give `$0300` a name like `tile_value`; this is a user annotation scoped by ROM SHA-256. Use it in other logic tools. Save the project normally. Export the full graph or selected backward slice as JSON (no ROM image inside).

## Applying it to a level loader

Open Original Structure Lab in Game Structure Analyzer 0.17, then switch to Data Flow Analyzer. Record `1 NONE`. Filter RAM `0300`. The first decoded tile write has value 2 from PRG `$001101`. Searching offset `$001100` (repeat count) reveals branch conditions, not a value edge to the output tile. The destination index and loop count require separate address/control-dependence analysis.

## Implementation

Each instruction is executed once by the existing JSNES core; wrappers observe the actual CPU reads/writes and fetched bytes through DebugSession. No additional reads from sensitive I/O registers. The graph contains roots (physical PRG data, immediate operands, constants, initial RAM, external reads and unknown) and versioned register, flag and write nodes. Each node references earlier node IDs; reads from mirrored internal RAM use a common 2 KiB shadow array. PRG roots use verified physical offsets, not just CPU addresses. Backward slicing follows parent edges; forward search marks descendants in chronological order.

The tool handles official load/store, register transfers, PHA/PLA, arithmetic/logical operations, comparisons, shifts, rotates, increments/decrements, selected flag operations and branch conditions. Memory RMW records both actual bus writes. Unsupported instructions or interrupts conservatively drop affected provenance; stack pointer/flags are not reconstructed for JSR/RTS/PHP/PLP/RTI. Ambiguous or custom-mapper PRG addresses are not assigned guessed offsets.

## Limits

- 120 frames from reset; 60,000 graph nodes, 20,000 write events, 4,096 conditional branch events. The node cap stops capture after the current frame. Loss counters and limits are visible; slices cap at 4,000 nodes.
- Value-operand dependencies are coarse (e.g. AND with zero still records the operand), not bit-level influence or formal causation. Address selection, indirect pointer influence, control dependence, DMA and mutation outside the observed CPU write path are not reconstructed. Initial RAM/external roots end the slice; they are not proven ROM data.
- PPU/APU writes are CPU bus events, not rendered tiles, pixels, notes or audio samples. Cartridge writes can be mapper commands. SRAM/external state is not tracked as internal RAM.
- No general arbitrary-ROM conversion to native C++; use evidence to author and validate game logic. Only emulator/host tests are provided, not an ESP32-S3 device test.
