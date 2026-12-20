(function(){
    'use strict';
    const $=id=>document.getElementById(id);
    const L=window.RobotBossLab,canvas=$('robotBossCanvas');
    if(!L||!canvas)return;
    const c=canvas.getContext('2d'),names=['Guard · ожидание','Charge · подготовка','Fire · огонь','Rage · ярость'];
    let s=L.fresh();
    function draw(){
        c.fillStyle='#101923';c.fillRect(0,0,320,140);
        c.fillStyle='#264d47';c.fillRect(0,108,320,32);
        c.fillStyle='#63d9bc';c.fillRect(24,78,24,30);
        c.fillStyle='#101923';c.fillRect(29,82,14,7);
        c.fillStyle='#f8c650';c.fillRect(37,84,4,3);
        if(s.hp){
            c.fillStyle='#3d83c5';c.fillRect(146,56,48,52);
            c.fillStyle='#564b7d';c.fillRect(140,67,6,30);c.fillRect(194,67,6,30);
            c.fillStyle='#101923';c.fillRect(150,64,40,14);
            c.fillStyle=['#63d9bc','#f8c650','#f1826d','#f1826d'][s.state];c.fillRect(155,67,30,7);c.fillRect(164,86,12,10);
            if(s.state===2||s.state===3){c.fillStyle='#f1826d';c.fillRect(116,84,10,5);}
        }
        c.fillStyle=s.open?'#63d9bc':'#f1826d';c.fillRect(272,s.open?41:64,14,s.open?5:44);
        for(let i=0;i<6;i++){c.fillStyle=i<s.hp?'#63d9bc':'#43525f';c.fillRect(124+i*15,32,12,7);}
        $('robotBossStatus').textContent=(s.hp?names[s.state]:'Побеждён')+' · HP '+s.hp+'/6 · возраст состояния '+s.age+' · выстрелы '+s.shots+' · дверь '+(s.open?'открыта':'закрыта');
    }
    function step(damage=0){L.step(s,$('robotBossNear').checked,damage);draw();}
    $('robotBossStep').onclick=()=>step();
    $('robotBossAdvance').onclick=()=>{for(let i=0;i<30;i++)step();};
    $('robotBossHit').onclick=()=>step(1);
    $('robotBossReset').onclick=()=>{s=L.fresh();draw();};
    draw();
})();
