/* MIT — original geometric entity lab. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./studio-core.js'):root.NESStudio,c?require('./platformer-core.js'):root.NESPlatformer,c?require('./action-demo.js'):root.NESActionDemo);if(c)module.exports=api;else root.NESEntityDemo=api;})(typeof globalThis==='object'?globalThis:this,function(S,E,D){
'use strict';
function demo(){
 const {p,bytes}=D.demo(),G=E.entitySystem;p.name='Original Game Entity Lab';delete p.actionEngine;
 const q=p.platformer.levels[0];p.levels[0].name='Entity test room';
 q.objects[1].x=21;q.objects[1].behavior.activation='camera';q.objects[1].behavior.margin=0;
 q.objects.push({...structuredClone(q.objects[0]),x:30});
 q.objects.push({type:'coin',x:5,y:9,sprite:2,frames:1,required:true,range:0,speed:1,sound:1});
 const c=G.fresh();c.player={health:3,invulnerability:12,damage:1};
 const turret=G.template(10,q.objects[0],'Crystal_Guard');turret.behavior.activation='camera';turret.health=3;turret.touchDamage=2;turret.points=100;
 turret.machine={initial:0,states:[{value:0,name:'Guard'},{value:1,name:'Attack'}],rules:[{from:0,to:1,inputMask:8,inputValue:8,minAge:0,maxAge:65535},{from:1,to:0,inputMask:8,inputValue:0,minAge:3,maxAge:65535}]};
 const r=(state,phase,kind,a=0,b=0,c=0,condition='always')=>({state,phase,condition,kind,a,b,c});
 turret.actions=[r(0,'enter','mode',1),r(0,'enter','animation',6,1,6),r(1,'enter','animation',9,1,4),r(1,'enter','shot',-1,4,90),r(1,'enter','sound',1),r(1,'exit','clearAnimation'),r(0,'death','sound',3),r(1,'death','sound',3)];
 const hopper=G.template(20,q.objects[1],'Sky_Hopper');hopper.health=2;hopper.points=50;hopper.machine={initial:10,states:[{value:10,name:'Hover'},{value:11,name:'Leap'}],rules:[{from:10,to:11,inputMask:4,inputValue:4,minAge:0,maxAge:65535},{from:11,to:10,inputMask:4,inputValue:0,minAge:5,maxAge:65535}]};
 hopper.actions=[r(10,'enter','mode',1),r(10,'enter','animation',7,2,8),r(11,'enter','velocity',-8,0,0,'grounded'),r(11,'enter','animation',9,1,8),r(10,'death','sound',3),r(11,'death','sound',3)];
 const spike=G.template(30,q.objects[2],'Energy_Trap');spike.touchDamage=1;const coin=G.template(40,q.objects[4],'Energy_Token');coin.points=75;
 c.types=[turret,hopper,spike,coin];c.bindings=[{level:0,object:0,type:10},{level:0,object:1,type:20},{level:0,object:2,type:30},{level:0,object:3,type:10},{level:0,object:4,type:40}];
 G.apply(p,c,S.validate);return {p,bytes};
}
return {demo};
});
