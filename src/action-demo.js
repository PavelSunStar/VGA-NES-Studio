/* MIT — original authored action lab, using the original FSM test ROM as reference. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./studio-core.js'):root.NESStudio,c?require('./platformer-core.js'):root.NESPlatformer,c?require('./fsm-schema.js'):root.NESFSM,c?require('./fsm-demo.js'):root.NESFSMDemo,c?require('./visual-rules.js'):root.NESVisualRules);if(c)module.exports=api;else root.NESActionDemo=api;})(typeof globalThis==='object'?globalThis:this,function(S,E,F,D,V){
'use strict';
function demo(){
 const {p}=E.objectDemo(),bytes=D.rom();p.name='Original Game Action Lab';p.romName='original-fsm-lab.nes';
 const l=S.level('Action test room',38,15);p.levels=[l];for(let y=10;y<15;y++)for(let x=0;x<l.w;x++){l.map[y*l.w+x]=1;l.col[y*l.w+x]=1;}
 const enemy=(x,activation)=>{const o={type:'enemy',x,y:9,sprite:6,frames:1,required:false,range:3,speed:1,sound:-1};o.behavior={...E.objectEngine.defaults(o),ai:'idle',activation,margin:0};return o;};
 p.platformer.levels={0:{sx:2,sy:9,gx:37,gy:9,objects:[enemy(9,'always'),enemy(28,'camera'),{type:'hazard',x:18,y:9,sprite:4,frames:1,required:false,range:0,speed:1,sound:-1}]}};
 p.platformer.rules=[{...V.defaults(0),event:'fire',action:'pulse',value:0,once:false}];
 const c=F.fresh('36dcd73c1ff790ecfe0d7a7f5d55fcb146ab620bac7511f1e550ded777e642d7');
 c.machine={initial:0,states:['Idle','Move','Jump','Action'].map((name,value)=>({name,value})),rules:[]};
 for(let from=0;from<4;from++)for(let inputValue=0;inputValue<16;inputValue++){if(!F.maskOK(inputValue))continue;const to=inputValue&4?2:inputValue&8?3:inputValue&3?1:0;if(to!==from)c.machine.rules.push({from,to,inputMask:15,inputValue,minAge:from===2?5:from===3?3:0,maxAge:65535});}
 p.stateMachine=c;p.actionEngine={version:1,bindings:[{level:0,object:0},{level:0,object:1}],dormant:[{level:0,object:2}],actions:[]};
 const add=(object,state,phase,kind,a=0,b=0,c=0,condition='always')=>p.actionEngine.actions.push({level:0,object,state,phase,condition,kind,a,b,c});
 for(const i of [0,1]){
  add(i,0,'enter','mode',1);add(i,0,'enter','animation',6,1,6);
  add(i,1,'enter','mode',0);add(i,1,'enter','animation',7,2,5);add(i,1,'tick','direction',-1,0,0,'near');
  add(i,2,'enter','mode',1);add(i,2,'enter','velocity',-8,0,0,'grounded');add(i,2,'enter','animation',9,1,5);
  add(i,3,'enter','mode',1);add(i,3,'enter','animation',9,1,4);add(i,3,'enter','sound',1);add(i,3,'enter','shot',-1,4,90);
  if(i===0)add(i,3,'enter','spawn',2);
  add(i,3,'exit','clearAnimation');
  for(let state=0;state<4;state++){add(i,state,'hit','sound',2);add(i,state,'hit','disable');}
 }
 S.validate(p);return {p,bytes};
}
return {demo};
});
