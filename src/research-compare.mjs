/* MIT — compare observations from two deterministic NES capture runs.
 * Differences are evidence, not proof of the purpose of a RAM address.
 */
const RAM_SIZE = 2048;
const OAM_SIZE = 256;
const MAX_FRAMES = 360;
const requireValue = (ok, message) => {
    if (!ok) throw Error(message);
};
const byte = value => Number.isInteger(value) && value >= 0 && value <= 255;
const equal = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function validateCapture(report) {
    requireValue(report?.schema === 'nes-vga-recovery-v1', 'Нужна запись Recovery v1.');
    requireValue(/^[a-f0-9]{64}$/.test(report.romSha256), 'Некорректный SHA-256 ROM.');
    requireValue(Number.isInteger(report.warmup) && report.warmup >= 0 && report.warmup <= 300,
        'Некорректный прогрев.');
    requireValue(Array.isArray(report.frames) && report.frames.length >= 2 &&
        report.frames.length <= MAX_FRAMES + 1, 'Некорректное число кадров.');
    for (const [i, frame] of report.frames.entries()) {
        requireValue(frame?.frame === i && byte(frame.mask) &&
            Array.isArray(frame.ram) && frame.ram.length === RAM_SIZE && frame.ram.every(byte) &&
            Array.isArray(frame.oam) && frame.oam.length === OAM_SIZE && frame.oam.every(byte),
            'Некорректный отсчёт кадра ' + i);
    }
}

function writer(frame, address) {
    const change = frame.changes?.find(c => c.address === address);
    if (!change) return null;
    const valid = (v, max) => Number.isSafeInteger(v) && v >= 0 && v <= max;
    return {
        pc: valid(change.pc, 65535) ? change.pc : null,
        prg: valid(change.prg, Number.MAX_SAFE_INTEGER) ? change.prg : null
    };
}

export function compareRecovery(reference, experiment) {
    validateCapture(reference);
    validateCapture(experiment);
    requireValue(reference.romSha256 === experiment.romSha256 &&
        reference.mapper === experiment.mapper, 'Разные ROM или mapper.');
    requireValue(reference.warmup === experiment.warmup &&
        reference.frames.length === experiment.frames.length, 'Нужны одинаковый прогрев и длина.');
    const a = reference.frames, b = experiment.frames;
    requireValue(equal(a[0].ram, b[0].ram) && equal(a[0].oam, b[0].oam),
        'Начальные RAM/OAM различаются. Сравнение остановлено.');

    const firstInputDifference = a.findIndex((f, i) => f.mask !== b[i].mask);
    const ram = [];
    let sharedChanging = 0, unchanged = 0;
    for (let address = 0; address < RAM_SIZE; address++) {
        let first = -1, last = -1, different = 0, changing = false;
        for (let i = 1; i < a.length; i++) {
            const av = a[i].ram[address], bv = b[i].ram[address];
            changing ||= av !== a[i - 1].ram[address] || bv !== b[i - 1].ram[address];
            if (av === bv) continue;
            if (first < 0) first = i;
            last = i;
            different++;
        }
        if (!different) {
            if (changing) sharedChanging++;
            else unchanged++;
            continue;
        }
        ram.push({address, first, last, different,
            referenceValue: a[first].ram[address], experimentValue: b[first].ram[address],
            referenceWriter: writer(a[first], address),
            experimentWriter: writer(b[first], address)});
    }

    const oam = [];
    for (let slot = 0; slot < 64; slot++) {
        let first = -1, last = -1, different = 0;
        const start = slot * 4;
        for (let i = 1; i < a.length; i++) {
            let mismatch = false;
            for (let j = start; j < start + 4; j++) mismatch ||= a[i].oam[j] !== b[i].oam[j];
            if (!mismatch) continue;
            if (first < 0) first = i;
            last = i;
            different++;
        }
        if (different) oam.push({slot, first, last, different,
            referenceBytes: a[first].oam.slice(start, start + 4),
            experimentBytes: b[first].oam.slice(start, start + 4)});
    }

    ram.sort((x, y) => x.first - y.first || y.different - x.different || x.address - y.address);
    return {
        schema: 'nes-vga-research-comparison-v1',
        romSha256: experiment.romSha256,
        mapper: experiment.mapper,
        warmup: experiment.warmup,
        frames: a.length - 1,
        referenceInput: a.slice(1).map(f => f.mask),
        experimentInput: b.slice(1).map(f => f.mask),
        firstInputDifference: firstInputDifference < 0 ? null : firstInputDifference,
        counts: {different: ram.length, sharedChanging, unchanged},
        ram, oam,
        limitations: [
            'Frame-boundary samples only; intermediate effects may be missed.',
            'Equal initial RAM/OAM does not prove equality of all emulator state.',
            'Divergence does not prove causation or semantic meaning. OAM slots are not object identities.',
            'Writer is last observed writer in the first differing frame, not necessarily causal.'
        ]
    };
}
