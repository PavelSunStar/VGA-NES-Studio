'use strict';
const assert=require('node:assert/strict'),D=require('../src/default-rom.js'),S=require('../src/studio-core.js');
// Minimal asynchronous IndexedDB transaction mock; each connection shares the same backing data.
let value,created=false;
const idb={open(name,version){
 assert.equal(name,'NESVGAStudioLocal');assert.equal(version,1);const req={};
 queueMicrotask(()=>{
  req.result={objectStoreNames:{contains:()=>created},createObjectStore(){created=true;},close(){},transaction(store,mode){
   assert.equal(store,'roms');const tx={objectStore(){return {
    get(key){assert.equal(key,'default');const r={};queueMicrotask(()=>{r.result=structuredClone(value);tx.oncomplete();});return r;},
    put(record,key){assert.equal(mode,'readwrite');assert.equal(key,'default');const r={};queueMicrotask(()=>{value=structuredClone(record);r.result=key;tx.oncomplete();});return r;},
    delete(key){assert.equal(mode,'readwrite');assert.equal(key,'default');const r={};queueMicrotask(()=>{value=undefined;tx.oncomplete();});return r;}
   };},abort(){tx.onabort();}};return tx;
  }};if(!created)req.onupgradeneeded();req.onsuccess();
 });return req;
}};
(async()=>{
 const a=D.store(idb),bytes=S.demo().bytes;assert.equal(await a.get(),undefined);
 await a.save('original.nes',bytes);const b=D.store(idb),old=bytes.slice();bytes[16]^=255;
 const r=await b.get();assert.equal(r.name,'original.nes');assert.deepEqual(r.bytes,old);r.bytes[16]^=255;
 assert.deepEqual((await b.get()).bytes,old);await b.clear();assert.equal(await a.get(),undefined);
 await assert.rejects(D.store(null).get());
 console.log('PASS: local default ROM persistence, byte isolation, replace/read/clear, unavailable storage');
})().catch(e=>{console.error(e);process.exitCode=1;});
