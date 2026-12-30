/* Explicit, per-tab browser AI mode. No automatic switch to cloud inference. */
(function(){
 const $=id=>document.getElementById(id), load=$("browserModelLoad"), server=$("browserModelServer"), status=$("browserModelStatus"), remember=$("browserModelRemember");
 if(!load||!server||!status||!remember)return;
 const choice=$("browserModelChoice");
 const standalone=document.documentElement?.dataset?.aidenStandalone==="true";
 const scriptUrl=document.currentScript?.src;
 const workerURL=scriptUrl?new URL('browser_engine_worker.js?v=5.9.0',scriptUrl).href:'/static/browser_engine_worker.js';
 const models={compact:new Set(["Qwen2.5-0.5B-Instruct-q4f16_1-MLC","Qwen2.5-0.5B-Instruct-q4f32_1-MLC"]),balanced:new Set(["Qwen2.5-1.5B-Instruct-q4f16_1-MLC","Qwen2.5-1.5B-Instruct-q4f32_1-MLC"])};
 let selected=false,ready=false,worker=null,pending=null,serial=0,model="",tier="compact";
 const modelLabel=()=>tier==="balanced"?"Qwen 1.5B":"Qwen 0.5B";
 function display(text){status.textContent=text;if(selected)$("provider").textContent="browser · "+(ready?modelLabel():"not ready");}
 function syncButtons(loading=false){
  if(choice)choice.disabled=loading||ready;
  load.disabled=loading||ready;server.hidden=!selected;server.disabled=loading;
  load.textContent=ready?"Browser AI ready":loading?"Loading browser AI…":selected?"Retry browser AI":"Use browser AI";
  remember.disabled=standalone||!selected||loading;
 }
 function cancelError(reason){const e=Error(reason);e.name="AbortError";return e}
 function destroy(reason="Browser engine stopped.",cancelled=false){
  const old=worker;worker=null;ready=false;model="";if(old)old.terminate();
  if(pending){const p=pending;pending=null;clearTimeout(p.timer);clearTimeout(p.stopTimer);p.reject(cancelled||p.cancelRequested?cancelError(reason):Error(reason));}
 }
 function call(type,payload={},timeout=180000,onDelta=null){
  return new Promise((resolve,reject)=>{
   if(!worker||pending){reject(Error("Browser engine is not available."));return;}
   const id=++serial;
   const timer=setTimeout(()=>{destroy("Browser model timed out.");},timeout);
   pending={id,resolve,reject,timer,type,onDelta,received:0,cancelRequested:false,stopTimer:null};
   try{worker.postMessage({id,type,...payload});}
   catch(e){destroy("Could not communicate with the browser engine.");}
  });
 }
 function handle(data){
  if(!pending||data?.id!==pending.id)return;
  if(data.type==="progress"){display(String(data.message||"Loading…").slice(0,400));return;}
  if(data.type==="delta"&&pending.type==="chat"&&data.model===model&&typeof data.delta==="string"){
   if(pending.cancelRequested)return;
   pending.received+=data.delta.length;
   if(pending.received>8000){destroy("Browser model exceeded response limit.");return}
   try{pending.onDelta?.(data.delta)}catch{}return;
  }
  const p=pending;pending=null;clearTimeout(p.timer);clearTimeout(p.stopTimer);
  if(data.type==="error"){p.reject(p.cancelRequested?cancelError("Generation stopped. Reload the model if needed."):Error(String(data.message||"Browser engine failed.").slice(0,400)));return;}
  if(p.type==="load"&&data.type==="ready"&&models[tier].has(data.model)){p.resolve(data);return;}
  if(p.type==="chat"&&data.type==="answer"&&data.model===model&&typeof data.answer==="string"&&(data.answer.trim()||data.stopped===true||p.cancelRequested)&&data.answer.length<=8000){p.resolve({...data,stopped:data.stopped===true||p.cancelRequested});return;}
  if(p.type==="reset"&&data.type==="reset"&&data.model===model){p.resolve(data);return;}
  if(p.type==="code"&&data.type==="code"&&data.model===model&&typeof data.answer==="string"&&data.answer.trim()&&data.answer.length<=12000){p.resolve(data);return;}
  p.reject(Error("Invalid response from the browser engine."));
 }
 load.onclick=async()=>{
  if(typeof busy!=="undefined"&&busy)return;
  if(ready||pending)return;
  tier=choice?.value==="balanced"?"balanced":"compact";
  if(!confirm("Load "+modelLabel()+" on this device? First download may be hundreds of MB or more; the larger model needs considerably more memory. Continue only if workplace policy permits this. Browser prompts are not sent to a paid AI provider."))return;
  selected=true;if(!standalone)globalThis.AidenHosted?.selectDevice();syncButtons(true);display("Checking browser inference…");
  try{
   if(!window.isSecureContext||!window.Worker)throw Error("Browser AI needs a secure page and worker support.");
   destroy();const active=new Worker(workerURL,{type:"module"});worker=active;
   active.onmessage=e=>{if(worker===active)handle(e.data);};
   active.onerror=()=>{if(worker===active){destroy("Browser worker stopped or was blocked.");display(standalone?"Browser engine stopped or was blocked. Retry loading the model.":"Browser engine stopped or was blocked. Retry or explicitly switch to server AI.");syncButtons();}};
   const result=await call("load",{tier},900000);
   ready=true;model=result.model;await reset(globalThis.AidenHistory?.entries()||[]);if(!ready)return;display(standalone?"Startup inference passed. Browser chat, local websites and illustrations are ready.":"Startup inference passed. Browser chat, local websites and illustrations are ready. Your own image engine can be used with confirmation.");
  }catch(e){destroy();display("Browser AI unavailable: "+e.message+(standalone?" Retry loading the model.":" Retry or explicitly switch to server AI."));}
  finally{syncButtons();}
 };
 server.onclick=()=>{
  if(typeof busy!=="undefined"&&busy)return;
  destroy();selected=false;remember.checked=false;syncButtons();display(standalone?"Browser model stopped. Local tools remain available.":"Server chat selected. Browser conversation context was cleared.");
  if(!standalone)globalThis.AidenHosted?.selectServer();if(typeof refresh==="function")refresh();
 };
 async function reply(question,onDelta=null,references=[]){
  if(!selected||!ready)throw Error("Browser model is not ready. Retry loading or explicitly switch to server AI.");
  if(question.length>800)throw Error("Browser test prompts are limited to 800 characters.");
  syncButtons(true);
  try{
   const memory=references.length?"":globalThis.AidenBrowserWorkspace?.context(question)||"";
   const result=await call("chat",{question,memory,references},180000,onDelta);
   const response={answer:result.answer,sources:[],research_errors:[],mode:"browser_chat",freshness:"browser_unverified",tone:"neutral",stopped:!!result.stopped,finish:result.finish||"unknown",review:result.review};
   if(!standalone&&remember.checked&&!result.stopped){
    try{const saved=await api("browser-chat/record",{question,answer:result.answer,model,finish:["stop","length"].includes(result.finish)?result.finish:"unknown"},10000);response.chat_id=saved.chat_id;if(!response.review)response.review=saved.review;}
    catch(e){notice("Browser reply generated, but history was not saved: "+e.message);}
   }
   display(result.stopped?"Generation stopped. Browser AI remains loaded.":"Browser AI ready. No cloud inference fallback was used.");
   return response;
  }catch(e){destroy();if(e.name==="AbortError"){display("Generation stopped. Reload Browser AI to continue.");throw e}display("Browser engine failed: "+e.message+" Reload the model before chatting again.");throw Error("Browser AI failed: "+e.message+" No cloud fallback was used.");}
  finally{syncButtons();}
 }
 async function generateCode(question,language){
  if(!selected||!ready)throw Error("Load Browser AI before drafting custom source code.");
  if(question.length>800)throw Error("Code requests must be at most 800 characters.");
  syncButtons(true);
  try{const result=await call("code",{question,language},300000);display("Code draft generated locally. No cloud fallback.");return result;}
  catch(e){destroy();if(e.name==="AbortError"){display("Code drafting stopped. Reload Browser AI to continue.");throw e}display("Browser engine failed: "+e.message+" Reload the model.");throw Error("Code generation failed: "+e.message+" No cloud fallback was used.");}
  finally{syncButtons();}
 }
 async function reset(entries=[]){if(!ready)return true;const turns=[];for(let i=1;i<entries.length;i++){const u=entries[i-1],a=entries[i];if(u.who==="You"&&a.who==="Aiden"&&a.model&&u.text.length<=800&&a.text.length<=4000)turns.push({role:"user",content:u.text},{role:"assistant",content:a.text})}try{await call("reset",{turns:turns.slice(-8)},10000);return true}catch(e){destroy();display("Browser model stopped because its conversation could not be reset. Load it again.");syncButtons();return false}}
 function cancelable(){return !!pending&&["chat","code"].includes(pending.type)&&!pending.cancelRequested}
 function interrupt(){
  if(!cancelable())return false;
  if(pending.type==="code"){destroy("Code drafting stopped. Reload the model to continue.",true);return true}
  pending.cancelRequested=true;try{worker.postMessage({id:pending.id,type:"stop"})}catch{destroy("Generation stopped.",true);return true}
  pending.stopTimer=setTimeout(()=>destroy("Generation stopped. Reload the model to continue.",true),8000);
  return true;
 }
 window.AidenBrowserChat={referenceSlots:()=>tier==="balanced"?2:1,reset,cancelable,interrupt,active:()=>selected,ready:()=>ready,label:()=>selected?"browser · "+(ready?modelLabel():"not ready"):null,reply,generateCode};
 syncButtons();
})();
