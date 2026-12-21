/* MIT — combine observed maps, never infer unobserved background or object identity. */
const MAP_LIMIT = 128;
const ART_LIMIT = 512;
const SPRITE_LIMIT = 256;
const OBJECT_LIMIT = 4096;
export const MAX_RUNS = 8;

function requireValue(ok, message) {
    if (!ok) throw Error(message);
}

const key = (x, y) => x + ',' + y;
const color = value => String(value).toLowerCase();
const artKey = art => art.p.map(color).join(',');
const spriteKey = art => art.w + 'x' + art.h + ':' +
    art.p.map(v => v === 32 ? 'T' : color(art.colors[v])).join(',');

function runInfo(report, id) {
    return {
        id, segments: structuredClone(report.segments), stride: report.stride,
        trajectory: structuredClone(report.trajectory), samples: report.samples,
        skipped: report.skipped, jumps: report.jumps, bankChanges: report.bankChanges,
        overflow: report.overflow, artOverflow: report.artOverflow,
        objectOverflow: report.objectOverflow
    };
}

function checkReport(report) {
    requireValue(report?.schema === 'nes-vga-level-recovery-v1' &&
        /^[a-f0-9]{64}$/.test(report.romSha256) &&
        /^[a-f0-9]{64}$/.test(report.anchorSha256), 'Нужна новая запись карты с контрольным снимком.');
    requireValue(Number.isInteger(report.x) && Number.isInteger(report.y) &&
        Number.isInteger(report.w) && Number.isInteger(report.h) &&
        report.w > 0 && report.h > 0 && report.w <= MAP_LIMIT && report.h <= MAP_LIMIT &&
        report.cells.length === report.w * report.h, 'Нет пригодной карты.');
}

// Only combines captures from the same reset/initial viewport; no heuristic registration.
export function mergeLevelReports(previous, incoming) {
    checkReport(previous);
    checkReport(incoming);
    requireValue(previous.romSha256 === incoming.romSha256 &&
        previous.mapper === incoming.mapper, 'Разные ROM или mapper.');
    for (const field of ['warmup','cameraMode','ramX','ramY','playerSlot','anchorSha256','anchorFrame']) {
        requireValue(previous[field] === incoming[field],
            'Несовместимый старт или настройки: ' + field + '. Начните новую карту.');
    }
    requireValue(!incoming.runs && incoming.placements.length === 0,
        'Добавляется только новая необработанная запись.');
    const runs = previous.runs ?? [runInfo(previous, 1)];
    requireValue(runs.length < MAX_RUNS, 'Лимит 8 записей на карту.');
    const run = runs.length + 1;
    const x = Math.min(previous.x, incoming.x), y = Math.min(previous.y, incoming.y);
    const w = Math.max(previous.x + previous.w, incoming.x + incoming.w) - x;
    const h = Math.max(previous.y + previous.h, incoming.y + incoming.h) - y;
    requireValue(w <= MAP_LIMIT && h <= MAP_LIMIT, 'Лимит карты 128×128; прежняя карта сохранена.');

    // Work on a copy: even on a capacity failure, neither report is modified.
    const out = structuredClone(previous);
    out.runs = [...structuredClone(runs), runInfo(incoming, run)];
    const artIndex = new Map(out.arts.map(a => [artKey(a), a.id]));
    const spriteIndex = new Map(out.sprites.map(a => [spriteKey(a), a.id]));
    function intern(items, index, input, fingerprint, limit) {
        return input.map(a => {
            const k = fingerprint(a);
            if (index.has(k)) return index.get(k);
            requireValue(items.length < limit, 'Лимит каталога ' + limit + '; прежняя карта сохранена.');
            const id = items.length;
            items.push({...structuredClone(a), id});
            index.set(k, id);
            return id;
        });
    }
    const artIds = intern(out.arts, artIndex, incoming.arts, artKey, ART_LIMIT);
    const spriteIds = intern(out.sprites, spriteIndex, incoming.sprites, spriteKey, SPRITE_LIMIT);
    const cells = new Map();
    for (const q of out.cells) {
        for (const v of q.variants) v.runs ??= [{run:1, count:v.count, last:v.last}];
        q.runEvidence ??= q.pass || q.blocked ? [{run:1, pass:q.pass, blocked:q.blocked}] : [];
        cells.set(key(q.x,q.y), q);
    }
    let newCells = 0, overlapCells = 0, conflicts = 0;
    for (const q of incoming.cells) {
        const k = key(q.x,q.y);
        let target = cells.get(k);
        if (!target) {
            target = {x:q.x,y:q.y,variants:[],pass:0,blocked:0,solid:0,selected:null,runEvidence:[]};
            cells.set(k,target);
        }
        const observed = target.variants.length > 0;
        const oldIds = new Set(target.variants.map(v => v.id));
        if (q.variants.length) {
            if (observed) {
                overlapCells++;
                if (q.variants.some(v => !oldIds.has(artIds[v.id]))) conflicts++;
            } else newCells++;
        }
        for (const v of q.variants) {
            const id = artIds[v.id];
            let dst = target.variants.find(z => z.id === id);
            if (!dst) {
                dst = {id,count:0,last:0,runs:[]};
                target.variants.push(dst);
            }
            dst.count += v.count;
            dst.last = v.last;
            dst.runs.push({run,count:v.count,last:v.last});
        }
        target.variants.sort((a,b) => b.count-a.count || a.id-b.id);
        // Keep explicit selections (including blank), manual collision and placements.
        // A previously unseen cell may acquire its first observed artwork.
        if (!observed && !target.manualSelection && target.selected === null && q.selected !== null)
            target.selected = artIds[q.selected];
        target.pass += q.pass;
        target.blocked += q.blocked;
        if (q.pass || q.blocked) target.runEvidence.push({run,pass:q.pass,blocked:q.blocked});
    }

    requireValue(out.objects.length + incoming.objects.length <= OBJECT_LIMIT,
        'Лимит OAM 4096; прежняя карта сохранена.');
    for (const o of out.objects) o.run ??= 1;
    for (const o of incoming.objects)
        out.objects.push({...structuredClone(o),id:out.objects.length,art:spriteIds[o.art],run});
    for (const p of out.placements) {
        // Placements use local cell coordinates, observations use world pixels.
        p.x += previous.x-x;
        p.y += previous.y-y;
    }
    Object.assign(out,{x,y,w,h,cells:Array.from({length:w*h},(_,i) => {
        const cx=x+i%w,cy=y+Math.floor(i/w);
        return cells.get(key(cx,cy)) ?? {x:cx,y:cy,variants:[],pass:0,blocked:0,solid:0,selected:null,runEvidence:[]};
    }),lastMerge:{run,newCells,overlapCells,conflicts}});
    for (const k of ['samples','skipped','jumps','bankChanges','overflow','artOverflow','objectOverflow'])
        out[k] = previous[k]+incoming[k];
    out.limitations = [...new Set([...out.limitations,
        'Multi-run alignment verifies the same initial cached PPU checkpoint, not semantic room identity. Repeated rooms or scrolling aliases may overlap. Frame numbers are local to each run.'])];
    return out;
}
