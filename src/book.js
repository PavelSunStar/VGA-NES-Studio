(function(){
'use strict';
const B=window.NESBook,A=window.NESAnalyzer,$=id=>document.getElementById(id);
const chapters=[...document.querySelectorAll('.chapter')],ids=new Set(chapters.map(c=>c.id)),storageKey='nes-vga-handbook-v1';
let state={read:[],checks:[],last:chapters[0].id};
try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved&&typeof saved==='object'){state.read=Array.isArray(saved.read)?[...new Set(saved.read.filter(x=>ids.has(x)))]:[];state.checks=Array.isArray(saved.checks)?[...new Set(saved.checks.filter(x=>typeof x==='string'))]:[];if(ids.has(saved.last))state.last=saved.last;}}catch(_){}
let active=0;
const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(state));}catch(_){}};
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const links=new Map();
function progress(){
 $('progressText').textContent=state.read.length+' из '+chapters.length+' · '+Math.round(100*state.read.length/chapters.length)+'%';
 $('progressFill').style.width=100*state.read.length/chapters.length+'%';
 $('bookProgress').setAttribute('aria-valuenow',String(state.read.length));$('bookProgress').setAttribute('aria-valuemax',String(chapters.length));
 for(const [id,{done}] of links)done.textContent=state.read.includes(id)?'✓':'';
}
$('bookToc').replaceChildren(...chapters.map((c,i)=>{const a=el('a'),num=el('span',String(i+1).padStart(2,'0')),title=el('span',c.dataset.title),done=el('span');a.href='#'+c.id;num.className='number';done.className='done';a.append(num,title,done);links.set(c.id,{a,done});a.onclick=e=>{e.preventDefault();$('bookSearch').value='';navigate(i);};return a;}));
function render(i,anchor){
 active=Math.max(0,Math.min(i,chapters.length-1));
 const c=chapters[active];state.last=c.id;save();
 $('searchResults').hidden=true;$('chapterNav').hidden=false;
 for(const ch of chapters)ch.hidden=ch!==c;
 for(const [id,{a}] of links){if(id===c.id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
 $('chapterOutline').replaceChildren(...[...c.querySelectorAll('h2[id]')].map(h=>{const li=el('li'),a=el('a',h.textContent);a.href='#'+h.id;a.onclick=e=>{e.preventDefault();navigate(active,h.id);};li.append(a);return li;}));
 $('prevChapter').disabled=active===0;$('nextChapter').disabled=active===chapters.length-1;
 $('markChapter').textContent=state.read.includes(c.id)?'✓ Прочитана — снять отметку':'Отметить прочитанной';progress();
 if(anchor&&anchor!==c.id){$(anchor)?.scrollIntoView({block:'start'});}else window.scrollTo(0,0);
}
function navigate(i,anchor){const c=chapters[i];if(!c)return;history.replaceState(null,'','#'+(anchor||c.id));render(i,anchor);}
function fromHash(){const hash=location.hash.slice(1),node=$(hash);const chapter=node?.closest?.('.chapter');return {index:chapter?chapters.indexOf(chapter):Math.max(0,chapters.findIndex(c=>c.id===state.last)),anchor:chapter?hash:null};}
window.addEventListener('hashchange',()=>{const p=fromHash();$('bookSearch').value='';render(p.index,p.anchor);});
$('prevChapter').onclick=()=>navigate(active-1);$('nextChapter').onclick=()=>navigate(active+1);
$('markChapter').onclick=()=>{const id=chapters[active].id;state.read=state.read.includes(id)?state.read.filter(x=>x!==id):[...state.read,id];save();$('markChapter').textContent=state.read.includes(id)?'✓ Прочитана — снять отметку':'Отметить прочитанной';progress();};
$('printBook').onclick=()=>window.print();
$('bookSearch').oninput=()=>{
 const q=$('bookSearch').value.trim().toLowerCase();if(!q){render(active);return;}
 $('searchResults').hidden=false;$('chapterNav').hidden=true;for(const ch of chapters)ch.hidden=true;$('chapterOutline').replaceChildren();
 const terms=q.split(/\s+/).filter(Boolean);
 const matches=chapters.map((c,i)=>{const text=c.textContent.replace(/\s+/g,' ').trim(),lower=text.toLowerCase();return {c,i,text,lower};}).filter(x=>terms.every(t=>x.lower.includes(t)));
 $('searchCount').textContent=matches.length?'Найдено глав: '+matches.length:'Совпадений нет. Попробуйте другой термин или hex-адрес.';
 $('searchList').replaceChildren(...matches.map(({c,i,text,lower})=>{const a=el('a'),strong=el('strong',String(i+1).padStart(2,'0')+' · '+c.dataset.title),at=Math.max(0,lower.indexOf(terms[0])-55),span=el('span',(at?'…':'')+text.slice(at,at+210)+(text.length>at+210?'…':''));a.className='search-item';a.href='#'+c.id;a.append(strong,span);a.onclick=e=>{e.preventDefault();$('bookSearch').value='';navigate(i);};return a;}));window.scrollTo(0,0);
};
for(const p of document.querySelectorAll('pre')){const code=p.querySelector('code');if(!code)continue;const wrap=el('div'),button=el('button','Копировать');wrap.className='code-block';button.className='copy';p.before(wrap);wrap.append(p,button);button.onclick=async()=>{try{await navigator.clipboard.writeText(code.textContent);button.textContent='Скопировано';}catch(_){const range=document.createRange();range.selectNodeContents(code);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);button.textContent='Выделено: Ctrl+C';}};}
function output(id,f){try{$(id).textContent=f();}catch(e){$(id).textContent='Ошибка: '+e.message;}}
function rom(b,name){output('bookRomOutput',()=>{const r=A.parseRom(b);return [name+' · '+r.format,'Mapper '+r.mapper+' / submapper '+r.submapper,'PRG: '+r.prgBytes.toLocaleString('ru-RU')+' B  (смещение $'+B.hex(r.prgOffset,6)+')','CHR: '+r.chrBytes.toLocaleString('ru-RU')+' B  (смещение $'+B.hex(r.chrOffset,6)+')','Mirroring: '+r.mirroring+' · Trainer: '+r.trainer+' B','Размер файла: '+r.fileBytes.toLocaleString('ru-RU')+' B','Заголовок прочитан; это не гарантия совместимости эмулятора.'].join('\n');});}
$('bookRomDemo').onclick=()=>rom(A.demoRom(),'Оригинальное демо');
$('bookRomFile').onchange=async()=>{const f=$('bookRomFile').files[0];if(!f)return;try{if(f.size>64*1024*1024)throw Error('Лимит учебной лаборатории 64 МиБ');rom(new Uint8Array(await f.arrayBuffer()),f.name);}catch(e){$('bookRomOutput').textContent='Ошибка: '+e.message;}finally{$('bookRomFile').value='';}};
$('busCalc').onclick=()=>output('busResult',()=>{const a=B.parseHex($('busAddr').value,65535),r=B.address(a);return '$'+B.hex(a,4)+' → '+r.region+'\nДекодированный адрес: $'+B.hex(r.canonical,4);});
$('adcCalc').onclick=()=>output('adcResult',()=>{const a=B.parseHex($('adcA').value),b=B.parseHex($('adcB').value),c=Number($('adcC').value),r=B.adc(a,b,c);return 'A = $'+B.hex(r.result)+'     C='+r.C+'  Z='+r.Z+'  N='+r.N+'  V='+r.V;});
$('uxCalc').onclick=()=>output('uxResult',()=>{const a=B.parseHex($('uxAddr').value,65535),r=B.uxrom(a,Number($('uxBank').value),4);return '$'+B.hex(a,4)+' → банк '+r.bank+(r.fixed?' (фиксированное окно)':' (переключаемое окно)')+'\nФизическое смещение PRG: $'+B.hex(r.offset,6);});
$('tileCalc').onclick=()=>{try{const bytes=$('tileBytes').value.trim().split(/[ ,;]+/).map(x=>{if(!/^[0-9a-f]{2}$/i.test(x))throw Error('Каждый байт — ровно две hex-цифры');return B.parseHex(x);});const colors=['#111b24','#4a796b','#69b49a','#f9cc7e'];const pixels=B.tile(bytes);$('tileGrid').replaceChildren(...pixels.map(p=>{const d=el('div',String(p));d.style.background=colors[p];return d;}));$('tileResult').textContent='16 байтов CHR → 64 индекса (0–3).';}catch(e){$('tileGrid').replaceChildren();$('tileResult').textContent='Ошибка: '+e.message;}};
$('frameCalc').onclick=()=>output('frameResult',()=>{const r=B.frame(0,$('frameOdd').value==='1',$('frameRender').value==='1');return r.dots.toLocaleString('ru-RU')+' тактов PPU\n'+r.wholeCPU.toLocaleString('ru-RU')+' полных CPU-тактов + '+r.remainingDots+' такт(а) PPU; остаток переносится.';});
// First lesson: eight rows, most significant bit at the left.
const starterRobot=[0x3c,0x42,0x5a,0x42,0x3c,0x7e,0x5a,0x24];
let starterRows=[...starterRobot];
const starterCells=Array.from({length:64},(_,i)=>{
 const b=el('button');b.type='button';
 b.setAttribute('aria-label','Строка '+(Math.floor(i/8)+1)+', столбец '+(i%8+1));
 b.onclick=()=>{starterRows[i>>3]^=0x80>>(i%8);renderStarter();};return b;
});
function renderStarter(){
 starterCells.forEach((b,i)=>{const on=Boolean(starterRows[i>>3]&(0x80>>(i%8)));b.setAttribute('aria-pressed',String(on));b.textContent=on?'1':'0';});
 $('starterPixelCode').textContent='#include <stdint.h>\nconst uint8_t sprite[8] = { '+starterRows.map(n=>'0x'+B.hex(n)).join(', ')+' };';
}
$('starterPixelGrid').replaceChildren(...starterCells);
$('starterPixelReset').onclick=()=>{starterRows=[...starterRobot];renderStarter();};
$('starterPixelClear').onclick=()=>{starterRows=Array(8).fill(0);renderStarter();};
renderStarter();

const checks=[...document.querySelectorAll('[data-test]')];const validChecks=new Set(checks.map(c=>c.dataset.test));state.checks=state.checks.filter(x=>validChecks.has(x));function testProgress(){$('testProgress').textContent='Отмечено вручную: '+state.checks.length+' / '+checks.length+' · это не результат CI.';}
for(const check of checks){check.checked=state.checks.includes(check.dataset.test);check.onchange=()=>{state.checks=checks.filter(x=>x.checked).map(x=>x.dataset.test);save();testProgress();};}
$('clearTests').onclick=()=>{state.checks=[];checks.forEach(c=>c.checked=false);save();testProgress();};
for(const id of ['busCalc','adcCalc','uxCalc','tileCalc','frameCalc','bookRomDemo'])$(id).onclick();testProgress();
const initial=fromHash();render(initial.index,initial.anchor);
})();
