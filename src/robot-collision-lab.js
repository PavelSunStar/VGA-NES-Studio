/* Robot Explorer: учебная комната коллизий. MIT. */
(function (root) {
    'use strict';
    const ROOM = Object.freeze([
    "............",
    "............",
    "............",
    "............",
    "............",
    "............",
    ".......###..",
    "............",
    ".....#......",
    "############"
]);
    const TILE = 16;
    const WIDTH = 12;
    const HEIGHT = 14;

    function solid(x, y) {
        // Прямоугольник героя: последняя занятая точка x+w-1, y+h-1.
        if (x < 0 || y < 0 || x + WIDTH > ROOM[0].length * TILE) return true;
        const top = Math.floor(y / TILE);
        const bottom = Math.min(ROOM.length - 1, Math.floor((y + HEIGHT - 1) / TILE));
        const left = Math.floor(x / TILE);
        const right = Math.floor((x + WIDTH - 1) / TILE);
        for (let row = top; row <= bottom; row++) {
            for (let col = left; col <= right; col++) {
                if (ROOM[row][col] === '#') return true;
            }
        }
        return false;
    }

    function start() {
        return { x: 18, y: 130, vy: 0, grounded: true, tick: 0, hitX: 0, hitY: 0 };
    }

    function step(previous, direction, jump, speed = 3) {
        const s = { ...previous, tick: previous.tick + 1, hitX: 0, hitY: 0 };
        // Сначала проверяем движение по горизонтали по одному пикселю.
        for (let i = 0; i < speed && direction !== 0; i++) {
            if (solid(s.x + direction, s.y)) {
                s.hitX = direction;
                break;
            }
            s.x += direction;
        }
        s.grounded = solid(s.x, s.y + 1);
        if (jump && s.grounded) s.vy = -12;
        s.vy = Math.min(8, s.vy + 1);
        const vertical = Math.sign(s.vy);
        const distance = Math.abs(s.vy);
        // Затем движение по вертикали: пол и потолок останавливают скорость.
        for (let i = 0; i < distance; i++) {
            if (solid(s.x, s.y + vertical)) {
                s.hitY = vertical;
                s.vy = 0;
                break;
            }
            s.y += vertical;
        }
        s.grounded = solid(s.x, s.y + 1);
        return s;
    }

    const api = { ROOM, TILE, WIDTH, HEIGHT, solid, start, step };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.RobotCollisionLab = api;
})(globalThis);
