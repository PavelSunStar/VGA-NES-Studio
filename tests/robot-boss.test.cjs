'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const L=require('../src/robot-boss-lab.js');
let s=L.fresh(),commands=[],expected=[],states=new Set();
for(let i=0;i<1800;i++){
    const reset=i%300===0,near=i%300>=20,damage=i%300>=100&&i%23===0?1:0;
    if(reset)s=L.fresh();
    const shot=L.step(s,near,damage);states.add(s.state);
    commands.push([+reset,+near,damage].join(' '));
    expected.push([s.hp,s.state,s.age,+s.open,s.shots,+shot].join(','));
}
assert.deepEqual([...states].sort(),[0,1,2,3]);assert.equal(s.open,true);
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'boss-lesson-'));
try{
    const src=path.join(temp,'test.cpp'),exe=path.join(temp,'test');
    fs.writeFileSync(src,`#include <iostream>
#include "boss_model.h"
int main(){
    Boss boss;bool reset,near;int damage;
    while(std::cin>>reset>>near>>damage){
        if(reset)boss=Boss{};
        const bool shot=updateBoss(boss,near,damage);
        std::cout<<boss.hp<<','<<int(boss.state)<<','<<boss.age<<','<<boss.doorOpen<<','<<boss.shots<<','<<shot<<std::endl;
    }
}
`);
    cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+path.resolve(__dirname,'../examples/robot_boss'),src,'-o',exe]);
    assert.deepEqual(cp.execFileSync(exe,{input:commands.join('\n'),encoding:'utf8'}).trim().split('\n'),expected);
    console.log('PASS '+expected.length+' boss lesson JS/C++ states');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
