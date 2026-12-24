/* Single-chat navigation and settings; no separate service pages. */
(function(root){
"use strict";
const $=id=>document.getElementById(id), H=root.AidenHistory, doc=document.documentElement;
const tabs=["General","Conversation","Personal","Learning","Data","Developer","Images"];
let archive=false,menu=null,lastFocus=null,attachment=null,attachmentRead=0;
const isBusy=()=>typeof busy!=="undefined"&&busy;
const small=()=>typeof matchMedia==="function"&&matchMedia("(max-width:760px)").matches;
function sidebar(open){doc.dataset.sidebar=open?"open":"collapsed";$("sidebarShade").hidden=!open||!small();$("sidebarToggle").setAttribute("aria-expanded",String(open))}
$("sidebarToggle").onclick=()=>sidebar(small()?doc.dataset.sidebar!=="open":doc.dataset.sidebar==="collapsed");
$("sidebarClose").onclick=()=>sidebar(false);$("sidebarShade").onclick=()=>sidebar(false);
function closeMobile(){if(small())sidebar(false)}
function showPanel(name){
 for(const tab of tabs){$("panel"+tab).hidden=tab!==name;$("tab"+tab).setAttribute("aria-selected",String(tab===name))}
}
function openSettings(name="General"){
 if(isBusy()){notice("Finish the current request before changing settings.");return}
 lastFocus=document.activeElement;$("settingsOverlay").hidden=false;showPanel(name);$("settingsClose").focus();
}
function closeSettings(){$("settingsOverlay").hidden=true;lastFocus?.focus?.()}
$("settingsOpen").onclick=()=>openSettings();$("modelStatusButton").onclick=()=>openSettings("Conversation");$("settingsClose").onclick=closeSettings;
$("settingsOverlay").onclick=e=>{if(e.target===$("settingsOverlay"))closeSettings()};
for(const tab of tabs)$("tab"+tab).onclick=()=>showPanel(tab);
document.onkeydown=e=>{
 if(e.key==="Escape"){if(!$("settingsOverlay").hidden)closeSettings();else if(small()&&doc.dataset.sidebar==="open")sidebar(false)}
 if(e.key==="Tab"&&!$("settingsOverlay").hidden&&document.querySelectorAll){
  const focusable=Array.from($("settingsDialog").querySelectorAll?.("button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]")||[]).filter(x=>x.getClientRects?.().length);
  if(focusable.length){const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}
 }
};
try{const saved=localStorage.getItem("aiden-theme");doc.dataset.theme=["dark","light","system"].includes(saved)?saved:"dark"}catch{doc.dataset.theme="dark"}
$("themeChoice").value=doc.dataset.theme;$("themeChoice").onchange=e=>{const v=e.target.value;if(["dark","light","system"].includes(v)){doc.dataset.theme=v;try{localStorage.setItem("aiden-theme",v)}catch{}}};
function action(label,fn,cls=""){const b=document.createElement("button");b.type="button";b.textContent=label;b.className=cls;b.onclick=fn;return b}
function render(){
 const list=$("chatList"),all=H.list(),active=H.active(),q=($("chatSearch").value||"").trim().toLowerCase();
 $("chatTitle").textContent=all.find(c=>c.id===active)?.title||"New conversation";
 $("sideStorage").textContent=H.enabled()?"History saved on this device":"Session history · not saved";
 $("archiveView").textContent=archive?"All chats":"Archived";
 const rows=all.filter(c=>c.archived===archive&&(!q||c.title.toLowerCase().includes(q)||c.entries.some(e=>e.text.toLowerCase().includes(q)))).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updated.localeCompare(a.updated));
 list.replaceChildren();
 if(!rows.length){const el=document.createElement("div");el.className="empty-list";el.textContent=q?"No matching conversations.":archive?"No archived conversations.":"Your conversations will appear here.";list.append(el)}
 for(const c of rows){
  const wrap=document.createElement("div");wrap.className="chat-item-wrap";
  const row=document.createElement("div");row.className="chat-item"+(c.id===active?" active":"");
  const select=action((c.pinned?"• ":"")+c.title,async()=>{if(isBusy())return;menu=null;await root.AidenInterface.switchChat(c.id);closeMobile()},"chat-select");select.title=c.title;if(c.id===active)select.setAttribute("aria-current","true");
  const more=action("⋯",()=>{if(isBusy())return;menu=menu===c.id?null:c.id;render()},"chat-menu-button");more.setAttribute("aria-label","Manage "+c.title);more.setAttribute("aria-expanded",String(menu===c.id));
  row.append(select,more);wrap.append(row);
  if(menu===c.id){
   const box=document.createElement("div");box.className="chat-menu";
   const rename=action("Rename",()=>{const value=prompt("Conversation name",c.title);if(value?.trim()){menu=null;H.edit(c.id,{title:value.trim().slice(0,80)})}});
   box.append(rename,action(c.pinned?"Unpin":"Pin",()=>{menu=null;H.edit(c.id,{pinned:!c.pinned})}),action(c.archived?"Unarchive":"Archive",async()=>{menu=null;await H.edit(c.id,{archived:!c.archived});if(c.id===H.active()&&!c.archived)await root.AidenInterface.switchChat(null)}),action("Delete",async()=>{if(!confirm("Delete this conversation?"))return;menu=null;const wasActive=c.id===H.active();if(await H.remove(c.id)&&wasActive)await root.AidenInterface.resetView()},"delete-chat"));
   wrap.append(box);
  }
  list.append(wrap);
 }
}
$("searchChats").onclick=()=>{$("searchArea").hidden=!$("searchArea").hidden;if(!$("searchArea").hidden)$("chatSearch").focus();else{$("chatSearch").value="";render()}};
$("chatSearch").oninput=render;$("archiveView").onclick=()=>{archive=!archive;menu=null;render()};
function clearAttachment(){attachmentRead++;attachment=null;$("fileAttachment").value="";$("attachmentChip").hidden=true}
$("attachFile").onclick=()=>{if(!isBusy())$("fileAttachment").click()};$("removeAttachment").onclick=clearAttachment;
$("fileAttachment").onchange=async e=>{
 const f=e.target.files?.[0];clearAttachment();if(!f)return;
 const token=attachmentRead;
 if(f.size>65536||! /\.(txt|md|csv|json|js|py|html|css|xml|yaml|yml|log)$/i.test(f.name)){notice("Attach a supported text or code file up to 64 KB.");return}
 try{const text=await f.text();if(token!==attachmentRead)return;if(text.includes("\0"))throw Error("Binary files are not supported.");attachment={name:f.name.slice(0,120),text};$("attachmentName").textContent=attachment.name;$("attachmentChip").hidden=false}
 catch(e){notice(e.message||"Could not read attachment.")}
};
function takeAttachment(){const f=attachment;clearAttachment();return f}
function inspect(q,f){
 const lines=f.text.split(/\r?\n/),find=q.match(/^(?:find|search(?: for)?)\s+(.+)$/i);
 if(find){const term=find[1].trim().toLowerCase();const matches=lines.map((s,i)=>({s,i})).filter(x=>x.s.toLowerCase().includes(term));return {answer:f.name+" · "+matches.length+" matching lines\n"+matches.slice(0,12).map(x=>(x.i+1)+": "+x.s.slice(0,300)).join("\n")+(matches.length>12?"\n[First 12 matches shown.]":""),tool:"File · local search"}}
 if(/^(?:summarize|inspect|read|show|review|describe|what)/i.test(q))return {answer:"Local file inspection: "+f.name+"\n"+lines.length+" lines · "+f.text.length+" characters.\n\nFirst non-empty lines (extract, not a semantic summary):\n"+lines.filter(s=>s.trim()).slice(0,12).map(s=>s.slice(0,200)).join("\n"),tool:"File · local inspection"};
 return {answer:"I can inspect this text or code file, or search its lines. Ask “Inspect the file” or “Find [text]” with the file attached. I did not upload or execute it.",tool:"File · local inspection"};
}
root.AidenInterface={render,openSettings,closeSettings,closeMobile,clearAttachment,takeAttachment,inspect};
sidebar(!small());showPanel("General");
})(globalThis);
