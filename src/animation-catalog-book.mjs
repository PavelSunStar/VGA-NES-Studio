import {assembleMetasprite} from './metasprite-recovery.mjs?v=1';
import {addAnimationRecording} from './animation-catalog.mjs?v=1';

// Invented demonstration: one fixed head and two walking body poses.
const patterns = [
    ['........','.######.','.#....#.','.#.##.#.','.#....#.','.######.','...##...','........'],
    ['..####..','..####..','.######.','..####..','..####..','..#..#..','..#..#..','..#..#..'],
    ['..####..','..####..','.######.','..####..','..####..','...##...','..#..#..','.#....#.']
];
const arts = patterns.map((rows,i) => ({
    w:8, h:8, colors:[i === 0 ? '#e5c76d' : '#6ac9c4'],
    p:rows.join('').split('').map(character => character === '#' ? 0 : 32)
}));

function example(duration, mask, offset) {
    const count = duration * 8;
    const samples = (slot, y) => Array.from({length:count}, (_,frame) => ({
        frame, x:frame, y,
        art:slot === 0 ? 1 + ((Math.floor(frame / duration) + offset) % 2) : 0
    }));
    return assembleMetasprite({
        romSha256:'0'.repeat(64), mapper:0, source:'educational-model',
        warmup:0, segments:[{frames:count-1,mask}], arts,
        tracks:[
            {id:0,slot:0,start:0,end:count-1,samples:samples(0,20)},
            {id:1,slot:1,start:0,end:count-1,samples:samples(1,12)}
        ]
    }, [0,1]);
}

const first = example(3, 2, 0);
const second = example(5, 1, 1);
const base = addAnimationRecording(null, first, 'Быстро');
let catalog = base;
const button = document.getElementById('animationBookAdd');
const info = document.getElementById('animationBookInfo');
const poses = document.getElementById('animationBookPoses');

function render() {
    poses.replaceChildren(...catalog.poses.map(pose => {
        const canvas = document.createElement('canvas');
        canvas.width = pose.w;
        canvas.height = pose.h;
        canvas.style.cssText = 'height:96px;width:48px;image-rendering:pixelated;margin-right:8px';
        canvas.setAttribute('aria-label','Поза ' + pose.id);
        const ctx = canvas.getContext('2d');
        pose.p.forEach((v,i) => {
            ctx.fillStyle = v === 32 ? '#23303b' : pose.colors[v];
            ctx.fillRect(i % pose.w, Math.floor(i / pose.w), 1, 1);
        });
        return canvas;
    }));
    info.textContent = catalog.recordings.length + (catalog.recordings.length === 1 ? ' запись · ' : ' записи · ') + catalog.poses.length +
        ' рисунка · длительности: ' + catalog.recordings.map(r =>
            r.name + ' — ' + r.cycle.uniformFrames + ' кадров').join(', ');
    button.textContent = catalog.recordings.length === 1 ? 'Добавить медленную запись' : 'Начать заново';
}
button.onclick = () => {
    catalog = catalog.recordings.length === 1
        ? addAnimationRecording(catalog, second, 'Медленно') : base;
    render();
};
render();
