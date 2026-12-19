/* MIT — native action editor and deterministic step bench. */
export function mountActions({S,E,J,X,Demo,getProject,loadDemo,download,onChange,openGame,openFSM}){
 const $=id=>document.getElementById(id),txt=(id,v)=>{$(id).textContent=String(v);},num=id=>Number($(id).value),val=id=>$(id).value;
 const O=E.objectEngine;let p,level=0,id=0,selected=-1,sim=null,events={},images=null;
 const info=(v,bad=false)=>{txt('actStatus',v);$('actStatus').classList.toggle('error',bad);};
 const guard=fn=>()=>{try{fn();}catch(e){info(e.message,true);}};
 const cfg=()=>J.config(p),machine=()=>p.stateMachine?.machine,scene=()=>E.level(p,level),obj=()=>scene().objects[id],bound=()=>J.has(cfg().bindings,level,id),dormant=()=>J.has(cfg().dormant,level,id);
 const options=(id,opts,v)=>{const e=$(id);e.replaceChildren(...opts.map(([k,t])=>{const o=document.createElement('option');o.value=String(k);o.textContent=String(t);return o;}));e.value=String(opts.some(([k])=>String(k)===String(v))?v:opts[0]?.[0]??'');};
 function rows(id,values){$(id).replaceChildren(...values.map(vals=>{const tr=document.createElement('tr');for(const v of vals){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}return tr;}));}
 const stateName=v=>machine()?.states.find(s=>s.value===v)?.name||v;
 const actionOptions=()=>cfg().actions.flatMap((a,i)=>a.level===level&&a.object===id?[[i,(i+1)+'. '+stateName(a.state)+' / '+a.phase+' / '+a.kind]]:[]);
 function fields(){
  const a=cfg().actions[selected];if(!a||a.level!==level||a.object!==id){selected=-1;return;}
  $('actState').value=String(a.state);$('actPhase').value=a.phase;$('actCondition').value=a.condition;$('actKind').value=a.kind;['A','B','C'].forEach((k,i)=>$('act'+k).value=String(a[['a','b','c'][i]]));help();
 }
 const hints={mode:['AI: 0 patrol / 1 idle / 2 chase / 3 guard / 4 hop','0','0'],velocity:['Скорость Y −16…8','0','0'],direction:['−1 влево / 1 вправо','0','0'],animation:['ID первого спрайта','# кадров 1…8','Тиков на кадр 1…60'],clearAnimation:['0','0','0'],sound:['ID музыкальной дорожки','0','0'],shot:['−1 влево / 0 текущая / 1 вправо','Скорость 1…6','TTL 1…120 тиков'],spawn:['ID зарезервированного объекта','0','0'],disable:['0','0','0']};
 function help(){const h=hints[val('actKind')]||hints.mode;['A','B','C'].forEach((k,i)=>txt('actLabel'+k,h[i]));}
 function refresh(){
  level=Math.min(level,p.levels.length-1);id=Math.max(0,Math.min(id,scene().objects.length-1));
  options('actLevel',p.levels.map((l,i)=>[i,l.name]),level);
  options('actObject',scene().objects.map((o,i)=>[i,'#'+i+' '+o.type+' ('+o.x+', '+o.y+')']),id);
  options('actState',(machine()?.states||[]).map(s=>[s.value,s.name+' ('+s.value+')']),val('actState'));
  options('actPhase',J.phases.filter(v=>v!=='death').map(v=>[v,v]),val('actPhase'));options('actCondition',J.conditions.map(v=>[v,v]),val('actCondition'));options('actKind',J.kinds.map(v=>[v,v]),val('actKind'));
  const list=actionOptions();if(!list.some(([i])=>i===selected))selected=list[0]?.[0]??-1;options('actRule',list,selected);fields();help();
  const b=bound(),d=dormant(),o=obj(),m=machine();$('actBind').disabled=!m||!o||o.type!=='enemy'||!o.behavior||b||d||!!E.entitySystem.at(p,level,id);
  $('actUnbind').disabled=!b;$('actDormant').disabled=!m||!o||o.required||b;$('actDormant').textContent=d?'Вернуть активный объект':'Резервировать слот';
  for(const k of ['actState','actPhase','actCondition','actKind','actA','actB','actC','actAdd'])$(k).disabled=!b;
  for(const k of ['actApply','actDelete','actUp','actDown'])$(k).disabled=selected===-1;
  txt('actSummary',cfg().bindings.length+' FSM-привязок · '+cfg().actions.length+' действий · '+cfg().dormant.length+' резервных слотов');
  txt('actObjectStatus',!o?'Добавьте объекты в Game Engine Pro.':b?'FSM подключён.':E.entitySystem.at(p,level,id)?'Типизированный объект: FSM редактируется в Game Entity System.':d?'Резервный (неактивен при старте).':!m?'Сначала создайте автомат в State Machine Recovery.':o.type==='enemy'&&!o.behavior?'Добавьте AI-профиль в Native Object Engine.':'Не привязан.');
  rows('actRules',cfg().actions.flatMap((a,i)=>a.level===level&&a.object===id?[[i+1,stateName(a.state),a.phase,a.condition,a.kind,[a.a,a.b,a.c].join(' / ')]]:[]));
  $('actHeader').disabled=!J.used(p);$('actZip').disabled=!J.used(p)||!E.diagnose(p).ok;
 }
 function image(im,transparent){const cv=document.createElement('canvas');cv.width=im.w;cv.height=im.h;const ctx=cv.getContext('2d');im.p.forEach((v,i)=>{if(v||!transparent){ctx.fillStyle=p.palette[v];ctx.fillRect(i%im.w,Math.floor(i/im.w),1,1);}});return cv;}
 function draw(){
  const ctx=$('actScreen').getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle=p.palette[0];ctx.fillRect(0,0,E.W,E.H);
  if(!sim){txt('actSimulation','Исправьте геометрию сцены в Game Engine Pro.');rows('actActors',[]);return;}
  const s=sim,l=p.levels[s.level],q=E.level(p,s.level),cam=E.camera(p,s),c=E.config(p);
  for(let y=Math.floor(cam.y/16);y<Math.min(l.h,Math.ceil((cam.y+E.H)/16));y++)for(let x=Math.floor(cam.x/16);x<Math.min(l.w,Math.ceil((cam.x+E.W)/16));x++)ctx.drawImage(images.tiles[E.tileAt(p,s,x,y)],x*16-cam.x,y*16-cam.y);
  const sprite=(k,x,y)=>{const im=p.sprites[k];ctx.drawImage(images.sprites[k],x-cam.x+Math.trunc((12-im.w)/2),y-cam.y+Math.trunc((14-im.h)/2));};
  q.objects.forEach((o,i)=>{const a=s.objects[i];if(O.active(a))sprite(O.frame(o,a,s,c.animTicks),a.x,a.y);});sprite(E.frame(c.sprite,c.frames,s.tick,c.animTicks,s.moving),s.x,s.y);
  for(const [bs,color] of [[s.pulses,2],[s.hostileShots||[],8]]){ctx.fillStyle=p.palette[color];for(const b of bs)if(b.ttl)ctx.fillRect(b.x-cam.x,b.y-cam.y,4,4);}
  txt('actSimulation','Тик '+s.tick+' · HP '+s.lives+' · Действий '+(events.actionCount||0)+' · Переходов '+(events.stateChanges||0)+' · Выстрелов '+(events.enemyShots||0)+' · Попаданий '+(events.enemyHits||0)+' · Spawn '+(events.spawns||0)+' · Sound '+(events.sound??-1)+(s.over?' · Игра окончена':s.won?' · Победа':''));
  rows('actActors',q.objects.map((o,i)=>{const a=s.objects[i];return [i,o.type,a.alive?(a.awake?'ACTIVE':'SLEEP'):'INACTIVE',a.action?stateName(a.action.fsm.value):'—',a.action?.fsm.age??'—',a.x+', '+a.y,a.vy,O.frame(o,a,s,c.animTicks)];}));
 }
 function reset(){events={};sim=E.diagnose(p).ok?E.start(p,level):null;images={tiles:p.tiles.map(t=>image(t,false)),sprites:p.sprites.map(t=>image(t,true))};draw();}
 function persist(c){S.validate({...p,actionEngine:c});p.actionEngine=c;refresh();reset();onChange?.();info('Действия сохранены в проекте.');}
 function show(){const next=getProject();if(next!==p){p=next;level=id=0;selected=-1;}refresh();reset();info('Выберите объект и назначьте действия состояния.');}
 const pair=()=>({level,object:id}),is=r=>r.level===level&&r.object===id;
 function form(){const read=k=>{if(!val(k).trim())throw Error('Введите параметр '+k);return num(k);};return {...pair(),state:num('actState'),phase:val('actPhase'),condition:val('actCondition'),kind:val('actKind'),a:read('actA'),b:read('actB'),c:read('actC')};}
 const edit=(fn)=>{const c=structuredClone(cfg());fn(c);persist(c);};
 $('actLevel').onchange=guard(()=>{level=num('actLevel');id=0;selected=-1;refresh();reset();});
 $('actObject').onchange=guard(()=>{id=num('actObject');selected=-1;refresh();});
 $('actRule').onchange=guard(()=>{selected=num('actRule');fields();});
 $('actKind').onchange=guard(()=>{help();const defaults={direction:[1,0,0],animation:[0,1,8],shot:[0,4,60]};['A','B','C'].forEach((k,i)=>$('act'+k).value=String((defaults[val('actKind')]||[0,0,0])[i]));});
 $('actBind').onclick=guard(()=>edit(c=>c.bindings.push(pair())));
 $('actUnbind').onclick=guard(()=>{if(confirm('Удалить привязку и все действия объекта?'))edit(c=>{c.bindings=c.bindings.filter(r=>!is(r));c.actions=c.actions.filter(r=>!is(r));});});
 $('actDormant').onclick=guard(()=>edit(c=>{if(dormant()){if(c.actions.some(r=>r.level===level&&r.kind==='spawn'&&r.a===id))throw Error('Сначала удалите действия spawn этого слота');c.dormant=c.dormant.filter(r=>!is(r));}else c.dormant.push(pair());}));
 $('actAdd').onclick=guard(()=>edit(c=>{const a=form();c.actions.push(a);selected=c.actions.length-1;}));$('actApply').onclick=guard(()=>edit(c=>{c.actions[selected]=form();}));
 $('actDelete').onclick=guard(()=>edit(c=>{c.actions.splice(selected,1);selected=-1;}));
 function move(dir){edit(c=>{const list=actionOptions().map(([i])=>i),other=list[list.indexOf(selected)+dir];if(other===undefined)return;[c.actions[selected],c.actions[other]]=[c.actions[other],c.actions[selected]];selected=other;});}
 $('actUp').onclick=guard(()=>move(-1));$('actDown').onclick=guard(()=>move(1));
 $('actDemo').onclick=guard(()=>{if(confirm('Открыть оригинальную тестовую сцену? Несохранённые изменения будут потеряны.')){loadDemo(Demo.demo());show();}});
 $('actGame').onclick=guard(()=>openGame(level,id));$('actFSM').onclick=guard(openFSM);
 $('actReset').onclick=guard(reset);
 function advance(n){if(!sim)throw Error('Нет корректной сцены');const mask=num('actInput');events={};for(let i=0;i<n;i++){const e=E.step(p,sim,{left:!!(mask&1),right:!!(mask&2),jump:!!(mask&4),fire:!!(mask&8)});for(const k of ['actionCount','stateChanges','enemyShots','enemyHits','spawns'])events[k]=(events[k]||0)+(e[k]||0);if(e.sound>=0)events.sound=e.sound;if(sim.won||sim.over)break;}draw();}
 $('actStep').onclick=guard(()=>advance(1));$('actRun').onclick=guard(()=>advance(30));
 $('actHeader').onclick=guard(()=>{download('game_actions.h',J.header(p));});
 $('actZip').onclick=guard(()=>download('PlatformGame.zip',X.zip(p),'application/zip'));
 return {show};
}
