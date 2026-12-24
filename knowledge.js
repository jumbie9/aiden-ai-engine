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
 function consent(){return confirm("Retrieve public reference titles from Wikipedia? A grouped round uses up to eight due targets by default, or up to twelve under an approved adaptive policy. Only public topics should be sent. No AI provider will be contacted.")}
 async function indexStarters(){await ensure();const r=await fetch("./starters.json",{cache:"no-cache"});if(!r.ok)throw Error("Starter references unavailable.");const pack=await r.json();if(pack.schema!=="aiden-starter-v1"||!Array.isArray(pack.items)||pack.items.length!==8)throw Error("Invalid starter pack.");
  data=await db.update(s=>{const map=new Map(s.records.map(r=>[r.target.id,r]));for(const item of pack.items){const t=curriculum.targets.find(t=>t.id===item.id);if(!t||map.get(t.id)?.source)continue;map.set(t.id,{target:t,state:"starter",attempts:0,nextDue:0,updated:stamp(),detail:"Offline educational reference.",source:{kind:"starter",title:t.name,publisher:"Aiden starter pack",license:"Original educational reference",text:item.text,fetchedAt:stamp()}})}return {...s,records:[...map.values()]}});return answer("Offline starter library indexed. No network research was performed. "+data.records.filter(r=>r.source?.kind==="starter").length+" starter references are available.")
 }
 async function round(term=null,directedOnly=false){
  if(working)return answer("A learning round is already in progress. Ask for learning status shortly.");
  working=true;let rows=[],reserved=false,timedOut=false,timer,requested=[];controller=new AbortController();const signal=controller.signal;
  function currentWait(){return Math.ceil(Math.max(0,data.cooldownUntil-Date.now())/1000)}
  try{
   await ensure();
   const extras=!term&&root.AidenAdaptive?await root.AidenAdaptive.budget():0;
   if(term){const terms=Array.isArray(term)?term:[term];if(!terms.length||terms.length>4)throw Error("Choose one to four public topics.");requested=[...new Map(terms.map(t=>{const x=resolveTarget(root.AidenPublicSearch.clean(normalize(t)),data);return [x.title.toLowerCase(),x]})).values()];}
   data=await db.update(s=>{
    if(requested.length){
     for(let i=0;i<requested.length;i++){
      let current=requested[i];const prior=s.custom.find(x=>x.title.toLowerCase()===current.title.toLowerCase()&&x.track===current.track);if(prior)current=requested[i]=prior;
      if(current.id.includes(":custom-")&&!s.custom.some(t=>t.id===current.id))s={...s,custom:[...s.custom,current]};
      const previous=s.records.find(r=>r.target.id===current.id);
      if(previous?.state==="note")throw Error("This target is a saved private note; it will not be sent to a public source.");
      if(previous?.state!=="note"){const row={target:current,state:previous?.state||"retry",attempts:previous?.attempts||0,nextDue:0,updated:stamp(),detail:"Prioritized by user.",...(previous?.source?{source:previous.source}:{}),...(previous?.review?{review:previous.review}:{})};s={...s,records:[...s.records.filter(r=>r.target.id!==current.id),row]}}
     }
    }
    // Reserve a shared minimum cooldown before issuing any request.
    if(s.cooldownUntil>Date.now())return s;
    rows=directedOnly?requested:extras&&root.AidenAdaptiveCore?root.AidenAdaptiveCore.choose(curriculum,s,extras):C.choose(curriculum,s,1);
    if(requested.length&&!directedOnly){const tracks=new Set(requested.map(t=>t.track));rows=rows.filter(t=>!tracks.has(t.track));rows.push(...requested)}
    if(!rows.length)return s;
    reserved=true;return {...s,cooldownUntil:Date.now()+C.MIN};
   });
   if(!rows.length)return answer(requested.length?"Queued “"+requested.map(t=>t.name).join(", ")+"”. "+(currentWait()?"Public source cooldown: "+currentWait()+" seconds. Ask to run a learning round again after the wait, or start continuous learning.":"No due targets."):currentWait()?"Public source cooldown: "+currentWait()+" seconds. No new request was sent.":"All current targets are awaiting their next review.");
   status="Retrieving "+rows.length+" targets across "+new Set(rows.map(t=>t.track)).size+" tracks";update();
   timer=setTimeout(()=>{timedOut=true;controller?.abort()},30000);
   const results=await C.fetchBatch(rows,{signal});if(signal.aborted)throw Error("Learning stopped.");
   data=await db.update(s=>C.apply(s,results));const good=results.filter(x=>x.source);
   status=good.length+" / "+rows.length+" public references retrieved";
   const found=results.filter(x=>x.source).map(x=>data.records.find(r=>r.target.id===x.target.id)).filter(Boolean);
   const ids=new Set(requested.map(t=>t.id)),missed=requested.filter(t=>!good.some(x=>x.target.id===t.id)),selected=requested.length?[...found.filter(x=>ids.has(x.target.id)),...found.filter(x=>!ids.has(x.target.id))].slice(0,requested.length>1?4:3):found.slice(0,3);
   return {...answer((requested.length?(requested.length===1?"Requested topic: ":"Requested topics: ")+requested.map(t=>t.name).join(", ")+". ":"")+status+" across "+new Set(rows.map(t=>t.track)).size+" track"+(new Set(rows.map(t=>t.track)).size===1?"":"s")+". "+(missed.length?"No matching unambiguous reference retrieved for: "+missed.map(t=>t.name).join(", ")+". ":"")+"Saved on this device; retrieved sources are not independently verified and model weights are unchanged.",selected),...(requested.length?{topic:requested.map(t=>t.name).join(", ")}:{})};
  }catch(e){
   if(reserved&&(timedOut||!signal.aborted)){
    const detail=timedOut?"Public reference request timed out.":e instanceof C.SourceError?e.message:e instanceof TypeError?"Public source could not be reached (network or browser policy).":e.message;
    try{data=await db.update(s=>C.retry(s,rows,detail,e.delay||5*C.MIN))}catch{}status=detail;auto=false;
   }else status=signal.aborted?"Learning paused; incomplete response not saved.":e.message;
   return {...answer(status),outcome:signal.aborted&&!timedOut?"stopped":"error"};
  }finally{clearTimeout(timer);controller=null;working=false;next=Math.max(Date.now()+120000,data.cooldownUntil);update()}
 }
 async function publicSearch(term){
  term=root.AidenPublicSearch.clean(normalize(term));
  if(working)return answer("A learning or search request is already running. Try again shortly.");
  if(!confirm("Search Wikipedia for this public query?\n\n"+term+"\n\nOnly this query is sent, not your chat history or saved notes."))return answer("Public research cancelled.");
  working=true;let timer,reserved=false,timedOut=false;controller=new AbortController();const signal=controller.signal;
  try{
   await ensure();
   data=await db.update(s=>{if(s.cooldownUntil>Date.now())return s;reserved=true;return {...s,cooldownUntil:Date.now()+C.MIN}});
   if(!reserved)return {...answer("Public source cooldown: "+Math.ceil(Math.max(0,data.cooldownUntil-Date.now())/1000)+" seconds. No new request was sent."),topic:term};
   status="Searching public references";update();
   timer=setTimeout(()=>{timedOut=true;controller?.abort()},30000);
   const hits=await root.AidenPublicSearch.fetchSearch(term,{signal});if(signal.aborted)throw Error("Search stopped.");
   let ids=[];
   data=await db.update(s=>{
    const results=[];let nextState=s;
    for(const hit of hits){
     // Catalog entries and old custom targets are reused; never overwrite user notes.
     const existing=[...curriculum.targets,...nextState.custom].find(t=>t.title.toLowerCase()===hit.title.toLowerCase()||t.name.toLowerCase()===hit.title.toLowerCase());
     const track=/\b(?:language|dialect|creole|patois|patwa)\b/i.test(hit.title)?"human":/\b(?:programming|javascript|python|compiler)\b/i.test(hit.title)?"programming":"world";
     const target=existing||P.target({id:track+":custom-"+crypto.randomUUID().replaceAll("-",""),track,name:hit.title,title:hit.title,priority:0});
     if(!target||nextState.records.some(r=>r.target.id===target.id&&r.state==="note")||results.some(r=>r.target.id===target.id))continue;
     if(!existing){nextState={...nextState,custom:[...nextState.custom,target]}}
     results.push({target,source:hit.source,detail:"Retrieved through public full-text search; relevance and claims need review."});
    }
    ids=results.map(r=>r.target.id);
    return C.apply(nextState,results);
   });
   const rows=ids.map(id=>data.records.find(r=>r.target.id===id)).filter(Boolean);
   status=rows.length+" matching public references retrieved";
   return {...answer(rows.length?"I found "+rows.length+" public encyclopedia reference"+(rows.length===1?"":"s")+" for “"+term+"” and saved "+(rows.length===1?"it":"them")+" to my device knowledge. These are search matches, not a comprehensive web search or independently verified conclusions.":"No usable encyclopedia reference matched “"+term+"”. Try a shorter or more specific topic.",rows),topic:term};
  }catch(e){
   if(reserved&&(timedOut||!signal.aborted)){
    status=timedOut?"Public search timed out.":e instanceof C.SourceError?e.message:e instanceof TypeError?"Public search could not be reached (network or browser policy).":e.message;
    try{data=await db.update(s=>({...s,cooldownUntil:Math.max(s.cooldownUntil,Date.now()+(e.delay||5*C.MIN))}))}catch{}auto=false;
   }else status=signal.aborted?"Search stopped; incomplete results were not saved.":e.message;
   return {...answer(status),topic:term,outcome:signal.aborted&&!timedOut?"stopped":"error"};
  }finally{clearTimeout(timer);controller=null;working=false;next=Math.max(Date.now()+120000,data.cooldownUntil);update()}
 }
 async function start(){await ensure();if(auto)return answer("Continuous learning is already enabled in this tab.");if(!consent())return answer("Learning not started.");auto=true;next=Date.now();update();return answer("Continuous learning enabled. While this tab is visible, I will retrieve at least one due target per eligible track together per round (eight by default, up to twelve after an approved learning-policy upgrade), with at least two minutes between rounds and source backoff. This is reference indexing, not model training. No new automatic rounds begin while the tab is hidden; closing it ends the session.")}
 function stop(){auto=false;controller?.abort();status="Learning paused";update();return answer("Continuous learning paused. Existing references remain saved.")}
 async function summary(){await ensure();const rows=data.records.filter(r=>r.source),stats=C.totals(curriculum,data);return answer("My device knowledge contains "+fmt(rows.length)+" saved references ("+fmt(rows.filter(r=>r.source.kind==="wiki").length)+" retrieved public references), "+data.rounds+" learning rounds, and "+fmt(curriculum.targets.length+data.custom.length)+" curriculum targets.\n"+stats.map(t=>t.name+": "+t.retrieved+" retrieved / "+t.total+" targets").join("\n")+"\n"+(auto?"Continuous learning enabled while this tab is visible.":"Continuous learning paused.")+" References are not evidence of fluency or training.",rows.sort((a,b)=>Date.parse(b.updated)-Date.parse(a.updated)).slice(0,3))}
 function exactRows(term){const key=normalize(term).toLowerCase();return data.records.filter(r=>r.source&&[r.target.name,r.target.title,r.source.title].some(x=>x.toLowerCase()===key)).slice(0,3)}
 async function route(q){
  const text=q.trim().replace(/[.!?]+$/,"");let m;
  if((m=text.match(/^(?:learn|study) (?:topics|languages)\s*:\s*(.+)$/i))){
   const terms=m[1].split(",").map(t=>normalize(t)).filter(Boolean);
   if(terms.length<2||terms.length>4)return answer("List two to four public topics separated by commas. Example: Learn languages: Guyanese Creole, Spanish, Japanese");
   const safe=terms.map(t=>root.AidenPublicSearch.clean(t));
   if(!confirm("Retrieve these public titles together with due targets from the other eligible tracks? Up to eleven total titles in one request.\n\n"+safe.join(", ")))return answer("Learning cancelled.");
   return round(safe);
  }
  if(/^(?:show(?: me)? (?:your )?language coverage|how many languages have you learned)$/i.test(text)){
   await ensure();const h=C.totals(curriculum,data).find(x=>x.id==="human"),rows=data.records.filter(r=>r.target.track==="human"&&r.source?.kind==="wiki").sort((a,b)=>Date.parse(b.updated)-Date.parse(a.updated));
   return answer("Human-language reference coverage: "+h.retrieved+" / "+h.total+" target records retrieved; "+h.starter+" starter references. This measures indexed language articles, not proficiency. Recent retrieved targets: "+(rows.slice(0,8).map(r=>r.target.name).join(", ")||"none")+". Use Learn languages: Guyanese Creole, Spanish, Japanese to request several together.",rows.slice(0,4));
  }
  if(/^(?:please )?(?:stop|pause|cancel) (?:continuous |background |all )?learning$/i.test(text))return stop();
  if(/^(?:please )?(?:start|resume|enable) (?:continuous |background |independent )?learning(?: (?:across all subjects|everything))?$/i.test(text)||/^(?:(?:i want you to|can you|could you) )?(?:learn|study) everything(?: simultaneously)?$/i.test(text))return start();
  if(/^(?:please )?(?:(?:run|start) (?:a |one )?(?:learning|study) round|learn across all subjects|learn all subjects)$/i.test(text)){if(!consent())return answer("Learning cancelled.");return round()}
  if(/^(?:index|load) (?:the )?(?:offline )?starter (?:references|knowledge)$/i.test(text))return indexStarters();
  if(/^(?:how do you learn|what are your goals|show(?: me)? (?:your )?(?:reflections|goals))$/i.test(text)){await ensure();return answer("My operational goal is to expand coverage across all eight study tracks. I select due targets, retrieve public source excerpts in a grouped request, retain article revisions, and back off on failures. "+data.rounds+" learning rounds are recorded; "+data.records.filter(r=>r.source).length+" references are saved. This is reference indexing, not training or subjective experience.")}
  if(/^(?:what have you learned(?: independently| today)?|show(?: me)? (?:your )?(?:learning|learning status|reflections|goals|knowledge library)|how do you learn|what have you studied|learning status|what are your goals)$/i.test(text))return summary();
  if((m=text.match(/^(?:please\s+)?(?:(?:i (?:want|would like) you to|can you|could you)\s+)?(?:learn|study)\s+(.+)$/i))){const topic=publicTopic(m[1]);if(!consent())return answer("Learning cancelled.");return round(topic)}
  if((m=text.match(/^(?:please )?(?:look up (?:the )?article|retrieve (?:the )?article)\s+(.+)$/i))){const topic=publicTopic(m[1]);if(!consent())return answer("Public research cancelled.");return round(topic,true)}
  if((m=text.match(/^(?:please )?(?:research|search (?:the )?(?:web|internet|wikipedia) (?:for|about)|search for|find (?:me )?(?:information|sources|references) (?:on|about|for)|look up(?: online| on wikipedia)?)\s+(.+)$/i)))return publicSearch(m[1]);
  if((m=text.match(/^(?:what (?:have you learned|do you know) about|search (?:your )?knowledge (?:for|about)|look up (?:in )?(?:your )?knowledge|show (?:me )?(?:your )?references (?:for|about))\s+(.+)$/i))){
   await ensure();const term=normalize(m[1]),rows=exactRows(term);const result=rows.length?rows:P.search(data.records,term,3);
   return {...(result.length?answer("I found "+result.length+" matching stored reference(s). These are retrieved excerpts or notes, not independently verified answers.",result):answer("No stored reference for “"+term+"”. Ask me to learn "+term+" or research "+term+".")),topic:term};
  }
  // Only use stored knowledge automatically on clear exact-title questions; never silently send them to the web.
  const natural=text.match(/^(?:how does|how do)\s+(.+?)\s+work$/i)||text.match(/^what does\s+(.+?)\s+(?:mean|do)$/i)||text.match(/^(?:what is the meaning of|what is|what are|who is|who was|tell me about|explain)\s+(.+)$/i);
  if(natural&&ready){await ensure();const topic=normalize(natural[1]),rows=exactRows(topic);if(rows.length)return {...answer("I found this in my saved knowledge. Here are the source excerpts.",rows),topic}}
  return null;
 }
 function attach(parent,rows){for(const [index,r] of (rows||[]).entries()){const section=document.createElement("section");section.className="knowledge-reference";const title=document.createElement("strong");title.textContent=(index+1)+". "+r.source.title;const p=document.createElement("p");p.textContent=r.source.text;const source=document.createElement("small");source.textContent=r.source.publisher+" · "+r.source.license+" · "+(r.review?.state==="reviewed"?"Reviewed by you":"Not independently verified");section.append(title,p,source);if(r.source.url){const a=document.createElement("a");a.href=P.safeURL(r.source.url);a.target="_blank";a.rel="noopener noreferrer";a.textContent="Open source ↗";section.append(a)}parent.append(section)}}
 $("learningToggle").onclick=async()=>{try{const r=auto?stop():await start();notice(r.answer)}catch(e){notice(e.message)}};
 $("knowledgeImport").onchange=async e=>{const file=e.target.files[0];e.target.value="";if(!file||!ready||working)return;try{if(file.size>P.MAX_BACKUP)throw Error("Backup exceeds 32 MiB.");const incoming=await P.read(JSON.parse(await file.text()));if(!confirm("Merge "+incoming.records.length+" knowledge records?"))return;data=await db.update(s=>P.merge(s,incoming));notice("Knowledge backup imported.");update()}catch(e){notice(e.message)}};
 $("knowledgeExport").onclick=async()=>{try{await ensure();const pack=await P.make(data);S.download(new Blob([JSON.stringify(pack)],{type:"application/json"}),"aiden-knowledge-backup.json");notice("Knowledge backup exported.")}catch(e){notice(e.message)}};
 setInterval(()=>{if(auto&&ready&&!working&&!document.hidden&&Date.now()>=next)round().then(()=>{},e=>{auto=false;status=e.message;update()})},1000);
 (async()=>{try{const [r,d]=await Promise.all([fetch("./curriculum.json",{cache:"no-cache"}),db.read()]);if(!r.ok)throw Error("Curriculum unavailable. Upload all package files.");curriculum=C.curriculum(await r.json());data=d;ready=true;status=""}catch(e){initialError=e.message}update()})();
 root.AidenKnowledge={route,attach,round,start,stop,summary,publicSearch,preview:async()=>{await ensure();const extras=root.AidenAdaptive?await root.AidenAdaptive.budget():0;return {targets:extras?root.AidenAdaptiveCore.choose(curriculum,data,extras):C.choose(curriculum,data,1),cooldownUntil:data.cooldownUntil,working,extras}},cancelCurrent:()=>{if(!working||!controller)return false;controller.abort();return true},working:()=>working,stats:async()=>{await ensure();return {references:data.records.filter(r=>r.source).length,publicReferences:data.records.filter(r=>r.source?.kind==="wiki").length,rounds:data.rounds,tracks:C.totals(curriculum,data),active:auto,working,cooldownUntil:data.cooldownUntil}},lookup:async (term,publicOnly=false)=>{await ensure();return P.search(publicOnly?data.records.filter(r=>r.source?.kind!=="note"):data.records,normalize(term),4)},read:()=>data,ready:()=>ready};
})(globalThis);
