'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const B=require('../src/book-core.js'),A=require('../src/rom-analyzer.js');
assert.equal(B.parseHex('$FFFF',65535),65535);
for(const s of ['','100','-1','x','0x','12g'])assert.throws(()=>B.parseHex(s));
assert.deepEqual(B.adc(0x7f,1,0),{result:128,C:0,Z:0,N:1,V:1});
assert.deepEqual(B.adc(255,1,0),{result:0,C:1,Z:1,N:0,V:0});
const signed=n=>n<128?n:n-256;
for(let a=0;a<256;a++)for(let b=0;b<256;b++)for(let c=0;c<2;c++){
 const r=B.adc(a,b,c),s=signed(a)+signed(b)+c;assert.equal(r.V,+(s<-128||s>127));assert.equal(r.result,(a+b+c)&255);assert.equal(r.C,+(a+b+c>255));assert.equal(r.Z,+(r.result===0));assert.equal(r.N,+(r.result>=128));
}
assert.equal(B.address(0x17ff).canonical,0x7ff);assert.equal(B.address(0x3456).canonical,0x2006);assert.equal(B.address(0x4014).region,'OAM DMA');assert.match(B.address(0x4017).region,/Контроллер 2/);
assert.deepEqual(B.uxrom(0x8123,1,4),{bank:1,offset:0x4123,fixed:false});assert.deepEqual(B.uxrom(0xffff,1,4),{bank:3,offset:0xffff,fixed:true});assert.throws(()=>B.uxrom(0x8000,4,4));
const tile=new Uint8Array(16);tile[0]=0x80;tile[8]=0x40;assert.deepEqual(B.tile(tile).slice(0,8),[1,2,0,0,0,0,0,0]);assert.deepEqual(B.tile(Array(16).fill(255)),Array(64).fill(3));assert.throws(()=>B.tile([1]));
assert.equal(B.frame(0,false,true).dots,89342);assert.equal(B.frame(0,true,true).dots,89341);assert.equal(B.frame(0,true,false).dots,89342);
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'book.html'),'utf8'),index=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.ok(index.includes('href="book.html"'));
const all=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(all).size,all.length,'unique ids');
const cha=[...html.matchAll(/<article class="chapter" id="([^"]+)" data-title="([^"]+)">([\s\S]*?)<\/article>/g)];assert.equal(cha.length,12);
for(const c of cha){assert.ok(c[3].includes('<h1>'));assert.ok(c[3].includes('class="exercise"'));assert.ok(c[3].includes('class="source-list"'));}
const code=fs.readFileSync(path.join(root,'src/book.js'),'utf8');
for(const [,id] of code.matchAll(/\$\('([^']+)'\)/g))assert.ok(all.includes(id),'Missing control: '+id);
// UI initialization and interaction using real IDs and chapter sections from HTML.
class E{
 constructor(t=''){this.textContent=t;this.children=[];this.dataset={};this.style={};this.value='';this.attributes={};}
 append(...x){this.children.push(...x);}
 replaceChildren(...x){this.children=x;}
 setAttribute(k,v){this.attributes[k]=v;}
 removeAttribute(k){delete this.attributes[k];}
 closest(){return this.chapter;}
 querySelectorAll(){return this.headings||[];}
 scrollIntoView(){}
}
const elements=new Map(all.map(id=>[id,new E()])),get=id=>elements.get(id)||null;
const chapters=cha.map(([_,id,title,content])=>{const e=get(id);e.id=id;e.dataset.title=title;e.chapter=e;e.textContent=content.replace(/<[^>]+>/g,' ');e.headings=[...content.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>/g)].map(m=>{const h=get(m[1]);h.id=m[1];h.textContent=m[2];h.chapter=e;return h;});return e;});
for(const [id,v] of Object.entries({busAddr:'17FF',adcA:'7F',adcB:'01',adcC:'0',uxBank:'0',uxAddr:'8123',tileBytes:'00 3C 42 42 42 42 3C 00 00 00 18 3C 3C 18 00 00',frameOdd:'0',frameRender:'1'}))get(id).value=v;
const checks=[...html.matchAll(/data-test="([^"]+)"/g)].map(m=>{const e=new E();e.dataset.test=m[1];return e;});
const mem=new Map(),location={hash:''},document={getElementById:get,querySelectorAll:q=>q==='.chapter'?chapters:q==='[data-test]'?checks:[],createElement:()=>new E()},window={NESBook:B,NESAnalyzer:A,addEventListener(){},scrollTo(){},print(){}};
vm.runInNewContext(code,{window,document,location,history:{replaceState(_,__,hash){location.hash=hash;}},localStorage:{getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)},Uint8Array,Math,Number,Set,Map});
assert.match(get('adcResult').textContent,/A = \$80.*V=1/);assert.equal(get('tileGrid').children.length,64);assert.match(get('bookRomOutput').textContent,/Mapper 0/);
assert.equal(get('bookToc').children.length,12);assert.equal(chapters[0].hidden,false);get('markChapter').onclick();assert.match(get('progressText').textContent,/1 из 12/);get('nextChapter').onclick();assert.equal(chapters[1].hidden,false);
get('bookSearch').value='MMC3';get('bookSearch').oninput();assert.equal(get('searchResults').hidden,false);assert.ok(get('searchList').children.length>0);get('searchList').children[0].onclick({preventDefault(){}});assert.equal(get('searchResults').hidden,true);
checks[0].checked=true;checks[0].onchange();assert.match(get('testProgress').textContent,/1 \/ 6/);get('clearTests').onclick();assert.match(get('testProgress').textContent,/0 \/ 6/);assert.ok(mem.size===1);
assert.equal(get('starterPixelGrid').children.length,64);
assert.match(get('starterPixelCode').textContent,/0x3C, 0x42, 0x5A/i);
const first=get('starterPixelGrid').children[0];
assert.equal(first.attributes['aria-pressed'],'false');first.onclick();
assert.equal(first.attributes['aria-pressed'],'true');assert.match(get('starterPixelCode').textContent,/0xBC/i);
get('starterPixelClear').onclick();assert.equal(get('starterPixelGrid').children.every(b=>b.attributes['aria-pressed']==='false'),true);
assert.match(get('starterPixelCode').textContent,/(0x00, ){7}0x00/i);
get('starterPixelReset').onclick();assert.match(get('starterPixelCode').textContent,/0x3C, 0x42, 0x5A/i);
assert.match(html,/https:\/\/pavelsunstar\.github\.io\/VGA-Paint-Stidio\//);
assert.match(html,/https:\/\/pavelsunstar\.github\.io\/VGA-Game-Constructor\//);
console.log('PASS: beginner pixel lab, bit ordering, clear/reset, links');
console.log('PASS: 12 chapters and navigation, seven local labs, 131072 ADC cases, mapping, CHR, timing, search, progress and checklist');

assert.match(html,/id="native-fsm"/);
assert.match(html,/id="native-actions"/);
assert.match(html,/id="native-entities"/);

assert.match(html,/id="native-events"/);

assert.match(html,/id="native-inventory"/);
assert.match(html,/id="native-world-graph"/);
assert.match(html,/id="native-npc-quest"/);

assert.match(html,/id="robot-explorer"/);assert.match(html,/robot-explorer-graphics\.vgalink\.json/);assert.match(html,/robot-explorer\.nesvga\.json/);assert.match(html,/game_engine\.cpp/);
console.log('PASS: Robot Explorer tutorial and links');
