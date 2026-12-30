/* Private portrait animation and browser speech. No image or voice upload API. */
(() => {
 "use strict";
 const g=globalThis, $=id=>document.getElementById(id), KEY="aether-private-avatar";
 const read=(k,fallback)=>{try{return localStorage.getItem(k)??fallback}catch{return fallback}};
 const save=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}};
 const state={speaking:false,word:"",started:0,changed:0};
 let portrait=null, view=null, ctx=null, photoVersion=0, frame=0, lastBlink=0, blinkAt=0;
 let mouth=0, reduced=false;
 try{reduced=!!g.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches}catch{}
 const now=()=>g.performance?.now?.()??Date.now();
 const supportedPhoto=data=>typeof data==="string"&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data);
 function status(text){$("avatarVoiceStatus").textContent=text}
 function avatarState(active,word=""){
  if(active&&!state.speaking)state.started=now();
  state.speaking=active;state.word=word;state.changed=now();
  $("avatarStage").dataset.speaking=String(active);
  if(!active)mouth=0;
  if(!active)draw(now());
 }
 function setWord(word){state.word=word;state.changed=now()}
 function draw(t){
  if(!ctx||!portrait||!view)return;
  const n=512;
  ctx.clearRect(0,0,n,n);ctx.drawImage(portrait,0,0,n,n);
  // A bounded, tapered local warp of the original mouth. The portrait is unchanged at rest.
  const dt=t-state.changed, voiced=state.word.toLowerCase(), shape=/[ou]/.test(voiced)?0.72:/[aeiy]/.test(voiced)?1:0.84;
  const phase=state.speaking?(Math.sin((t-state.started)/66)*.5+.5):0;
  const target=state.speaking?Math.max(.10,phase)*shape*(dt<180?1:.82):0;
  mouth=state.speaking?mouth*.55+target*.45:0;
  if(mouth>.02){
   const x0=227,x1=301,top=289,bottom=340;
   for(let x=x0;x<x1;x+=2){
    const u=(x+1-x0)/(x1-x0),taper=Math.pow(Math.sin(Math.PI*u),1.4);
    const seam=311-6*Math.pow(u*2-1,2),gap=mouth*taper*12;
    const upper=seam-gap*.42,lower=seam+gap*.58;
    ctx.fillStyle="#351d20";ctx.fillRect(x,upper,2,lower-upper);
    ctx.drawImage(portrait,x,top,2,seam-top,x,top,2,upper-top);
    ctx.drawImage(portrait,x,seam,2,bottom-seam,x,lower,2,bottom-lower);
   }
  }
  // Natural periodic blinks: compress only the original local eye texture.
  if(!reduced){
   if(!blinkAt)blinkAt=t+3500;
   if(t>=blinkAt&&t-blinkAt<180){
    const close=Math.sin(Math.PI*(t-blinkAt)/180);
    for(const cx of [218,303]){
     const x=cx-21,y=211,w=42,h=22,mid=y+h/2,sh=Math.max(2,h*(1-close));
     ctx.drawImage(portrait,x,y-10,w,10,x,y-10,w,10+(h-sh)/2);
     ctx.drawImage(portrait,x,y,w,h,x,mid-sh/2,w,sh);
     ctx.drawImage(portrait,x,y+h,w,10,x,mid+sh/2,w,10+(h-sh)/2);
    }
   }else if(t-blinkAt>=180){lastBlink=t;blinkAt=lastBlink+3800+Math.random()*2300}
  }
 }
 function animate(t){frame=0;if(!portrait||!ctx||!view)return;if(!document.hidden&&!$("avatarStage").hidden)draw(t);schedule()}
 function schedule(){if(!frame&&typeof g.requestAnimationFrame==="function"&&portrait&&ctx)frame=g.requestAnimationFrame(animate)}
 function showPhoto(data){
  const generation=++photoVersion;
  if(!supportedPhoto(data)){portrait=null;if(frame)g.cancelAnimationFrame?.(frame);frame=0;$("avatarCanvas").hidden=true;$("avatarFallback").hidden=false;$("avatarPhotoStatus").textContent="Choose your portrait to personalize Aiden.";return}
  if(typeof g.Image!=="function")return;
  const img=new Image();
  img.onload=()=>{
   if(generation!==photoVersion)return;
   const c=document.createElement("canvas");c.width=c.height=512;
   const p=c.getContext("2d"),size=Math.min(img.naturalWidth,img.naturalHeight);
   if(!p||!size)return;
   p.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,512,512);
   portrait=c;view=$("avatarCanvas");ctx=view.getContext("2d");if(!ctx)return;
   view.hidden=false;$("avatarFallback").hidden=true;
   $("avatarPhotoStatus").textContent="Your portrait stays in this browser.";
   draw(now());schedule();
  };
  img.onerror=()=>{if(generation===photoVersion){$("avatarPhotoStatus").textContent="The stored portrait could not be read. Please choose it again."}};
  img.src=data;
 }
 async function importPhoto(file){
  if(!file)return;
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>16*1024*1024)throw Error("Choose a PNG, JPEG or WebP image under 16 MB.");
  const url=URL.createObjectURL(file);
  try{
   const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error("Could not read that image."));img.src=url});
   const c=document.createElement("canvas");c.width=c.height=512;
   const size=Math.min(img.naturalWidth,img.naturalHeight);if(!size)throw Error("Empty image.");
   c.getContext("2d").drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,512,512);
   const data=c.toDataURL("image/jpeg",.94);const stored=save(KEY,data);showPhoto(data);
   if(!stored)status("Portrait loaded for this session; browser storage is unavailable.");
  }finally{URL.revokeObjectURL(url)}
 }

 // The browser does not expose phonemes/audio samples for SpeechSynthesis.
 // Actual start/end/boundary events control approximate mouth movement and word reveal.
 const synth=()=>g.speechSynthesis||g.window?.speechSynthesis;
 const Utterance=()=>g.SpeechSynthesisUtterance||g.window?.SpeechSynthesisUtterance;
 const available=()=>!!(synth()&&Utterance());
 let active=null,queue=[],timer=null,serial=0,lastText="",lastOptions={};
 const clear=()=>{if(timer!==null){clearTimeout(timer);timer=null}};
 function chunks(text){
  const out=[];let i=0;
  while(i<text.length){
   let j=Math.min(text.length,i+180);
   if(j<text.length){const part=text.slice(i,j),m=[...part.matchAll(/\s+/g)].at(-1);if(m&&m.index>55)j=i+m.index+m[0].length;else if(/[\uD800-\uDBFF]/.test(text[j-1]))j--}
   out.push({text:text.slice(i,j),offset:i,end:j});i=j;
  }return out;
 }
 function setButtons(){if($("avatarReplay"))$("avatarReplay").disabled=!lastText;if($("avatarStop"))$("avatarStop").disabled=!active&&!queue.length}
 function finish(message,advance=true){
  clear();const job=active;active=null;serial++;avatarState(false);
  if(job)job.options.onComplete?.();
  status(message);setButtons();if(advance)next();
 }
 function stop(message="Voice stopped."){
  const jobs=[...queue];queue=[];finish(message,false);
  try{synth()?.cancel()}catch{}
  for(const j of jobs)j.options.onComplete?.();
 }
 function next(){
  if(active||!queue.length)return;
  active=queue.shift();active.index=0;active.progress=0;setButtons();playChunk();
 }
 function playChunk(){
  const job=active;if(!job)return;
  const s=synth(),U=Utterance(),part=job.parts[job.index];
  if(!part){finish("Ready");return}
  if(!s||!U){finish("Speech unavailable in this browser.");return}
  let voices=[];try{voices=s.getVoices?.()||[]}catch{}
  const lang=document.documentElement?.lang||"en",locals=voices.filter(v=>v.localService===true);
  const voice=locals.find(v=>v.lang?.toLowerCase().startsWith(lang.slice(0,2).toLowerCase()))||locals.find(v=>v.default)||locals[0];
  if(job.options.localOnly&&!voice){finish("No local browser voice available. Enable an on-device system voice.");return}
  const token=++serial;let started=false;
  const valid=()=>active===job&&token===serial;
  const progress=n=>{job.progress=Math.max(job.progress,Math.min(job.text.length,n));job.options.onProgress?.(job.text.slice(0,job.progress))};
  const fail=message=>{if(!valid())return;finish(message,false);try{s.cancel()}catch{}next()};
  const watchdog=ms=>{clear();timer=setTimeout(()=>fail("Voice did not finish. Reply is shown; select Replay voice to retry."),ms)};
  try{
   const u=new U(part.text);if(voice)u.voice=voice;u.lang=voice?.lang||lang;u.rate=1;
   u.onstart=()=>{if(!valid())return;started=true;avatarState(true);status("Speaking");watchdog(Math.max(15000,part.text.length*300))};
   u.onboundary=e=>{if(!valid()||!started||!Number.isFinite(e.charIndex))return;const index=Math.max(0,Math.min(part.text.length,e.charIndex));progress(part.offset+index);setWord(part.text.slice(index).match(/^\S+/)?.[0]||"");watchdog(Math.max(15000,part.text.length*300))};
   u.onend=()=>{if(!valid())return;clear();avatarState(false);progress(part.end);job.index++;playChunk()};
   u.onerror=e=>fail(e.error==="not-allowed"?"Voice needs a browser gesture. Select Replay voice.":"Voice unavailable or interrupted. Reply is shown.");
   status("Starting voice…");watchdog(12000);s.speak(u);
  }catch{fail("Speech unavailable. Reply is shown.")}
 }
 function speak(text,options={}){
  text=String(text||"");if(!text.trim()){options.onComplete?.();return}
  lastText=text;lastOptions={localOnly:options.localOnly};setButtons();
  if(!available()){options.onComplete?.();status("Speech unavailable in this browser.");return}
  queue.push({text,options,parts:chunks(text)});next();
 }
 function replay(){if(!lastText)return;stop();speak(lastText,lastOptions)}
 function enabled(){return !!$("speak")?.checked&&available()}
 function sync(){return enabled()&&!!$("avatarSync")?.checked}
 function init(options={}){
  try{synth()?.getVoices?.()}catch{}
  $("speak").checked=read("aiden-speak","true")==="true";
  $("avatarSync").checked=read("aiden-avatar-sync","true")==="true";
  $("avatarSync").onchange=()=>save("aiden-avatar-sync",String($("avatarSync").checked));
  $("speak").onchange=()=>{save("aiden-speak",String($("speak").checked));$("avatarMute").textContent=$("speak").checked?"Mute voice":"Enable voice";if(!$("speak").checked)stop("Voice muted.")};
  $("avatarMute").textContent=$("speak").checked?"Mute voice":"Enable voice";
  $("avatarMute").onclick=()=>{$("speak").checked=!$("speak").checked;$("speak").onchange()};
  $("avatarReplay").onclick=replay;$("avatarStop").onclick=()=>stop();
  $("avatarTest").onclick=()=>{stop();speak("Hello. I am Aiden Aether. My voice and avatar are ready.",{localOnly:options.localOnly?.()??(document.documentElement?.dataset?.aidenStandalone!=="false")})};
  $("avatarChoose").onclick=()=>$("avatarUpload").click();
  $("avatarUpload").onchange=async()=>{try{await importPhoto($("avatarUpload").files?.[0])}catch(e){$("avatarPhotoStatus").textContent=e.message}finally{$("avatarUpload").value=""}};
  $("avatarRemove").onclick=()=>{try{localStorage.removeItem(KEY);showPhoto(null)}catch{$("avatarPhotoStatus").textContent="Could not remove browser storage."}};
  const compact=read("aiden-avatar-compact","false")==="true";
  function collapse(v){$("avatarStage").dataset.compact=String(v);$("avatarCollapse").textContent=v?"Expand avatar":"Minimize";$("avatarCollapse").setAttribute("aria-expanded",String(!v));save("aiden-avatar-compact",String(v))}
  collapse(compact);$("avatarCollapse").onclick=()=>collapse($("avatarStage").dataset.compact!=="true");
  showPhoto(read(KEY,null));setButtons();
 }
 g.AidenVoice={init,speak,stop,enabled,sync,available,replay,chunks};
 g.AidenAvatar={showPhoto,state,draw};
})();
