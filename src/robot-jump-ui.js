/* Управление интерактивной лабораторией прыжка в книге. MIT. */
(function () {
    'use strict';
    const Lab = window.RobotJumpLab;
    const get = id => document.getElementById(id);
    const jump = get('robotJumpSpeed');
    const gravity = get('robotGravity');
    const sprite = get('robotJumpSprite');
    const status = get('robotJumpState');
    let state = Lab.start();
    let peak = 0;
    let timer = null;

    // Используем настоящий пиксельный спрайт из иллюстрации урока.
    const picture = document.querySelector('#robot-explorer + p + figure [role="img"]');
    if (picture) {
        const image = picture.cloneNode(true);
        image.style.width = '36px';
        image.style.background = 'transparent';
        image.removeAttribute('role');
        image.removeAttribute('aria-label');
        for (const cell of image.children) {
            if (cell.style.background === 'rgb(16, 25, 35)') {
                cell.style.background = 'transparent';
            }
        }
        sprite.append(image);
    }

    function render() {
        get('robotJumpSpeedValue').textContent = jump.value;
        get('robotGravityValue').textContent = gravity.value;
        sprite.style.bottom = (16 - state.y) + 'px';
        status.textContent = 'Тик: ' + state.tick +
            ' · y: ' + state.y + ' px · скорость: ' + state.velocityY +
            ' px/тик · высота: ' + peak + ' px · ' +
            (state.grounded ? 'на земле' : 'в воздухе');
        get('robotJumpStep').disabled = timer !== null;
        get('robotJumpRun').disabled = timer !== null;
        get('robotJumpPause').disabled = timer === null;
    }

    function pause() {
        if (timer !== null) {
            clearInterval(timer);
            timer = null;
        }
        render();
    }

    function reset() {
        pause();
        state = Lab.start();
        peak = 0;
        render();
    }

    function advance() {
        // Первый тик — нажатие прыжка; дальше кнопку не удерживаем.
        state = Lab.step(state, state.tick === 0, Number(jump.value), Number(gravity.value));
        peak = Math.max(peak, -state.y);
        if (state.grounded) {
            pause();
        }
        render();
    }

    get('robotJumpStep').onclick = () => {
        if (state.tick && state.grounded) reset();
        advance();
    };
    get('robotJumpRun').onclick = () => {
        if (state.tick && state.grounded) reset();
        timer = setInterval(advance, 100);
        render();
    };
    get('robotJumpPause').onclick = pause;
    get('robotJumpReset').onclick = reset;
    jump.oninput = reset;
    gravity.oninput = reset;
    render();
})();
