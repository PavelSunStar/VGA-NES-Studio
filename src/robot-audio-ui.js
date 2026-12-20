/* Управление звуковой лабораторией. MIT. */
(function(){
    'use strict';
    const Lab=window.RobotAudioLab;
    const get=id=>document.getElementById(id);
    const world=get('audioWorld');
    let elapsed=0,effect=-1,effectAt=0,timer=null,started=0,base=0;
    let context=null,voice=null;
    const names={music:'Музыка',effect:'Эффект',silence:'Тишина'};

    function silence(){
        if(voice){
            voice.gain.gain.value=0;
            voice.oscillator.stop();
            voice=null;
        }
    }

    function wake(){
        const C=window.AudioContext||window.webkitAudioContext;
        if(!C)return;
        if(!context)context=new C();
        context.resume().catch(()=>{});
    }

    function render(){
        const track=Lab.tracks[Number(world.value)];
        const next=Lab.selectTone(Lab.tracks,Number(world.value),elapsed,effect,elapsed-effectAt);
        if(next.source!=='effect')effect=-1;
        const total=Lab.duration(track);
        get('audioTimeline').max=total;
        get('audioTimeline').value=elapsed%total;
        get('audioInfo').textContent='Время: '+elapsed+' мс · '+names[next.source]+' · '+next.hz+' Гц';
        if(timer!==null&&context?.state==='running'&&!get('audioSilent').checked){
            if(!voice){
                const oscillator=context.createOscillator(),gain=context.createGain();
                oscillator.type='square';gain.gain.value=0;
                oscillator.connect(gain);gain.connect(context.destination);
                oscillator.start();voice={oscillator,gain};
            }
            if(next.hz)voice.oscillator.frequency.value=next.hz;
            voice.gain.gain.value=next.hz?0.035:0;
        }else silence();
        get('audioRun').disabled=timer!==null;
        get('audioPause').disabled=timer===null;
        get('audioStep').disabled=timer!==null;
    }

    function updateClock(){
        if(timer!==null)elapsed=base+Math.floor(performance.now()-started);
    }
    function pause(){
        updateClock();
        if(timer!==null)clearInterval(timer);
        timer=null;silence();render();
    }

    get('audioRun').onclick=()=>{
        wake();base=elapsed;started=performance.now();
        timer=setInterval(()=>{updateClock();render();},15);render();
    };
    get('audioPause').onclick=pause;
    get('audioStep').onclick=()=>{elapsed+=50;render();};
    get('audioReset').onclick=()=>{pause();elapsed=0;effect=-1;effectAt=0;render();};
    get('audioSilent').onchange=()=>{if(!get('audioSilent').checked)wake();render();};
    world.onchange=()=>{pause();elapsed=0;effect=-1;effectAt=0;render();};
    document.querySelectorAll('[data-robot-sfx]').forEach(button=>{
        button.onclick=()=>{
            updateClock();effect=Number(button.dataset.robotSfx);effectAt=elapsed;render();
        };
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
    render();
})();
