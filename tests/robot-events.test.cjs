'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const L=require('../src/robot-events-lab.js');
const names=['key','door','switch','repair','checkpoint','damage','heal','exit','reset'];
const commands=[],expected=[];
const state=L.fresh();
function run(cmd){
    commands.push(cmd);
    const ok=L.act(state,names[cmd]);
    expected.push([+ok,state.key,state.repair,+state.door,+state.switchOn,+state.keyTaken,
        +state.repairTaken,+state.checkpoint,state.hp,state.lives,+state.won,+state.over].join(','));
    return ok;
}
assert.equal(run(1),false);
assert.equal(run(0),true);assert.equal(run(0),false);
assert.equal(run(1),true);assert.equal(run(1),false);
assert.equal(run(2),true);assert.equal(run(3),true);assert.equal(run(4),true);
assert.equal(run(6),false);run(5);run(6);assert.equal(state.hp,3);
run(5);run(5);run(5);assert.equal(state.lives,2);assert.equal(state.repair,1);assert.equal(state.door,true);
for(let i=0;i<6;i++)run(5);
assert.equal(state.over,true);assert.equal(run(7),false);
run(8);for(const n of [0,1,2,7])run(n);assert.equal(state.won,true);
run(8);
// Deterministic random sequences also cover rejected events and repeated resets.
let seed=12345;
for(let i=0;i<4000;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;run(seed%9);}
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'robot-events-lesson-'));
try{
    const source=path.join(temp,'test.cpp'),exe=path.join(temp,'test');
    fs.writeFileSync(source,`#include <iostream>
#include "event_model.h"
int main(){
    GameState s;int cmd;
    while(std::cin>>cmd){
        const bool ok=act(s,Command(cmd));const auto& w=s.world;
        std::cout<<ok<<','<<int(w.key)<<','<<int(w.repair)<<','<<w.door<<','<<w.switchOn<<','<<w.keyTaken
            <<','<<w.repairTaken<<','<<w.checkpoint<<','<<int(s.hp)<<','<<int(s.lives)<<','<<s.won<<','<<s.over<<'\\n';
    }
}
`);
    cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+path.resolve(__dirname,'../examples/robot_events'),source,'-o',exe]);
    assert.deepEqual(cp.execFileSync(exe,{input:commands.join('\n'),encoding:'utf8'}).trim().split('\n'),expected);
    console.log('PASS '+expected.length+' event-model JS/C++ decisions; checkpoint restore and terminal states');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
