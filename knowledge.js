/* In-chat learning and retrieval: bounded requests to Wikipedia, not model training. */
(function(root){
 "use strict";
 const P=root.AidenKnowledgePack,C=root.AidenKnowledgeCore,S=root.AidenDeviceStore,$=id=>document.getElementById(id);
 const db=S.open("aiden-chat-knowledge-v1","knowledge","library",P.cleanData,P.empty);
 let curriculum,data=P.empty(),ready=false,working=false,auto=false,next=0,controller=null,status="Opening knowledge library…",initialError="";
 const fmt=n=>Number(n).toLocaleString(),stamp=()=>new Date().toISOString();
 const answer=(text,rows=[])=>({answer:text,sources:rows,tool:"knowledge"});
 function normalize(term){let s=String(term).trim().replace(/[.!?]+$/,"").replace(/^(?:the|about)\s+/i,"");if(/^(?:(?:the )?(?:patwa|patois|creole) of (?:british )?guyana|guyanese (?:patwa|patois|creolese|dialect)|guyana creole|creolese)$/i.test(s))s="Guyanese Creole";return s}
 function publicTopic(term){const s=normalize(term);if(!s||s.length>150||/[\x00-\x1f\x7f|#]/.test(s)||/\b(?:password|passcode|api[ -]?key|access token|private key|my address|social security number|credit card number)\b/i.test(s))throw Error("Enter a short, public topic or encyclopedia article title, not personal or confidential information.");return s}
 function resolveTarget(term,current){
  const title=publicTopic(term),lower=title.toLowerCase(),existing=[...curriculum.targets,...current.custom].find(t=>t.title.toLowerCase()===lower||t.name.toLowerCase()===lower);
  if(existing)return existing;
  const track=/\b(?:language|dialect|creole|patois|patwa)\b/i.test(title)?"human":/\b(?:programming|javascript|python|compiler)\b/i.test(title)?"programming":"world";
  return P.target({track,id:track+":custom-"+crypto.randomUUID().replaceAll("-",""),name:title,title,priority:0});
 }
 function update(){const n=data.records.filter(r=>r.source).length,el=$("knowledgeStatus");if(el)el.textContent=initialError||(!ready?status:fmt(n)+" references · "+fmt(data.rounds)+" rounds · "+(working?"retrieving":auto?"learning enabled":"paused")+(status?" · "+status:""));const sw=$("learningToggle");if(sw){sw.disabled=!ready;sw.textContent=auto?"Pause learning":"Start learning"}for(const id of ["knowledgeImport","knowledgeExport"])if($(id))$(id).disabled=!ready||working}
 async function ensure(){if(!ready)throw Error(initialError||"Knowledge is opening. Try again shortly.");data=await db.read()}
 function consent(){return confirm("Retrieve public reference titles from Wikipedia? Only public topics should be sent. No AI provider will be contacted.")}
 async function indexStarters(){await ensure();const r=await fetch("./starters.json",{cache:"no-cache"});if(!r.ok)throw Error("Starter references unavailable.");const pack=await r.json();if(pack.schema!=="aiden-starter-v1"||!Array.isArray(pack.items)||pack.items.length!==8)throw Error("Invalid starter pack.");
  data=await db.update(s=>{const map=new Map(s.records.map(r=>[r.target.id,r]));for(const item of pack.items){const t=curriculum.targets.find(t=>t.id===item.id);if(!t||map.get(t.id)?.source)continue;map.set(t.id,{target:t,state:"starter",attempts:0,nextDue:0,updated:stamp(),detail:"Offline educational reference.",source:{kind:"starter",title:t.name,publisher:"Aiden starter pack",license:"Original educational reference",text:item.text,fetchedAt:stamp()}})}return {...s,records:[...map.values()]}});return answer("Offline starter library indexed. No network research was performed. "+data.records.filter(r=>r.source?.kind==="starter").length+" starter references are available.")
 }
 async function round(term=null,directedOnly=false){
  if(working)return answer("A learning round is already in progress. Ask for learning status shortly.");
  working=true;let rows=[],reserved=false,timedOut=false,timer,requested=null;controller=new AbortController();const signal=controller.signal;
  function currentWait(){return Math.ceil(Math.max(0,data.cooldownUntil-Date.now())/1000)}
  try{
   await ensure();
   if(term)requested=resolveTarget(term,data);
   data=await db.update(s=>{
    if(requested){
      const prior=s.custom.find(x=>x.title.toLowerCase()===requested.title.toLowerCase()&&x.track===requested.track);if(prior)requested=prior;
      if(requested.id.includes(":custom-")&&!s.custom.some(t=>t.id===requested.id))s={...s,custom:[...s.custom,requested]};
      const previous=s.records.find(r=>r.target.id===requested.id);
      if(previous?.state==="note")throw Error("This target is a saved private note; it will not be sent to a public source.");
      if(previous?.state!=="note"){const row={target:requested,state:previous?.state||"retry",attempts:previous?.attempts||0,nextDue:0,updated:stamp(),detail:"Prioritized by user.",...(previous?.source?{source:previous.source}:{}),...(previous?.review?{review:previous.review}:{})};s={...s,records:[...s.records.filter(r=>r.target.id!==requested.id),row]}}
    }
    // Reserve a shared minimum cooldown before issuing any request.
    if(s.cooldownUntil>Date.now())return s;
    rows=directedOnly?(requested?[requested]:[]):C.choose(curriculum,s,1);
    if(requested&&!directedOnly&&!rows.some(t=>t.id===requested.id)){rows=rows.filter(t=>t.track!==requested.track);rows.push(requested)}
    if(!rows.length)return s;
    reserved=true;return {...s,cooldownUntil:Date.now()+C.MIN};
   });
   if(!rows.length)return answer(requested?"Queued “"+requested.name+"”. "+(currentWait()?"Public source cooldown: "+currentWait()+" seconds. Ask to run a learning round again after the wait, or start continuous learning.":"No due targets."):currentWait()?"Public source cooldown: "+currentWait()+" seconds. No new request was sent.":"All current targets are awaiting their next review.");
   status="Retrieving "+rows.length+" targets across "+new Set(rows.map(t=>t.track)).size+" tracks";update();
   timer=setTimeout(()=>{timedOut=true;controller?.abort()},30000);
   const results=await C.fetchBatch(rows,{signal});if(signal.aborted)throw Error("Learning stopped.");
   data=await db.update(s=>C.apply(s,results));const good=results.filter(x=>x.source);
   status=good.length+" / "+rows.length+" public references retrieved";
   const found=results.filter(x=>x.source).map(x=>data.records.find(r=>r.target.id===x.target.id)).filter(Boolean);
   return answer((requested?"Requested topic: "+requested.name+". ":"")+status+" across "+new Set(rows.map(t=>t.track)).size+" track"+(new Set(rows.map(t=>t.track)).size===1?"":"s")+". "+(requested&&!good.some(x=>x.target.id===requested.id)?"No matching unambiguous reference for the requested title was retrieved. ":"")+"Saved on this device; retrieved sources are not independently verified and model weights are unchanged.",requested?[...found.filter(x=>x.target.id===requested.id),...found.filter(x=>x.target.id!==requested.id)].slice(0,3):found.slice(0,3));
  }catch(e){
   if(reserved&&(timedOut||!signal.aborted)){
    const detail=timedOut?"Public reference request timed out.":e instanceof C.SourceError?e.message:e instanceof TypeError?"Public source could not be reached (network or browser policy).":e.message;
    try{data=await db.update(s=>C.retry(s,rows,detail,e.delay||5*C.MIN))}catch{}status=detail;auto=false;
   }else status=signal.aborted?"Learning paused; incomplete response not saved.":e.message;
   return answer(status);
  }finally{clearTimeout(timer);controller=null;working=false;next=Math.max(Date.now()+120000,data.cooldownUntil);update()}
 }
 async function start(){await ensure();if(auto)return answer("Continuous learning is already enabled in this tab.");if(!consent())return answer("Learning not started.");auto=true;next=Date.now();update();return answer("Continuous learning enabled. While this tab is visible, I will retrieve one due target per track together per round (up to eight), with at least two minutes between rounds and source backoff. This is reference indexing, not model training. No new automatic rounds begin while the tab is hidden; closing it ends the session.")}
 function stop(){auto=false;controller?.abort();status="Learning paused";update();return answer("Continuous learning paused. Existing references remain saved.")}
 async function summary(){await ensure();const rows=data.records.filter(r=>r.source),stats=C.totals(curriculum,data);return answer("My device knowledge contains "+fmt(rows.length)+" saved references ("+fmt(rows.filter(r=>r.source.kind==="wiki").length)+" retrieved public references), "+data.rounds+" learning rounds, and "+fmt(curriculum.targets.length+data.custom.length)+" curriculum targets.\n"+stats.map(t=>t.name+": "+t.retrieved+" retrieved / "+t.total+" targets").join("\n")+"\n"+(auto?"Continuous learning enabled while this tab is visible.":"Continuous learning paused.")+" References are not evidence of fluency or training.",rows.sort((a,b)=>Date.parse(b.updated)-Date.parse(a.updated)).slice(0,3))}
 function exactRows(term){const key=normalize(term).toLowerCase();return data.records.filter(r=>r.source&&[r.target.name,r.target.title,r.source.title].some(x=>x.toLowerCase()===key)).slice(0,3)}
 async function route(q){
  const text=q.trim().replace(/[.!?]+$/,"");let m;
  if(/^(?:please )?(?:stop|pause|cancel) (?:continuous |background |all )?learning$/i.test(text))return stop();
  if(/^(?:please )?(?:start|resume|enable) (?:continuous |background |independent )?learning(?: (?:across all subjects|everything))?$/i.test(text)||/^(?:(?:i want you to|can you|could you) )?(?:learn|study) everything(?: simultaneously)?$/i.test(text))return start();
  if(/^(?:please )?(?:(?:run|start) (?:a |one )?(?:learning|study) round|learn across all subjects|learn all subjects)$/i.test(text)){if(!consent())return answer("Learning cancelled.");return round()}
  if(/^(?:index|load) (?:the )?(?:offline )?starter (?:references|knowledge)$/i.test(text))return indexStarters();
  if(/^(?:how do you learn|what are your goals|show(?: me)? (?:your )?(?:reflections|goals))$/i.test(text)){await ensure();return answer("My operational goal is to expand coverage across all eight study tracks. I select due targets, retrieve public source excerpts in a grouped request, retain article revisions, and back off on failures. "+data.rounds+" learning rounds are recorded; "+data.records.filter(r=>r.source).length+" references are saved. This is reference indexing, not training or subjective experience.")}
  if(/^(?:what have you learned(?: independently| today)?|show(?: me)? (?:your )?(?:learning|learning status|reflections|goals|knowledge library)|how do you learn|what have you studied|learning status|what are your goals)$/i.test(text))return summary();
  if((m=text.match(/^(?:please\s+)?(?:(?:i (?:want|would like) you to|can you|could you)\s+)?(?:learn|study)\s+(.+)$/i))){const topic=publicTopic(m[1]);if(!consent())return answer("Learning cancelled.");return round(topic)}
  if((m=text.match(/^(?:please )?(?:research|search (?:the )?(?:web|internet|wikipedia) (?:for|about)|look up (?:online|on wikipedia))\s+(.+)$/i))){const topic=publicTopic(m[1]);if(!consent())return answer("Public research cancelled.");return round(topic,true)}
  if((m=text.match(/^(?:what (?:have you learned|do you know) about|search (?:your )?knowledge (?:for|about)|look up (?:in )?(?:your )?knowledge|show (?:me )?(?:your )?references (?:for|about))\s+(.+)$/i))){
   await ensure();const term=normalize(m[1]),rows=exactRows(term);const result=rows.length?rows:P.search(data.records,term,3);
   return result.length?answer("I found "+result.length+" matching stored reference(s). These are retrieved excerpts or notes, not independently verified answers.",result):answer("No stored reference for “"+term+"”. Ask me to learn "+term+" or research "+term+".");
  }
  // Only use stored knowledge automatically on clear exact-title questions; never silently send them to the web.
  if((m=text.match(/^(?:what is|who is|tell me about|explain)\s+(.+)$/i))&&ready){await ensure();const rows=exactRows(m[1]);if(rows.length)return answer("I found this in my saved knowledge. Here are the source excerpts.",rows)}
  return null;
 }
 function attach(parent,rows){for(const r of rows||[]){const section=document.createElement("section");section.className="knowledge-reference";const title=document.createElement("strong");title.textContent=r.target.name;const p=document.createElement("p");p.textContent=r.source.text;const source=document.createElement("small");source.textContent=r.source.publisher+" · "+r.source.license+" · "+(r.review?.state==="reviewed"?"Reviewed by you":"Not independently verified");section.append(title,p,source);if(r.source.url){const a=document.createElement("a");a.href=P.safeURL(r.source.url);a.target="_blank";a.rel="noopener noreferrer";a.textContent="Open source ↗";section.append(a)}parent.append(section)}}
 $("learningToggle").onclick=async()=>{try{const r=auto?stop():await start();notice(r.answer)}catch(e){notice(e.message)}};
 $("knowledgeImport").onchange=async e=>{const file=e.target.files[0];e.target.value="";if(!file||!ready||working)return;try{if(file.size>P.MAX_BACKUP)throw Error("Backup exceeds 32 MiB.");const incoming=await P.read(JSON.parse(await file.text()));if(!confirm("Merge "+incoming.records.length+" knowledge records?"))return;data=await db.update(s=>P.merge(s,incoming));notice("Knowledge backup imported.");update()}catch(e){notice(e.message)}};
 $("knowledgeExport").onclick=async()=>{try{await ensure();const pack=await P.make(data);S.download(new Blob([JSON.stringify(pack)],{type:"application/json"}),"aiden-knowledge-backup.json");notice("Knowledge backup exported.")}catch(e){notice(e.message)}};
 setInterval(()=>{if(auto&&ready&&!working&&!document.hidden&&Date.now()>=next)round().then(()=>{},e=>{auto=false;status=e.message;update()})},1000);
 (async()=>{try{const [r,d]=await Promise.all([fetch("./curriculum.json",{cache:"no-cache"}),db.read()]);if(!r.ok)throw Error("Curriculum unavailable. Upload all package files.");curriculum=C.curriculum(await r.json());data=d;ready=true;status=""}catch(e){initialError=e.message}update()})();
 root.AidenKnowledge={route,attach,round,start,stop,summary,read:()=>data,ready:()=>ready};
})(globalThis);
