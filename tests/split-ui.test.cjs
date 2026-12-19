'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'studio.html'),'utf8');
const downloads=[],blobs=[],listeners={},launches=[];let remembered;
const ctx={fillText(){},clearRect(){},fillRect(){},strokeRect(){},createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},drawImage(){}};
class Element{
 constructor(tag='div',id=''){this.tagName=tag;this.id=id;this.children=[];this.value='';this.style={};this.dataset={};this.classList={toggle(){}};this.width=384;this.height=384;}
 append(...x){this.children.push(...x);if(this.tagName==='select'&&!this.value)this.value=x[0]?.value??'';}
 prepend(...x){this.children.unshift(...x);}
 showModal(){this.open=true;}
 close(){this.open=false;}
 replaceChildren(...x){this.children=x;if(this.tagName==='select')this.value=x[0]?.value??'';}
 getContext(){return ctx;}
 setAttribute(){}
 getBoundingClientRect(){return {left:0,top:0,width:this.width,height:this.height};}
 setPointerCapture(){}
 querySelector(tag){return this.children.find(i=>i.tagName===tag);}
 click(){if(this.download)downloads.push(this.download);if(!this.disabled)return this.onclick?.({clientX:10,clientY:10});}
 remove(){}
}
const elements=Object.fromEntries([...html.matchAll(/<([a-z0-9]+)[^>]*\bid="([^"]+)"[^>]*>/g)].map(m=>[m[2],new Element(m[1],m[2])]));
for(const [id,value] of Object.entries({assetKind:'sprites',assetW:'8',assetH:'8',hexRegion:'PRG',mapMode:'tile',levelW:'16',levelH:'12',noteHz:'440',noteMs:'100',ink:'1',romHeaderSource:'working',romHeaderFormat:'arduino'}))elements[id].value=value;
const tabs=[...html.matchAll(/data-tab="([^"]+)"/g)].map(m=>{const e=new Element('button');e.dataset.tab=m[1];return e;});
const headers=[...html.matchAll(/data-header="([^"]+)"/g)].map(m=>{const e=new Element('button');e.dataset.header=m[1];return e;});
const sections=tabs.map(t=>elements[t.dataset.tab]);
const outputs=[...html.matchAll(/data-output="([^"]+)"/g)].map(m=>{const e=new Element('button');e.dataset.output=m[1];return e;});
const linkHost=new Element();
const document={body:new Element(),querySelector:q=>q==='header .row'?linkHost:null,getElementById:id=>{assert.ok(elements[id],id);return elements[id];},createElement:t=>new Element(t),querySelectorAll:q=>q==='[data-tab]'?tabs:q==='[data-header]'?headers:q==='.section'?sections:q==='[data-output]'?outputs:[]};
// Substitute only the asynchronous preview module boundary; preview behavior itself is tested with the real module.
const uiSource=fs.readFileSync(path.join(root,'src/studio-ui.js'),'utf8');

const context=vm.createContext({console,document,window:null,Uint8Array,Uint8ClampedArray,DataView,TextEncoder,TextDecoder,Blob,URL:{createObjectURL(){return 'blob:test'},revokeObjectURL(){}},setTimeout,clearTimeout,structuredClone,confirm:()=>true,localStorage:{getItem(){return null},setItem(){},removeItem(){}},requestAnimationFrame:()=>1,cancelAnimationFrame(){},getComputedStyle(){return {getPropertyValue(){return '250'}}},location:{origin:'https://test'},performance,Buffer});
context.window=context;context.parent=context;
for(const [,f] of html.matchAll(/<script src="([^?]+)\?[^"]+"><\/script>/g)) vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),context,{filename:f});
const tab=id=>tabs.find(x=>x.dataset.tab===id).click();
assert.ok(elements.status.textContent.includes('Проект'));
assert.ok(linkHost.children.some(x=>x.id==='vgaLinkOpen'),'VGA Link button mounts in desktop shell');
const headerFixture=context.NESStudio.project();headerFixture.sprites[0].p[0]=1;headerFixture.tiles[0].p[0]=2;
const imported=context.VGALink.parseHeader(context.NESStudio.header(headerFixture,'all')).native;
assert.equal(JSON.stringify(imported.sprites),JSON.stringify(headerFixture.sprites));
assert.equal(JSON.stringify(imported.tiles),JSON.stringify(headerFixture.tiles));

assert.ok(context.NESAnalyzer);assert.ok(!tabs.some(t=>t.dataset.tab==='engine'));
elements.demo.click();assert.ok(elements.status.textContent.includes('Original counter'));
for(const id of ['deep','chr','assets','levels','hex','memory','code','audio','project']){tab(id);assert.equal(elements[id].hidden,false);assert.notEqual(elements.status.className,'bottom-status error');}

console.log('PASS: standalone desktop shell, project open and selected editors');
