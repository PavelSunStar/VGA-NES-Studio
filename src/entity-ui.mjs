/* MIT — reusable entity library editor with atomic saves and native test bench. */
export function mountEntities({S,E,X,Demo,getProject,loadDemo,download,onChange,openGame}){
 const G=E.entitySystem,J=E.actionEngine,O=E.objectEngine,$=id=>document.getElementById(id),txt=(id,v)=>{$(id).textContent=String(v);},val=id=>$(id).value;
 let p,level=0,object=0,typeId=-1,sim=null,images=null,events={};
 const cfg=()=>G.config(p),current=()=>cfg().types.find(t=>t.id===typeId),scene=()=>E.level(p,level),obj=()=>scene().objects[object],bound=()=>G.at(p,level,object);
 const note=(v,bad=false)=>{txt('entStatus',v);$('entStatus').classList.toggle('error',bad);};
 const guard=fn=>()=>{try{fn();}catch(e){note(e.message,true);}};
 const options=(id,items,value)=>{const e=$(id);e.replaceChildren(...items.map(([v,t])=>{const o=document.createElement('option');o.value=String(v);o.textContent=t;return o;}));e.value=String(items.some(([v])=>v===value)?value:items[0]?.[0]??'');};
 function table(id,rows){$(id).replaceChildren(...rows.map(vals=>{const tr=document.createElement('tr');for(const v of vals){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}return tr;}));}
 const numbers=['sprite','frames','range','speed','sound','health','touchDamage','points'];
 const field=k=>'ent'+k[0].toUpperCase()+k.slice(1),read=(id)=>{const text=val(id).trim(),n=Number(text);if(!text||!Number.isInteger(n))throw Error('Введите целое число: '+id);return n;},parse=id=>{try{return JSON.parse(val(id));}catch(e){throw Error('Ошибка JSON в '+id+': '+e.message);}};
 function typeFields(){
  const t=current();$('entTypeEdit').hidden=!t;
  if(!t)return;
  $('entName').value=t.name;options('entRole',G.roles.map(r=>[r,r]),t.role);
  for(const k of numbers)$(field(k)).value=String(t[k]);
  for(const k of ['behavior','machine','actions'])$(field(k)).value=JSON.stringify(t[k],null,2);
  $('entImportFSM').disabled=!p.stateMachine?.machine;
  txt('entTypeInfo','ID '+t.id+' · '+cfg().bindings.filter(b=>b.type===t.id).length+' экземпляров · '+(t.machine?t.machine.states.length+' состояний / '+t.machine.rules.length+' переходов':'без FSM')+' · '+t.actions.length+' действий');
 }
 function render(){
  level=Math.min(level,p.levels.length-1);object=Math.max(0,Math.min(object,scene().objects.length-1));const c=cfg();
  options('entLevel',p.levels.map((l,i)=>[i,l.name]),level);options('entObject',scene().objects.map((o,i)=>[i,'#'+i+' '+o.type+' ('+o.x+', '+o.y+')']),object);
  if(!current())typeId=c.types[0]?.id??-1;
  options('entType',c.types.map(t=>[t.id,t.name+' · '+t.role]),typeId);
  typeFields();
  $('entDuplicate').disabled=!current();$('entDelete').disabled=!current();$('entBind').disabled=!obj()||!current()||obj().type!==current().role||bound()?.id===typeId||!!p.actionEngine?.bindings.some(b=>b.level===level&&b.object===object);
  $('entUnbind').disabled=!bound();$('entNew').disabled=c.types.length>=32;$('entHeader').disabled=!G.used(p);$('entZip').disabled=!G.used(p)||!E.diagnose(p).ok;
  txt('entSummary',c.types.length+' типов · '+c.bindings.length+' экземпляров · '+J.plan(p).machines.length+' активных FSM · '+(G.used(p)?G.payload(p)+J.payload(p):0)+' B логических таблиц');
  txt('entObjectInfo',!obj()?'Нет объекта: добавьте его в Game Engine Pro.':bound()?'Тип: '+bound().name:'Свободный экземпляр · назначьте совместимый тип.');
  ['health','invulnerability','damage'].forEach(k=>$('entPlayer'+k).value=String(c.player[k]));
  table('entTypes',c.types.map(t=>[t.id,t.name,t.role,t.health,t.touchDamage,t.points,t.machine?.states.length??0,c.bindings.filter(b=>b.type===t.id).length]));
 }
 function image(im,transparent){const cv=document.createElement('canvas');cv.width=im.w;cv.height=im.h;const ctx=cv.getContext('2d');im.p.forEach((v,i)=>{if(v||!transparent){ctx.fillStyle=p.palette[v];ctx.fillRect(i%im.w,Math.floor(i/im.w),1,1);}});return cv;}
 function draw(){
  const ctx=$('entScreen').getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle=p.palette[0];ctx.fillRect(0,0,E.W,E.H);
  if(!sim){txt('entSimulation','Исправьте геометрию сцены.');table('entActors',[]);return;}
  const s=sim,l=p.levels[s.level],q=E.level(p,s.level),cam=E.camera(p,s),c=E.config(p);
  for(let y=Math.floor(cam.y/16);y<Math.min(l.h,Math.ceil((cam.y+E.H)/16));y++)for(let x=Math.floor(cam.x/16);x<Math.min(l.w,Math.ceil((cam.x+E.W)/16));x++)ctx.drawImage(images.tiles[E.tileAt(p,s,x,y)],x*16-cam.x,y*16-cam.y);
  const sprite=(k,x,y)=>{const im=p.sprites[k];ctx.drawImage(images.sprites[k],x-cam.x+Math.trunc((12-im.w)/2),y-cam.y+Math.trunc((14-im.h)/2));};
  q.objects.forEach((o,i)=>{const a=s.objects[i],t=G.at(p,s.level,i);if(O.active(a)){sprite(O.frame(o,a,s,c.animTicks),a.x,a.y);if(t?.role==='enemy'){ctx.fillStyle='#451f2b';ctx.fillRect(a.x-cam.x,a.y-cam.y-4,12,2);ctx.fillStyle='#77dfa8';ctx.fillRect(a.x-cam.x,a.y-cam.y-4,Math.ceil(12*a.hp/t.health),2);}}});
  sprite(E.frame(c.sprite,c.frames,s.tick,c.animTicks,s.moving),s.x,s.y);
  for(const [bs,color] of [[s.pulses,2],[s.hostileShots||[],8]]){ctx.fillStyle=p.palette[color];for(const b of bs)if(b.ttl)ctx.fillRect(b.x-cam.x,b.y-cam.y,4,4);}
  txt('entSimulation','Тик '+s.tick+' · HP '+(s.hp??'—')+' / '+(G.used(p)?cfg().player.health:'—')+' · Жизни '+s.lives+' · Защита '+(s.invulnerability||0)+' · Очки '+s.score+' · Урон '+(events.damageTaken||0)+' · Урон врагам '+(events.enemyDamage||0)+' · Побеждено '+(events.entityDeaths||0)+(s.over?' · Игра окончена':s.won?' · Победа':''));
  table('entActors',q.objects.map((o,i)=>{const a=s.objects[i],t=G.at(p,s.level,i),m=t?.machine??p.stateMachine?.machine,v=a.action?.fsm.value;return [i,t?.name??o.type,a.alive?(a.awake?'ACTIVE':'SLEEP'):'INACTIVE',t?.role==='enemy'?a.hp+' / '+t.health:'—',a.action?(m?.states.find(x=>x.value===v)?.name??v):'—',a.action?.fsm.age??'—',a.x+', '+a.y];}));
 }
 function reset(){events={};sim=E.diagnose(p).ok?E.start(p,level):null;images={tiles:p.tiles.map(t=>image(t,false)),sprites:p.sprites.map(t=>image(t,true))};draw();}
 function persist(c){G.apply(p,c,S.validate);render();reset();onChange?.();note('Библиотека и экземпляры сохранены.');}
 function edit(fn){const c=structuredClone(cfg());fn(c);persist(c);}
 function show(){const next=getProject();if(next!==p){p=next;level=object=0;typeId=-1;}render();reset();note('Создайте тип из объекта, настройте характеристики и назначьте экземплярам.');}
 function newId(c){for(let i=0;i<256;i++)if(!c.types.some(t=>t.id===i))return i;throw Error('Нет свободного ID');}
 function form(){const t=current(),next={...t,name:val('entName').trim(),role:val('entRole')};for(const k of numbers)next[k]=read(field(k));for(const k of ['behavior','machine','actions'])next[k]=parse(field(k));return next;}
 $('entType').onchange=guard(()=>{typeId=read('entType');render();});
 $('entLevel').onchange=guard(()=>{level=read('entLevel');object=0;render();reset();});
 $('entObject').onchange=guard(()=>{object=read('entObject');if(bound())typeId=bound().id;render();});
 $('entNew').onclick=guard(()=>edit(c=>{typeId=newId(c);c.types.push(G.template(typeId,obj()));}));
 $('entDuplicate').onclick=guard(()=>edit(c=>{const t=structuredClone(current());typeId=newId(c);t.id=typeId;t.name='Entity_'+typeId;c.types.push(t);}));
 $('entDelete').onclick=guard(()=>edit(c=>{if(c.bindings.some(b=>b.type===typeId))throw Error('Сначала отвяжите экземпляры этого типа');if(confirm('Удалить тип?'))c.types=c.types.filter(t=>t.id!==typeId);}));
 $('entApply').onclick=guard(()=>edit(c=>{const t=form();c.types=c.types.map(x=>x.id===typeId?t:x);}));
 $('entBind').onclick=guard(()=>edit(c=>{c.bindings=c.bindings.filter(b=>b.level!==level||b.object!==object);c.bindings.push({level,object,type:typeId});}));
 $('entUnbind').onclick=guard(()=>edit(c=>{c.bindings=c.bindings.filter(b=>b.level!==level||b.object!==object);}));
 $('entPlayerApply').onclick=guard(()=>edit(c=>{for(const k of ['health','invulnerability','damage'])c.player[k]=read('entPlayer'+k);}));
 $('entStarter').onclick=guard(()=>{$('entMachine').value=JSON.stringify({initial:0,states:[{value:0,name:'Idle'},{value:1,name:'Attack'}],rules:[{from:0,to:1,inputMask:8,inputValue:8,minAge:0,maxAge:65535},{from:1,to:0,inputMask:8,inputValue:0,minAge:3,maxAge:65535}]},null,2);$('entActions').value=JSON.stringify([{state:1,phase:'enter',condition:'always',kind:'shot',a:0,b:4,c:60}],null,2);note('Шаблон записан в редактор; нажмите Применить тип.');});
 $('entImportFSM').onclick=guard(()=>{if(!p.stateMachine?.machine)throw Error('Нет общего автомата');$('entMachine').value=JSON.stringify(p.stateMachine.machine,null,2);$('entActions').value='[]';note('Автомат скопирован; добавьте действия и примените тип.');});
 $('entDemo').onclick=guard(()=>{if(confirm('Открыть оригинальную лабораторию? Несохранённые изменения будут потеряны.')){loadDemo(Demo.demo());show();}});
 $('entGame').onclick=guard(()=>openGame(level,object));
 $('entReset').onclick=guard(reset);
 function advance(n){if(!sim)throw Error('Нет корректной сцены');const mask=read('entInput');events={};for(let i=0;i<n;i++){const e=E.step(p,sim,{left:!!(mask&1),right:!!(mask&2),jump:!!(mask&4),fire:!!(mask&8)});for(const k of ['damageTaken','enemyDamage','entityDeaths'])events[k]=(events[k]||0)+(e[k]||0);if(sim.won||sim.over)break;}draw();}
 $('entStep').onclick=guard(()=>advance(1));$('entRun').onclick=guard(()=>advance(30));
 $('entHeader').onclick=guard(()=>download('entity_types.h',G.header(p)));$('entZip').onclick=guard(()=>download('PlatformGame.zip',X.zip(p),'application/zip'));
 return {show};
}
