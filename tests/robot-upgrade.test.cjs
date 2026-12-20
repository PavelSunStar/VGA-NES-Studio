'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const L=require('../src/robot-upgrade-lab.js');
const s=L.fresh();L.step(s,'2');assert.equal(L.damage(s),2);L.step(s,'3');assert.equal(L.damage(s),2);
L.step(s,'e');assert.equal(L.damage(s),3);L.step(s,'b');assert.equal(s.hp,4);L.step(s,'b');assert.equal(s.hp,4);
L.step(s,'d');L.step(s,'k');L.step(s,'h');assert.equal(s.hp,4);assert.equal(s.kit,0);
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'robot-upgrade-'));
try{
    let seed=12345,commands='23ebdkhn',actions='',expected=[],state=L.fresh();
    for(let i=0;i<1000;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const cmd=commands[(seed>>>16)%commands.length];actions+=cmd;L.step(state,cmd);
        expected.push([state.hp,state.cell,state.mk2,state.mk3,state.weapon,state.kit,L.damage(state)].join(','));
    }
    const source=path.join(temp,'test.cpp'),exe=path.join(temp,'test');
    fs.writeFileSync(source,`#include <iostream>
#include "upgrade_model.h"
int main(){
    Robot r;
    for(char c:std::string("${actions}")){
        upgrade(r,c);
        std::cout<<int(r.hp)<<','<<int(r.cell)<<','<<int(r.mk2)<<','<<int(r.mk3)<<','<<int(r.weapon)<<','<<int(r.kit)<<','<<damage(r)<<'\\n';
    }
}`);
    cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+path.resolve(__dirname,'../examples/robot_upgrade'),source,'-o',exe]);
    assert.deepEqual(cp.execFileSync(exe,{encoding:'utf8'}).trim().split('\n'),expected);
    console.log('PASS 1000 upgrade JS/C++ states');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
