const assert=require("node:assert/strict"),P=require("../knowledge_pack"),G=require("../knowledge_graph"),T=require("../tasks"),M=require("../recall");
const at="2026-12-24T00:00:00.000Z",rows=[
 ["science","quantum","Quantum computing","Quantum computing uses quantum states."],
 ["math","quantum-math","Quantum mechanics","Quantum mechanics describes linear algebra and quantum states."],
 ["math","algebra","Linear algebra","Linear algebra studies vector spaces."],
 ["world","history","History of Peru","A reference about Peru and historical events."]
].map(([track,id,title,text],i)=>({target:{track,id:track+":"+id,name:title,title,priority:0},state:"retrieved",attempts:1,nextDue:0,updated:at,detail:"Fixture",source:{kind:"wiki",title,text,publisher:"Fixture",license:"Fixture only",fetchedAt:at,pageId:i+1,revision:i+10,revisionAt:at,url:"https://en.wikipedia.org/w/index.php?oldid="+(i+10)}}));
const duplicate={...rows[0],target:{...rows[0].target,id:"science:duplicate"}};
const privateNote={...rows[0],target:{...rows[0].target,id:"science:private"},state:"note",source:{kind:"note",title:"Confidential",publisher:"Private",license:"Private",text:"Quantum private data",fetchedAt:at}};
const g=G.build([...rows,duplicate,privateNote]);assert.equal(g.nodes.size,4);
const a=g.find("Quantum computing"),b=g.find("Linear algebra"),c=g.find("History of Peru");
const path=g.path(a.id,b.id);assert.equal(path.edges.length,2);assert.equal(g.path(a.id,c.id),null);
assert.ok(path.edges.every(e=>e.terms.length));assert.equal(g.find("absent knowledge"),null);
assert.ok(g.neighbors(a.id).some(e=>e.kind==="shared title term"));
assert.equal(T.plan("Learn across all subjects").kind,"learning");assert.equal(T.plan("Review code").kind,"code");assert.equal(T.plan("Improve file calculator.js: simplify addition").kind,"improvement");assert.throws(()=>T.plan("Improve file ../calculator.js: unsafe path"),/JavaScript draft path/);
assert.equal(T.plan("Research Guyanese Creole and review sources").topic,"Guyanese Creole");assert.throws(()=>T.plan("Research my password"),/public research topic/);
assert.equal(T.plan("Transfer funds"),null);
const now=Date.parse(at),token="a".repeat(32),other="b".repeat(32);
let s=T.add(T.blank(),T.plan("Research quantum computing"),now);
assert.equal(s.tasks[0].status,"planned");s=T.claim(s,1,token,now);
assert.throws(()=>T.claim(s,1,other,now+1000),/already running/);
s=T.advance(s,1,token,"Retrieved reference",[{id:"science:quantum",revision:10}],now+1000);
assert.equal(s.tasks[0].next,1);assert.throws(()=>T.advance(s,1,other,"wrong",null,now),/ownership/);
s=T.pause(s,1,token,"Cooldown",now+2000);assert.equal(s.tasks[0].next,1);assert.equal(s.tasks[0].status,"paused");
s=T.claim(s,1,other,now+3000);s=T.advance(s,1,other,"Reviewed",null,now+4000);s=T.advance(s,1,other,"Summary",null,now+5000);
assert.equal(s.tasks[0].status,"complete");assert.equal(s.tasks[0].logs.length,3);assert.equal(s.tasks[0].refs[0].revision,10);
assert.throws(()=>T.claim(s,1,token,now+6000),/already complete/);
s=T.restart(s,1,now+7000);assert.equal(s.tasks[0].logs.length,0);s=T.claim(s,1,token,now+8000);
s=T.claim(s,1,other,now+130000);assert.throws(()=>T.advance(s,1,token,"old",null,now+130001),/ownership/);
s=T.pause(s,1,other,"Paused",now+130002);s=T.cancel(s,1,now+130003);assert.equal(s.tasks[0].status,"cancelled");
const memory={notes:{enabled:false,notes:[{text:"private quantum data",at:now}]},corrections:{items:[{id:1,question:"What is quantum mechanics?",answer:"User provided information",at}]},history:{enabled:true,entries:[{who:"You",text:"We talked about quantum mechanics",at},{who:"You",text:"Search memory: quantum mechanics",at}]},tasks:{tasks:[{id:3,topic:"History of Peru",status:"complete",logs:[{text:"Discussed Peru"}],updated:at}]}};
const hits=M.search(memory,"quantum mechanics");assert.equal(hits.length,2);assert.ok(hits.every(x=>!x.text.includes("private quantum data")&&!x.text.startsWith("Search memory")));
assert.equal(M.search(memory,"quantum mechanics",{chatOnly:true}).length,1);
assert.equal(M.search({...memory,history:{enabled:false,entries:memory.history.entries}},"quantum mechanics",{chatOnly:true}).length,0);
assert.equal(M.search(memory,"Peru")[0].kind,"Task #3");
console.log("PASS: graph node validation/dedup/private exclusion, explicit lexical edge/path and bounded disconnected search; allow-listed plans, checked checkpoints, pause/resume, completion, restart, lease takeover and stale-owner rejection; opted-in scoped memory search and recursive search suppression.");
