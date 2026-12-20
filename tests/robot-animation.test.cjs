'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const cp=require('node:child_process');
const L=require('../src/robot-animation-lab.js');
const examples=[
    {grounded:true,moving:false,vy:0},
    {grounded:true,moving:true,vy:0},
    {grounded:false,moving:true,vy:-5},
    {grounded:false,moving:true,vy:5},
    {grounded:false,moving:true,vy:5,hurt:true}
];
assert.equal(L.frame(examples[1],0),5);
assert.equal(L.frame(examples[1],8),6);
assert.equal(L.frame(examples[1],16),5);
assert.equal(L.pose(examples[4]),'hurt');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'examples/robot_animation/robot_animation.ino'),'utf8');
assert.ok(fs.readFileSync(path.join(root,'book.html'),'utf8').includes(source.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')));
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'robot-animation-'));
try{
    fs.writeFileSync(path.join(temp,'robot_animation.ino'),source);
    fs.writeFileSync(path.join(temp,'host.cpp'),`#include <iostream>
struct SerialPort {
    void begin(int){}
    template<class T> void print(T n){std::cout << n;}
    template<class T> void println(T n){std::cout << n << '\\n';}
} Serial;
void delay(int){}
#include "robot_animation.ino"
int main(){setup();loop();}
`);
    const program=path.join(temp,'anim');
    cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror',path.join(temp,'host.cpp'),'-o',program]);
    const expected=examples.flatMap((s,i)=>Array.from({length:16},(_,t)=>[i,t,L.frame(s,t)].join(',')));
    assert.deepEqual(cp.execFileSync(program,{encoding:'utf8'}).trim().split('\n'),expected);
}finally{fs.rmSync(temp,{recursive:true,force:true});}
console.log('PASS: five poses, looping and 80 JS/C++ animation choices');
