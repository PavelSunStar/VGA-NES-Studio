import {makeRecovery,DEMO_SCRIPT,parseScript,formatScript,MAX_FRAMES} from './recovery-core.mjs?v=0.18.0';
import {mountChrCatalog} from './chr-catalog-ui.mjs?v=1';
import {mountMetasprite} from './metasprite-ui.mjs?v=3';
import {compareRecovery} from './research-compare.mjs?v=1';
import {hex} from './nes-debugger.mjs?v=0.8.0';
export function mountRecovery({S,A,G,Demo,getSource,loadDemo,download,status,onImport,onNamed,openPorting}){
 const C=makeRecovery({S,A,G,Demo}),$=id=>document.getElementById(id),txt=(id,v)=>{$(id).textContent=String(v);};
 const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=String(t);return e;};
 const row=(values,fn)=>{const r=el('tr');for(const v of values)r.append(el('td',v));if(fn)r.onclick=fn;return r;};
 const addr=(v,w=4)=>v==null?'—':'$'+hex(v,w),pct=(n,d)=>d?Math.round(n/d*100)+'%':'—',types={'moving slot':'Движение','stationary slot':'Неподвижный','single sample':'1 отсчёт','slot jump':'Скачок слота','appear':'Появление','hide':'Скрытие','overlap begin':'Начало overlap','overlap end':'Конец overlap'};
 let comparison=null,comparePage=0;
 let epoch=0,busy=false,result=null,trackId=0,eventId=0,frame=0,trackPage=0,changePage=0,source='original';
 const data=()=>getSource(source),report=()=>result?.report,track=()=>report()?.tracks[trackId];
 const say=(v,bad=false)=>{txt('recStatus',v);status(v,bad);};
 const chr=mountChrCatalog({getReport:report,getProject:()=>data().project,G,download,onImport,say});
 const meta=mountMetasprite({getReport:report,getProject:()=>data().project,G,S,download,onImport,say,isBusy:()=>busy});
 function opts(id,items,selected){const e=$(id);e.replaceChildren(...items.map(([v,t])=>{const o=el('option',t);o.value=String(v);return o;}));e.value=items.length?String(selected??items[0][0]):'';}
 function controls(){const ok=!!data().bytes;
  for(const id of ['recDemo','recSource','recScript','recWarm','recPortScript'])$(id).disabled=busy;
  $('recRun').disabled=busy||!ok;$('recCancel').disabled=!busy;$('recExport').disabled=!result||busy;
  $('recCompare').disabled=!result||busy||!ok;$('recCompareExport').disabled=!comparison||busy;$('recCompareResults').hidden=!comparison;
  $('recResults').hidden=!result;$('recOpenPorting').disabled=busy;meta.collectionControls();
 }
 function stop(keepCollection=false){epoch++;busy=false;result=null;comparison=null;comparePage=0;trackId=eventId=frame=trackPage=changePage=0;meta.reset(keepCollection);controls();}
 function show(){source=$('recSource').value;controls();if(!result)say(data().bytes?'Готово: выберите сценарий и запишите кадры.':'Откройте ROM или загрузите оригинальное демо.');}
 function drawArt(id){const a=report().arts[id],c=el('canvas');c.width=a.w;c.height=a.h;c.className='rec-art-canvas';const ctx=c.getContext('2d');
  for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){const v=a.p[y*a.w+x];ctx.fillStyle=v===32?((x+y)&1?'#2a3a48':'#192630'):a.colors[v];ctx.fillRect(x,y,1,1);}return c;}
 function trackRows(){
  const r=report();if(!r)return;const q=$('recFilter').value,ts=r.tracks.filter(t=>q==='all'||q==='moving'&&t.kind==='moving slot'||q==='animated'&&t.artIds.length>1||q==='linked'&&t.links.length);
  trackPage=Math.max(0,Math.min(trackPage,Math.ceil(ts.length/50)-1));const page=ts.slice(trackPage*50,trackPage*50+50);
  $('recTrackRows').replaceChildren(...page.map(t=>{const n=row(['#'+t.id,'OAM '+t.slot,t.start+'–'+t.end,types[t.kind],t.moves.x+' / '+t.moves.y,t.artIds.length,t.cycle?'Повтор':'—',t.links.length],()=>{trackId=t.id;renderTrack();});if(t.id===trackId)n.className='selected';return n;}));
  txt('recTrackPage',ts.length?(trackPage*50+1)+'–'+(trackPage*50+page.length)+' / '+ts.length:'Нет треков');
  $('recTrackPrev').disabled=trackPage===0;$('recTrackNext').disabled=(trackPage+1)*50>=ts.length;
 }
 function artSelect(){const t=track();if(!t){opts('recArt',[]);$('recArtPreview').replaceChildren();$('recImportArt').disabled=true;$('recImportCycle').disabled=true;txt('recCycleInfo','Нет визуальных состояний.');return;}
  opts('recArt',t.artIds.map(id=>[id,'Состояние '+id]));artPreview();$('recImportCycle').disabled=!t.cycle;
 }
 function artPreview(){const a=$('recArt').value;$('recArtPreview').replaceChildren(...(a===''?[]:[drawArt(Number(a))]));$('recImportArt').disabled=a==='';}
 function trajectory(t){
  const c=$('recTrajectory'),ctx=c.getContext('2d');ctx.fillStyle='#0b131b';ctx.fillRect(0,0,256,240);ctx.strokeStyle='#263b4a';ctx.lineWidth=1;
  for(let i=0;i<256;i+=32){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,240);ctx.stroke();}
  for(let i=0;i<240;i+=32){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(256,i);ctx.stroke();}
  if(!t)return;ctx.strokeStyle='#80e6c3';ctx.beginPath();t.samples.forEach((s,i)=>{if(i)ctx.lineTo(s.x+4,s.y+s.h/2);else ctx.moveTo(s.x+4,s.y+s.h/2);});ctx.stroke();
  const a=t.samples[0],b=t.samples.at(-1);ctx.fillStyle='#e7bd70';ctx.fillRect(a.x,a.y,8,a.h);ctx.strokeStyle='#9bc7ff';ctx.strokeRect(b.x,b.y,8,b.h);
 }
 function renderTrack(){
  const t=track();trackRows();if(!t){txt('recTrackInfo','Нет OAM-треков');trajectory(null);opts('recLink',[]);$('recLinkRows').replaceChildren();$('recCycle').replaceChildren();artSelect();linkSelect();return;}
  txt('recTrackInfo','#'+t.id+' · OAM '+t.slot+' · кадры '+t.start+'–'+t.end+' · X '+t.samples[0].x+' → '+t.samples.at(-1).x+' · Y '+t.samples[0].y+' → '+t.samples.at(-1).y);
  trajectory(t);artSelect();
  $('recCycle').replaceChildren();if(t.cycle){for(let i=0;i<t.cycle.artIds.length;i++){const d=el('div');d.className='rec-pose';d.append(drawArt(t.cycle.artIds[i]),el('small',t.cycle.durations[i].join(' / ')+' кадр.'));$('recCycle').append(d);}txt('recCycleInfo','Найдены две повторяющиеся последовательности. Длительности каждого состояния в обоих повторах; край записи может быть неполным.');}
  else txt('recCycleInfo','Повтор двух последовательностей не найден.');$('recImportCycle').disabled=!t.cycle;
  const ls=t.links;opts('recLink',ls.map((l,i)=>[i,addr(l.address)+' → '+l.axis.toUpperCase()]));
  $('recLinkRows').replaceChildren(...ls.map((l,i)=>row([addr(l.address),l.axis.toUpperCase(),l.offset,l.aligned+'/'+l.samples+' ('+pct(l.aligned,l.samples)+')',l.movementAligned+'/'+l.movementSamples,l.writers.map(w=>addr(w.pc)+' / PRG '+addr(w.prg,6)+' ×'+w.frames).join(', ')||'—'],()=>{$('recLink').value=String(i);linkSelect();})));
  linkSelect();
 }
 function linkSelect(){const t=track(),v=$('recLink').value,l=v===''?null:t?.links[Number(v)];if(l)selectRam(l.address);else {$('recLinkUse').disabled=true;return;}$('recLinkUse').disabled=false;}
 function selectRam(a){const r=report(),name=data().project.logic?.[r.romSha256]?.ram?.[hex(a)];$('recRamAddr').value=hex(a);$('recRamName').value=name||'ram_'+hex(a);ramValue();}
 function ramValue(){const r=report(),s=$('recRamAddr').value.trim().replace(/^\$|^0x/i,'');if(!r||! /^[0-9a-f]{1,4}$/i.test(s)||parseInt(s,16)>2047){txt('recRamValue','Выберите RAM $0000–$07FF.');return;}const a=parseInt(s,16),v=r.frames[frame].ram[a],change=r.frames[frame].changes.find(c=>c.address===a);txt('recRamValue','Кадр '+frame+' · '+addr(a)+': '+v+' ('+addr(v,2)+')'+(change?' · '+change.from+' → '+change.to+' · PC '+addr(change.pc):' · без изменения в этом отсчёте'));}
 function frameView(){
  const r=report();if(!r)return;frame=Math.max(0,Math.min(frame,r.frames.length-1));const f=r.frames[frame];chr.windows(frame);$('recFrame').value=String(frame);txt('recFrameInfo','Кадр '+frame+' / '+(r.frames.length-1)+' · '+(frame?formatScript([{frames:1,mask:f.mask}]).slice(2):'baseline')+' · '+f.objects.length+' активных OAM · '+f.changes.length+' изменений RAM');
  $('recFramePrev').disabled=frame===0;$('recFrameNext').disabled=frame===r.frames.length-1;
  $('recOamRows').replaceChildren(...f.objects.map(o=>row([o.slot,o.x,o.y,addr(o.tile,2),addr(o.attr,2),o.h,o.art??'—'])));
  const changes=f.changes.filter(c=>$('recStack').checked||c.address<0x100||c.address>=0x200);
  changePage=Math.max(0,Math.min(changePage,Math.ceil(changes.length/50)-1));
  $('recChangeRows').replaceChildren(...changes.slice(changePage*50,changePage*50+50).map(c=>row([addr(c.address),c.from,c.to,addr(c.pc),addr(c.prg,6),c.writes],()=>selectRam(c.address))));
  txt('recChangePage',changes.length?(changePage*50+1)+'–'+Math.min(changes.length,changePage*50+50)+' / '+changes.length:'Нет изменений');
  $('recChangePrev').disabled=changePage===0;$('recChangeNext').disabled=(changePage+1)*50>=changes.length;ramValue();
 }
 function eventView(){
  const r=report(),e=r?.events[eventId];if(!e){txt('recEventInfo','Нет записанных событий');$('recEventRows').replaceChildren();$('recEventGo').disabled=true;return;}
  txt('recEventInfo','Кадр '+e.frame+' · '+types[e.type]+' · треки '+e.tracks.map(i=>'#'+i).join(', ')+' · изменения RAM ±1 кадр');
  const changes=C.eventChanges(r,eventId);$('recEventRows').replaceChildren(...changes.slice(0,80).map(c=>row([c.frame,addr(c.address),c.from,c.to,addr(c.pc),addr(c.prg,6)],()=>selectRam(c.address))));
  if(changes.length>80)txt('recEventInfo',$('recEventInfo').textContent+' · первые 80 / '+changes.length);
  $('recEventGo').disabled=false;
 }
 function renderComparison(){
  if(!comparison)return;
  const r=comparison,rows=r.ram.filter(x=>x.address<256||x.address>=512);
  txt('recCompareSummary','SHA-256 совпал · '+r.frames+' кадров · RAM: различались '+r.counts.different+
    ', менялись одинаково '+r.counts.sharedChanging+', не менялись '+r.counts.unchanged+
    ' · OAM: '+r.oam.length+' слотов · первое отличие ввода: '+(r.firstInputDifference??'нет'));
  comparePage=Math.max(0,Math.min(comparePage,Math.ceil(rows.length/50)-1));
  $('recCompareRows').replaceChildren(...rows.slice(comparePage*50,comparePage*50+50).map(x=>{
    const w=x.experimentWriter;
    return row([addr(x.address),x.first+'–'+x.last,x.different,x.referenceValue+' → '+x.experimentValue,
      w?addr(w.pc)+' / '+addr(w.prg,6):'—'],()=>{frame=x.first;changePage=0;frameView();selectRam(x.address);});
  }));
  txt('recComparePage',rows.length?(comparePage*50+1)+'–'+Math.min(rows.length,comparePage*50+50)+' / '+rows.length:'Нет различий вне стека');
  $('recComparePrev').disabled=comparePage===0;
  $('recCompareNext').disabled=(comparePage+1)*50>=rows.length;
  $('recCompareOam').replaceChildren(...r.oam.map(x=>row([x.slot,x.first+'–'+x.last,x.different,
      x.referenceBytes.map(v=>addr(v,2)).join(' '),x.experimentBytes.map(v=>addr(v,2)).join(' ')],
      ()=>{frame=x.first;changePage=0;frameView();})));
  controls();
 }
 function render(){
  const r=report();if(!r)return;txt('recSummary',r.frames.length-1+' кадров · '+r.tracks.length+' треков · '+r.arts.length+' визуальных состояний · '+r.events.length+' событий · '+r.groups.length+' co-motion пар');
  txt('recLimits','SHA-256 '+r.romSha256+' · связи RAM: '+r.linkTracks+'/'+r.eligibleTracks+' подходящих треков · '+r.dynamicAddresses+' изменявшихся адресов вне стека'+(r.artOverflow||r.droppedEvents||r.groupOverflow?' · ограничение буфера: art '+r.artOverflow+', events '+r.droppedEvents+', groups '+r.groupOverflow:''));
  $('recFinal').getContext('2d').fillRect(0,0,256,240);if(result.pixels){const c=$('recFinal'),ctx=c.getContext('2d'),im=ctx.createImageData(256,240);im.data.set(result.pixels);ctx.putImageData(im,0,0);}
  $('recGroupRows').replaceChildren(...r.groups.map(g=>row([g.tracks.map(i=>'#'+i+' / OAM '+r.tracks[i].slot).join(' + '),g.dx,g.dy,g.aligned+'/'+g.samples,g.movementAligned+'/'+g.movementSamples])));
  opts('recEvent',r.events.map((e,i)=>[i,'Кадр '+e.frame+' · '+types[e.type]+' · '+e.tracks.map(x=>'#'+x).join(', ')]));eventId=0;eventView();
  $('recFrame').max=String(r.frames.length-1);renderTrack();chr.render();meta.render();frameView();controls();
 }
 const click=(id,fn)=>{$(id).onclick=async()=>{try{await fn();}catch(e){say(e.message,true);}};};
 $('recScript').value=DEMO_SCRIPT;$('recWarm').value='8';source=$('recSource').value;
 click('recDemo',()=>{if(!confirm('Загрузить оригинальное демо и заменить текущий проект?'))return;stop();$('recScript').value=DEMO_SCRIPT;$('recWarm').value='8';loadDemo(C.demo());});
 $('recSource').onchange=()=>{source=$('recSource').value;stop();show();};
 click('recPortScript',()=>{const c=data().project.porting;if(!c)throw Error('В проекте нет сценария Porting Assistant.');$('recScript').value=formatScript(c.segments);$('recWarm').value=String(c.warmup);say('Сценарий скопирован. Проверьте выбранный источник ROM.');});
 click('recRun',async()=>{const segments=parseScript($('recScript').value);const v=$('recWarm').value.trim();if(!v)throw Error('Укажите прогрев 0–300');const warmup=Number(v);stop(true);const token=epoch;busy=true;controls();
  try{const s=data(),out=await C.capture({bytes:s.bytes,romName:s.project.romName,source,segments,warmup,cancel:()=>token!==epoch,onProgress:(n,total)=>{if(token===epoch)txt('recStatus','Записываю '+n+' / '+total+' кадров…');}});
   if(token!==epoch)return;result=out;frame=0;trackId=0;render();say('Запись и анализ завершены.');
  }catch(e){if(token===epoch)say(e.message,true);}finally{if(token===epoch){busy=false;controls();}}});
 click('recCompare',async()=>{
  if(!result||busy)return;
  const experiment=report(),token=++epoch;
  busy=true;comparison=null;comparePage=0;controls();
  try{
   const s=data(),segments=[{frames:experiment.frames.length-1,mask:0}];
   const reference=await C.capture({bytes:s.bytes,romName:s.project.romName,source,segments,warmup:experiment.warmup,
    cancel:()=>token!==epoch,onProgress:(n,total)=>{if(token===epoch)txt('recStatus','Контроль NONE '+n+' / '+total+' кадров…');}});
   if(token!==epoch)return;
   comparison=compareRecovery(reference.report,experiment);renderComparison();
   say('Сравнение готово. Различия — наблюдения, не доказательство причин.');
  }catch(e){if(token===epoch)say(e.message,true);}
  finally{if(token===epoch){busy=false;controls();}}
 });
 click('recComparePrev',()=>{comparePage--;renderComparison();});
 click('recCompareNext',()=>{comparePage++;renderComparison();});
 click('recCompareExport',()=>{if(comparison)download('nes-research-comparison.json',JSON.stringify(comparison,null,2),'application/json');});
 click('recCancel',()=>{stop(true);say('Запись отменена.');});
 click('recExport',()=>{if(result)download('game-logic-recovery.json',JSON.stringify(report()),'application/json');});
 $('recFilter').onchange=()=>{trackPage=0;trackRows();};click('recTrackPrev',()=>{trackPage--;trackRows();});click('recTrackNext',()=>{trackPage++;trackRows();});$('recArt').onchange=artPreview;$('recLink').onchange=linkSelect;click('recLinkUse',()=>linkSelect());
 click('recImportArt',()=>{if(result&&$('recArt').value!==''){const a=C.importArts(data().project,report(),[Number($('recArt').value)]);onImport(a);}});
 click('recImportCycle',()=>{if(track()?.cycle){const a=C.importArts(data().project,report(),track().cycle.artIds);onImport(a);}});
 $('recEvent').onchange=()=>{eventId=Number($('recEvent').value);eventView();};click('recEventGo',()=>{if(report()?.events[eventId]){frame=report().events[eventId].frame;changePage=0;frameView();}});
 $('recFrame').oninput=()=>{frame=Number($('recFrame').value);changePage=0;frameView();};click('recFramePrev',()=>{frame--;changePage=0;frameView();});click('recFrameNext',()=>{frame++;changePage=0;frameView();});
 $('recStack').onchange=()=>{changePage=0;frameView();};click('recChangePrev',()=>{changePage--;frameView();});click('recChangeNext',()=>{changePage++;frameView();});
 $('recRamAddr').oninput=ramValue;click('recNameSave',()=>{if(!result)throw Error('Сначала запись');const a=$('recRamAddr').value.trim().replace(/^\$|^0x/i,'');if(!/^[0-9a-f]{1,4}$/i.test(a))throw Error('RAM hex $0000–$07FF');const n=$('recRamName').value.trim();C.nameRam(data().project,report(),parseInt(a,16),n);onNamed?.();say('Символ '+n+' сохранён для точной ROM. Сохраните проект JSON.');});
 click('recOpenPorting',()=>openPorting());
 return {show,hide(){if(busy){stop(true);say('Запись остановлена при закрытии редактора.');}},invalidate(){stop();},getReport(){return report();}};
}
