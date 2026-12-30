/* Unified conversation, with deterministic request normalization and contextual follow-ups. */
const $=id=>document.getElementById(id),R=globalThis.AidenRequestRouter;
let busy=false,noticeTimer,lastContext=null,activeCancel=null,stopRequested=false,activeQuestion="",lastReviewable=null,afterSend=null;
function notice(text){$("notice").textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$("notice").textContent="",6500)}
const hosted=document.documentElement?.dataset?.aidenStandalone==="false";
let executionMode=hosted?"server":"device",serverProvider="";
async function api(path,data,timeout=180000){
 if(!hosted)throw Error("This standalone edition has no server API.");
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{const r=await fetch("/api/"+path,{credentials:"same-origin",signal:controller.signal,...(data===undefined?{}:{method:"POST",headers:{"Content-Type":"application/json","X-Nexora-Request":"1"},body:JSON.stringify(data)})});const j=await r.json();if(!r.ok)throw Error(typeof j.detail==="string"?j.detail:"Server request failed ("+r.status+").");return j}finally{clearTimeout(timer)}
}
function setMode(mode){executionMode=mode;if($("serverMode"))$("serverMode").value=mode;refresh()}
globalThis.AidenHosted={selectDevice:()=>{if(hosted)setMode("device")},selectServer:()=>{if(hosted)setMode("server")}};
if(hosted){
 $("hostedInfo").hidden=false;$("serverModeRow").hidden=false;$("serverModeStatus").hidden=false;
 $("serverMode").value="server";$("serverMode").onchange=()=>{if(busy){$("serverMode").value=executionMode;return}setMode($("serverMode").value)};
 $("browserModelRemember").hidden=false;
 $("serverLearning").hidden=false;
 let discoveryActive=false,gapActive=false,auditActive=false,lookupActive=false;
 async function qualityProgress(){
  const [g,a]=await Promise.all([api("knowledge-gaps"),api("answer-audit")]);
  gapActive=g.configured;auditActive=a.configured;lookupActive=!!g.lookup_configured;
  $("gapStatus").textContent=g.tested+" / "+g.total+" samples tested · "+g.failed+" failed · "+g.daily_used+"/"+g.daily_limit+" model calls today. Next public topic: "+(g.next_research_topic||"regular discovery");
  $("gapDomains").replaceChildren();for(const [name,v] of Object.entries(g.domains)){const p=document.createElement("p");p.textContent=name+": "+v.passed+" passed, "+v.failed+" failed, "+v.untested+" untested, "+v.unavailable+" unavailable";$("gapDomains").append(p)}
  $("gapLookupToggle").textContent=lookupActive?"Disable automatic gap lookup":"Enable automatic gap lookup";
  $("gapToggle").textContent=gapActive?"Pause automatic model probes":"Enable automatic model probes";
  $("auditStatus").textContent=(a.enabled?"Second-pass review active":"Second-pass review off")+" · "+a.daily_used+"/"+a.daily_limit+" additional calls today. Exact arithmetic checks remain available.";
  $("auditToggle").textContent=auditActive?"Disable second-pass review":"Enable second-pass review";
 }
 async function qualityAction(fn){try{await fn();await qualityProgress()}catch(e){$("gapStatus").textContent=e.message}}
 $("gapToggle").onclick=()=>{if(!gapActive&&!confirm("Enable up to four automatically selected fixed-answer model probes each day? Your configured provider may charge. No private chat data is used."))return;return qualityAction(()=>api("knowledge-gaps/configure",{enabled:!gapActive}))};
 $("gapLookupToggle").onclick=()=>{if(!lookupActive&&!confirm("Allow up to four public curriculum-topic lookups per day when measured weaknesses match a question? Auto search policy must be selected. No private chat text will be sent."))return;return qualityAction(()=>api("knowledge-gaps/lookup",{enabled:!lookupActive}))};
 $("gapRun").onclick=async()=>{if(!confirm("Run one fixed-answer probe using your configured server model? Provider charges may apply."))return;const b=$("gapRun");b.disabled=true;try{await qualityAction(()=>api("knowledge-gaps/run",{},180000))}finally{b.disabled=false}};
 $("auditToggle").onclick=()=>{if(!auditActive&&!confirm("Enable up to eight additional reviews per day with your configured server model? Each review reuses the current question, draft and selected source excerpts and may incur charges."))return;return qualityAction(()=>api("answer-audit/configure",{enabled:!auditActive}))};

 async function learningProgress(){const [d,c]=await Promise.all([api("discovery"),api("cognition")]);discoveryActive=d.configured;$("serverLearningToggle").textContent=d.configured?"Pause server discovery":"Enable server discovery";$("serverLearningStatus").textContent="Discovery "+(d.enabled?"active":"paused or disabled")+" · "+(d.counts?.learned||0)+" researched topics · "+(c.response_reviews?.reviewed||0)+" reviewed responses · "+(c.response_reviews?.needs_attention||0)+" flagged for attention."}
 async function learningAction(fn){try{await fn();await learningProgress()}catch(e){$("serverLearningStatus").textContent=e.message}}
 $("serverLearningRefresh").onclick=()=>learningAction(qualityProgress);
 $("serverLearningToggle").onclick=()=>learningAction(()=>api("discovery/configure",{enabled:!discoveryActive}));
 $("serverLearningRun").onclick=async()=>{if(!confirm("Run one public-source discovery cycle on your server?"))return;const button=$("serverLearningRun");button.disabled=true;try{await learningAction(()=>api("discovery/run",{},180000))}finally{button.disabled=false}};

 const label=document.createElement("label");label.htmlFor="browserModelRemember";label.textContent="Save browser replies and review results to server history";$("browserModelRemember").parentElement?.append(label);
 api("status").then(s=>{serverProvider=s.provider+" · "+(s.model||"tools only");$("serverModeStatus").textContent="Server: "+serverProvider+" · "+s.deployment.version+". Server history is shared across chats; device conversations are stored separately. ";refresh()}).catch(e=>{$("serverModeStatus").textContent="Server status unavailable: "+e.message});
}
async function serverReply(q){
 stage("Requesting server response…");
 const r=await api("chat",{question:q},330000);
 const b=result({answer:r.answer||"No written response returned.",tool:"chat",server:true,outcome:"response",review:r.review,audit:r.audit});
 for(const x of r.sources||[]){try{const u=new URL(x.url);if(u.protocol!=="https:"||u.username||u.password)continue;const a=document.createElement("a");a.href=u.href;a.target="_blank";a.rel="noopener noreferrer";a.textContent=x.title+" — "+(x.publisher||"source");const line=document.createElement("p");line.append(a);b.append(line)}catch{}}
 for(const a of r.artifacts||[]){if(!/^\/api\/artifacts\/[a-f0-9]{32}\.(pdf|docx|md|txt)$/.test(a.url))continue;const link=document.createElement("a");link.href=a.url;link.textContent="Download "+a.name;b.append(link)}
 if(r.research_errors?.length||r.workflow_errors?.length){const p=document.createElement("p");p.textContent=[...(r.research_errors||[]),...(r.workflow_errors||[])].join("; ");b.append(p)}
 if(r.image_prompt&&r.image_backend?.available){
  const cloud=["openrouter","cloudflare"].includes(r.image_backend.provider);
  if(!cloud||confirm("Generate through "+r.image_backend.provider+"? Your prompt will be sent to this provider and charges may apply.")){
   try{stage("Generating image on the server…");const job=await api("image",{question:r.image_prompt,confirm_cloud:cloud});if(!/^[a-zA-Z0-9_-]{1,80}$/.test(job.id))throw Error("Invalid image job.");
    let url="";for(let i=0;i<180;i++){const j=await api("studio/job/"+job.id);if(j.status==="failed")throw Error(j.error||"Image generation failed.");if(j.status==="done"){url=j.result?.url||"";break}await new Promise(resolve=>setTimeout(resolve,2000))}
    if(!/^\/api\/images\/[a-f0-9]{32}\.png$/.test(url))throw Error("Image not ready or returned an unsupported URL. Check the server gallery.");
    const image=document.createElement("img");image.src=url;image.alt="Generated image";image.className="server-image";b.append(image);const a=document.createElement("a");a.href=url;a.textContent="Open generated image";b.append(a);
   }catch(e){const p=document.createElement("p");p.textContent=e.message;b.append(p)}
  }else notice("Image generation cancelled.");
 }
 if(r.weather){const a=document.createElement("a");a.href="/classic";a.textContent="Open server console for detailed weather controls";b.append(a)}
}
function refresh(){$("provider").textContent=hosted&&executionMode==="server"?"Server · "+(serverProvider||"configured model"):window.AidenBrowserChat?.label()||"Local tools"}
function bubble(who,text){document.querySelector(".welcome")?.remove();const b=document.createElement("div");b.className="bubble "+(who==="You"?"user":"assistant");const label=document.createElement("strong");label.textContent=who;const body=document.createElement("div");body.className="message-body";body.textContent=text;b.messageBody=body;b.append(label,body);$("messages").append(b);return b}
function stage(text,cancel=null){$("presence").textContent=text;activeCancel=cancel;const stop=$("stopGeneration");stop.hidden=!cancel;stop.disabled=!cancel||stopRequested}
function editPrompt(text){if(busy)return;$("question").value=text;$("question").focus();notice("Edit the prompt, then send it as a new message. Earlier results are unchanged.")}
function userBubble(text){const b=bubble("You",text);AidenMessageUI.userActions(b,text,editPrompt);return b}
function beginStream(){const b=bubble("Aiden","");b.className+=" streaming";b.setAttribute("aria-busy","true");return b}
function scroll(){$("messages").scrollTop=$("messages").scrollHeight}
function speak(text,b,formatted){
 if(!AidenVoice.enabled())return;
 const sync=AidenVoice.sync()&&!!b;
 const done=()=>{if(!sync)return;b.messageBody.textContent=text;if(formatted)AidenMessageUI.format(b.messageBody,text);scroll()};
 if(sync)b.messageBody.textContent="";
 AidenVoice.speak(text,{localOnly:executionMode==="device",onProgress:part=>{if(sync){b.messageBody.textContent=part;scroll()}},onComplete:done});
}
function result(r,reuse=null,retry=null){
 lastReviewable=(r.outcome!=="error"&&r.outcome!=="stopped"&&(r.tool==="chat"||r.tool==="knowledge"||r.correctionRecall)&&AidenCorrections.eligible(activeQuestion))?activeQuestion:null;
 const b=reuse||bubble("Aiden",r.answer);b.className="bubble assistant";b.setAttribute("aria-busy","false");b.messageBody.textContent=r.answer;
 if(r.tool==="chat"){b.messageBody.className="message-body formatted";AidenMessageUI.format(b.messageBody,r.answer)}
 if(r.sources)AidenKnowledge.attach(b,r.sources);if(r.dev)AidenDeveloper.attach(b,r.dev);
 if(r.images)r.images.forEach((x,i)=>AidenGallery.attach(b,x,i+1,false));if(r.imageItem)AidenGallery.attach(b,r.imageItem);
 for(const a of r.artifacts||[]){if(a.kind==="browser_website"){AidenBrowserWorkspace.attach(b,a);const code=AidenBrowserWorkspace.html(a.spec);AidenDeveloper.draftButton(b,{language:"html",code});lastContext={kind:"website",spec:a.spec}}else if(a.kind==="browser_code"){AidenBrowserCode.attach(b,a);AidenDeveloper.draftButton(b,a);lastContext={kind:"code"}}}
 if(r.context)lastContext=r.context;
 else if(r.tool==="knowledge"&&(r.sources?.length||r.topic))lastContext={kind:"knowledge",sources:r.sources||[],topic:r.topic||r.sources?.[0]?.target.name};
 else if(r.tool==="developer")lastContext={kind:"developer"};
 if(r.audit&&r.audit.status!=="not_requested"){const p=document.createElement("small");p.className="tool-tag";p.textContent="Second-pass model review: "+r.audit.status.replaceAll("_"," ")+" (not independent verification).";b.append(p)}
 if(r.review?.flags?.length){const p=document.createElement("small");p.className="tool-tag";p.textContent="Response review: "+r.review.flags.join(", ").replaceAll("_"," ")+" — not a factual verification.";b.append(p)}
 if(r.tool){const label=document.createElement("small");label.className="tool-tag";label.textContent={knowledge:"Knowledge · saved sources",developer:"Developer · local workspace",gallery:"Device gallery",image:"Local image engine",memory:"Device memory",website:"Local website builder",code:"Local source drafting",chat:r.server?"Server · configured provider or tool":r.sources?.length?"Browser model · supplied saved excerpts, not independently verified":"Browser model · not independently verified",status:"Aiden · operational information",self:"Measured operational self-model",calculation:"Local calculation"}[r.tool]||r.tool;b.append(label)}
 AidenHistory.record("Aiden",r.answer,r.sources||[],!r.server&&r.tool==="chat"&&r.outcome==="response");AidenSelfModel.record(r.tool||"status",r.outcome||"response");const correctQuestion=lastReviewable;AidenMessageUI.assistantActions(b,r.answer,{retry,rate:v=>AidenSelfModel.rate(v),correct:correctQuestion?()=>{if(busy)return;$("question").value="Teach me: "+correctQuestion+" => ";$("question").focus();notice("Add your corrected answer, then send. You will be asked to confirm memory storage.")}:null});if(r.outcome!=="stopped")speak(r.answer,b,r.tool==="chat");return b
}
async function imageRoute(q,force){
 const neural=AidenVisionMini.request(q,force),explicitNeural=/\bneural\b/i.test(q)&&(/^(?:please )?(?:generate|create|render|make|produce|draw|paint|neural\s*:)/i.test(q)||force);
 const extracted=AidenBrowserImages.extract(q,force),isImage=extracted!==null||neural!==null&&neural!==undefined||explicitNeural;
 if(!isImage)return false;stage("Generating a local image…");
 const procedural=/^(?:please )?(?:draw|sketch|paint)\b/i.test(q)||/\b(?:simple|cartoon) illustration\b/i.test(q);
 const spec=AidenVision2.parse(q)||((extracted!==null)?AidenVision2.parse(extracted):null);
 if(spec&&(!procedural||!AidenBrowserImages.scene(extracted||""))){
  const generated=await AidenVision2.generate(AidenVision2.parse(q)?q:extracted);const label="Vision 2 neural landscape · "+generated.nativeWidth+" × "+generated.nativeHeight+" native · seed "+generated.seed;
  result({answer:"Here is your locally generated neural landscape.",tool:"image",context:{kind:"image",prompt:q,spec:generated.spec},imageItem:AidenGallery.setLast(q,generated,label)});return true;
 }
 if(explicitNeural||neural!==null&&neural!==undefined){
  if(neural){const g=await AidenVisionMini.generate(neural);result({answer:"Here is your Vision Mini neural illustration.",tool:"image",context:{kind:"image",prompt:q},imageItem:AidenGallery.setLast(q,g,"Vision Mini · 96 × 64 native · seed "+g.seed)});return true}
  if(explicitNeural){result({answer:"Vision 2 supports tree, forest, mountains, sunset, lake, desert, ocean and city skyline, with day, dusk or night and clear/cloudy skies. Try a supported scene. It is not a general photorealistic model.",tool:"image"});return true}
 }
 const image=AidenBrowserImages.route(q,force,{available:false,provider:"none"});
 if(image?.mode==="browser_illustration"){const g={png:AidenBrowserImages.render(image.spec,image.prompt)};result({answer:"Here is your locally drawn illustration.",tool:"image",context:{kind:"image",prompt:q},imageItem:AidenGallery.setLast(q,g,"Procedural illustration")});return true}
 result({answer:image?.answer||"Describe a supported image scene, such as a cloudy city skyline at night.",tool:"image"});return true
}
async function chatReply(q,grounded=null){
 const rows=grounded?grounded.rows.slice(0,AidenBrowserChat.referenceSlots()):[],refs=AidenGroundingCore.payload(rows,AidenBrowserChat.referenceSlots());
 const review=rows.length?AidenEvidenceCore.compare(rows,grounded.topic):null;
 stage(rows.length?"Generating a local reply with saved evidence…":"Generating a local reply…","model");let partial="",streamed=null;
 try{
  const r=await AidenBrowserChat.reply(q,delta=>{if(!streamed)streamed=beginStream();partial+=delta;streamed.messageBody.className="message-body formatted";if(!AidenVoice.sync())AidenMessageUI.format(streamed.messageBody,partial);scroll()},refs);
  const text=r.stopped?(r.answer||partial||"")+(r.answer||partial?"\n\n[Generation stopped; partial reply.]":"Generation stopped before text was produced."):r.answer+(r.finish==="length"?"\n\n[Response reached the local generation limit. Ask me to continue or elaborate on a specific point.]":"");
  result({...r,answer:text,tool:"chat",outcome:r.stopped?"stopped":"response",...(rows.length?{sources:rows,topic:grounded.topic,context:review.context}: {})},streamed,()=>{if(busy)return;$("question").value=grounded?"Reason using saved knowledge: "+grounded.topic:q;send()});
 }catch(e){
  const stopped=e.name==="AbortError"||stopRequested;
  const text=(partial?partial+"\n\n":"")+(stopped?"[Generation stopped; reply may be incomplete.]":(partial?"[Incomplete reply] ":"")+e.message);
  if(review&&!stopped)result({...review,answer:text+"\n\nSaved evidence fallback (not a completed model answer):\n"+review.answer,outcome:"error"},streamed);
  else result({answer:text,tool:"chat",outcome:stopped?"stopped":"error"},streamed,()=>{if(busy)return;$("question").value=q;send()});
 }
}
async function groundedReply(g){
 if(!g.rows.length||!AidenBrowserChat.ready()||g.question.length>800){result(AidenEvidenceCore.compare(g.rows,g.topic,Date.now(),"answer"));return}
 await chatReply(g.question,g);
}
async function runTask(input,forceImage=false){
 const previous=lastContext,previousReviewable=lastReviewable,plan=forceImage?{text:input}:R.followup(input,previous);lastContext=null;lastReviewable=null;activeQuestion=plan.text||input;stage("Selecting an available capability…");
 if(plan.action==="message"){result({answer:plan.answer,tool:"status"});return;}
 if(plan.action==="website"){result({answer:"I updated the local website’s appearance. Here is the "+plan.spec.theme+" theme.",artifacts:[{kind:"browser_website",spec:plan.spec}],tool:"website"});return;}
 if(plan.action==="sources"){result({answer:plan.heading||"Here are the references from my previous response.",sources:plan.rows,tool:"knowledge",context:previous});return;}
 if(plan.action==="digest"){result({answer:R.digest(plan.rows),sources:plan.rows,tool:"knowledge",context:previous});return;}
 const q=plan.text;
 if(/^(?:open|show) (?:the )?(?:settings|preferences)[.!?]*$/i.test(q)){result({answer:"Opening Settings. You can manage the model, memory, learning and data here.",tool:"status"});afterSend=()=>AidenInterface.openSettings();return}
 if(/^(?:load|enable|start) (?:the )?browser (?:AI|model)[.!?]*$/i.test(q)){result({answer:"Opening the model settings. Choose Load browser AI to confirm the optional model download.",tool:"status"});afterSend=()=>AidenInterface.openSettings("Conversation");return}
 if(hosted&&executionMode==="server"&&!forceImage){await serverReply(q);return}
 const combined=!forceImage&&q.match(/^research (.+?) (?:and then|and) (?:review|assess|compare) (?:the )?(?:sources|evidence|references)[.!?]*$/i);
 if(combined){
  stage("Retrieving requested public references…","knowledge");
  const found=await AidenKnowledge.publicSearch(combined[1]);
  if(!found.sources?.length||found.outcome||stopRequested){result(found);return}
  stage("Checking the provenance and limitations of retrieved references…");
  const reviewed=AidenEvidenceCore.compare(found.sources,found.topic||combined[1]);
  result({...reviewed,answer:found.answer+"\n\n"+reviewed.answer});return
 }
 if(forceImage){await imageRoute(q,true);return}
 const task=await AidenTasks.route(q);if(task){result(task);return}
 const challenge=await AidenChallenges.route(q);if(challenge){result(challenge);return}
 const graph=await AidenGraph.route(q);if(graph){result(graph);return}
 const remembered=await AidenRecall.route(q);if(remembered){result(remembered);return}
 const goals=await AidenGoals.route(q);if(goals){result(goals);return}
 const correction=await AidenCorrections.route(q,previousReviewable);if(correction){result(correction);return}
 const adaptive=await AidenAdaptive.route(q);if(adaptive){result(adaptive);return}
 const explicitGround=await AidenGrounding.select(q,previous,true);if(explicitGround){await groundedReply(explicitGround);return}
 const evidence=await AidenEvidence.route(q,previous);if(evidence){result(evidence);return}
 const self=await AidenSelfModel.route(q);if(self){result(self);return}
 const memory=AidenBrowserWorkspace.route(q);
 if(memory?.freshness==="browser_memory"){result({...memory,tool:"memory"});return}
 const calculated=AidenReasoning.route(q);if(calculated){result(calculated);return}
 const recalled=await AidenCorrections.recall(q);if(recalled){result(recalled);return}
 const gallery=await AidenGallery.route(q);if(gallery){result({...gallery,...(previous?.kind==="image"&&/^save|^keep/i.test(q)?{context:previous}:{})});return}
 const research=/^(?:learn|study|research|find |look up |retrieve |search (?:the )?(?:web|internet|wikipedia)|search for|run (?:a |one )?(?:learning|study) round)/i.test(q);
 const knowledge=(stage(research?"Retrieving or scheduling public references…":"Checking saved knowledge…",research?"knowledge":null),await AidenKnowledge.route(q));if(knowledge){result(knowledge);return}
 stage("Checking programming and creation tools…");
 const developer=await AidenDeveloper.route(q);if(developer){result(developer);return}
 if(await imageRoute(q,false))return;
 const lang=AidenBrowserCode.language(q,memory);if(lang&&AidenBrowserChat.ready())stage("Drafting source with the local text model…","model");
 const work=await AidenBrowserCode.route(q,memory)||memory;
 if(work){result({...work,tool:work.freshness==="browser_memory"?"memory":work.freshness==="browser_website"?"website":"code"});return}
 const grounded=await AidenGrounding.select(q,previous);
 if(grounded){await groundedReply(grounded);return}
 if(window.AidenBrowserChat.ready()){await chatReply(q);return}
 // Offer a one-click research request without contacting a source until the user chooses it.
 const term=q.match(/^(?:what (?:is|are)|who (?:is|was)|tell me about|explain|how does)\s+(.+?)[?.!]*$/i)?.[1];
 let title=null;try{if(term)title=AidenPublicSearch.clean(term)}catch{}
 if(title){const b=result({answer:"I don't have an exact saved reference for that topic, and my text model is not loaded. I can search public encyclopedia references if you choose.",tool:"status",context:{kind:"knowledge",topic:title,sources:[]}});const line=document.createElement("div");line.className="context-actions";const button=document.createElement("button");button.type="button";button.className="quiet";button.textContent="Research "+title;button.onclick=()=>{if(busy)return;$("question").value="Research "+title;send()};line.append(button);b.append(line);return}
 result({answer:"I can use built-in engines without a model. Ask me to research a public topic, learn across all subjects, generate a supported image or build a website. Load Browser AI for general conversation and custom source code.",tool:"status"})
}
async function send(forceImage=false){
 const q=$("question").value.trim();if(!q||busy)return;AidenVoice.stop("Ready");busy=true;stopRequested=false;$("send").disabled=$("image").disabled=$("newChat").disabled=true;stage("Working…");afterSend=null;
 try{
  if(!await AidenHistory.prepare(q)){notice("Could not open a conversation. Check history settings.");return}
  const file=AidenInterface.takeAttachment();$("question").value="";
  const visible=file?q+"\n[Attached: "+file.name+"]":q;userBubble(visible);AidenHistory.record("You",visible);scroll();
  if(file){activeQuestion=q;lastContext=null;result(AidenInterface.inspect(q,file));return}

  const tasks=forceImage||hosted&&executionMode==="server"?[q]:R.split(q);
  for(let i=0;i<tasks.length;i++){
   if(i>0&&/^run (?:the )?(?:code )?tests$/i.test(tasks[i])&&lastContext?.kind!=="developer"){result({answer:"Save the generated source to the programming draft and add appropriate test cases before testing that code.",tool:"status"});break}
   if(i>0&&/^save (?:it|this image|the image)$/i.test(tasks[i])&&lastContext?.kind!=="image"){result({answer:"No new image was successfully generated in this request; I won't save an older image by mistake.",tool:"status"});break}
   stage(tasks.length>1?"Working on "+(i+1)+" of "+tasks.length+"…":"Working…");
   await runTask(tasks[i],forceImage);if(stopRequested)break;
  }
 }catch(e){lastContext=null;const stopped=e.name==="AbortError"||stopRequested;result({answer:e.message||"Could not complete this request.",tool:"status",outcome:stopped?"stopped":"error"})}
 finally{await AidenHistory.flush();await AidenSelfModel.flush();busy=false;$("send").disabled=$("image").disabled=$("newChat").disabled=false;stage("Ready");scroll();$("question").focus();refresh();const action=afterSend;afterSend=null;action?.()}
}
$("stopGeneration").onclick=()=>{if(!busy||stopRequested)return;let ok=false;if(activeCancel==="model")ok=AidenBrowserChat.interrupt();else if(activeCancel==="knowledge")ok=AidenKnowledge.cancelCurrent();if(ok){stopRequested=true;stage("Stopping the active operation…");}else notice("No interruptible operation is currently active.")};
$("chatForm").onsubmit=e=>{e.preventDefault();send()};$("image").onclick=()=>send(true);
$("question").onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();$("chatForm").requestSubmit()}};
for(const button of document.querySelectorAll(".example"))button.onclick=()=>{$("question").value=button.dataset.prompt;$("question").focus()};
function renderConversation(entries){
 $("messages").replaceChildren();
 for(const e of entries){const b=e.who==="You"?userBubble(e.text):bubble(e.who,e.text);if(e.who==="Aiden"){if(e.model){b.messageBody.className="message-body formatted";AidenMessageUI.format(b.messageBody,e.text)}AidenMessageUI.assistantActions(b,e.text)}if(e.sources.length){const list=document.createElement("div");list.className="restored-message-links";for(const s of e.sources){const a=document.createElement("a");a.href=s.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=s.title;list.append(a)}b.append(list)}}
 scroll();
}
async function resetView(){
 lastContext=null;lastReviewable=null;activeQuestion="";AidenAdaptive.clearProposal();AidenInterface.clearAttachment();$("question").value="";AidenVoice.stop("Ready");
 renderConversation(AidenHistory.entries());await AidenBrowserChat.reset(AidenHistory.entries());AidenInterface.render();refresh();
}
async function switchChat(id){
 if(busy)return;busy=true;$("send").disabled=$("newChat").disabled=true;
 try{if(await AidenHistory.select(id)){await resetView();if(id)notice("Conversation restored. Saved gallery and projects remain available in chat.")}}
 finally{busy=false;$("send").disabled=$("newChat").disabled=false;$("question").focus();refresh()}
}
AidenInterface.switchChat=switchChat;AidenInterface.resetView=resetView;
$("newChat").onclick=async()=>{await switchChat(null);AidenInterface.closeMobile()};
AidenVoice.init({localOnly:()=>executionMode==="device"});
AidenHistory.init(renderConversation,AidenInterface.render);
refresh();
