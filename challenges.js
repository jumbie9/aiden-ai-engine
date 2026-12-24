/* A fixed, deterministic regression-style problem bank. Not a model IQ benchmark. */
(function(root){
 "use strict";
 const P=root.AidenKnowledgePack,A=root.AidenGraphCore,T=root.AidenTaskCore,M=root.AidenRecallCore,J=root.AidenSafeJS,N=root.AidenReasoning;
 const iso=x=>typeof x==="string"&&x.length<=40&&Number.isFinite(Date.parse(x));
 const names=["Arithmetic precedence","Percentage","Nonfinite result rejected","Restricted function logic","Safe source link validation","Research workflow plan","Private query rejected","Graph path on a synthetic reference set","Private note excluded from graph","Memory retrieval respects disabled stores","Image request interpretation","Adaptive policy fairness"];
 function fixtures(){
  const at="2026-01-01T00:00:00.000Z",rows=[
   ["science","quantum","Quantum computing","Quantum computing uses quantum states. These are synthetic diagnostic references."],
   ["math","quantum-math","Quantum mechanics","Quantum mechanics describes quantum states and linear algebra. This is a synthetic diagnostic reference."],
   ["math","algebra","Linear algebra","Linear algebra is related to vector spaces. This is a synthetic diagnostic reference."]
  ];
  return rows.map(([track,id,title,text],i)=>({target:{track,id:track+":"+id,name:title,title,priority:0},state:"retrieved",attempts:1,nextDue:0,updated:at,detail:"Synthetic diagnostic fixture.",source:{kind:"wiki",title,text,publisher:"Fixture publisher",license:"Diagnostic only",fetchedAt:at,pageId:i+1,revision:i+10,revisionAt:at,url:"https://en.wikipedia.org/w/index.php?oldid="+(i+10)}}));
 }
 function run(){
  const rows=fixtures(),tests=[
   ()=>N.evalExpression("2+3*4").result===14&&N.evalExpression("(2+3)*4").result===20,
   ()=>N.route("What is 15% of 80?").answer.includes("= 12"),
   ()=>N.route("Calculate 1/0").outcome==="error",
   ()=>J.run("function clamp(n){if(n<0){return 0;}return n;}","clamp",[-5])===0&&J.run("function clamp(n){if(n<0){return 0;}return n;}","clamp",[7])===7,
   ()=>P.safeURL("javascript:alert(1)")===null,
   ()=>T.plan("research photosynthesis").kind==="research"&&T.STEPS.research.length===3,
   ()=>{try{T.plan("research my password");return false}catch{return true}},
   ()=>{const g=A.build(rows),p=g.path(g.find("Quantum computing")?.id,g.find("Linear algebra")?.id);return !!p&&p.edges.length===2},
   ()=>{const g=A.build([...rows,{...rows[0],source:{...rows[0].source,kind:"note"}}]);return g.nodes.size===3&&[...g.nodes.values()].every(n=>n.row.source.kind!=="note")},
   ()=>M.search({notes:{enabled:false,notes:[{text:"private quantum phrase",at:1}]},history:{enabled:false,entries:[{text:"quantum phrase",who:"You",at:"2026-01-01"}]}},"quantum").length===0,
   ()=>root.AidenVision2.parse("Generate a neural image of a tree at sunset")?.subject==="tree",
   ()=>root.AidenAdaptiveCore.checks(4).every(x=>x.passed)
  ];
  return tests.map((f,i)=>{let passed=false;try{passed=f()===true}catch{}return {name:names[i],passed}});
 }
 root.AidenChallengeCore={run,names};if(typeof module!=="undefined")module.exports=root.AidenChallengeCore;
 if(!root.AidenDeviceStore)return;
 const blank=()=>({reports:[]});
 function validate(s){if(!s||!Array.isArray(s.reports)||s.reports.length>12)throw Error("Invalid diagnostic history.");return {reports:s.reports.map(r=>{if(!r||!iso(r.at)||!Array.isArray(r.results)||r.results.length!==names.length||r.results.some((x,i)=>!x||x.name!==names[i]||typeof x.passed!=="boolean"))throw Error("Invalid diagnostic report.");return {at:r.at,results:r.results.map(x=>({name:x.name,passed:x.passed}))}})}}
 const db=root.AidenDeviceStore.open("aiden-problem-checks-v1","checks","history",validate,blank);
 const ans=answer=>({answer,tool:"self"});
 async function route(q){const t=String(q).trim().replace(/[.!?]+$/,"");
  if(/^(?:run (?:a )?(?:reasoning|problem[- ]solving) assessment|test your (?:reasoning|problem[- ]solving))$/i.test(t)){
   const results=run(),passed=results.filter(x=>x.passed).length;
   await db.update(s=>({reports:[{at:new Date().toISOString(),results},...s.reports].slice(0,12)}));
   return ans("Local problem-solving diagnostic: "+passed+"/"+results.length+" checks passed.\n"+results.map(x=>(x.passed?"PASS":"FAIL")+" — "+x.name).join("\n")+"\nThese are fixed functional tests with synthetic fixtures where needed. They are not a test of model IQ, general reasoning ability, consciousness or live facts. No network calls or code publication.");
  }
  if(/^(?:show(?: me)? (?:your )?(?:reasoning|problem[- ]solving) (?:assessment|diagnostic) history)$/i.test(t)){const s=await db.read();return ans(s.reports.length?"Saved local diagnostic results:\n"+s.reports.map(r=>r.at+" · "+r.results.filter(x=>x.passed).length+"/"+names.length+" passed").join("\n")+"\nFixed functional tests only.":"No reasoning diagnostic history. Ask “Run reasoning assessment”.")}
  return null;
 }
 root.AidenChallenges={route};
})(globalThis);
