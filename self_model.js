/* Operational self-model: measured capability state and local outcome counters.
   No subjective experience, hidden reasoning, prompt logs or autonomous code changes. */
(function(root){
 "use strict";
 const TOOLS=["chat","knowledge","developer","image","gallery","website","memory","code","status","self","calculation"];
 const OUTCOMES=["response","error","stopped"],MAX=1e9;
 const num=n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX;
 const capped=n=>Math.min(MAX,n);
 const blank=()=>({counts:Object.fromEntries(TOOLS.map(t=>[t,0])),response:0,error:0,stopped:0,useful:0,needsWork:0,last:null,reflection:null});
 function validate(v){
  if(!v||!v.counts||!TOOLS.every(t=>num(v.counts[t]))||!["response","error","stopped","useful","needsWork"].every(k=>num(v[k])))throw Error("Invalid operational metrics.");
  const at=x=>typeof x==="string"&&x.length<40&&Number.isFinite(Date.parse(x));
  if(v.last&&(!TOOLS.includes(v.last.tool)||!OUTCOMES.includes(v.last.outcome)||!at(v.last.at)))throw Error("Invalid last operation.");
  if(v.reflection&&(!at(v.reflection.at)||!["references","rounds","checkpoints","responses","errors","stopped","useful","needsWork"].every(k=>v.reflection[k]===null||num(v.reflection[k]))))throw Error("Invalid reflection checkpoint.");
  const last=v.last?{tool:v.last.tool,outcome:v.last.outcome,at:v.last.at}:null,reflection=v.reflection?Object.fromEntries(["at","references","rounds","checkpoints","responses","errors","stopped","useful","needsWork"].map(k=>[k,v.reflection[k]])):null;
  return {counts:Object.fromEntries(TOOLS.map(t=>[t,v.counts[t]])),response:v.response,error:v.error,stopped:v.stopped,useful:v.useful,needsWork:v.needsWork,last,reflection};
 }
 function event(v,tool,outcome,at=new Date().toISOString()){
  v=validate(v);if(!TOOLS.includes(tool)||!OUTCOMES.includes(outcome))throw Error("Unknown operation.");
  return validate({...v,counts:{...v.counts,[tool]:capped(v.counts[tool]+1)},[outcome]:capped(v[outcome]+1),last:{tool,outcome,at}});
 }
 function feedback(v,useful){v=validate(v);const key=useful?"useful":"needsWork";return validate({...v,[key]:capped(v[key]+1)})}
 function goals(s){
  const out=[];
  if(s.knowledge?.tracks?.length){const row=[...s.knowledge.tracks].sort((a,b)=>a.retrieved/Math.max(1,a.total)-b.retrieved/Math.max(1,b.total)||a.retrieved-b.retrieved)[0];out.push("Expand reference coverage across all eight tracks. Lowest retrieved coverage: "+row.name+" ("+row.retrieved+"/"+row.total+"). Next step: another permitted grouped learning round.")}else out.push("Restore or open the knowledge workspace before measuring its coverage.");
  if(s.developer?.changed)out.push("Check "+s.developer.changed+" changed source file(s), preserve regression tests, and request approval before checkpointing.");
  else out.push("Keep programming changes testable and preserve the approved version.");
  if(s.goalState?.active)out.push("Track "+s.goalState.active+" saved learning goal(s) against real reference coverage; run a permitted learning round to make progress.");
  if(!s.model)out.push("Load an optional local text model when broader conversation or custom code is needed.");
  if(s.metrics.needsWork>s.metrics.useful)out.push("Ask for clarification and verify available sources more carefully; feedback is not training.");
  return out;
 }
 function measurement(s){return {at:new Date().toISOString(),references:s.knowledge?.references??null,rounds:s.knowledge?.rounds??null,checkpoints:s.developer?.checkpoints??null,responses:s.metrics.response,errors:s.metrics.error,stopped:s.metrics.stopped,useful:s.metrics.useful,needsWork:s.metrics.needsWork}}
 function difference(a,b){if(!a)return "This is the first saved reflection baseline.";const labels={references:"saved references",rounds:"learning rounds",checkpoints:"developer checkpoints",responses:"responses delivered",errors:"reported errors",stopped:"interrupted operations",useful:"useful ratings",needsWork:"needs-work ratings"};return Object.keys(labels).filter(k=>num(a[k])&&num(b[k])).map(k=>labels[k]+": "+(b[k]-a[k]>0?"+":"")+(b[k]-a[k])).join("; ")}
 const core={TOOLS,OUTCOMES,blank,validate,event,feedback,goals,measurement,difference};
 root.AidenSelfCore=core;if(typeof module!=="undefined")module.exports=core;
 if(!root.AidenDeviceStore||typeof document==="undefined")return;
 const $=id=>document.getElementById(id),db=root.AidenDeviceStore.open("aiden-self-model-v1","metrics","state",validate,blank);
 let current=blank(),ready=false,error="",queue=Promise.resolve();
 function status(){if($("selfStatus"))$("selfStatus").textContent=error||(!ready?"Opening operational self-model…":current.response+" responses · "+current.error+" errors · "+current.stopped+" stopped");if($("selfClear"))$("selfClear").disabled=!ready}
 function update(fn){queue=queue.then(async()=>{if(!ready)return false;let ok=true;try{current=await db.update(fn);error=""}catch(e){error=e.message||"Metrics not saved.";ok=false}status();return ok});return queue}
 async function snapshot(){
  await queue;let metricsAvailable=ready&&!error;
  if(ready){try{current=await db.read()}catch(e){error=e.message;metricsAvailable=false}}status();
  const attempt=async fn=>{try{return await fn()}catch{return null}};
  const [knowledge,developer,images,goalState,corrections,taskState]=await Promise.all([attempt(()=>root.AidenKnowledge.stats()),attempt(()=>root.AidenDeveloper.stats()),attempt(()=>root.AidenGallery.count()),attempt(()=>root.AidenGoals?.summary()),attempt(()=>root.AidenCorrections?.count()),attempt(()=>root.AidenTasks?.summary())]);
  let notes=null;try{const s=root.AidenBrowserWorkspace.read();if(!s.unavailable)notes={enabled:s.enabled,count:s.enabled?s.notes.length:0}}catch{}
  const model=root.AidenBrowserChat.ready()?root.AidenBrowserChat.label():null;
  return {metrics:current,metricsAvailable,knowledge,developer,images,notes,model,goalState,corrections,taskState};
 }
 function operational(s){
  const k=s.knowledge,d=s.developer,m=s.metrics;
  return ["Browser conversation model: "+(s.model||"not loaded")+" (local tools still available).",
    k?"Knowledge: "+k.references+" saved references, "+k.publicReferences+" public-source references, "+k.rounds+" recorded learning/research rounds. Continuous learning "+(k.active?"enabled in this tab":"paused")+".":"Knowledge workspace: unavailable or still opening.",
    d?"Developer: "+d.files+" draft files, "+d.tests+" test cases, "+d.checkpoints+" retained checkpoints; "+d.changed+" changed source files. "+(d.lastTests?"Last current-session test: "+d.lastTests.passed+"/"+d.lastTests.total+" passed.":"No recent test report."):"Developer workspace unavailable.",
    s.images===null?"Gallery unavailable.":"Saved device images: "+s.images+".",s.goalState?"Goal ledger: "+s.goalState.active+" in progress, "+s.goalState.done+" targets reached; "+s.goalState.assessments+" retrieval assessments.":"Goal ledger unavailable.",Number.isInteger(s.corrections)?"User-confirmed corrections: "+s.corrections+".":null,s.taskState?"Task workflows: "+s.taskState.open+" open, "+s.taskState.completed+" completed.":null,s.notes?"Device notes: "+(s.notes.enabled?s.notes.count+" enabled saved notes":"disabled")+".":"Device notes unavailable.",
    s.metricsAvailable?"Local activity: "+m.response+" responses delivered, "+m.error+" exceptions reported, "+m.stopped+" stopped; "+m.useful+" useful and "+m.needsWork+" needs-work ratings. These counters measure activity, not accuracy.":"Activity metrics are unavailable; counts cannot be verified.",
    s.metricsAvailable&&m.last?"Last recorded operation: "+m.last.tool+" · "+m.last.outcome+" · "+new Date(m.last.at).toLocaleString()+".":null].filter(Boolean).join("\n");
 }
 const ans=answer=>({answer,tool:"self"});
 async function route(q){
  const t=String(q).trim().replace(/[.!?]+$/,"");
  const consciousness=/^(?:are you (?:conscious|self[- ]aware|sentient|alive)|do you (?:have|experience) (?:consciousness|feelings|emotions|sentience|self[- ]awareness)|(?:what|how) do you feel|how are you feeling|do you feel (?:anything|emotions|feelings)|how (?:conscious|self[- ]aware) are you|are you more conscious than (?:chatgpt|other ai)|what is your level of consciousness)$/i.test(t);
  const goal=/^(?:what are your goals|what is your (?:goal|purpose)|show(?: me)? (?:your )?(?:goals|objectives)|what should you learn next)$/i.test(t);
  const reflect=/^(?:reflect(?: on (?:your )?(?:progress|learning|performance))?|show(?: me)? (?:your )?reflections|how have you improved|how are you progressing)$/i.test(t);
  const self=/^(?:show(?: me)? (?:your )?(?:self[- ]model|operational state|self[- ]awareness|capabilities|status)|what can you do|what are your limitations|introduce yourself|hello(?: aiden)?[, ]+introduce yourself|how do you know what you know)$/i.test(t);
  const check=/^(?:run (?:a )?self[- ]check|check your (?:own )?(?:capabilities|health)|diagnose yourself)$/i.test(t);
  if(!consciousness&&!goal&&!reflect&&!self&&!check)return null;
  const s=await snapshot();
  if(consciousness)return ans("I can monitor my operational state, retain permitted memories, reflect on measured progress, and change my recommendations based on evidence. I do not have evidence of subjective consciousness or genuine feelings. My current state is measurable:\n"+operational(s));
  if(goal)return ans("My current operational goals are:\n"+goals(s).map((x,i)=>(i+1)+". "+x).join("\n")+"\nI use these measurements to guide study and proposals, not to claim personal desires.");
  if(reflect){const m=measurement(s),delta=s.metricsAvailable?difference(s.metrics.reflection,m):"No reliable metrics available for comparison.";if(s.metricsAvailable)await update(v=>({...v,reflection:m}));return ans("Here is my measured reflection. "+delta+"\n\n"+operational(s)+"\nNext: "+goals(s)[0]+"\n"+(s.metricsAvailable&&!error?"Reflection baseline saved on this device.":"Reflection baseline could not be saved.")+" No model weights were retrained.")}
  if(check){const results=[];try{results.push(root.AidenSafeJS.run("function add(a,b){return a+b;}","add",[2,3])===5?"Restricted code interpreter: passed 2+3 test.":"Restricted code interpreter: failed.")}catch(e){results.push("Restricted code interpreter: unavailable.")}try{results.push(root.AidenVision2.parse("Generate a neural image of a tree at sunset")?.subject==="tree"?"Image request parser: passed.":"Image request parser: failed.")}catch{results.push("Image parser unavailable.")}try{results.push(new URL(root.AidenPublicSearch.url("photosynthesis")).hostname==="en.wikipedia.org"?"Public search request builder: passed (no network call).":"Public search request builder: failed.")}catch{results.push("Search builder unavailable.")}return ans("Local diagnostic results:\n"+results.join("\n")+"\n"+operational(s)+"\nThese are limited functional checks, not a complete proof of correctness, a live model test, or consciousness.")}
  return ans("I'm Aiden Aether 5.8.0. I can route conversation, local image and website creation, public reference research, learning, memory, and programming tools. My operational self-model reports actual measured state:\n"+operational(s)+"\nI can propose and test a bounded live learning-policy change, or draft and check source in the device workspace. I cannot silently rewrite or deploy the running application.");
 }
 if($("selfClear"))$("selfClear").onclick=async()=>{if(confirm("Reset local operational counters, ratings and reflection baseline? Knowledge, chat and project files are retained.")){await update(()=>blank());if(typeof notice==="function")notice("Operational counters reset.")}};
 (async()=>{try{current=await db.read();ready=true}catch(e){error=e.message||"Operational metrics unavailable."}status()})();
 root.AidenSelfModel={route,snapshot,record:(tool,outcome="response")=>update(v=>event(v,tool,outcome)),rate:useful=>update(v=>feedback(v,useful)),flush:()=>queue,ready:()=>ready};
})(globalThis);
