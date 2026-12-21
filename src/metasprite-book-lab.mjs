import {assembleMetasprite} from './metasprite-recovery.mjs?v=1';

// Invented educational robot: head and two walking body poses.
const patterns = [
    ['........','.######.','.#....#.','.#.##.#.','.#....#.','.######.','...##...','........'],
    ['..####..','..####..','.######.','..####..','..####..','..#..#..','..#..#..','..#..#..'],
    ['..####..','..####..','.######.','..####..','..####..','...##...','..#..#..','.#....#.']
];
const arts = patterns.map((rows, i) => ({
    w:8, h:8, colors:[i === 0 ? '#e5c76d' : '#6ac9c4'],
    p:rows.join('').split('').map(character => character === '#' ? 0 : 32)
}));
const samples = (slot, y) => Array.from({length: 24}, (_, frame) => ({
    frame, x:frame * 2, y, art:slot === 0 ? 1 + (Math.floor(frame / 3) % 2) : 0
}));
const clip = assembleMetasprite({
    arts, tracks:[
        {id:0, slot:0, start:0, end:23, samples:samples(0, 20)},
        {id:1, slot:1, start:0, end:23, samples:samples(1, 12)}
    ]
}, [0,1]);

function draw(canvas, art) {
    canvas.width = art.w;
    canvas.height = art.h;
    const ctx = canvas.getContext('2d');
    art.p.forEach((value,i) => {
        ctx.fillStyle = value === 32 ? '#23303b' : art.colors[value];
        ctx.fillRect(i % art.w, Math.floor(i / art.w), 1, 1);
    });
}
const slider = document.getElementById('metaBookFrame');
function render() {
    const frame = Number(slider.value);
    const observation = clip.observations[frame];
    draw(document.getElementById('metaBookHead'), arts[0]);
    draw(document.getElementById('metaBookBody'), arts[observation.parts[0].artId]);
    draw(document.getElementById('metaBookMerged'), clip.poses[observation.pose]);
    document.getElementById('metaBookInfo').textContent =
        'Кадр ' + frame + ' · поза ' + observation.pose + ' · голова выше якоря на 8 пикселей';
}
slider.oninput = render;
render();
