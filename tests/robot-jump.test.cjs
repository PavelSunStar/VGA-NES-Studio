'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const Lab = require('../src/robot-jump-lab.js');

function trace(jump, gravity) {
    let state = Lab.start();
    const rows = [];
    do {
        state = Lab.step(state, state.tick === 0, jump, gravity);
        rows.push(state);
        assert.ok(state.tick < 100);
    } while (!state.grounded);
    return rows;
}

const normal = trace(12, 1);
assert.deepEqual(normal[0], { tick: 1, y: -11, velocityY: -11, grounded: false });
assert.equal(Math.min(...normal.map(s => s.y)), -66);
assert.equal(normal.length, 24);
assert.equal(normal.at(-1).y, 0);
assert.deepEqual(Lab.step(normal[0], true), Lab.step(normal[0], false));
assert.deepEqual(Lab.start(), { tick: 0, y: 0, velocityY: 0, grounded: true });
assert.ok(Math.min(...trace(12, 2).map(s => s.y)) > -66);

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'examples/robot_jump/robot_jump.ino'), 'utf8');
const book = fs.readFileSync(path.join(root, 'book.html'), 'utf8');
const escaped = source.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
assert.ok(book.includes(escaped), 'Book and downloaded sketch must match');

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'robot-jump-'));
try {
    // Execute the actual sketch with a tiny Serial/delay host shim.
    const host = `#include <iostream>
struct SerialPort {
    void begin(int) {}
    template<class T> void print(T value) { std::cout << value; }
    template<class T> void println(T value) { std::cout << value << '\\n'; }
} Serial;
void delay(int) {}
#include "robot_jump.ino"
int main() { setup(); loop(); }
`;
    fs.writeFileSync(path.join(temp, 'host.cpp'), host);
    for (const [jump, gravity] of [[12, 1], [4, 3], [14, 1], [12, 2]]) {
        const adjusted = source.replace('JUMP_SPEED = 12', 'JUMP_SPEED = ' + jump)
            .replace('GRAVITY = 1', 'GRAVITY = ' + gravity);
        fs.writeFileSync(path.join(temp, 'robot_jump.ino'), adjusted);
        const exe = path.join(temp, 'jump');
        cp.execFileSync('g++', ['-std=c++11', '-Wall', '-Wextra', '-Werror',
            path.join(temp, 'host.cpp'), '-o', exe]);
        const actual = cp.execFileSync(exe, { encoding: 'utf8' }).trim().split('\n');
        assert.deepEqual(actual, trace(jump, gravity).map(s =>
            [s.tick, s.y, s.velocityY, +s.grounded].join(',')));
    }
} finally {
    fs.rmSync(temp, { recursive: true, force: true });
}
console.log('PASS: Robot jump lab, C++ Arduino sketch / JS traces, reset, apex and landing');
