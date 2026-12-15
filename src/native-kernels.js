/* MIT. Shared bounded kernel IR, codecs, validation and C++ export. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.NESNativeKernels=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const schema='nes-vga-native-kernel-v1',MAX_OUTPUT=16384,MAX_INPUT=32769;
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b,check=(ok,m)=>{if(!ok)throw Error(m);},hex=(n,w=4)=>n.toString(16).toUpperCase().padStart(w,'0'),same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
// Constrained editable IR. Its small schema selects a structured AST known
// to the interpreter and generator; arbitrary expressions are not executable.
function makeIR(kernel,i=0){return validateIR({schema,kind:kernel.kind,name:'nes_'+(kernel.kind==='copy'?'copy_':kernel.kind==='records-ff3'?'records_':'decode_')+(i+1),outputCount:kernel.count});}
function validateIR(v){
 check(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===4&&v.schema===schema&&['rle-cv0','copy','records-ff3','rle-cv','rle-vc'].includes(v.kind)&&typeof v.name==='string'&&/^nes_[a-zA-Z0-9_]{1,48}$/.test(v.name)&&!v.name.includes('__')&&int(v.outputCount,1,MAX_OUTPUT)&&(v.kind!=='records-ff3'||v.outputCount%3===0&&v.outputCount<=192),'IR: schema, kind (rle-cv0/rle-cv/rle-vc/copy/records-ff3), name nes_…, outputCount 1–16384');
 return {schema,kind:v.kind,name:v.name,outputCount:v.outputCount};
}
function parseIR(text){check(typeof text==='string'&&text.length<=4096,'IR слишком велика');return validateIR(JSON.parse(text));}
function parseInput(text){
 check(typeof text==='string'&&text.length<=MAX_INPUT*4,'Слишком много входных байтов');const trimmed=text.trim();check(trimmed.length>0,'Введите входные байты HEX');
 const parts=trimmed.split(/[\s,]+/);check(parts.length<=MAX_INPUT&&parts.every(v=>/^[0-9a-f]{2}$/i.test(v)),'HEX: два символа на байт, например 03 02 00');return parts.map(v=>parseInt(v,16));
}
function formatInput(input){const rows=[];for(let i=0;i<input.length;i+=16)rows.push(input.slice(i,i+16).map(v=>hex(v,2)).join(' '));return rows.join('\n');}
function runIR(ir,input){
 const v=validateIR(ir);check(Array.isArray(input)&&int(input.length,1,MAX_INPUT)&&Array.from(input).every(n=>int(n,0,255)),'Некорректный вход');
 const n=v.outputCount;
 if(v.kind==='copy'){check(input.length===n,'Копирование: вход должен содержать ровно '+n+' B');return input.slice();}
 if(v.kind==='records-ff3'){check(input.length===n+1&&input[n]===255,'Records: требуется ровно N байт + FF');for(let j=0;j<n;j+=3)check(input[j]!==255,'Records: ранний терминатор FF');return input.slice(0,n);}
 if(v.kind==='rle-cv'||v.kind==='rle-vc'){let out=[];check(input.length%2===0,'RLE: неполная пара');for(let i=0;i<input.length;i+=2){const count=input[i+(v.kind==='rle-vc'?1:0)],value=input[i+(v.kind==='rle-vc'?0:1)];check(count>0&&count<=n-out.length,'RLE: нулевой счётчик или переполнение');for(let j=0;j<count;j++)out.push(value);}check(out.length===n,'RLE: неверный размер выхода');return out;}
 let i=0,out=[];
 while(i<input.length){
  const count=input[i++];
  if(count===0){check(i===input.length&&out.length===n,'Терминатор: неверный размер выхода или лишние входные байты');return out;}
  check(i<input.length&&count<=n-out.length,'RLE: неполная пара или переполнение выхода');const value=input[i++];for(let j=0;j<count;j++)out.push(value);
 }
 throw Error('RLE: отсутствует нулевой терминатор');
}
function compareIR(ir,input,kernel){
 const output=runIR(ir,input);const sameInput=same(input,kernel.input),matched=output.reduce((n,v,i)=>n+(v===kernel.expected[i]?1:0),0);
 return {output,matched,expected:kernel.expected.length,verified:sameInput&&ir.kind===kernel.kind&&output.length===kernel.expected.length&&matched===kernel.expected.length,sameInput,sameKind:ir.kind===kernel.kind};
}
function generateHeader(ir){
 const v=validateIR(ir),n=v.outputCount,name=v.name;
 const lines=['#pragma once','#include <stdint.h>','#include <stddef.h>','','// Native bounded kernel. Caller owns distinct, non-overlapping buffers.','// No NES emulation, I/O or ROM data. Invalid input leaves output unchanged.','static constexpr size_t '+name+'_size = '+n+';','static inline bool '+name+'(const uint8_t* src, size_t src_size, uint8_t* dst, size_t dst_size) {','    const size_t need = '+name+'_size;','    if (!src || !dst || dst_size < need || src_size > '+MAX_INPUT+') return false;'];
 if(v.kind==='copy')lines.push('    if (src_size != need) return false;','    for (size_t i = 0; i < need; ++i) dst[i] = src[i];','    return true;');
 else if(v.kind==='records-ff3')lines.push('    if (src_size != need + 1 || src[need] != 255) return false;','    for (size_t i = 0; i < need; i += 3) if (src[i] == 255) return false;','    for (size_t i = 0; i < need; ++i) dst[i] = src[i];','    return true;');
 else if(v.kind==='rle-cv'||v.kind==='rle-vc'){const c=v.kind==='rle-vc'?1:0,z=1-c;lines.push('    if (src_size % 2) return false;','    size_t out = 0;','    for (size_t i = 0; i < src_size; i += 2) {','        const uint8_t count = src[i+'+c+'];','        if (count == 0 || count > need - out) return false;','        out += count;','    }','    if (out != need) return false;','    out = 0;','    for (size_t i = 0; i < src_size; i += 2) {','        const uint8_t count = src[i+'+c+'], value = src[i+'+z+'];','        for (size_t j = 0; j < count; ++j) dst[out++] = value;','    }','    return true;');}
 else lines.push('    // Validate the complete stream before touching the output.','    size_t i = 0, out = 0;','    bool ended = false;','    while (i < src_size) {','        const uint8_t count = src[i++];','        if (count == 0) { ended = true; break; }','        if (i == src_size || count > need - out) return false;','        ++i;','        out += count;','    }','    if (!ended || i != src_size || out != need) return false;','    // Decode count/value pairs into caller storage.','    i = 0; out = 0;','    while (i < src_size) {','        const uint8_t count = src[i++];','        if (count == 0) break;','        const uint8_t value = src[i++];','        for (size_t j = 0; j < count; ++j) dst[out++] = value;','    }','    return true;');
 return [...lines,'}',''].join('\n');
}
function inputHeader(ir,input){const v=validateIR(ir);runIR(v,input);const rows=formatInput(input).split('\n').map(s=>'    '+s.split(' ').map(b=>'0x'+b).join(', ')+',');return ['#pragma once','#include <stdint.h>','// User-selected input bytes for the native kernel.','static const uint8_t '+v.name+'_input[] = {',...rows,'};',''].join('\n');}

const MAX_LIBRARY=32;
function validateEntry(v){
 check(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===3,'Некорректная запись библиотеки');
 const ir=validateIR(v.ir);runIR(ir,v.input);
 const o=v.origin;
 check(o===null||o&&typeof o==='object'&&Object.keys(o).length===4&&typeof o.romSha256==='string'&&/^[a-f0-9]{64}$/.test(o.romSha256)&&int(o.pcOffset,0,0x3ffffff)&&int(o.sourceOffset,0,0x3ffffff)&&int(o.destAddress,0,2047),'Некорректный источник ядра');
 return {ir,input:v.input.slice(),origin:o===null?null:{romSha256:o.romSha256,pcOffset:o.pcOffset,sourceOffset:o.sourceOffset,destAddress:o.destAddress}};
}
function validateLibrary(v){check(Array.isArray(v)&&v.length<=MAX_LIBRARY,'Лимит библиотеки 32 ядра');const a=v.map(validateEntry);check(new Set(a.map(k=>k.ir.name)).size===a.length,'Имена функций должны быть уникальны');return a;}
function saveEntry(p,v,index=-1){const a=validateLibrary(p.nativeKernels||[]),entry=validateEntry(v);check(index===-1||int(index,0,a.length-1),'Нет ядра');if(index===-1){a.push(entry);index=a.length-1;}else a[index]=entry;validateLibrary(a);p.nativeKernels=a;return index;}
function importEntry(text){check(typeof text==='string'&&text.length<=256000,'Слишком большой JSON ядра');const v=JSON.parse(text);check(v?.schema==='nes-vga-native-edit-v1','Требуется native_kernel.json');return validateEntry({ir:v.ir,input:v.input,origin:null});}
function fromCapture(ir,input,k,report){
 const v=validateIR(ir),comparison=compareIR(v,input,k);
 // Retain provenance only for the exact live observation; never trust JSON flags.
 const origin=comparison.verified?{romSha256:report.romSha256,pcOffset:k.pcOffset,sourceOffset:k.sourceOffset,destAddress:k.destAddress}:null;
 return validateEntry({ir:v,input,origin});
}
function encodeMap(tiles,kind='rle-cv0'){
 check(Array.isArray(tiles)&&int(tiles.length,1,MAX_OUTPUT)&&Array.from(tiles).every(n=>int(n,0,255)),'Неверные ID карты');
 if(kind==='copy')return tiles.slice();
 check(['rle-cv0','rle-cv','rle-vc'].includes(kind),'Неизвестный формат карты');
 const a=[];for(let i=0;i<tiles.length;){let n=1;while(i+n<tiles.length&&tiles[i+n]===tiles[i]&&n<255)n++;a.push(...(kind==='rle-vc'?[tiles[i],n]:[n,tiles[i]]));i+=n;}
 if(kind==='rle-cv0')a.push(0);return a;
}
function libraryHeader(entries){
 const a=validateLibrary(entries),body=['#pragma once','#include <stdint.h>','#include <stddef.h>','// Explicitly selected native kernels and data; no full ROM.','namespace NESVGA {'];
 for(const [i,e] of a.entries()){
  body.push('namespace kernel_'+i+' {',generateHeader(e.ir).split('\n').filter(l=>!l.startsWith('#')).join('\n'),inputHeader(e.ir,e.input).split('\n').filter(l=>!l.startsWith('#')).join('\n'),'}');
 }
 return [...body,'}',''].join('\n');
}
return {MAX_LIBRARY,MAX_OUTPUT,MAX_INPUT,makeIR,validateIR,parseIR,parseInput,formatInput,runIR,compareIR,generateHeader,inputHeader,validateEntry,validateLibrary,saveEntry,importEntry,fromCapture,encodeMap,libraryHeader};
});
