/* Frame-boundary CHR observations, not physical mapper bank identities. MIT. */
export const MAX_PATTERNS = 4096;
const WINDOW_TILES = 64;
const TILE_BYTES = 16;

export function decodePattern(bytes) {
    return Array.from({length: 64}, (_, i) => {
        const shift = 7 - (i % 8);
        const y = Math.floor(i / 8);
        return ((bytes[y] >> shift) & 1) |
            (((bytes[y + 8] >> shift) & 1) << 1);
    });
}

export function createChrCatalog() {
    const patterns = [];
    const index = new Map();
    const windows = Array.from({length: 8}, (_, slot) => ({
        address: slot * 1024, spans: []
    }));
    const previous = Array(8).fill(null);
    const addresses = [];
    let samples = 0;
    let droppedObservations = 0;

    function reference(id, role, frame, snapshot, palette) {
        if (id === null) return;
        const entry = patterns[id];
        const counter = role + 'Frames';
        if (entry[role]?.last === frame) return;
        entry[counter]++;
        if (!entry[role]) {
            entry[role] = {
                first: frame, last: frame, palette,
                colors: snapshot.colors.slice(palette * 4, palette * 4 + 4)
            };
        } else {
            entry[role].last = frame;
        }
    }

    function observe(snapshot, frame, {background, sprites}) {
        if (frame !== samples || samples >= 361 || snapshot.patterns.length !== 8192) {
            throw Error('CHR catalog: expected sequential frame and 8 KiB PPU cache');
        }
        samples++;
        const ids = [];
        for (let tile = 0; tile < 512; tile++) {
            const bytes = snapshot.patterns.slice(tile * TILE_BYTES, (tile + 1) * TILE_BYTES);
            const key = String.fromCharCode(...bytes);
            let id = index.get(key);
            if (id === undefined) {
                if (patterns.length === MAX_PATTERNS) {
                    ids.push(null);
                    droppedObservations++;
                    continue;
                }
                id = patterns.length;
                index.set(key, id);
                patterns.push({
                    id, bytes: Array.from(bytes), first: frame, last: frame,
                    frames: 0, backgroundFrames: 0, spriteFrames: 0,
                    background: null, sprite: null
                });
                addresses.push(new Set());
            }
            const entry = patterns[id];
            if (entry.frames === 0 || entry.last !== frame) entry.frames++;
            entry.last = frame;
            addresses[id].add(tile * TILE_BYTES);
            ids.push(id);
        }

        // All four logical nametables, not a visibility test. Mirrored pages
        // may refer to the same physical RAM. Attribute bytes select colors.
        if (background) {
            for (const table of snapshot.tables) {
                for (let y = 0; y < 30; y++) {
                    for (let x = 0; x < 32; x++) {
                        const tile = snapshot.bgTable * 256 + table[y * 32 + x];
                        const attr = table[960 + (y >> 2) * 8 + (x >> 2)];
                        const palette = (attr >> (((y & 2) << 1) | (x & 2))) & 3;
                        reference(ids[tile], 'background', frame, snapshot, palette);
                    }
                }
            }
        }

        // OAM 8x16 selects the pattern table through the tile's low bit.
        // Flips change display order, not the underlying referenced bytes.
        if (sprites) {
            for (let slot = 0; slot < 64; slot++) {
                const [y, tile, attr] = snapshot.oam.slice(slot * 4, slot * 4 + 3);
                if (y >= 239) continue;
                const palette = 4 + (attr & 3);
                const base = snapshot.spriteHeight === 16
                    ? (tile & 1) * 256 + (tile & 254)
                    : snapshot.spriteTable * 256 + tile;
                reference(ids[base], 'sprite', frame, snapshot, palette);
                if (snapshot.spriteHeight === 16) {
                    reference(ids[base + 1], 'sprite', frame, snapshot, palette);
                }
            }
        }

        // Exact bytes are compared even if some pattern IDs were dropped.
        // A span is a consecutive run with identical cached 1 KiB contents.
        for (let slot = 0; slot < windows.length; slot++) {
            const bytes = snapshot.patterns.slice(slot * 1024, (slot + 1) * 1024);
            const key = String.fromCharCode(...bytes);
            const spans = windows[slot].spans;
            if (previous[slot] === key) {
                spans.at(-1).last = frame;
            } else {
                spans.push({
                    first: frame, last: frame,
                    patternIds: ids.slice(slot * WINDOW_TILES, (slot + 1) * WINDOW_TILES)
                });
                previous[slot] = key;
            }
        }
    }

    function report() {
        return {
            schema: 'nes-vga-chr-catalog-v1',
            samples, maxPatterns: MAX_PATTERNS, droppedObservations,
            patterns: patterns.map((entry, id) => ({
                ...entry, addresses: [...addresses[id]].sort((a, b) => a - b)
            })),
            windows,
            limitations: [
                'Cached PPU addresses, not physical ROM offsets or mapper bank numbers.',
                'Frame-boundary samples miss intermediate changes and raster effects.',
                'Nametable and non-hidden OAM references are not proof of on-screen visibility.',
                'First observed palette per role is an example, not every palette variant.',
                'Null pattern IDs indicate catalog capacity loss; window transitions remain byte-exact.'
            ]
        };
    }

    return {observe, report};
}

// Import raw, unflipped pixels with the first observed role palette.
// A background tile remains opaque; sprite color zero is transparent.
export function patternImage(entry, role) {
    const sample = entry?.[role];
    if (!['background', 'sprite'].includes(role) || !sample ||
        sample.colors.length !== 4) {
        throw Error('Нет наблюдавшейся палитры для этой роли');
    }
    const p = decodePattern(entry.bytes).map(v => role === 'sprite' && v === 0 ? 32 : v);
    return {image: {w: 8, h: 8, p}, colors: sample.colors};
}
