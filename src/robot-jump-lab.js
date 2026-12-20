/* Лаборатория прыжка: вертикальная физика Robot Explorer на ровном полу. MIT. */
(function (root) {
    'use strict';

    function start() {
        return { tick: 0, y: 0, velocityY: 0, grounded: true };
    }

    function step(state, jumpPressed, jumpSpeed = 12, gravity = 1) {
        let { y, velocityY, grounded } = state;
        if (jumpPressed && grounded) {
            velocityY = -jumpSpeed;
        }
        velocityY = Math.min(velocityY + gravity, 8);
        const nextY = y + velocityY;
        // Пол находится в y=0. Вверх — отрицательная координата.
        if (nextY > 0) {
            y = 0;
            velocityY = 0;
        } else {
            y = nextY;
        }
        return { tick: state.tick + 1, y, velocityY, grounded: y === 0 };
    }

    const api = { start, step };
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.RobotJumpLab = api;
    }
})(globalThis);
