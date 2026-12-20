'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const L = require('../src/robot-guard-lab.js');

const sketch = path.resolve(__dirname, '../examples/robot_guard/robot_guard.ino');
const temp = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'robot-guard-'));
try {
    fs.writeFileSync(path.join(temp, 'Arduino.h'), '#pragma once\n#include <cstdlib>\nstruct SerialType { void begin(int){} template<class... T> void printf(const char*,T...){} };\nstatic SerialType Serial;\n');
    const phases = ['patrol', 'chase', 'return'];
    const expected = [];
    const commands = [];
    const seen = new Set();
    for (const radius of [16,48,96,128]) {
        for (const speed of [1,2,3,4]) {
            const s = L.start();
            commands.push('guard = Guard{};');
            for (const goal of [20,150,244,20,64,114]) {
                for (let t=0;t<100;t++) {
                    L.step(s,goal,radius,speed);
                    seen.add(s.phase);
                    assert.ok(s.x >= 64 && s.x < 176);
                    expected.push([s.x,s.dir,s.tick,s.pose,s.poseTick,phases.indexOf(s.phase),+s.blocked,L.frame(s)].join(','));
                    commands.push(`emit(${goal},${radius},${speed});`);
                }
            }
        }
    }
    assert.deepEqual([...seen].sort(), ['chase','patrol','return']);
    fs.writeFileSync(path.join(temp,'main.cpp'),`#include <iostream>
#include "${sketch}"
int main(){
 Guard guard;
 auto emit=[&](int goal,int radius,int speed){
  stepGuard(guard,goal,radius,speed);
  std::cout<<guard.x<<','<<guard.direction<<','<<guard.tick<<','<<guard.pose<<','<<guard.poseTick<<','<<int(guard.phase)<<','<<guard.blocked<<','<<guardFrame(guard)<<'\\n';
 };
 ${commands.join('\n')}
}
`);
    const exe=path.join(temp,'test');
    cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+temp,path.join(temp,'main.cpp'),'-o',exe]);
    assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),expected);
    console.log('PASS '+expected.length+' book JS/C++ guard decisions and frames');
} finally {
    fs.rmSync(temp,{recursive:true,force:true});
}
