import {makePorting} from './porting-core.mjs?v=0.29.0';
import {sha256} from './runtime-analysis.mjs?v=0.8.0';
export function mountPorting({S,E,V,P,G,Demo,getSource,loadDemo,getLogicModel,download,status,importSprite,importMap,addRule}){
 const C=makePorting({S,E,V,P,G,Demo}),$=id=>document.getElementById(id),txt=(id,t)=>{$(id).textContent=t;};
 let hash=null,run=null,busy=false,epoch=0,mi=0,si=0,page=0;
 const source=()=>$('portSource').value,src=()=>getSource(source()),project=()=>src().project,config=()=>project().porting;
 const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
 const row=(xs,fn)=>{const tr=el('tr');xs.forEach(x=>tr.append(el('td',String(x))));if(fn)tr.onclick=fn;return tr;};
 function opts(id,items,value){const e=$(id);e.replaceChildren(...items.map(([v,t])=>{const o=el('option',t);o.value=String(v);return o;}));if(items.length)e.value=String(value??items[0][0]);}
 const say=(t,bad=false)=>{txt('portStatus',t);status(t,bad);};
 function stop(){epoch++;busy=false;run=null;$('portResults').hidden=true;}
 function controls(){
  const attached=!!hash&&config()?.romSha256===hash;
  for(const id of ['portMapAdd','portMapApply','portMapDelete','portSegAdd','portSegApply','portSegDelete','portWarmApply','portCandidateUse'])$(id).disabled=!attached||busy;
  $('portBind').disabled=!hash||attached||busy;$('portRun').disabled=!attached||!config()?.mappings.length||busy;
  $('portCancel').disabled=!busy;$('portDemo').disabled=busy;$('portSource').disabled=busy;$('portSave').disabled=busy;
 }
 function mappingForm(m=P.mapping()){
  $('portMapName').value=m.name;$('portAddr').value=C.hex(m.address);$('portFormat').value=m.format;$('portTarget').value=m.target;
  for(const [id,k] of [['portScale','scale'],['portOffset','offset'],['portTolerance','tolerance']])$(id).value=String(m[k]);
 }
 function segmentForm(s={mask:0,frames:10}){$('portMask').value=String(s.mask);$('portFrames').value=String(s.frames);}
 function candidates(){
  const model=getLogicModel?.(),map=new Map();
  if(model?.romSha256===hash)for(const r of model.ram)if(r.address>=0&&r.address<2048)map.set(r.address,r.name||'ram_'+C.hex(r.address));
  for(const [a,n] of Object.entries(project().logic?.[hash]?.ram||{}))if(parseInt(a,16)<2048)map.set(parseInt(a,16),n);
  opts('portCandidate',[...map].sort((a,b)=>a[0]-b[0]).map(([a,n])=>[a,'$'+C.hex(a)+' · '+n]));
 }
 function render(){
  const c=config(),m=c?.mappings||[],s=c?.segments||[];
  mi=Math.max(0,Math.min(mi,m.length-1));si=Math.max(0,Math.min(si,s.length-1));
  txt('portHash',hash?'SHA-256 '+hash+(c?.romSha256!==hash?' · конфигурация ROM не привязана':' · точное совпадение'):'Нет ROM');
  opts('portMapSelect',m.map((v,i)=>[i,v.name]),mi);mappingForm(m[mi]);
  $('portMapRows').replaceChildren(...m.map((v,i)=>row([v.name,'$'+C.hex(v.address),v.format,C.labels[v.target],v.scale+' × RAM + '+v.offset,'±'+v.tolerance],()=>{mi=i;render();})));
  opts('portSegSelect',s.map((v,i)=>[i,(i+1)+'. '+C.inputName(v.mask)]),si);segmentForm(s[si]);
  $('portSegRows').replaceChildren(...s.map((v,i)=>row([i+1,C.inputName(v.mask),v.frames],()=>{si=i;render();})));
  $('portWarm').value=String(c?.warmup??8);txt('portTotal',s.reduce((n,v)=>n+v.frames,0)+' / '+P.MAX_FRAMES+' кадров');
  candidates();controls();
 }
 function changeConfig(fn){if(busy||!hash||config()?.romSha256!==hash)throw Error('Сначала привяжите ROM.');const c=JSON.parse(JSON.stringify(config()));fn(c);P.validate(c);project().porting=c;stop();render();say('Конфигурация сохранена в проекте. Запустите сравнение заново.');}
 function number(id){const v=$(id).value.trim();if(!v||!Number.isInteger(Number(v)))throw Error('Ожидается целое число: '+id);return Number(v);}
 function mapping(){const a=$('portAddr').value.trim().replace(/^\$|^0x/i,'');if(!/^[0-9a-f]{1,4}$/i.test(a))throw Error('RAM: hex 0000–07FF');return {name:$('portMapName').value.trim(),address:parseInt(a,16),format:$('portFormat').value,target:$('portTarget').value,scale:number('portScale'),offset:number('portOffset'),tolerance:number('portTolerance')};}
 const segment=()=>({mask:Number($('portMask').value),frames:number('portFrames')});
 const click=(id,fn)=>{$(id).onclick=async()=>{try{await fn();}catch(e){say(e.message,true);}};};
 async function show(){stop();hash=null;render();const token=epoch,b=src().bytes;if(!b){say('Откройте ROM или загрузите оригинальное демо.');return;}try{const digest=await sha256(b);if(token!==epoch)return;hash=digest;render();say(config()?.romSha256===hash?'Готово к сравнению.':'Привяжите выбранную копию ROM и настройте RAM.');}catch(e){if(token===epoch)say(e.message,true);}}
 function paint(id,pixels){if(!pixels)return;const c=$(id),ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height);im.data.set(pixels);ctx.putImageData(im,0,0);}
 function samples(){
  if(!run)return;const r=run.report,i=Number($('portResultMap').value),m=r.config.mappings[i];if(!m)return;
  const fs=r.frames.slice(page*40,page*40+40);
  $('portSampleRows').replaceChildren(...fs.map(f=>{const x=f.samples[i];const tr=row([f.frame,C.inputName(f.mask),x.raw,x.expected,x.actual,x.delta,x.match?'OK':'FAIL',f.events.join(', ')]);if(!x.match)tr.className='error';return tr;}));
  txt('portPage',(page*40+1)+'–'+(page*40+fs.length)+' / '+r.frames.length);$('portPrev').disabled=page===0;$('portNext').disabled=(page+1)*40>=r.frames.length;
  const ts=r.transitions.flatMap((t,k)=>t.mapping===i?[[k,'Кадр '+t.frame+': '+t.from+' → '+t.to+' · '+(t.nativeEvents.join(', ')||'—')]]:[]);
  opts('portTransitions',ts);ruleHint();
 }
 function subjectOptions(){const l=Number($('portRuleLevel').value),ev=$('portRuleEvent').value,objects=E.level(project(),l).objects;
  opts('portRuleSubject',[[-1,'Любой / без объекта'],...(V.SUBJECT_EVENTS.includes(ev)?objects.map((o,i)=>[i,i+' · '+o.type]):[])]);
  ruleHint();
 }
 function draft(){if(!run||!$('portTransitions').value)throw Error('Нет перехода RAM.');const rule=C.draft(run.report,Number($('portTransitions').value),{level:Number($('portRuleLevel').value),event:$('portRuleEvent').value,subject:Number($('portRuleSubject').value)});V.validate(project(),[rule]);return rule;}
 function ruleHint(){try{const r=draft();txt('portDraftInfo',r.event+' → '+r.action+' '+r.value+(r.action==='setVar'?' (V'+r.slot+')':'')+' · один раз. Проверьте причинность и не дублируйте встроенные действия.');$('portAddRule').disabled=false;}catch(e){txt('portDraftInfo',e.message);$('portAddRule').disabled=true;}}
 function display(){const r=run.report;$('portResults').hidden=false;txt('portResult',r.matched+' / '+r.checks+' проверок · '+r.frames.length+' кадров · SHA-256 проекта '+r.nativeSha256.slice(0,12)+'…');$('portStats').replaceChildren(...r.stats.map(a=>row([a.name,a.matched+' / '+a.total,a.firstMismatch??'—',a.maxAbsDelta,a.changes])));
  paint('portNes',run.nesPixels);paint('portNative',run.nativePixels);opts('portResultMap',r.config.mappings.map((m,i)=>[i,m.name]));opts('portRuleLevel',project().levels.map((l,i)=>[i,l.name]));opts('portRuleEvent',V.EVENTS.map(ev=>[ev,ev]),'collect');page=0;subjectOptions();samples();
 }
 opts('portFormat',P.FORMATS.map(f=>[f,f]));opts('portTarget',P.TARGETS.map(t=>[t,C.labels[t]]));opts('portMask',Array.from({length:16},(_,i)=>i).filter(i=>(i&3)!==3).map(i=>[i,C.inputName(i)]));
 $('portSource').onchange=show;$('portMapSelect').onchange=()=>{mi=Number($('portMapSelect').value);mappingForm(config().mappings[mi]);};$('portSegSelect').onchange=()=>{si=Number($('portSegSelect').value);segmentForm(config().segments[si]);};
 click('portDemo',async()=>{if(!confirm('Открыть оригинальную тестовую ROM и новый проект? Несохранённые изменения будут заменены.'))return;stop();const token=epoch;busy=true;controls();try{const d=await C.demo();if(token===epoch)loadDemo(d);}finally{if(token===epoch){busy=false;controls();}}});
 click('portBind',()=>{if(!hash||busy)return;if(config()&&!confirm('Заменить сопоставления и сценарий предыдущей ROM?'))return;project().porting=P.fresh(hash);stop();mi=si=0;render();say('ROM привязана. Укажите адреса RAM и поля движка.');});
 click('portCandidateUse',()=>{const v=$('portCandidate').value;if(v==='')throw Error('Сначала добавьте имена в Game Logic Analyzer.');const a=Number(v),n=project().logic?.[hash]?.ram?.[C.hex(a)]||(getLogicModel?.()?.romSha256===hash?getLogicModel()?.ram?.find(r=>r.address===a)?.name:null)||'ram_'+C.hex(a);mappingForm({...P.mapping(n.slice(0,40)),address:a});say('Адрес выбран. Укажите цель, затем «Добавить».');});
 click('portMapAdd',()=>changeConfig(c=>{c.mappings.push(mapping());mi=c.mappings.length-1;}));click('portMapApply',()=>changeConfig(c=>{if(!c.mappings[mi])throw Error('Нет сопоставления.');c.mappings[mi]=mapping();}));click('portMapDelete',()=>changeConfig(c=>c.mappings.splice(mi,1)));
 click('portSegAdd',()=>changeConfig(c=>{c.segments.push(segment());si=c.segments.length-1;}));click('portSegApply',()=>changeConfig(c=>{c.segments[si]=segment();}));click('portSegDelete',()=>changeConfig(c=>c.segments.splice(si,1)));click('portWarmApply',()=>changeConfig(c=>{c.warmup=number('portWarm');}));
 click('portSave',()=>download('porting.nesvga.json',S.serialize(project()),'application/json'));
 click('portCancel',()=>{stop();controls();say('Сравнение отменено.');});
 click('portRun',async()=>{stop();const token=epoch;busy=true;controls();try{const {project:p,bytes}=src();const result=await C.compare({project:p,bytes,source:source(),cancel:()=>epoch!==token,onProgress:(n,total)=>{if(epoch===token)txt('portStatus','Сравнение '+n+' / '+total);}});if(epoch!==token)return;run=result;display();say('Сравнение завершено: '+run.report.matched+' / '+run.report.checks+' проверок.');}catch(e){if(epoch===token)say(e.message,true);}finally{if(epoch===token){busy=false;controls();}}});
 click('portReport',()=>{if(run)download('porting-report.json',JSON.stringify(run.report,null,2),'application/json');});click('portReplay',()=>{if(run)download('port_replay.h',C.replayHeader(run.report));});
 $('portResultMap').onchange=()=>{page=0;samples();};click('portPrev',()=>{page=Math.max(0,page-1);samples();});click('portNext',()=>{page++;samples();});
 $('portTransitions').onchange=ruleHint;$('portRuleLevel').onchange=subjectOptions;$('portRuleEvent').onchange=subjectOptions;$('portRuleSubject').onchange=ruleHint;
 click('portAddRule',()=>{const r=draft();if(confirm('Добавить черновик визуального правила? Событие выбрано вручную; возможен повтор встроенного действия.'))addRule(r);});
 click('portSprite',()=>{if(run){const n=number('portOam');if(n<0||n>63)throw Error('OAM: 0–63');importSprite(run.ppu,n);}});click('portMapImport',()=>{if(run)importMap(run.ppu,Number($('portPageSelect').value));});
 return {show,hide(){stop();hash=null;controls();},invalidate(){stop();hash=null;}};
}
