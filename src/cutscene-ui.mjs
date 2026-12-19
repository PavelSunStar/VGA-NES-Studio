/* MIT — timeline authoring, deterministic scrubbing, and local audio preview. */
const LABELS={camera:'Камера',actor:'Анимация',caption:'Реплики',sound:'Звук',variable:'События / V'};
export function mountCutscenes({S,E,X,Demo,getProject,loadDemo,download,onChange=()=>{},openGame=()=>{}}){
 const C=E.cutscenes,$=id=>document.getElementById('cs'+id),el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 let p=null,level=0,index=-1,time=0,playing=false,raf=0,last=0,acc=0,audio=null,nodes=[],audioVersion=0,tiles=[],sprites=[];
 const message=(s,bad=false)=>{$('Status').textContent=s;$('Status').className=bad?'error':'muted';};
 const guard=fn=>(...args)=>{try{return fn(...args);}catch(e){message(e.message,true);}};
 const v=id=>$(id).value,num=id=>{const value=v(id);if(value===''||!Number.isInteger(Number(value)))throw Error('Введите целое число: '+id);return Number(value);};
 const opts=(id,items,selected)=>{const e=$(id);e.replaceChildren(...items.map(([k,t])=>{const o=el('option',t);o.value=String(k);return o;}));e.value=String(selected);};
 const q=()=>p&&C.clip(p,level),lanes=C.TYPES;
 function stopAudio(){audioVersion++;for(const n of nodes)try{n.stop();}catch{}nodes=[];}
 function sound(track){const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC||$('Mute').checked||!p.tracks[track])return;stopAudio();const version=audioVersion;
  (async()=>{if(!audio)audio=new AC();await audio.resume();if(version!==audioVersion)return;let at=audio.currentTime+.01;
   for(const n of p.tracks[track].notes){const len=n.ms/1000;if(n.hz){const o=audio.createOscillator(),g=audio.createGain();o.type='square';o.frequency.value=n.hz;g.gain.value=.04;o.connect(g);g.connect(audio.destination);o.start(at);o.stop(at+len);nodes.push(o);}at+=len;}
  })().catch(()=>{});
 }
 function pause(){playing=false;if(raf)cancelAnimationFrame(raf);raf=0;last=acc=0;stopAudio();$('Play').disabled=!q();$('Pause').disabled=true;}
 function commit(clips){pause();const cutscenes={version:1,clips};const platformer=p.platformer||E.config(p);S.validate({...p,cutscenes,platformer});p.platformer=platformer;p.cutscenes=cutscenes;onChange();}
 function changeClip(next){const clips=C.config(p).clips.filter(c=>c.level!==level);if(next)clips.push(next);clips.sort((a,b)=>a.level-b.level);commit(clips);}
 function summary(k){if(k.type==='camera')return 'X '+k.x+' / Y '+k.y;if(k.type==='actor')return '#'+k.sprite+' ×'+k.frames+' · '+k.x+','+k.y+(k.visible?'':' · скрыт');if(k.type==='caption')return k.text||'(очистить)';if(k.type==='sound')return p.tracks[k.track].name;return 'V'+k.slot+' = '+k.value;}
 function keyForm(){
  const a=q()?.keys[index]||{at:time,type:v('Type')||'camera',x:0,y:0,sprite:0,frames:1,period:6,visible:true,text:'',track:0,slot:0,value:0};
  $('At').value=String(a.at);$('Type').value=a.type;
  for(const [id,key,def] of [['X','x',0],['Y','y',0],['Frames','frames',1],['Period','period',6],['Text','text',''],['Slot','slot',0],['Value','value',0]])$(id).value=String(a[key]??def);
  opts('Sprite',p.sprites.map((s,i)=>[i,'#'+i+' · '+s.w+'×'+s.h]),a.sprite??0);opts('Track',p.tracks.map((s,i)=>[i,s.name]),a.track??0);$('Visible').checked=a.visible!==false;$('DeleteKey').disabled=index<0;fields();
 }
 function fields(){const t=v('Type');$('Position').hidden=!['camera','actor'].includes(t);$('Actor').hidden=t!=='actor';$('Caption').hidden=t!=='caption';$('Sound').hidden=t!=='sound';$('Variable').hidden=t!=='variable';const l=p.levels[level];$('PositionHint').textContent=t==='camera'?'Камера: 0–'+Math.max(0,l.w*16-320)+' × 0–'+Math.max(0,l.h*16-240)+' px':'Актёр: координаты в пикселях карты (не коллизия)';}
 function timeline(){
  const c=q(),duration=c?.duration||1;
  $('Timeline').replaceChildren(...lanes.map(type=>{
   const lane=el('div');lane.className='cs-lane';const title=el('div',LABELS[type]);title.className='cs-lane-label';const bar=el('div');bar.className='cs-lane-track';
   for(let i=0;i<5;i++){const g=el('span');g.className='cs-gridline';g.style.left=(i*25)+'%';bar.append(g);}
   for(const [i,k] of (c?.keys||[]).entries()){if(k.type!==type)continue;const b=el('button',k.type==='sound'?'♪':k.type==='variable'?'V'+k.slot:'◆');b.className='cs-key'+(i===index?' selected':'');b.style.left=(100*k.at/Math.max(1,duration-1))+'%';b.title=k.at+' · '+summary(k);b.setAttribute('aria-label',LABELS[type]+' '+k.at+': '+summary(k));b.onclick=guard(()=>{pause();index=i;time=k.at;render();});bar.append(b);}
   const head=el('span');head.className='cs-playhead';head.style.left=(100*time/Math.max(1,duration-1))+'%';bar.append(head);lane.append(title,bar);return lane;
  }));
 }
 function draw(){
  const c=q(),ctx=$('Preview').getContext('2d'),l=p.levels[level],cfg=E.config(p),sc=E.level(p,level),f=C.sample(c,time);ctx.imageSmoothingEnabled=false;
  ctx.fillStyle=p.palette[0];ctx.fillRect(0,0,320,240);
  const cam=f?.camera||{x:Math.max(0,Math.min(l.w*16-320,sc.sx*16+2+6-160)),y:Math.max(0,Math.min(l.h*16-240,sc.sy*16+2+7-120))};
  for(let y=Math.floor(cam.y/16);y<Math.min(l.h,Math.ceil((cam.y+240)/16));y++)for(let x=Math.floor(cam.x/16);x<Math.min(l.w,Math.ceil((cam.x+320)/16));x++)ctx.drawImage(tiles[l.map[y*l.w+x]],x*16-cam.x,y*16-cam.y);
  const actor=(x,y,id)=>{const im=p.sprites[id];ctx.drawImage(sprites[id],x-cam.x+Math.trunc((12-im.w)/2),y-cam.y+Math.trunc((14-im.h)/2));};
  for(const o of sc.objects)actor(o.x*16+2,o.y*16+2,o.sprite);
  for(const n of p.npcSystem?.npcs||[])if(n.level===level)actor(n.x*16+2,n.y*16+2,n.sprite);
  actor(sc.sx*16+2,sc.sy*16+2,cfg.sprite);
  if(f?.actor)actor(f.actor.x,f.actor.y,f.actor.sprite);
  $('PreviewCaption').textContent=f?.caption||'—';$('Frame').textContent='Тик '+time+' / '+(c?.duration||0)+' · '+(time/60).toFixed(2)+' с · Камера '+cam.x+','+cam.y+(f?.actor?' · Спрайт #'+f.actor.sprite:'');
  const vars=new Map();for(const k of c?.keys||[])if(k.at<=time&&k.type==='variable')vars.set(k.slot,k.value);
  $('PreviewEvents').textContent=(f?.events.map(k=>summary(k)).join(' · ')||'Нет события в этом тике')+(vars.size?' | '+[...vars].map(([i,n])=>'V'+i+'='+n).join(' · '):'');
  $('Seek').value=String(time);
  for(const e of $('Timeline').querySelectorAll?.('.cs-playhead')||[])e.style.left=(100*time/Math.max(1,(c?.duration||1)-1))+'%';
 }
 function render(){
  const c=q();$('Editor').hidden=!c;
  opts('Level',p.levels.map((l,i)=>[i,(i+1)+'. '+l.name+(C.clip(p,i)?' ●':'')]),level);
  $('Name').value=c?.name||'Scene intro';$('Duration').value=String(c?.duration||180);
  $('ClipDelete').disabled=!c;$('Zip').disabled=$('Headers').disabled=$('Animations').disabled=!C.used(p);$('Game').disabled=!E.diagnose(p).ok;
  $('Summary').textContent=C.config(p).clips.length+' / '+C.MAX_CLIPS+' сцен · '+(c?.keys.length||0)+' / '+C.MAX_KEYS+' ключей · 60 ticks/s';
  if(!c){$('Play').disabled=true;return;}
  time=Math.min(time,c.duration-1);$('Seek').max=String(c.duration-1);
  if(index>=c.keys.length)index=-1;
  opts('Key', [[-1,'+ Новый ключ'],...c.keys.map((k,i)=>[i,k.at+' · '+LABELS[k.type]+' · '+summary(k)])],index);
  keyForm();timeline();draw();$('Play').disabled=playing;$('Pause').disabled=!playing;
 }
 function cache(im,transparent){const canvas=el('canvas');canvas.width=im.w;canvas.height=im.h;const ctx=canvas.getContext('2d');for(let i=0;i<im.p.length;i++){const k=im.p[i];if(transparent&&!k)continue;ctx.fillStyle=p.palette[k];ctx.fillRect(i%im.w,Math.floor(i/im.w),1,1);}return canvas;}
 function show(){const next=getProject();pause();if(p!==next){p=next;level=C.config(p).clips[0]?.level||0;time=0;index=-1;}level=Math.min(level,p.levels.length-1);tiles=p.tiles.map(im=>cache(im,false));sprites=p.sprites.map(im=>cache(im,true));render();}
 $('Demo').onclick=guard(()=>{if(confirm('Открыть оригинальный пример? Несохранённые изменения будут потеряны.')){pause();loadDemo(Demo.demo());show();message('Original Beacon Courier: две сцены готовы.');}});
 $('Level').onchange=guard(()=>{pause();level=num('Level');index=-1;time=0;render();});
 $('ClipSave').onclick=guard(()=>{changeClip({level,name:v('Name').trim(),duration:num('Duration'),keys:q()?.keys||[]});render();message('Сцена сохранена.');});
 $('ClipDelete').onclick=guard(()=>{changeClip(null);index=-1;time=0;render();message('Сцена удалена.');});
 $('Key').onchange=guard(()=>{pause();index=num('Key');if(index>=0)time=q().keys[index].at;render();});
 $('Type').onchange=guard(fields);
 $('SaveKey').onclick=guard(()=>{const c=q(),k={type:v('Type'),at:num('At')};
  if(['camera','actor'].includes(k.type))Object.assign(k,{x:num('X'),y:num('Y')});
  if(k.type==='actor')Object.assign(k,{sprite:num('Sprite'),frames:num('Frames'),period:num('Period'),visible:$('Visible').checked});
  if(k.type==='caption')k.text=v('Text');if(k.type==='sound')k.track=num('Track');if(k.type==='variable')Object.assign(k,{slot:num('Slot'),value:num('Value')});
  const keys=c.keys.slice();if(index<0)keys.push(k);else keys[index]=k;keys.sort((a,b)=>a.at-b.at||lanes.indexOf(a.type)-lanes.indexOf(b.type));changeClip({...c,keys});index=keys.indexOf(k);time=k.at;render();message('Ключ сохранён.');
 });
 $('DeleteKey').onclick=guard(()=>{if(index<0)return;const c=q(),keys=c.keys.filter((_,i)=>i!==index);changeClip({...c,keys});index=-1;render();message('Ключ удалён.');});
 $('Seek').oninput=guard(()=>{pause();time=num('Seek');draw();if(index<0)$('At').value=String(time);});
 $('Step').onclick=guard(()=>{pause();time=Math.min(q().duration-1,time+1);draw();if(index<0)$('At').value=String(time);});
 $('Reset').onclick=guard(()=>{pause();time=0;draw();if(index<0)$('At').value='0';});
 $('Mute').onchange=()=>{if($('Mute').checked)stopAudio();};
 function playTick(){for(const k of C.sample(q(),time).events)if(k.type==='sound')sound(k.track);}
 function loop(now){if(!playing)return;if(!last)last=now;acc+=Math.min(250,now-last);last=now;while(acc>=1000/60&&playing){acc-=1000/60;if(time>=q().duration-1){pause();break;}time++;playTick();}draw();if(playing)raf=requestAnimationFrame(loop);}
 $('Play').onclick=guard(()=>{if(!q()||playing)return;if(time>=q().duration-1)time=0;playing=true;last=acc=0;$('Play').disabled=true;$('Pause').disabled=false;playTick();draw();raf=requestAnimationFrame(loop);});
 $('Pause').onclick=pause;$('Headers').onclick=guard(()=>download('cutscenes.h',C.header(p,'cutscenes')));$('Animations').onclick=guard(()=>download('animations.h',C.header(p,'animations')));$('Zip').onclick=guard(()=>download('PlatformGame.zip',X.zip(p),'application/zip'));$('Game').onclick=guard(()=>{pause();openGame(level);});
 return {show,hide:pause};
}
