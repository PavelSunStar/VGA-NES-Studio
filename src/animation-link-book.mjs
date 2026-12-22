import '../vga-link.js?v=2';

const slider = document.getElementById('linkAnimTime');
const canvas = document.getElementById('linkAnimRobot');
const ctx = canvas.getContext('2d');
const clip = {mode: 'loop', frames: [
    {sprite: 0, durationMs: 133},
    {sprite: 1, durationMs: 83},
    {sprite: 0, durationMs: 50}
]};

function draw() {
    const ms = Number(slider.value);
    const frame = globalThis.VGALink.clipFrameAt(clip, ms);
    document.getElementById('linkAnimMs').value = ms;
    document.getElementById('linkAnimState').textContent =
        'Спрайт ' + frame + ' · позиция в цикле ' + (ms % 266) + ' мс';
    ctx.fillStyle = '#182532';
    ctx.fillRect(0, 0, 160, 120);
    ctx.fillStyle = '#4bd9b5';
    ctx.fillRect(58, 18, 44, 32);
    ctx.fillRect(64, 54, 32, 30);
    ctx.fillStyle = '#f5dd73';
    ctx.fillRect(68, 28, 8, 8);
    ctx.fillRect(86, 28, 8, 8);
    ctx.fillStyle = '#8faac4';
    ctx.fillRect(62, 84, 12, frame ? 15 : 25);
    ctx.fillRect(86, 84, 12, frame ? 25 : 15);
}

slider.addEventListener('input', draw);
draw();
