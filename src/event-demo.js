/* MIT — original autonomous guard and switch/door laboratory. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./studio-core.js'):root.NESStudio,c?require('./platformer-core.js'):root.NESPlatformer,c?require('./entity-demo.js'):root.NESEntityDemo);if(c)module.exports=api;else root.NESEventDemo=api;})(typeof globalThis==='object'?globalThis:this,function(S,E,D){
'use strict';
function demo(){
 const {p,bytes}=D.demo(),G=E.entitySystem;p.name='Original Game Event Lab';const q=p.platformer.levels[0];p.levels[0].name='Switch and guard laboratory';
 q.objects.push({type:'trigger',x:4,y:9,sprite:5,frames:1,required:false,range:0,speed:1,sound:3});
 const c=structuredClone(p.entitySystem),t=c.types[0],h=c.types[1];
 t.machine={initial:0,states:[{value:0,name:'Guard'},{value:1,name:'Chase'},{value:2,name:'Attack'}],rules:[]};
 const a=(state,phase,kind,a=0,b=0,c=0,condition='always')=>({state,phase,kind,a,b,c,condition});
 t.actions=[a(0,'enter','mode',1),a(0,'enter','animation',6,1,6),a(1,'enter','mode',2),a(1,'enter','animation',7,2,6),a(2,'enter','mode',1),a(2,'enter','animation',9,1,4),a(2,'enter','shot',-1,4,60),a(2,'enter','sound',1),...t.machine.states.map(s=>a(s.value,'death','sound',3))];
 h.machine.rules=[];G.apply(p,c,S.validate);
 const sensor=(type,from,to,condition,value=0,minAge=0,maxAge=65535)=>({type,from,to,condition,value,minAge,maxAge});
 const rule=(event,action,extra={})=>({level:0,event,subject:-1,period:0,condition:'always',slot:0,test:0,action,target:-1,value:0,once:false,...extra});
 p.eventSystem={version:1,doors:[{level:0,x:12,y:9,closedTile:2,openTile:0,initialOpen:false}],sensors:[
 sensor(10,0,2,'hit'),sensor(10,0,1,'near',96),sensor(10,1,2,'hit'),sensor(10,1,0,'far',112),sensor(10,1,2,'near',40),sensor(10,2,1,'elapsed',0,20),
 sensor(20,10,11,'grounded',0,30),sensor(20,11,10,'grounded',0,8)
 ],rules:[rule('switch','openDoor',{subject:5,target:0}),rule('switch','setVar',{subject:5,target:0,value:1}),rule('timer','closeDoor',{period:90,condition:'varGe',slot:0,test:1,target:0}),rule('death','addVar',{target:1,value:1})]};
 S.validate(p);return {p,bytes};
}
return {demo};
});
