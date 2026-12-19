/* MIT — Original Lantern Station, a quest and trading lab. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./studio-core.js'):root.NESStudio,c?require('./platformer-core.js'):root.NESPlatformer,c?require('./world-demo.js'):root.NESWorldDemo);if(c)module.exports=api;else root.NESNPCDemo=api;})(typeof globalThis==='object'?globalThis:this,function(S,E,D){
'use strict';
function demo(){
 const {p,bytes}=D.demo();p.name='Original Lantern Station';
 p.levels[0].name='Lantern station';p.levels[1].name='Ore cavern';p.levels[2].name='Signal observatory';
 const icon=(color,mask)=>({w:12,h:14,p:Array.from({length:168},(_,i)=>mask(i%12,Math.floor(i/12))?color:0)});
 const guide=p.sprites.length;p.sprites.push(icon(9,(x,y)=>y<4?x>=3&&x<=8:y<12?x>=1&&x<=10:x>=2&&x<=9),icon(2,(x,y)=>y<4?x>=2&&x<=9:y<12?x>=1&&x<=10:x>=3&&x<=8),icon(8,(x,y)=>x>=3&&x<=8&&y>=2&&y<=11));
 p.inventory.items=[{id:0,name:'Glow ore',kind:'token',max:3,initial:0,sprite:2,effect:0},{id:1,name:'Signal key',kind:'key',max:1,initial:0,sprite:guide+2,effect:0},{id:2,name:'Trade token',kind:'token',max:3,initial:1,sprite:2,effect:0},{id:3,name:'Repair kit',kind:'heal',max:3,initial:0,sprite:guide+2,effect:2}];
 p.inventory.pickups=[{level:1,object:0,item:0,amount:1}];p.worldGraph.portals[0].x=17;p.worldGraph.portals[1].tx=5;p.worldGraph.portals[2].slot=1;
 // Guide at player start range, merchant after the return portal (no collisions).
 const o=(label,action='none',extra={})=>({label,condition:'always',slot:0,test:0,action,target:0,value:0,offer:0,amount:0,next:-1,...extra});
 p.npcSystem={version:1,npcs:[{id:0,name:'Keeper',level:0,x:3,y:9,sprite:guide,root:0},{id:1,name:'Merchant',level:0,x:12,y:9,sprite:guide+1,root:3}],quests:[{id:0,title:'Light the relay',description:'Bring one glow ore to the Keeper. Receive the signal key.',needItem:0,needAmount:1,consume:true,rewardItem:1,rewardAmount:1,rewardScore:100}],nodes:[
 {id:0,text:'Welcome. The relay needs one glow ore. Will you help?',choices:[o('Accept quest','startQuest',{condition:'questEq',slot:0,test:0,next:1}),o('Deliver glow ore','completeQuest',{condition:'questEq',slot:0,test:1,next:2}),o('Ask about the cavern','none',{next:4}),o('Leave')]},
 {id:1,text:'Find ore in the cavern to the right, then return here.',choices:[o('Understood')]},
 {id:2,text:'The relay is restored! Your signal key opens the observatory.',choices:[o('Light the lantern','setFlag',{target:2,value:1})]},
 {id:3,text:'Trade one token for a repair kit. Supplies are limited by your bag.',choices:[o('Buy repair kit','trade',{condition:'itemGe',slot:2,test:1,target:2,value:1,offer:3,amount:1,next:5}),o('Leave')]},
 {id:4,text:'The return portal leads back to the station. Bring the ore to me.',choices:[o('Back','none',{next:0})]},
 {id:5,text:'A repair kit is yours. Press H to heal when injured.',choices:[o('Leave')]}
 ]};
 S.validate(p);return {p,bytes};
}
return {demo};
});
