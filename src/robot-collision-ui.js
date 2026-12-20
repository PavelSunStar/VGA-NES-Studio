/* Интерактивная комната коллизий. MIT. */
(function () {
    'use strict';
    const Lab = window.RobotCollisionLab;
    const get = id => document.getElementById(id);
    const stage = get('collisionStage');
    const robot = get('collisionRobot');
    const direction = get('collisionDirection');
    const jump = get('collisionJump');
    const speed = get('collisionSpeed');
    let state = Lab.start();
    let timer = null;

    for (const row of Lab.ROOM) {
        for (const cell of row) {
            const tile = document.createElement('span');
            tile.className = cell === '#' ? 'collision-solid' : 'collision-air';
            stage.insertBefore(tile, robot);
        }
    }
    const original = document.querySelector('#robot-explorer + p + figure [role="img"]');
    if (original) {
        const image = original.cloneNode(true);
        image.style.width = '100%';
        image.style.height = '100%';
        image.style.background = 'transparent';
        image.removeAttribute('role');
        image.removeAttribute('aria-label');
        for (const cell of image.children) {
            if (cell.style.background === 'rgb(16, 25, 35)') cell.style.background = 'transparent';
        }
        robot.append(image);
    }

    function render() {
        robot.style.left = (state.x / (Lab.ROOM[0].length * Lab.TILE) * 100) + '%';
        robot.style.top = (state.y / (Lab.ROOM.length * Lab.TILE) * 100) + '%';
        robot.classList.toggle('collision-blocked', Boolean(state.hitX || state.hitY < 0));
        get('collisionSpeedValue').textContent = speed.value;
        const hits = [];
        if (state.hitX) hits.push('стена');
        if (state.hitY < 0) hits.push('потолок');
        if (state.hitY > 0) hits.push('пол / платформа');
        get('collisionState').textContent = 'Тик: ' + state.tick +
            ' · x: ' + state.x + ' · y: ' + state.y + ' · vy: ' + state.vy +
            ' · ' + (state.grounded ? 'на опоре' : 'в воздухе') +
            ' · контакт: ' + (hits.join(', ') || 'нет');
        get('collisionRun').disabled = timer !== null;
        get('collisionPause').disabled = timer === null;
        get('collisionStep').disabled = timer !== null;
    }

    function advance() {
        state = Lab.step(state, Number(direction.value), jump.checked, Number(speed.value));
        jump.checked = false; // одно нажатие, а не бесконечные прыжки
        render();
    }

    function pause() {
        if (timer !== null) clearInterval(timer);
        timer = null;
        render();
    }

    function reset() {
        pause();
        state = Lab.start();
        direction.value = '0';
        jump.checked = false;
        render();
    }

    get('collisionStep').onclick = advance;
    get('collisionRun').onclick = () => {
        timer = setInterval(advance, 100);
        render();
    };
    get('collisionPause').onclick = pause;
    get('collisionReset').onclick = reset;
    speed.oninput = render;
    get('collisionHitbox').onchange = e => robot.classList.toggle('collision-outline', e.target.checked);
    render();
})();
