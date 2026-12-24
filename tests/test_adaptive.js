const assert=require("node:assert/strict"),P=require("../knowledge_pack"),C=require("../knowledge_core"),A=require("../adaptive_policy"),E=require("../evidence");
const curr=C.curriculum(require("../curriculum.json")),now=Date.UTC(2026,11,24);
for(const n of [0,2,4]){
 assert.ok(A.checks(n).every(t=>t.passed),JSON.stringify(A.checks(n)));
 const rows=A.choose(curr,P.empty(),n,now);
 assert.equal(rows.length,8+n);
 assert.equal(new Set(rows.map(t=>t.track)).size,8);
 assert.ok(rows.every(x=>P.target(x)));
}
const baseline=A.blank();
const upgraded=A.activate(baseline,2,0);
assert.equal(upgraded.active.extras,2);assert.equal(upgraded.revision,1);
assert.throws(()=>A.activate(upgraded,4,0),/another tab/);
assert.throws(()=>A.validate({...upgraded,active:{...upgraded.active,source:"function quota(rank){return 99;}"}}),/Invalid/);
assert.throws(()=>A.activate(baseline,99,0),/failed/);
assert.equal(A.rollback(upgraded,1).active.extras,0);
const stats={tracks:C.totals(curr,P.empty())};assert.equal(A.recommend(stats,0).extras,2);
assert.equal(A.recommend({tracks:stats.tracks.map(t=>({...t,attempted:10,missing:4,retry:0}))},4).extras,0);
assert.equal(A.recommend({tracks:stats.tracks.map(t=>({...t,attempted:10,missing:1,retry:0}))},0).extras,4);
const base=C.choose(curr,P.empty(),1,now);
const row=(i,pageId,days,state="retrieved",kind="wiki")=>({target:base[i],state,review:i===0?{state:"reviewed"}:undefined,source:{kind,title:"Test topic "+i,publisher:"Wikipedia contributors",text:"This is a fabricated source fixture for a test. It has several words.",pageId,fetchedAt:new Date(now-days*86400000).toISOString()}});
const rows=[row(0,1,9,"retry"),row(1,1,1),row(2,2,1),row(3,3,0,"note","note")];
const a=E.assess(rows,"Test topic 0",now);
assert.equal(a.wiki,2);assert.equal(a.duplicates,1);assert.equal(a.stale,1);assert.equal(a.failed,1);assert.equal(a.reviewed,1);assert.equal(a.exact,1);
const review=E.compare(rows,"Test topic 0",now);
assert.equal(review.sources.length,2);assert.match(review.answer,/not independent corroboration/);assert.match(review.answer,/not checked the underlying claims/);
assert.match(E.compare([],"unknown",now).answer,/cannot verify/);
assert.match(E.audit(rows,now).answer,/Excluded private notes/);
console.log("PASS: real scheduler across 8, 10 and 12 targets; fairness, bounded source execution, exact tested policy revision, conflicts, rollback, conservative recommendation, evidence provenance, stale/failed/duplicate detection and private-note exclusion.");
