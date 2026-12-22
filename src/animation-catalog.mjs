/* Multi-recording animation evidence for original/authorized ROMs. MIT. */
export const MAX_RECORDINGS = 8;
export const MAX_CATALOG_POSES = 256;
const TRANSPARENT = 32;

function check(condition, message) {
    if (!condition) throw Error(message);
}

function canonicalCycle(ids) {
    // Match visual cycles even when recordings start at different phases.
    // Do not reverse direction or merge time measurements.
    return ids.map((_, i) => ids.slice(i).concat(ids.slice(0, i)).join(','))
        .sort()[0];
}

function groupsFor(recordings) {
    const groups = new Map();
    for (const recording of recordings) {
        if (!recording.cycle) continue;
        const key = canonicalCycle(recording.cycle.poseIds);
        if (!groups.has(key)) {
            groups.set(key, {poseIds: key.split(',').map(Number), recordings: []});
        }
        groups.get(key).recordings.push(recording.id);
    }
    return [...groups.values()];
}

// Coordinates are relative to the author-selected anchor. Grow one shared
// transparent rectangle, without stretching, cropping or changing old IDs.
function normalize(pose, oldAnchor, rect) {
    const p = Array(rect.w * rect.h).fill(TRANSPARENT);
    const dx = rect.anchor.x - oldAnchor.x;
    const dy = rect.anchor.y - oldAnchor.y;
    for (let y = 0; y < pose.h; y++) {
        for (let x = 0; x < pose.w; x++) {
            p[(y + dy) * rect.w + x + dx] = pose.p[y * pose.w + x];
        }
    }
    return {w: rect.w, h: rect.h, p, colors: pose.colors.slice()};
}

function visualKey(pose) {
    return pose.p.map(value => value === TRANSPARENT ? 'T' :
        pose.colors[value].toLowerCase()).join(',');
}

function recordingKey(clip) {
    return JSON.stringify([clip.warmup, clip.segments, clip.trackIds]);
}

export function addAnimationRecording(catalog, clip, name) {
    check(clip?.schema === 'nes-vga-metasprite-v1' &&
        /^[0-9a-f]{64}$/.test(clip.romSha256), 'Сначала соберите персонажа из записи ROM');
    check(typeof name === 'string' && name.trim().length > 0 && name.trim().length <= 64,
        'Название записи: 1–64 символа');
    check(!catalog || (catalog.romSha256 === clip.romSha256 &&
        catalog.mapper === clip.mapper), 'Другая ROM или mapper. Создайте новый каталог.');
    const previous = catalog?.recordings ?? [];
    check(previous.length < MAX_RECORDINGS, 'Лимит 8 записей');
    const key = recordingKey(clip);
    check(!previous.some(recording => recording.key === key),
        'Этот сценарий, прогрев и выбор треков уже добавлен');

    const ax = Math.max(catalog?.anchor.x ?? 0, clip.anchor.x);
    const ay = Math.max(catalog?.anchor.y ?? 0, clip.anchor.y);
    const right = Math.max(catalog ? catalog.w - catalog.anchor.x : 0, clip.w - clip.anchor.x);
    const bottom = Math.max(catalog ? catalog.h - catalog.anchor.y : 0, clip.h - clip.anchor.y);
    const rect = {w: ax + right, h: ay + bottom, anchor: {x: ax, y: ay}};
    check(rect.w <= 64 && rect.h <= 64, 'Общая рамка каталога превышает 64×64');

    const poses = (catalog?.poses ?? []).map(pose => ({
        ...normalize(pose, catalog.anchor, rect),
        id: pose.id, sources: pose.sources.map(source => ({...source}))
    }));
    const known = new Map(poses.map(pose => [visualKey(pose), pose.id]));
    const map = [];
    const recordingId = previous.length;
    for (const pose of clip.poses) {
        const image = normalize(pose, clip.anchor, rect);
        const visual = visualKey(image);
        let id = known.get(visual);
        if (id === undefined) {
            check(poses.length < MAX_CATALOG_POSES, 'Лимит 256 поз общего каталога');
            id = poses.length;
            poses.push({...image, id, sources: []});
            known.set(visual, id);
        }
        map[pose.id] = id;
        poses[id].sources.push({recording: recordingId, localPose: pose.id});
    }
    const cycle = clip.cycle ? {
        ...clip.cycle, poseIds: clip.cycle.poseIds.map(id => map[id]),
        durations: clip.cycle.durations.map(phase => phase.slice())
    } : null;
    const recording = {
        id: recordingId, key, name: name.trim(), source: clip.source,
        warmup: clip.warmup, segments: clip.segments.map(segment => ({...segment})),
        trackIds: clip.trackIds.slice(), slots: clip.slots.slice(),
        first: clip.first, last: clip.last,
        originalFrame: {w: clip.w, h: clip.h, anchor: {...clip.anchor}},
        localPoseIds: map,
        runs: clip.runs.map(run => ({...run, pose: map[run.pose]})),
        observations: clip.observations.map(observation => ({
            ...observation, pose: map[observation.pose],
            parts: observation.parts.map(part => ({...part}))
        })),
        cycle
    };
    const recordings = [...previous, recording];
    return {
        schema: 'nes-vga-animation-catalog-v1',
        romSha256: clip.romSha256, mapper: clip.mapper, ...rect,
        poses, recordings, cycleGroups: groupsFor(recordings),
        limitations: [
            'The author confirms identity and anchor separately for every recording.',
            'No sequences are concatenated across runs; time measurements remain separate.',
            'Cycle groups match visual order up to rotation, not behavior or speed.',
            'No ROM included. In-memory catalog; export before changing ROM or closing page.'
        ]
    };
}
