import {decodePattern} from './chr-catalog.mjs?v=1';

// Two invented tiles represent different contents at the same PPU address.
const examples = [
    [0x00,0x18,0x3c,0x7e,0x7e,0x3c,0x18,0x00, 0x00,0x00,0x18,0x24,0x24,0x18,0x00,0x00],
    [0x00,0x66,0xff,0xff,0x7e,0x3c,0x18,0x00, 0x00,0x00,0x66,0x42,0x24,0x18,0x00,0x00]
];
const colors = ['#142330', '#5bc0eb', '#f0ce75', '#f6f7f9'];
const canvas = document.getElementById('chrBookCanvas');
const label = document.getElementById('chrBookBytes');
const button = document.getElementById('chrBookSwitch');
let selected = 0;
function draw() {
    const bytes = examples[selected];
    const ctx = canvas.getContext('2d');
    decodePattern(bytes).forEach((value, i) => {
        ctx.fillStyle = colors[value];
        ctx.fillRect(i % 8, i >> 3, 1, 1);
    });
    label.textContent = 'PPU $0000 · вариант ' + (selected + 1) + ' · ' +
        bytes.map(v => v.toString(16).padStart(2, '0')).join(' ');
    button.textContent = 'Показать вариант ' + (2 - selected);
}
button.onclick = () => {
    selected = 1 - selected;
    draw();
};
draw();
