/* Управление лабораторией кадров. MIT. */
(function(){
    'use strict';
    const Lab = window.RobotAnimationLab;
    const get = id => document.getElementById(id);
    const canvas = get('animPreview');
    const ctx = canvas.getContext('2d');
    const state = get('animState');
    const period = get('animPeriod');
    let tick = 0;
    let timer = null;
    const signals = {
        idle: {grounded:true,moving:false,vy:0},
        walk: {grounded:true,moving:true,vy:0},
        jump: {grounded:false,moving:true,vy:-5},
        fall: {grounded:false,moving:true,vy:5},
        hurt: {grounded:false,moving:true,vy:5,hurt:true}
    };
    function render() {
        const t = Number(period.value);
        const frame = Lab.frame(signals[state.value], tick, t);
        const pixels = Lab.frames.find(f => f.id === frame).p;
        ctx.clearRect(0,0,12,14);
        for (let i=0;i<pixels.length;i++) {
            if (!pixels[i]) continue;
            ctx.fillStyle = Lab.palette[pixels[i]];
            ctx.fillRect(i%12,Math.floor(i/12),1,1);
        }
        get('animPeriodValue').textContent = t;
        get('animInfo').textContent = 'Тик: '+tick+' · кадр: #'+frame+' · состояние: '+Lab.pose(signals[state.value]);
        get('animRun').disabled = timer !== null;
        get('animPause').disabled = timer === null;
        get('animStep').disabled = timer !== null;
    }
    function pause() {
        if(timer !== null) clearInterval(timer);
        timer = null;
        render();
    }
    get('animStep').onclick = () => { tick++; render(); };
    get('animRun').onclick = () => { timer = setInterval(()=>{tick++;render();},100); render(); };
    get('animPause').onclick = pause;
    get('animReset').onclick = () => { pause();tick=0;render(); };
    state.onchange = () => {tick=0;render();};
    period.oninput = () => {tick=0;render();};
    render();
})();
