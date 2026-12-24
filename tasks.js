/* Device-local allow-listed workflow planner and checkpointed executor.
   No model-generated commands, unattended cloud jobs, or automatic deployment. */
(function(root){
 "use strict";
 const MAX=20,LEASE=120000,STEPS={research:["Retrieve public references","Review source provenance","Write extractive report"],learning:["Preview the next grouped round","Retrieve one all-subject batch","Assess saved reference retrieval","Measure saved goals"],code:["Run protected programming tests","Record findings and next steps"],improvement:["Inspect the draft file and behavior tests","Generate and gate a candidate file","Re-test the staged draft and report"]};
 const st=["planned","running","paused","complete","cancelled"],iso=x=>typeof x==="string"&&x.length<=40&&Number.isFinite(Date.parse(x)),uid=x=>Number.isSafeInteger(x)&&x>=1&&x<=1e9;
 const blank=()=>({nextId:1,tasks:[]});
 function plan(spec){
  const t=String(spec).trim().replace(/[.!?]+$/,"");let m;
  if((m=t.match(/^(?:research|study|find information about)\s+(.+)$/i))){
   let topic=m[1].replace(/\s+(?:and then|and)\s+(?:review (?:the )?sources|write (?:a )?(?:summary|report)|summarize (?:the )?results)$/i,"").trim();
   // Research topics remain subject to the existing public-search validation and confirmation.
   if(!topic||topic.length>150||/[\x00-\x1f\x7f|#]|https?:\/\/|@\S+|\b(?:password|passcode|secret|api[ -]?key|private key|access token|social security number|credit card number|my address)\b/i.test(topic))throw Error("Use a short public research topic, not confidential data, credentials or a URL.");
   if(/^(?:all subjects|everything|across all subjects)$/i.test(topic))return {kind:"learning",topic:"All eight study tracks"};
   return {kind:"research",topic};
  }
  if(/^(?:learn across all subjects|learn all subjects|learn everything|run (?:a )?learning (?:round|session|sprint)|review (?:my |your )?learning)$/i.test(t))return {kind:"learning",topic:"All eight study tracks"};
  if(/^(?:review (?:the |my |your )?(?:code|project|draft)|run (?:the )?(?:code |regression )?tests|test (?:the |my |your )?(?:code|project|draft))$/i.test(t))return {kind:"code",topic:"Programming draft"};
  if((m=t.match(/^(?:improve file|revise file|propose (?:an )?improvement to)\s+([-a-z0-9_./]+)\s*:\s*(.+)$/i))){
   if(!/^[-a-z0-9_./]+\.m?js$/i.test(m[1])||m[1].includes("..")||m[1].startsWith("/")||m[1].length>80||m[1].length+m[2].length+2>150)throw Error("Choose a short JavaScript draft path and focused improvement request.");
   return {kind:"improvement",topic:m[1]+": "+m[2]};
  }
  return null;
 }
 function validate(s){
  if(!s||!uid(s.nextId)||!Array.isArray(s.tasks)||s.tasks.length>MAX)throw Error("Invalid task ledger.");
  const ids=new Set(),tasks=s.tasks.map(t=>{
   if(!t||!uid(t.id)||t.id>=s.nextId||ids.has(t.id)||!Object.hasOwn(STEPS,t.kind)||typeof t.topic!=="string"||!t.topic.trim()||t.topic.length>150||!st.includes(t.status)||!iso(t.created)||!iso(t.updated)||!Number.isInteger(t.next)||t.next<0||t.next>STEPS[t.kind].length||!Array.isArray(t.logs)||t.logs.length!==t.next||!Array.isArray(t.refs)||t.refs.length>4||typeof t.note!=="string"||t.note.length>500)throw Error("Invalid workflow record.");
   if(t.status==="complete"&&t.next!==STEPS[t.kind].length||t.status!=="complete"&&t.next===STEPS[t.kind].length)throw Error("Inconsistent task completion.");
   if(t.kind==="research"){if(plan("research "+t.topic)?.kind!=="research")throw Error("Invalid saved research topic.");}else if(t.kind==="improvement"){if(plan("improve file "+t.topic)?.kind!=="improvement")throw Error("Invalid improvement task.");}else if(t.topic!==(t.kind==="learning"?"All eight study tracks":"Programming draft"))throw Error("Invalid task subject.");
   const logs=t.logs.map((l,i)=>{if(!l||l.step!==i||typeof l.text!=="string"||!l.text.trim()||l.text.length>2400||!iso(l.at))throw Error("Invalid workflow checkpoint.");return {step:i,text:l.text,at:l.at}});
   const seen=new Set(),refs=t.refs.map(r=>{if(!r||typeof r.id!=="string"||!/^[a-z]+:[a-z0-9-]{1,48}$/.test(r.id)||!Number.isSafeInteger(r.revision)||r.revision<1||seen.has(r.id))throw Error("Invalid saved task reference.");seen.add(r.id);return {id:r.id,revision:r.revision}});
   const lease=t.lease;if(t.status==="running"?(!lease||typeof lease.token!=="string"||!/^[a-f0-9]{32}$/.test(lease.token)||!Number.isFinite(lease.until)):lease!==null)throw Error("Invalid workflow lease.");
   ids.add(t.id);return {id:t.id,kind:t.kind,topic:t.topic,status:t.status,created:t.created,updated:t.updated,next:t.next,logs,refs,note:t.note,lease:lease?{token:lease.token,until:lease.until}:null};
  });return {nextId:s.nextId,tasks};
 }
 function add(s,p,now=Date.now()){
  s=validate(s);if(!p||!Object.hasOwn(STEPS,p.kind)||s.tasks.length>=MAX)throw Error("Choose a supported task or clear completed tasks.");
  const at=new Date(now).toISOString(),t={id:s.nextId,kind:p.kind,topic:p.topic,status:"planned",created:at,updated:at,next:0,logs:[],refs:[],note:"",lease:null};
  return validate({nextId:s.nextId+1,tasks:[...s.tasks,t]});
 }
 function replace(s,id,fn){s=validate(s);if(!s.tasks.some(t=>t.id===id))throw Error("Task #"+id+" was not found.");return validate({...s,tasks:s.tasks.map(t=>t.id===id?fn(t):t)})}
 function claim(s,id,token,now=Date.now()){return replace(s,id,t=>{
  if(["complete","cancelled"].includes(t.status))throw Error("This task is already "+t.status+". Restart it to run again.");
  if(t.status==="running"&&t.lease.until>now)throw Error("Task is already running in a tab. If that tab was closed, retry after its two-minute recovery lease expires.");
  return {...t,status:"running",note:"",updated:new Date(now).toISOString(),lease:{token,until:now+LEASE}};
 })}
 function owned(t,token){if(t.status!=="running"||t.lease.token!==token)throw Error("Task ownership changed. Stop this execution.");}
 function advance(s,id,token,text,refs=null,now=Date.now()){return replace(s,id,t=>{
  owned(t,token);const at=new Date(now).toISOString(),next=t.next+1,done=next===STEPS[t.kind].length;
  return {...t,next,logs:[...t.logs,{step:t.next,text:String(text).slice(0,2400),at}],refs:refs===null?t.refs:refs,updated:at,status:done?"complete":"running",lease:done?null:{token,until:now+LEASE},note:done?"All planned steps recorded. Review findings.":""};
 })}
 function pause(s,id,token,note,now=Date.now()){return replace(s,id,t=>{owned(t,token);return {...t,status:"paused",lease:null,updated:new Date(now).toISOString(),note:String(note).slice(0,500)}})}
 function cancel(s,id,now=Date.now()){return replace(s,id,t=>{if(t.status==="running"&&t.lease.until>now)throw Error("Stop the active task before cancelling.");if(t.status==="complete")throw Error("Completed task is already finished.");return {...t,status:"cancelled",lease:null,updated:new Date(now).toISOString(),note:"Cancelled by user."}})}
 function restart(s,id,now=Date.now()){return replace(s,id,t=>{if(t.status==="running"&&t.lease.until>now)throw Error("Stop the active task before restarting.");return {...t,status:"planned",next:0,logs:[],refs:[],lease:null,updated:new Date(now).toISOString(),note:"Restarted by user."}})}
 const core={STEPS,blank,plan,validate,add,claim,advance,pause,cancel,restart};root.AidenTaskCore=core;if(typeof module!=="undefined")module.exports=core;
 if(!root.AidenDeviceStore||typeof document==="undefined")return;
 const $=id=>document.getElementById(id),db=root.AidenDeviceStore.open("aiden-workflows-v1","tasks","state",validate,blank);
 const ans=(answer,extra={})=>({answer,tool:"self",...extra});
 function status(s){if($("taskStatus"))$("taskStatus").textContent=s.tasks.filter(t=>!["complete","cancelled"].includes(t.status)).length+" open · "+s.tasks.filter(t=>t.status==="complete").length+" completed";if($("taskClear"))$("taskClear").disabled=false}
 async function read(){const s=await db.read();status(s);return s}
 async function update(fn){const s=await db.update(fn);status(s);return s}
 const byId=(s,id)=>s.tasks.find(t=>t.id===id);
 function format(t,details=true){
  return "Task #"+t.id+" · "+t.topic+" · "+t.status+" ("+t.next+"/"+STEPS[t.kind].length+" steps)"+(details?"\n"+STEPS[t.kind].map((x,i)=>(i+1)+". "+(i<t.next?"[done] ":"[pending] ")+x+(i<t.next?"\n"+t.logs[i].text:"")).join("\n\n")+(t.note?"\n\n"+t.note:""):"");
 }
 async function sourceRows(t,strict=false){
  if(!t.refs.length)return [];
  await root.AidenKnowledge.stats();const records=root.AidenKnowledge.read().records;
  const rows=t.refs.map(x=>records.find(r=>r.target.id===x.id&&r.source?.kind==="wiki"&&r.source.revision===x.revision)).filter(Boolean);
  if(strict&&rows.length!==t.refs.length)throw Error("The exact source revisions in this task are no longer available in the current library. Restart this task to retrieve fresh evidence.");
  return rows;
 }
 const refsOf=rows=>rows.filter(r=>r.source?.kind==="wiki").slice(0,4).map(r=>({id:r.target.id,revision:r.source.revision}));
 function setStage(message,cancel=null){if(typeof stage==="function")stage(message,cancel)}
 const interrupted=()=>typeof stopRequested!=="undefined"&&stopRequested;
 async function executeStep(t){
  const k=t.next;
  setStage("Task #"+t.id+" · "+(k+1)+"/"+STEPS[t.kind].length+": "+STEPS[t.kind][k],(t.kind==="research"&&k===0||t.kind==="learning"&&k===1)?"knowledge":null);
  if(t.kind==="research"){
   if(k===0){
    const r=await root.AidenKnowledge.publicSearch(t.topic),rows=(r.sources||[]).filter(x=>x.source?.kind==="wiki");
    if(r.outcome||interrupted()||!rows.length)return {pause:r.answer||"No public references retrieved.",stopped:r.outcome==="stopped"||interrupted(),error:r.outcome==="error"};
    return {text:r.answer,refs:refsOf(rows)};
   }
   const rows=await sourceRows(t,true);
   if(!rows.length)return {pause:"No exact source records. Restart this task."};
   if(k===1){const a=root.AidenEvidenceCore.compare(rows,t.topic);return {text:a.context?.assessment||a.answer};}
   return {text:root.AidenRequestRouter.digest(rows)+"\nThis extractive report does not establish independent verification."};
  }
  if(t.kind==="learning"){
   if(k===0){const p=await root.AidenKnowledge.preview();return {text:"Preview: "+p.targets.length+" due targets, limit "+(8+p.extras)+", across "+new Set(p.targets.map(x=>x.track)).size+" tracks. Cooldown remaining: "+Math.max(0,Math.ceil((p.cooldownUntil-Date.now())/1000))+" seconds. The next execution re-evaluates due targets."};}
   if(k===1){
    const before=await root.AidenKnowledge.stats(),r=await root.AidenKnowledge.route("Learn across all subjects"),after=await root.AidenKnowledge.stats();
    if(r.outcome||interrupted()||!r.sources?.length)return {pause:r.answer||"No successful grouped retrieval.",stopped:r.outcome==="stopped"||interrupted(),error:r.outcome==="error"};
    return {text:r.answer+"\nNet public target records: "+before.publicReferences+" → "+after.publicReferences+"; recorded rounds: "+before.rounds+" → "+after.rounds+".",refs:refsOf(r.sources)};
   }
   if(k===2){const r=await root.AidenGoals.route("Run knowledge assessment");return {text:r.answer};}
   const s=await root.AidenGoals.summary();return {text:s.active+" goals in progress, "+s.done+" targets reached, "+s.assessments+" saved retrieval assessments. Goal counts measure reference coverage, not mastery."};
  }
  if(t.kind==="improvement"){
   const path=t.topic.split(":")[0],task=t.topic.slice(path.length+2);
   if(k===0){
    await root.AidenDeveloper.stats();const d=root.AidenDeveloper.read(),file=d.draft.files.find(f=>f.path===path);
    if(!file)return {pause:"No existing draft file "+path+". Import or create a small JavaScript file first."};
    const tests=root.AidenDevCore.suite(root.AidenDevCore.head(d).project.tests,d.draft.tests).filter(x=>x.file===path);
    if(!tests.length)return {pause:"Add at least one behavior test for "+path+" before running this task."};
    if(!root.AidenDevCore.validPath(path))return {pause:"Invalid draft file path."};
    return {text:"Found "+path+" ("+file.text.length+" source characters) and "+tests.length+" protected/current test case(s). The candidate step will recheck the current draft before generation."};
   }
   if(k===1){
    if(!root.AidenBrowserChat.ready())return {pause:"Load Browser AI, then resume. No candidate was generated."};
    const r=await root.AidenDeveloper.route("Propose improvement to "+path+": "+task),report=r.dev?.report;
    if(interrupted())return {pause:"Improvement stopped.",stopped:true};
    if(!report?.canTested||report.failed||!r.answer.includes("Test gate passed"))return {pause:r.answer||"Candidate not staged. Review tests, then resume."};
    return {text:r.answer+" Candidate staged with user confirmation; the approved checkpoint was not modified."};
   }
   const r=await root.AidenDeveloper.route("Run code tests"),report=r.dev?.report;
   if(!report||report.failed||report.invalid||!report.canTested)return {pause:r.answer||"Current draft is no longer eligible for tested approval."};
   return {text:r.answer+" No approval or publication was performed. Review the source diff and ask to approve the exact tested checkpoint separately."};
  }
  if(k===0){
   const r=await root.AidenDeveloper.route("Run code tests"),report=r.dev?.report;
   if(!report)return {pause:r.answer||"No actual test report was available."};
   return {text:r.answer+"\n"+report.result.slice(0,12).map(x=>(x.passed?"PASS":"FAIL")+" "+x.id+" — "+x.message).join("\n")};
  }
  return {text:"Review the recorded baseline/candidate results and any unsupported or untested files before changing code. This workflow does not modify or approve the draft. Re-run code tests against the current draft before asking to approve."};
 }
 async function taskAnswer(t,outcome="response"){
  const sources=await sourceRows(t);return ans(format(t)+(t.status==="paused"?"\nSay “Resume task "+t.id+"” when ready.":"")+(t.refs.length!==sources.length?"\nSome recorded source revisions are no longer available in the current library.":""),
   {outcome,sources,...(t.kind==="research"&&sources.length?{topic:t.topic,context:{kind:"knowledge",topic:t.topic,sources}}:{})});
 }
 async function execute(id){
  let state=await read(),t=byId(state,id);if(!t)return ans("Task #"+id+" does not exist.");
  if(t.status==="complete")return taskAnswer(t);
  if(t.status==="cancelled")return ans(format(t)+"\nSay “Restart task "+id+"” to create a fresh run.");
  const token=crypto.randomUUID().replaceAll("-","");state=await update(s=>claim(s,id,token));t=byId(state,id);let outcome="response";
  try{
   while(t.status==="running"){
    if(interrupted()){state=await update(s=>pause(s,id,token,"Stopped by user."));t=byId(state,id);outcome="stopped";break;}
    const r=await executeStep(t);
    if(r.pause||interrupted()){state=await update(s=>pause(s,id,token,r.pause||"Stopped by user."));t=byId(state,id);outcome=r.stopped||interrupted()?"stopped":r.error?"error":"response";break;}
    state=await update(s=>advance(s,id,token,r.text,r.refs||null));t=byId(state,id);
   }
  }catch(e){outcome=e.name==="AbortError"||interrupted()?"stopped":"error";try{state=await update(s=>pause(s,id,token,e.message||"Task failed."));t=byId(state,id)}catch{throw e}}
  return taskAnswer(t,outcome);
 }
 async function route(q){const t=String(q).trim().replace(/[.!?]+$/,"");let m;
  if((m=t.match(/^(plan|create|start|do) (?:a )?task\s*:\s*(.+)$/i))){
   const p=plan(m[2]);if(!p)return ans("I can plan these bounded workflow types: research a public topic, learn across all subjects, review code, or improve a small tested JavaScript file. Example: Plan task: research Guyanese Creole.");
   const s=await update(v=>add(v,p)),task=s.tasks.at(-1);if(/^(?:start|do)$/i.test(m[1]))return execute(task.id);
   return ans(format(task)+"\nPlan saved; no task step has run. Say “Run task "+task.id+"” to execute it.");
  }
  if(/^(?:show|list) (?:me )?(?:your |my |saved )?(?:tasks|workflows|task plans)$/i.test(t)){const s=await read();return ans(s.tasks.length?"Saved tasks:\n"+s.tasks.map(x=>format(x,false)).join("\n")+"\nUse Show task #, Run task #, Resume task # or Cancel task #.":"No saved tasks. Say “Plan task: research a public topic”.")}
  if((m=t.match(/^(?:show|review) task\s+#?(\d+)$/i))){const task=byId(await read(),Number(m[1]));return task?taskAnswer(task):ans("Task not found.");}
  if((m=t.match(/^(?:run|resume|continue|execute) task\s+#?(\d+)$/i)))return execute(Number(m[1]));
  if((m=t.match(/^cancel task\s+#?(\d+)$/i))){const s=await update(v=>cancel(v,Number(m[1])));return ans(format(byId(s,Number(m[1]))));}
  if((m=t.match(/^restart task\s+#?(\d+)$/i))){if(!confirm("Reset this task's saved step reports? Existing knowledge and developer projects remain."))return ans("Restart cancelled.");const s=await update(v=>restart(v,Number(m[1])));return ans(format(byId(s,Number(m[1])))+"\nRun it again when ready.");}
  return null;
 }
 if($("taskClear"))$("taskClear").onclick=async()=>{try{if(confirm("Clear saved task plans and reports? Keep knowledge and other device data.")){await update(s=>{if(s.tasks.some(t=>t.status==="running"&&t.lease.until>Date.now()))throw Error("Stop running tasks before clearing.");return blank()});notice("Task ledger cleared.")}}catch(e){notice(e.message)}};
 read().catch(e=>{if($("taskStatus"))$("taskStatus").textContent=e.message});
 root.AidenTasks={route,read,summary:async()=>{const s=await read();return {open:s.tasks.filter(t=>!["complete","cancelled"].includes(t.status)).length,completed:s.tasks.filter(t=>t.status==="complete").length}}};
})(globalThis);
