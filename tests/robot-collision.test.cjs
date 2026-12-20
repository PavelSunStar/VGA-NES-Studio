'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const L = require('../src/robot-collision-lab.js');

assert.equal(L.solid(68, 130), false);
assert.equal(L.solid(69, 130), true);
assert.equal(L.solid(18, 131), true);
assert.equal(L.solid(-1, 130), true);
assert.equal(L.solid(180, 130), false);
assert.equal(L.solid(181, 130), true);
assert.equal(L.solid(130, 112), false);
assert.equal(L.solid(130, 111), true);

let s = L.start();
const trace = [];
for (let t = 0; t < 60; t++) {
    s = L.step(s, t < 42 ? 1 : 0, t === 22);
    assert.equal(L.solid(s.x, s.y), false);
    trace.push(s);
}
assert.equal(trace[21].x, 68);
assert.equal(trace[21].hitX, 1);
assert.ok(trace.some(s => s.y === 82 && s.grounded));
const under = { ...L.start(), x: 130 };
let ceiling = under;
for (let i = 0; i < 10; i++) ceiling = L.step(ceiling, 0, i === 0);
assert.ok(ceiling.y >= 112);
let hits = 0;
for (let i = 0, v = under; i < 10; i++) {
    v = L.step(v, 0, i === 0);
    if (v.hitY === -1) hits++;
}
assert.ok(hits > 0);
for (let speed = 1; speed <= 8; speed++) {
    let v = L.start();
    for (let i = 0; i < 70; i++) {
        v = L.step(v, 1, false, speed);
        assert.equal(L.solid(v.x, v.y), false);
    }
    assert.equal(v.x, 68);
}

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'examples/robot_collision/robot_collision.ino'), 'utf8');
const book = fs.readFileSync(path.join(root, 'book.html'), 'utf8');
assert.ok(book.includes(source.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'robot-collision-'));
try {
    fs.writeFileSync(path.join(temp, 'robot_collision.ino'), source);
    fs.writeFileSync(path.join(temp, 'host.cpp'), `#include <iostream>
struct SerialPort {
    void begin(int) {}
    template<class T> void print(T value) { std::cout << value; }
    template<class T> void println(T value) { std::cout << value << '\\n'; }
} Serial;
void delay(int) {}
#include "robot_collision.ino"
int main() { setup(); loop(); }
`);
    const exe = path.join(temp, 'collision');
    cp.execFileSync('g++', ['-std=c++11', '-Wall', '-Wextra', '-Werror', path.join(temp, 'host.cpp'), '-o', exe]);
    const rows = cp.execFileSync(exe, { encoding: 'utf8' }).trim().split('\n');
    assert.deepEqual(rows, trace.map(s => [s.tick, s.x, s.y, s.vy, +s.grounded, s.hitX, s.hitY].join(',')));
} finally {
    fs.rmSync(temp, { recursive: true, force: true });
}
console.log('PASS: wall, floor, ceiling, platform, 8 speeds and 60 JS/C++ sketch states');
