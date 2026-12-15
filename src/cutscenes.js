/* MIT — authored deterministic cinematic timeline, shared with native C++ export. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESCutscenes=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const MAX_CLIPS=32,MAX_KEYS=64,MAX_TICKS=3600,TYPES=['camera','actor','caption','sound','variable'];
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const ascii=(v,n)=>typeof v==='string'&&v.length<=n&&/^[\x20-\x7e]*$/.test(v);
const need=(v,msg)=>{if(!v)throw Error('Cutscene: '+msg);};
const config=p=>p.cutscenes===undefined?{version:1,clips:[]}:p.cutscenes;
const used=p=>!!p.cutscenes?.clips?.length;
const clip=(p,l)=>config(p).clips.find(c=>c.level===l);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function validate(p){
 const c=config(p);need(c?.version===1&&Array.isArray(c.clips)&&c.clips.length<=MAX_CLIPS,'до 32 сцен');
 if(c.clips.length)need(p.platformer&&!p.platformer.code,'требуется стандартный Game Engine Pro');
 const seen=new Set();
 for(const q of c.clips){
  need(q&&int(q.level,0,p.levels.length-1)&&!seen.has(q.level)&&ascii(q.name,40)&&q.name.trim()&&int(q.duration,1,MAX_TICKS)&&Array.isArray(q.keys)&&q.keys.length<=MAX_KEYS,'неверная сцена / длительность');
  seen.add(q.level);const l=p.levels[q.level],keys=new Set();let previous=-1;
  for(const k of q.keys){
   need(k&&TYPES.includes(k.type)&&int(k.at,0,q.duration-1)&&k.at>=previous,'ключи должны быть отсортированы по тику');
   const id=k.type+':'+k.at;need(!keys.has(id),'на дорожке уже есть ключ в этом тике');keys.add(id);previous=k.at;
   if(k.type==='camera')need(int(k.x,0,Math.max(0,l.w*16-320))&&int(k.y,0,Math.max(0,l.h*16-240)),'камера за границей карты');
   if(k.type==='actor'){
    need(int(k.x,0,l.w*16-12)&&int(k.y,0,l.h*16-14)&&int(k.sprite,0,p.sprites.length-1)&&int(k.frames,1,8)&&k.sprite+k.frames<=p.sprites.length&&int(k.period,1,60)&&typeof k.visible==='boolean','неверный актёр / кадры');
    for(let i=k.sprite;i<k.sprite+k.frames;i++)need(p.sprites[i].w<=16&&p.sprites[i].h<=16,'кадр актёра больше 16×16');
   }
   if(k.type==='caption')need(ascii(k.text,108),'текст до 108 печатных ASCII символов');
   if(k.type==='sound')need(int(k.track,0,p.tracks.length-1),'неизвестный звук');
   if(k.type==='variable')need(int(k.slot,0,7)&&int(k.value,-32767,32767),'неверная переменная V0–V7');
  }
 }
 return c;
}
function pair(q,type,t){let a=null,b=null;for(const k of q.keys){if(k.type!==type)continue;if(k.at<=t)a=k;else{b=k;break;}}return [a,b];}
function move(a,b,t,k){return b?a[k]+Math.trunc((b[k]-a[k])*(t-a.at)/(b.at-a.at)):a[k];}
function sample(q,t){
 if(!q)return null;t=clamp(Math.trunc(t),0,q.duration-1);
 const [ca,cb]=pair(q,'camera',t),[a,b]=pair(q,'actor',t),[caption]=pair(q,'caption',t);
 return {time:t,camera:ca?{x:move(ca,cb,t,'x'),y:move(ca,cb,t,'y')}:null,actor:a?.visible?{x:move(a,b,t,'x'),y:move(a,b,t,'y'),sprite:a.sprite+Math.floor((t-a.at)/a.period)%a.frames}:null,caption:caption?.text||'',events:q.keys.filter(k=>k.at===t&&(k.type==='sound'||k.type==='variable'))};
}
function reset(p,s,i){if(used(p))s.cutTime=clip(p,i)?0:-1;}
function active(p,s){return used(p)&&s.cutTime>=0&&!!clip(p,s.level);}
function frame(p,s){return active(p,s)?sample(clip(p,s.level),Math.max(0,s.cutTime-1)):null;}
function step(p,s,e){
 if(!active(p,s))return false;
 const q=clip(p,s.level);
 if(s.cutTime>=q.duration){s.cutTime=-1;return false;}
 for(const k of q.keys){if(k.at!==s.cutTime)continue;if(k.type==='sound')e.sound=k.track;if(k.type==='variable')s.vars[k.slot]=k.value;}
 s.cutTime++;return true;
}
function header(p,part){
 const c=validate(p),q=c.clips;
 if(part==='animations'){
  const a=q.flatMap(c=>c.keys.filter(k=>k.type==='actor').map(k=>[c.level,k.at,k.x,k.y,k.sprite,k.frames,k.period,+k.visible]));
  return '#pragma once\n#include <Arduino.h>\nnamespace Relay {\nstruct AnimKey { uint8_t level; uint16_t at; int16_t x,y; uint8_t sprite,frames,period; bool visible; };\nstatic constexpr unsigned animKeyCount='+a.length+';\nstatic const AnimKey animKeys[] PROGMEM={'+(a.length?a.map(x=>'{'+x.join(',')+'}').join(','):'{}')+'};\n}\n';
 }
 const a=q.flatMap(c=>c.keys.filter(k=>k.type!=='actor').map(k=>[c.level,k.at,TYPES.indexOf(k.type),k.x??k.track??k.slot??0,k.y??k.value??0,JSON.stringify(k.text??'').replace(/\?/g,'\\?')]));
 return '#pragma once\n#include <Arduino.h>\nnamespace Relay {\nstruct CutDef { uint8_t level; uint16_t duration; };\nstruct CutKey { uint8_t level; uint16_t at; uint8_t kind; int16_t a,b; const char* text; };\nstatic constexpr unsigned cutCount='+q.length+';\nstatic const CutDef cutDefs[] PROGMEM={'+(q.length?q.map(x=>'{'+x.level+','+x.duration+'}').join(','):'{}')+'};\nstatic constexpr unsigned cutKeyCount='+a.length+';\nstatic const CutKey cutKeys[] PROGMEM={'+(a.length?a.map(x=>'{'+x.join(',')+'}').join(','):'{}')+'};\n}\n';
}
const cpp=`
static const CutDef* findCut(unsigned level){for(unsigned i=0;i<cutCount;++i)if(cutDefs[i].level==level)return &cutDefs[i];return nullptr;}
static int mixCut(int a,int b,int at,int next,int t){return a+int32_t(b-a)*(t-at)/(next-at);}
CutFrame cutFrame(const State& s){
 CutFrame f={false,false,false,0,0,0,0,0,""};const auto* q=findCut(s.level);if(s.cutTime<0||!q)return f;f.active=true;
 const int t=s.cutTime?int(s.cutTime)-1:0;
 const CutKey *camera=nullptr,*next=nullptr;
 for(unsigned i=0;i<cutKeyCount;++i){const auto& k=cutKeys[i];if(k.level!=s.level)continue;if(k.kind==0){if(k.at<=t)camera=&k;else if(!next)next=&k;}if(k.kind==2&&k.at<=t)f.caption=k.text;}
 if(camera){f.camera=true;f.cx=next?mixCut(camera->a,next->a,camera->at,next->at,t):camera->a;f.cy=next?mixCut(camera->b,next->b,camera->at,next->at,t):camera->b;}
 const AnimKey *actor=nullptr,*after=nullptr;
 for(unsigned i=0;i<animKeyCount;++i){const auto& k=animKeys[i];if(k.level!=s.level)continue;if(k.at<=t)actor=&k;else if(!after)after=&k;}
 if(actor&&actor->visible){f.actor=true;f.x=after?mixCut(actor->x,after->x,actor->at,after->at,t):actor->x;f.y=after?mixCut(actor->y,after->y,actor->at,after->at,t):actor->y;f.sprite=actor->sprite+((t-actor->at)/actor->period)%actor->frames;}
 return f;
}
static bool advanceCut(State& s,Events& e){
 if(s.cutTime<0)return false;
 const auto* q=findCut(s.level);if(!q||s.cutTime>=q->duration){s.cutTime=-1;return false;}
 for(unsigned i=0;i<cutKeyCount;++i){const auto& k=cutKeys[i];if(k.level!=s.level||k.at!=s.cutTime)continue;if(k.kind==3)e.sound=int8_t(k.a);if(k.kind==4)s.vars[k.a]=k.b;}
 ++s.cutTime;return true;
}
`;
return {MAX_CLIPS,MAX_KEYS,MAX_TICKS,TYPES,config,used,clip,validate,sample,reset,active,frame,step,header,cpp};
});
