/* Robot Explorer — учебная модель охранника на одной горизонтальной площадке. MIT. */
(function(root) {
    'use strict';
    const home = 114;
    const patrolMin = home - 32;
    const patrolMax = home + 32;

    function start() {
        return { x: home, dir: 1, tick: 0, pose: 0, poseTick: 0,
            phase: 'patrol', blocked: false };
    }

    function step(s, targetX, radius = 48, speed = 1) {
        const close = Math.abs(targetX - s.x) <= radius;
        const outside = s.x < patrolMin || s.x > patrolMax;
        s.phase = close ? 'chase' : outside ? 'return' : 'patrol';
        const follow = s.phase !== 'patrol';
        const target = close ? targetX : home;
        const oldX = s.x;
        s.blocked = false;

        if (follow && s.x !== target) {
            s.dir = Math.sign(target - s.x);
        }

        // Проверяем каждый пиксель: не перескакиваем через стену или край.
        if (!follow || s.x !== target) {
            for (let i = 0; i < speed; i++) {
                const next = s.x + s.dir;
                const routeEnd = !follow && (next < patrolMin || next > patrolMax);
                const overshoot = follow && (s.dir > 0 ? next > target : next < target);
                const wallOrEdge = next < 64 || next >= 176;
                if (routeEnd || overshoot || wallOrEdge) {
                    s.dir = -s.dir;
                    s.blocked = true;
                    break;
                }
                s.x = next;
            }
        }

        const pose = s.x !== oldX ? 1 : 0;
        s.poseTick = pose === s.pose ? s.poseTick + 1 : 0;
        s.pose = pose;
        s.tick++;
        return s;
    }

    function frame(s) {
        return s.pose === 1 ? 10 + Math.floor(s.poseTick / 6) % 2 : 3;
    }

    const api = { home, patrolMin, patrolMax, start, step, frame };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.RobotGuardLab = api;
})(globalThis);
