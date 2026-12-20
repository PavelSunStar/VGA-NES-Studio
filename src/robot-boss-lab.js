/* MIT — the Relay Sentinel's authored FSM, extracted as a small lesson. */
(function(root,factory){
    const api=factory();
    if(typeof module==='object'&&module.exports)module.exports=api;
    else root.RobotBossLab=api;
})(typeof globalThis==='object'?globalThis:this,function(){
    'use strict';
    function fresh(){return {hp:6,state:0,age:0,open:false,shots:0};}
    function step(s,near,damage=0){
        if(!s.hp)return false;
        s.hp=Math.max(0,s.hp-damage);
        if(!s.hp){s.open=true;return false;}
        let next=s.state;
        if(s.state===0){
            if(s.hp<=3)next=3;
            else if(near)next=1;
        }else if(s.state===1){
            if(s.hp<=3)next=3;
            else if(s.age>=30)next=2;
        }else if(s.state===2){
            if(s.hp<=3&&s.age>=20)next=3;
            else if(s.age>=50)next=0;
        }else if(s.age>=18)next=2;
        if(next===s.state){s.age=Math.min(65535,s.age+1);return false;}
        s.state=next;
        s.age=0;
        const shot=next===2||next===3;
        if(shot)s.shots++;
        return shot;
    }
    return {fresh,step};
});
