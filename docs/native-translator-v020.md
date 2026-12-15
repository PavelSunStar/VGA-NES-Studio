# Native Logic Translator 0.20

A browser-local, bounded recovery tool for original or authorized NES programs. The objective is native C++ data-processing kernels and editable VGA assets, not executing an NES instruction interpreter on ESP32-S3. Other Studio analyzers remain available for unrecognized routines.

## Try it with an original example

1. Open Studio → **Native Logic Translator** → **Демо RLE (Structure Lab)**. This replaces the active project after confirmation.
2. Run the default script `1 NONE` from RESET. Expect two confirmed RLE kernels and two completed JSR/RTS calls.
3. Select the first kernel. Observe PC $C0B7, physical PRG offset $001100 and RAM $0300, 61 compressed bytes → 192 output bytes. The second uses offset $001200 (59 → 192). Both write to the same RAM buffer at different times.
4. Inspect the enclosing calls to $C0A7 (callers $C016 and $C01D). The RAM input before its first recorded write is $0025, with two different values selecting the data. The enclosing routine also loads object records; that additional behavior is **not** translated.
5. The original input yields 192/192 identical output bytes against observed RAM writes. Change a value byte in the input or the IR name, apply, inspect the resulting HEX, restore the original, then export.
6. To add a 16×12 editable level, use the provided four authored VGA tiles, mapping `0=0,1=1,2=2,3=3` and collision ID `1`. This mapping is an explicit author decision, not a detected semantic relationship. Edit the new level and use the existing Studio VGA .h exports.
7. Try the original Control Flow Lab ("Демо копирования"), which recovers two copies (8 and 4 bytes).

## Evidence and accepted shapes

The recognition uses 0.19's actual effective operand-address and control evidence, plus an optional tape of consecutive executed steps with physical PRG offsets, actual next PC, observed registers and decoded address/branch events. For the RLE form it requires this exact instruction idiom:

```asm
    LDX #0
    LDY #0
pair:
    LDA (src),Y
    BEQ exit
    STA count
    INY
    LDA (src),Y
    INY
repeat:
    STA dst,X
    INX
    DEC count
    BNE repeat
    JMP pair
exit:
```

Each pair must use the same source pointer and contiguous physical PRG bytes. The count is stored and decremented, branches must repeat and exit according to the actual old/new values, and every output byte must have the expected index, effective address, and value. Destination is internal RAM $0200–$07FF and must not wrap. The observed 8-bit source/output indexes must not wrap; maximum original decoded output is 255. Recognition requires the terminating zero and the next instruction. For indexed copies, 0.19's strict proof is supplemented by actual matched contiguous read/write pairs. Failed shapes produce no exported kernel.

Call candidates pair observed JSR/RTS using stack pointer and return CPU/physical PRG address; gaps, unsupported instructions and uncertain mapping can prevent pairing. Inputs are verified effective RAM reads (including decoded pointer reads) before the first recorded write to that mirrored address within the call, not true parameter types. The read/write lists are limited to instrumented effective accesses; stack, interrupts and external I/O are not fully reconstructed. Nested-call accesses are included.

## Editable IR and native headers

```json
{
  "schema": "nes-vga-native-kernel-v1",
  "kind": "rle-cv0",
  "name": "nes_decode_1",
  "outputCount": 192
}
```

The schema chooses a small known template: `rle-cv0` or `copy`. It is not arbitrary executable expressions or a general control-flow IR. Output count is 1–16384 for authoring. Input accepts two-digit hex bytes separated by whitespace/commas. RLE requires exactly one terminating zero count at the end, complete count/value pairs, and exactly the requested output count. A zero *value* is allowed. Copy requires exactly the requested byte count.

"Apply" interprets the IR and compares every output position with the original evidence. Unchanged input + matching kind/count + exact output yields the verified observation label; a manually edited input is an author variant even if its output happens to match. Editing invalidates applied exports until validation succeeds.

Export `native_kernel.h` (only C++11 algorithm/size constant), optional `native_input.h` (only explicitly selected data), `native_kernel.json` (IR/input and observed comparison status) or `native-recovery.json` (candidate evidence and limitations, no entire ROM). For the original first demo:

```cpp
#include "native_kernel.h"
#include "native_input.h"
uint8_t levelIDs[nes_decode_1_size];
bool ok = nes_decode_1(nes_decode_1_input, sizeof(nes_decode_1_input),
                       levelIDs, sizeof(levelIDs));
```

Use distinct, non-overlapping caller-owned source and destination buffers. The RLE function validates the entire input before any output mutation. Both functions reject invalid lengths/null pointers. For native VGA tile maps, supply your own tile IDs/collision mapping or import into Studio and export its asset headers. These functions have no NES CPU/PPU/APU runtime dependency. Native game timing, object handling, input, audio and hardware remain separate.

## Limits and tests

The capture is bounded by 120 frames, 20,000 recorded steps, 128 kernels, 256 completed calls and the underlying value/control graph limits. Lost/unverified observations are reported. It can still confirm a complete earlier kernel before later capture truncation. Absence of confirmation does not imply absence of code. The JS comparison is against actual writes of the currently used browser emulator; C++ execution occurs in repository tests, not the browser. Tests compile four generated headers/functions with g++ and compare all 396 output bytes, including malformed input/buffer rejection and unchanged output on failure. They also test changed-but-equivalent compressed inputs, false proof, limited capture, map import and UI interactions.

No guarantee of general 6502 decompilation, all mapper support, flags/registers/timing/I/O equivalence, arbitrary routines, or hardware validation. Continue with observed gameplay logic and manual native templates.
