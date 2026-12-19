/* MIT — original two-room key, equipment and checkpoint laboratory. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./studio-core.js'):root.NESStudio,c?require('./platformer-core.js'):root.NESPlatformer,c?require('./event-demo.js'):root.NESEventDemo);if(c)module.exports=api;else root.NESInventoryDemo=api;})(typeof globalThis==='object'?globalThis:this,function(S,E,D){
'use strict';
function demo(){
 const {p,bytes}=D.demo(),I=E.inventory;p.name='Original Inventory Relay';
 const q=p.platformer.levels[0],l=p.levels[0];l.name='Key and checkpoint laboratory';
 const o=(type,x,y,sprite,sound=1)=>({type,x,y,sprite,frames:1,required:false,range:0,speed:1,sound});
 // Retain original typed entities, reposition guard beyond the key and weapon.
 q.objects[0].x=16;q.objects[3].x=30;q.objects[4].x=5;q.objects[4].required=false;q.objects[5].x=4;q.objects[5].y=9;
 q.objects.push(o('coin',3,9,2),o('coin',6,9,2),o('coin',8,9,2),o('trigger',14,9,5,3));
 // New geometric icons, authored independently of any ROM.
 const icon=(fn)=>({w:12,h:14,p:Array.from({length:168},(_,i)=>fn(i%12,Math.floor(i/12)))});
 const key=p.sprites.length;p.sprites.push(icon((x,y)=>((x>=2&&x<=6&&y>=2&&y<=6&&(x===2||x===6||y===2||y===6))||(x===5&&y>=7&&y<=11)||(y===11&&x>=5&&x<=9))?2:0),icon((x,y)=>x===5&&y>=1&&y<=9?3:y===9&&x>=2&&x<=9?9:y>=10&&y<=12&&x===5?2:0),icon((x,y)=>(x>=4&&x<=7&&y>=2&&y<=11||y>=5&&y<=8&&x>=1&&x<=10)?8:0));
 q.objects[6].sprite=key;q.objects[7].sprite=key+1;q.objects[8].sprite=key+2;
 // Non-locked events continue working; inventory lock owns door #0.
 const r=(event,action,extra={})=>({level:0,event,subject:-1,period:0,condition:'always',slot:0,test:0,action,target:-1,value:0,once:false,...extra});
 p.eventSystem.rules=[r('switch','setFlag',{subject:5,target:0,value:1}),r('switch','giveItem',{subject:5,condition:'flagEq',slot:0,test:1,target:3,value:1}),r('collect','setFlag',{subject:7,condition:'itemGe',slot:1,test:1,target:1,value:1}),r('switch','setFlag',{subject:9,target:2,value:1}),r('switch','takeItem',{subject:9,condition:'itemGe',slot:3,test:1,target:3,value:1}),r('death','addVar',{target:1,value:1})];
 p.inventory={...I.fresh(),items:[{id:0,name:'Amber key',kind:'key',max:3,initial:0,sprite:key,effect:0},{id:1,name:'Crystal blade',kind:'weapon',max:1,initial:0,sprite:key+1,effect:2},{id:2,name:'Repair kit',kind:'heal',max:3,initial:0,sprite:key+2,effect:2},{id:3,name:'Energy token',kind:'token',max:8,initial:0,sprite:2,effect:0}],
 pickups:[{level:0,object:6,item:0,amount:1},{level:0,object:7,item:1,amount:1},{level:0,object:8,item:2,amount:1},{level:0,object:4,item:3,amount:1}],locks:[{door:0,item:0,amount:1,consume:true}],checkpoints:[{level:0,object:9}]};
 // Entity laboratory has a single explicit scene; add another original scene.
 const l2=S.level('Relay vault',24,15);for(let x=0;x<24;x++)for(let y=10;y<15;y++){l2.map[y*24+x]=1;l2.col[y*24+x]=1;}p.levels.push(l2);p.platformer.levels[1]={sx:2,sy:9,gx:21,gy:9,objects:[o('coin',5,9,key+2)]};p.inventory.pickups.push({level:1,object:0,item:2,amount:1});
 S.validate(p);return {p,bytes};
}
return {demo};
});
