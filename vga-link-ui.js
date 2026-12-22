/* VGA Link v1.0 — optional UI. All exchange is local; no server or fetch. */
(function(root){
'use strict';
const L=root.VGALink;
if(!L)return;
function mount(adapter){
 const {app,exportCurrent,apply,merge}=adapter;let docs={},current=null,writing=false;
 const el=(tag,text)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;return a;};
 const anchor=(appId)=>{const a=el('a',L.apps[appId].name);a.href=L.apps[appId].url;a.target='_blank';a.rel='noopener';return a;};
 const button=(label,fn)=>{const b=el('button',label);b.type='button';b.className='btn';b.onclick=async()=>{if(writing)return;writing=true;try{await fn();}catch(e){status.textContent='Ошибка: '+e.message;}finally{writing=false;}};return b;};
 const dialog=el('dialog');dialog.id='vgaLinkDialog';dialog.setAttribute('aria-label','VGA Link');
 dialog.style.cssText='max-width:min(760px,94vw);width:720px;max-height:90vh;overflow:auto;background:#17232f;color:#e4eef4;border:1px solid #405767;border-radius:12px;padding:20px;box-shadow:0 12px 50px #0008';
 const title=el('h2','VGA Link 1.0');title.style.margin='0 0 8px';
 const desc=el('p','Единый обмен между тремя студиями. Исходники сохраняются отдельно от совместимой версии; ROM не отправляется.');
 const row=()=>{const r=el('div');r.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0';return r;};
 const links=row();for(const id of Object.keys(L.apps))if(id!==app)links.append(anchor(id));
 const status=el('p','Выберите файл или подготовьте текущий проект.');status.setAttribute('role','status');
 const info=el('pre','');info.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow:auto;background:#0d141c;padding:12px;border-radius:6px';
 const file=el('input');file.type='file';file.accept='.json,.vgaproject,.nesvga,.h,.hpp';file.multiple=true;
 const mode=el('select');for(const s of ['auto','RGB332','Indexed8']){const o=el('option',s==='auto'?'8-bit .h: автоматически по палитре':s);o.value=s;mode.append(o);}
 const target=el('select');for(const id of Object.keys(L.apps))if(id!==app){const o=el('option',L.apps[id].name);o.value=id;target.append(o);}
 const importRow=row(),sendRow=row(),actions=row();
 function show(b){current=L.read(b);const n=current.native;info.textContent=[L.apps[current.source].name,n?'Спрайты: '+n.sprites.length+' · тайлы: '+n.tiles.length+' · карты: '+n.levels.length+' · клипы: '+(n.spriteClips?.length||0):'Совместимая версия не создана.', 'Оригиналы: '+(Object.keys(current.documents).map(k=>L.apps[k].name).join(', ')||'—'),...current.notes.map(x=>'• '+x)].join('\n');restore.disabled=!current.documents[app];importNative.disabled=!n;if(update)update.disabled=!n;}
 function stripROM(b){const q=JSON.parse(JSON.stringify(b));if(q.native)q.native=L.sanitizeNative(q.native);for(const k of ['game','nes'])if(q.documents[k])q.documents[k]=L.sanitizeNative(q.documents[k]);return q;}
 async function prepare(){const b=await exportCurrent(docs);show(stripROM(b));status.textContent='Пакет текущего проекта подготовлен.';return current;}
 async function selectedFile(){const f=[...file.files];if(!f.length)throw Error('Выберите файл.');if(f.some(x=>x.size>L.LIMIT))throw Error('Файл слишком большой.');
 if(f.some(x=>/\.h(pp)?$/i.test(x.name))){if(f.some(x=>!/\.h(pp)?$/i.test(x.name)))throw Error('Выберите только .h файлы либо один JSON.');const text=(await Promise.all(f.map(x=>x.text()))).join('\n');show(L.parseHeader(text,mode.value));}
 else{if(f.length!==1)throw Error('Выберите один JSON / .vgaproject.');show(L.read(await f[0].text()));}status.textContent='Файл прочитан. Выберите способ импорта.';}
 async function importProject(original){if(!current)throw Error('Сначала загрузите пакет.');const data=original?current.documents[app]:current.native;if(!data)throw Error('Нет подходящего проекта.');if(!confirm('Заменить текущий проект? Сохраните несохранённые изменения перед импортом.'))return;await apply(data,original,current);docs=stripROM(current).documents;status.textContent='Импорт завершён. Оригиналы доступны в следующем пакете VGA Link.';dialog.close();}
 const importNative=button('Импортировать совместимую версию',()=>importProject(false)),restore=button('Восстановить оригинал этой студии',()=>importProject(true));
 const withMaps=el('input');withMaps.type='checkbox';const mapLabel=el('label',' Также карты');mapLabel.prepend(withMaps);
 const update=merge?button('Обновить ресурсы без логики',async()=>{if(!current?.native)throw Error('Нет совместимой графики.');if(!confirm('Обновить палитру, спрайты, тайлы, совместимые клипы'+(withMaps.checked?' и карты':'')+' текущего проекта? Логика и звук останутся.'))return;await merge(current.native,withMaps.checked);docs={...docs,...stripROM(current).documents};status.textContent='Ресурсы обновлены; логика и звук сохранены.';dialog.close();}):null;
 importNative.disabled=restore.disabled=true;if(update)update.disabled=true;
 actions.append(button('Подготовить текущий проект',prepare),button('Скачать .vgalink.json',async()=>{await prepare();const s=L.stringify(current),blob=new Blob([s],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='VGA-Link-'+app+'.vgalink.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);status.textContent='Пакет сохранён.';}));
 importRow.append(file,mode,button('Прочитать файл',selectedFile));
 const openTarget=el('a','Открыть получателя');openTarget.target='_blank';openTarget.rel='noopener';openTarget.href=L.apps[target.value].url;target.onchange=()=>openTarget.href=L.apps[target.value].url;
 sendRow.append(target,button('Передать текущий проект',async()=>{const to=target.value,b=await prepare();if(await L.mailbox(to)!==undefined&&!confirm('Заменить предыдущий входящий пакет получателя?'))return;await L.mailbox(to,L.stringify(b));status.textContent='Пакет передан локально. Откройте получателя → VGA Link → Получить входящий.';}),openTarget);
 const receive=button('Получить входящий',async()=>{const value=await L.mailbox(app);if(value===undefined){status.textContent='Входящих пакетов нет.';return;}show(L.read(value));status.textContent='Входящий пакет готов. Он не заменит проект, пока вы не нажмёте импорт.';});
 const clear=button('Очистить входящий',async()=>{if(confirm('Удалить входящий пакет из локального хранилища?'))await L.mailbox(app,null);status.textContent='Входящий пакет очищен.';});
 const bottom=row();bottom.append(importNative,restore);if(update)bottom.append(mapLabel,update);bottom.append(button('Закрыть',()=>dialog.close()));
 dialog.append(title,desc,links,actions,importRow,sendRow,receive,clear,status,info,bottom);document.body.append(dialog);
 const launch=button('⇄ VGA Link',()=>{dialog.showModal();});launch.id='vgaLinkOpen';
 const host=adapter.host||document.querySelector('header .row')||document.querySelector('.toolbar')||document.querySelector('header');host.append(launch);
 return {dialog,show,prepare};
}
root.VGALinkUI={mount};
})(typeof globalThis==='object'?globalThis:this);
