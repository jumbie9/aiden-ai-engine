/* Unified conversation, with deterministic request normalization and contextual follow-ups. */
const $=id=>document.getElementById(id),R=globalThis.AidenRequestRouter;
let busy=false,noticeTimer,lastContext=null;
function notice(text){$("notice").textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$("notice").textContent="",6500)}
async function api(){throw Error("This standalone edition has no server API.")}
function refresh(){$("provider").textContent=window.AidenBrowserChat?.label()||"Local tools"}
function bubble(who,text){document.querySelector(".welcome")?.remove();const b=document.createElement("div");b.className="bubble "+(who==="You"?"user":"assistant");const label=document.createElement("strong");label.textContent=who;b.append(label,document.createTextNode(text));$("messages").append(b);return b}
function scroll(){$("messages").scrollTop=$("messages").scrollHeight}
function speak(text){if(!$("speak").checked||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;try{speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(text.slice(0,3000)))}catch{}}
function result(r){
 const b=bubble("Aiden",r.answer);
 if(r.sources)AidenKnowledge.attach(b,r.sources);if(r.dev)AidenDeveloper.attach(b,r.dev);
 if(r.images)r.images.forEach((x,i)=>AidenGallery.attach(b,x,i+1,false));
 for(const a of r.artifacts||[]){if(a.kind==="browser_website"){AidenBrowserWorkspace.attach(b,a);const code=AidenBrowserWorkspace.html(a.spec);AidenDeveloper.draftButton(b,{language:"html",code});lastContext={kind:"website",spec:a.spec}}else if(a.kind==="browser_code"){AidenBrowserCode.attach(b,a);AidenDeveloper.draftButton(b,a);lastContext={kind:"code"}}}
 if(r.context)lastContext=r.context;
 else if(r.tool==="knowledge"&&(r.sources?.length||r.topic))lastContext={kind:"knowledge",sources:r.sources||[],topic:r.topic||r.sources?.[0]?.target.name};
 else if(r.tool==="developer")lastContext={kind:"developer"};
 if(r.tool){const label=document.createElement("small");label.className="tool-tag";label.textContent={knowledge:"Knowledge · saved sources",developer:"Developer · local workspace",gallery:"Device gallery",image:"Local image engine",memory:"Device memory",website:"Local website builder",code:"Local source drafting",chat:"Browser model · not independently verified",status:"Aiden · operational information"}[r.tool]||r.tool;b.append(label)}
 AidenHistory.record("Aiden",r.answer,r.sources||[]);speak(r.answer);return b
}
async function imageRoute(q,force){
 const neural=AidenVisionMini.request(q,force),explicitNeural=/\bneural\b/i.test(q)&&(/^(?:please )?(?:generate|create|render|make|produce|draw|paint|neural\s*:)/i.test(q)||force);
 const extracted=AidenBrowserImages.extract(q,force),isImage=extracted!==null||neural!==null&&neural!==undefined||explicitNeural;
 if(!isImage)return false;
 const procedural=/^(?:please )?(?:draw|sketch|paint)\b/i.test(q)||/\b(?:simple|cartoon) illustration\b/i.test(q);
 const spec=AidenVision2.parse(q)||((extracted!==null)?AidenVision2.parse(extracted):null);
 if(spec&&(!procedural||!AidenBrowserImages.scene(extracted||""))){
  const generated=await AidenVision2.generate(AidenVision2.parse(q)?q:extracted);const label="Vision 2 neural landscape · "+generated.nativeWidth+" × "+generated.nativeHeight+" native · seed "+generated.seed;
  const b=result({answer:"Here is your locally generated neural landscape.",tool:"image",context:{kind:"image",prompt:q,spec:generated.spec}});AidenGallery.attach(b,AidenGallery.setLast(q,generated,label));return true;
 }
 if(explicitNeural||neural!==null&&neural!==undefined){
  if(neural){const g=await AidenVisionMini.generate(neural);const b=result({answer:"Here is your Vision Mini neural illustration.",tool:"image",context:{kind:"image",prompt:q}});AidenGallery.attach(b,AidenGallery.setLast(q,g,"Vision Mini · 96 × 64 native · seed "+g.seed));return true}
  if(explicitNeural){result({answer:"Vision 2 supports tree, forest, mountains, sunset, lake, desert, ocean and city skyline, with day, dusk or night and clear/cloudy skies. Try a supported scene. It is not a general photorealistic model.",tool:"image"});return true}
 }
 const image=AidenBrowserImages.route(q,force,{available:false,provider:"none"});
 if(image?.mode==="browser_illustration"){const g={png:AidenBrowserImages.render(image.spec,image.prompt)};const b=result({answer:"Here is your locally drawn illustration.",tool:"image",context:{kind:"image",prompt:q}});AidenGallery.attach(b,AidenGallery.setLast(q,g,"Procedural illustration"));return true}
 result({answer:image?.answer||"Describe a supported image scene, such as a cloudy city skyline at night.",tool:"image"});return true
}
async function runTask(input,forceImage=false){
 const previous=lastContext,plan=forceImage?{text:input}:R.followup(input,previous);lastContext=null;
 if(plan.action==="message"){result({answer:plan.answer,tool:"status"});return;}
 if(plan.action==="website"){result({answer:"I updated the local website’s appearance. Here is the "+plan.spec.theme+" theme.",artifacts:[{kind:"browser_website",spec:plan.spec}],tool:"website"});return;}
 if(plan.action==="sources"){result({answer:plan.heading||"Here are the references from my previous response.",sources:plan.rows,tool:"knowledge",context:previous});return;}
 if(plan.action==="digest"){result({answer:R.digest(plan.rows),sources:plan.rows,tool:"knowledge",context:previous});return;}
 const q=plan.text;
 if(forceImage){await imageRoute(q,true);return}
 const memory=AidenBrowserWorkspace.route(q);
 if(memory?.freshness==="browser_memory"){result({...memory,tool:"memory"});return}
 const gallery=await AidenGallery.route(q);if(gallery){result({...gallery,...(previous?.kind==="image"&&/^save|^keep/i.test(q)?{context:previous}:{})});return}
 const knowledge=await AidenKnowledge.route(q);if(knowledge){result(knowledge);return}
 const developer=await AidenDeveloper.route(q);if(developer){result(developer);return}
 if(await imageRoute(q,false))return;
 if(/^(?:hello(?: aiden)?[, ]+introduce yourself|introduce yourself|what can you do|show (?:me )?your capabilities|what are your limitations|are you conscious)[?.!]*$/i.test(q)){
  result({answer:/conscious/i.test(q)?"I am software, not a conscious being. I can report my measured learning records and approved source checkpoints, but those are not evidence of subjective experience.":"I'm Aiden Aether 5.1. I can select local tools in this chat, search public encyclopedia references, learn across subject tracks, create supported images and websites, remember device notes, draft code and test changes. My browser text model is optional. No paid inference API is required.",tool:"status"});return}
 const work=await AidenBrowserCode.route(q,memory)||memory;
 if(work){result({...work,tool:work.freshness==="browser_memory"?"memory":work.freshness==="browser_website"?"website":"code"});return}
 if(window.AidenBrowserChat.ready()){const r=await window.AidenBrowserChat.reply(q);result({...r,tool:"chat"});return}
 // Offer a one-click research request without contacting a source until the user chooses it.
 const term=q.match(/^(?:what (?:is|are)|who (?:is|was)|tell me about|explain|how does)\s+(.+?)[?.!]*$/i)?.[1];
 let title=null;try{if(term)title=AidenPublicSearch.clean(term)}catch{}
 if(title){const b=result({answer:"I don't have an exact saved reference for that topic, and my text model is not loaded. I can search public encyclopedia references if you choose.",tool:"status",context:{kind:"knowledge",topic:title,sources:[]}});const line=document.createElement("div");line.className="context-actions";const button=document.createElement("button");button.type="button";button.className="quiet";button.textContent="Research "+title;button.onclick=()=>{if(busy)return;$("question").value="Research "+title;send()};line.append(button);b.append(line);return}
 result({answer:"I can use built-in engines without a model. Ask me to research a public topic, learn across all subjects, generate a supported image or build a website. Load Browser AI for general conversation and custom source code.",tool:"status"})
}
async function send(forceImage=false){
 const q=$("question").value.trim();if(!q||busy)return;busy=true;$("send").disabled=$("image").disabled=$("newChat").disabled=true;$("presence").textContent="Working…";$("question").value="";bubble("You",q);AidenHistory.record("You",q);scroll();
 try{
  const tasks=forceImage?[q]:R.split(q);
  for(let i=0;i<tasks.length;i++){
   if(i>0&&/^run (?:the )?(?:code )?tests$/i.test(tasks[i])&&lastContext?.kind!=="developer"){result({answer:"Save the generated source to the programming draft and add appropriate test cases before testing that code.",tool:"status"});break}
   if(i>0&&/^save (?:it|this image|the image)$/i.test(tasks[i])&&lastContext?.kind!=="image"){result({answer:"No new image was successfully generated in this request; I won't save an older image by mistake.",tool:"status"});break}
   $("presence").textContent=tasks.length>1?"Working on "+(i+1)+" of "+tasks.length+"…":"Working…";
   await runTask(tasks[i],forceImage);
  }
 }catch(e){lastContext=null;result({answer:e.message||"Could not complete this request.",tool:"status"})}
 finally{await AidenHistory.flush();busy=false;$("send").disabled=$("image").disabled=$("newChat").disabled=false;$("presence").textContent="Ready";scroll();$("question").focus();refresh()}
}
$("chatForm").onsubmit=e=>{e.preventDefault();send()};$("image").onclick=()=>send(true);
$("question").onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();$("chatForm").requestSubmit()}};
for(const button of document.querySelectorAll(".example"))button.onclick=()=>{$("question").value=button.dataset.prompt;$("question").focus()};
$("newChat").onclick=async()=>{if(busy||!confirm("Start a new conversation? The current view and recent saved chat text will be cleared. Device notes, knowledge, gallery and developer checkpoints are kept."))return;busy=true;$("send").disabled=$("image").disabled=$("newChat").disabled=true;try{lastContext=null;$("messages").replaceChildren();if(window.speechSynthesis)speechSynthesis.cancel();await AidenHistory.clear();await window.AidenBrowserChat.reset();notice("New chat started. Saved knowledge, images, notes and projects remain.")}finally{busy=false;$("send").disabled=$("image").disabled=$("newChat").disabled=false;refresh()}};
$("speak").onchange=()=>{if(!$("speak").checked&&window.speechSynthesis)speechSynthesis.cancel()};
AidenHistory.init(entries=>{for(const e of entries){const b=bubble(e.who,e.text);if(e.sources.length){const list=document.createElement("div");list.className="restored-message-links";for(const s of e.sources){const a=document.createElement("a");a.href=s.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=s.title;list.append(a)}b.append(list)}}notice("Recent chat text restored. Use saved knowledge, gallery or projects to retrieve earlier artifacts.");scroll()});
refresh();
