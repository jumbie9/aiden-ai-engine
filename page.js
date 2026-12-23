/* Unified Aiden entry point. Tools are routed before optional text inference. */
const $=id=>document.getElementById(id);
let busy=false,noticeTimer;
function notice(text){$("notice").textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$("notice").textContent="",6500)}
async function api(){throw Error("This standalone edition has no server API.")}
function refresh(){$("provider").textContent=window.AidenBrowserChat?.label()||"Local tools"}
function bubble(who,text){document.querySelector(".welcome")?.remove();const b=document.createElement("div");b.className="bubble "+(who==="You"?"user":"assistant");const label=document.createElement("strong");label.textContent=who;b.append(label,document.createTextNode(text));$("messages").append(b);return b}
function scroll(){$("messages").scrollTop=$("messages").scrollHeight}
function speak(text){if(!$("speak").checked||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;try{speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(text.slice(0,3000)))}catch{}}
function result(r){
 const b=bubble("Aiden",r.answer);if(r.sources)AidenKnowledge.attach(b,r.sources);if(r.dev)AidenDeveloper.attach(b,r.dev);
 if(r.images)r.images.forEach((x,i)=>AidenGallery.attach(b,x,i+1,false));
 for(const a of r.artifacts||[]){if(a.kind==="browser_website"){AidenBrowserWorkspace.attach(b,a);const code=AidenBrowserWorkspace.html(a.spec);AidenDeveloper.draftButton(b,{language:"html",code})}else if(a.kind==="browser_code"){AidenBrowserCode.attach(b,a);AidenDeveloper.draftButton(b,a)}}
 if(r.tool){const label=document.createElement("small");label.className="tool-tag";label.textContent={knowledge:"Knowledge · saved sources",developer:"Developer · local workspace",gallery:"Device gallery",image:"Local image engine",memory:"Device memory",website:"Local website builder",code:"Local source drafting",chat:"Browser model · not independently verified",status:"Aiden · operational information"}[r.tool]||r.tool;b.append(label)}
 speak(r.answer);return b
}
async function imageRoute(q,force){
 // Require an image intent, rather than treating ordinary discussion of a tree as a generation request.
 const neural=AidenVisionMini.request(q,force),explicitNeural=/\bneural\b/i.test(q)&&(/^(?:please )?(?:generate|create|render|make|produce|draw|paint|neural\s*:)/i.test(q)||force);
 const extracted=AidenBrowserImages.extract(q,force),isImage=extracted!==null||neural!==null&&neural!==undefined||explicitNeural;
 if(!isImage)return false;
 const procedural=/^(?:please )?(?:draw|sketch|paint)\b/i.test(q)||/\b(?:simple|cartoon) illustration\b/i.test(q);
 const spec=AidenVision2.parse(q)||((extracted!==null)?AidenVision2.parse(extracted):null);
 if(spec&&(!procedural||!AidenBrowserImages.scene(extracted||""))){
  const generated=await AidenVision2.generate(AidenVision2.parse(q)?q:extracted);const label="Vision 2 neural landscape · "+generated.nativeWidth+" × "+generated.nativeHeight+" native · seed "+generated.seed;
  const b=result({answer:"Here is your locally generated neural landscape.",tool:"image"});AidenGallery.attach(b,AidenGallery.setLast(q,generated,label));return true;
 }
 if(explicitNeural||neural!==null&&neural!==undefined){
  if(neural){const g=await AidenVisionMini.generate(neural);const b=result({answer:"Here is your Vision Mini neural illustration.",tool:"image"});AidenGallery.attach(b,AidenGallery.setLast(q,g,"Vision Mini · 96 × 64 native · seed "+g.seed));return true}
  if(explicitNeural){result({answer:"Vision 2 supports tree, forest, mountains, sunset, lake, desert, ocean and city skyline, with day, dusk or night and clear/cloudy skies. Try a supported scene. It is not a general photorealistic model.",tool:"image"});return true}
 }
 const image=AidenBrowserImages.route(q,force,{available:false,provider:"none"});
 if(image?.mode==="browser_illustration"){const g={png:AidenBrowserImages.render(image.spec,image.prompt)};const b=result({answer:"Here is your locally drawn illustration.",tool:"image"});AidenGallery.attach(b,AidenGallery.setLast(q,g,"Procedural illustration"));return true}
 result({answer:image?.answer||"Describe a supported image scene, such as a cloudy city skyline at night.",tool:"image"});return true
}
async function send(forceImage=false){
 const q=$("question").value.trim();if(!q||busy)return;busy=true;$("send").disabled=$("image").disabled=true;$("presence").textContent="Working…";$("question").value="";bubble("You",q);scroll();
 try{
  if(forceImage){await imageRoute(q,true);return}
  const gallery=await AidenGallery.route(q);if(gallery){result(gallery);return}
  const knowledge=await AidenKnowledge.route(q);if(knowledge){result(knowledge);return}
  const developer=await AidenDeveloper.route(q);if(developer){result(developer);return}
  if(await imageRoute(q,false))return;
  if(/^(?:hello(?: aiden)?[, ]+introduce yourself|introduce yourself|what can you do|show (?:me )?your capabilities|what are your limitations|are you conscious)[?.!]*$/i.test(q)){
   result({answer:/conscious/i.test(q)?"I am software, not a conscious being. I can report my measured learning records and approved source checkpoints, but those are not evidence of subjective experience.":"I'm Aiden Aether 5.0. I can select local tools from this chat: generate supported images, build static websites, retrieve and store public references, remember opted-in notes, propose code changes and run bounded tests. Load the optional browser model for general conversation and custom source drafting. No paid provider is required.",tool:"status"});return}
  const local=AidenBrowserWorkspace.route(q);
  const work=await AidenBrowserCode.route(q,local)||local;
  if(work){result({...work,tool:work.freshness==="browser_memory"?"memory":work.freshness==="browser_website"?"website":"code"});return}
  if(window.AidenBrowserChat.ready()){const r=await window.AidenBrowserChat.reply(q);result({...r,tool:"chat"});return}
  result({answer:"I can use the built-in engines now. Load Browser AI for general conversation or custom source code. Ask me to research a public article title for current reference retrieval, learn across all subjects, generate a supported scene, or build a website.",tool:"status"})
 }catch(e){result({answer:e.message||"Could not complete this request.",tool:"status"})}
 finally{busy=false;$("send").disabled=$("image").disabled=false;$("presence").textContent="Ready";scroll();$("question").focus();refresh()}
}
$("chatForm").onsubmit=e=>{e.preventDefault();send()};$("image").onclick=()=>send(true);
$("question").onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();$("chatForm").requestSubmit()}};
for(const button of document.querySelectorAll(".example"))button.onclick=()=>{$("question").value=button.dataset.prompt;$("question").focus()};
$("newChat").onclick=()=>{if(busy)return;$("messages").replaceChildren();if(window.speechSynthesis)speechSynthesis.cancel();notice("View cleared. Saved files, knowledge, notes, image gallery and loaded model context are retained.")};
$("speak").onchange=()=>{if(!$("speak").checked&&window.speechSynthesis)speechSynthesis.cancel()};
refresh();
