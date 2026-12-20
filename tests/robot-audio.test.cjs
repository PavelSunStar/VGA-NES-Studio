'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const cp=require('node:child_process');
const L=require('../src/robot-audio-lab.js');
const dir=path.resolve(__dirname,'../examples/robot_audio');
const temp=fs.mkdtempSync(path.join(process.env.TMPDIR||os.tmpdir(),'robot-audio-'));
try{
    assert.equal(L.duration(L.tracks[4]),2880);
    assert.deepEqual(L.selectTone(L.tracks,4,0,-1,0),{hz:262,source:'music'});
    assert.deepEqual(L.selectTone(L.tracks,4,200,0,40),{hz:587,source:'effect'});
    assert.deepEqual(L.selectTone(L.tracks,4,200,0,105),{hz:330,source:'music'});
    assert.equal(L.toneAt(L.tracks[4],1260,true),0);
    assert.equal(L.toneAt(L.tracks[4],2880,true),262);
    assert.equal(L.toneAt({notes:[]},0,true),null);
    assert.deepEqual(L.selectTone([{notes:[{hz:0,ms:20}]}],4,0,0,0),{hz:0,source:'effect'});
    const commands=[],expected=[],sources=['silence','music','effect'];
    for(const music of [-1,4,5])for(const effect of [-1,0,1,2,3]){
        for(let ms=0;ms<6500;ms+=17){
            const fx=ms%251;
            const t=L.selectTone(L.tracks,music,ms,effect,fx);
            commands.push([music,ms,effect,fx].join(' '));
            expected.push(t.hz+','+sources.indexOf(t.source));
        }
    }
    fs.writeFileSync(path.join(temp,'Arduino.h'),'#pragma once\n#include <stdint.h>\n#define PROGMEM\n');
    fs.writeFileSync(path.join(temp,'main.cpp'),`#include <iostream>
#include "audio_scheduler.h"
int main(){
 int music,effect;
 uint32_t musicMs,effectMs;
 while(std::cin>>music>>musicMs>>effect>>effectMs){
    const auto t=selectTone(music,musicMs,effect,effectMs);
    std::cout<<t.hz<<','<<int(t.source)<<'\\n';
 }
}
`);
    const exe=path.join(temp,'test');
    cp.execFileSync('g++',['-std=c++11','-Wall','-Wextra','-Werror','-I'+temp,'-I'+dir,path.join(temp,'main.cpp'),'-o',exe]);
    assert.deepEqual(cp.execFileSync(exe,{input:commands.join('\n'),encoding:'utf8'}).trim().split('\n'),expected);
    console.log('PASS '+expected.length+' book JS/C++ audio choices, loop, rests, effect priority and resume');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
