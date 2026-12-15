/* MIT — editable finite state machines, observed evidence and hold-out replay. */
import {makeFSM} from './fsm-core.mjs?v=0.25.0';
import {sha256} from './runtime-analysis.mjs?v=0.8.0';
export function mountFSM({S,A,F,Demo,getSource,loadDemo,download,status,onChange=()=>{}}){
 const C=makeFSM({S,A,F,Demo}),$=id=>document.getElementById(id);
 let hash=null,epoch=0,visible=false,running=false,evidence=null,analysis=null,replayed=null,stateSel=0,ruleSel=0;
 const p=()=>getSource($('fsmSource').value).project,cfg=()=>p().stateMachine,machine=()=>cfg()?.machine,bound=()=>!!hash&&cfg()?.romSha256===hash;
 const note=(s,bad=false)=>{$('fsmStatus').textContent=s;$('fsmStatus').classList.toggle('error',bad);};
 const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=String(t);return e;};
 const options=(id,values,selected)=>{const n=$(id);n.replaceChildren(...values.map(([k,v])=>{const o=el('option',v);o.value=String(k);return o;}));if(values.some(([k])=>String(k)===String(selected)))n.value=String(selected);else if(values.length)n.value=String(values[0][0]);};
 function row(id,values,fn){const tr=el('tr');values.forEach(v=>tr.append(el('td',v??'—')));if(fn){tr.tabIndex=0;tr.addEventListener('click',fn);tr.addEventListener('keydown',e=>{if(e.key==='Enter')fn();});}$(id).append(tr);}
 const value=id=>$(id).value,num=id=>Number(value(id)),hex=(id,max)=>{const v=value(id).trim().replace(/^\$|^0x/i,'');if(!/^[a-f0-9]{1,4}$/i.test(v)||parseInt(v,16)>max)throw Error('Введите hex 0–'+C.hex(max));return parseInt(v,16);};
 function controls(){
  const b=bound(),m=b&&machine();
  $('fsmBind').disabled=running||!hash||b;$('fsmSource').disabled=$('fsmDemo').disabled=running;
  for(const id of ['fsmAddr','fsmWidth','fsmMask','fsmShift','fsmWarm','fsmScripts','fsmSave','fsmRun','fsmMap','fsmMapUse','fsmNew'])$(id).disabled=running||!b;
  $('fsmCancel').disabled=!running;$('fsmPropose').disabled=running||!b||!analysis;$('fsmEvidenceJson').disabled=running||!evidence;
  $('fsmEdit').hidden=!m;
  for(const id of ['fsmReplay','fsmCheckHeader'])$(id).disabled=running||!m||!evidence;
  for(const id of ['fsmHeader','fsmMachineJson','fsmStateAdd','fsmStateApply','fsmStateDelete','fsmInitial','fsmRuleAdd','fsmRuleApply','fsmRuleDelete','fsmRuleUp','fsmRuleDown'])$(id).disabled=running||!m;
  $('fsmStateAdd').disabled=running||!m||m.states.length>=F.MAX_STATES;
  $('fsmStateDelete').disabled=running||!m||m.states.length<=1;
  $('fsmRuleAdd').disabled=running||!m||m.states.length<2||m.rules.length>=F.MAX_RULES;
  for(const id of ['fsmRuleApply','fsmRuleDelete'])$(id).disabled=running||!m||!m.rules.length;
  $('fsmRuleUp').disabled=running||!m||ruleSel<=0||!m.rules.length;
  $('fsmRuleDown').disabled=running||!m||ruleSel>=m.rules.length-1||!m.rules.length;
 }
 function clearReplay(){replayed=null;$('fsmReplayBox').hidden=true;}
 function clearEvidence(){evidence=analysis=null;$('fsmEvidence').hidden=true;clearReplay();}
 function invalidate(){epoch++;running=false;hash=null;clearEvidence();controls();}
 function hide(){visible=false;invalidate();}
 function settings(){
  const c=bound()?cfg():null;
  $('fsmAddr').value=C.hex(c?.address??32);$('fsmWidth').value=String(c?.width??1);$('fsmMask').value=C.hex(c?.mask??255,2);$('fsmShift').value=String(c?.shift??0);$('fsmWarm').value=String(c?.warmup??8);$('fsmScripts').value=c?C.formatScenarios(c.scenarios):'';
  const bc=p().behaviorCompare;options('fsmMap',(bc?.romSha256===hash?bc.mappings:[]).map((m,i)=>[i,m.name+' · '+C.hex(m.address)]),0);$('fsmHash').textContent=hash?'SHA-256 · '+hash+(c?' · привязано':' · нет привязки'):'Нет ROM';
  editor();
 }
 async function show(){visible=true;invalidate();const ticket=epoch,src=getSource(value('fsmSource'));try{if(!src.bytes){settings();note('Откройте ROM или Original State Machine Lab.');return;}note('Проверяю SHA-256…');const h=await sha256(src.bytes);if(ticket!==epoch||!visible)return;hash=h;settings();note(bound()?'Готово. Запустите наблюдение или отредактируйте сохранённый автомат.':'Привяжите текущую ROM.');}catch(e){if(ticket===epoch)note(e.message,true);}}
 function readSettings(){
  const c=cfg(),next={...c,address:hex('fsmAddr',2047),width:num('fsmWidth'),mask:hex('fsmMask',65535),shift:num('fsmShift'),warmup:num('fsmWarm'),scenarios:C.parseScenarios(value('fsmScripts'))};
  const changed=['address','width','mask','shift'].some(k=>next[k]!==c[k]);if(changed&&c.machine){if(!confirm('Изменён источник состояния. Удалить прежний автомат для этого адреса/маски?'))return null;next.machine=null;}
  return F.validate(next);
 }
 function persist(c){S.validate({...p(),stateMachine:c});p().stateMachine=c;onChange();}
 function action(id,fn){$(id).addEventListener('click',async()=>{try{await fn();}catch(e){note(e.message,true);}});}
 action('fsmDemo',async()=>{if(!confirm('Открыть оригинальный тестовый ROM и новый проект? Несохранённые изменения будут потеряны.'))return;const ticket=++epoch,d=await C.demo();if(ticket!==epoch||!visible)return;$('fsmSource').value='original';loadDemo(d);});
 action('fsmBind',()=>{if(!hash)return;if(cfg()&&!confirm('Заменить старую привязку автомата?'))return;persist(F.fresh(hash));clearEvidence();settings();note('Привязка создана.');});
 $('fsmSource').addEventListener('change',show);
 action('fsmMapUse',()=>{const m=p().behaviorCompare?.romSha256===hash&&p().behaviorCompare.mappings[num('fsmMap')];if(!m)throw Error('Нет сопоставления текущего ROM в Game Behavior Analyzer');$('fsmAddr').value=C.hex(m.address);$('fsmWidth').value=m.format.endsWith('16le')?'2':'1';$('fsmMask').value=m.format.endsWith('16le')?'$FFFF':'$FF';$('fsmShift').value='0';note('Адрес взят. Здесь состояние читается без знака и преобразования модели; примените настройки.');});
 action('fsmSave',()=>{const c=readSettings();if(!c)return;persist(c);clearEvidence();settings();note('Источник состояния и сценарии сохранены.');});
 action('fsmRun',async()=>{
  const c=readSettings();if(!c)return;persist(c);clearEvidence();running=true;controls();const ticket=++epoch;
  try{const src=getSource(value('fsmSource')),e=await C.capture({project:src.project,bytes:src.bytes,config:c,source:value('fsmSource'),cancel:()=>ticket!==epoch,onProgress:(n,t,name)=>{if(ticket===epoch)note(name+' · '+n+' / '+t+' кадров');}});
   if(ticket!==epoch)return;evidence=e;analysis=C.analyze(e);renderEvidence();editor();note('Наблюдение завершено. Создайте кандидаты или проверьте сохранённый автомат.');status('State Machine Recovery: '+analysis.states.length+' состояний, '+analysis.transitions+' переходов');
  }catch(e){if(ticket===epoch)note(e.message,true);}finally{if(ticket===epoch){running=false;controls();}}
 });
 action('fsmCancel',()=>{epoch++;running=false;clearEvidence();editor();note('Анализ отменён.');});
 function renderEvidence(){
  const a=analysis;$('fsmEvidence').hidden=false;$('fsmEvidenceInfo').textContent=a.states.length+' состояний · '+a.transitions+' переходов · '+a.samples+' обучающих кадров · '+a.candidates.length+' кандидатов · '+a.ambiguities.length+' неоднозначностей';
  for(const id of ['fsmObsStates','fsmObsEdges','fsmAmbiguity','fsmObsRuns'])$(id).replaceChildren();
  for(const r of evidence.runs)row('fsmObsRuns',[r.name,r.verify?'Проверка':'Обучение',r.initial,r.frames.length,r.frames.filter(f=>f.from!==f.to).length]);
  for(const s of a.states)row('fsmObsStates',[s.value,s.samples,s.entries,s.longestAge]);
  for(const e of a.edges)row('fsmObsEdges',[e.from+' → '+e.to,e.count,e.inputs.map(C.scriptName).join(', '),e.minAge+'–'+e.maxAge,e.writers.map(w=>C.hex(w.pc)+' / '+C.hex(w.prg,6)+' '+w.mnemonic).join('; '),e.examples.map(x=>x.run+':'+x.frame).join(', ')]);
  for(const a of analysis.ambiguities)row('fsmAmbiguity',[a.from,C.scriptName(a.mask),a.age,a.outcomes.map(x=>x.to+' ×'+x.count+' ('+x.examples.map(e=>e.run+':'+e.frame).join(', ')+')').join('; ')]);
  $('fsmAmbiguityInfo').textContent=analysis.ambiguities.length?'Одинаковый state/input/age дал разные результаты — требуется дополнительный контекст.':'Противоречивых наблюдений в обучающих сценариях нет.';
 }
 function mutate(m,msg='Автомат сохранён в проекте.'){F.validateMachine(m);persist({...cfg(),machine:m});clearReplay();editor();note(msg);}
 action('fsmPropose',()=>{if(machine()&&!confirm('Заменить текущий автомат кандидатами из обучающих сценариев?'))return;const m=C.propose(evidence,analysis);stateSel=ruleSel=0;mutate(m,'Кандидаты созданы. Назовите состояния и проверьте контрольные сценарии.');});
 action('fsmNew',()=>{if(machine()&&!confirm('Создать пустой автомат вместо текущего?'))return;stateSel=ruleSel=0;mutate({initial:0,states:[{value:0,name:'Idle'}],rules:[]});});
 const stateOptions=m=>m.states.map(s=>[s.value,s.name+' ('+s.value+')']);
 function renderState(m){
  stateSel=Math.min(stateSel,m.states.length-1);const s=m.states[stateSel];options('fsmStateSelect',m.states.map((s,i)=>[i,s.name+' ('+s.value+')']),stateSel);$('fsmStateValue').value=String(s.value);$('fsmStateName').value=s.name;options('fsmInitial',stateOptions(m),m.initial);
 }
 function renderRule(m){
  ruleSel=Math.max(0,Math.min(ruleSel,m.rules.length-1));const t=m.rules[ruleSel]||{from:m.states[0].value,to:m.states[1]?.value??m.states[0].value,inputMask:15,inputValue:0,minAge:0,maxAge:65535};
  options('fsmRuleSelect',m.rules.map((t,i)=>[i,(i+1)+'. '+t.from+' → '+t.to+' · '+C.scriptName(t.inputValue)]),ruleSel);
  options('fsmFrom',stateOptions(m),t.from);options('fsmTo',stateOptions(m),t.to);for(const [id,v] of [['fsmInputMask',t.inputMask],['fsmInputValue',t.inputValue],['fsmMinAge',t.minAge],['fsmMaxAge',t.maxAge]])$(id).value=String(v);
 }
 function editor(){
  const m=bound()?machine():null;controls();graph(m);
  if(!m)return;
  renderState(m);renderRule(m);$('fsmStateRows').replaceChildren();$('fsmRuleRows').replaceChildren();$('fsmConflictRows').replaceChildren();
  m.states.forEach((s,i)=>row('fsmStateRows',[s.value,s.name,s.value===m.initial?'START':'—'],()=>{stateSel=i;renderState(m);}));
  m.rules.forEach((t,i)=>row('fsmRuleRows',[i+1,t.from+' → '+t.to,t.inputMask+'/'+t.inputValue,t.minAge+'–'+(t.maxAge===65535?'∞':t.maxAge)],()=>{ruleSel=i;renderRule(m);controls();}));
  const conflicts=F.conflicts(m);$('fsmConflictInfo').textContent=conflicts.length?conflicts.length+' пересечений: выигрывает правило выше в списке.':'Пересечений правил нет.';
  for(const c of conflicts)row('fsmConflictRows',[c.first+1,c.second+1,c.kind,c.masks.map(C.scriptName).join(', ')]);
  controls();
 }
 function graph(m){
  const svg=$('fsmGraph'),NS='http://www.w3.org/2000/svg',make=(tag,attrs,txt)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=String(txt);return n;};
  svg.replaceChildren();const source=m?m.states:analysis?.states||[],edges=m?m.rules:analysis?.edges||[];
  if(!source.length){svg.append(make('text',{x:400,y:155,fill:'#8ba0b0','text-anchor':'middle','font-size':14},'Нет графа — запустите наблюдение или создайте автомат'));return;}
  if(source.length>32){svg.append(make('text',{x:400,y:155,fill:'#f8c56d','text-anchor':'middle'},'Слишком много состояний для визуального графа; уточните маску.'));return;}
  const nodes=new Map(),N=source.length,cx=400,cy=175,rx=N===1?0:300,ry=N===1?0:120,r=N>12?16:25;
  source.forEach((s,i)=>{const a=-Math.PI/2+2*Math.PI*i/N;nodes.set(s.value,{x:cx+rx*Math.cos(a),y:cy+ry*Math.sin(a),s,i});});
  const defs=make('defs',{}),marker=make('marker',{id:'fsmArrow',markerWidth:8,markerHeight:8,refX:7,refY:3,orient:'auto'});marker.append(make('path',{d:'M0 0 L7 3 L0 6 Z',fill:'#72cdbb'}));defs.append(marker);svg.append(defs);
  const groups=new Map();edges.forEach((e,i)=>{const k=e.from+':'+e.to;if(!groups.has(k))groups.set(k,{from:e.from,to:e.to,count:0,index:i});groups.get(k).count+=m?1:e.count;});
  for(const e of groups.values()){
   const a=nodes.get(e.from),b=nodes.get(e.to);if(!a||!b||a===b)continue;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),ux=dx/d,uy=dy/d,k=groups.has(e.to+':'+e.from)?26:0,mx=(a.x+b.x)/2-uy*k,my=(a.y+b.y)/2+ux*k,ax=a.x+ux*r,ay=a.y+uy*r,bx=b.x-ux*(r+5),by=b.y-uy*(r+5);
   const path=make('path',{d:'M '+ax+' '+ay+' Q '+mx+' '+my+' '+bx+' '+by,fill:'none',stroke:'#72cdbb','stroke-width':2,'marker-end':'url(#fsmArrow)'});path.append(make('title',{},e.from+' → '+e.to+' · '+e.count+(m?' правил':' наблюдений')));svg.append(path);svg.append(make('text',{x:mx,y:my-5,fill:'#80d9c6','font-size':11,'text-anchor':'middle'},e.count));
  }
  for(const n of nodes.values()){const start=m?n.s.value===m.initial:analysis.initials.includes(n.s.value),g=make('g',{role:'button',tabindex:0,'aria-label':'Состояние '+n.s.value});g.append(make('circle',{cx:n.x,cy:n.y,r,fill:start?'#28554a':'#243747',stroke:start?'#8ee8c8':'#557489','stroke-width':start?3:1.5}));g.append(make('text',{x:n.x,y:n.y+4,fill:'#ecf4ff','text-anchor':'middle','font-size':14},n.s.value));if(N<=12)g.append(make('text',{x:n.x,y:n.y+r+16,fill:'#c8d9e5','text-anchor':'middle','font-size':12},(n.s.name||'State_'+n.s.value).slice(0,20)));if(m){const pick=()=>{stateSel=n.i;renderState(m);};g.addEventListener('click',pick);g.addEventListener('keydown',e=>{if(e.key==='Enter')pick();});}svg.append(g);}
 }
 $('fsmStateSelect').addEventListener('change',()=>{stateSel=num('fsmStateSelect');renderState(machine());});$('fsmRuleSelect').addEventListener('change',()=>{ruleSel=num('fsmRuleSelect');renderRule(machine());controls();});
 $('fsmInitial').addEventListener('change',()=>{try{mutate({...machine(),initial:num('fsmInitial')});}catch(e){note(e.message,true);}});
 action('fsmStateAdd',()=>{const m=machine(),s={value:num('fsmStateValue'),name:value('fsmStateName').trim()};stateSel=m.states.length;mutate({...m,states:[...m.states,s]});});
 action('fsmStateApply',()=>{const m=machine(),old=m.states[stateSel].value,s={value:num('fsmStateValue'),name:value('fsmStateName').trim()};mutate({...m,initial:m.initial===old?s.value:m.initial,states:m.states.map((v,i)=>i===stateSel?s:v),rules:m.rules.map(t=>({...t,from:t.from===old?s.value:t.from,to:t.to===old?s.value:t.to}))});});
 action('fsmStateDelete',()=>{const m=machine(),old=m.states[stateSel].value;if(!confirm('Удалить состояние и его переходы?'))return;const states=m.states.filter((_,i)=>i!==stateSel);mutate({...m,states,initial:m.initial===old?states[0].value:m.initial,rules:m.rules.filter(t=>t.from!==old&&t.to!==old)});});
 const ruleForm=()=>({from:num('fsmFrom'),to:num('fsmTo'),inputMask:num('fsmInputMask'),inputValue:num('fsmInputValue'),minAge:num('fsmMinAge'),maxAge:num('fsmMaxAge')});
 action('fsmRuleAdd',()=>{const m=machine();ruleSel=m.rules.length;mutate({...m,rules:[...m.rules,ruleForm()]});});action('fsmRuleApply',()=>{const m=machine();mutate({...m,rules:m.rules.map((t,i)=>i===ruleSel?ruleForm():t)});});action('fsmRuleDelete',()=>{const m=machine();mutate({...m,rules:m.rules.filter((_,i)=>i!==ruleSel)});});
 function move(d){const m=machine(),rules=m.rules.slice(),i=ruleSel,j=i+d;if(j<0||j>=rules.length)return;[rules[i],rules[j]]=[rules[j],rules[i]];ruleSel=j;mutate({...m,rules});}
 action('fsmRuleUp',()=>move(-1));action('fsmRuleDown',()=>move(1));
 function renderReplay(){
  const r=replayed;$('fsmReplayBox').hidden=false;$('fsmReplayInfo').textContent=r.matched+' / '+r.checks+' совпадений · '+r.mismatched+' расхождений'+(r.firstMismatch?' · первое: '+r.firstMismatch.run+' кадр '+r.firstMismatch.frame:'');
  $('fsmReplayRuns').replaceChildren();for(const x of r.runs)row('fsmReplayRuns',[x.name,x.verify?'Проверка':'Обучение',x.initialMatch?'OK':'Δ',x.matched+'/'+x.checks,x.frames.find(f=>!f.match)?.frame??'—']);
  options('fsmReplayRun',r.runs.map((x,i)=>[i,x.name]),0);replayRows();
 }
 function replayRows(){if(!replayed)return;const r=replayed.runs[num('fsmReplayRun')],frames=$('fsmOnlyDiff').checked?r.frames.filter(f=>!f.match):r.frames;$('fsmReplayRows').replaceChildren();for(const f of frames)row('fsmReplayRows',[f.frame,C.scriptName(f.mask),f.expected,f.actual,f.age,f.match?'OK':'Δ']);}
 $('fsmReplayRun').addEventListener('change',replayRows);$('fsmOnlyDiff').addEventListener('change',replayRows);
 action('fsmReplay',()=>{replayed=C.replay(evidence,machine());renderReplay();note('Проверка автомата завершена.');});action('fsmHeader',()=>download('state_machine.h',F.header(machine())));action('fsmCheckHeader',()=>download('fsm_replay.h',C.replayHeader(evidence,machine())));
 action('fsmMachineJson',()=>download('state-machine.json',JSON.stringify(cfg(),null,2),'application/json'));action('fsmEvidenceJson',()=>download('fsm-evidence.json',JSON.stringify({evidence,analysis},null,2),'application/json'));
 return {show,hide,invalidate};
}
