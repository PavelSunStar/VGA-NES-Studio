/* Авторские кадры из Guard Room. MIT. */
(function(){
    'use strict';
    const palette = ["#101923","#173d54","#63d9bc","#e7f7ff","#3d83c5","#f8c650","#f1826d","#564b7d"];
    const sprites = {"0":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,3,0,0,0,0,0,0,0,0,0,4,4,4,4,0,0,0,0,0,0,0,4,2,2,2,2,4,0,0,0,0,0,0,4,2,3,3,2,4,0,0,0,0,0,0,4,2,2,2,2,4,0,0,0,0,0,0,0,4,4,4,4,0,0,0,0,0,0,0,4,4,4,4,4,4,0,0,0,0,0,4,4,0,5,5,0,4,4,0,0,0,0,4,4,0,5,5,0,4,4,0,0,0,0,0,0,4,4,4,4,0,0,0,0,0,0,0,0,4,0,0,4,0,0,0,0,0,0,0,4,4,0,0,4,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"3":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,6,6,6,6,6,0,0,0,0,0,6,7,7,7,7,7,7,6,0,0,0,6,7,7,7,7,7,7,7,7,6,0,0,6,7,3,7,7,7,3,7,7,6,0,0,6,7,7,7,7,7,7,7,7,6,0,0,0,6,7,7,7,7,7,7,6,0,0,0,0,0,6,6,6,6,6,6,0,0,0,0,0,0,0,6,0,0,6,0,0,0,0,0,0,0,6,6,0,0,6,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"10":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,6,6,6,6,6,0,0,0,0,0,6,7,7,7,7,7,7,6,0,0,0,6,7,7,7,7,7,7,7,7,6,0,0,6,7,3,7,7,7,3,7,7,6,0,0,6,7,7,7,7,7,7,7,7,6,0,0,0,6,7,7,7,7,7,7,6,0,0,0,0,0,6,6,6,6,6,6,0,0,0,0,0,0,0,6,0,0,0,6,0,0,0,0,0,0,6,6,0,0,0,0,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"11":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,6,6,6,6,6,0,0,0,0,0,6,7,7,7,7,7,7,6,0,0,0,6,7,7,7,7,7,7,7,7,6,0,0,6,7,3,7,7,7,3,7,7,6,0,0,6,7,7,7,7,7,7,7,7,6,0,0,0,6,7,7,7,7,7,7,6,0,0,0,0,0,6,6,6,6,6,6,0,0,0,0,0,0,6,0,0,0,6,0,0,0,0,0,0,6,0,0,0,0,6,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]};
    const Lab = window.RobotGuardLab;
    const get = id => document.getElementById(id);
    const canvas = get('guardCanvas');
    const ctx = canvas.getContext('2d');
    const target = get('guardTarget');
    const radius = get('guardRadius');
    const speed = get('guardSpeed');
    let state = Lab.start();
    let timer = null;
    const names = {patrol:'Патруль', chase:'Преследование', return:'Возврат'};

    function drawSprite(id, x, y) {
        sprites[id].forEach((color, i) => {
            if (!color) return;
            ctx.fillStyle = palette[color];
            ctx.fillRect(x + i % 12, y + Math.floor(i / 12), 1, 1);
        });
    }

    function render() {
        const r = Number(radius.value);
        const x = Number(target.value);
        ctx.fillStyle = '#101923';
        ctx.fillRect(0, 0, 256, 64);
        ctx.fillStyle = '#173d54';
        ctx.fillRect(0, 48, 176, 16);
        ctx.fillRect(208, 48, 48, 16);
        ctx.fillRect(48, 32, 16, 16);
        ctx.fillStyle = '#63d9bc';
        ctx.fillRect(Lab.patrolMin, 56, Lab.patrolMax - Lab.patrolMin, 2);
        ctx.fillStyle = 'rgba(248,198,80,0.18)';
        ctx.fillRect(state.x - r, 12, r * 2 + 1, 36);
        drawSprite(0, x, 34);
        drawSprite(Lab.frame(state), state.x, 34);
        get('guardTargetValue').textContent = x;
        get('guardRadiusValue').textContent = r;
        get('guardInfo').textContent = 'Тик: ' + state.tick +
            ' · x: ' + state.x + ' · ' + names[state.phase] +
            ' · кадр: #' + Lab.frame(state) + (state.blocked ? ' · разворот/граница' : '');
        get('guardStep').disabled = timer !== null;
        get('guardRun').disabled = timer !== null;
        get('guardPause').disabled = timer === null;
    }

    function step() {
        Lab.step(state, Number(target.value), Number(radius.value), Number(speed.value));
        render();
    }

    function pause() {
        if (timer !== null) clearInterval(timer);
        timer = null;
        render();
    }

    get('guardStep').onclick = step;
    get('guardRun').onclick = () => { timer = setInterval(step, 70); render(); };
    get('guardPause').onclick = pause;
    get('guardReset').onclick = () => { pause(); state = Lab.start(); render(); };
    target.oninput = radius.oninput = speed.onchange = render;
    render();
})();
