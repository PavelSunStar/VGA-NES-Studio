import {sha256} from './runtime-analysis.mjs?v=0.8.0';
import NES from '../vendor/jsnes/src/nes.js';
import Controller from '../vendor/jsnes/src/controller.js';
import mappers from '../vendor/jsnes/src/mappers/index.js';
import {DebugSession,addr} from './nes-debugger.mjs?v=0.8.0';
import {mountDebugger} from './debugger-ui.mjs?v=0.8.0';
export const supportedMappers=Object.keys(mappers).map(Number);
export const buttons=Controller;
export function createCore(bytes,options={}){
  if(!(bytes instanceof Uint8Array)||bytes.length<16||bytes.length>64*1024*1024||bytes[0]!==78||bytes[1]!==69||bytes[2]!==83||bytes[3]!==26)throw Error('Некорректная NES ROM');
  const nes=new NES(options);
  nes.loadROM(bytes.slice());
  return nes;
}
export function rgba(frame,target){
  for(let i=0,j=0;i<frame.length;i++,j+=4){const c=frame[i];target[j]=c&255;target[j+1]=(c>>>8)&255;target[j+2]=(c>>>16)&255;target[j+3]=255;}
  return target;
}
const keys={KeyX:0,KeyZ:1,ShiftRight:2,Enter:3,ArrowUp:4,ArrowDown:5,ArrowLeft:6,ArrowRight:7};
const STEP=1000/60.098;
export function mount({getSource}){
  const $=id=>document.getElementById(id),canvas=$('nesScreen'),ctx=canvas.getContext('2d',{alpha:false});
  const debugCanvas=$('debugScreen'),debugCtx=debugCanvas.getContext('2d',{alpha:false});
  const pixels=ctx.createImageData(256,240);ctx.imageSmoothingEnabled=false;
  let core=null,debug=null,debugUI=null,loadedMeta=null,running=false,visible=false,raf=0,previous=0,acc=0,frames=0,loaded=null,held=new Set(),pressed=new Set(),audio=null,gain=null,sources=new Set(),nextAudio=0,left=[],right=[],lastReport=0,reportFrames=0,audioFailed=false;
  let apuRecorder=null,lastApu=null;
  function apuControls(){
    $('previewApuRecord').disabled=!getSource($('previewSource').value)?.bytes||!!apuRecorder;
    $('previewApuStop').disabled=!apuRecorder&&!lastApu;
    $('previewApuStatus').textContent=apuRecorder?'REC · '+apuRecorder.frames+' кадров · '+apuRecorder.events.length+' записей':lastApu?'Запись готова · '+lastApu.events.length+' событий · '+lastApu.reason:'APU: запись ещё не начата.';
  }
  function finishApu(reason='manual'){if(apuRecorder){apuRecorder.stop(reason);lastApu=apuRecorder.report();apuRecorder=null;}apuControls();}
  function clearApu(){if(apuRecorder)apuRecorder.stop('reset');apuRecorder=null;lastApu=null;}
  function sampleApu(){if(apuRecorder){apuRecorder.frame();if(apuRecorder.reason!==null)finishApu(apuRecorder.reason);}}
  function recordApu(){
    if(!core||loaded!==$('previewSource').value)load();
    if(apuRecorder)return;
    lastApu=null;apuRecorder=new window.NESMusic.Recorder(core,{...loadedMeta,mapper:core.rom.mapperType,startFrame:debug.frameCount});
    play();apuControls();
  }
  function message(s,bad=false){$('previewStatus').textContent=s;$('previewStatus').classList.toggle('error',bad);}
  function controls(){
    const source=getSource($('previewSource').value),available=!!source?.bytes;
    $('previewPlay').disabled=!available||running;$('previewLoad').disabled=!available;$('previewPause').disabled=!running;
    $('previewStep').disabled=!available||running;$('previewReset').disabled=!core;$('previewShot').disabled=!core||frames===0;
    $('previewRom').textContent=source?.name||'Нет ROM';$('previewMapper').textContent=source?.rom?'Mapper '+source.rom.mapper+' · '+(supportedMappers.includes(source.rom.mapper)?'поддерживается ядром':'не поддерживается'):'—';
    $('previewFrames').textContent=String(frames);
    if(!running)$('previewFps').textContent='—';audioState();apuControls();debugUI?.render();
  }
  function silence(){for(const s of sources){try{s.stop();}catch{}}sources.clear();nextAudio=0;left=[];right=[];}
  function release(){held.clear();if(core)for(const b of pressed)core.buttonUp(1,b);pressed.clear();}
  function pause(note){running=false;cancelAnimationFrame(raf);raf=0;release();silence();controls();if(note)message(note);}
  function clear(){ctx.fillStyle=debugCtx.fillStyle='#080c12';ctx.fillRect(0,0,256,240);debugCtx.fillRect(0,0,256,240);pixels.data.fill(0);}
  function invalidate(note='ROM изменена. Загрузите выбранную копию заново.'){pause();clearApu();core=null;debug=null;loadedMeta=null;loaded=null;frames=0;clear();debugUI?.sessionChanged();controls();message(note);}
  function volume(){if(gain)gain.gain.value=$('previewMute').checked?0:Number($('previewVolume').value)/100*.65;}
  function audioState(){
    const C=window.AudioContext||window.webkitAudioContext, muted=$('previewMute').checked;
    $('previewUnlockAudio').hidden=muted||!C||audio?.state==='running';
    $('previewAudioState').textContent=muted?'Звук выключен.':!C?'Web Audio недоступен.':audio?.state==='running'?'Звук активен.':audioFailed?'Не удалось включить звук. Попробуйте ещё раз.':'Нажмите «Включить звук», если браузер заблокировал аудио.';
  }
  // A file picker / dynamic import may lose the browser's activation. Never block video on resume().
  async function enableAudio(){
    if($('previewMute').checked)return;
    try{const C=window.AudioContext||window.webkitAudioContext;if(!C){audioState();return;}
      if(!audio){audio=new C();gain=audio.createGain();gain.connect(audio.destination);volume();audio.onstatechange=audioState;}
      audioFailed=false;audioState();
      if(audio.state!=='running')await audio.resume();
      audioState();
    }catch{audioFailed=true;audioState();}
  }
  function playAudio(){
    if(!audio||audio.state!=='running'||!running||!left.length||$('previewMute').checked){left=[];right=[];return;}
    const now=audio.currentTime;if(nextAudio-now>.18){left=[];right=[];return;}
    const buffer=audio.createBuffer(2,left.length,core?.opts.sampleRate||audio.sampleRate);buffer.copyToChannel(Float32Array.from(left),0);buffer.copyToChannel(Float32Array.from(right),1);
    const node=audio.createBufferSource();node.buffer=buffer;node.connect(gain);node.onended=()=>sources.delete(node);sources.add(node);
    nextAudio=Math.max(nextAudio,now+.035);node.start(nextAudio);nextAudio+=buffer.duration;left=[];right=[];
  }
  function load(){
    pause();clearApu();core=null;debug=null;loadedMeta=null;loaded=null;frames=0;clear();debugUI?.sessionChanged();
    const source=getSource($('previewSource').value);
    if(!source?.bytes)throw Error('Сначала откройте ROM.');
    if(!supportedMappers.includes(source.rom.mapper))throw Error('JSNES не поддерживает mapper '+source.rom.mapper+'.');
    if((source.bytes[7]&3)!==0)throw Error('Поддерживается стандартная NES/Famicom, не VS/PlayChoice.');
    core=createCore(source.bytes,{sampleRate:audio?.sampleRate||48000,onFrame:f=>{rgba(f,pixels.data);ctx.putImageData(pixels,0,0);if(debugUI?.isOpen())debugCtx.putImageData(pixels,0,0);},onAudioSample:(l,r)=>{if(running){left.push(l);right.push(r);}}});
    loaded=$('previewSource').value;loadedMeta={romName:source.name,source:loaded,romBytes:source.bytes.length};debug=new DebugSession(core,{opcodes:window.NESAnalyzer?.OPCODES||{}});debugUI?.sessionChanged();controls();message('ROM загружена · нажмите Play или +1 кадр. NTSC ~60 Гц.');
  }
  function syncInput(){
    const next=new Set(held);
    const pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected&&p.mapping==='standard');
    if(pad){const map={0:0,1:1,8:2,9:3,12:4,13:5,14:6,15:7};
      for(const [i,b] of Object.entries(map))if(pad.buttons[i]?.pressed)next.add(b);
      if(pad.axes[0]<-.5)next.add(6);if(pad.axes[0]>.5)next.add(7);if(pad.axes[1]<-.5)next.add(4);if(pad.axes[1]>.5)next.add(5);}
    for(const b of pressed)if(!next.has(b))core.buttonUp(1,b);
    for(const b of next)if(!pressed.has(b))core.buttonDown(1,b);
    pressed=next;
  }
  function frame(){
    syncInput();const result=debug.runFrame();frames=debug.frameCount;if(result.completed)sampleApu();else if(apuRecorder?.reason)finishApu(apuRecorder.reason);
    if(result.breakpoint!==undefined){pause('Breakpoint · '+addr(result.breakpoint));return false;}
    if(result.budget){pause('Превышен лимит инструкций кадра.');return false;}
    playAudio();return result.completed;
  }
  function stepInstruction(){
    if(running)return;if(!core)load();debug.setEnabled(true);syncInput();const before=frames;debug.step();frames=debug.frameCount;if(frames>before)sampleApu();else if(apuRecorder?.reason)finishApu(apuRecorder.reason);release();silence();controls();message('Одна инструкция выполнена · '+addr(core.cpu.REG_PC));
  }
  function tick(now){
    if(!running)return;
    try{
      if(!previous)previous=now;acc+=Math.min(100,now-previous);previous=now;let n=0;
      while(running&&acc>=STEP&&n<3){frame();acc-=STEP;n++;}
      if(acc>=STEP)acc%=STEP;
      if(running&&now-lastReport>=250){$('previewFps').textContent=lastReport?((frames-reportFrames)*1000/(now-lastReport)).toFixed(1):'…';$('previewFrames').textContent=String(frames);$('previewShot').disabled=!frames;reportFrames=frames;lastReport=now;apuControls();debugUI?.render();}
      if(running)raf=requestAnimationFrame(tick);
    }catch(e){pause();message('Ошибка эмуляции: '+e.message+' · перезагрузите ROM.',true);}
  }
  function play(){
    if(!visible)return;
    // Request audio with the current gesture, but allow gameplay even if resume() stays pending.
    void enableAudio();
    if(running)return;
    if(!core||loaded!==$('previewSource').value)load();debug.resume();
    running=true;previous=0;acc=STEP;lastReport=0;reportFrames=frames;controls();message('Запущено · NTSC · JSNES 3.1.0');(debugUI?.isOpen()?debugCanvas:canvas).focus({preventScroll:true});raf=requestAnimationFrame(tick);
  }
  const safe=fn=>async(...args)=>{try{await fn(...args);}catch(e){pause();message(e.message,true);}};
  const start=safe(source=>{
    if(source!=='original'&&source!=='working')throw Error('Неизвестный источник ROM.');
    if($('previewSource').value!==source){$('previewSource').value=source;invalidate('Выбрана другая копия ROM.');}
    play();
  });
  $('previewApuRecord').onclick=safe(recordApu);
  $('previewLoad').onclick=safe(load);$('previewPlay').onclick=safe(play);$('previewPause').onclick=()=>pause('Пауза');
  $('previewReset').onclick=safe(()=>{const was=running;load();if(was)return play();});
  $('previewStep').onclick=safe(()=>{if(!core)load();debug.resume();const completed=frame();release();controls();if(completed)message('Один кадр выполнен · пауза');});
  $('previewSource').onchange=()=>invalidate('Выбрана другая копия ROM. Нажмите Play.');
  $('previewUnlockAudio').onclick=()=>{void enableAudio();};
  $('previewMute').onchange=()=>{volume();if($('previewMute').checked)silence();else if(running)void enableAudio();audioState();};$('previewVolume').oninput=volume;
  $('previewScale').onchange=()=>{canvas.style.width=$('previewScale').value==='fit'?'100%':256*Number($('previewScale').value)+'px';};
  $('previewShot').onclick=()=>canvas.toBlob(blob=>{if(!blob)return;const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='nes-frame-'+frames+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);},'image/png');
  function typing(e){return /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target?.tagName)||e.target?.isContentEditable;}
  window.addEventListener('keydown',e=>{if(!visible||!running||typing(e)||!(e.code in keys))return;e.preventDefault();held.add(keys[e.code]);});
  window.addEventListener('keyup',e=>{if(e.code in keys){held.delete(keys[e.code]);if(visible&&running&&!typing(e))e.preventDefault();}});
  window.addEventListener('blur',()=>release());
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)pause('Пауза · вкладка не активна');});
  debugUI=mountDebugger({getSession:()=>debug,getMeta:()=>loadedMeta||{},step:stepInstruction,play,pause:()=>pause('Пауза'),isRunning:()=>running,onToggle:opened=>{if(opened){if(frames)debugCtx.putImageData(pixels,0,0);else debugCtx.fillRect(0,0,256,240);}}});
  clear();controls();
  return {start,startApuCapture:safe(recordApu),getApuCapture(){pause('Пауза · запись APU');finishApu();if(!lastApu)throw Error('Сначала начните запись APU в NES Preview.');return lastApu;},getGraphicsSnapshot(){
    if(!core||!debug||!debug.frameCount)throw Error('Сначала запустите ROM и выполните хотя бы один кадр.');
    pause('Пауза · снимок PPU');return window.NESGraphics.capture(core.ppu,{...loadedMeta,frame:debug.frameCount,partialFrame:!!debug.frameOpen,mapper:core.rom.mapperType});
  },async getRuntimeReport(){if(!debug||!debug.instructions)throw Error("Сначала запишите инструкции в Debugger Pro.");pause();const data=debug.report(loadedMeta);data.romSha256=await sha256(core.romData);return data;},show(){visible=true;debugUI.setVisible(true);controls();},hide(){visible=false;debugUI.setVisible(false);if(running)pause('Пауза · переключение редактора');if(apuRecorder)finishApu('editor-switch');},invalidate,workingChanged(){if(loaded==='working')invalidate();},pause};
}
