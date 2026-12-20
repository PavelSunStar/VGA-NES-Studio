(function(){
    'use strict';
    const $=id=>document.getElementById(id);
    const L=window.RobotPlatformLab,canvas=$('robotPlatformCanvas');
    if(!L||!canvas)return;
    const ctx=canvas.getContext('2d');
    let s=L.fresh(),timer=null;
    function draw(){
        ctx.fillStyle='#101923';ctx.fillRect(0,0,320,140);
        const vertical=$('robotPlatformAxis').value==='y';
        const point=n=>vertical?[145,110-n]:[35+n*3,98];
        const [x,y]=point(s.position),[rx,ry]=point(s.robot);
        ctx.strokeStyle='#89a2b8';ctx.setLineDash([4,4]);
        ctx.beginPath();ctx.moveTo(...point(0));ctx.lineTo(...point(80));ctx.stroke();ctx.setLineDash([]);
        ctx.fillStyle=s.active?'#35b8bb':'#43525f';
        ctx.fillRect(x,y,32,8);
        if(s.rider){
            ctx.fillStyle='#b9e8ef';ctx.fillRect(rx+8,ry-20,16,20);
            ctx.fillStyle='#172937';ctx.fillRect(rx+11,ry-15,10,5);
            ctx.fillStyle='#ffcb73';ctx.fillRect(rx+13,ry-14,2,2);
        }else{
            ctx.fillStyle='#ffcb73';ctx.fillRect(rx+8,122,16,14);
        }
        $('robotPlatformStatus').textContent='Тик '+s.tick+' · '+(vertical?'Высота ':'X ')+s.position+' · направление '+(s.direction>0?'к концу':'к началу')+' · '+(s.active?'платформа видима':'платформа исчезла')+' · '+(s.rider?'робот едет':'робот потерял опору');
        $('robotPlatformPlay').textContent=timer===null?'Пуск':'Пауза';
    }
    function tick(){L.step(s,Number($('robotPlatformSpeed').value),$('robotPlatformEnable').checked,$('robotPlatformBlink').checked);draw();}
    $('robotPlatformStep').onclick=tick;
    $('robotPlatformPlay').onclick=()=>{
        if(timer===null)timer=setInterval(tick,1000/60);
        else{clearInterval(timer);timer=null;}
        draw();
    };
    $('robotPlatformReset').onclick=()=>{clearInterval(timer);timer=null;s=L.fresh();draw();};
    $('robotPlatformBoard').onclick=()=>{if(s.active){s.robot=s.position;s.rider=true;}draw();};
    $('robotPlatformAxis').onchange=draw;
    draw();
})();
