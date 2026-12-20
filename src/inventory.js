/* MIT — bounded inventory, keyed doors and portable checkpoint save codec. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./world-graph.js'):root.NESWorldGraph,typeof module==='object'&&module.exports?require('./npc-quests.js'):root.NESNPC);if(typeof module==='object'&&module.exports)module.exports=api;else root.NESInventory=api;})(typeof globalThis==='object'?globalThis:this,function(W,N){
'use strict';
const kinds=['key','weapon','heal','token','battery'],SIZE=842,ITEMS=32,DOORS=32,FLAGS=16,RETIRED=512;
const fresh=()=>({version:1,items:[],pickups:[],locks:[],checkpoints:[]}),used=p=>p.inventory!==undefined,config=p=>p.inventory||fresh();
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,need=(v,m)=>{if(!v)throw Error('Game Inventory: '+m);},zero=n=>Array(n).fill(0);
const item=(p,id)=>Array.isArray(p.inventory?.items)?p.inventory.items.find(t=>t?.id===id):undefined;
function scene(p,i){const q=p.platformer?.levels?.[i],l=p.levels[i];if(q||!l)return q;let a=null,b=null;for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++)if(!l.col[y*l.w+x]&&y<l.h-1&&l.col[(y+1)*l.w+x]){const c={x,y};if(!a||x<a.x)a=c;if(!b||x>b.x)b=c;}if(!a)for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++)if(!l.col[y*l.w+x]){if(!a)a={x,y};b={x,y};}a=a||{x:0,y:0};b=b||a;return {sx:a.x,sy:a.y,gx:b.x,gy:b.y,objects:[]};}
const door=(p,id)=>p.eventSystem?.doors?.[id],lock=(p,id)=>p.inventory?.locks?.find(d=>d.door===id);
const isRetirable=(p,l,i)=>{const o=p.platformer?.levels?.[l]?.objects[i];return !!o&&(['coin','trigger'].includes(o.type)||o.type==='enemy'&&p.entitySystem?.bindings.some(b=>b.level===l&&b.object===i));};
function validate(p){
 const c=p.inventory;need(c&&c.version===1&&Array.isArray(c.items)&&c.items.length<=32&&Array.isArray(c.pickups)&&c.pickups.length<=128&&Array.isArray(c.locks)&&c.locks.length<=32&&Array.isArray(c.checkpoints)&&c.checkpoints.length<=64,'неверная схема или лимит');
 need(p.eventSystem&&p.entitySystem&&p.platformer,'нужны Game Engine Pro, Game Entity System и Game Event System');
 const ids=new Set(),names=new Set();
 for(const t of c.items){need(t&&int(t.id,0,31)&&!ids.has(t.id)&&typeof t.name==='string'&&t.name.trim().length>0&&t.name.length<=40&&!names.has(t.name)&&kinds.includes(t.kind)&&int(t.max,1,255)&&int(t.initial,0,t.max)&&int(t.sprite,0,p.sprites.length-1)&&p.sprites[t.sprite].w<=16&&p.sprites[t.sprite].h<=16&&int(t.effect,['heal','battery'].includes(t.kind)?1:0,t.kind==='weapon'?16:t.kind==='heal'?9:t.kind==='battery'?6:0)&&(!['weapon','battery'].includes(t.kind)||t.max===1),'неверный предмет / ID / параметры');ids.add(t.id);names.add(t.name);}
 const key=(b)=>b.level*64+b.object,seen=new Set();
 for(const b of c.pickups){const t=item(p,b?.item),o=scene(p,b?.level)?.objects[b?.object];need(b&&int(b.level,0,p.levels.length-1)&&int(b.object,0,63)&&o?.type==='coin'&&t&&int(b.amount,1,t.max)&&!seen.has(key(b)),'неверная привязка предмета (нужен coin)');seen.add(key(b));}
 const ls=new Set();for(const b of c.locks){const d=door(p,b?.door),t=item(p,b?.item);need(b&&int(b.door,0,31)&&d&&!d.initialOpen&&!ls.has(b.door)&&t?.kind==='key'&&int(b.amount,1,t.max)&&typeof b.consume==='boolean','неверный замок: закрытая дверь и ключ');ls.add(b.door);}
 const safe=(l,x,y)=>int(x,0,l.w-1)&&int(y,0,l.h-1)&&!l.col[y*l.w+x];
 for(const [i,l] of p.levels.entries()){const q=scene(p,i);need(safe(l,q.sx,q.sy),'старт вне свободной клетки');}
 for(const b of c.checkpoints){const q=scene(p,b?.level),l=p.levels[b?.level],o=q?.objects[b?.object];need(b&&int(b.level,0,p.levels.length-1)&&int(b.object,0,63)&&o?.type==='trigger'&&!seen.has(key(b))&&safe(l,o.x,o.y)&&o.y+1<l.h&&l.col[(o.y+1)*l.w+o.x]&&!p.eventSystem.doors.some(d=>d.level===b.level&&d.x===o.x&&d.y===o.y)&&!q.objects.some(x=>['enemy','hazard'].includes(x.type)&&x.x===o.x&&x.y===o.y),'checkpoint: trigger на безопасной клетке с опорой, без двери');seen.add(key(b));}
 // Retired collectibles cannot be revived or hidden by legacy object rules.
 for(const r of p.platformer.rules||[])need(!['enable','disable'].includes(r.action)||!['coin','trigger'].includes(scene(p,r.level)?.objects[r.target]?.type),'для сохранения collected нельзя enable/disable монеты и триггеры');
 return c;
}
// Six bytes per platform; the older 842-byte save remains unchanged.
const hasPlatforms=p=>p.levels.some((_,i)=>scene(p,i).platforms?.length);
const PLATFORM_EXTRA=8*6;
const size=p=>SIZE+(W.used(p)?W.EXTRA:0)+(N.used(p)?N.EXTRA:0)+(hasPlatforms(p)?PLATFORM_EXTRA:0);
function validatePlatformState(d,a,tick){
 return a&&int(a.x,Math.min(d.x,d.toX),Math.max(d.x,d.toX))&&
   int(a.y,Math.min(d.y,d.toY),Math.max(d.y,d.toY))&&
   (a.dir===1||a.dir===-1)&&
   a.active===(!d.offTicks||!tick||(tick-1)%(d.onTicks+d.offTicks)<d.onTicks);
}
function init(p,s){if(!used(p))return;const c=config(p);s.progress={qty:zero(ITEMS),doors:zero(DOORS),unlocked:zero(DOORS),flags:zero(FLAGS),retired:zero(RETIRED),equipped:-1};if(W.used(p))s.progress.world=W.init();if(N.used(p))s.progress.quests=N.init();for(const t of c.items)s.progress.qty[t.id]=t.initial;p.eventSystem.doors.forEach((d,i)=>s.progress.doors[i]=+d.initialOpen);autoEquip(p,s);}
const has=(s,l,i)=>!!(s.progress.retired[l*8+(i>>3)]&(1<<(i&7)));
function retire(p,s,i){if(used(p))s.progress.retired[s.level*8+(i>>3)]|=1<<(i&7);}
function revive(p,s,i){if(used(p))s.progress.retired[s.level*8+(i>>3)]&=~(1<<(i&7));}
function apply(p,q,s){if(!used(p))return;s.hp=maxHealth(p,s);for(let i=0;i<q.objects.length;i++)if(has(s,s.level,i)&&s.objects[i].alive){s.objects[i].alive=false;if(q.objects[i].required&&['coin','trigger'].includes(q.objects[i].type))s.remaining--;}}
function initEvents(p,e){if(used(p))Object.assign(e,{itemsGranted:0,itemsSpent:0,unlocks:0,checkpointObject:-1});}
function autoEquip(p,s){if(s.progress.equipped>=0&&s.progress.qty[s.progress.equipped])return;s.progress.equipped=config(p).items.filter(t=>t.kind==='weapon'&&s.progress.qty[t.id]).reduce((n,t)=>n<0?t.id:Math.min(n,t.id),-1);}
function equip(p,s,id){if(!used(p)||!s.progress||item(p,id)?.kind!=='weapon'||!s.progress.qty[id])return false;s.progress.equipped=id;return true;}
function cycleWeapon(p,s){if(!used(p)||!s.progress)return false;const ids=config(p).items.filter(t=>t.kind==='weapon'&&s.progress.qty[t.id]).map(t=>t.id).sort((a,b)=>a-b);if(!ids.length)return false;return equip(p,s,ids[(ids.indexOf(s.progress.equipped)+1)%ids.length]);}
// Capacity is derived from saved items, not stored a second time.
function maxHealth(p,s){return Math.min(9,p.entitySystem.player.health+config(p).items.reduce((n,t)=>n+(t.kind==='battery'&&s.progress.qty[t.id]?t.effect:0),0));}
function useHeal(p,s,id){if(!used(p)||s.over||s.won||s.hp>=maxHealth(p,s))return false;const t=id===undefined?config(p).items.filter(t=>t.kind==='heal'&&s.progress.qty[t.id]).sort((a,b)=>a.id-b.id)[0]:item(p,id);if(t?.kind!=='heal'||!s.progress.qty[t.id])return false;s.progress.qty[t.id]--;s.hp=Math.min(maxHealth(p,s),s.hp+t.effect);return true;}
function damage(p,s){return p.entitySystem.player.damage+(item(p,s.progress.equipped)?.effect||0);}
function change(p,s,id,amount,e){const t=item(p,id);if(!t||!int(amount,-255,255)||!amount)return false;const n=s.progress.qty[id]+amount;if(n<0||n>t.max)return false;const before=maxHealth(p,s);s.progress.qty[id]=n;autoEquip(p,s);const after=maxHealth(p,s);if(s.hp>0)s.hp=Math.min(after,s.hp+Math.max(0,after-before));if(e){if(amount>0)e.itemsGranted+=amount;else e.itemsSpent-=amount;}return true;}
function collect(p,s,i,e){if(!used(p))return true;const b=config(p).pickups.find(b=>b.level===s.level&&b.object===i);if(b&&!change(p,s,b.item,b.amount,e))return false;retire(p,s,i);if(config(p).checkpoints.some(c=>c.level===s.level&&c.object===i))e.checkpointObject=i;return true;}
function doorAllowed(p,s,id,next){return !used(p)||!lock(p,id)||!!s.progress.unlocked[id]===!!next;}
function tryUnlock(p,s,x,y,e){if(!used(p))return;for(const b of config(p).locks){const d=door(p,b.door);if(d.level!==s.level||s.progress.unlocked[b.door]||s.progress.qty[b.item]<b.amount||!(x<d.x*16+16&&x+12>d.x*16&&y<d.y*16+16&&y+14>d.y*16))continue;
 if(b.consume)change(p,s,b.item,-b.amount,e);s.progress.unlocked[b.door]=1;s.progress.doors[b.door]=1;s.eventDoors[b.door]=true;e.unlocks++;e.doorsChanged++;}}
function capture(p,s,x,y){if(!used(p))return;W.remember(p,s);s.saved={level:s.level,x,y,score:s.score,lives:s.lives,sceneTick:s.sceneTick,gate:!!s.gate,vars:s.vars.slice(),ruleUsed:s.ruleUsed.map(Number),eventUsed:Array.from({length:96},(_,i)=>+!!s.eventUsed[i]),progress:structuredClone(s.progress)};
 if(hasPlatforms(p))s.saved.platforms=structuredClone(s.platforms||[]);
 s.checkpoint=s.score;}
function restoreFields(s,snap,keepLives){s.progress=structuredClone(snap.progress);s.score=snap.score;s.checkpoint=snap.score;s.lives=keepLives?s.lives:snap.lives;s.won=false;s.over=false;s.saved=structuredClone(snap);s.saved.lives=s.lives;}
function restoreLocals(s,snap){s.x=snap.x*16+2;s.y=snap.y*16+2;s.sceneTick=snap.sceneTick;s.gate=snap.gate;s.vars=snap.vars.slice();s.ruleUsed=snap.ruleUsed.map(Boolean);s.eventUsed=snap.eventUsed.map(Boolean);
 if(snap.platforms?.length)s.platforms=structuredClone(snap.platforms);
}
const stable=v=>v&&typeof v==='object'?(Array.isArray(v)?v.map(stable):Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])]))):v;
function fingerprint(p){const src=JSON.stringify(stable({levels:p.levels,platformer:p.platformer,entitySystem:p.entitySystem,eventSystem:p.eventSystem,actionEngine:p.actionEngine,stateMachine:p.stateMachine?.machine,inventory:p.inventory,worldGraph:p.worldGraph,npcSystem:p.npcSystem,cutscenes:p.cutscenes,tiles:p.tiles,sprites:p.sprites,palette:p.palette,tracks:p.tracks}));let h=2166136261;for(let i=0;i<src.length;i++)h=Math.imul(h^src.charCodeAt(i),16777619)>>>0;return h;}
function hash(bytes,n=bytes.length){let h=2166136261;for(let i=0;i<n;i++)h=Math.imul(h^bytes[i],16777619)>>>0;return h;}
function encode(p,s){need(used(p)&&s.saved,'нет checkpoint');const a=new Uint8Array(size(p)),v=new DataView(a.buffer),d=s.saved,w=d.progress;let i=0;const u8=n=>a[i++]=n,u16=n=>{v.setInt16(i,n,true);i+=2;},u32=n=>{v.setUint32(i,n,true);i+=4;};[78,86,73,49].forEach(u8);u32(fingerprint(p));u32(d.score);u32(d.sceneTick>>>0);[d.level,d.x,d.y,d.lives,w.equipped<0?255:w.equipped,+d.gate].forEach(u8);for(const x of [w.qty,w.doors,w.unlocked])x.forEach(u8);w.flags.forEach(u16);w.retired.forEach(u8);d.vars.forEach(u16);d.ruleUsed.forEach(u8);d.eventUsed.forEach(u8);if(W.used(p))W.write(w.world,u8,u16,u32);if(N.used(p))w.quests.forEach(u8);
 if(hasPlatforms(p)){
  for(let j=0;j<8;j++){
   const a=d.platforms[j];
   u16(a?.x??0);u16(a?.y??0);u8(a?a.dir===1?1:2:0);u8(a?+a.active:0);
  }
 }
 need(i===size(p)-4,'ошибка размера');u32(hash(a,i));return a;}
function decode(p,bytes){need(used(p)&&bytes?.length===size(p),'неверный размер save');const a=Uint8Array.from(bytes),v=new DataView(a.buffer);need(v.getUint32(size(p)-4,true)===hash(a,size(p)-4),'повреждённая контрольная сумма');let i=0;const u8=()=>a[i++],u16=()=>{const x=v.getInt16(i,true);i+=2;return x;},u32=()=>{const x=v.getUint32(i,true);i+=4;return x;},array=(n,read=u8)=>Array.from({length:n},read);
 need(array(4).join(',')==='78,86,73,49'&&u32()===fingerprint(p),'save принадлежит другой версии проекта');
 const score=u32(),sceneTick=u32(),level=u8(),x=u8(),y=u8(),lives=u8(),eq=u8(),gate=u8(),w={qty:array(32),doors:array(32),unlocked:array(32),flags:array(16,u16),retired:array(512),equipped:eq===255?-1:eq},vars=array(8,u16),ruleUsed=array(64),eventUsed=array(96),q=scene(p,level);
 need(q&&score<=999999&&int(lives,1,9)&&gate<=1&&(x===q.sx&&y===q.sy||config(p).checkpoints.some(b=>b.level===level&&q.objects[b.object].x===x&&q.objects[b.object].y===y)||W.used(p)&&W.arrival(p,level,x,y)||N.used(p)&&N.arrival(p,level,x,y)),'неверный checkpoint');
 need(w.qty.every((n,j)=>n<=(item(p,j)?.max??0))&&(eq===255||eq<32&&w.qty[eq]>0&&item(p,eq)?.kind==='weapon'),'неверные количества или оружие');
 need(w.doors.every((n,j)=>n<=(door(p,j)?1:0))&&w.unlocked.every((n,j)=>n<=1&&(!n||lock(p,j)&&w.doors[j])&&(!lock(p,j)||n===w.doors[j])),'неверное состояние двери');
 need([...w.flags,...vars].every(n=>n>=-32767)&&ruleUsed.every((x,j)=>x<=1&&(!x||(p.platformer.rules||[])[j]?.level===level))&&eventUsed.every((x,j)=>x<=1&&(!x||p.eventSystem.rules[j]?.level===level)),'неверные флаги');
 for(let l=0;l<64;l++)for(let j=0;j<64;j++)if(w.retired[l*8+(j>>3)]&(1<<(j&7)))need(isRetirable(p,l,j),'неверный флаг собранного объекта');
 if(W.used(p)){w.world=W.read(array,u16,u32);W.verify(p,w.world,level,sceneTick,gate,vars,ruleUsed,eventUsed);}
 if(N.used(p)){w.quests=array(32);N.verify(p,w.quests);}
 const snap={score,sceneTick,level,x,y,lives,gate:!!gate,progress:w,vars,ruleUsed,eventUsed};
 if(hasPlatforms(p)){
  snap.platforms=[];
  const defs=q.platforms||[];
  for(let j=0;j<8;j++){
   const x=u16(),y=u16(),dir=u8(),active=u8();
   if(j>=defs.length){need(x===0&&y===0&&dir===0&&active===0,'неверная пустая платформа');continue;}
   need((dir===1||dir===2)&&active<=1,'неверное состояние платформы');
   const a={x,y,dir:dir===1?1:-1,active:!!active};
   need(validatePlatformState(defs[j],a,sceneTick),'платформа вне маршрута или неверная фаза');
   snap.platforms.push(a);
  }
 }
 need(i===size(p)-4,'неверный размер save');
 return snap;}
function slotKey(p){return 'nes-vga-checkpoint-'+fingerprint(p).toString(16).padStart(8,'0');}
function saveLocal(p,s,storage){const bytes=encode(p,s);storage.setItem(slotKey(p),JSON.stringify(Array.from(bytes)));return bytes;}
function loadLocal(p,storage){const value=storage.getItem(slotKey(p));need(value!==null,'нет сохранения для этой версии проекта');let bytes;try{bytes=JSON.parse(value);}catch{throw Error('Game Inventory: повреждено локальное сохранение');}need(Array.isArray(bytes)&&bytes.length===size(p)&&bytes.every(n=>int(n,0,255)),'неверный локальный save');return Uint8Array.from(bytes);}
function deleteObject(c,l,id){const remap=a=>a.filter(b=>b.level!==l||b.object!==id).map(b=>({...b,object:b.level===l&&b.object>id?b.object-1:b.object}));return {...c,pickups:remap(c.pickups),checkpoints:remap(c.checkpoints)};}
function deleteDoor(c,id){return {...c,locks:c.locks.filter(b=>b.door!==id).map(b=>({...b,door:b.door>id?b.door-1:b.door}))};}
function header(p){const c=validate(p),table=(type,name,rows)=>'static constexpr unsigned '+name+'Count='+rows.length+';\nstatic const '+type+' '+name+'Defs[] PROGMEM={'+(rows.length?rows.map(r=>'{'+r.join(',')+'}').join(','):'{}')+'};\n';
 const flags=p.levels.map((_,l)=>Array.from({length:8},(_,i)=>Array.from({length:8},(_,j)=>+isRetirable(p,l,i*8+j)*(1<<j)).reduce((a,b)=>a|b,0)));
 return '#pragma once\n#include <Arduino.h>\nnamespace Relay {\nstatic constexpr uint32_t INVENTORY_SIGNATURE='+fingerprint(p)+'u;\nstatic constexpr unsigned SAVE_BYTES='+size(p)+';\nstruct ItemDef {uint8_t id,kind,max,initial,sprite,effect;};\nstruct PickupDef {uint8_t level,object,item,amount;};\nstruct LockDef {uint8_t door,item,amount;bool consume;};\nstruct CheckpointDef {uint8_t level,object,x,y;};\nstruct InventorySceneDef {uint8_t x,y,retirable[8];};\n'+table('ItemDef','item',c.items.map(t=>[t.id,kinds.indexOf(t.kind),t.max,t.initial,t.sprite,t.effect]))+table('PickupDef','pickup',c.pickups.map(b=>[b.level,b.object,b.item,b.amount]))+table('LockDef','lock',c.locks.map(b=>[b.door,b.item,b.amount,+b.consume]))+table('CheckpointDef','checkpoint',c.checkpoints.map(b=>{const o=scene(p,b.level).objects[b.object];return [b.level,b.object,o.x,o.y];}))+table('InventorySceneDef','inventoryScene',p.levels.map((_,i)=>[scene(p,i).sx,scene(p,i).sy,'{'+flags[i].join(',')+'}']))+'}\n';}
const structs=`
struct InventoryProgress {uint8_t qty[32],doors[32],unlocked[32];int16_t flags[16];uint8_t retired[512];int8_t equipped;};
struct SavedProgress {InventoryProgress progress;uint32_t score,sceneTick;uint8_t level,x,y,lives,gate;int16_t vars[8];uint8_t ruleUsed[64],eventUsed[96];};
`;
const cpp=`
static const ItemDef* inventoryItem(unsigned id){for(unsigned i=0;i<itemCount;++i)if(itemDefs[i].id==id)return &itemDefs[i];return nullptr;}
static bool inventoryLocked(unsigned id){for(unsigned i=0;i<lockCount;++i)if(lockDefs[i].door==id)return true;return false;}
static bool inventoryDoorAllowed(const State& s,unsigned id,bool next){return !inventoryLocked(id)||bool(s.progress.unlocked[id])==next;}
static void inventoryAutoEquip(State& s){
 if(s.progress.equipped>=0&&s.progress.qty[s.progress.equipped])return;
 s.progress.equipped=-1;for(unsigned i=0;i<32;++i){const auto* t=inventoryItem(i);if(t&&t->kind==1&&s.progress.qty[i]){s.progress.equipped=int8_t(i);break;}}
}
static void initInventory(State& s){s.progress={};s.progress.equipped=-1;for(unsigned i=0;i<itemCount;++i)s.progress.qty[itemDefs[i].id]=itemDefs[i].initial;for(unsigned i=0;i<doorCount;++i)s.progress.doors[i]=doorDefs[i].initialOpen;inventoryAutoEquip(s);}
bool equipItem(State& s,unsigned id){const auto* t=inventoryItem(id);if(!t||t->kind!=1||!s.progress.qty[id])return false;s.progress.equipped=int8_t(id);return true;}
bool cycleWeapon(State& s){for(unsigned n=1;n<=32;++n){const unsigned id=unsigned(int(s.progress.equipped)+int(n)+32)%32;if(equipItem(s,id))return true;}return false;}
// Battery kind is appended to the existing inventory ABI.
unsigned inventoryMaxHealth(const State& s){
    unsigned capacity=PLAYER_HP;
    for(unsigned i=0;i<itemCount;++i){
        const auto& t=itemDefs[i];
        if(t.kind==4&&s.progress.qty[t.id])capacity+=t.effect;
    }
    return minInt(9,capacity);
}
bool useHeal(State& s,int id){if(s.over||s.won||s.hp>=inventoryMaxHealth(s))return false;for(unsigned i=0;i<32;++i){if(id>=0&&unsigned(id)!=i)continue;const auto* t=inventoryItem(i);if(t&&t->kind==2&&s.progress.qty[i]){--s.progress.qty[i];s.hp=uint8_t(minInt(inventoryMaxHealth(s),s.hp+t->effect));return true;}}return false;}
unsigned inventoryDamage(const State& s){const auto* t=s.progress.equipped<0?nullptr:inventoryItem(unsigned(s.progress.equipped));return PLAYER_DAMAGE+(t?t->effect:0);}
static bool inventoryChange(State& s,unsigned id,int amount,Events& e){const auto* t=inventoryItem(id);if(!t||!amount)return false;const int n=int(s.progress.qty[id])+amount;if(n<0||n>t->max)return false;const unsigned before=inventoryMaxHealth(s);
 s.progress.qty[id]=uint8_t(n);inventoryAutoEquip(s);
 const unsigned after=inventoryMaxHealth(s);
 if(s.hp)s.hp=uint8_t(minInt(after,s.hp+(after>before?after-before:0)));if(amount>0)e.itemsGranted+=uint16_t(amount);else e.itemsSpent+=uint16_t(-amount);return true;}
static bool retired(const State& s,unsigned i){return s.progress.retired[s.level*8+i/8]&(1u<<(i&7));}
static void retireObject(State& s,unsigned i){s.progress.retired[s.level*8+i/8]|=uint8_t(1u<<(i&7));}
static void reviveObject(State& s,unsigned i){s.progress.retired[s.level*8+i/8]&=uint8_t(~(1u<<(i&7)));}
static void restoreRetired(State& s,const SceneDef& q){for(unsigned i=0;i<q.count;++i)if(retired(s,i)&&s.objects[i].alive){s.objects[i].alive=false;if(q.objects[i].required&&(q.objects[i].type==Coin||q.objects[i].type==Trigger))--s.remaining;}}
static bool inventoryCollect(State& s,unsigned i,Events& e){
 for(unsigned j=0;j<pickupCount;++j){const auto& b=pickupDefs[j];if(b.level==s.level&&b.object==i&&!inventoryChange(s,b.item,b.amount,e))return false;}
 retireObject(s,i);for(unsigned j=0;j<checkpointCount;++j)if(checkpointDefs[j].level==s.level&&checkpointDefs[j].object==i)e.checkpointObject=int8_t(i);return true;
}
static void inventoryTryUnlock(State& s,int x,int y,Events& e){
 for(unsigned i=0;i<lockCount;++i){const auto& b=lockDefs[i];const auto& d=doorDefs[b.door];
 if(d.level!=s.level||s.progress.unlocked[b.door]||s.progress.qty[b.item]<b.amount||!(x<d.x*16+16&&x+PW>d.x*16&&y<d.y*16+16&&y+PH>d.y*16))continue;
 if(b.consume)inventoryChange(s,b.item,-int(b.amount),e);
 s.progress.unlocked[b.door]=1;s.progress.doors[b.door]=1;s.eventDoors[b.door]=true;++e.unlocks;++e.doorsChanged;}
}
static void captureCheckpoint(State& s,unsigned x,unsigned y){auto& d=s.saved;d.progress=s.progress;d.level=s.level;d.x=uint8_t(x);d.y=uint8_t(y);d.score=s.score;d.lives=s.lives;d.sceneTick=s.sceneTick;d.gate=s.gate;for(unsigned i=0;i<8;++i)d.vars[i]=s.vars[i];for(unsigned i=0;i<64;++i)d.ruleUsed[i]=s.ruleUsed[i];for(unsigned i=0;i<96;++i)d.eventUsed[i]=s.eventUsed[i];s.checkpoint=s.score;}
`;
const restoreCpp=`
static bool restoreCheckpoint(State& s,const SavedProgress& d,bool keepLives){
 s.progress=d.progress;s.score=s.checkpoint=d.score;if(!keepLives)s.lives=d.lives;s.won=false;s.over=false;
 resetLevel(s,d.level);if(s.over)return false;
 s.x=d.x*16+2;s.y=d.y*16+2;s.sceneTick=d.sceneTick;s.gate=d.gate;for(unsigned i=0;i<8;++i)s.vars[i]=d.vars[i];for(unsigned i=0;i<64;++i)s.ruleUsed[i]=d.ruleUsed[i];for(unsigned i=0;i<96;++i)s.eventUsed[i]=d.eventUsed[i];
 s.grounded=solid(s,INVENTORY_LEVEL,s.x,s.y+1);refreshActors(s,INVENTORY_SCENE);s.saved=d;s.saved.lives=s.lives;return true;
}
`;
const saveCpp=`
static uint32_t saveHash(const uint8_t* data,unsigned n){uint32_t h=2166136261u;for(unsigned i=0;i<n;++i)h=(h^data[i])*16777619u;return h;}
struct SaveWriter {uint8_t* a;unsigned i;void u8(unsigned n){a[i++]=uint8_t(n);}void u16(unsigned n){u8(n);u8(n>>8);}void u32(uint32_t n){u16(n);u16(n>>16);}};
struct SaveReader {const uint8_t* a;unsigned i;uint8_t u8(){return a[i++];}uint16_t u16(){const uint16_t lo=u8();return uint16_t(lo|(uint16_t(u8())<<8));}uint32_t u32(){const uint32_t lo=u16();return lo|(uint32_t(u16())<<16);}int16_t i16(){const int n=u16();return int16_t(n>=32768?n-65536:n);}};
bool encodeProgress(const State& s,uint8_t* data,unsigned n){
 if(!data||n!=SAVE_BYTES)return false;
 SaveWriter w={data,0};const auto& d=s.saved;const auto& p=d.progress;
 w.u8(78);w.u8(86);w.u8(73);w.u8(49);w.u32(INVENTORY_SIGNATURE);w.u32(d.score);w.u32(d.sceneTick);w.u8(d.level);w.u8(d.x);w.u8(d.y);w.u8(d.lives);w.u8(p.equipped<0?255:p.equipped);w.u8(d.gate);
 for(auto v:p.qty)w.u8(v);
 for(auto v:p.doors)w.u8(v);
 for(auto v:p.unlocked)w.u8(v);
 for(auto v:p.flags)w.u16(uint16_t(v));
 for(auto v:p.retired)w.u8(v);
 for(auto v:d.vars)w.u16(uint16_t(v));
 for(auto v:d.ruleUsed)w.u8(v);
 for(auto v:d.eventUsed)w.u8(v);
 if(w.i!=SAVE_BYTES-4)return false;
 w.u32(saveHash(data,w.i));return true;
}
bool decodeProgress(State& s,const uint8_t* data,unsigned n){
 if(!data||n!=SAVE_BYTES)return false;
 SaveReader tail={data,SAVE_BYTES-4};if(tail.u32()!=saveHash(data,SAVE_BYTES-4))return false;
 SaveReader r={data,0};if(r.u8()!=78||r.u8()!=86||r.u8()!=73||r.u8()!=49||r.u32()!=INVENTORY_SIGNATURE)return false;
 SavedProgress d={};auto& p=d.progress;
 d.score=r.u32();d.sceneTick=r.u32();d.level=r.u8();d.x=r.u8();d.y=r.u8();d.lives=r.u8();const unsigned eq=r.u8();d.gate=r.u8();p.equipped=eq==255?-1:int8_t(eq);
 for(auto& v:p.qty)v=r.u8();
 for(auto& v:p.doors)v=r.u8();
 for(auto& v:p.unlocked)v=r.u8();
 for(auto& v:p.flags)v=r.i16();
 for(auto& v:p.retired)v=r.u8();
 for(auto& v:d.vars)v=r.i16();
 for(auto& v:d.ruleUsed)v=r.u8();
 for(auto& v:d.eventUsed)v=r.u8();
 if(d.level>=inventorySceneCount||d.score>999999||!d.lives||d.lives>9||d.gate>1)return false;
 const auto& l=inventorySceneDefs[d.level];bool spawn=d.x==l.x&&d.y==l.y;for(unsigned i=0;i<checkpointCount;++i){const auto& b=checkpointDefs[i];if(b.level==d.level&&b.x==d.x&&b.y==d.y)spawn=true;}if(!spawn)return false;
 for(unsigned i=0;i<32;++i){const auto* t=inventoryItem(i);if(p.qty[i]>(t?t->max:0)||p.doors[i]>(i<doorCount?1:0)||p.unlocked[i]>1)return false;const bool locked=inventoryLocked(i);if(p.unlocked[i]&&(!locked||!p.doors[i]))return false;if(locked&&p.unlocked[i]!=p.doors[i])return false;}
 if(eq!=255&&(eq>=32||!inventoryItem(eq)||inventoryItem(eq)->kind!=1||!p.qty[eq]))return false;
 for(auto v:p.flags)if(v<-32767)return false;
 for(auto v:d.vars)if(v<-32767)return false;
 for(unsigned i=0;i<64;++i)if(d.ruleUsed[i]>1||(d.ruleUsed[i]&&(i>=RULE_COUNT||visualRules[i].level!=d.level)))return false;
 for(unsigned i=0;i<96;++i)if(d.eventUsed[i]>1||(d.eventUsed[i]&&(i>=sceneEventCount||sceneEventDefs[i].level!=d.level)))return false;
 for(unsigned i=0;i<512;++i){const unsigned lidx=i/8,mask=lidx<inventorySceneCount?inventorySceneDefs[lidx].retirable[i%8]:0;if(p.retired[i]&~mask)return false;}
 return restoreCheckpoint(s,d,false);
}
`;

return {structs,cpp,restoreCpp,saveCpp,kinds,SIZE,size,fresh,used,config,item,lock,validate,init,retire,revive,apply,initEvents,change,equip,cycleWeapon,useHeal,maxHealth,damage,collect,doorAllowed,tryUnlock,capture,restoreFields,restoreLocals,encode,decode,fingerprint,hash,slotKey,saveLocal,loadLocal,deleteObject,deleteDoor,header};
});
