/* Game Engine Pro: original data-driven platformer rules, shared with native C++ template. MIT. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./studio-core.js'):root.NESStudio,typeof module==='object'&&module.exports?require('./visual-rules.js'):root.NESVisualRules,typeof module==='object'&&module.exports?require('./object-engine.js'):root.NESObjectEngine,typeof module==='object'&&module.exports?require('./action-engine.js'):root.NESActionEngine,typeof module==='object'&&module.exports?require('./entity-system.js'):root.NESEntities,typeof module==='object'&&module.exports?require('./game-events.js'):root.NESGameEvents,typeof module==='object'&&module.exports?require('./inventory.js'):root.NESInventory,typeof module==='object'&&module.exports?require('./world-graph.js'):root.NESWorldGraph,typeof module==='object'&&module.exports?require('./npc-quests.js'):root.NESNPC,typeof module==='object'&&module.exports?require('./cutscenes.js'):root.NESCutscenes,typeof module==='object'&&module.exports?require('./gui-system.js'):root.NESGUI);if(typeof module==='object'&&module.exports)module.exports=api;else root.NESPlatformer=api;})(typeof globalThis==='object'?globalThis:this,function(S,V,O,J,G,Q,I,World,N,Cut,Gui){
'use strict';
const W=320,H=240,TILE=16,PW=12,PH=14,MAX_OBJECTS=64;
const TYPES=['coin','enemy','hazard','trigger'];
const EVENTS={jump:1,coin:2,trigger:4,hurt:8,next:16,win:32,over:64};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
function solid(l,x,y,w=PW,h=PH,cell=null){
 if(x<0||y<0||x+w>l.w*16)return true;
 for(let ty=Math.floor(y/16);ty<=Math.min(l.h-1,Math.floor((y+h-1)/16));ty++)
  for(let tx=Math.floor(x/16);tx<=Math.floor((x+w-1)/16);tx++)if(cell?cell(tx,ty):l.col[ty*l.w+tx])return true;
 return false;
}
function collider(p,s){return (l,x,y,w=PW,h=PH)=>solid(l,x,y,w,h,Q.used(p)?(tx,ty)=>Q.cell(p,s,l,tx,ty):null);}
function tileAt(p,s,x,y){const l=p.levels[s.level];return Q.used(p)?Q.tile(p,s,l,x,y):l.map[y*l.w+x];}
function position(x,y){return {x:x*16+2,y:y*16+2};}
function freeCell(l,x,y){return int(x,0,l.w-1)&&int(y,0,l.h-1)&&!solid(l,x*16+2,y*16+2);}
function points(l){
 let a=null,b=null;for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++)if(freeCell(l,x,y)&&y<l.h-1&&l.col[(y+1)*l.w+x]){const c={x,y};if(!a||x<a.x)a=c;if(!b||x>b.x)b=c;}
 if(!a){for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++)if(freeCell(l,x,y)){if(!a)a={x,y};b={x,y};}}
 a=a||{x:0,y:0};b=b||a;return {sx:a.x,sy:a.y,gx:b.x,gy:b.y,objects:[]};
}
function config(p){return p.platformer||{version:1,sprite:0,frames:1,animTicks:8,speed:3,jump:10,gravity:1,maxFall:8,lives:3,jumpSound:-1,hurtSound:-1,goalSound:0,levels:{},code:''};}
function level(p,i){return config(p).levels[i]||points(p.levels[i]);}
function diagnose(p){
 S.validate(p);const c=config(p),issues=[],warnings=[];
 if(Gui?.used(p)&&c.code)issues.push("GUI требует стандартный C++ шаблон");
 const sprite=(i,n,label)=>{if(i+n>p.sprites.length){issues.push(label+': кадры вне коллекции');return;}for(let j=i;j<i+n;j++)if(p.sprites[j].w>16||p.sprites[j].h>16)issues.push(label+': кадр #'+j+' больше 16×16');};
 sprite(c.sprite,c.frames,'Игрок');
 if((O.used(p)||J.used(p)||G.used(p)||Q.used(p))&&c.code)issues.push('Native Object Engine требует стандартный C++ шаблон');
 if(V.rules(p).length&&c.code)warnings.push('Изменённый C++: экспорт визуальных правил требует стандартный шаблон');
 if(!p.sprites[c.sprite].p.some(Boolean))warnings.push('Первый кадр игрока полностью прозрачный');
 for(let i=0;i<p.levels.length;i++){const l=p.levels[i],q=level(p,i),tag='Уровень '+(i+1)+': ';
  if(!freeCell(l,q.sx,q.sy))issues.push(tag+'старт вне карты или внутри стены');
  if(!freeCell(l,q.gx,q.gy))issues.push(tag+'выход вне карты или внутри стены');
  if(q.sx===q.gx&&q.sy===q.gy)issues.push(tag+'старт совпадает с выходом');
  if(q.sy===l.h-1||!l.col[(q.sy+1)*l.w+q.sx])warnings.push(tag+'под стартом нет опоры');
  q.objects.forEach((o,k)=>{let label=tag+'объект '+(k+1);if(!freeCell(l,o.x,o.y))issues.push(label+' вне карты или внутри стены');sprite(o.sprite,o.frames,label);if(o.behavior)for(const k of O.poses)sprite(o.behavior[k].sprite,o.behavior[k].frames,label+' '+k);if(o.type==='enemy'&&!solid(l,o.x*16+2,o.y*16+3,12,14))warnings.push(label+' (патруль) без опоры');});
 }
 return {ok:!issues.length,issues,warnings,objects:p.levels.reduce((n,_,i)=>n+level(p,i).objects.length,0),mapBytes:Math.max(...p.levels.map(l=>l.map.length)),pixelBytes:p.sprites.reduce((n,im)=>n+im.p.length,0)+p.tiles.length*256};
}
function resetLevel(p,s,i){
 const q=level(p,i),pos=position(q.sx,q.sy);
 s.level=i;Cut.reset(p,s,i);N.clear(p,s);Q.reset(p,s);const collide=collider(p,s);s.x=pos.x;s.y=pos.y;s.vy=0;s.grounded=collide(p.levels[i],s.x,s.y+1);s.moving=false;s.objects=q.objects.map(o=>O.init(o,p.levels[i],collide));V.reset(s);s.remaining=q.objects.filter(o=>o.required&&(o.type==='coin'||o.type==='trigger')).length;O.refresh(q,s,camera(p,s),W,H);J.reset(p,q,s);G.reset(p,q,s);I.apply(p,q,s);
}
function start(p,i=World.used(p)?World.config(p).start:0){if(!int(i,0,p.levels.length-1))throw Error('Invalid scene index');const s={level:0,x:0,y:0,vy:0,grounded:false,moving:false,tick:0,score:0,checkpoint:0,lives:config(p).lives,remaining:0,won:false,over:false,objects:[]};I.init(p,s);resetLevel(p,s,i);if(I.used(p)){const q=level(p,i);I.capture(p,s,q.sx,q.sy);}return s;}
function restoreProgress(p,s,snap,keepLives=false){I.restoreFields(s,snap,keepLives);resetLevel(p,s,snap.level);I.restoreLocals(s,snap);if(Cut.used(p)&&snap.sceneTick)s.cutTime=-1;const l=p.levels[s.level],q=level(p,s.level);s.grounded=collider(p,s)(l,s.x,s.y+1);O.refresh(q,s,camera(p,s),W,H);return s;}
function loadProgress(p,s,bytes){return restoreProgress(p,s,I.decode(p,bytes));}
function overlap(x,y,a,b){return x<a+PW&&x+PW>a&&y<b+PH&&y+PH>b;}
function step(p,s,input={}){
 const c=config(p),l=p.levels[s.level],q=level(p,s.level),e={flags:0,sound:-1,ruleCount:0,lastRule:-1,shots:0,hits:0};const collide=collider(p,s);Q.initEvents(p,e);I.initEvents(p,e);if(J.used(p))J.initEvents(e);if(G.used(p))G.initEvents(e);if(s.won||s.over)return e;
 if(Cut.step(p,s,e))return e;
 if(N.step(p,s,input,e,I))return e;
 const emit=(flag,sound)=>{e.flags|=flag;if(sound>=0)e.sound=sound;};
 function hurt(amount=1,force=false){
  if(G.used(p)){if(!force&&(!amount||s.invulnerability))return false;const damage=force?s.hp:Math.min(s.hp,amount);s.hp-=damage;e.damageTaken+=damage;{emit(EVENTS.hurt,c.hurtSound);Q.run(p,q,s,e,"hurt");}if(s.hp){s.invulnerability=G.config(p).player.invulnerability;return true;}}
  else {emit(EVENTS.hurt,c.hurtSound);Q.run(p,q,s,e,"hurt");}
  s.lives--;if(!s.lives){s.over=true;emit(EVENTS.over,-1);}else if(I.used(p))restoreProgress(p,s,s.saved,true);else{s.score=s.checkpoint;resetLevel(p,s,s.level);}return true;
 }
 s.tick++;if(s.invulnerability)s.invulnerability--;
 if(!s.sceneTick){V.run(p,q,s,e,'enter');Q.run(p,q,s,e,'enter');}s.sceneTick++;
 V.run(p,q,s,e,'tick');Q.run(p,q,s,e,'timer');
 const dx=(Number(!!input.right)-Number(!!input.left))*c.speed;s.moving=false;if(dx)s.facing=Math.sign(dx);
 if(input.fire)V.run(p,q,s,e,'fire');
 for(let i=0;i<Math.abs(dx);i++){let x=s.x+Math.sign(dx);I.tryUnlock(p,s,x,s.y,e);if(collide(l,x,s.y))break;s.x=x;s.moving=true;}
 s.grounded=collide(l,s.x,s.y+1);
 if(input.jump&&s.grounded){s.vy=-c.jump;s.grounded=false;emit(EVENTS.jump,c.jumpSound);V.run(p,q,s,e,'jump');}
 s.vy=Math.min(c.maxFall,s.vy+c.gravity);
 const dy=s.vy;
 for(let i=0;i<Math.abs(dy);i++){const y=s.y+Math.sign(dy);I.tryUnlock(p,s,s.x,y,e);if(collide(l,s.x,y)){s.vy=0;break;}s.y=y;}
 s.grounded=collide(l,s.x,s.y+1);
 if(s.y>=l.h*16){hurt(1,true);return e;}
 O.refresh(q,s,camera(p,s),W,H);
 for(let i=0;i<q.objects.length;i++){const o=q.objects[i],a=s.objects[i];if(O.active(a)&&Math.abs(s.x-a.x)<=48&&Math.abs(s.y-a.y)<=48)V.run(p,q,s,e,'near',i);
 }
 V.movePulses(p,l,q,s,e,collide,i=>{const killed=G.hit(p,s,e,i,I.used(p)?I.damage(p,s):undefined);if(Q.used(p))s.objects[i].senseHit=true;J.hit(p,l,q,s,e,i,collide);Q.run(p,q,s,e,"hit",i);if(killed){J.death(p,l,q,s,e,i,collide);G.death(p,s,e,i);I.retire(p,s,i);Q.run(p,q,s,e,"death",i);}});
 if(J.used(p)){J.advance(p,l,q,s,e,input,collide);if(e.spawns)O.refresh(q,s,camera(p,s),W,H);if(J.moveHostile(l,s,e,collide)&&hurt())return e;}
 for(let i=0;i<q.objects.length;i++){const o=q.objects[i],a=s.objects[i];if(!O.active(a))continue;if(o.behavior){O.advance(l,o,a,s,collide);continue;}if(o.type!=='enemy'||a.mode===1)continue;
  const home=o.x*16+2,lo=a.mode===2?0:home-o.range*16,hi=a.mode===2?l.w*16-PW:home+o.range*16;
  if(a.mode===2){if(a.x===s.x)continue;a.dir=Math.sign(s.x-a.x);}
  for(let j=0;j<o.speed;j++){const nx=a.x+a.dir;if(nx<lo||nx>hi||(a.mode===2&&(a.dir>0?nx>s.x:nx<s.x))||collide(l,nx,a.y)||!collide(l,nx,a.y+1)){a.dir=-a.dir;break;}a.x=nx;}
 }
 // Damage takes precedence over pickups; no score farming after loss.
 for(let i=0;i<q.objects.length;i++){const o=q.objects[i],a=s.objects[i];if(O.active(a)&&(o.type==='enemy'||o.type==='hazard')&&overlap(s.x,s.y,a.x,a.y) ){Q.run(p,q,s,e,'contact',i);if(hurt(G.contact(p,s.level,i)))return e;}}
 for(let i=0;i<q.objects.length;i++){const o=q.objects[i],a=s.objects[i];if(!O.active(a)||!overlap(s.x,s.y,a.x,a.y))continue;
  if(o.type==='coin'||o.type==='trigger'){if(!I.collect(p,s,i,e))continue;a.alive=false;if(o.required)s.remaining--;if(o.type==='coin'){G.award(s,G.reward(p,s.level,i,10));emit(EVENTS.coin,o.sound);V.run(p,q,s,e,'collect',i);Q.run(p,q,s,e,'collect',i);}else{G.award(s,G.reward(p,s.level,i,0));emit(EVENTS.trigger,o.sound);V.run(p,q,s,e,'trigger',i);Q.run(p,q,s,e,'switch',i);}}
 }
 if(I.used(p)&&e.checkpointObject>=0){const o=q.objects[e.checkpointObject];I.capture(p,s,o.x,o.y);}
 if(World.used(p)){
  const id=World.at(p,s);if(id>=0){const r=World.config(p).portals[id];e.portal=id;if(!World.allowed(s,r)){e.portalBlocked=true;return e;}if(r.consume)I.change(p,s,r.slot,-r.value,e);if(r.to<0){s.won=true;emit(EVENTS.win,c.goalSound);return e;}World.remember(p,s);const hp=s.hp,inv=s.invulnerability;resetLevel(p,s,r.to);World.enter(p,s);s.hp=hp;s.invulnerability=inv;s.x=r.tx*16+2;s.y=r.ty*16+2;s.grounded=collider(p,s)(p.levels[s.level],s.x,s.y+1);O.refresh(level(p,s.level),s,camera(p,s),W,H);I.capture(p,s,r.tx,r.ty);emit(EVENTS.next,c.goalSound);}
  return e;
 }
 if(s.gate&&s.remaining===0&&overlap(s.x,s.y,q.gx*16+2,q.gy*16+2)){
  if(s.level+1>=p.levels.length){s.won=true;emit(EVENTS.win,c.goalSound);}
  else{s.checkpoint=s.score;resetLevel(p,s,s.level+1);if(I.used(p)){const n=level(p,s.level);I.capture(p,s,n.sx,n.sy);}emit(EVENTS.next,c.goalSound);}
 }
 return e;
}
function camera(p,s){const l=p.levels[s.level];return {x:clamp(s.x+PW/2-W/2,0,Math.max(0,l.w*16-W)),y:clamp(s.y+PH/2-H/2,0,Math.max(0,l.h*16-H))};}
function frame(base,count,tick,period,animate=true){return base+(animate?Math.floor(tick/period)%count:0);}
function demo(){
 const p=S.project();p.name='Original Skyline Relay';
 p.palette.splice(0,12,'#101929','#21364c','#f9cf76','#dcebf6','#192f43','#4b718b','#86e6be','#294c62','#fa8e76','#7188de','#3e526b','#132639');
 const tile=fn=>({w:16,h:16,p:Array.from({length:256},(_,i)=>fn(i%16,i>>4))});
 p.tiles=[tile((x,y)=>((x*7+y*11)%97===0?5:0)),tile((x,y)=>y===0?6:y<4?5:(x===0||y===15?0:((x+y)%9===0?1:4))),tile((x,y)=>y<3?9:y===3?3:(x%5===0?1:7))];
 const spr=(fn)=>({w:12,h:14,p:Array.from({length:168},(_,i)=>fn(i%12,Math.floor(i/12)))});
 const hero=n=>spr((x,y)=>x<1||x>10||y===0||y===13?0:y<4?2:y<6&&x>6?3:y>10&&((x+n*3)%8<4)?0:6);
 p.sprites=[hero(0),hero(1),spr((x,y)=>Math.abs(x-5.5)+Math.abs(y-6.5)<6?2:0),spr((x,y)=>x>0&&x<11&&y>2&&y<12?(y===6&&(x===3||x===8)?3:8):0),spr((x,y)=>y>5&&Math.abs(x-5.5)<(y-4)/1.4?8:0),spr((x,y)=>x>=2&&x<=9&&y>=2&&y<=11?(x===2||x===9||y===2||y===11?9:6):0)];
 p.tracks=[{name:'Jump',notes:[{hz:420,ms:45},{hz:700,ms:55}]},{name:'Token',notes:[{hz:880,ms:80}]},{name:'Damage',notes:[{hz:200,ms:130}]},{name:'Relay',notes:[{hz:550,ms:90},{hz:660,ms:90},{hz:820,ms:120}]}];
 const c={...config(p),sprite:0,frames:2,jumpSound:0,hurtSound:2,goalSound:3,levels:{}};
 p.levels=[S.level('Sky terraces',38,15),S.level('Relay station',44,16)];
 p.levels.forEach((l,i)=>{const ground=l.h-2;for(let x=0;x<l.w;x++)for(let y=ground;y<l.h;y++){const gap=i===0?x===13||x===14:x===19||x===20;let at=y*l.w+x;if(!gap){l.map[at]=1;l.col[at]=1;}}
  for(const [x,yy,n] of [[5,ground-3,4],[21,ground-3,5]])for(let j=0;j<n;j++){l.map[yy*l.w+x+j]=2;l.col[yy*l.w+x+j]=1;}
  const o=(type,x,y,sprite,required=false,range=0,speed=1,sound=-1)=>({type,x,y,sprite,frames:1,required,range,speed,sound});
  c.levels[i]={sx:1,sy:ground-1,gx:l.w-2,gy:ground-1,objects:[o('coin',4,ground-1,2,true,0,1,1),o('enemy',i===0?18:15,ground-1,3,false,2,1,-1),o('hazard',28,ground-1,4),o('trigger',l.w-5,ground-1,5,true,0,1,3)]};
 });p.platformer=c;return {p,bytes:null};
}
function visualDemo(){
 const data=demo(),p=data.p;p.name='Original Relay Rules';
 const r=(level,event,action,value,extra={})=>({...V.defaults(level),event,action,value,...extra});
 p.platformer.rules=[];
 for(let i=0;i<p.levels.length;i++)p.platformer.rules.push(
  r(i,'enter','gate',0),r(i,'collect','addVar',1,{subject:0}),r(i,'collect','score',15,{subject:0}),
  r(i,'near','mode',1,{subject:1,target:1}),r(i,'fire','pulse',0,{once:false}),
  r(i,'hit','disable',0,{subject:1,target:1}),r(i,'hit','score',20,{subject:1}),
  r(i,'trigger','gate',1,{subject:3,condition:'varGe',test:1}),r(i,'trigger','life',1,{subject:3})
 );
 return data;
}
function objectDemo(){
 const data=demo(),p=data.p;p.name='Original Object Engine Lab';
 const l=p.levels[0],q=p.platformer.levels[0],enemy=q.objects[1];
 // Original geometric animation frames, not ROM assets.
 const base=p.sprites.length,img=(color,kind)=>({w:12,h:14,p:Array.from({length:168},(_,i)=>{const x=i%12,y=Math.floor(i/12);return x>0&&x<11&&y>1&&y<12?(y===4&&(x===3||x===8)?3:y>9&&((x+kind)%4<2)?0:color):0;})});
 p.sprites.push(img(8,0),img(9,1),img(9,2),img(2,3));
 const b=(o,ai,extra={})=>({...O.defaults(o),ai,activation:'camera',margin:16,radius:112,animTicks:6,idle:{sprite:base,frames:1},move:{sprite:base+1,frames:2},air:{sprite:base+3,frames:1},...extra});
 enemy.x=22;enemy.behavior=b(enemy,'guard');enemy.speed=2;
 const hop={...enemy,x:32,range:2,speed:1};hop.behavior=b(hop,'hop',{radius:160,period:32});q.objects.push(hop);
 const idle={...enemy,x:9,range:0,speed:1};idle.behavior=b(idle,'idle');q.objects.push(idle);
 q.objects[0].behavior={...O.defaults(q.objects[0]),margin:16};q.objects[2].behavior={...O.defaults(q.objects[2]),margin:16};
 const e=p.platformer.levels[1].objects[1];e.behavior=b(e,'chase',{activation:'camera',margin:32});
 return data;
}
return {gui:Gui,cutscenes:Cut,npc:N,world:World,inventory:I,loadProgress,restoreProgress,eventSystem:Q,tileAt,objectDemo,objectEngine:O,actionEngine:J,entitySystem:G,visualDemo,W,H,TILE,PW,PH,MAX_OBJECTS,TYPES,EVENTS,solid,freeCell,config,level,diagnose,start,step,camera,frame,demo};
});
