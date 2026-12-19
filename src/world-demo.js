/* MIT — original three-room portal laboratory, independent of any commercial ROM. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./studio-core.js'):root.NESStudio,c?require('./platformer-core.js'):root.NESPlatformer);if(c)module.exports=api;else root.NESWorldDemo=api;})(typeof globalThis==='object'?globalThis:this,function(S,E){
'use strict';
function demo(){
 const {p,bytes}=E.demo();p.name='Original Crystal Circuit';
 p.levels=['Central hub','Crystal chamber','Signal vault'].map(name=>{const l=S.level(name,20,15);for(let x=0;x<20;x++)for(let y=10;y<15;y++){l.map[y*20+x]=1;l.col[y*20+x]=1;}return l;});
 const o=(type,x,sprite)=>({type,x,y:9,sprite,frames:1,required:false,range:0,speed:1,sound:1});
 p.platformer.levels={0:{sx:2,sy:9,gx:18,gy:9,objects:[o('coin',4,2)]},1:{sx:2,sy:9,gx:18,gy:9,objects:[o('coin',6,2),o('trigger',9,5)]},2:{sx:2,sy:9,gx:18,gy:9,objects:[o('trigger',11,5)]}};
 p.entitySystem=E.entitySystem.fresh();p.eventSystem=E.eventSystem.fresh();
 p.inventory={...E.inventory.fresh(),items:[{id:0,name:'Access crystal',kind:'key',max:1,initial:0,sprite:2,effect:0}],pickups:[{level:1,object:0,item:0,amount:1}],checkpoints:[{level:2,object:0}]};
 const rule=(level,event,action,extra={})=>({level,event,subject:-1,period:0,condition:'always',slot:0,test:0,action,target:0,value:1,once:true,...extra});
 p.eventSystem.rules=[rule(0,'enter','addVar',{value:5}),rule(1,'switch','setFlag',{subject:1}),rule(1,'enter','addVar',{value:7}),rule(2,'switch','setFlag',{subject:0,target:1})];
 const r=(from,x,to,tx,condition='always',slot=0,value=0,consume=false)=>({from,x,y:9,to,tx,ty:to<0?0:9,condition,slot,value,consume});
 p.worldGraph={version:1,start:0,portals:[r(0,8,1,2),r(1,16,0,10),r(0,15,2,2,'itemGe',0,1,true),r(2,1,0,13),r(2,17,-1,0,'flagEq',1,1)]};
 S.validate(p);return {p,bytes};
}
return {demo};
});
