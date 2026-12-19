/* MIT — desktop layout editor and pixel-glyph painter. */
export function mountGUI({S,E,X,getProject,loadDemo,Demo,download,onChange,openGame}){
 const G=E.gui,$=id=>document.getElementById('gui'+id),select=(id,vs)=>{$(id).replaceChildren(...vs.map(v=>{const el=document.createElement('option');el.value=v;el.textContent=v;return el;}));};
 let p,screen='title',widget='hp',glyph='А',draft;
 function report(t){$('Status').textContent=t;}
 function wrap(fn){return ()=>{try{fn();}catch(e){report(e.message);}};}
 const nfields=['tx','ty','scale','x','y','gap','bg','fg','accent'],hfields=['x','y','fg','bg'];
 function field(parent,k,value,type='number'){const l=document.createElement('label'),input=document.createElement('input');l.textContent=k+' ';input.type=type;if(type==='number')input.style.width='64px';if(type==='checkbox')input.checked=value;else input.value=value;input.dataset.field=k;l.append(input);parent.append(l);}
 function paint(){const ctx=$('Preview').getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle=p.palette[1];ctx.fillRect(0,0,320,240);const temp={...p,gui:draft};const s=E.diagnose(p).ok?E.start(p):{level:0,lives:3,score:0};s.score=1234;if(p.inventory&&s.progress)for(const t of p.inventory.items.slice(0,7))s.progress.qty[t.id]=2;
 if(screen==='game')G.drawHUD(ctx,temp,s);else G.drawMenu(ctx,temp,{screen,cursor:0,origin:'game',level:0},s);}
 function drawGlyph(){const grid=$('GlyphGrid');grid.replaceChildren();const r=G.font.rows(draft.glyphs,glyph);for(let y=0;y<7;y++)for(let x=0;x<5;x++){const b=document.createElement('button');const set=!!(r[y]&(16>>x));b.textContent=set?'■':'·';b.setAttribute('aria-label',glyph+' '+x+','+y);b.setAttribute('aria-pressed',String(set));b.style.background=set?'#81e3c1':'#263440';b.style.color=set?'#10251f':'#a6bdc9';b.onclick=()=>{const r=G.font.rows(draft.glyphs,glyph).slice();r[y]^=16>>x;draft.glyphs[glyph]=r;drawGlyph();paint();};grid.append(b);}}
 function fields(){const m=$('ScreenFields'),h=$('HudFields');m.replaceChildren();h.replaceChildren();const d=draft.screens[screen];if(d){field(m,'title',d.title,'text');d.labels.forEach((v,i)=>field(m,'label'+i,v,'text'));nfields.forEach(k=>field(m,k,d[k]));}else m.textContent='Игровой экран: настройте HUD справа.';const w=draft.hud[widget];field(h,'enabled',w.enabled,'checkbox');field(h,'label',w.label,'text');hfields.forEach(k=>field(h,k,w[k]));drawGlyph();paint();}
 function read(){const d=draft.screens[screen];if(d)for(const i of $('ScreenFields').querySelectorAll('input')){const k=i.dataset.field;if(k.startsWith('label'))d.labels[Number(k.slice(5))]=i.value;else d[k]=i.type==='number'?Number(i.value):i.value;}const w=draft.hud[widget];for(const i of $('HudFields').querySelectorAll('input'))w[i.dataset.field]=i.type==='checkbox'?i.checked:i.type==='number'?Number(i.value):i.value;draft.enabled=$('Enabled').checked;G.validate({...p,gui:draft});}
 function show(){p=getProject();draft=JSON.parse(JSON.stringify(p.gui||G.fresh()));$('Enabled').checked=draft.enabled;$('Screen').value=screen;$('Widget').value=widget;$('Glyph').value=glyph;fields();report(p.gui?'Настройки проекта загружены':'Новый GUI. Нажмите «Применить», чтобы сохранить.');}
 select('Screen',G.screens);select('Widget',G.widgets);select('Glyph',G.font.chars);
 $('Screen').onchange=wrap(()=>{read();screen=$('Screen').value;fields();});$('Widget').onchange=wrap(()=>{read();widget=$('Widget').value;fields();});$('Glyph').onchange=wrap(()=>{read();glyph=$('Glyph').value;drawGlyph();});
 $('ScreenFields').onchange=$('HudFields').onchange=wrap(()=>{read();paint();});$('ResetGlyph').onclick=wrap(()=>{read();delete draft.glyphs[glyph];drawGlyph();paint();});
 function apply(){read();const next=JSON.parse(JSON.stringify(draft));S.validate({...p,gui:next});p.gui=next;onChange();report('GUI сохранён в проекте');}
 $('Apply').onclick=wrap(apply);
 $('Demo').onclick=wrap(()=>{if(confirm('Заменить текущий проект оригинальной демо-игрой?')){loadDemo(Demo.demo());show();}});
 $('Play').onclick=wrap(()=>{apply();openGame();});
 $('Headers').onclick=wrap(()=>{read();for(const [k,v] of Object.entries(G.headers({...p,gui:draft})))download(k,v,'text/plain');report('Экспорт gui.h, hud.h, fonts.h');});
 $('Zip').onclick=wrap(()=>{read();download('PlatformGame.zip',X.zip({...p,gui:draft}),'application/zip');});
 return {show};
}
