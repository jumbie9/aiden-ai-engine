/* Live learning-budget policy: bounded rule-generated source, interpreted by SafeJS.
   The approved revision controls real grouped learning rounds, never the page's executable scripts. */
(function(root){
 "use strict";
 const P=root.AidenKnowledgePack||(typeof module!=="undefined"?require("./knowledge_pack.js"):null);
 const C=root.AidenKnowledgeCore||(typeof module!=="undefined"?require("./knowledge_core.js"):null);
 const J=root.AidenSafeJS||(typeof module!=="undefined"?require("./safe-js.js"):null);
 const LIMITS=[0,2,4],MAX_HISTORY=12;
 const validExtra=n=>LIMITS.includes(n),iso=v=>typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v));
 function source(extras){if(!validExtra(extras))throw Error("Unknown learning budget.");return "function quota(rank) {\n  if (rank < "+extras+") { return 2; }\n  return 1;\n}\n";}
 function entry(extras,label,at=new Date().toISOString()){return {extras,source:source(extras),label,at}}
 const blank=()=>({revision:0,active:entry(0,"Balanced baseline","2026-12-24T00:00:00.000Z"),history:[]});
 function cleanEntry(e){if(!e||!validExtra(e.extras)||e.source!==source(e.extras)||!iso(e.at)||typeof e.label!=="string"||!e.label.trim()||e.label.length>100)throw Error("Invalid learning policy revision.");return entry(e.extras,e.label,e.at)}
 function validate(s){if(!s||!Number.isSafeInteger(s.revision)||s.revision<0||s.revision>1e9||!Array.isArray(s.history)||s.history.length>MAX_HISTORY)throw Error("Invalid adaptive policy.");return {revision:s.revision,active:cleanEntry(s.active),history:s.history.map(cleanEntry)}}
 function priority(tracks,rounds=0){
  const turn=((rounds%8)+8)%8;
  return [...tracks].filter(t=>P.TRACKS.includes(t.id)&&t.total>0).sort((a,b)=>a.retrieved/a.total-b.retrieved/b.total||((P.TRACKS.indexOf(a.id)-turn+8)%8)-((P.TRACKS.indexOf(b.id)-turn+8)%8));
 }
 function quota(extras,rank){if(!Number.isInteger(rank)||rank<0||rank>7)throw Error("Invalid track rank.");return J.run(source(extras),"quota",[rank])}
 function choose(curriculum,data,extras,now=Date.now()){
  const base=C.choose(curriculum,data,1,now),two=C.choose(curriculum,data,2,now);
  const selected=new Set(base.map(t=>t.id)),tracks=priority(C.totals(curriculum,data),data.rounds).filter(t=>base.some(x=>x.track===t.id));
  for(const [rank,t] of tracks.entries()){
   const candidate=two.find(x=>x.track===t.id&&!selected.has(x.id));
   if(quota(extras,rank)===2&&candidate){base.push(candidate);selected.add(candidate.id)}
  }
  return base; // One per due track before any extra. No extra network request.
 }
 function recommend(stats,current){
  const counts=stats.tracks.reduce((s,t)=>({attempted:s.attempted+t.attempted,failed:s.failed+t.missing+t.retry}),{attempted:0,failed:0});
  if(counts.attempted>=8&&counts.failed/counts.attempted>=.35)return {extras:0,reason:"At least 35% of attempted target records currently report missing or retry. Prefer the smaller batch while inspecting failures."};
  if(counts.attempted<8)return {extras:2,reason:"Limited retrieval history. A two-slot pilot keeps one target per due track and expands the two lowest-coverage tracks."};
  return {extras:4,reason:"Current missing/retry record share is below 35%. Allocate up to four extra slots to the lowest-coverage tracks, keeping all eight eligible tracks in every round."};
 }
 function checks(extras){
  const results=[],test=(name,fn)=>{try{results.push({name,passed:fn()===true})}catch{results.push({name,passed:false})}};
  const tracks=P.TRACKS.map(id=>({id,name:id})),targets=tracks.flatMap(t=>[0,1,2].map(i=>({id:t.id+":t"+i,track:t.id,name:t.id+" "+i,title:t.id+" "+i,priority:i})));
  const c={tracks,targets},now=Date.UTC(2026,11,24),d=P.empty(),rows=()=>choose(c,d,extras,now);
  test("Allowed source returns only 1 or 2",()=>Array.from({length:8},(_,i)=>quota(extras,i)).every(n=>n===1||n===2));
  test("All eight eligible tracks represented",()=>new Set(rows().map(t=>t.track)).size===8);
  test("Exact bounded budget and no duplicate IDs",()=>rows().length===8+extras&&new Set(rows().map(t=>t.id)).size===rows().length);
  test("No track receives more than two slots",()=>P.TRACKS.every(k=>rows().filter(t=>t.track===k).length<=2));
  test("Lowest-coverage due track first for extra slot",()=>{
   if(!extras)return true;
   const weighted={...d,records:targets.filter(t=>t.track!=="arts"&&t.priority===0).map(t=>({target:t,state:"retrieved",attempts:1,nextDue:now+1,source:{kind:"wiki"}}))};
   return choose(c,weighted,extras,now).filter(t=>t.track==="arts").length===2});
  test("Skipped notes and future due dates",()=>{
   const blocked={...d,records:[{target:targets[0],state:"note",nextDue:0},{target:targets[1],state:"retry",nextDue:now+1}]};
   const picked=choose(c,blocked,extras,now);return picked.every(x=>x.id!==targets[0].id&&x.id!==targets[1].id)&&picked.some(x=>x.id===targets[2].id)});
  test("No work invented when all targets not due",()=>choose(c,{...d,records:targets.map(t=>({target:t,state:"retry",nextDue:now+1}))},extras,now).length===0);
  test("Tie priority rotates between rounds",()=>priority(C.totals(c,d),1)[0].id===P.TRACKS[1]);
  return results;
 }
 function activate(state,extras,expectedRevision,at=new Date().toISOString()){
  const s=validate(state);if(s.revision!==expectedRevision)throw Error("Learning policy changed in another tab. Propose again.");
  if(!validExtra(extras)||!checks(extras).every(t=>t.passed))throw Error("Learning-policy test gate failed.");
  if(s.active.extras===extras)return s;
  return validate({revision:s.revision+1,active:entry(extras,"Tested adaptive policy",at),history:[s.active,...s.history].slice(0,MAX_HISTORY)});
 }
 function rollback(state,expectedRevision,at=new Date().toISOString()){
  const s=validate(state);if(s.revision!==expectedRevision||!s.history.length)throw Error("No matching earlier learning policy.");
  const prior=s.history[0];if(!checks(prior.extras).every(t=>t.passed))throw Error("Earlier policy failed current tests.");
  return validate({revision:s.revision+1,active:entry(prior.extras,"Restored prior policy",at),history:[s.active,...s.history].slice(0,MAX_HISTORY)});
 }
 const core={source,blank,validate,priority,quota,choose,recommend,checks,activate,rollback};root.AidenAdaptiveCore=core;if(typeof module!=="undefined")module.exports=core;
 if(!root.AidenDeviceStore||typeof document==="undefined")return;
 const db=root.AidenDeviceStore.open("aiden-adaptive-learning-v1","policy","active",validate,blank);
 let candidate=null;
 async function read(){return db.read()}
 const ans=(answer,context={kind:"policy"})=>({answer,tool:"self",context});
 function report(tests){return tests.map(t=>(t.passed?"PASS":"FAIL")+" — "+t.name).join("\n")}
 async function priorities(){
  const s=await root.AidenKnowledge.stats(),state=await read(),ranked=priority(s.tracks,s.rounds);
  return ans("Learning priorities ranked by retrieved coverage (ties rotate each round):\n"+ranked.map((t,i)=>(i+1)+". "+t.name+": "+t.retrieved+"/"+t.total+" retrieved ("+(100*t.retrieved/t.total).toFixed(2)+"%)").join("\n")+"\nActive batch budget: up to "+(8+state.active.extras)+" targets in one grouped request, one per eligible track before any extras. Due dates, consent and backoff still apply. This ranking measures coverage, not mastery.");
 }
 async function plan(){
  const p=await root.AidenKnowledge.preview(),rows=p.targets;
  const wait=Math.ceil(Math.max(0,p.cooldownUntil-Date.now())/1000);
  return ans("Next learning-round plan (preview only):\n1. "+(p.working?"Wait for the active retrieval.":wait?"Respect the public-source cooldown: "+wait+" seconds remaining.":"Request your permission to retrieve public topics.")+"\n2. Select due references from all eligible study tracks using the active learning policy. Current selection: "+rows.length+" titles, maximum "+(8+p.extras)+".\n"+(rows.length?rows.map(t=>"• "+t.track+": "+t.name).join("\n"):"No targets currently due.")+"\n3. Retrieve them together, retain revision metadata, and save valid results.\n4. Review missing references, retrieval coverage and quality; report real outcomes.\nThis is a preview, not a completed task. Say “Learn across all subjects” to run the next permitted round. Selection may change before execution.");
 }
 async function propose(){
  const state=await read(),stats=await root.AidenKnowledge.stats(),next=recommend(stats,state.active.extras);
  const baseline=checks(state.active.extras),tested=checks(next.extras),passed=baseline.every(t=>t.passed)&&tested.every(t=>t.passed);
  candidate=passed&&state.active.extras!==next.extras?{revision:state.revision,extras:next.extras}:null;
  return ans("I reviewed my retrieval records and generated a learning-policy source proposal.\n"+next.reason+"\nCurrent maximum: "+(8+state.active.extras)+"; proposed maximum: "+(8+next.extras)+" targets.\n\n"+source(next.extras)+"\nBaseline: "+baseline.filter(t=>t.passed).length+"/"+baseline.length+"; candidate: "+tested.filter(t=>t.passed).length+"/"+tested.length+" functional checks.\n"+report(tested)+"\n"+(!passed?"Test gate failed; no activation allowed.":!candidate?"The current budget already matches my recommendation. No change proposed.":"Proposal stored for this tab. Say “Approve learning upgrade” after reviewing it. No live policy changed yet.")+"\nThe tests exercise the actual scheduler on synthetic targets, not live network quality. This updates only a bounded learning-policy program, not model weights. I cannot silently rewrite or deploy the running application.");
 }
 async function approve(){
  const p=candidate;if(!p)return ans("No pending tested learning upgrade. Ask me to propose a self-improvement first.");
  if(root.AidenKnowledge.working())return ans("Wait for the active learning round to finish before changing the policy.");
  const current=await read();if(current.revision!==p.revision){candidate=null;return ans("The policy changed. Ask me to propose a new improvement.")};
  const stats=await root.AidenKnowledge.stats(),now=recommend(stats,current.active.extras);
  if(now.extras!==p.extras){candidate=null;return ans("Retrieval conditions changed. Ask for a fresh self-improvement proposal.");}
  if(!confirm("Activate the tested learning-policy program? The next undirected round may retrieve up to "+(8+p.extras)+" titles in one request. This changes a local policy, not GitHub."))return ans("Learning upgrade not activated.");
  const saved=await db.update(s=>activate(s,p.extras,p.revision));candidate=null;
  return ans("Learning policy revision "+saved.revision+" activated. Future undirected learning rounds can select up to "+(8+saved.active.extras)+" due targets across all eight tracks. Directed topic rounds remain at up to eight. Prior policy retained; say “Rollback learning upgrade” to restore it.");
 }
 async function undo(){
  const state=await read();if(!state.history.length)return ans("No earlier learning policy is saved.");
  if(root.AidenKnowledge.working())return ans("Wait for the learning round to finish before rolling back.");
  if(!confirm("Restore the prior tested learning budget?"))return ans("Rollback cancelled.");
  const saved=await db.update(s=>rollback(s,state.revision));candidate=null;
  return ans("Restored the prior policy as revision "+saved.revision+". Active maximum: "+(8+saved.active.extras)+" targets per undirected round.");
 }
 async function route(q){const t=String(q).trim().replace(/[.!?]+$/,"");
  if(/^(?:plan (?:your |the |my )?(?:next )?learning (?:round|session)|show(?: me)? (?:your )?learning plan|plan (?:your |my )?learning)$/i.test(t))return plan();
  if(/^(?:show(?: me)? (?:your )?learning priorities|what will you learn next|what should you study next)$/i.test(t))return priorities();
  if(/^(?:propose (?:a )?self[- ]improvement|run (?:a )?self[- ]improvement cycle|improve yourself|improve your own code|improve your learning code|review your learning strategy|optimize your learning)$/i.test(t))return propose();
  if(/^(?:approve|activate) (?:the )?learning (?:upgrade|policy)$/i.test(t))return approve();
  if(/^(?:rollback|roll back|restore) (?:the )?(?:previous )?learning (?:upgrade|policy)$/i.test(t))return undo();
  if(/^(?:show(?: me)? (?:your )?(?:learning policy|improvement history))$/i.test(t)){const s=await read();return ans("Active learning policy revision "+s.revision+" · "+(8+s.active.extras)+" maximum titles.\n"+s.active.source+"\nRetained prior policies:\n"+(s.history.map((h,i)=>(i+1)+". "+h.label+" · "+(8+h.extras)+" titles · "+h.at).join("\n")||"None yet."))}
  return null;
 }
 root.AidenAdaptive={read,route,priorities,propose,clearProposal:()=>{candidate=null},budget:async()=>{try{return (await read()).active.extras}catch{return 0}}};
})(globalThis);
