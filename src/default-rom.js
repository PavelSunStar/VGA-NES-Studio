/* One explicitly selected ROM stored locally in IndexedDB; no network. MIT. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESDefaultROM=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
function store(idb){
 const open=()=>new Promise((resolve,reject)=>{
  if(!idb){reject(Error('IndexedDB недоступна.'));return;}
  const req=idb.open('NESVGAStudioLocal',1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('roms'))req.result.createObjectStore('roms');};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('Не удалось открыть локальное хранилище.'));
  req.onblocked=()=>reject(Error('Локальное хранилище заблокировано другой вкладкой.'));
 });
 async function transaction(mode,action){
  const db=await open();
  try{return await new Promise((resolve,reject)=>{
   let request;const tx=db.transaction('roms',mode);
   tx.oncomplete=()=>resolve(request?.result);tx.onerror=tx.onabort=()=>reject(tx.error||Error('Ошибка локального хранилища.'));
   try{request=action(tx.objectStore('roms'));}catch(e){reject(e);try{tx.abort();}catch{}}
  });}finally{db.close();}
 }
 return {get:()=>transaction('readonly',s=>s.get('default')),save:(name,bytes)=>transaction('readwrite',s=>s.put({name,bytes:bytes.slice()},'default')),clear:()=>transaction('readwrite',s=>s.delete('default'))};
}
return {store};
});
