/* MIT — small model of the campaign inventory rules. */
(function(root,factory){
    const api=factory();
    if(typeof module==='object'&&module.exports)module.exports=api;
    else root.RobotUpgradeLab=api;
})(typeof globalThis==='object'?globalThis:this,function(){
    'use strict';
    function fresh(){return {hp:3,cell:0,mk2:0,mk3:0,weapon:0,kit:0};}
    function capacity(s){return 3+s.cell;}
    function damage(s){return 1+s.weapon;}
    function step(s,command){
        switch(command){
            case '2': if(!s.mk2){s.mk2=1;if(!s.weapon)s.weapon=1;} break;
            case '3': if(!s.mk3){s.mk3=1;if(!s.weapon)s.weapon=2;} break;
            case 'b': if(!s.cell){s.cell=1;if(s.hp>0)s.hp++;} break;
            case 'e': if(s.mk2&&s.mk3)s.weapon=s.weapon===1?2:1;break;
            case 'k': s.kit=1;break;
            case 'h': if(s.kit&&s.hp>0&&s.hp<capacity(s)){s.kit=0;s.hp=Math.min(capacity(s),s.hp+2);}break;
            case 'd': s.hp=Math.max(0,s.hp-1);break;
            case 'n': s.hp=capacity(s);break;
        }
    }
    return {fresh,capacity,damage,step};
});
