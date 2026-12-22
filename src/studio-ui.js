(function(){
'use strict';
const A=window.NESAnalyzer,S=window.NESStudio,M=window.NESAnalysisPro,G=window.NESGraphics,Music=window.NESMusic,B=window.NESNative,E=window.NESPlatformer,X=window.NESPlatformExport,V=window.NESVisualRules,$=id=>document.getElementById(id),h=(n,w=4)=>A.hex(n,w);
let p,bytes,rom,result,bank=0,chr=0,chrInk=1,kind='sprites',asset=0,ink=1,lev=0,track=0,hexPage=0,hexAt=0,undo=[],memRegion=8,active='deep',audioNodes=[],audioContext=null;
let originalBytes=null,preview=null,previewLoading=null,dynamic=null,dynamicLoading=null,logic=null,logicLoading=null,porting=null,portingLoading=null,recovery=null,recoveryLoading=null,levelrec=null,levelrecLoading=null,structure=null,structureLoading=null,flow=null,flowLoading=null,control=null,controlLoading=null,translator=null,translatorLoading=null,pipeline=null,pipelineLoading=null,pipelineSelected=null,runtimeLoader=null,runtimeLoading=null,objectEngine=null,objectLoading=null,behavior=null,behaviorLoading=null,fsm=null,fsmLoading=null,actions=null,actionsLoading=null,entities=null,entitiesLoading=null,eventsUI=null,eventsLoading=null,inventoryUI=null,inventoryLoading=null,worldUI=null,worldLoading=null,npcUI=null,npcLoading=null,cutsceneUI=null,cutsceneLoading=null;
let romIntent="analyze",romTicket=0,studioVisible=true;
let engineGUI=null,guiUI=null,guiLoading=null;
let engineLevel=0,engineObject=0,engineState=null,engineTiles=[],engineSprites=[],engineRunning=false,engineRAF=0,engineLast=0,engineAcc=0,engineKeys=new Set(),engineJumpQueued=false,engineFireQueued=false,engineLog=[];
let nativeLevel=0,nativeState=null,nativeTiles=null,nativePlayer=null;
let apuReport=null,apuPage=0,audioEpoch=0;
let graphicsSnapshot=null,defaultRecord=null,defaultBusy=false;
const defaults=window.indexedDB&&window.NESDefaultROM?window.NESDefaultROM.store(window.indexedDB):null;
let pro=null,cfg=null,deepPage=0,selectedPC=null,output='issues',journal=[];
const txt=(id,s)=>{$(id).textContent=s;};
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,fn,cls){const b=el('button',text,cls);b.onclick=guard(fn);return b;}
function guard(fn){return (...a)=>{try{let x=fn(...a);if(x&&typeof x.catch==='function')return x.catch(e=>status(e.message,true));return x;}catch(e){status(e.message,true);}};}
function click(id,fn){$(id).onclick=guard(fn);}
function change(id,fn){$(id).onchange=guard(fn);}
function status(message,bad=false){txt('status',message);$('status').className='bottom-status'+(bad?' error':'');journal.push({message,bad});if(journal.length>200)journal.shift();if(output==='log')renderOutput();}
function number(id,min,max){const s=$(id).value.trim(),n=Number(s);if(!s||!Number.isInteger(n)||n<min||n>max)throw Error('Введите целое число '+min+'–'+max);return n;}
function hexnum(s,max=0xffffffff){s=s.trim().replace(/^\$|^0x/i,'');if(!/^[0-9a-f]{1,8}$/i.test(s)||parseInt(s,16)>max)throw Error('Некорректное hex-число');return parseInt(s,16);}
function options(id,list,selected){const e=$(id);e.replaceChildren(...list.map(([v,name])=>{const o=el('option',name);o.value=String(v);return o;}));if(list.length)e.value=String(selected??list[0][0]);}
function download(name,data,type='text/plain'){const blob=new Blob(Array.isArray(data)?data:[data],{type}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function show(tab){if(tab!=='cutscenes')cutsceneUI?.hide();if(tab!=='engine')engineStop(true);if(tab!=='native')nativeState=null;if(tab!=='audio')stopAudio();if(tab!=='preview')preview?.hide();if(tab!=='fsm')fsm?.hide();if(tab!=='behavior')behavior?.hide();if(tab!=='porting')porting?.hide();if(tab!=='recovery')recovery?.hide();if(tab!=='levelrec')levelrec?.hide();if(tab!=='structure')structure?.hide();if(tab!=='flow')flow?.hide();if(tab!=='control')control?.hide();if(tab!=='translator')translator?.hide();if(tab!=='pipeline')pipeline?.hide();active=tab;document.querySelectorAll('[data-tab]').forEach(e=>e.classList.toggle('active',e.dataset.tab===tab));document.querySelectorAll('.section').forEach(e=>e.hidden=e.id!==tab);renderActive();renderShell();}
document.querySelectorAll('[data-tab]').forEach(e=>e.onclick=guard(()=>show(e.dataset.tab)));
function analyze(){
 rom=bytes?S.readRom(bytes):null;pro=null;result=null;deepPage=0;selectedPC=null;
 if(!rom||!M.describe(rom).ok)return;
 if(!cfg){cfg=p.analysis?.mapper===rom.mapper?p.analysis.active:M.defaults(rom);try{M.snapshot(rom,cfg);}catch(e){cfg=M.defaults(rom);delete p.analysis;p.entries=[];p.labels={};}}
 pro=M.analyze(rom,cfg,p.entries);result=pro.result;
}
function configKey(c){return JSON.stringify(Object.fromEntries(Object.entries(c).sort(([a],[b])=>a.localeCompare(b))));}
function persistContext(){
 if(!rom||rom.mapper===0||!cfg||!pro)return;
 if(p.analysis?.mapper!==rom.mapper)p.analysis={mapper:rom.mapper,active:cfg,contexts:{}};
 const cs=p.analysis.contexts,key=configKey(cfg);
 if(!Object.hasOwn(cs,key)&&Object.keys(cs).length>=64)throw Error('Лимит 64 сохранённых конфигураций mapper');
 cs[key]={entries:[...p.entries],labels:{...p.labels}};p.analysis.active={...cfg};
}
function chooseConfig(next){
 M.snapshot(rom,next);persistContext();
 const c=p.analysis?.contexts?.[configKey(next)];p.entries=c?[...c.entries]:[];p.labels=c?{...c.labels}:{};
 cfg=next;analyze();counts();status('Снимок '+pro.description.name+' · '+Object.entries(cfg).map(([k,v])=>k+'='+v).join(', '));renderActive();renderShell();
}
function engineStop(){}
let visualIndex=0;
function counts(){defaultControls();const list=[['ROM',p.romName||'Нет ROM'],['Mapper',rom?rom.mapper+' · '+(M.describe(rom).name||'unknown'):'—'],['PRG / CHR',rom?(rom.prgBytes/1024)+' / '+(rom.chrBytes/1024)+' КиБ':'—'],['Инструкции',result?result.stats.decoded:'—'],['VGA ресурсы',p.sprites.length+' спрайт. / '+p.tiles.length+' тайл.']];$('metrics').replaceChildren(...list.map(([k,v])=>{const d=el('div',undefined,'metric');d.append(el('small',k),el('strong',v));return d;}));}
function reset(data){engineStop(true);engineLevel=engineObject=visualIndex=0;engineLog=[];nativeLevel=0;nativeState=null;nativeTiles=null;nativePlayer=null;romTicket++;graphicsSnapshot=null;apuReport=null;apuPage=0;stopAudio();p=data.p;pipeline?.invalidate();pipelineSelected=null;bytes=data.bytes;originalBytes=bytes?.slice()||null;resetRomHeader();preview?.invalidate('Открыт новый проект.');dynamic?.invalidate();logic?.invalidate();porting?.invalidate();behavior?.invalidate();fsm?.invalidate();recovery?.invalidate();levelrec?.invalidate();structure?.invalidate();flow?.invalidate();control?.invalidate();translator?.invalidate();cfg=null;$('deepQuery').value='';bank=chr=asset=lev=track=hexPage=hexAt=0;kind='sprites';$('assetKind').value=kind;undo=[];analyze();counts();$('projectName').value=p.name;$('embedRom').checked=false;status('Проект: '+p.name+(rom&&!pro?' · Mapper не поддерживается статическим анализом':'')+(rom&&rom.chrBytes===0?' · CHR-ROM отсутствует (возможен CHR-RAM)':''));renderActive();renderShell();}
function loadRom(b,name){S.readRom(b);engineStop(true);graphicsSnapshot=null;apuReport=null;apuPage=0;stopAudio();if(p.romName!==name){p.entries=[];p.labels={};delete p.analysis;}cfg=null;$('deepQuery').value='';bytes=b;originalBytes=b.slice();preview?.invalidate('Открыта новая ROM.');dynamic?.invalidate();logic?.invalidate();porting?.invalidate();behavior?.invalidate();fsm?.invalidate();recovery?.invalidate();levelrec?.invalidate();structure?.invalidate();flow?.invalidate();control?.invalidate();translator?.invalidate();p.romName=name.slice(0,255);resetRomHeader();bank=chr=hexPage=hexAt=0;undo=[];analyze();counts();status('ROM: '+p.romName+(pro?' · анализ выбранного PRG-снимка завершён':' · заголовок/PRG/CHR доступны, mapper не поддержан'));renderActive();renderShell();}
click('demo',()=>reset(S.demo()));click('loadMapperDemo',()=>{const choice=$('mapperDemo').value,d=S.demo();if(choice==='opcode'){d.bytes=A.opcodeDemo();d.p.romName='original-opcodes.nes';d.p.name='Original opcode fixture';reset(d);return;}const m=Number(choice);d.bytes=M.synthetic(m);d.p.romName='original-mapper-'+m+'.nes';d.p.name='Original '+M.names[m]+' fixture';reset(d);});click('newProject',()=>{if(confirm('Создать новый проект? Несохранённые изменения будут потеряны.'))reset({p:S.project(),bytes:null});});
function chooseRom(mode){romIntent=mode;romTicket++;$('romFile').click();}
click('openRom',()=>chooseRom('analyze'));click('openPlayRom',()=>chooseRom('play'));
function defaultControls(){
 for(const id of ['defaultRomChoose','defaultRomRemember','defaultRomLoad','defaultRomPlay','defaultRomClear'])$(id).disabled=defaultBusy||!defaults||(id==='defaultRomRemember'&&!originalBytes)||(['defaultRomLoad','defaultRomPlay','defaultRomClear'].includes(id)&&!defaultRecord);
}
function defaultMessage(text){txt('defaultRomStatus',text);}
function storedRecord(record){
 if(!record)return null;
 if(typeof record.name!=='string'||!(record.bytes instanceof Uint8Array))throw Error('Повреждённая локальная ROM; выберите файл заново.');
 S.readRom(record.bytes);return {name:record.name.slice(0,255),bytes:record.bytes};
}
function defaultLabel(){return defaultRecord?defaultRecord.name+' · '+defaultRecord.bytes.length.toLocaleString('ru-RU')+' байт · сохранено в браузере':'Default ROM не задана · используется оригинальное демо.';}
async function rememberDefault(name,b){
 if(!defaults)throw Error('Локальное хранилище недоступно.');
 if(defaultBusy)throw Error('Дождитесь завершения операции с default ROM.');
 S.readRom(b);defaultBusy=true;defaultControls();defaultMessage('Сохраняю локальную ROM…');
 try{await defaults.save(name.slice(0,255),b);defaultRecord={name:name.slice(0,255),bytes:b.slice()};defaultMessage(defaultLabel());status('Default ROM сохранена только в браузере.');}
 catch(e){defaultMessage('Не удалось сохранить ROM: '+e.message);throw e;}
 finally{defaultBusy=false;defaultControls();}
}
async function restoreDefault(){
 if(!defaults){defaultMessage('IndexedDB недоступна.');defaultControls();return;}
 const ticket=romTicket;defaultBusy=true;defaultControls();
 try{
  defaultRecord=storedRecord(await defaults.get());defaultMessage(defaultLabel());
  if(defaultRecord&&ticket===romTicket){
   const q=S.project();q.name=defaultRecord.name.replace(/\.nes$/i,'').slice(0,80)||'Default ROM';q.romName=defaultRecord.name;
   reset({p:q,bytes:defaultRecord.bytes.slice()});status('Локальная default ROM загружена · '+q.romName);
  }
 }catch(e){defaultMessage('Локальная ROM недоступна: '+e.message);}
 finally{defaultBusy=false;defaultControls();}
}
click('defaultRomOpen',()=>show('project'));
click('defaultRomChoose',()=>chooseRom('default'));
click('defaultRomRemember',()=>rememberDefault(p.romName,originalBytes));
click('defaultRomLoad',()=>{if(defaultRecord){romTicket++;loadRom(defaultRecord.bytes.slice(),defaultRecord.name);}});
click('defaultRomPlay',async()=>{if(defaultRecord){romTicket++;loadRom(defaultRecord.bytes.slice(),defaultRecord.name);await startPreview();}});
click('defaultRomClear',async()=>{
 if(!defaultRecord||!defaults)return;
 defaultBusy=true;defaultControls();
 try{await defaults.clear();defaultRecord=null;defaultMessage(defaultLabel());status('Локальная default ROM удалена; открытая ROM не изменена.');}
 catch(e){defaultMessage('Не удалось удалить default ROM: '+e.message);throw e;}
 finally{defaultBusy=false;defaultControls();}
});

change('romFile',async()=>{
 const f=$('romFile').files[0],mode=romIntent,ticket=++romTicket;romIntent='analyze';$('romFile').value='';if(!f)return;
 if(f.size>S.MAX_ROM)throw Error('ROM > 64 МиБ');
 const b=new Uint8Array(await f.arrayBuffer());if(ticket!==romTicket)return;
 loadRom(b,f.name);
 if(mode==='default'){await rememberDefault(f.name,b);if(ticket!==romTicket)return;}
 if(mode==='play')await startPreview();
});
click('openProject',()=>$('projectFile').click());change('projectFile',async()=>{const f=$('projectFile').files[0];if(!f)return;try{if(f.size>S.MAX_PROJECT)throw Error('Проект слишком большой');reset(S.load(await f.text()));}finally{$('projectFile').value='';}});
function paint(canvas,im,pal,grid=true){const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,sx=w/im.w,sy=h/im.h;ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,w,h);for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){ctx.fillStyle=pal[im.p[y*im.w+x]]||'#000000';ctx.fillRect(Math.floor(x*sx),Math.floor(y*sy),Math.ceil(sx),Math.ceil(sy));}
 if(grid&&sx>=6&&sy>=6){ctx.strokeStyle='#ffffff22';ctx.lineWidth=1;ctx.beginPath();for(let x=1;x<im.w;x++){ctx.moveTo(x*sx,0);ctx.lineTo(x*sx,h);}for(let y=1;y<im.h;y++){ctx.moveTo(0,y*sy);ctx.lineTo(w,y*sy);}ctx.stroke();}}
function xy(canvas,e,w,h){const r=canvas.getBoundingClientRect();return [Math.floor((e.clientX-r.left)*w/r.width),Math.floor((e.clientY-r.top)*h/r.height)];}
function drag(id,fn){const c=$(id);let down=false,last='';const go=guard(e=>{const rect=c.getBoundingClientRect(),key=Math.floor(e.clientX-rect.left)+','+Math.floor(e.clientY-rect.top);if(key!==last){last=key;fn(e);}});c.onpointerdown=e=>{down=true;last='';c.setPointerCapture(e.pointerId);go(e);};c.onpointermove=e=>{if(down)go(e);};c.onpointerup=c.onpointercancel=()=>down=false;c.onlostpointercapture=()=>down=false;}
function swatch(container,i,idx,color,selected,fn){const b=button(String(i),fn,selected?'active':'');b.style.background=color;b.title='Индекс '+idx+' · '+color;container.append(b);}
function chrCount(){return Math.floor((rom?.chrBytes||0)/16);}
function setQuad(){const n=chr;$('quadIds').value=[n,n+1,n+16,n+17].map(x=>h(x)).join(' ');}
function chrRender(){
 const n=chrCount(),can=$('patterns'),ctx=can.getContext('2d'),ed=$('chrEdit'),cp=p.chrPalette.map(i=>p.palette[i]);ctx.fillStyle='#101923';ctx.fillRect(0,0,can.width,can.height);$('chrColors').replaceChildren();$('chrMapping').replaceChildren();
 p.chrPalette.forEach((idx,i)=>{swatch($('chrColors'),i,idx,cp[i],i===chrInk,()=>{chrInk=i;chrRender();});const label=el('label','NES '+i+' → '),input=el('input');input.type='number';input.min='0';input.max='255';input.value=idx;input.setAttribute('aria-label','VGA индекс для CHR '+i);input.onchange=guard(()=>{const x=Number(input.value);if(!Number.isInteger(x)||x<0||x>255)throw Error('Индекс 0–255');p.chrPalette[i]=x;chrRender();});label.append(input);$('chrMapping').append(label);});
 for(const id of ['chrSprite','chrQuad','quadSprite','quadTile'])$(id).disabled=!n;
 $('bankPrev').disabled=!n||bank===0;$('bankNext').disabled=!n||((bank+1)*256>=n);txt('bankText',n?(bank+1)+' / '+Math.ceil(n/256):'—');
 if(!n){ed.getContext('2d').clearRect(0,0,ed.width,ed.height);txt('chrInfo','Нет CHR-ROM. Откройте ROM с CHR или используйте VGA-редактор.');txt('chrSelected','—');return;}
 if(chr>=n)chr=bank*256;
 const scale=can.width/128;
 for(let i=0;i<Math.min(256,n-bank*256);i++){const t=S.decodeCHR(bytes,rom,i+bank*256);const ox=(i%16)*8*scale,oy=Math.floor(i/16)*8*scale;for(let y=0;y<8;y++)for(let x=0;x<8;x++){ctx.fillStyle=cp[t.p[y*8+x]];ctx.fillRect(ox+x*scale,oy+y*scale,scale,scale);}}
 ctx.strokeStyle='#ffffff';ctx.lineWidth=2;const pos=chr-bank*256;if(pos>=0&&pos<256)ctx.strokeRect((pos%16)*8*scale+1,Math.floor(pos/16)*8*scale+1,8*scale-2,8*scale-2);
 paint(ed,S.decodeCHR(bytes,rom,chr),cp);txt('chrSelected','$'+h(chr));txt('chrInfo',n+' тайлов · CHR file offset $'+h(rom.chrOffset,6));renderInspector();
}
click('bankPrev',()=>{bank--;chr=bank*256;setQuad();chrRender();});click('bankNext',()=>{bank++;chr=bank*256;setQuad();chrRender();});
$('patterns').onclick=guard(e=>{if(!chrCount())return;const [x,y]=xy($('patterns'),e,16,16),i=bank*256+y*16+x;if(x>=0&&x<16&&y>=0&&y<16&&i<chrCount()){chr=i;setQuad();chrRender();}});
drag('chrEdit',e=>{if(!chrCount())return;const [x,y]=xy($('chrEdit'),e,8,8);if(x<0||x>7||y<0||y>7)return;const im=S.decodeCHR(bytes,rom,chr);if(im.p[y*8+x]===chrInk)return;im.p[y*8+x]=chrInk;S.encodeCHR(bytes,rom,chr,im.p);preview?.workingChanged();dynamic?.invalidate();logic?.invalidate();porting?.invalidate();behavior?.invalidate();fsm?.invalidate();recovery?.invalidate();levelrec?.invalidate();structure?.invalidate();flow?.invalidate();control?.invalidate();translator?.invalidate();chrRender();});
click('chrQuad',setQuad);
function copyCHR(ids,type){asset=S.addImage(p,type,S.composeCHR(bytes,rom,ids,p.chrPalette,type));kind=type;$('assetKind').value=type;counts();status('Скопировано в '+type+' · #'+asset);show('assets');}
function quad(){const parts=$('quadIds').value.trim().split(/[\s,]+/);if(parts.length!==4)throw Error('Нужны 4 номера CHR');return parts.map(x=>hexnum(x,chrCount()-1));}
click('chrSprite',()=>copyCHR([chr],'sprites'));click('quadSprite',()=>copyCHR(quad(),'sprites'));click('quadTile',()=>copyCHR(quad(),'tiles'));
function assetRender(full=true){
 const group=p[kind],im=group[asset]||group[0];asset=group.indexOf(im);txt('assetTitle',(kind==='tiles'?'Тайл ':'Спрайт ')+asset+' · '+im.w+'×'+im.h);
 $('assetW').disabled=$('assetH').disabled=kind==='tiles';if(kind==='tiles'){$('assetW').value=$('assetH').value=16;}
 const c=$('assetEdit');c.width=im.w* Math.max(1,Math.floor(384/Math.max(im.w,im.h)));c.height=im.h*Math.max(1,Math.floor(384/Math.max(im.w,im.h)));paint(c,im,p.palette);
 $('ink').value=ink;$('colorEdit').value=p.palette[ink];
 if(full){$('assetGrid').replaceChildren(...group.map((im,i)=>{const b=button('',()=>{asset=i;assetRender();},i===asset?'active':''),can=el('canvas');can.width=im.w;can.height=im.h;paint(can,im,p.palette,false);b.append(can,el('span','#'+i));return b;}));$('paletteGrid').replaceChildren();p.palette.forEach((color,i)=>swatch($('paletteGrid'),i,i,color,i===ink,()=>{ink=i;assetRender();}));}renderInspector();
}
change('assetKind',()=>{kind=$('assetKind').value;asset=0;assetRender();});click('assetNew',()=>{const w=kind==='tiles'?16:number('assetW',1,64),hh=kind==='tiles'?16:number('assetH',1,64);asset=S.addImage(p,kind,S.blank(w,hh));counts();assetRender();renderShell();});click('assetCopy',()=>{const im=p[kind][asset];asset=S.addImage(p,kind,{...im,p:im.p.slice()});counts();assetRender();renderShell();});
drag('assetEdit',e=>{const im=p[kind][asset],[x,y]=xy($('assetEdit'),e,im.w,im.h);if(x<0||x>=im.w||y<0||y>=im.h||im.p[y*im.w+x]===ink)return;im.p[y*im.w+x]=ink;paint($('assetEdit'),im,p.palette);const thumb=$('assetGrid').children[asset]?.querySelector('canvas');if(thumb)paint(thumb,im,p.palette,false);});
change('ink',()=>{ink=number('ink',0,255);assetRender();});$('colorEdit').oninput=guard(()=>{p.palette[ink]=$('colorEdit').value;assetRender();});
function mapRender(){
 const l=p.levels[lev];options('levelSelect',p.levels.map((l,i)=>[i,l.name]),lev);$('levelName').value=l.name;
 const prev=Number($('mapTile').value)||0;options('mapTile',p.tiles.map((_,i)=>[i,'#'+i]),Math.min(prev,p.tiles.length-1));txt('levelInfo',l.w+' × '+l.h+' клеток');drawMap();renderInspector();
}
function drawMap(){
 const l=p.levels[lev],c=$('mapEdit'),cell=Math.max(1,Math.floor(1024/Math.max(l.w,l.h)));c.width=l.w*cell;c.height=l.h*cell;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
 const tiles=p.tiles.map(im=>{const a=el('canvas');a.width=a.height=16;paint(a,im,p.palette,false);return a;});
 for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++){const i=y*l.w+x;ctx.drawImage(tiles[l.map[i]],x*cell,y*cell,cell,cell);if($('mapMode').value!=='tile'&&l.col[i]){ctx.fillStyle='#ff444488';ctx.fillRect(x*cell,y*cell,cell,cell);}}
 if(cell>=8){ctx.strokeStyle='#ffffff22';ctx.beginPath();for(let x=1;x<l.w;x++){ctx.moveTo(x*cell,0);ctx.lineTo(x*cell,c.height);}for(let y=1;y<l.h;y++){ctx.moveTo(0,y*cell);ctx.lineTo(c.width,y*cell);}ctx.stroke();}
}
change('levelSelect',()=>{lev=Number($('levelSelect').value);mapRender();});change('mapMode',drawMap);click('levelAdd',()=>{if(p.levels.length>=64)throw Error('Лимит 64 уровня');p.levels.push(S.level($('levelName').value||'Level '+(p.levels.length+1),number('levelW',1,128),number('levelH',1,128)));lev=p.levels.length-1;mapRender();renderShell();});click('levelRename',()=>{p.levels[lev].name=$('levelName').value;mapRender();renderShell();});
drag('mapEdit',e=>{const l=p.levels[lev],[x,y]=xy($('mapEdit'),e,l.w,l.h);if(x<0||x>=l.w||y<0||y>=l.h)return;const i=y*l.w+x,mode=$('mapMode').value,k=mode==='tile'?'map':'col',v=mode==='tile'?Number($('mapTile').value):mode==='solid'?1:0;if(l[k][i]===v)return;l[k][i]=v;drawMap();});
function hexRender(){
 const r=rom?S.region(rom,$('hexRegion').value):{size:0,start:0},max=Math.max(0,Math.floor((r.size-1)/256));hexPage=Math.min(max,hexPage);if(hexAt<hexPage*256||hexAt>=Math.min((hexPage+1)*256,r.size))hexAt=hexPage*256;
 $('hexHead').replaceChildren();const head=el('tr');for(const v of ['Offset',...Array.from({length:16},(_,i)=>h(i,1)),'ASCII'])head.append(el('th',v));$('hexHead').append(head);
 const rows=[];for(let at=hexPage*256;at<Math.min(r.size,(hexPage+1)*256);at+=16){const tr=el('tr');tr.append(el('td',h(at,6),'hex'));let ascii='';for(let x=0;x<16;x++){const td=el('td'),i=at+x;if(i<r.size){const v=bytes[r.start+i];td.append(button(h(v,2),()=>{hexAt=i;hexRender();},i===hexAt?'active':''));ascii+=v>=32&&v<127?String.fromCharCode(v):'.';}tr.append(td);}tr.append(el('td',ascii,'hex'));rows.push(tr);}$('hexRows').replaceChildren(...rows);
 const valid=r.size>0;$('hexPrev').disabled=!valid||hexPage===0;$('hexNext').disabled=!valid||hexPage===max;for(const id of ['hexJump','hexPatch'])$(id).disabled=!valid;$('hexUndo').disabled=!undo.length;$('romExport').disabled=!rom;txt('hexInfo',valid?r.size+' B · страница '+(hexPage+1)+' / '+(max+1):'Нет данных');txt('hexSelected',valid?'$'+h(hexAt,6)+' · file $'+h(r.start+hexAt,6):'—');$('hexByte').value=valid?h(bytes[r.start+hexAt],2):'';$('hexGo').value=h(hexPage*256,6);renderInspector();
}
change('hexRegion',()=>{hexPage=hexAt=0;hexRender();});click('hexPrev',()=>{hexPage--;hexAt=hexPage*256;hexRender();});click('hexNext',()=>{hexPage++;hexAt=hexPage*256;hexRender();});click('hexJump',()=>{const r=S.region(rom,$('hexRegion').value);hexAt=hexnum($('hexGo').value,r.size-1);hexPage=Math.floor(hexAt/256);hexRender();});
click('hexPatch',()=>{const k=$('hexRegion').value,v=hexnum($('hexByte').value,255),old=S.patch(bytes,rom,k,hexAt,v);if(old!==v){preview?.workingChanged();dynamic?.invalidate();logic?.invalidate();porting?.invalidate();behavior?.invalidate();fsm?.invalidate();recovery?.invalidate();levelrec?.invalidate();structure?.invalidate();flow?.invalidate();control?.invalidate();translator?.invalidate();undo.push({k,at:hexAt,old,value:v});if(undo.length>1024)undo.shift();if(k==='PRG')analyze();}counts();hexRender();renderShell();status('Байт изменён · '+k+' $'+h(hexAt,6));});
click('hexUndo',()=>{const u=undo[undo.length-1],r=S.region(rom,u.k);if(bytes[r.start+u.at]!==u.value){undo.pop();hexRender();throw Error('Байт позже изменён в CHR; отмена этой HEX-правки небезопасна');}undo.pop();S.patch(bytes,rom,u.k,u.at,u.old);preview?.workingChanged();dynamic?.invalidate();logic?.invalidate();porting?.invalidate();behavior?.invalidate();fsm?.invalidate();recovery?.invalidate();levelrec?.invalidate();structure?.invalidate();flow?.invalidate();control?.invalidate();translator?.invalidate();if(u.k==='PRG')analyze();counts();$('hexRegion').value=u.k;hexAt=u.at;hexPage=Math.floor(hexAt/256);hexRender();renderShell();status('HEX-правка отменена');});
click('romExport',()=>download('edited-authorized.nes',bytes,'application/octet-stream'));
function resetRomHeader(){
 $('romHeaderName').value=S.romHeaderName(p.romName);
 $('romHeaderSource').value='working';
}
function selectedRomHeaderBytes(){return $('romHeaderSource').value==='original'?originalBytes:bytes;}
function romHeaderRender(){
 const b=selectedRomHeaderBytes(),btn=$('romHeaderDownload');
 btn.disabled=true;txt('romHeaderPreview','');
 if(!b){txt('romHeaderInfo','Откройте ROM или оригинальное демо.');return;}
 try{
   const i=S.romHeaderInfo(b,$('romHeaderName').value,$('romHeaderFormat').value||'arduino');
   txt('romHeaderInfo',i.filename+' · '+i.rom.format+' · Mapper '+i.rom.mapper+' · '+i.size.toLocaleString('ru-RU')+' байт');
   txt('romHeaderPreview',i.begin+S.romHeaderLine(b,0)+'    // ... остальные байты ROM ...\n'+i.end);
   btn.disabled=false;
 }catch(e){txt('romHeaderInfo',e.message);}
}
click('romHeaderOpen',()=>show('project'));click('romHeaderFromHex',()=>show('project'));
change('romHeaderSource',romHeaderRender);change('romHeaderFormat',romHeaderRender);
$('romHeaderName').oninput=guard(romHeaderRender);
click('romHeaderDownload',()=>{
 const b=selectedRomHeaderBytes(),name=$('romHeaderName').value,format=$('romHeaderFormat').value||'arduino';
 const parts=S.romHeaderParts(b,name,format);
 download(name+'.h',parts,'text/plain;charset=utf-8');
 status('Экспорт ROM → '+name+'.h · '+b.length+' байт без изменений');
});
function memoryRender(){
 const regions=S.memoryMap(result),max=Math.max(1,...regions.map(x=>x.reads+x.writes));$('memoryTable').replaceChildren(...regions.map((r,i)=>{const tr=el('tr'),cell=el('td'),bar=el('div',undefined,'bar'),fill=el('i');fill.style.width=(r.reads+r.writes)*100/max+'%';bar.append(fill);cell.append(button(r.name,()=>{memRegion=i;memoryRender();},i===memRegion?'active':''),bar);tr.append(el('td',r.range,'hex'),cell,el('td',String(r.reads)),el('td',String(r.writes)),el('td',String(r.dynamic)));return tr;}));$('memRefs').replaceChildren(...regions[memRegion].refs.slice(0,500).map(r=>{const tr=el('tr');[h(r.pc),h(r.address),r.kind,r.device].forEach(t=>tr.append(el('td',t)));return tr;}));if(!result)txt('memRefs','Нет статических результатов.');
}
function codeRender(){const curr=Number($('func').value),addresses=new Set((result?.instructions||[]).map(i=>i.addr)),list=(result?.functions||[]).filter(f=>addresses.has(f.address));const selected=list.some(f=>f.address===curr)?curr:list.some(f=>f.address===result?.vectors.RESET)?result.vectors.RESET:list[0]?.address;options('func',list.map(f=>[f.address,'$'+h(f.address)+' · '+(p.labels[h(f.address)]||f.kinds.join(', '))]),selected);const valid=list.length>0;for(const id of ['entryAdd','cppExport','pseudoExport','labelSave'])$(id).disabled=id==='entryAdd'?!result:id==='cppExport'?(!valid||result.snapshotOnly):!valid;txt('codeInfo',result?result.stats.decoded+' инструкций · '+result.issues.length+' диагностик · '+Math.round(result.stats.coverage*10000)/100+'% PRG':'Mapper не поддерживается');renderFunction();}
function renderFunction(){const v=$('func').value;if(result&&v){const a=Number(v);txt('pseudo',S.decompile(result,a,p.labels));$('labelName').value=p.labels[h(a)]||'';}else{txt('pseudo','Нет анализируемой функции.');$('labelName').value='';}renderInspector();}
change('func',renderFunction);click('entryAdd',()=>{const a=hexnum($('entry').value,0xffff);if(a<0x8000||p.entries.length>=256)throw Error('Адрес $8000–$FFFF; максимум 256 входов');if(!p.entries.includes(a))p.entries.push(a);analyze();counts();codeRender();$('func').value=String(a);renderFunction();renderShell();});click('labelSave',()=>{const a=h(Number($('func').value)),name=$('labelName').value;if(name&&!/^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/.test(name))throw Error('Введите идентификатор C++');if(name)p.labels[a]=name;else delete p.labels[a];codeRender();renderShell();});
click('pseudoExport',()=>download('function_pseudocode.txt',$('pseudo').textContent));click('cppExport',()=>download('rom_logic.hpp',A.generateCpp(result)));
function renderApu(){
 const r=apuReport;for(const id of ['apuJson','apuHeader','apuImport','apuFilter'])$(id).disabled=!r||(id==='apuHeader'&&!r.events.length);
 $('apuTake').disabled=!preview;
 txt('apuStatus',r?r.romName+' · '+r.source+' · '+r.frames+' кадров · '+r.events.length+' событий · '+(r.durationCycles*1000/r.cpuHz).toFixed(0)+' мс · '+r.reason:'Запустите ROM в NES Preview и нажмите APU REC. Или откройте оригинальный APU test ROM.');
 const rows= r?Music.summary(r).map((c,i)=>[c.name,c.writes,c.activeFrames,i<3?(c.last?.hz?c.last.hz.toFixed(1)+' Hz':'—'):'—']):Music.CHANNELS.map(n=>[n,'—','—','—']);
 const row=values=>{const tr=el('tr');for(const value of values)tr.append(el('td',String(value)));return tr;};
 $('apuChannels').replaceChildren(...rows.map(row));
 const canvas=$('apuTimeline'),ctx=canvas.getContext('2d'),w=720;ctx.fillStyle='#0d141c';ctx.fillRect(0,0,w,100);
 const colors=['#7fe5c2','#73a7f5','#deb9ff','#ffcc83','#ea91b0'];
 for(let ch=0;ch<5;ch++){ctx.fillStyle='#263642';ctx.fillRect(0,ch*20+2,w,16);if(r?.durationCycles){ctx.fillStyle=colors[ch];for(let i=0;i+1<r.samples.length;i++){const a=r.samples[i],b=r.samples[i+1];if(a.channels[ch].active){const x=Math.floor(a.cycle*w/r.durationCycles),end=Math.ceil(b.cycle*w/r.durationCycles);ctx.fillRect(x,ch*20+2,Math.max(1,end-x),16);}}}}

 const filter=$('apuFilter').value||'all',events=(r?.events||[]).filter(e=>filter==='all'||Music.register(e.address)===Number(filter)),size=100;
 apuPage=Math.min(apuPage,Math.max(0,Math.ceil(events.length/size)-1));
 $('apuEvents').replaceChildren(...events.slice(apuPage*size,(apuPage+1)*size).map(e=>row([e.cycle,(e.cycle*1000/r.cpuHz).toFixed(2),'$'+h(e.address),'$'+h(e.value,2),Music.CHANNELS[Music.register(e.address)]||'Control'])));
 txt('apuPage',events.length?(apuPage*size+1)+'–'+Math.min(events.length,(apuPage+1)*size)+' / '+events.length:'0 событий');
 $('apuPrev').disabled=apuPage===0;$('apuNext').disabled=(apuPage+1)*size>=events.length;
}
function takeApu(){if(!preview)throw Error('Сначала запустите NES Preview.');apuReport=preview.getApuCapture();apuPage=0;$('apuFilter').value='all';show('audio');}
click('previewApuStop',takeApu);click('apuTake',takeApu);click('apuGoPreview',()=>show('preview'));
click('apuDemo',async()=>{if(!confirm('Открыть оригинальный APU test ROM? Несохранённые изменения будут потеряны.'))return;const q=S.project();q.name='Original APU Test';q.romName='original-apu-test.nes';reset({p:q,bytes:window.NESAPUDemo.rom()});const expected=originalBytes;show('preview');const instance=await renderPreview();if(instance&&studioVisible&&active==='preview'&&expected===originalBytes){await instance.start('original');await instance.startApuCapture();}});
click('apuJson',()=>{if(apuReport)download('apu_capture.json',JSON.stringify(apuReport,null,2),'application/json');});
click('apuHeader',()=>{if(apuReport)download('apu_events.h',Music.eventHeader(apuReport));});
change('apuFilter',()=>{apuPage=0;renderApu();});click('apuPrev',()=>{if(apuPage>0)apuPage--;renderApu();});click('apuNext',()=>{apuPage++;renderApu();});
click('apuImport',()=>{if(!apuReport)throw Error('Нет записи APU');const ch=Number($('apuImportChannel').value),out=Music.channelNotes(apuReport,ch);if(!out.notes.some(n=>n.hz>0))throw Error('Нет тональных нот в этом канале');if(p.tracks.length>=64||out.notes.length>256)throw Error('Лимит 64 дорожек / 256 нот. Запишите более короткий фрагмент.');p.tracks.push({name:'APU '+Music.CHANNELS[ch]+' (estimate)',notes:out.notes});track=p.tracks.length-1;audioRender();renderShell();status('Добавлено '+out.notes.length+' нот/пауз · приближение по кадрам · пропущено '+out.droppedMs+' мс коротких сегментов');});
options('notePitch',[['rest','Пауза'],...Array.from({length:61},(_,i)=>[i+36,Music.noteName(i+36)])],69);
change('notePitch',()=>{$('noteHz').value=String($('notePitch').value==='rest'?0:Music.noteHz(Number($('notePitch').value)));});
click('trackMIDI',()=>download('track_'+track+'.mid',Music.midi(p.tracks[track]),'audio/midi'));
function audioRender(){renderApu();const t=p.tracks[track];txt('trackInfo',t.notes.length+' нот/пауз · '+t.notes.reduce((a,n)=>a+n.ms,0)+' мс');options('trackSelect',p.tracks.map((x,i)=>[i,x.name]),track);$('trackName').value=t.name;$('notes').replaceChildren(...t.notes.map((n,i)=>{const row=el('div',undefined,'note'),hz=el('input'),ms=el('input');hz.type=ms.type='number';hz.min='0';hz.max='12000';ms.min='10';ms.max='5000';hz.value=n.hz;ms.value=n.ms;hz.setAttribute('aria-label','Частота ноты '+i);ms.setAttribute('aria-label','Длительность ноты '+i);const commit=guard(()=>{let a=Number(hz.value),b=Number(ms.value);if(!Number.isInteger(a)||a<0||a>12000||!Number.isInteger(b)||b<10||b>5000){hz.value=n.hz;ms.value=n.ms;throw Error('Частота 0–12000; длительность 10–5000 мс');}n.hz=a;n.ms=b;audioRender();});hz.onchange=ms.onchange=commit;row.append(el('span',n.hz?Music.noteName(Music.midiNote(n.hz)):'Rest'),hz,ms,button('↑',()=>{if(i>0){[t.notes[i-1],t.notes[i]]=[t.notes[i],t.notes[i-1]];audioRender();}}),button('↓',()=>{if(i+1<t.notes.length){[t.notes[i+1],t.notes[i]]=[t.notes[i],t.notes[i+1]];audioRender();}}),button('Удалить',()=>{t.notes.splice(i,1);audioRender();}));return row;}));renderInspector();}
change('trackSelect',()=>{track=Number($('trackSelect').value);audioRender();});click('trackAdd',()=>{if(p.tracks.length>=64)throw Error('Лимит 64 звука');p.tracks.push({name:$('trackName').value||'Sound '+(p.tracks.length+1),notes:[]});track=p.tracks.length-1;audioRender();renderShell();});click('trackRename',()=>{p.tracks[track].name=$('trackName').value;audioRender();renderShell();});click('noteAdd',()=>{const t=p.tracks[track];if(t.notes.length>=256)throw Error('Лимит 256 нот');t.notes.push({hz:number('noteHz',0,12000),ms:number('noteMs',10,5000)});audioRender();});
function stopAudio(){audioEpoch++;audioNodes.forEach(n=>{try{n.stop();}catch(e){}});audioNodes=[];}
click('trackStop',stopAudio);click('trackPlay',async()=>{stopAudio();const epoch=audioEpoch,notes=p.tracks[track].notes.map(n=>({...n}));const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('Web Audio недоступен');if(!audioContext)audioContext=new C();await audioContext.resume();if(epoch!==audioEpoch||active!=='audio')return;let at=audioContext.currentTime+.02;for(const n of notes){const len=n.ms/1000;if(n.hz){const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='square';o.frequency.value=n.hz;g.gain.value=.045;o.connect(g);g.connect(audioContext.destination);o.start(at);o.stop(at+len);audioNodes.push(o);}at+=len;}});
function exportH(k){download(k==='all'?'vga_assets.h':k+'.h',S.header(p,k));}
click('assetExport',()=>exportH(kind));click('levelExport',()=>exportH('levels'));click('audioExport',()=>exportH('audio'));document.querySelectorAll('[data-header]').forEach(e=>e.onclick=guard(()=>exportH(e.dataset.header)));
change('projectName',()=>{p.name=$('projectName').value;});click('projectSave',()=>{p.name=$('projectName').value;persistContext();download('project.nesvga.json',S.serialize(p,$('embedRom').checked?bytes:null),'application/json');status('Проект сохранён локально');});
function visualDemo(){const q=S.project();q.name='Original Pixel Pad';q.romName='original-preview-demo.nes';return {p:q,bytes:window.NESPreviewDemo.rom()};}
function renderPreview(){
 if(preview){if(studioVisible&&active==='preview')preview.show();return Promise.resolve(preview);}
 if(!previewLoading)previewLoading=import('./nes-preview.mjs?v=0.13.0').then(m=>{
  preview=m.mount({getSource:source=>({bytes:source==='original'?originalBytes:bytes,rom,name:p.romName})});
  if(studioVisible&&active==='preview')preview.show();else preview.hide();
  txt('previewStatus','Готово · выберите источник и нажмите Play.');return preview;
 }).catch(e=>{previewLoading=null;txt('previewStatus','Не удалось загрузить ядро: '+e.message);return null;});
 return previewLoading;
}
async function startPreview(){
 const expected=originalBytes;
 show('preview');const instance=await renderPreview();
 if(instance&&studioVisible&&active==='preview'&&expected===originalBytes)await instance.start('original');
}
click('previewDemo',async()=>{
 if(!confirm('Открыть оригинальное тестовое демо? Несохранённые изменения проекта будут потеряны.'))return;
 reset(visualDemo());await startPreview();
});
window.addEventListener?.('message',e=>{if(e.origin===location.origin&&e.source===window.parent&&e.data?.type==='nes-vga-studio-active'){studioVisible=!!e.data.active;if(!studioVisible){cutsceneUI?.hide();fsm?.hide();behavior?.hide();preview?.hide();porting?.hide();recovery?.hide();levelrec?.hide();structure?.hide();flow?.hide();control?.hide();translator?.hide();pipeline?.hide();stopAudio();nativeState=null;engineStop(true);}else if(active==='cutscenes')cutsceneUI?.show();else if(active==='preview')preview?.show();else if(active==='fsm')fsm?.show();else if(active==='behavior')behavior?.show();else if(active==='porting')porting?.show();else if(active==='recovery')recovery?.show();else if(active==='levelrec')levelrec?.show();else if(active==='structure')structure?.show();else if(active==='flow')flow?.show();else if(active==='control')control?.show();else if(active==='translator')translator?.show();else if(active==='pipeline')pipeline?.show();}});
function graphicsDraw(id,im,colors){
 const canvas=$(id);canvas.width=im.w;canvas.height=im.h;const ctx=canvas.getContext('2d'),data=ctx.createImageData(im.w,im.h);
 const rgb=colors.concat('#202d39').map(c=>parseInt(c.slice(1),16));
 for(let i=0;i<im.p.length;i++){const c=rgb[im.p[i]]||0;data.data[i*4]=c>>16;data.data[i*4+1]=(c>>8)&255;data.data[i*4+2]=c&255;data.data[i*4+3]=255;}
 ctx.putImageData(data,0,0);
}
function selectedGraphics(){return {pal:number('graphicsPalette',0,7),tile:number('graphicsTile',0,511),oam:number('graphicsOam',0,63),page:number('graphicsTable',0,3)};}
function graphicsRender(){
 const s=graphicsSnapshot;$('graphicsDetails').hidden=!s;$('graphicsExport').disabled=!s;$('graphicsCapture').disabled=!preview;
 if(!s){txt('graphicsStatus','Запустите ROM в NES Preview, затем захватите кадр PPU.');return;}
 txt('graphicsStatus',s.romName+' · '+s.source+' · кадр '+s.frame+' · Mapper '+s.mapper+(s.partialFrame?' · частичный кадр':'')+' · 512 CHR · 64 OAM');
 const {pal,tile,oam,page}=selectedGraphics(),colors=s.colors;
 $('graphicsColors').replaceChildren(...colors.slice(pal*4,pal*4+4).map((c,i)=>{const b=el('span');b.style.background=c;b.title=(pal*4+i)+' '+c;return b;}));
 graphicsDraw('graphicsPatterns',G.sheet(s,pal),colors);graphicsDraw('graphicsTilePreview',G.tile(s,tile,pal),colors);
 graphicsDraw('graphicsSprite',G.sprite(s,oam),colors);graphicsDraw('graphicsMap',G.table(s,page),colors);
 const o=G.object(s,oam);txt('graphicsOamInfo','X '+o.x+' · Y '+o.y+' · tile $'+h(o.tile,2)+' · palette '+o.palette+' · '+s.spriteHeight+' px'+(o.flipX?' · flip X':'')+(o.flipY?' · flip Y':'')+(o.behind?' · behind BG':'')+(o.hidden?' · вне экрана':''));
}
function capturePPU(){
 if(!preview)throw Error('Сначала запустите ROM в NES Preview.');
 graphicsSnapshot=preview.getGraphicsSnapshot();
 $('graphicsPalette').value='0';$('graphicsTile').value='0';$('graphicsOam').value='0';$('graphicsTable').value='0';
 show('graphics');status('Снимок PPU захвачен · кадр '+graphicsSnapshot.frame);
}
click('previewCapture',capturePPU);click('graphicsCapture',capturePPU);
click('graphicsPreview',()=>show('preview'));
for(const id of ['graphicsPalette','graphicsTile','graphicsOam','graphicsTable'])change(id,graphicsRender);
$('graphicsPatterns').onclick=guard(e=>{const [x,y]=xy($('graphicsPatterns'),e,32,16);if(x>=0&&x<32&&y>=0&&y<16){$('graphicsTile').value=String(y*32+x);graphicsRender();}});
click('graphicsExport',()=>{if(!graphicsSnapshot)throw Error('Нет снимка PPU');download('ppu_capture.json',JSON.stringify(graphicsSnapshot,null,2),'application/json');});
function graphicsAddSprite(im){
 asset=G.importSprite(p,graphicsSnapshot,im);kind='sprites';$('assetKind').value=kind;counts();show('assets');status('Снимок PPU: спрайт '+asset+' импортирован. Экспорт sprites.h в редакторе.');
}
click('graphicsImportTile',()=>{const {tile,pal}=selectedGraphics();graphicsAddSprite(G.tile(graphicsSnapshot,tile,pal));});
click('graphicsImportSprite',()=>{const {oam}=selectedGraphics();graphicsAddSprite(G.sprite(graphicsSnapshot,oam));});
click('graphicsImportMap',()=>{
 const {page}=selectedGraphics();
 lev=G.importMap(p,graphicsSnapshot,page,'PPU frame '+graphicsSnapshot.frame+' · NT '+page);
 counts();show('levels');status('Nametable '+page+' → уровень 16×15; коллизии пустые. Экспорт levels.h / tiles.h в проекте.');
});
function renderDynamic(){if(dynamic){dynamic.show();return;}if(!dynamicLoading)dynamicLoading=import('./dynamic-ui.mjs?v=0.8.0').then(m=>{dynamic=m.mountDynamic({getSource:()=>({bytes,rom,pro,cfg}),getLiveReport:()=>{if(!preview)throw Error('Сначала запишите трассу в NES Preview / Debugger.');return preview.getRuntimeReport();},download,status});if(active==='dynamic')dynamic.show();}).catch(e=>{dynamicLoading=null;txt('dynStatus',e.message);});}
function renderLogic(){if(logic){logic.show();return;}if(!logicLoading)logicLoading=import('./game-logic-ui.mjs?v=0.14.0').then(m=>{logic=m.mountLogic({getSource:()=>({bytes,rom,pro,cfg,project:p}),getLiveReport:()=>{if(!preview)throw Error('Сначала запишите трассу в NES Preview / Debugger.');return preview.getRuntimeReport();},getDynamicEvidence:()=>dynamic?.getEvidence(),download,status});if(active==='logic')logic.show();}).catch(e=>{logicLoading=null;txt('logicStatus',e.message);});}
function renderFSM(){if(fsm){if(studioVisible)fsm.show();return;}if(!fsmLoading)fsmLoading=import('./fsm-ui.mjs?v=0.26.0').then(m=>{fsm=m.mountFSM({S,A,F:window.NESFSM,Demo:window.NESFSMDemo,getSource:source=>({project:p,bytes:source==='original'?originalBytes:bytes}),loadDemo:d=>{reset(d);show('fsm');},download,status,onChange:renderShell});if(active==='fsm'&&studioVisible)fsm.show();}).catch(e=>{fsmLoading=null;txt('fsmStatus',e.message);});}
function renderBehavior(){if(behavior){if(studioVisible)behavior.show();return;}if(!behaviorLoading)behaviorLoading=import('./behavior-ui.mjs?v=0.33.0').then(m=>{behavior=m.mountBehavior({S,E,V,A,B:window.NESBehaviorSchema,Demo:window.NESBehaviorDemo,R:window.NESRuntimeLoader,getSource:source=>({project:p,bytes:source==='original'?originalBytes:bytes}),loadDemo:d=>{reset(d);show('behavior');},download,status,onChange:renderShell});if(active==='behavior'&&studioVisible)behavior.show();}).catch(e=>{behaviorLoading=null;txt('bfStatus',e.message);});}
function renderPorting(){if(porting){porting.show();return;}if(!portingLoading)portingLoading=import('./porting-ui.mjs?v=0.33.0').then(m=>{porting=m.mountPorting({S,E,V,G,P:window.NESPortSchema,Demo:window.NESPreviewDemo,getSource:source=>({project:p,bytes:source==='original'?originalBytes:bytes}),loadDemo:data=>{reset(data);show('porting');},getLogicModel:()=>logic?.getModel(),download,status,importSprite:(snapshot,index)=>{graphicsSnapshot=snapshot;graphicsAddSprite(G.sprite(snapshot,index));},importMap:(snapshot,page)=>{lev=G.importMap(p,snapshot,page,'Porting PPU '+snapshot.frame+' · NT '+page);counts();show('levels');status('Карта PPU импортирована; коллизии задайте вручную.');},addRule:r=>{if(E.config(p).code)throw Error('Верните стандартный C++ шаблон.');const rules=[...V.rules(p),r];S.validate({...p,platformer:{...E.config(p),rules}});p.platformer={...E.config(p),rules};visualIndex=rules.length-1;show('project');status('Правило добавлено. Сохраните проект и проверьте его в VGA Game Constructor.');}});if(active==='porting'&&studioVisible)porting.show();}).catch(e=>{portingLoading=null;txt('portStatus',e.message);});}
function renderPipeline(){if(pipeline){if(studioVisible){pipeline.show(pipelineSelected);pipelineSelected=null;}return;}if(!pipelineLoading)pipelineLoading=import('./native-pipeline-ui.mjs?v=0.22.0').then(m=>{pipeline=m.mountPipeline({S,E,A,Demo:window.NESStructureDemo,getProject:()=>p,loadDemo:data=>{reset(data);show('pipeline');},download,status,onLibraryChange:renderShell,onBuild:i=>{engineStop(true);engineLevel=i;engineObject=0;counts();show('project');status('Нативный проект готов к сохранению и открытию в VGA Game Constructor.');}});if(active==='pipeline'&&studioVisible){pipeline.show(pipelineSelected);pipelineSelected=null;}}).catch(e=>{pipelineLoading=null;txt('npStatus',e.message);});}
function renderTranslator(){if(translator){if(studioVisible)translator.show();return;}if(!translatorLoading)translatorLoading=import('./native-translator-ui.mjs?v=0.21.0').then(m=>{translator=m.mountTranslator({S,A,Demo:window.NESStructureDemo,ControlDemo:window.NESControlDemo,getSource:source=>({project:p,bytes:source==='original'?originalBytes:bytes}),loadDemo:data=>{reset(data);show('translator');},download,status,onImport:i=>{lev=i;counts();show('levels');},onSave:i=>{pipelineSelected=i;counts();show('pipeline');}});if(active==='translator'&&studioVisible)translator.show();}).catch(e=>{translatorLoading=null;txt('ntStatus',e.message);});}
function renderControl(){if(control){if(studioVisible)control.show();return;}if(!controlLoading)controlLoading=import('./control-flow-ui.mjs?v=0.19.0').then(m=>{control=m.mountControl({S,A,Demo:window.NESControlDemo,getSource:source=>({project:p,bytes:source==='original'?originalBytes:bytes}),loadDemo:data=>{reset(data);show('control');},download,status});if(active==='control'&&studioVisible)control.show();}).catch(e=>{controlLoading=null;txt('cfStatus',e.message);});}
function renderFlow(){if(flow){if(studioVisible)flow.show();return;}if(!flowLoading)flowLoading=import('./data-flow-ui.mjs?v=0.18.0').then(m=>{flow=m.mountFlow({S,A,Demo:window.NESDataFlowDemo,getSource:source=>({project:p,bytes:source==='original'?originalBytes:bytes}),loadDemo:data=>{reset(data);show('flow');},download,status,onNamed:()=>logic?.invalidate()});if(active==='flow'&&studioVisible)flow.show();}).catch(e=>{flowLoading=null;txt('dfStatus',e.message);});}
function renderStructure(){if(structure){structure.show();return;}if(!structureLoading)structureLoading=import('./structure-ui.mjs?v=0.17.0').then(m=>{structure=m.mountStructure({S,A,Demo:window.NESStructureDemo,getSource:source=>({project:p,bytes:source==='original'?originalBytes:bytes}),loadDemo:data=>{reset(data);show('structure');},download,status,onImport:i=>{lev=i;counts();show('levels');}});if(active==='structure'&&studioVisible)structure.show();}).catch(e=>{structureLoading=null;txt('gsStatus',e.message);});}
function renderLevelRecovery(){if(levelrec){levelrec.show();return;}if(!levelrecLoading)levelrecLoading=import('./level-recovery-ui.mjs?v=0.17.0').then(m=>{levelrec=m.mountLevelRecovery({S,A,G,E,Demo:window.NESLevelDemo,getSource:source=>({project:p,bytes:source==='original'?originalBytes:bytes}),loadDemo:data=>{reset(data);show('levelrec');},download,status,onImport:i=>{lev=i;engineLevel=i;engineObject=0;counts();show('levels');}});if(active==='levelrec'&&studioVisible)levelrec.show();}).catch(e=>{levelrecLoading=null;txt('lrStatus',e.message);});}
function renderRecovery(){if(recovery){recovery.show();return;}if(!recoveryLoading)recoveryLoading=import('./recovery-ui.mjs?v=0.20.0').then(m=>{recovery=m.mountRecovery({S,A,G,Demo:window.NESPreviewDemo,getSource:source=>({project:p,bytes:source==='original'?originalBytes:bytes}),loadDemo:data=>{reset(data);show('recovery');},download,status,onImport:a=>{asset=a.first;kind='sprites';$('assetKind').value=kind;counts();renderShell();status('Импортировано '+a.count+' спрайтов с ID '+a.first+'. Откройте редактор ресурсов.');},onNamed:()=>logic?.invalidate(),openPorting:()=>show('porting')});if(active==='recovery'&&studioVisible)recovery.show();}).catch(e=>{recoveryLoading=null;txt('recStatus',e.message);});}
function renderActive(){if(active==='fsm')renderFSM();else if(active==='behavior')renderBehavior();else if(active==='pipeline')renderPipeline();else if(active==='translator')renderTranslator();else if(active==='control')renderControl();else if(active==='flow')renderFlow();else if(active==='structure')renderStructure();else if(active==='levelrec')renderLevelRecovery();else if(active==='recovery')renderRecovery();else if(active==='porting')renderPorting();else if(active==='logic')renderLogic();else if(active==='dynamic')renderDynamic();else if(active==='preview')renderPreview();else if(active==='deep')deepRender();else if(active==='graphics')graphicsRender();else if(active==='chr'){setQuad();chrRender();}else if(active==='assets')assetRender();else if(active==='levels')mapRender();else if(active==='hex')hexRender();else if(active==='memory')memoryRender();else if(active==='code')codeRender();else if(active==='audio')audioRender();else if(active==='project'){$('projectName').value=p.name;$('embedRom').disabled=!bytes;romHeaderRender();defaultControls();}}
function row(values,cls){const r=el('tr',undefined,cls);for(const v of values)r.append(el('td',String(v??'—')));return r;}
function addrText(v,w=4){return v===null||v===undefined?'?':'$'+h(v,w);}
function physical(a){const w=pro?.windows.find(w=>a>=w.start&&a<w.start+w.size);return w?w.offset+a-w.start:null;}
function factsText(f){if(!f)return '';return ['a','x','y','c','z','n','v'].filter(k=>f[k]!==null).map(k=>k.toUpperCase()+'='+h(f[k],k.length===1&&'axy'.includes(k)?2:1)).join(' ');}
function openPC(a){selectedPC=a;$('deepQuery').value=addrText(a);deepPage=0;show('deep');}
function addEntry(a){
 if(!result||!Number.isInteger(a)||a<0x8000||a>0xffff)throw Error('CPU адрес $8000–$FFFF');
 if(!p.entries.includes(a)){if(p.entries.length>=256)throw Error('Лимит 256 входов');p.entries.push(a);}
 analyze();counts();status('Добавлена точка входа '+addrText(a));show('deep');openPC(a);
}
function deepRender(){
 const controls=$('mapperControls');controls.replaceChildren();$('bankWindows').replaceChildren();$('bankRows').replaceChildren();$('classBar').replaceChildren();$('classLegend').replaceChildren();
 const d=M.describe(rom);txt('mapperInfo',pro?(d.name+' · статический снимок, не аппаратная эмуляция. '+(d.switchesPrg?'Потоки после возможной смены PRG-банка остановлены.':'PRG отображается фиксированно.')):d.reason);
 for(const id of ['deepAdd','deepClear','deepReport'])$(id).disabled=!pro;
 const n=pro?.result.instructions.length||0;
 if(pro){
  for(const spec of d.specs){const l=el('label',spec.title+' '),sel=el('select');sel.setAttribute('aria-label',spec.title);const values=spec.values||Array.from({length:spec.max+1},(_,i)=>i);sel.replaceChildren(...values.map((v,i)=>{const o=el('option',spec.labels?.[i]??String(v));o.value=String(v);return o;}));sel.value=String(cfg[spec.id]);sel.onchange=guard(()=>chooseConfig({...cfg,[spec.id]:Number(sel.value)}));l.append(sel);controls.append(l);}
  for(const w of pro.windows){const o=el('div',undefined,'bank-window');o.append(el('small',addrText(w.start)+'–'+addrText(w.start+w.size-1)),el('strong','PRG #'+w.bank),el('small','file PRG +'+addrText(w.offset,6)));$('bankWindows').append(o);}
  const palette={code:'#6cd6b2',data:'#6ea9e9',vectors:'#dcb56f',overlap:'#e67b86',unknown:'#405364'},titles={code:'Код',data:'Чтение ROM',vectors:'Векторы',overlap:'Пересечение',unknown:'Неизвестно'};
  for(const [k,v] of Object.entries(pro.classification)){const bar=el('i');bar.style.background=palette[k];bar.style.width=(v/rom.prgBytes*100)+'%';$('classBar').append(bar);const l=el('span'),box=el('i');box.style.background=palette[k];l.append(box,el('span',titles[k]+' '+v.toLocaleString('ru-RU')));$('classLegend').append(l);}
  $('bankRows').replaceChildren(...pro.banks.map(b=>row([b.bank,addrText(b.start,6),b.code,b.data,b.vectors,b.overlap,b.unknown])));
  txt('classSummary',rom.prgBytes.toLocaleString('ru-RU')+' B · '+pro.banks.length+' банков');
 }else txt('classSummary','—');
 renderDeepRows();
}
function renderDeepRows(){
 const q=$('deepQuery').value.toUpperCase().trim(),facts=new Map((pro?.facts||[]).map(f=>[f.pc,f]));
 const list=(result?.instructions||[]).filter(i=>!q||[addrText(i.addr),addrText(physical(i.addr),6),i.asm||i.error,i.bytes?.map(b=>h(b,2)).join(' ')].join(' ').toUpperCase().includes(q));
 deepPage=Math.min(deepPage,Math.max(0,Math.ceil(list.length/150)-1));const subset=list.slice(deepPage*150,(deepPage+1)*150);
 $('deepRows').replaceChildren(...subset.map(i=>{const r=row([addrText(i.addr),addrText(physical(i.addr),6),i.bytes?.map(b=>h(b,2)).join(' ')||'',(i.asm||i.error)+(i.error&&i.asm?' · неполная':''),(i.vectorRegion?'VECTOR · ':'')+(i.overlaps?.length?'OVERLAP '+i.overlaps.map(a=>addrText(a)).join(', ')+' · ':'')+(i.barrier?'BANK STOP · ':'')+(!i.official&&!i.error?(i.category==='jam'?'JAM (если исполнен) · ':i.category==='unstable'?'UNSTABLE · ':'UNDOC · '+i.cycles+' cyc · '):'')+factsText(facts.get(i.addr))],'asm-row'+(i.addr===selectedPC?' selected':''));r.onclick=guard(()=>{selectedPC=i.addr;renderInspector();renderDeepRows();});return r;}));
 txt('deepCount',list.length?(deepPage*150+1)+'–'+(deepPage*150+subset.length)+' / '+list.length:'0');$('deepPrev').disabled=deepPage===0;$('deepNext').disabled=(deepPage+1)*150>=list.length;
}
$('deepQuery').oninput=guard(()=>{deepPage=0;renderDeepRows();});click('deepPrev',()=>{deepPage--;renderDeepRows();});click('deepNext',()=>{deepPage++;renderDeepRows();});click('deepAdd',()=>addEntry(hexnum($('deepEntry').value,65535)));click('deepClear',()=>{p.entries=[];analyze();counts();renderActive();renderShell();});
click('deepReport',()=>{const {classes,...data}=pro;download('analysis-v04.json',JSON.stringify({schema:'NES-VGA-analysis',version:4,romName:p.romName,...data},null,2),'application/json');});
function treeItem(parent,title,fn,sub=false,tab=''){const b=button(title,fn,'tree-item'+(sub?' sub':'')+(tab===active?' active':''));parent.append(b);}
function renderTree(){
 const t=$('projectTree');t.replaceChildren(el('div',p.name,'ide-title'));
 const group=(title)=>t.append(el('div',title,'tree-group'));
 group('ROM / Analysis');treeItem(t,p.romName||'Открыть ROM',()=>bytes?show('deep'):chooseRom('analyze'),false,'deep');treeItem(t,'NES Preview / Debugger',()=>show('preview'),true,'preview');treeItem(t,'Dynamic Analysis Pro',()=>show('dynamic'),true,'dynamic');treeItem(t,'Game Logic Analyzer',()=>show('logic'),true,'logic');treeItem(t,'Graphics Extractor Pro',()=>show('graphics'),true,'graphics');treeItem(t,'CHR graphics · '+chrCount(),()=>show('chr'),true,'chr');treeItem(t,'HEX / PRG + CHR',()=>show('hex'),true,'hex');treeItem(t,'CPU memory',()=>show('memory'),true,'memory');treeItem(t,'Функции 6502 · '+(result?.functions.length||0),()=>show('code'),false,'code');
 for(const f of (result?.functions||[]).slice(0,40)){treeItem(t,addrText(f.address)+' '+(p.labels[h(f.address)]||f.kinds.join('/')),()=>{show('code');$('func').value=String(f.address);renderFunction();renderInspector();},true);}
 group('VGA Assets');treeItem(t,'Спрайты · '+p.sprites.length,()=>{kind='sprites';asset=0;$('assetKind').value=kind;show('assets');},false,'assets');treeItem(t,'Тайлы · '+p.tiles.length,()=>{kind='tiles';asset=0;$('assetKind').value=kind;show('assets');});group('Levels');
 p.levels.forEach((l,i)=>treeItem(t,l.name+' · '+l.w+'×'+l.h,()=>{lev=i;show('levels');},true,'levels'));
 group('Audio');p.tracks.forEach((s,i)=>treeItem(t,s.name+' · '+s.notes.length,()=>{track=i;show('audio');},true,'audio'));
 group('Build');treeItem(t,'State Machine Recovery · '+(p.stateMachine?.machine?.states.length||0),()=>show('fsm'),false,'fsm');treeItem(t,'Game Behavior Analyzer · '+(p.behaviorCompare?.mappings.length||0),()=>show('behavior'),false,'behavior');treeItem(t,'Native Level Pipeline · '+(p.nativeKernels?.length||0),()=>show('pipeline'),false,'pipeline');treeItem(t,'Native Logic Translator',()=>show('translator'),false,'translator');treeItem(t,'Control & Address Flow',()=>show('control'),false,'control');treeItem(t,'Data Flow Analyzer',()=>show('flow'),false,'flow');treeItem(t,'Game Structure Analyzer',()=>show('structure'),false,'structure');treeItem(t,'Level Recovery Pro',()=>show('levelrec'),false,'levelrec');treeItem(t,'Game Logic Recovery',()=>show('recovery'),false,'recovery');treeItem(t,'Game Porting Assistant',()=>show('porting'),false,'porting');treeItem(t,'Project / Export .h',()=>show('project'),false,'project');
}
function renderInspector(){
 const box=$('inspector');box.replaceChildren();const add=(k,v)=>{const d=el('div',undefined,'inspector-pair');d.append(el('span',k),el('strong',String(v??'—')));box.append(d);};
 add('ROM',p.romName||'—');add('Mapper',rom?rom.mapper+' '+(M.describe(rom).name||''):'—');add('PRG / CHR',rom?(rom.prgBytes/1024)+' / '+(rom.chrBytes/1024)+' KiB':'—');
 for(const [k,v] of Object.entries(result?.vectors||{}))add(k,addrText(v));
 add('Decoded',result?.stats.decoded);add('Diagnostics',result?.issues.length);
 if(pro){box.append(el('h3','PRG windows','inspector-block'));for(const w of pro.windows)add(addrText(w.start), 'bank '+w.bank);add('Abstract flow',pro.converged?'converged':'limit');}
 box.append(el('h3','Текущий редактор','inspector-block'));
 if(active==='deep'&&selectedPC!==null){const i=result?.instructions.find(x=>x.addr===selectedPC),f=pro?.facts.find(x=>x.pc===selectedPC);add('PC',addrText(selectedPC));add('PRG offset',addrText(physical(selectedPC),6));add('Instruction',i?.asm||i?.error);add('Bytes',i?.bytes?.map(b=>h(b,2)).join(' '));add('Facts',factsText(f)||'Unknown');if(f)for(const [k,v] of Object.entries(f.zp))add('ZP '+addrText(Number(k),2),addrText(v,2));}
 else if(active==='assets'){const im=p[kind][asset];add('Collection',kind);add('Image',asset);add('Size',im?.w+'×'+im?.h);add('Brush',ink);}
 else if(active==='graphics'){add('PPU frame',graphicsSnapshot?.frame);add('Source',graphicsSnapshot?.source);add('Sprite size',graphicsSnapshot?.spriteHeight?('8×'+graphicsSnapshot.spriteHeight):'—');}else if(active==='chr'){add('CHR tile',addrText(chr));add('Bank',bank);add('Brush',chrInk);}
 else if(active==='levels'){const l=p.levels[lev];add('Level',l.name);add('Size',l.w+'×'+l.h);add('Solid cells',l.col.filter(Boolean).length);}
 else if(active==='code'){add('Entry',addrText(Number($('func').value)));add('AOT',result&&!result.snapshotOnly?'NROM':'Snapshot only');}
 else if(active==='gui'){add('GUI',p.gui?.enabled?'Enabled':'Disabled');add('VGA','320×240');}else if(active==='cutscenes'){add('Cutscenes',p.cutscenes?.clips.length||0);add('Timeline','60 Hz');}else if(active==='npc'){add('NPC',p.npcSystem?.npcs.length||0);add('Dialogues',p.npcSystem?.nodes.length||0);add('Quests',p.npcSystem?.quests.length||0);}else if(active==='world'){add('Scenes',p.levels.length);add('Portals',p.worldGraph?.portals.length||0);add('Save',E.inventory.size(p)+' B');}else if(active==='inventory'){add('Items',p.inventory?.items.length||0);add('Locks',p.inventory?.locks.length||0);add('Checkpoints',p.inventory?.checkpoints.length||0);add('Save',E.inventory.size(p)+' B');}else if(active==='events'){add('Sensors',p.eventSystem?.sensors.length||0);add('Doors',p.eventSystem?.doors.length||0);add('Rules',p.eventSystem?.rules.length||0);add('Target','Native / C++11');}else if(active==='entities'){add('Types',p.entitySystem?.types.length||0);add('Instances',p.entitySystem?.bindings.length||0);add('Target','Native / C++11');}else if(active==='actions'){add('Bindings',p.actionEngine?.bindings.length||0);add('Actions',p.actionEngine?.actions.length||0);add('Dormant',p.actionEngine?.dormant.length||0);}else if(active==='fsm'){add('States',p.stateMachine?.machine?.states.length||0);add('Rules',p.stateMachine?.machine?.rules.length||0);add('Target','C++11 FSM');}else if(active==='behavior'){add('RAM fields',p.behaviorCompare?.mappings.length||0);add('Target','NES ↔ Native objects');}else if(active==='objects'){add('Profiles',E.objectEngine.entries(p).length);add('Data',E.objectEngine.payload(p)+' B');add('Target','VGA / C++11');}else if(active==='runtime'){add('Runtime Loader',p.runtimeLoader?.enabled?'ON':'OFF');add('Target','Active map + collision + objects');}else if(active==='pipeline'){add('Kernels',p.nativeKernels?.length||0);add('Target','Native levels / objects / C++');}else if(active==='translator'){add('Mode','Observed native kernels');add('Target','Editable IR / C++ / tile map');}else if(active==='control'){add('Mode','Address / branch evidence');add('Target','Verified copy kernel / C++');}else if(active==='flow'){add('Mode','Observed value provenance');add('Target','PRG / RAM / PPU / APU');}else if(active==='structure'){add('Mode','PRG operand / RAM write');add('Target','Structure hypotheses / Indexed8');}else if(active==='levelrec'){add('Mode','PPU / scroll / OAM');add('Target','Editable map / Indexed8');}else if(active==='recovery'){add('Mode','RAM / OAM / PC');add('Source','Observed frame evidence');}else if(active==='porting'){add('RAM mappings',p.porting?.mappings.length||0);add('Target','NES ↔ Native');}else if(active==='visual'){add('Rules',V.rules(p).length);add('Variables',8);add('Target','Event → C++');}else if(active==='engine'){add('Target','Platformer / ESP32-S3');add('Scene',p.levels[engineLevel].name);add('Objects',E.level(p,engineLevel).objects.length);add('Tick','60 Hz');}else if(active==='native'){add('Target','ESP32-S3 / VGA');add('Screen','320×240 Indexed8');add('Native level',p.levels[nativeLevel].name);}else if(active==='audio'){add('Track',p.tracks[track].name);add('Notes',p.tracks[track].notes.length);}
 else if(active==='hex'){add('Region',$('hexRegion').value);add('Offset',addrText(hexAt,6));}
 add('Project',p.name);add('VGA sprites',p.sprites.length);add('VGA tiles',p.tiles.length);add('Levels',p.levels.length);
}
function renderOutput(){
 const body=$('bottomBody');body.replaceChildren();document.querySelectorAll('[data-output]').forEach(e=>e.classList.toggle('active',e.dataset.output===output));
 if(output==='log'){for(const l of journal.slice(-100).reverse())body.append(el('div',l.message,l.bad?'error':'muted'));return;}
 if(!pro){body.append(el('p','Нет статических результатов.','muted'));return;}
 const data=output==='issues'?result.issues:output==='calls'?pro.calls:output==='refs'?pro.refs:output==='writes'?pro.writes:pro.candidates;
 const head={issues:['PC','Тип','Описание'],calls:['Caller candidate','Callsite','Target','PRG offset'],refs:['PC','CPU адрес','PRG offset','Value','Тип'],writes:['PC','Адрес','Value','Mapper register','Следующий PC'],candidates:['PC','Target','Причина','']};
 const table=el('table',undefined,'table-sm'),thead=el('thead'),tr=el('tr');head[output].forEach(h=>tr.append(el('th',h)));thead.append(tr);table.append(thead);
 const tb=el('tbody');for(const d of data.slice(0,500)){let v,pc=d.pc??d.address;if(output==='issues')v=[addrText(d.address),d.kind,d.message];else if(output==='calls')v=[d.callerCandidates.map(a=>p.labels[h(a)]||addrText(a)).join(' / ')||'?',addrText(d.pc),addrText(d.target),addrText(d.physical,6)];else if(output==='refs')v=[addrText(d.pc),addrText(d.address),addrText(d.physical,6),addrText(d.value,2),d.kind];else if(output==='writes')v=[addrText(d.pc),addrText(d.address),addrText(d.value,2),d.register,addrText(d.next)+(d.barrier?' · STOP':'')];else v=[addrText(d.pc),addrText(d.target),d.reason];
  const r=row(v,'asm-row');r.onclick=guard(()=>openPC(pc));if(output==='candidates'){const td=el('td'),b=button('Добавить вход',()=>addEntry(d.target));b.onclick=guard(e=>{e?.stopPropagation?.();addEntry(d.target);});td.append(b);r.append(td);}tb.append(r);}
 table.append(tb);body.append(table);if(!data.length)body.append(el('p','Нет записей в выбранном снимке.','muted'));if(data.length>500)body.append(el('p','Первые 500 из '+data.length+'; полный JSON-отчёт в анализаторе.','muted'));
}
function renderShell(){renderTree();renderInspector();renderOutput();}
document.querySelectorAll('[data-output]').forEach(b=>b.onclick=guard(()=>{output=b.dataset.output;renderOutput();}));
click('bottomToggle',()=>{$('bottomPane').classList.toggle('collapsed');});
function grip(id,variable,axis,sign,min,max){
 const g=$(id);let start=0,base=0;
 const set=v=>document.documentElement.style.setProperty(variable,Math.max(min,Math.min(max,v))+'px');
 g.onpointerdown=e=>{start=axis==='x'?e.clientX:e.clientY;base=parseFloat(getComputedStyle(document.documentElement).getPropertyValue(variable));g.setPointerCapture(e.pointerId);g.onpointermove=ev=>set(base+sign*((axis==='x'?ev.clientX:ev.clientY)-start));g.onpointerup=g.onpointercancel=()=>g.onpointermove=null;};
 g.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const delta=['ArrowLeft','ArrowUp'].includes(e.key)?-16:16;set(parseFloat(getComputedStyle(document.documentElement).getPropertyValue(variable))+sign*delta);}};
}
grip('leftGrip','--left','x',1,160,420);grip('rightGrip','--right','x',-1,180,420);grip('bottomGrip','--bottom','y',-1,90,480);

reset(visualDemo());void restoreDefault();

// Shared local exchange with Paint Studio and the other IDE.
window.VGALinkUI?.mount({app:'nes',host:document.querySelector('header .row'),
 async exportCurrent(docs){
   persistContext();const project=JSON.parse(S.serialize(p));return window.VGALink.bundle('nes',project,{...docs,nes:project},[]);
 },
 async apply(data,original){
  const loaded=S.load(JSON.stringify(data));reset(loaded);show('assets');
 },
 async merge(data,maps){persistContext();const q=window.VGALink.mergeGraphics(p,data,maps);S.validate(q);const original=originalBytes;reset({p:q,bytes:bytes});originalBytes=original;show('assets');}
});
})();
