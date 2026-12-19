/* MIT — native inventory authoring and portable checkpoint laboratory. */
export function mountInventory({S,E,X,Demo,getProject,loadDemo,download,onChange,openGame,openEvents,storage=globalThis.localStorage}){
 const I=E.inventory,G=E.entitySystem,O=E.objectEngine,$=id=>document.getElementById('iv'+id),txt=(id,v)=>$(id).textContent=String(v),val=id=>$(id).value;
 let p,level=0,selected=-1,pi=-1,li=-1,ci=-1,sim=null,last={},images=null;
 const cfg=()=>I.config(p),scene=()=>E.level(p,level),itemPairs=kind=>cfg().items.filter(t=>!kind||t.kind===kind).map(t=>[t.id,'#'+t.id+' '+t.name]),byId=id=>I.item(p,id);
 function note(v,bad=false){txt('Status',v);$('Status').classList.toggle('error',bad);}
 const guard=fn=>()=>{try{fn();}catch(e){note(e.message,true);}};
 const read=id=>{if(val(id).trim()===''||!Number.isInteger(Number(val(id))))throw Error('Введите число: '+id);return Number(val(id));};
 function opts(id,items,v){const e=$(id);e.replaceChildren(...items.map(([k,t])=>{const o=document.createElement('option');o.value=String(k);o.textContent=String(t);return o;}));e.value=String(items.some(([k])=>String(k)===String(v))?v:items[0]?.[0]??'');}
 function table(id,rows){$(id).replaceChildren(...rows.map(row=>{const tr=document.createElement('tr');for(const cell of row){const td=document.createElement('td');if(cell&&typeof cell==='object')td.append(cell);else td.textContent=String(cell);tr.append(td);}return tr;}));}
 function objects(kind){return scene().objects.flatMap((o,i)=>o.type===kind?[[i,'#'+i+' ('+o.x+', '+o.y+')']]:[]);}
 function itemFields(){const t=byId(selected)||{name:'New item',kind:'key',max:3,initial:0,sprite:0,effect:0};$('Name').value=t.name;opts('Kind',I.kinds.map(k=>[k,k]),t.kind);for(const [id,k] of [['Max','max'],['Initial','initial'],['Effect','effect']])$(id).value=String(t[k]);opts('Sprite',p.sprites.flatMap((a,i)=>a.w<=16&&a.h<=16?[[i,'#'+i+' · '+a.w+'×'+a.h]]:[]),t.sprite);$('DeleteItem').disabled=selected<0;}
 function pickupFields(){const b=cfg().pickups[pi];opts('Coin',objects('coin'),b?.object);opts('PickupItem',itemPairs(),b?.item);$('Amount').value=String(b?.amount??1);$('DeletePickup').disabled=pi<0;$('SavePickup').disabled=!val('Coin')||!val('PickupItem');}
 function lockFields(){const b=cfg().locks[li];opts('Door',(p.eventSystem?.doors||[]).flatMap((d,i)=>d.level===level&&!d.initialOpen?[[i,'#'+i+' ('+d.x+', '+d.y+')']]:[]),b?.door);opts('Key',itemPairs('key'),b?.item);$('KeyAmount').value=String(b?.amount??1);$('Consume').checked=b?.consume??true;$('SaveLock').disabled=!val('Door')||!val('Key');$('DeleteLock').disabled=li<0;}
 function checkpointFields(){const b=cfg().checkpoints[ci];opts('Trigger',objects('trigger'),b?.object);$('DeleteCheckpoint').disabled=ci<0;$('SaveCheckpoint').disabled=!val('Trigger');}
 function render(){
  const c=cfg();level=Math.min(level,p.levels.length-1);if(!byId(selected))selected=-1;if(c.pickups[pi]?.level!==level)pi=-1;if(p.eventSystem?.doors[c.locks[li]?.door]?.level!==level)li=-1;if(c.checkpoints[ci]?.level!==level)ci=-1;
  $('Author').hidden=!I.used(p);$('Bench').hidden=!I.used(p);$('Activate').disabled=I.used(p);$('Header').disabled=!I.used(p);$('Zip').disabled=!I.used(p)||!E.diagnose(p).ok;
  txt('Summary',c.items.length+' / 32 предметов · '+c.pickups.length+' привязок · '+c.locks.length+' замков · '+c.checkpoints.length+' checkpoint · save '+I.size(p)+' B');
  opts('Level',p.levels.map((l,i)=>[i,l.name]),level);opts('Item',[[-1,'+ Новый предмет'],...itemPairs()],selected);itemFields();
  opts('Pickup',[[-1,'+ Новая привязка'],...c.pickups.flatMap((b,i)=>b.level===level?[[i,'#'+b.object+' → '+byId(b.item)?.name]]:[])],pi);pickupFields();
  opts('Lock',[[-1,'+ Новый замок'],...c.locks.flatMap((b,i)=>p.eventSystem?.doors[b.door]?.level===level?[[i,'Дверь #'+b.door+' ← '+byId(b.item)?.name]]:[])],li);lockFields();
  opts('Checkpoint',[[-1,'+ Новый checkpoint'],...c.checkpoints.flatMap((b,i)=>b.level===level?[[i,'Trigger #'+b.object]]:[])],ci);checkpointFields();
  table('Definitions',c.items.map(t=>[t.id,t.name,t.kind,t.max,t.initial,t.effect,'#'+t.sprite]));
 }
 function image(im,mask){const cv=document.createElement('canvas');cv.width=im.w;cv.height=im.h;const ctx=cv.getContext('2d');im.p.forEach((n,i)=>{if(n||!mask){ctx.fillStyle=p.palette[n];ctx.fillRect(i%im.w,Math.floor(i/im.w),1,1);}});return cv;}
 function icon(id){const cv=document.createElement('canvas');cv.width=cv.height=20;const ctx=cv.getContext('2d');ctx.drawImage(images.sprites[id],2,2);return cv;}
 function draw(){
  if(!I.used(p))return;const ctx=$('Screen').getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle=p.palette[0];ctx.fillRect(0,0,E.W,E.H);
  if(!sim){txt('Hud','Исправьте геометрию.');return;}
  const s=sim,l=p.levels[s.level],q=E.level(p,s.level),c=E.config(p),cam=E.camera(p,s);
  for(let y=Math.floor(cam.y/16);y<Math.min(l.h,Math.ceil((cam.y+E.H)/16));y++)for(let x=Math.floor(cam.x/16);x<Math.min(l.w,Math.ceil((cam.x+E.W)/16));x++)ctx.drawImage(images.tiles[E.tileAt(p,s,x,y)],x*16-cam.x,y*16-cam.y);
  if(E.world.used(p))for(const r of E.world.config(p).portals)if(r.from===s.level){ctx.strokeStyle=E.world.allowed(s,r)?'#80e7c5':'#ff9d78';ctx.strokeRect(r.x*16-cam.x+1,r.y*16-cam.y+1,13,13);}
  const sprite=(k,x,y)=>{const im=p.sprites[k];ctx.drawImage(images.sprites[k],x-cam.x+Math.trunc((12-im.w)/2),y-cam.y+Math.trunc((14-im.h)/2));};
  q.objects.forEach((o,i)=>{const a=s.objects[i];if(O.active(a))sprite(O.frame(o,a,s,c.animTicks),a.x,a.y);});
  sprite(E.frame(c.sprite,c.frames,s.tick,c.animTicks,s.moving),s.x,s.y);for(const [bs,color] of [[s.pulses,2],[s.hostileShots||[],8]]){ctx.fillStyle=p.palette[color];for(const b of bs)if(b.ttl)ctx.fillRect(b.x-cam.x,b.y-cam.y,4,4);}
  txt('Hud','Тик '+s.tick+' · '+l.name+' · HP '+s.hp+'/'+G.config(p).player.health+' · Жизни '+s.lives+' · Очки '+s.score+' · Урон '+I.damage(p,s)+' · X '+s.x+' Y '+s.y+(s.over?' · GAME OVER':s.won?' · WIN':''));
  txt('Saved','Checkpoint: '+p.levels[s.saved.level].name+' ('+s.saved.x+', '+s.saved.y+') · очки '+s.saved.score+' · '+I.size(p)+' B. Сохраняется состояние на checkpoint, не текущий кадр.');
  txt('Flags',s.progress.flags.map((v,i)=>'F'+i+'='+v).join(' · '));txt('Last','Получено '+(last.itemsGranted||0)+' · потрачено '+(last.itemsSpent||0)+' · замки '+(last.unlocks||0)+(last.checkpointObject>=0?' · CHECKPOINT':''));
  table('Bag',cfg().items.map(t=>[icon(t.sprite),t.name,t.kind,s.progress.qty[t.id]+' / '+t.max,t.id===s.progress.equipped?'EQUIPPED':t.kind==='weapon'&&t.effect?'+'+t.effect:t.kind==='heal'?'+'+t.effect+' HP':'—']));
  table('Locks',cfg().locks.map(b=>['#'+b.door,byId(b.item)?.name,b.amount,b.consume?'расходуется':'остаётся',s.progress.unlocked[b.door]?'UNLOCKED':'LOCKED']));
  opts('UseItem',cfg().items.filter(t=>['weapon','heal'].includes(t.kind)&&s.progress.qty[t.id]).map(t=>[t.id,t.name]),Number(val('UseItem')));
  $('Use').disabled=!val('UseItem'); // id 0 is a nonempty string when selected.
 }
 function reset(){last={};if(!I.used(p)){sim=null;return;}sim=E.diagnose(p).ok?E.start(p,level):null;images={tiles:p.tiles.map(t=>image(t,false)),sprites:p.sprites.map(t=>image(t,true))};draw();}
 function persist(c){const next={...p,inventory:c};S.validate(next);p.inventory=c;render();reset();onChange?.();note('Таблицы сохранены. Старые save несовместимы после изменения игры.');}
 function save(list,i,data){const c=structuredClone(cfg());if(i<0)c[list].push(data);else c[list][i]=data;persist(c);}
 function remove(list,i){const c=structuredClone(cfg());c[list].splice(i,1);persist(c);}
 function show(){const next=getProject();if(p!==next){p=next;level=0;selected=pi=li=ci=-1;}render();reset();note(I.used(p)?'Соберите предметы и испытайте ключ, экипировку и checkpoint.':'Включите систему для вашего проекта или откройте оригинальное демо.');}
 const simReady=()=>{if(!sim)throw Error('Сначала запустите стенд');};
 $('Activate').onclick=guard(()=>{const platformer=structuredClone(E.config(p));for(let i=0;i<p.levels.length;i++)if(!platformer.levels[i])platformer.levels[i]=E.level(p,i);const next={...p,platformer,entitySystem:p.entitySystem||G.fresh(),eventSystem:p.eventSystem||E.eventSystem.fresh(),inventory:I.fresh()};S.validate(next);Object.assign(p,{platformer:next.platformer,entitySystem:next.entitySystem,eventSystem:next.eventSystem,inventory:next.inventory});show();onChange?.();note('Инвентарь включён. Добавьте предметы и привязки в сценах.');});
 $('Demo').onclick=guard(()=>{if(confirm('Открыть Original Inventory Relay? Текущий проект будет заменён.')){loadDemo(Demo.demo());show();note('RIGHT + +30 тиков: ключ, оружие и ремонт. Затем вправо + FIRE, чтобы открыть дверь и пройти к checkpoint.');}});
 $('Level').onchange=guard(()=>{level=read('Level');pi=li=ci=-1;render();reset();});
 $('Item').onchange=guard(()=>{selected=read('Item');itemFields();});$('Pickup').onchange=guard(()=>{pi=read('Pickup');pickupFields();});$('Lock').onchange=guard(()=>{li=read('Lock');lockFields();});$('Checkpoint').onchange=guard(()=>{ci=read('Checkpoint');checkpointFields();});
 $('Kind').onchange=guard(()=>{const kind=val('Kind');if(kind==='weapon')$('Max').value='1';$('Effect').value=kind==='heal'?'2':kind==='weapon'?'1':'0';});
 $('SaveItem').onclick=guard(()=>{const kind=val('Kind'),id=selected<0?Array.from({length:32},(_,i)=>i).find(i=>!byId(i)):selected;if(id===undefined)throw Error('Лимит 32 предмета');const t={id,name:val('Name').trim(),kind,max:kind==='weapon'?1:read('Max'),initial:read('Initial'),sprite:read('Sprite'),effect:['weapon','heal'].includes(kind)?read('Effect'):0};save('items',cfg().items.findIndex(t=>t.id===id),t);selected=id;render();});
 $('DeleteItem').onclick=guard(()=>{const id=selected;if(id<0)return;if(E.npc.referencesItem(p,id)||p.worldGraph?.portals.some(r=>r.condition==='itemGe'&&r.slot===id)||cfg().pickups.some(b=>b.item===id)||cfg().locks.some(b=>b.item===id)||(p.eventSystem?.rules||[]).some(r=>r.condition==='itemGe'&&r.slot===id||['giveItem','takeItem'].includes(r.action)&&r.target===id))throw Error('Сначала удалите привязки, замки и правила предмета');if(confirm('Удалить предмет?')){remove('items',cfg().items.findIndex(t=>t.id===id));selected=-1;render();}});
 $('SavePickup').onclick=guard(()=>save('pickups',pi,{level,object:read('Coin'),item:read('PickupItem'),amount:read('Amount')}));
 $('DeletePickup').onclick=guard(()=>{if(pi>=0){remove('pickups',pi);pi=-1;render();}});
 $('SaveLock').onclick=guard(()=>save('locks',li,{door:read('Door'),item:read('Key'),amount:read('KeyAmount'),consume:$('Consume').checked}));
 $('DeleteLock').onclick=guard(()=>{if(li>=0){remove('locks',li);li=-1;render();}});
 $('SaveCheckpoint').onclick=guard(()=>save('checkpoints',ci,{level,object:read('Trigger')}));
 $('DeleteCheckpoint').onclick=guard(()=>{if(ci>=0){remove('checkpoints',ci);ci=-1;render();}});
 $('Reset').onclick=guard(reset);
 function ticks(n){simReady();const mask=read('Input');let tally={itemsGranted:0,itemsSpent:0,unlocks:0,checkpointObject:-1};for(let i=0;i<n;i++){const e=E.step(p,sim,{left:!!(mask&1),right:!!(mask&2),jump:!!(mask&4),fire:!!(mask&8)});for(const k of ['itemsGranted','itemsSpent','unlocks'])tally[k]+=e[k]||0;if(e.checkpointObject>=0)tally.checkpointObject=e.checkpointObject;}last=tally;draw();}
 $('Step').onclick=guard(()=>ticks(1));$('Step30').onclick=guard(()=>ticks(30));opts('Input',[[0,'NONE'],[1,'LEFT'],[2,'RIGHT'],[4,'JUMP'],[6,'RIGHT + JUMP'],[8,'FIRE'],[10,'RIGHT + FIRE']],0);
 $('Use').onclick=guard(()=>{simReady();const id=read('UseItem'),t=byId(id),ok=t.kind==='weapon'?I.equip(p,sim,id):I.useHeal(p,sim,id);draw();note(ok?'Предмет применён.':'Предмет недоступен или HP уже полное.');});
 $('SaveLocal').onclick=guard(()=>{simReady();I.saveLocal(p,sim,storage);note('Checkpoint сохранён в браузере.');});
 $('LoadLocal').onclick=guard(()=>{simReady();E.loadProgress(p,sim,I.loadLocal(p,storage));last={};draw();note('Checkpoint восстановлен из браузера.');});
 $('SaveFile').onclick=guard(()=>{simReady();download('checkpoint.nvgasav',I.encode(p,sim),'application/octet-stream');});
 $('OpenFile').onclick=guard(()=>$('File').click());$('File').onchange=async()=>{try{simReady();const f=$('File').files[0];if(!f)return;if(f.size!==I.size(p))throw Error('Неверный размер save');E.loadProgress(p,sim,new Uint8Array(await f.arrayBuffer()));last={};draw();note('Checkpoint восстановлен из файла.');}catch(e){note(e.message,true);}finally{$('File').value='';}};
 $('Game').onclick=guard(()=>openGame(level));$('Events').onclick=guard(openEvents);$('Header').onclick=guard(()=>download('inventory.h',I.header(p)));$('Zip').onclick=guard(()=>download('PlatformGame.zip',X.zip(p),'application/zip'));
 return {show};
}
