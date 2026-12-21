import {decodePattern, patternImage} from './chr-catalog.mjs?v=1';

export function mountChrCatalog({getReport, getProject, G, download, onImport, say}) {
    const $ = id => document.getElementById(id);
    const el = (tag, text) => {
        const node = document.createElement(tag);
        if (text !== undefined) node.textContent = String(text);
        return node;
    };
    const hex = n => '$' + n.toString(16).toUpperCase().padStart(4, '0');
    const catalog = () => getReport()?.chrCatalog;
    let page = 0;
    let selected = null;

    function preview() {
        const entry = catalog()?.patterns[selected];
        const canvas = $('recChrPreview');
        const ctx = canvas.getContext('2d');
        canvas.width = canvas.height = 8;
        const role = $('recChrRole').value;
        const sample = entry?.[role];
        const colors = sample?.colors ?? ['#18232e', '#687988', '#b4c1ce', '#ffffff'];
        const pixels = entry ? decodePattern(entry.bytes) : Array(64).fill(0);
        pixels.forEach((v, i) => {
            ctx.fillStyle = role === 'sprite' && sample && v === 0
                ? ((i + (i >> 3)) & 1 ? '#293746' : '#18232e')
                : colors[v];
            ctx.fillRect(i % 8, i >> 3, 1, 1);
        });
        $('recChrInfo').textContent = entry
            ? '#' + entry.id + ' · PPU: ' + entry.addresses.slice(0, 12).map(hex).join(', ') +
                (entry.addresses.length > 12 ? ' … (' + entry.addresses.length + ')' : '') +
                ' · 16 байт: ' + entry.bytes.map(v => v.toString(16).padStart(2, '0')).join(' ') +
                (sample ? ' · палитра ' + sample.palette + ', кадр ' + sample.first : ' · индексы 0–3')
            : 'Нет тайлов в этом фильтре';
        $('recChrImport').disabled = !sample;
    }

    function choose(entry) {
        selected = entry?.id ?? null;
        const roles = [['raw', 'Индексы 0–3']];
        if (entry?.background) roles.push(['background', 'Палитра фона']);
        if (entry?.sprite) roles.push(['sprite', 'Палитра спрайта']);
        const select = $('recChrRole');
        select.replaceChildren(...roles.map(([value, name]) => {
            const option = el('option', name);
            option.value = value;
            return option;
        }));
        select.value = roles.at(-1)[0];
        preview();
    }

    function rows() {
        const c = catalog();
        if (!c) return;
        const filter = $('recChrFilter').value;
        const entries = c.patterns.filter(p =>
            filter === 'background' ? p.backgroundFrames :
            filter === 'sprite' ? p.spriteFrames :
            filter === 'unused' ? !p.backgroundFrames && !p.spriteFrames : true);
        page = Math.max(0, Math.min(page, Math.ceil(entries.length / 32) - 1));
        const visible = entries.slice(page * 32, page * 32 + 32);
        $('recChrRows').replaceChildren(...visible.map(p => {
            const row = el('tr');
            const button = el('button', '#' + p.id);
            button.onclick = () => choose(p);
            const first = el('td');
            first.append(button);
            row.append(first, ...[p.first + '–' + p.last, p.frames,
                p.backgroundFrames, p.spriteFrames, p.addresses.length].map(v => el('td', v)));
            return row;
        }));
        $('recChrPage').textContent = visible.length
            ? (page * 32 + 1) + '–' + (page * 32 + visible.length) + ' / ' + entries.length
            : 'Нет результатов';
        $('recChrPrev').disabled = page === 0;
        $('recChrNext').disabled = (page + 1) * 32 >= entries.length;
        choose(visible[0]);
    }

    function windows(frame) {
        const c = catalog();
        if (!c) return;
        $('recChrWindowFrame').textContent = 'Кадр ' + frame + ' (ползунок инспектора кадров ниже)';
        $('recChrWindows').replaceChildren(...c.windows.map(w => {
            const span = w.spans.find(s => s.first <= frame && frame <= s.last);
            const row = el('tr');
            row.append(...[hex(w.address) + '–' + hex(w.address + 1023),
                w.spans.length - 1, span ? span.first + '–' + span.last : '—',
                span ? new Set(span.patternIds.filter(id => id !== null)).size : '—'
            ].map(v => el('td', v)));
            return row;
        }));
    }

    function render() {
        const c = catalog();
        if (!c) return;
        page = 0;
        $('recChrSummary').textContent = c.patterns.length + ' уникальных тайлов · ' + c.samples +
            ' отсчётов · ' + c.windows.reduce((sum, w) => sum + w.spans.length - 1, 0) +
            ' изменений окон' + (c.droppedObservations ? ' · пропущено отсчётов: ' + c.droppedObservations : '');
        rows();
        windows(0);
    }

    $('recChrFilter').onchange = () => { page = 0; rows(); };
    $('recChrPrev').onclick = () => { page--; rows(); };
    $('recChrNext').onclick = () => { page++; rows(); };
    $('recChrRole').onchange = preview;
    $('recChrExport').onclick = () => {
        const r = getReport();
        if (r) download('nes-chr-catalog.json', JSON.stringify({
            ...r.chrCatalog, romSha256: r.romSha256, mapper: r.mapper,
            warmup: r.warmup, segments: r.segments, source: r.source
        }), 'application/json');
    };
    $('recChrImport').onclick = () => {
        try {
            const {image, colors} = patternImage(catalog()?.patterns[selected], $('recChrRole').value);
            const first = G.importSprite(getProject(), {colors}, image);
            onImport({first, count: 1});
            say('CHR 8×8 добавлен как редактируемый спрайт Indexed8.');
        } catch (error) {
            say(error.message, true);
        }
    };
    return {render, windows};
}
