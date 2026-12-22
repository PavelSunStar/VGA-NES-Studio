import {assembleMetasprite, importMetasprite, importTimedCycle} from './metasprite-recovery.mjs?v=2';

import {addAnimationRecording} from './animation-catalog.mjs?v=1';

export function mountMetasprite({getReport, getProject, G, S, download, onImport, say, isBusy = () => false}) {
    const $ = id => document.getElementById(id);
    const el = (tag, text) => {
        const node = document.createElement(tag);
        if (text !== undefined) node.textContent = String(text);
        return node;
    };
    let clip = null;
    let catalog = null;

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
        $('recMetaSaveRecording').disabled = true;
    }

    function reset(keepCollection = false) {
        clearClip();
        options('recMetaCandidate', []);
        $('recMetaTracks').value = '';
        $('recMetaRecordingName').value = '';
        $('recMetaBuild').disabled = true;
        if (!keepCollection) catalog = null;
        renderCollection();
    }

    function chooseCandidate() {
        const report = getReport();
        const value = $('recMetaCandidate').value;
        const candidate = value === '' ? null : report?.groups[Number(value)];
        $('recMetaTracks').value = candidate?.tracks.join(', ') ?? '';
        clearClip();
    }

    function render() {
        reset(true);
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
        $('recMetaSaveRecording').disabled = false;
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
    function selectedRecording() {
        return catalog?.recordings[Number($('recMetaRecording').value)];
    }

    function collectionControls() {
        $('recMetaCollectionImportPose').disabled = isBusy() || !catalog ||
            $('recMetaCollectionPose').value === '';
        $('recMetaCollectionImportCycle').disabled = isBusy() || !selectedRecording()?.cycle;
    }

    function showCollectionPose() {
        if (!catalog) return;
        const pose = catalog.poses[Number($('recMetaCollectionPose').value)];
        if (!pose) return;
        draw(pose, $('recMetaCollectionPreview'));
        $('recMetaCollectionProvenance').textContent = 'Поза #' + pose.id + ' · записи: ' +
            pose.sources.map(source => '#' + (source.recording + 1) +
                ' / локальная поза ' + source.localPose).join(', ');
        collectionControls();
    }

    function showRecording() {
        const recording = selectedRecording();
        if (!recording) return;
        options('recMetaCollectionPose', [...new Set(recording.localPoseIds)].map(id => [
            id, 'Поза #' + id
        ]));
        showCollectionPose();
        const cycle = recording.cycle;
        options('recMetaRepeat', cycle ? Array.from({length:cycle.repetitions}, (_,i)=>[i,'Повтор '+(i+1)]) : []);
        $('recMetaCollectionCycle').textContent = cycle
            ? 'Фазы ' + cycle.poseIds.map(id => '#' + id).join(' → ') +
                ' · длительности NES: ' + cycle.durations.map(phase => phase.join('/')).join(' | ') +
                (cycle.uniformFrames === null ? ' · переменные' : ' · по ' + cycle.uniformFrames + ' кадров')
            : 'Достоверного визуального повтора в этой записи нет.';
        collectionControls();
    }

    function renderCollection(select = 0) {
        $('recMetaCollection').hidden = !catalog;
        if (!catalog) {
            options('recMetaRecording', []);
            options('recMetaCollectionPose', []);
            collectionControls();
            return;
        }
        $('recMetaCollectionSummary').textContent = catalog.recordings.length + ' / 8 записей · ' +
            catalog.poses.length + ' уникальных поз · ' + catalog.cycleGroups.length +
            ' визуальных групп циклов · рамка ' + catalog.w + '×' + catalog.h;
        options('recMetaRecording', catalog.recordings.map(recording => [
            recording.id, '#' + (recording.id + 1) + ' · ' + recording.name
        ]));
        $('recMetaRecording').value = String(Math.min(select, catalog.recordings.length - 1));
        $('recMetaCollectionRows').replaceChildren(...catalog.recordings.map(recording => {
            const row = el('tr');
            const buttons = ['LEFT','RIGHT','A','B','UP','DOWN','START','SELECT'];
            const scenario = recording.segments.map(segment => segment.frames + ' ' +
                (buttons.filter((_,i) => segment.mask & (1 << i)).join('+') || 'NONE')).join(', ');
            row.append(...[recording.name, scenario, recording.warmup,
                recording.cycle?.repetitions ?? '—', recording.cycle?.uniformFrames ?? '—']
                .map(value => el('td', value)));
            return row;
        }));
        showRecording();
    }

    $('recMetaRecording').onchange = showRecording;
    $('recMetaCollectionPose').onchange = showCollectionPose;
    $('recMetaSaveRecording').onclick = guarded(() => {
        if (!clip || !getReport() || isBusy()) return;
        const name = $('recMetaRecordingName').value.trim() || 'Запись ' + ((catalog?.recordings.length ?? 0) + 1);
        catalog = addAnimationRecording(catalog, clip, name);
        $('recMetaRecordingName').value = '';
        renderCollection(catalog.recordings.length - 1);
        say('Запись добавлена. Теперь запишите другой сценарий и выберите того же персонажа.');
    });
    $('recMetaCollectionExport').onclick = guarded(() => {
        if (catalog) download('nes-animation-catalog.json', JSON.stringify(catalog), 'application/json');
    });
    $('recMetaCollectionClear').onclick = guarded(() => {
        if (catalog && confirm('Очистить каталог? Сначала экспортируйте нужные данные.')) {
            catalog = null;
            renderCollection();
        }
    });
    function collectionImport(ids) {
        if (!catalog || isBusy()) return;
        const result = importMetasprite(getProject(), catalog, ids, G, S);
        onImport(result);
        say('Импортировано ' + result.count + ' поз из общего каталога.');
    }
    $('recMetaCollectionImportPose').onclick = guarded(() => {
        if (catalog) collectionImport([Number($('recMetaCollectionPose').value)]);
    });
    $('recMetaCollectionImportCycle').onclick = guarded(() => {
        if (!selectedRecording()?.cycle || isBusy()) return;
        const result = importTimedCycle(getProject(), catalog, selectedRecording(),
            Number($('recMetaRepeat').value), G, S);
        onImport({first:result.first,count:result.count});
        say('Создан редактируемый клип «'+result.name+'» с длительностями выбранного повтора (60 Гц).');
    });
    reset();
    return {render, reset, collectionControls};
}
