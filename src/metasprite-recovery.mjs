/* Assemble user-confirmed OAM tracks from the same recovery recording.
 * This is a geometric hypothesis, not a reconstruction of game semantics.
 * MIT.
 */
export const MAX_PARTS = 8;
export const MAX_POSES = 128;
const TRANSPARENT = 32;

function requireThat(condition, message) {
    if (!condition) throw Error(message);
}

// Find adjacent repeats among complete, consecutive pose runs. Exclude both
// recording boundaries: their real duration is unknown.
export function findPoseCycle(runs) {
    const complete = runs.slice(1, -1);
    let best = null;
    for (let start = 0; start < complete.length; start++) {
        for (let period = 2; period <= 8 && start + period * 2 <= complete.length; period++) {
            const ids = complete.slice(start, start + period).map(run => run.pose);
            if (new Set(ids).size < 2) continue;
            let repetitions = 1;
            while (start + (repetitions + 1) * period <= complete.length &&
                ids.every((id, i) => complete[start + repetitions * period + i].pose === id)) {
                repetitions++;
            }
            if (repetitions < 2) continue;
            const coverage = period * repetitions;
            if (best && (coverage < best.coverage ||
                (coverage === best.coverage && period >= best.poseIds.length))) continue;
            const durations = ids.map((_, phase) => Array.from({length: repetitions}, (_, repeat) =>
                complete[start + repeat * period + phase].frames));
            const all = durations.flat();
            best = {
                poseIds: ids, durations, repetitions, coverage,
                first: complete[start].first,
                last: complete[start + coverage - 1].last,
                uniformFrames: all.every(n => n === all[0]) ? all[0] : null
            };
        }
    }
    return best;
}

function readSample(track, frame, report) {
    const sample = track.samples[frame - track.start];
    const art = report.arts[sample?.art];
    requireThat(sample && sample.frame === frame && art && sample.art !== null,
        'Есть пропущенный кадр или недоступная графика. Выберите другие треки.');
    requireThat(art.w === 8 && [8, 16].includes(art.h) && art.p.length === art.w * art.h,
        'Некорректный аппаратный спрайт');
    return {sample, art};
}

export function assembleMetasprite(report, trackIds) {
    requireThat(report && Array.isArray(trackIds) && trackIds.length >= 2 &&
        trackIds.length <= MAX_PARTS && new Set(trackIds).size === trackIds.length &&
        trackIds.every(id => Number.isInteger(id) && report.tracks[id]?.id === id),
        'Выберите 2–8 разных существующих треков');
    const tracks = trackIds.map(id => report.tracks[id]);
    requireThat(new Set(tracks.map(track => track.slot)).size === tracks.length,
        'Нельзя объединять разные треки одного OAM-слота');
    const first = Math.max(...tracks.map(track => track.start));
    const last = Math.min(...tracks.map(track => track.end));
    requireThat(last >= first && last - first < 361, 'Нет общей последовательности кадров');

    // Keep a single anchor and bounding rectangle for the whole clip. Never
    // crop each pose separately: that would make the sprite jump on playback.
    let left = 0, top = 0, right = 0, bottom = 0;
    const samples = [];
    for (let frame = first; frame <= last; frame++) {
        const parts = tracks.map(track => readSample(track, frame, report));
        const anchor = parts[0].sample;
        const placed = parts.map(({sample, art}, i) => {
            const dx = sample.x - anchor.x;
            const dy = sample.y - anchor.y;
            left = Math.min(left, dx);
            top = Math.min(top, dy);
            right = Math.max(right, dx + art.w);
            bottom = Math.max(bottom, dy + art.h);
            return {track: trackIds[i], slot: tracks[i].slot, dx, dy,
                artId: sample.art, art};
        });
        samples.push({frame, placed});
    }
    const w = right - left, h = bottom - top;
    requireThat(w >= 1 && h >= 1 && w <= 64 && h <= 64,
        'Общая рамка должна помещаться в 64×64. Проверьте состав персонажа.');

    const poses = [], runs = [], observations = [];
    const known = new Map();
    for (const {frame, placed} of samples) {
        const pixels = Array(w * h).fill(null);
        // Higher OAM indices are painted first. Lower indices win against
        // other selected sprites wherever the lower sprite is opaque.
        // Ignore the background, screen clipping and hardware sprite limit.
        for (const part of [...placed].sort((a, b) => b.slot - a.slot)) {
            const {art, dx, dy} = part;
            for (let y = 0; y < art.h; y++) {
                for (let x = 0; x < art.w; x++) {
                    const value = art.p[y * art.w + x];
                    if (value === TRANSPARENT) continue;
                    const color = art.colors[value];
                    requireThat(typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color),
                        'Некорректный цвет аппаратного спрайта');
                    pixels[(dy - top + y) * w + dx - left + x] = color.toLowerCase();
                }
            }
        }
        // Deduplicate by final visible RGB and transparency, not by OAM IDs.
        const key = pixels.map(color => color ?? 'T').join(',');
        let pose = known.get(key);
        if (pose === undefined) {
            requireThat(poses.length < MAX_POSES,
                'Лимит 128 поз. Сократите запись или число частей.');
            const colors = [...new Set(pixels.filter(color => color !== null))].sort();
            requireThat(colors.length <= TRANSPARENT, 'Слишком много цветов в составном спрайте');
            const palette = new Map(colors.map((color, i) => [color, i]));
            pose = poses.length;
            poses.push({id: pose, w, h, colors,
                p: pixels.map(color => color === null ? TRANSPARENT : palette.get(color))});
            known.set(key, pose);
        }
        const previous = runs.at(-1);
        if (previous?.pose === pose) {
            previous.last = frame;
            previous.frames++;
        } else {
            runs.push({pose, first: frame, last: frame, frames: 1});
        }
        observations.push({frame, pose, parts: placed.map(({track,slot,dx,dy,artId}) =>
            ({track,slot,dx,dy,artId}))});
    }
    runs[0].partialStart = true;
    runs.at(-1).partialEnd = true;
    return {
        schema: 'nes-vga-metasprite-v1',
        romSha256: report.romSha256, mapper: report.mapper,
        source: report.source, warmup: report.warmup, segments: report.segments,
        trackIds: [...trackIds], slots: tracks.map(track => track.slot),
        first, last, w, h, anchor: {x: 0 - left, y: 0 - top},
        poses, runs, observations, cycle: findPoseCycle(runs),
        limitations: [
            'User-selected OAM tracks, not a proven game object.',
            'Only the common observed interval; no hidden or missing parts guessed.',
            'Own transparent canvas; background priority, clipping and sprite-per-line limit ignored.',
            'Durations are recorded in observed NES frames; boundary runs may be partial.',
            'No original ROM included; observed graphics only. Single recording.'
        ]
    };
}

// Import the pose sequence atomically. Duplicate poses are kept in cycle order
// so the existing contiguous sprite ranges can reference them directly.
export function importMetasprite(project, clip, ids, G, S) {
    requireThat(Array.isArray(ids) && ids.length >= 1 && ids.length <= 8 &&
        project.sprites.length + ids.length <= 256, 'Лимит 8 кадров / 256 спрайтов');
    const temp = {...project, palette: project.palette.slice(), sprites: project.sprites.slice()};
    const first = temp.sprites.length;
    for (const id of ids) {
        const pose = clip.poses[id];
        requireThat(Number.isInteger(id) && pose?.id === id, 'Неизвестная поза');
        G.importSprite(temp, {colors: pose.colors}, {w: pose.w, h: pose.h, p: pose.p});
    }
    S.validate(temp);
    project.palette = temp.palette;
    project.sprites = temp.sprites;
    return {first, count: ids.length};
}

// Materialize one explicitly selected measured repetition as an editable clip.
// NES observations remain in the research report; milliseconds use nominal 60 Hz.
export function importTimedCycle(project, catalog, recording, repeat, G, S) {
    const cycle = recording?.cycle;
    requireThat(cycle && Number.isInteger(repeat) && repeat >= 0 && repeat < cycle.repetitions,
        'Выберите измеренный повтор');
    const temp = {...project, palette: project.palette.slice(), sprites: project.sprites.slice(),
        spriteClips: [...(project.spriteClips || [])]};
    const result = importMetasprite(temp, catalog, cycle.poseIds, G, S);
    const base = recording.name.trim().slice(0, 40);
    let name = base, suffix = 2;
    while (temp.spriteClips.some(clip => clip.name.toLowerCase() === name.toLowerCase())) {
        name = base + ' ' + suffix++;
    }
    const frames = cycle.durations.map((phase,i) => ({
        sprite: result.first + i,
        durationMs: Math.max(1, Math.round(phase[repeat] * 1000 / 60))
    }));
    temp.spriteClips.push({name,mode:'loop',frames});
    S.validate(temp);
    project.palette = temp.palette;
    project.sprites = temp.sprites;
    project.spriteClips = temp.spriteClips;
    return {...result, name};
}
