/* Multi-conversation text history. Existing 5.x opt-in text migrates without loss. */
(function(root){
"use strict";
const $=id=>document.getElementById(id), MAX=60, LIMIT=30, MAX_TEXT=8000, SCHEMA="aiden-chats-v2";
const initial=()=>({schema:SCHEMA,enabled:false,active:null,chats:[]});
const date=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
const safeId=v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,80}$/.test(v);
const validURL=v=>typeof v==="string"&&/^https:\/\/en\.wikipedia\.org\/w\/index\.php\?oldid=[1-9][0-9]*$/.test(v);
function entries(v){
 if(!Array.isArray(v)||v.length>MAX)throw Error("Invalid saved conversation.");
 return v.map(e=>{
  if(!e||!["You","Aiden"].includes(e.who)||typeof e.text!=="string"||e.text.length>MAX_TEXT||!date(e.at)||!Array.isArray(e.sources)||e.sources.length>4)throw Error("Invalid conversation entry.");
  return {who:e.who,text:e.text,at:e.at,model:e.model===true,sources:e.sources.map(s=>{if(!s||typeof s.title!=="string"||s.title.length>220||!validURL(s.url))throw Error("Invalid source link.");return {title:s.title,url:s.url}})};
 });
}
const titleFor=t=>(String(t).replace(/\s+/g," ").trim().slice(0,80)||"New conversation");
function validate(v){
 if(!v||typeof v.enabled!=="boolean")throw Error("Invalid conversation store.");
 if(v.schema!==SCHEMA){
  if(v.schema!==undefined)throw Error("Unknown conversation format.");
  const old=entries(v.entries),now=new Date().toISOString();
  if(!v.enabled||!old.length)return {...initial(),enabled:v.enabled};
  return {schema:SCHEMA,enabled:true,active:"legacy",chats:[{id:"legacy",title:titleFor(old.find(x=>x.who==="You")?.text||"Previous conversation"),created:old[0].at||now,updated:old.at(-1).at||now,pinned:false,archived:false,entries:old}]};
 }
 if(!Array.isArray(v.chats)||v.chats.length>LIMIT||!(v.active===null||safeId(v.active)))throw Error("Invalid chat library.");
 const ids=new Set(),chats=v.chats.map(c=>{
  if(!c||!safeId(c.id)||ids.has(c.id)||typeof c.title!=="string"||!c.title.trim()||c.title.length>80||!date(c.created)||!date(c.updated)||typeof c.pinned!=="boolean"||typeof c.archived!=="boolean")throw Error("Invalid chat record.");
  ids.add(c.id);return {id:c.id,title:c.title,created:c.created,updated:c.updated,pinned:c.pinned,archived:c.archived,entries:entries(c.entries)};
 });
 return {schema:SCHEMA,enabled:v.enabled,active:ids.has(v.active)?v.active:null,chats};
}
const db=root.AidenDeviceStore.open("aiden-conversation-v1","conversation","recent",validate,initial);
let state=initial(),active=null,ready=false,storageOK=true,queue=Promise.resolve(),error="",onChange=()=>{},serial=0;
const get=()=>state.chats.find(c=>c.id===active);
function status(){
 $("historyToggle").checked=state.enabled;$("historyToggle").disabled=!ready||!storageOK;
 $("historyStatus").textContent=error||(!ready?"Opening conversations…":state.enabled?"Saved on this device · "+state.chats.length+" of "+LIMIT+" chats":"Session only · chats disappear on reload");
 $("historyClear").disabled=!ready||!state.chats.length;
 onChange();
}
function mutate(fn){
 queue=queue.then(async()=>{
  if(!ready)return false;
  try{
   if(state.enabled){
    const updated=await db.update(v=>{
     if(!v.enabled)throw Error("Saved history was disabled in another tab. Reload before saving.");
     return validate(fn(v));
    });state=updated;
   }else state=validate(fn(state));
   error="";status();return true;
  }catch(e){error=e.message||"Conversation storage failed.";status();notice(error);return false;}
 });
 return queue;
}
async function enable(on){
 await queue;if(!ready||!storageOK||on===state.enabled)return status();
 if(on&&!confirm("Save this session's conversations and future chat text in unencrypted storage on this device? Use only if permitted on shared or workplace browsers."))return status();
 try{
  if(on){
   const saved=await db.update(v=>{
    const all=[...v.chats,...state.chats.filter(c=>!v.chats.some(x=>x.id===c.id))];
    if(all.length>LIMIT)throw Error("Saved conversation limit reached. Delete a conversation before enabling history.");
    return {...initial(),enabled:true,chats:all,active};
   });state=saved;
  }else{
   await db.update(()=>initial());state={...state,enabled:false};
  }
  error="";
 }catch(e){error=e.message;notice(error)}
 status();
}
async function init(render,change=()=>{}){
 onChange=change;
 try{
  state=await db.read();active=state.active;ready=true;
 }catch(e){storageOK=false;ready=true;error="Device storage unavailable. Session history only."}
 status();if(get()?.entries.length)render(get().entries);
}
function id(){return "chat-"+Date.now().toString(36)+"-"+(++serial).toString(36)+"-"+Math.random().toString(36).slice(2,12)}
async function prepare(text){
 await queue;
 if(!ready){return false}
 if(active&&get())return true;
 const next=id(),now=new Date().toISOString();
 const ok=await mutate(v=>{
  if(v.chats.length>=LIMIT)throw Error("You have 30 conversations. Delete one before starting another.");
  return {...v,active:next,chats:[...v.chats,{id:next,title:titleFor(text),created:now,updated:now,pinned:false,archived:false,entries:[]}]};
 });
 if(ok){active=next;status()}return ok;
}
function record(who,text,rows=[],model=false){
 const target=active;if(!target)return Promise.resolve(false);
 const sources=rows.filter(r=>r.source?.kind==="wiki"&&validURL(r.source.url)).slice(0,4).map(r=>({title:String(r.source.title).slice(0,220),url:r.source.url}));
 const entry={who,text:String(text).slice(0,MAX_TEXT),at:new Date().toISOString(),sources,model};
 return mutate(v=>{
  if(!v.chats.some(c=>c.id===target))throw Error("This conversation was removed in another tab.");
  return {...v,chats:v.chats.map(c=>c.id===target?{...c,updated:entry.at,entries:[...c.entries,entry].slice(-MAX)}:c)};
 });
}
async function select(next){
 await queue;
 if(next!==null&&!state.chats.some(c=>c.id===next))return false;
 const ok=await mutate(v=>({...v,active:next}));
 if(ok){active=next;status()}return ok;
}
async function edit(id,changes){
 await queue;
 const ok=await mutate(v=>({...v,chats:v.chats.map(c=>c.id===id?{...c,...changes}:c)}));
 return ok;
}
async function remove(id){
 await queue;
 const ok=await mutate(v=>({...v,active:v.active===id?null:v.active,chats:v.chats.filter(c=>c.id!==id)}));
 if(ok&&active===id){active=null;status()}return ok;
}
async function clear(){
 const ok=await mutate(v=>({...v,active:null,chats:[]}));
 if(ok){active=null;status()}return ok;
}
$("historyToggle").onchange=e=>enable(e.target.checked);
$("historyClear").onclick=async()=>{if(confirm("Delete all conversations from this session and saved chat history? Knowledge, images, device notes and code projects are not deleted.")){if(await clear()){await root.AidenInterface?.resetView();notice("Conversations deleted.")}}};
root.AidenHistory={init,prepare,record,select,edit,remove,clear,flush:()=>queue,enabled:()=>state.enabled,active:()=>active,entries:()=>get()?.entries||[],list:()=>state.chats.map(c=>({id:c.id,title:c.title,pinned:c.pinned,archived:c.archived,updated:c.updated,entries:c.entries})),snapshot:async()=>{await queue;if(!state.enabled)return{enabled:false,entries:[]};const s=await db.read();return{enabled:s.enabled,entries:s.enabled?s.chats.flatMap(c=>c.entries).sort((a,b)=>a.at.localeCompare(b.at)).slice(-240):[]}}};
})(globalThis);
