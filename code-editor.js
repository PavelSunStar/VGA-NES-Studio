/* VGA Code Editor — MIT. Shared, dependency-free presentation for native controls.
 * Original textarea/pre remains the only source of truth; no editing or execution
 * of code, no external network, no insertion of unescaped user text.
 */
(function(root,factory){
    const api=factory();
    if(typeof module==='object'&&module.exports)module.exports=api;
    else {
        root.VGACodeEditor=api;
        if(typeof document!=='undefined'&&typeof document.addEventListener==='function') {
            if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>api.mountAll(document),{once:true});
            else api.mountAll(document);
        }
    }
})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const keywords=new Set('alignas alignof asm auto bool break case catch char char16_t char32_t class const constexpr const_cast continue decltype default delete do double dynamic_cast else enum explicit extern false float for friend goto if inline int long mutable namespace new noexcept nullptr operator private protected public register reinterpret_cast return short signed sizeof static static_assert static_cast struct switch template this thread_local throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t while PROGMEM'.split(' '));
const types=/^(?:u?int(?:8|16|32|64)_t|size_t|ptrdiff_t|String|byte|boolean|uint|ulong)$/;
const opcodes=new Set('ADC AND ASL BCC BCS BEQ BIT BMI BNE BPL BRK BVC BVS CLC CLD CLI CLV CMP CPX CPY DEC DEX DEY EOR INC INX INY JMP JSR LDA LDX LDY LSR NOP ORA PHA PHP PLA PLP ROL ROR RTI RTS SBC SEC SED SEI STA STX STY TAX TAY TSX TXA TXS TYA'.split(' '));
const commands=new Set('LEFT RIGHT UP DOWN START SELECT A B NONE RESET WAIT FIRE JUMP'.split(' '));
const cpp=/(?:^[ \t]*#[^\n]*|\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|(?:u8|u|U|L)?"(?:\\[\s\S]|[^"\\])*"?|(?:u|U|L)?'(?:\\[\s\S]|[^'\\])*'?|\b(?:0x[\da-fA-F]+|0b[01]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)[uUlLfF]*\b|[A-Za-z_]\w*|[{}()[\];,.?:~!%^&*+=|\/-]+)/gm;
const json=/(?:"(?:\\[\s\S]|[^"\\])*"?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}[\]:,])/gm;
const asm=/(?:;[^\n]*|"(?:\\.|[^"\\])*"?|\$[0-9A-Fa-f]+|%[01]+|\b[\da-fA-F]{2,4}\b|\b\d+\b|[A-Za-z_][\w.]*|[#,()+\-:])/gm;
const script=/(?:;[^\n]*|\/\/[^\n]*|\b(?:0x[0-9A-Fa-f]+|\d+|[\dA-Fa-f]{2})\b|[A-Za-z_][\w.-]*|[+,:?])/gm;
function languageFor(source,lang){
    if(lang!=='auto')return lang||'cpp';
    const s=source.trim();
    if(/^[\[{]\s*(?:"|[\[{]|\d)/.test(s))return 'json';
    if(/^\s*(?:\$[\da-f]+\s+|[\da-f]{4}:\s*)?(?:LDA|STA|LDX|JMP|JSR|RTS|NOP|ADC|BNE)\b/im.test(s))return 'asm';
    return 'cpp';
}
function classify(t,lang,tail){
    if(t.startsWith('//')||t.startsWith('/*')||((lang==='asm'||lang==='script')&&t.startsWith(';')))return 'comment';
    if(lang==='cpp'&&/^\s*#/.test(t))return 'directive';
    if(/^(?:u8|u|U|L)?["']/.test(t))return lang==='json'&&/^\s*:/.test(tail)?'key':'string';
    if(lang==='json'&&/^(true|false|null)$/.test(t))return 'keyword';
    if(lang==='asm'&&opcodes.has(t.toUpperCase()))return 'keyword';
    if(lang==='script'&&commands.has(t.toUpperCase()))return 'keyword';
    if(lang==='cpp'&&keywords.has(t))return 'keyword';
    if(lang==='cpp'&&types.test(t))return 'type';
    if(/^[-\d$%]/.test(t)&&/\d/.test(t)||((lang==='hex'||lang==='asm')&&/^[\da-f]{2,4}$/i.test(t)))return 'number';
    if(lang==='cpp'&&/^[A-Za-z_]\w*$/.test(t)&&/^\s*\(/.test(tail))return 'function';
    if(/^[{}()[\];,.?:~!%^&*+=|\/#-]+$/.test(t))return 'operator';
    return '';
}
function highlight(source,lang='cpp'){
    source=String(source??'');lang=languageFor(source,lang);
    // Large generated arrays remain selectable and readable without millions of spans.
    if(source.length>250000)return esc(source);
    const pattern=lang==='json'?json:lang==='asm'?asm:lang==='script'||lang==='hex'?script:cpp;
    let html='',end=0;
    for(const m of source.matchAll(pattern)){
        const t=m[0],pos=m.index,kind=classify(t,lang,source.slice(pos+t.length,pos+t.length+80));
        html+=esc(source.slice(end,pos))+(kind?'<span class="vce-'+kind+'">'+esc(t)+'</span>':esc(t));end=pos+t.length;
    }
    return html+esc(source.slice(end));
}
const lineCount=s=>String(s??'').split('\n').length;
const mounted=new WeakMap();
function mount(source,lang=source?.dataset?.vgaCode||'cpp'){
    if(!source||mounted.has(source))return mounted.get(source);
    const doc=source.ownerDocument;
    if(!doc||typeof doc.createElement!=='function'||!source.parentNode)return null;
    const edit=source.tagName==='TEXTAREA';
    if(!edit&&source.tagName!=='PRE')return null;
    const wrapper=doc.createElement('div'),gutter=doc.createElement('div'),nums=doc.createElement('div'),body=doc.createElement('div'),clip=doc.createElement('div'),view=doc.createElement('div');
    wrapper.className='vce-editor';gutter.className='vce-gutter';nums.className='vce-numbers';body.className='vce-body';clip.className='vce-clip';view.className='vce-highlight';
    for(const el of [gutter,clip])el.setAttribute('aria-hidden','true');
    source.parentNode.insertBefore(wrapper,source);wrapper.append(gutter,body);gutter.append(nums);body.append(clip,source);clip.append(view);
    source.classList.add('vce-source');if(edit){source.wrap='off';source.spellcheck=false;}
    let last=null,frame=0;
    const sync=()=>{view.style.transform=`translate(${-source.scrollLeft}px, ${-source.scrollTop}px)`;nums.style.transform=`translateY(${-source.scrollTop}px)`;};
    const render=()=>{frame=0;const text=edit?source.value:source.textContent;if(last!==text){last=text;view.innerHTML=highlight(text,lang)+(text.endsWith('\n')?' ':'');const count=lineCount(text);nums.textContent=Array.from({length:Math.min(count,30000)},(_,i)=>String(i+1)).join('\n');wrapper.style.setProperty('--vce-gutter-width',Math.max(3,String(count).length+2)+'ch');}sync();};
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(render);};
    if(edit){
        // Observe programmatic project loads, template resets and input with the native value setter.
        const descriptor=Object.getOwnPropertyDescriptor(doc.defaultView.HTMLTextAreaElement.prototype,'value');
        if(descriptor?.get&&descriptor?.set)Object.defineProperty(source,'value',{configurable:true,get(){return descriptor.get.call(this);},set(value){descriptor.set.call(this,value);schedule();}});
        source.addEventListener('input',schedule);source.addEventListener('change',schedule);
    }else if(typeof MutationObserver!=='undefined')new MutationObserver(schedule).observe(source,{childList:true,subtree:true,characterData:true});
    source.addEventListener('scroll',sync,{passive:true});
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(sync).observe(source);
    const state={source,wrapper,render};mounted.set(source,state);render();return state;
}
function mountAll(doc){
    if(typeof doc?.querySelectorAll!=='function'||!doc.defaultView?.HTMLTextAreaElement)return;
    for(const el of doc.querySelectorAll('[data-vga-code]'))mount(el);
}
// Read-only viewer for actual generated source files (Paint Build Studio).
function addPreview(anchor, listFiles){
    if(!anchor||!anchor.parentNode)return null;
    const doc=anchor.ownerDocument,button=doc.createElement('button');
    button.type='button';button.className=anchor.className;button.id='vceBuildPreview';button.textContent='C/C++ код';
    const dialog=doc.createElement('dialog');dialog.id='vceBuildDialog';dialog.className='vce-preview';
    const bar=doc.createElement('div'),select=doc.createElement('select'),copy=doc.createElement('button'),close=doc.createElement('button'),source=doc.createElement('textarea');
    bar.className='vce-preview-bar';select.setAttribute('aria-label','Файл исходного кода');select.id='vceBuildFile';copy.type=close.type='button';copy.textContent='Копировать код';close.textContent='Закрыть';source.id='vceBuildSource';source.readOnly=true;source.rows=24;source.dataset.vgaCode='cpp';source.setAttribute('aria-label','Исходный код экспортируемого файла');
    bar.append(select,copy,close);dialog.append(bar,source);doc.body.append(dialog);anchor.parentNode.insertBefore(button,anchor);const editor=mount(source,'cpp');
    let files={};
    function update(){source.value=String(files[select.value]??'');source.scrollTop=source.scrollLeft=0;editor.render();copy.textContent='Копировать код';}
    button.addEventListener('click',()=>{files=listFiles();select.replaceChildren(...Object.keys(files).map(name=>{const option=doc.createElement('option');option.value=name;option.textContent=name;return option;}));dialog.showModal();update();});
    select.addEventListener('change',update);close.addEventListener('click',()=>dialog.close());
    copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(source.value);copy.textContent='Скопировано';}catch(_){source.focus();source.select();copy.textContent='Выделено — Ctrl+C';}});
    return dialog;
}
return {highlight,lineCount,mount,mountAll,addPreview};
});
