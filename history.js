/* Explicit opt-in recent text conversation, device only. No images or executable artifacts. */
(function(root){
 "use strict";
 const S=root.AidenDeviceStore,$=id=>document.getElementById(id),MAX=60,MAX_TEXT=8000;
 function validate(v){
  if(!v||typeof v.enabled!=="boolean"||!Array.isArray(v.entries)||v.entries.length>MAX)throw Error("Invalid saved conversation.");
  return {enabled:v.enabled,entries:v.entries.map(e=>{
   if(!e||!["You","Aiden"].includes(e.who)||typeof e.text!=="string"||e.text.length>MAX_TEXT||!Number.isFinite(Date.parse(e.at))||!Array.isArray(e.sources)||e.sources.length>4)throw Error("Invalid conversation entry.");
   const sources=e.sources.map(s=>{if(!s||typeof s.title!=="string"||s.title.length>220||typeof s.url!=="string"||!/^https:\/\/en\.wikipedia\.org\/w\/index\.php\?oldid=[1-9][0-9]*$/.test(s.url))throw Error("Invalid saved source link.");return {title:s.title,url:s.url}});
   return {who:e.who,text:e.text,at:e.at,sources};
  })};
 }
 const db=S.open("aiden-conversation-v1","conversation","recent",validate,()=>({enabled:false,entries:[]}));
 let current={enabled:false,entries:[]},ready=false,queue=Promise.resolve(),error="";
 function status(){if($("historyToggle")){$("historyToggle").checked=current.enabled;$("historyToggle").disabled=!ready}if($("historyStatus"))$("historyStatus").textContent=error||(!ready?"Opening conversation history…":current.enabled?"Recent text saved on this device · "+current.entries.length+" messages":"Recent chat storage is off");if($("historyClear"))$("historyClear").disabled=!ready||!current.entries.length}
 function schedule(fn){queue=queue.then(async()=>{if(!ready)return;try{current=await db.update(fn);error=""}catch(e){error=e.message||"Conversation storage failed."}status()});return queue}
 async function enable(on){if(on&&!confirm("Keep recent chat text and public source links in unencrypted browser storage? Do not enable on a shared or workplace browser unless permitted. Images and source artifacts are stored separately."))return status();return schedule(v=>({enabled:on,entries:on?v.entries:[]}))}
 function record(who,text,rows=[]){if(!ready||!current.enabled)return Promise.resolve();const sources=rows.filter(r=>r.source?.kind==="wiki"&&/^https:\/\/en\.wikipedia\.org\/w\/index\.php\?oldid=[1-9][0-9]*$/.test(r.source.url)).slice(0,4).map(r=>({title:r.source.title,url:r.source.url}));const entry={who,text:String(text).slice(0,MAX_TEXT),at:new Date().toISOString(),sources};return schedule(v=>v.enabled?{enabled:true,entries:[...v.entries,entry].slice(-MAX)}:v)}
 function clear(){return schedule(v=>({enabled:v.enabled,entries:[]}))}
 async function init(render){try{current=await db.read();ready=true;status();if(current.enabled&&current.entries.length)render(current.entries)}catch(e){error=e.message||"Recent chat storage unavailable.";status()}}
 $("historyToggle").onchange=e=>enable(e.target.checked);
 $("historyClear").onclick=async()=>{if(confirm("Erase the saved recent chat text? Device notes, knowledge, images and programming checkpoints are retained.")){await clear();notice("Saved conversation cleared. Current screen is unchanged.")}};
 root.AidenHistory={init,record,flush:()=>queue,clear,enabled:()=>current.enabled};
})(globalThis);
