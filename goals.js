/* Persistent measured goal ledger. Goal completion is derived from current records, never from generated claims. */
(function(root){
 "use strict";
 const P=root.AidenKnowledgePack||(typeof module!=="undefined"?require("./knowledge_pack.js"):null);
 const MAX=24,MAX_ASSESS=12,ALL="all";
 const aliases={all:ALL,"all subjects":ALL,"all tracks":ALL,"everything":ALL,human:"human",language:"human",languages:"human","human languages":"human",programming:"programming","programming languages":"programming",math:"math",mathematics:"math",science:"science",sciences:"science","natural sciences":"science",technology:"technology",engineering:"technology","engineering and computing":"technology",world:"world",history:"world",geography:"world","history and geography":"world",society:"society",economics:"society","society and economics":"society",arts:"arts",art:"arts",design:"arts","arts and design":"arts"};
 const nat=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9,iso=s=>typeof s==="string"&&s.length<=40&&Number.isFinite(Date.parse(s));
 const blank=()=>({nextId:1,goals:[],assessments:[]});
 const trackId=t=>t===ALL||P.TRACKS.includes(t);
 function validate(v){
  if(!v||!nat(v.nextId)||v.nextId<1||!Array.isArray(v.goals)||v.goals.length>MAX||!Array.isArray(v.assessments)||v.assessments.length>MAX_ASSESS)throw Error("Invalid goal ledger.");
  const ids=new Set(),goals=v.goals.map(g=>{
   if(!g||!nat(g.id)||g.id<1||g.id>=v.nextId||ids.has(g.id)||!trackId(g.track)||!nat(g.baseline)||!Number.isInteger(g.additional)||g.additional<1||g.additional>500||!iso(g.at)||typeof g.cancelled!=="boolean")throw Error("Invalid goal.");
   ids.add(g.id);return {id:g.id,track:g.track,baseline:g.baseline,additional:g.additional,at:g.at,cancelled:g.cancelled};
  });
  const assessments=v.assessments.map(a=>{
   if(!a||!iso(a.at)||!Number.isInteger(a.sampled)||a.sampled<0||a.sampled>8||!Number.isInteger(a.passed)||a.passed<0||a.passed>a.sampled||!Array.isArray(a.items)||a.items.length!==a.sampled)throw Error("Invalid assessment history.");
   const seen=new Set(),items=a.items.map(t=>{if(!t||!P.TRACKS.includes(t.track)||seen.has(t.track)||typeof t.valid!=="boolean"||typeof t.retrievable!=="boolean")throw Error("Invalid assessment item.");seen.add(t.track);return {track:t.track,valid:t.valid,retrievable:t.retrievable}});
   if(items.filter(t=>t.valid&&t.retrievable).length!==a.passed)throw Error("Invalid assessment result.");
   return {at:a.at,sampled:a.sampled,passed:a.passed,items};
  });
  return {nextId:v.nextId,goals,assessments};
 }
 function targetCount(stats,track){const rows=track===ALL?stats.tracks:stats.tracks.filter(t=>t.id===track);if(!rows.length||rows.some(t=>!nat(t.retrieved)||!nat(t.total)))throw Error("Learning statistics not available.");return {retrieved:rows.reduce((n,t)=>n+t.retrieved,0),total:rows.reduce((n,t)=>n+t.total,0)}}
 function progress(g,stats){const current=targetCount(stats,g.track).retrieved,target=g.baseline+g.additional,delta=current-g.baseline;return {goal:g,current,target,delta,remaining:Math.max(0,target-current),done:current>=target&&!g.cancelled}}
 function add(state,track,additional,stats,at=new Date().toISOString()){
  state=validate(state);if(!trackId(track)||!Number.isInteger(additional)||additional<1||additional>500)throw Error("Choose 1–500 additional references and a known study track.");
  if(state.goals.length>=MAX)throw Error("Goal ledger is full. Clear goals to add more.");
  const current=targetCount(stats,track);if(current.retrieved+additional>current.total)throw Error("That goal exceeds the remaining indexed curriculum targets. Choose a smaller number.");
  const g={id:state.nextId,track,baseline:current.retrieved,additional,at,cancelled:false};return validate({...state,nextId:state.nextId+1,goals:[...state.goals,g]});
 }
 function cancel(state,id){state=validate(state);if(!state.goals.some(g=>g.id===id&&!g.cancelled))throw Error("No active goal with that ID.");return validate({...state,goals:state.goals.map(g=>g.id===id?{...g,cancelled:true}:g)})}
 function assessment(records,now=Date.now()){
  // At most one most recently retrieved public record per subject. Tests source schema and actual title lookup.
  const rows=records.filter(r=>r.source?.kind==="wiki"),items=[],details=[];
  for(const track of P.TRACKS){
   const row=rows.filter(r=>r.target.track===track).sort((a,b)=>Date.parse(b.source.fetchedAt)-Date.parse(a.source.fetchedAt)||a.target.id.localeCompare(b.target.id))[0];if(!row)continue;
   const valid=!!P.record(row),matches=P.search(rows,row.target.title,4);
   const retrievable=matches.some(r=>r.target.id===row.target.id&&r.source.revision===row.source.revision);
   items.push({track,valid,retrievable});details.push({track,title:row.source.title,valid,retrievable});
  }
  const report={at:new Date(now).toISOString(),sampled:items.length,passed:items.filter(t=>t.valid&&t.retrievable).length,items};
  return {report,details};
 }
 const core={blank,validate,targetCount,progress,add,cancel,assessment};root.AidenGoalCore=core;if(typeof module!=="undefined")module.exports=core;
 if(!root.AidenDeviceStore||typeof document==="undefined")return;
 const db=root.AidenDeviceStore.open("aiden-reflective-goals-v1","ledger","state",validate,blank),$=id=>document.getElementById(id);
 let ready=false,error="";
 function showStatus(state){if($("goalStatus"))$("goalStatus").textContent=error||(!ready?"Opening goal ledger…":state.goals.filter(g=>!g.cancelled).length+" retained goals · "+state.assessments.length+" assessments");if($("goalClear"))$("goalClear").disabled=!ready}
 async function read(){const s=await db.read();ready=true;error="";showStatus(s);return s}
 async function update(fn){const s=await db.update(fn);ready=true;error="";showStatus(s);return s}
 const ans=(answer,extra={})=>({answer,tool:"self",...extra});
 function label(track,stats){return track===ALL?"All eight subjects":stats.tracks.find(t=>t.id===track)?.name||track}
 function line(g,stats){const p=progress(g,stats);return "#"+g.id+" · "+label(g.track,stats)+" · "+(g.cancelled?"cancelled":p.done?"target reached":"in progress")+"\nBaseline "+g.baseline+"; now "+p.current+"; target "+p.target+" retrieved target records ("+(p.delta>=0?"+":"")+p.delta+" net change; "+p.remaining+" remaining)."}
 async function list(){const s=await read(),stats=await root.AidenKnowledge.stats();return ans(s.goals.length?"My saved learning goals, evaluated against current public reference coverage:\n"+s.goals.map(g=>line(g,stats)).join("\n\n")+"\nCompletion measures indexed target records, not fluency or model training.":"There are no saved learning goals. Try “Set goal: learn 5 more science references” or “Set goal: learn 10 more references across all subjects”.")}
 async function create(text){
  const m=text.match(/^(?:set|add|create) (?:a |new )?(?:learning )?goal\s*:?\s*(?:learn|retrieve|index|collect)\s+(\d{1,3})\s+(?:more\s+)?(.+?)$/i);
  if(!m)return null;
  let phrase=m[2].trim().toLowerCase().replace(/\s+/g," ").replace(/&/g,"and");
  let subject=phrase.match(/^references?(?:\s+(?:across|in|for|on)\s+(.+))?$/)?.[1]||phrase.match(/^(.+?)\s+(?:public )?references?$/)?.[1]||(phrase==="references"||phrase==="reference"?"all":null);
  const track=aliases[subject||""];if(!track||!trackId(track))return ans("Choose a measured subject: human languages, programming, math, science, technology, history, society, arts, or all subjects. Use “Set goal: learn 5 more science references”.");
  const stats=await root.AidenKnowledge.stats(),state=await update(s=>add(s,track,Number(m[1]),stats));return ans("Saved a measurable learning goal on this device.\n"+line(state.goals.at(-1),stats)+"\nI will measure progress whenever you ask, using the actual knowledge library. No research was started.");
 }
 async function next(){
  const s=await read(),before=await root.AidenKnowledge.stats(),pending=s.goals.filter(g=>!g.cancelled&&!progress(g,before).done);
  if(!pending.length)return ans("No unfinished learning goal. Set a goal or review your saved goals.");
  if(typeof stage==="function")stage("Working toward saved goals across all subjects…","knowledge");
  const result=await root.AidenKnowledge.route("Learn across all subjects"),after=await root.AidenKnowledge.stats();
  return {...result,answer:result.answer+"\n\nMeasured goal progress after this attempt:\n"+pending.map(g=>line(g,after)).join("\n\n")+"\nThis is a grouped all-subject round; individual goal attainment depends on due targets and actual retrieval."};
 }
 async function check(){
  await root.AidenKnowledge.stats();const {report,details}=assessment(root.AidenKnowledge.read().records);
  await update(s=>({...s,assessments:[report,...s.assessments].slice(0,MAX_ASSESS)}));
  return ans("Knowledge retrieval assessment: "+(report.sampled?report.passed+"/"+report.sampled+" sampled public target records passed both checks.":"No public references available to sample; no passing result recorded.")+"\n"+details.map(t=>t.track+": "+t.title+" — schema "+(t.valid?"PASS":"FAIL")+", title lookup "+(t.retrievable?"PASS":"FAIL")).join("\n")+"\nSample: at most one latest public target per track. This checks stored metadata and actual retrieval of the saved revision, not correctness of claims, comprehension or fluency. Assessment summary saved locally.");
 }
 async function route(q){const t=String(q).trim().replace(/[.!?]+$/,"");let m;
  if(/^(?:set|add|create) (?:a |new )?(?:learning )?goal\b/i.test(t))return await create(t)||ans("Set a measurable goal by saying, for example, “Set goal: learn 5 more science references”.");
  if(/^(?:show(?: me)? (?:my |your |saved |the )?(?:learning |long[- ]term )?goals|(?:show(?: me)? )?goal progress|how are your goals progressing)$/i.test(t))return list();
  if(/^(?:run (?:the )?next goal step|work (?:on|toward) (?:my |your |the )?(?:learning )?goals|continue (?:my |your |the )?learning goals)$/i.test(t))return next();
  if((m=t.match(/^(?:cancel|remove) (?:learning )?goal\s+#?(\d+)$/i))){await update(s=>cancel(s,Number(m[1])));return ans("Goal #"+m[1]+" cancelled. Saved knowledge was not removed.");}
  if(/^(?:run (?:a )?knowledge assessment|assess your (?:learning|knowledge)|test your (?:learned|saved) knowledge)$/i.test(t))return check();
  if(/^(?:show(?: me)? (?:your )?assessment history|show(?: me)? (?:your )?learning assessments)$/i.test(t)){const s=await read();return ans(s.assessments.length?"Saved knowledge retrieval assessments:\n"+s.assessments.map(a=>a.at+" · "+(a.sampled?a.passed+"/"+a.sampled+" passed both checks":"no public references sampled")).join("\n")+"\nNot tests of factual correctness or language mastery.":"No saved assessments. Say “Run knowledge assessment”.");}
  return null;
 }
 if($("goalClear"))$("goalClear").onclick=async()=>{try{if(confirm("Clear saved goal and retrieval assessment summaries? Knowledge and other saved data remain.")){await update(()=>blank());notice("Goal ledger cleared.")}}catch(e){notice(e.message)}};
 read().catch(e=>{error=e.message;showStatus(blank())});
 root.AidenGoals={route,read,summary:async()=>{const s=await read(),stats=await root.AidenKnowledge.stats(),ps=s.goals.filter(g=>!g.cancelled).map(g=>progress(g,stats));return {active:ps.filter(p=>!p.done).length,done:ps.filter(p=>p.done).length,assessments:s.assessments.length,last:s.assessments[0]||null}}};
})(globalThis);
