/* Robot Explorer — учебная модель игровых событий. MIT. */
(function(root){
    'use strict';
    function fresh(){
        return {key:0,repair:0,door:false,switchOn:false,keyTaken:false,
            repairTaken:false,checkpoint:false,hp:3,lives:3,won:false,over:false,saved:null};
    }

    function snapshot(s){
        return {key:s.key,repair:s.repair,door:s.door,switchOn:s.switchOn,
            keyTaken:s.keyTaken,repairTaken:s.repairTaken,checkpoint:s.checkpoint};
    }

    // Одно действие — одно событие. В полной игре их вызывает физика.
    function act(s,action){
        if(action==='reset'){Object.assign(s,fresh());return true;}
        if(s.won||s.over)return false;
        switch(action){
        case 'key':
            if(s.keyTaken)return false;
            s.keyTaken=true;s.key++;return true;
        case 'door':
            if(s.door||!s.key)return false;
            s.key--;s.door=true;return true;
        case 'switch':
            if(!s.door||s.switchOn)return false;
            s.switchOn=true;return true;
        case 'repair':
            if(!s.switchOn||s.repairTaken)return false;
            s.repairTaken=true;s.repair++;return true;
        case 'checkpoint':
            if(!s.switchOn||s.checkpoint)return false;
            s.checkpoint=true;s.saved=snapshot(s);return true;
        case 'damage':
            if(!s.switchOn)return false;
            if(--s.hp===0){
                --s.lives;
                if(!s.lives){s.over=true;return true;}
                Object.assign(s,s.saved||snapshot(fresh()));
                s.hp=3;
            }
            return true;
        case 'heal':
            if(!s.repair||s.hp===3)return false;
            s.repair--;s.hp=Math.min(3,s.hp+2);return true;
        case 'exit':
            if(!s.switchOn)return false;
            s.won=true;return true;
        default:return false;
        }
    }

    const api={fresh,snapshot,act};
    if(typeof module==='object'&&module.exports)module.exports=api;
    else root.RobotEventsLab=api;
})(globalThis);
