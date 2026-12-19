const AI={patrol:'Патруль',idle:'Ожидание',chase:'Преследование',guard:'Охрана / возврат',hop:'Прыгающий'},ROLE={enemy:'Противник',coin:'Жетон',hazard:'Опасность',trigger:'Триггер'},POSE=['Покой','Ходьба','Воздух'];
export function mountObjectEngine({S,E,X,R,getProject,loadDemo,openEngine,download,status,onChange}){
 const O=E.objectEngine,$=id=>document.getElementById(id),txt=(id,v)=>{$(id).textContent=String(v);};
 let p=null,level=0,id=0,sim=null,clipboard=null,images=null;
 const msg=m=>txt('oeStatus',m),guard=fn=>()=>{try{fn();}catch(e){msg(e.message);}};
 function opts(id,values,value){const e=$(id);e.replaceChildren(...values.map(([v,t])=>{const o=document.createElement('option');o.value=String(v);o.textContent=t;return o;}));e.value=String(value);}
 function table(id,rows){$(id).replaceChildren(...rows.map(vals=>{const tr=document.createElement('tr');for(const v of vals){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}return tr;}));}
 const scene=()=>E.level(p,level),obj=()=>scene().objects[id];
 function num(key,min,max){const v=$(key).value.trim(),n=Number(v);if(!v||!Number.isInteger(n)||n<min||n>max)throw Error('Введите целое '+min+'–'+max+' · '+key);return n;}
 function fields(b,o){
  opts('oeAI',O.modes.filter(v=>o.type==='enemy'||v==='idle').map(v=>[v,AI[v]]),b.ai);
  $('oeActivation').value=b.activation;
  for(const k of ['margin','radius','jump','gravity','period','animTicks'])$('oe_'+k).value=String(b[k]);
  for(const k of O.poses){opts('oe_'+k+'Sprite',p.sprites.map((im,i)=>[i,'#'+i+' · '+im.w+'×'+im.h]),b[k].sprite);$('oe_'+k+'Frames').value=String(b[k].frames);}
 }
 function selected(){
  const q=scene(),o=obj();opts('oeObject',q.objects.length?q.objects.map((o,i)=>[i,'#'+i+' '+ROLE[o.type]+' ('+o.x+', '+o.y+')']):[[-1,'Нет объектов']],o?id:-1);
  const disabled=!o;for(const k of ['oeObject','oeAI','oeActivation','oeApply','oeRemove','oeCopy','oePaste','oe_margin','oe_radius','oe_jump','oe_gravity','oe_period','oe_animTicks',...O.poses.flatMap(k=>['oe_'+k+'Sprite','oe_'+k+'Frames'])])$(k).disabled=disabled;
  $('oeRemove').disabled=!o?.behavior;$('oePaste').disabled=!o||!clipboard||(o.type!=='enemy'&&clipboard.ai!=='idle');
  if(o){fields(o.behavior||O.defaults(o),o);txt('oeObjectInfo',ROLE[o.type]+' · клетка '+o.x+', '+o.y+' · скорость '+o.speed+' px/тик · '+(o.behavior?'Профиль сохранён':'Стандартный объект; примените профиль'));}else txt('oeObjectInfo','Добавьте объект в Game Engine Pro.');
  const d=E.diagnose(p),n=O.entries(p).length;txt('oeCount',n+' профилей · '+O.payload(p)+' B логических данных');
  table('oeDefinitions',q.objects.map((o,i)=>[i,ROLE[o.type],o.x+', '+o.y,o.behavior?AI[o.behavior.ai]:'Стандартный',o.behavior?.activation==='camera'?'Камера + '+o.behavior.margin+' px':'Всегда',o.behavior?O.poses.map(k=>'#'+o.behavior[k].sprite+'×'+o.behavior[k].frames).join(' / '):'#'+o.sprite+'×'+o.frames]));
  txt('oeCpp',O.header(p));$('oeZip').disabled=!d.ok||!n;$('oeHeader').disabled=!n;
  txt('oeDiagnostics',d.ok?'Геометрия и профили проверены.':d.issues.join(' · '));
 }
 function canvasFor(im,transparent){const cv=document.createElement('canvas');cv.width=im.w;cv.height=im.h;const ctx=cv.getContext('2d');for(let i=0;i<im.p.length;i++){const v=im.p[i];if(transparent&&!v)continue;ctx.fillStyle=p.palette[v];ctx.fillRect(i%im.w,Math.floor(i/im.w),1,1);}return cv;}
 function rebuildImages(){images={tiles:p.tiles.map(t=>canvasFor(t,false)),sprites:p.sprites.map(t=>canvasFor(t,true))};}
 function draw(){
  const s=sim,cv=$('oeScreen'),ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle=p.palette[0];ctx.fillRect(0,0,E.W,E.H);
  if(!s){txt('oeSimulation','Нет корректной сцены.');table('oeActors',[]);return;}
  const l=p.levels[s.level],q=E.level(p,s.level),cam=E.camera(p,s),c=E.config(p);
  for(let y=Math.floor(cam.y/16);y<Math.min(l.h,Math.ceil((cam.y+E.H)/16));y++)for(let x=Math.floor(cam.x/16);x<Math.min(l.w,Math.ceil((cam.x+E.W)/16));x++)ctx.drawImage(images.tiles[E.tileAt(p,s,x,y)],x*16-cam.x,y*16-cam.y);
  const sprite=(x,y,k)=>{const im=p.sprites[k];ctx.drawImage(images.sprites[k],x-cam.x+Math.trunc((12-im.w)/2),y-cam.y+Math.trunc((14-im.h)/2));};
  ctx.strokeStyle='#7fe5c2';ctx.strokeRect(q.gx*16-cam.x+1,q.gy*16-cam.y+1,14,14);
  q.objects.forEach((o,i)=>{const a=s.objects[i];if(O.active(a))sprite(a.x,a.y,O.frame(o,a,s,c.animTicks));});
  ctx.fillStyle=p.palette[2];for(const b of s.pulses)if(b.ttl)ctx.fillRect(b.x-cam.x,b.y-cam.y,4,4);
  ctx.fillStyle=p.palette[8];for(const b of s.hostileShots||[])if(b.ttl)ctx.fillRect(b.x-cam.x,b.y-cam.y,4,4);
  sprite(s.x,s.y,E.frame(c.sprite,c.frames,s.tick,c.animTicks,s.moving));
  const awake=s.objects.filter(O.active).length,asleep=s.objects.filter(a=>a.alive&&!a.awake).length;txt('oeSimulation',l.name+' · тик '+s.tick+' · камера '+cam.x+', '+cam.y+' · активны '+awake+' · спят '+asleep+' · X '+s.x+' · HP '+s.lives+(s.over?' · Игра окончена':s.won?' · Победа':''));
  table('oeActors',q.objects.map((o,i)=>{const a=s.objects[i];return [i,ROLE[o.type],a.alive?(a.awake?'ACTIVE':'SLEEP'):'REMOVED',o.behavior?AI[O.modes[a.mode]]:'Стандартный',a.x+', '+a.y,a.vy,o.behavior?POSE[a.pose]:'—',O.frame(o,a,s,c.animTicks),o.behavior?a.age:'—'];}));
 }
 function resetSim(){rebuildImages();sim=E.diagnose(p).ok?E.start(p,level):null;draw();}
 function render(){level=Math.min(level,p.levels.length-1);id=Math.max(0,Math.min(id,scene().objects.length-1));opts('oeLevel',p.levels.map((l,i)=>[i,(i+1)+'. '+l.name]),level);selected();resetSim();}
 function show(){const now=getProject();if(now!==p){p=now;level=id=0;clipboard=null;}render();msg('Выберите объект, сохраните профиль и проверьте его на испытательном стенде.');}
 const change=()=>{render();onChange?.();};
 $('oeLevel').onchange=guard(()=>{level=Number($('oeLevel').value);id=0;render();});
 $('oeObject').onchange=guard(()=>{id=Number($('oeObject').value);selected();});
 $('oeApply').onclick=guard(()=>{
  const o=obj();if(!o)throw Error('Нет объекта');
  const b={version:1,ai:$('oeAI').value,activation:$('oeActivation').value,margin:num('oe_margin',0,128),radius:num('oe_radius',16,256),jump:num('oe_jump',4,16),gravity:num('oe_gravity',1,3),period:num('oe_period',8,180),animTicks:num('oe_animTicks',1,60)};
  for(const k of O.poses)b[k]={sprite:Number($('oe_'+k+'Sprite').value),frames:num('oe_'+k+'Frames',1,8)};
  O.assign(p,level,id,b);change();msg('Профиль объекта #'+id+' сохранён.');
 });
 $('oeRemove').onclick=guard(()=>{O.assign(p,level,id,null);change();msg('Возвращено стандартное поведение.');});
 $('oeCopy').onclick=guard(()=>{clipboard=structuredClone(obj().behavior||O.defaults(obj()));selected();msg('Профиль скопирован. Выберите другой совместимый объект.');});
 $('oePaste').onclick=guard(()=>{if(!clipboard)throw Error('Нет скопированного профиля');O.assign(p,level,id,clipboard);change();msg('Профиль применён к объекту #'+id);});
 $('oeDemo').onclick=guard(()=>{if(!confirm('Открыть оригинальный Object Engine Lab?'))return;const d=E.objectDemo();R.setEnabled(d.p,true);loadDemo(d);p=getProject();level=id=0;clipboard=null;render();onChange?.();msg('Демо: охранник, прыгающий противник, ожидание, преследование и камера.');});
 $('oeEngine').onclick=guard(()=>openEngine(level,id));
 $('oeHeader').onclick=guard(()=>download('object_behaviors.h',O.header(p)));
 $('oeZip').onclick=guard(()=>{download('PlatformGame.zip',X.zip(p),'application/zip');status('PlatformGame.zip · Native Object Engine');});
 $('oeReset').onclick=guard(resetSim);
 function advance(n,input){if(!sim)throw Error('Исправьте сцену');for(let i=0;i<n&&!sim.over&&!sim.won;i++)E.step(p,sim,i===0?input:{...input,jump:false,fire:false});draw();}
 for(const [id,n,input] of [['oeStep',1,{}],['oeLeft',30,{left:true}],['oeRight',30,{right:true}],['oeJump',1,{jump:true}],['oeJumpRight',30,{right:true,jump:true}],['oeFire',1,{fire:true}]])$(id).onclick=guard(()=>advance(n,input));
 return {show};
}
