/* Robot Explorer — one-dimensional platform experiment, MIT. */
(function(root,factory){
    const api=factory();
    if(typeof module==='object'&&module.exports)module.exports=api;
    else root.RobotPlatformLab=api;
})(typeof globalThis==='object'?globalThis:this,function(){
    'use strict';
    function fresh(){return {position:0,direction:1,tick:0,active:true,rider:true,robot:0};}
    function routeCoordinate(origin,target,current,direction,speed){
        const end=direction>0?target:origin;
        const next=current+Math.sign(end-current)*Math.min(speed,Math.abs(end-current));
        return next;
    }
    function step(s,speed,enabled,blink){
        s.tick++;
        const active=!blink||(s.tick-1)%105<60;
        const rider=s.rider&&s.active&&active;
        s.active=active;
        if(!active)s.rider=false;
        if(!enabled)return;
        const next=routeCoordinate(0,80,s.position,s.direction,speed);
        if(rider)s.robot+=next-s.position;
        s.position=next;
        if(s.position===(s.direction>0?80:0))s.direction=-s.direction;
    }
    return {fresh,routeCoordinate,step};
});
