import {assembleMetasprite, importMetasprite} from './metasprite-recovery.mjs?v=1';

export function mountMetasprite({getReport, getProject, G, S, download, onImport, say}) {
    const $ = id => document.getElementById(id);
    const el = (tag, text) => {
        const node = document.createElement(tag);
        if (text !== undefined) node.textContent = String(text);
        return node;
    };
    let clip = null;

    function options(id, items) {
        const control = $(id);
        control.replaceChildren(...items.map(([value, name]) => {
            const option = el('option', name);
            option.value = String(value);
            return option;
        }));
        control.value = items.length ? String(items[0][0]) : '';
    }

    function clearClip() {
        clip = null;
        $('recMetaResult').hidden = true;
        $('recMetaExport').disabled = true;
        $('recMetaImportPose').disabled = true;
        $('recMetaImportCycle').disabled = true;
    }

    function reset() {
        clearClip();
        options('recMetaCandidate', []);
        $('recMetaTracks').value = '';
        $('recMetaBuild').disabled = true;
    }

    function chooseCandidate() {
        const report = getReport();
        const value = $('recMetaCandidate').value;
        const candidate = value === '' ? null : report?.groups[Number(value)];
        $('recMetaTracks').value = candidate?.tracks.join(', ') ?? '';
        clearClip();
    }

    function render() {
        reset();
        const report = getReport();
        if (!report) return;
        options('recMetaCandidate', report.groups.map((group, i) => [
            i, group.tracks.map(id => '#' + id + ' / OAM ' + report.tracks[id].slot).join(' + ') +
                ' · ' + group.aligned + '/' + group.samples + ' совпадений'
        ]));
        chooseCandidate();
        $('recMetaBuild').disabled = report.tracks.length < 2;
    }

    function draw(pose, canvas) {
        canvas.width = pose.w;
        canvas.height = pose.h;
        const ctx = canvas.getContext('2d');
        pose.p.forEach((value, i) => {
            const x = i % pose.w;
            const y = Math.floor(i / pose.w);
            ctx.fillStyle = value === 32
                ? ((x + y) & 1 ? '#293746' : '#18232e')
                : pose.colors[value];
            ctx.fillRect(x, y, 1, 1);
        });
    }

    function showRun() {
        if (!clip) return;
        const run = clip.runs[Number($('recMetaRun').value)];
        if (!run) return;
        const pose = clip.poses[run.pose];
        draw(pose, $('recMetaPreview'));
        $('recMetaRunInfo').textContent = 'Поза #' + run.pose + ' · кадры ' +
            run.first + '–' + run.last + ' · длительность наблюдения ' + run.frames +
            (run.partialStart || run.partialEnd ? ' · граница записи, возможна неполная длительность' : '');
        const observation = clip.observations[run.first - clip.first];
        $('recMetaParts').replaceChildren(...observation.parts.map(part => {
            const row = el('tr');
            row.append(...[part.track, part.slot, part.dx, part.dy, part.artId].map(v => el('td', v)));
            return row;
        }));
    }

    function showClip() {
        $('recMetaResult').hidden = false;
        $('recMetaSummary').textContent = clip.trackIds.length + ' части · ' +
            clip.w + '×' + clip.h + ' · ' + clip.poses.length + ' уникальных поз · ' +
            (clip.last - clip.first + 1) + ' общих отсчётов · якорь (' +
            clip.anchor.x + ', ' + clip.anchor.y + ')';
        options('recMetaRun', clip.runs.map((run, i) => [
            i, 'Поза #' + run.pose + ' · кадры ' + run.first + '–' + run.last
        ]));
        showRun();
        const cycle = clip.cycle;
        $('recMetaCycle').replaceChildren();
        if (cycle) {
            for (let i = 0; i < cycle.poseIds.length; i++) {
                const item = el('div');
                item.className = 'rec-pose';
                const canvas = el('canvas');
                canvas.className = 'rec-art-canvas';
                draw(clip.poses[cycle.poseIds[i]], canvas);
                item.append(canvas, el('small', cycle.durations[i].join(' / ') + ' кадр.'));
                $('recMetaCycle').append(item);
            }
        }
        $('recMetaCycleInfo').textContent = cycle
            ? cycle.repetitions + ' повторов · ' + cycle.poseIds.length + ' фаз · ' +
                'кадры ' + cycle.first + '–' + cycle.last +
                (cycle.uniformFrames === null ? ' · длительности различаются' :
                    ' · каждая фаза наблюдалась ' + cycle.uniformFrames + ' кадров')
            : 'Два полных повтора не найдены. Можно импортировать отдельную позу.';
        $('recMetaImportCycle').disabled = !cycle;
        $('recMetaImportPose').disabled = false;
        $('recMetaExport').disabled = false;
    }

    function guarded(action) {
        return () => {
            try { action(); } catch (error) { say(error.message, true); }
        };
    }

    $('recMetaCandidate').onchange = chooseCandidate;
    $('recMetaTracks').oninput = clearClip;
    $('recMetaBuild').onclick = guarded(() => {
        clearClip();
        const text = $('recMetaTracks').value.trim();
        if (!/^\d+(\s*,\s*\d+){1,7}$/.test(text)) {
            throw Error('Введите 2–8 номеров треков через запятую, например 0, 3');
        }
        clip = assembleMetasprite(getReport(), text.split(',').map(Number));
        showClip();
        say('Составной спрайт собран. Проверьте принадлежность частей.');
    });
    $('recMetaRun').onchange = showRun;
    function doImport(ids) {
        const result = importMetasprite(getProject(), clip, ids, G, S);
        onImport(result);
        say('Импортировано ' + result.count + ' составных поз. Настройте скорость в конструкторе.');
    }
    $('recMetaImportPose').onclick = guarded(() => {
        if (clip && getReport()) doImport([clip.runs[Number($('recMetaRun').value)].pose]);
    });
    $('recMetaImportCycle').onclick = guarded(() => {
        if (clip?.cycle && getReport()) doImport(clip.cycle.poseIds);
    });
    $('recMetaExport').onclick = guarded(() => {
        if (clip && getReport()) download('nes-metasprite-recovery.json', JSON.stringify(clip), 'application/json');
    });
    reset();
    return {render, reset};
}
