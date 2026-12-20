'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const L=require('../src/robot-platform-lab.js');
const s=L.fresh(),commands=[],expected=[];
for(let i=0;i<1200;i++){
    const speed=i%3+1,enabled=i%13!==0,blink=i>=240;
    commands.push([speed,+enabled,+blink].join(' '));
    L.step(s,speed,enabled,blink);
    expected.push([s.position,s.direction,s.tick,+s.active,+s.rider,s.robot].join(','));
    assert.ok(s.position>=0&&s.position<=80);
    if(s.rider)assert.equal(s.robot,s.position);
}
assert.equal(s.rider,false);
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'platform-lesson-'));
try{
    const src=path.join(temp,'test.cpp'),exe=path.join(temp,'test');
    fs.writeFileSync(src,`#include <iostream>
#include "platform_model.h"
int main(){
    PlatformModel s;int speed;bool enabled,blink;
    while(std::cin>>speed>>enabled>>blink){
        stepPlatform(s,speed,enabled,blink);
        std::cout<<s.position<<','<<s.direction<<','<<s.tick<<','<<s.active<<','<<s.rider<<','<<s.robot<<std::endl;
    }
}
`);
    cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+path.resolve(__dirname,'../examples/robot_platforms'),src,'-o',exe]);
    assert.deepEqual(cp.execFileSync(exe,{input:commands.join('\n'),encoding:'utf8'}).trim().split('\n'),expected);
    console.log('PASS '+expected.length+' platform lesson JS/C++ states');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
