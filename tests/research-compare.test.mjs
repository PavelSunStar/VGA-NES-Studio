import assert from 'node:assert/strict';
import {compareRecovery} from '../src/research-compare.mjs';

function capture(masks, change) {
    const frames = [0, ...masks].map((mask, frame) => {
        const ram = Array(2048).fill(0);
        const oam = Array(256).fill(0);
        ram[0x25] = frame; // autonomous timer
        const changes = [];
        if (change && frame >= 2) {
            ram[0x20] = frame;
            oam[3] = frame;
            changes.push({address: 0x20, pc: 0xc123, prg: 0x123});
        }
        return {frame, mask, ram, oam, changes};
    });
    return {schema: 'nes-vga-recovery-v1', romSha256: 'a'.repeat(64), mapper: 0, warmup: 8, frames};
}
const a = capture([0, 0, 0], false);
const b = capture([0, 2, 2], true);
const r = compareRecovery(a, b);
assert.deepEqual(r.counts, {different: 1, sharedChanging: 1, unchanged: 2046});
assert.equal(r.firstInputDifference, 2);
assert.deepEqual(r.ram, [{address: 0x20, first: 2, last: 3, different: 2,
    referenceValue: 0, experimentValue: 2, referenceWriter: null,
    experimentWriter: {pc: 0xc123, prg: 0x123}}]);
assert.deepEqual(r.oam, [{slot: 0, first: 2, last: 3, different: 2,
    referenceBytes: [0,0,0,0], experimentBytes: [0,0,0,2]}]);
assert.equal(compareRecovery(a, structuredClone(a)).firstInputDifference, null);
assert.equal(compareRecovery(a, structuredClone(a)).counts.different, 0);
for (const mutate of [
    x => x.romSha256 = 'b'.repeat(64),
    x => x.mapper = 1,
    x => x.warmup++,
    x => x.frames.pop(),
    x => x.frames[0].ram[7] = 1,
    x => x.frames[0].oam[7] = 1,
    x => x.frames[2].ram[0] = 256,
    x => x.frames[2].frame = 9
]) {
    const bad = structuredClone(b); mutate(bad);
    assert.throws(() => compareRecovery(a, bad));
}
assert.deepEqual(b, capture([0,2,2], true));
console.log('PASS research comparison: SHA, baseline, RAM, OAM, writers, identical runs and malformed captures');
