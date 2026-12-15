/* MIT — opt-in game screen/HUD presentation, independent of gameplay progress. */
(function(root,factory){const c=typeof module==='object'&&module.exports,api=factory(c?require('./gui-font.js'):root.NESGuiFont);if(c)module.exports=api;else root.NESGUI=api;})(typeof globalThis==='object'?globalThis:this,function(F){
'use strict';
const screens=['title','levels','game','pause','inventory','win','over'];
const defs={title:['ИГРА','НАЧАТЬ','ВЫБРАТЬ УРОВЕНЬ'],levels:['УРОВНИ'],pause:['ПАУЗА','ПРОДОЛЖИТЬ','ИНВЕНТАРЬ','ЗАНОВО','В МЕНЮ'],inventory:['ИНВЕНТАРЬ'],win:['ПОБЕДА','ИГРАТЬ СНОВА','В МЕНЮ'],over:['ИГРА ОКОНЧЕНА','ПОВТОРИТЬ','В МЕНЮ']};
const widgets=['hp','score','lives','level','items'];
function fresh(){return {version:1,enabled:true,screens:Object.fromEntries(Object.entries(defs).map(([k,[title,...labels]])=>[k,{title,labels,tx:16,ty:24,scale:2,x:24,y:70,gap:20,bg:0,fg:3,accent:2}])),hud:Object.fromEntries(widgets.map((k,i)=>[k,{enabled:true,label:['HP','SCORE','LIVES','LEVEL','ITEMS'][i],x:[4,100,212,4,100][i],y:i<3?4:18,fg:3,bg:0}])),glyphs:{}};}
const used=p=>p.gui?.enabled===true;
const config=p=>p.gui||fresh();
const int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const check=(ok,msg)=>{if(!ok)throw Error('GUI: '+msg);};
const label=(s,n)=>typeof s==='string'&&Array.from(s).length<=n;
function validate(p){const g=p.gui;check(g&&g.version===1&&typeof g.enabled==='boolean','schema');check(g.screens&&g.hud&&g.glyphs&&typeof g.glyphs==='object'&&!Array.isArray(g.glyphs),'fields');
 for(const [k,d] of Object.entries(defs)){const s=g.screens[k];check(s&&label(s.title,32)&&Array.isArray(s.labels)&&s.labels.length===d.length-1&&s.labels.every(t=>label(t,40)),k+' labels');for(const [a,min,max] of [['tx',0,319],['ty',0,219],['x',0,300],['y',0,210],['gap',9,32],['scale',1,3],['bg',0,255],['fg',0,255],['accent',0,255]])check(int(s[a],min,max),k+' '+a);check(s.ty+7*s.scale<=240&&s.y+(Math.max(d.length-1, k==='levels'||k==='inventory'?6:1)-1)*s.gap+7<=240,k+' vertical bounds');}
 for(const k of widgets){const h=g.hud[k];check(h&&typeof h.enabled==='boolean'&&label(h.label,20)&&int(h.x,0,319)&&int(h.y,0,233)&&int(h.fg,0,255)&&int(h.bg,0,255),'HUD '+k);}
 for(const [c,r] of Object.entries(g.glyphs))check(F.chars.includes(c)&&Array.isArray(r)&&r.length===7&&r.every(v=>int(v,0,31)),'glyph '+c);
}
const startLevel=p=>p.worldGraph?p.worldGraph.start:0;
const start=p=>({screen:'title',cursor:0,origin:'game',level:startLevel(p)});
const owned=(p,s)=>p.inventory?.items.filter(t=>s?.progress?.qty[t.id]>0)||[];
function count(p,m,s){return m.screen==='levels'?p.levels.length:m.screen==='inventory'?owned(p,s).length:config(p).screens[m.screen]?.labels.length||0;}
function command(p,m,c,s){const old=m.screen;function open(k){m.screen=k;m.cursor=0;}function play(i){m.level=i;open('game');return {start:i};}
 if(old==='game'){if(c==='back')open('pause');if(c==='inventory'){m.origin='game';open('inventory');}return {};}
 if(c==='back'){open(old==='inventory'?m.origin:old==='pause'?'game':'title');return {};}
 if(c==='up'||c==='down'){const n=count(p,m,s);m.cursor=n?(m.cursor+n+(c==='up'?-1:1))%n:0;return {};}
 if(c!=='ok')return {};
 if(old==='title'){if(m.cursor===0)return play(startLevel(p));open('levels');}
 if(old==='levels')return play(m.cursor);
 if(old==='pause'){if(m.cursor===0)open('game');else if(m.cursor===1){m.origin='pause';open('inventory');}else if(m.cursor===2)return play(m.level);else open('title');}
 if(old==='inventory')open(m.origin);
 if(old==='win'||old==='over'){if(m.cursor===0)return play(m.level);open('title');}
 return {};
}
function sync(m,s){if(m.screen==='game'&&s&&(s.won||s.over)){m.screen=s.won?'win':'over';m.cursor=0;}}
function menuRows(p,m,s){if(m.screen==='levels')return p.levels.map(l=>l.name);if(m.screen==='inventory')return owned(p,s).map(t=>t.name+' X'+s.progress.qty[t.id]);return config(p).screens[m.screen]?.labels||[];}
function drawMenu(ctx,p,m,s){const g=config(p),d=g.screens[m.screen];if(!d)return;ctx.fillStyle=p.palette[d.bg];ctx.fillRect(0,0,320,240);F.draw(ctx,p,g.glyphs,d.title,d.tx,d.ty,d.scale,d.accent);const rows=menuRows(p,m,s),page=Math.floor(m.cursor/6)*6;
 rows.slice(page,page+6).forEach((r,i)=>F.draw(ctx,p,g.glyphs,(page+i===m.cursor?'> ':'  ')+r,d.x,d.y+i*d.gap,1,page+i===m.cursor?d.accent:d.fg));
 if(!rows.length)F.draw(ctx,p,g.glyphs,'ПУСТО',d.x,d.y,1,d.fg);
 if(rows.length>6)F.draw(ctx,p,g.glyphs,(page/6+1)+'/'+Math.ceil(rows.length/6),4,230,1,d.fg);
}
function hudValue(p,s,k){return ({hp:s.hp??s.lives,score:s.score,lives:s.lives,level:(s.level+1)+'/'+p.levels.length,items:owned(p,s).reduce((a,t)=>a+s.progress.qty[t.id],0)})[k];}
function drawHUD(ctx,p,s){const g=config(p);for(const k of widgets){const h=g.hud[k];if(!h.enabled)continue;const t=F.normalize(h.label+' '+hudValue(p,s,k));ctx.fillStyle=p.palette[h.bg];ctx.fillRect(h.x,h.y,Math.min(320-h.x,t.length*6),7);F.draw(ctx,p,g.glyphs,t,h.x,h.y,1,h.fg);}}
function cstr(s){return '"'+Array.from(F.normalize(s)).map(c=>{const n=c.charCodeAt(0),b=n<128?[n]:[192|(n>>6),128|(n&63)];return b.map(v=>'\\'+v.toString(8).padStart(3,'0')).join('');}).join('')+'"';}
function headers(p){const g=config(p);const gui='#pragma once\n#include <Arduino.h>\nnamespace Relay {\nenum GuiScreen { Title, Levels, Game, Pause, Inventory, GuiWin, GuiOver };\nstruct GuiMenu { const char* title; uint16_t tx,ty,scale,x,y,gap; uint8_t bg,fg,accent,count; const char* labels[4]; };\nstatic const GuiMenu guiMenus[]={\n'+screens.map(k=>{const d=g.screens[k];if(!d)return '{"",0,0,1,0,0,9,0,0,0,0,{}}';return '{'+[cstr(d.title),d.tx,d.ty,d.scale,d.x,d.y,d.gap,d.bg,d.fg,d.accent,d.labels.length,'{'+d.labels.map(cstr).join(',')+'}'].join(',')+'}';}).join(',\n')+'\n};\nstatic const char* const guiLevelNames[]={'+p.levels.map(l=>cstr(l.name)).join(',')+'};\nstatic const char* const guiItemNames[]={'+((p.inventory?.items||[]).map(t=>cstr(t.name)).join(',')||'""')+'};\nstatic constexpr unsigned GUI_START='+startLevel(p)+';\nstruct GuiState { GuiScreen screen=Title,origin=Game; unsigned cursor=0,level=GUI_START; };\ninline void guiOpen(GuiState& m,GuiScreen s){m.screen=s;m.cursor=0;}\ninline int guiCommand(GuiState& m,int cmd,unsigned levels,unsigned items){const auto old=m.screen;\n if(old==Game){if(cmd==3)guiOpen(m,Pause);if(cmd==4){m.origin=Game;guiOpen(m,Inventory);}return -1;}\n if(cmd==3){guiOpen(m,old==Inventory?m.origin:old==Pause?Game:Title);return -1;}\n unsigned n=old==Levels?levels:old==Inventory?items:guiMenus[old].count;\n if(cmd==0||cmd==1){m.cursor=n?(m.cursor+n+(cmd==0?n-1:1))%n:0;return -1;}if(cmd!=2)return -1;\n int launch=-1;switch(old){case Title:if(m.cursor==0)launch=GUI_START;else guiOpen(m,Levels);break;case Levels:launch=m.cursor;break;case Pause:if(m.cursor==0)guiOpen(m,Game);else if(m.cursor==1){m.origin=Pause;guiOpen(m,Inventory);}else if(m.cursor==2)launch=m.level;else guiOpen(m,Title);break;case Inventory:guiOpen(m,m.origin);break;case GuiWin:case GuiOver:if(m.cursor==0)launch=m.level;else guiOpen(m,Title);break;default:break;}if(launch>=0){m.level=launch;guiOpen(m,Game);}return launch;}\n}\n';
 const hud='#pragma once\n#include <Arduino.h>\nnamespace Relay {\nstruct HudWidget { bool enabled; const char* label; uint16_t x,y; uint8_t fg,bg; };\nstatic const HudWidget hudWidgets[]={\n'+widgets.map(k=>{const h=g.hud[k];return '{'+[h.enabled,cstr(h.label),h.x,h.y,h.fg,h.bg].join(',')+'}';}).join(',\n')+'\n};\n}\n';
 return {'gui.h':gui,'hud.h':hud,'fonts.h':F.header(g.glyphs)};
}
return {screens,widgets,defs,fresh,used,config,validate,start,startLevel,command,sync,count,owned,menuRows,drawMenu,drawHUD,headers,font:F};
});
