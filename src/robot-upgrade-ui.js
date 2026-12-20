(function(){
    'use strict';
    const $=id=>document.getElementById(id);
    const L=window.RobotUpgradeLab,canvas=$('robotUpgradeCanvas');
    if(!L||!canvas)return;
    const c=canvas.getContext('2d');let s=L.fresh();
    function draw(){
        c.fillStyle='#101923';c.fillRect(0,0,320,140);
        c.fillStyle='#264d47';c.fillRect(0,110,320,30);
        c.fillStyle='#63d9bc';c.fillRect(36,65,38,44);
        c.fillStyle='#101923';c.fillRect(42,72,26,12);
        c.fillStyle='#f8c650';c.fillRect(56,76,8,4);
        for(let i=0;i<L.capacity(s);i++){
            c.fillStyle=i<s.hp?'#63d9bc':'#43525f';c.fillRect(22+i*23,22,18,14);
        }
        c.fillStyle='#f8c650';
        for(let i=0;i<L.damage(s);i++)c.fillRect(105+i*19,76,12,5);
        c.fillStyle='#4084cb';c.fillRect(245,62,34,48);
        c.fillStyle='#101923';c.fillRect(250,68,24,10);
        c.fillStyle='#f1826d';c.fillRect(255,71,14,4);
        $('robotUpgradeStatus').textContent='HP '+s.hp+'/'+L.capacity(s)+' · DMG '+L.damage(s)+' · '+['Базовый импульс','Mk II','Mk III'][s.weapon]+' · ремонт: '+s.kit;
    }
    for(const button of document.querySelectorAll('[data-upgrade-command]')){
        button.onclick=()=>{L.step(s,button.dataset.upgradeCommand);draw();};
    }
    $('robotUpgradeReset').onclick=()=>{s=L.fresh();draw();};draw();
})();
