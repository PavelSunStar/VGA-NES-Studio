/* MIT — Game Event System editor and deterministic simulation bench. */
export function mountEvents({S,E,X,Demo,getProject,loadDemo,download,onChange,openGame}){
 const Q=E.eventSystem,I=E.inventory,G=E.entitySystem,O=E.objectEngine,$=id=>document.getElementById('ev'+id),txt=(id,v)=>$(id).textContent=String(v),val=id=>$(id).value;
 let p,level=0,di=-1,si=-1,ri=-1,sim=null,images=null,log=[],last={};
 const cfg=()=>Q.config(p),scene=()=>E.level(p,level),types=()=>G.config(p).types.filter(t=>t.machine),type=()=>types().find(t=>t.id===Number(val('Type'))),doorPairs=()=>cfg().doors.flatMap((d,i)=>d.level===level?[[i,'#'+i+' ('+d.x+', '+d.y+')']]:[]),pairs=a=>a.map(x=>[x,x]);
 function note(s,bad=false){txt('Status',s);$('Status').classList.toggle('error',bad);}
 const guard=fn=>()=>{try{fn();}catch(e){note(e.message,true);}};
 const read=id=>{if(val(id).trim()===''||!Number.isInteger(Number(val(id))))throw Error('Введите целое число: '+id);return Number(val(id));};
 function opts(id,items,v){const e=$(id);e.replaceChildren(...items.map(([value,label])=>{const o=document.createElement('option');o.value=String(value);o.textContent=String(label);return o;}));e.value=String(items.some(([x])=>String(x)===String(v))?v:items[0]?.[0]??'');}
 function table(id,rows){$(id).replaceChildren(...rows.map(row=>{const tr=document.createElement('tr');for(const cell of row){const td=document.createElement('td');td.textContent=String(cell);tr.append(td);}return tr;}));}
 function doorFields(){const d=cfg().doors[di]??{x:Math.min(scene().sx+2,p.levels[level].w-1),y:scene().sy,closedTile:Math.min(1,p.tiles.length-1),openTile:0,initialOpen:false};for(const [id,v] of [['X',d.x],['Y',d.y]])$(id).value=String(v);
 const ts=p.tiles.map((_,i)=>[i,'Тайл #'+i]);opts('ClosedTile',ts,d.closedTile);opts('OpenTile',ts,d.openTile);$('InitialOpen').checked=d.initialOpen;$('DeleteDoor').disabled=di<0;}
 function stateFields(from,to){const m=type()?.machine,items=(m?.states||[]).map(s=>[s.value,s.value+' · '+s.name]);opts('From',items,from);opts('To',items,to??items[1]?.[0]);}
 function sensorFields(){const r=cfg().sensors[si];opts('Type',types().map(t=>[t.id,t.name]),r?.type);stateFields(r?.from,r?.to);opts('SensorCondition',pairs(Q.sensors),r?.condition);$('SensorValue').value=String(r?.value??64);$('MinAge').value=String(r?.minAge??0);$('MaxAge').value=String(r?.maxAge??65535);$('SaveSensor').disabled=!type();$('DeleteSensor').disabled=si<0;}
 function ruleFields(r=cfg().rules[ri]){
  opts('Event',pairs(Q.events),r?.event);opts('Condition',pairs(Q.conditions.filter(k=>I.used(p)||!['itemGe','flagEq'].includes(k))),r?.condition);opts('Action',pairs(Q.actions.filter(k=>I.used(p)||!['setFlag','giveItem','takeItem'].includes(k))),r?.action??'setVar');$('Period').value=String(r?.period||60);$('Test').value=String(r?.test??0);$('Value').value=String(r?.value??1);$('Once').checked=!!r?.once;ruleDependencies(r?.subject,r?.slot,r?.target);$('DeleteRule').disabled=ri<0;
 }
 function ruleDependencies(subject=val('Subject'),slot=val('Slot'),target=val('Target')){
  const event=val('Event'),condition=val('Condition'),action=val('Action'),roles={switch:['trigger'],collect:['coin'],hit:['enemy'],death:['enemy'],contact:['enemy','hazard']},vars=Array.from({length:8},(_,i)=>[i,'V'+i]);
  opts('Subject',[[-1,'Любой / без объекта'],...scene().objects.flatMap((o,i)=>roles[event]?.includes(o.type)?[[i,'#'+i+' '+o.type]]:[])],subject);
  const itemPairs=I.config(p).items.map(t=>[t.id,t.name]),flagPairs=Array.from({length:16},(_,i)=>[i,'F'+i]);
  opts('Slot',condition==='itemGe'?itemPairs:condition==='flagEq'?flagPairs:condition.startsWith('door')?doorPairs():condition.startsWith('var')?vars:[[0,'—']],slot);
  opts('Target',action==='setFlag'?flagPairs:['giveItem','takeItem'].includes(action)?itemPairs:action.endsWith('Door')?doorPairs():action.endsWith('Var')?vars:[[-1,'—']],target);
  $('Period').disabled=event!=='timer';$('Test').disabled=condition==='always'||condition.startsWith('door');$('Value').disabled=action.endsWith('Door');$('SaveRule').disabled=!val('Slot')||!val('Target');
 }
 function priorityButtons(){for(const [prefix,i,n] of [['Sensor',si,cfg().sensors.length],['Rule',ri,cfg().rules.length]])for(const [suffix,dir] of [['Up',-1],['Down',1]])$(prefix+suffix).disabled=i<0||i+dir<0||i+dir>=n;}
 function render(){
  level=Math.max(0,Math.min(level,p.levels.length-1));const c=cfg();if(!c.doors[di]||c.doors[di].level!==level)di=-1;if(!c.sensors[si])si=-1;if(!c.rules[ri]||c.rules[ri].level!==level)ri=-1;
  opts('Level',p.levels.map((l,i)=>[i,(i+1)+'. '+l.name]),level);
  opts('Door',[[-1,'+ Новая дверь'],...doorPairs()],di);doorFields();
  opts('Sensor',[[-1,'+ Новый переход'],...c.sensors.map((r,i)=>[i,'#'+i+' · '+(types().find(t=>t.id===r.type)?.name??r.type)+' · '+r.from+' → '+r.to+' · '+r.condition])],si);sensorFields();
  opts('Rule',[[-1,'+ Новое правило'],...c.rules.flatMap((r,i)=>r.level===level?[[i,'#'+i+' · '+r.event+' → '+r.action]]:[])],ri);ruleFields();priorityButtons();
  table('Rules',c.rules.flatMap((r,i)=>r.level===level?[[i,r.event+(r.event==='timer'?' / '+r.period+'t':r.subject>=0?' #'+r.subject:''),r.condition+(r.condition.startsWith('var')?' V'+r.slot+' : '+r.test:r.condition.startsWith('door')?' #'+r.slot:['scoreGe','itemGe','flagEq'].includes(r.condition)?' #'+r.slot+' : '+r.test:''),r.action+(r.target>=0?' #'+r.target:'')+' '+(!r.action.endsWith('Door')?r.value:''),r.once?'1×':'↻']]:[]));
  txt('Summary',c.sensors.length+' / 128 переходов · '+c.doors.length+' / 32 дверей · '+c.rules.length+' / 96 правил');
  $('Header').disabled=!Q.used(p);$('Zip').disabled=!Q.used(p)||!E.diagnose(p).ok;
 }
 function image(im,mask){const cv=document.createElement('canvas');cv.width=im.w;cv.height=im.h;const ctx=cv.getContext('2d');im.p.forEach((n,i)=>{if(n||!mask){ctx.fillStyle=p.palette[n];ctx.fillRect(i%im.w,Math.floor(i/im.w),1,1);}});return cv;}
 function draw(){const ctx=$('Screen').getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle=p.palette[0];ctx.fillRect(0,0,E.W,E.H);if(!sim){txt('Hud','Исправьте ошибки сцены.');table('Actors',[]);table('DoorState',[]);return;}
  const s=sim,l=p.levels[s.level],q=E.level(p,s.level),cam=E.camera(p,s),c=E.config(p);
  for(let y=Math.floor(cam.y/16);y<Math.min(l.h,Math.ceil((cam.y+E.H)/16));y++)for(let x=Math.floor(cam.x/16);x<Math.min(l.w,Math.ceil((cam.x+E.W)/16));x++)ctx.drawImage(images.tiles[E.tileAt(p,s,x,y)],x*16-cam.x,y*16-cam.y);
  const drawSprite=(id,x,y)=>{const im=p.sprites[id];ctx.drawImage(images.sprites[id],x-cam.x+Math.trunc((12-im.w)/2),y-cam.y+Math.trunc((14-im.h)/2));};
  q.objects.forEach((o,i)=>{const a=s.objects[i];if(O.active(a))drawSprite(O.frame(o,a,s,c.animTicks),a.x,a.y);});
  drawSprite(E.frame(c.sprite,c.frames,s.tick,c.animTicks,s.moving),s.x,s.y);
  for(const [bs,color] of [[s.pulses,2],[s.hostileShots||[],8]]){ctx.fillStyle=p.palette[color];for(const b of bs)if(b.ttl)ctx.fillRect(b.x-cam.x,b.y-cam.y,4,4);}
  txt('Hud','Тик '+s.tick+' · X '+s.x+' Y '+s.y+' · HP '+(s.hp??'—')+' · Жизни '+s.lives+' · FSM Δ '+(last.stateChanges||0)+' · События '+(last.eventCount||0)+' · '+(s.over?'GAME OVER':s.won?'WIN':''));
  txt('Vars',s.vars.map((v,i)=>'V'+i+'='+v).join(' · ')+' · Выход '+(s.gate?'открыт':'закрыт'));
  txt('Log',log.slice(-8).join(' | '));
  table('DoorState',cfg().doors.flatMap((d,i)=>d.level===s.level?[[i,d.x+', '+d.y,s.eventDoors?.[i]?'OPEN':'CLOSED',s.eventDoors?.[i]?'нет':'есть']]:[]));
  table('Actors',q.objects.map((o,i)=>{const a=s.objects[i],t=G.at(p,s.level,i),v=a.action?.fsm.value;return [i,t?.name??o.type,a.alive?(a.awake?'ACTIVE':'SLEEP'):'INACTIVE',t?.machine?.states.find(x=>x.value===v)?.name??v??'—',a.action?.fsm.age??'—',a.hp??'—',a.x+', '+a.y];}));
 }
 function reset(){log=[];last={};sim=E.diagnose(p).ok?E.start(p,level):null;images={tiles:p.tiles.map(t=>image(t,false)),sprites:p.sprites.map(t=>image(t,true))};draw();}
 function persist(c,inv=p.inventory){const next={...p,eventSystem:c};if(inv!==undefined)next.inventory=inv;S.validate(next);p.eventSystem=c;if(inv!==undefined)p.inventory=inv;render();reset();onChange?.();note('Таблицы сохранены в проекте.');}
 function edit(fn){const c=structuredClone(cfg());fn(c);persist(c);}
 function show(){const next=getProject();if(p!==next){p=next;level=0;di=si=ri=-1;}render();reset();note('Создайте дверь и привяжите правило к триггеру, таймеру или другому событию.');}
 function save(list,i,data){edit(c=>{if(i<0)c[list].push(data);else c[list][i]=data;});}
 function move(list,i,dir){edit(c=>{const j=i+dir;if(i<0||j<0||j>=c[list].length)return;[c[list][i],c[list][j]]=[c[list][j],c[list][i]];if(list==='rules')ri=j;else si=j;});}
 $('Level').onchange=guard(()=>{level=read('Level');di=ri=-1;render();reset();});
 $('Door').onchange=guard(()=>{di=read('Door');doorFields();});$('Sensor').onchange=guard(()=>{si=read('Sensor');sensorFields();priorityButtons();});$('Rule').onchange=guard(()=>{ri=read('Rule');ruleFields();priorityButtons();});
 $('Type').onchange=guard(()=>stateFields());for(const id of ['Event','Condition','Action'])$(id).onchange=guard(()=>ruleDependencies());
 $('SaveDoor').onclick=guard(()=>save('doors',di,{level,x:read('X'),y:read('Y'),closedTile:read('ClosedTile'),openTile:read('OpenTile'),initialOpen:$('InitialOpen').checked}));
 $('DeleteDoor').onclick=guard(()=>{if(di>=0&&confirm('Удалить дверь и связанные с ней правила?')){const c=Q.deleteDoor(cfg(),di),inv=I.used(p)?I.deleteDoor(p.inventory,di):undefined;di=ri=-1;persist(c,inv);}});
 $('SaveSensor').onclick=guard(()=>{const condition=val('SensorCondition');save('sensors',si,{type:read('Type'),from:read('From'),to:read('To'),condition,value:['near','far','lowHp'].includes(condition)?read('SensorValue'):0,minAge:read('MinAge'),maxAge:read('MaxAge')});});
 $('DeleteSensor').onclick=guard(()=>edit(c=>{if(si>=0)c.sensors.splice(si,1);si=-1;}));
 $('SaveRule').onclick=guard(()=>{const event=val('Event'),condition=val('Condition'),action=val('Action');save('rules',ri,{level,event,subject:read('Subject'),period:event==='timer'?read('Period'):0,condition,slot:read('Slot'),test:condition.startsWith('var')||['scoreGe','itemGe','flagEq'].includes(condition)?read('Test'):0,action,target:read('Target'),value:action.endsWith('Door')?0:read('Value'),once:$('Once').checked});});
 $('DeleteRule').onclick=guard(()=>edit(c=>{if(ri>=0)c.rules.splice(ri,1);ri=-1;}));
 for(const [prefix,list,get] of [['Sensor','sensors',()=>si],['Rule','rules',()=>ri]])for(const [suffix,dir] of [['Up',-1],['Down',1]])$(prefix+suffix).onclick=guard(()=>move(list,get(),dir));
 $('Demo').onclick=guard(()=>{if(!confirm('Открыть Original Game Event Lab? Текущий проект будет заменён.'))return;loadDemo(Demo.demo());show();note('Идите RIGHT к переключателю: он откроет дверь #0. Охранник реагирует на близость; через 90 тиков дверь попытается закрыться.');});
 $('Game').onclick=guard(()=>openGame(level,0));$('Header').onclick=guard(()=>download('game_events.h',Q.header(p),'text/plain'));$('Zip').onclick=guard(()=>download('PlatformGame.zip',X.zip(p),'application/zip'));
 $('Reset').onclick=guard(reset);
 function ticks(n){if(!sim)throw Error('Исправьте сцену');const mask=read('Input');for(let i=0;i<n;i++){last=E.step(p,sim,{left:!!(mask&1),right:!!(mask&2),jump:!!(mask&4),fire:!!(mask&8)});if(last.eventCount||last.stateChanges)log.push('t'+sim.tick+': событий '+(last.eventCount||0)+' #'+(last.lastEvent??-1)+' · FSM Δ '+(last.stateChanges||0)+(last.doorBlocked?' · дверь занята':''));}log=log.slice(-32);draw();}
 $('Step').onclick=guard(()=>ticks(1));$('Step30').onclick=guard(()=>ticks(30));opts('Input',[[0,'NONE'],[1,'LEFT'],[2,'RIGHT'],[4,'JUMP'],[6,'RIGHT + JUMP'],[8,'FIRE'],[10,'RIGHT + FIRE']],0);
 return {show};
}
