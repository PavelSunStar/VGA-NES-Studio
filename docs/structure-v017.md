# Game Structure Analyzer 0.17

Analyze the observed PRG data reads of an original or authorized ROM, identify
candidate pointer tables and test explicitly selected level and object formats.
The tool does not identify arbitrary compression algorithms or reconstruct
game semantics automatically.

## Original Structure Lab

1. Studio → Game Structure Analyzer → Original Structure Lab. This opens a new
   project containing four authored VGA tiles. Save your current project first.
2. Record 12 NONE frames starting at reset with RAM range $0300–$04FF.
   The original 6502 loader decodes two levels into $0300, then copies their
   object records into $0400. The second map is also drawn on the PPU.
3. The report retains 177 actual PRG operand reads, 399 RAM writes and seven
   contiguous read regions. Two interleaved little-endian pointer-table
   candidates are found at physical PRG offsets $001000 and $001010.
   Four pointer targets: $001100, $001200, $001300, $001400.
4. Enter width 16, height 12, RAM buffer $0300. Click Find hypotheses.
   Try the RLE count,value + 00 candidate at $001100 (61 bytes) and
   $001200 (59 bytes). Both expand to exactly 192 IDs and match all
   192 sequential RAM writes in their respective run. The RLE variant
   without the required terminator also decodes the same cells; the trace
   alone does not prove a unique format.
5. Try an incorrect RAM address or edit the decoded format. A valid-looking
   map without a complete write match is only a hypothesis.
6. Map source IDs 0–3 to the corresponding authored VGA tiles
   (0=0, 1=1, 2=2, 3=3). Mark only ID 1 as solid. Add the map to the
   current project; it becomes an ordinary editable 16×12 VGA level.
7. For object records choose $001300 or $001400, width 3, count 0
   (first byte FF terminator). Indices X=0, Y=1, type=2. Verify against
   RAM $0400: respectively 6/6 and 9/9 record bytes. The meaning and
   units of these fields are manually supplied, not inferred.
8. Save the project and export ordinary tiles/levels/palette .h files.
   Export recovered_structures.h separately for raw decoded source IDs
   and records. Set up gameplay, object associations, start/exit and
   physics in Game Engine Pro before exporting a native project.

## Instrumentation

A new emulation session starts from RESET, recording only the effective
operand read of a selected set of read-only 6502 instructions (load,
arithmetic, compare, logical operations, BIT, LAX/LAS), not their instruction
fetches, dummy reads, RMW operations, interrupts or DMA. An interrupted
instruction is discarded from the PRG read trace. Reads are attributed
to physical PRG only when the known mapped offset matches the real byte.
The CPU address, reader PC, physical reader offset, addressing mode,
frame and bank layout are retained. Unknown physical attribution stays
unknown; specialized mapper mapping is not automatically decoded.
RAM write observations are actual bus writes (including mirrored addresses
and possible RMW writes) in the selected 2 KiB internal RAM range.
These hooks do not add extra bus reads, and the input ROM is not changed.

Consecutive physical offsets with observations are grouped into regions.
The pointer-table heuristic finds neighboring low/high bytes read in one
bank layout whose little-endian CPU target was also read in that layout.
Consecutive 2-byte entries are grouped. Accidental numeric coincidences
are possible; split low/high tables and bank-specific pointer formats
are not reconstructed. CPU relative versus physical PRG offsets matter:
a UxROM regression verifies that two reads of CPU $8000 are recorded at
different physical offsets after bank switching.

## Decoders

- Raw: one unsigned byte per cell in row-major order.
- RLE count,value: repeat the second byte count times. Count zero before
  the expected size or over-expansion is rejected.
- RLE count,value + 00: additionally requires a single zero count byte
  immediately after the exact expected output.
- RLE value,count: reverse the pair fields.
- Fixed record tables: 3–8 bytes per record, 1–64 records or first byte
  FF terminator when count=0. Choose separate X/Y/type field indices.
  Raw record bytes are preserved; no ID-to-role or coordinate-unit inference.

The bounded format search tests up to 64 observed region starts / pointer
targets, prioritizing pointer targets. It ranks candidate format/map
combinations by complete exact RAM matches, matched bytes and read coverage.
The chosen dimensions and contiguous internal RAM destination must be
known or hypothesized by the author. Up to 32 ranked results are displayed.

Verification compares each byte and address in an observed consecutive
write sequence starting at the buffer address; writes outside that range
are ignored, a gap or new start terminates the attempt. It reports
the best attempted sequence and number of exact matches. This confirms
an observed output, not a unique causal relationship between the region
and the writes. Interleaved, banked, streamed, PPU-only, or nonlinear
decompression may not match even if the hypothesis is correct.

## Bounds and exports

- 180 input frames from reset; porting scripts longer than the limit must
  be shortened. Up to 50,000 PRG reads, 50,000 RAM writes, 256 distinct
  bank contexts and 256 table candidates, with reported losses.
- Maps up to 128×128; contiguous RAM verification requires output within
  $0000–$07FF. Only existing VGA tile IDs can be mapped, explicitly.
- JSON evidence contains ROM SHA-256, physical offsets, observed bytes,
  selected decodings and verification; no complete ROM is included.
- Header arrays preserve source numeric IDs. Existing project headers store
  mapped VGA IDs and chosen collision bits. Objects remain a record table,
  not executable object rules. Use only authorized assets.
- Real device compilation, gameplay parity, general-purpose compression
  inference and full reverse engineering are future work.

See also [NESdev CPU addressing modes](https://www.nesdev.org/wiki/CPU_addressing_modes),
[NESdev Mapper](https://www.nesdev.org/wiki/Mapper), and
[Level Recovery Pro](level-recovery-v016.md).
