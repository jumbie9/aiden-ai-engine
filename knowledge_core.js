/* Fair learning scheduler + source validation. No remote scripts or AI providers. */
(function(root){
 "use strict";
 const P=root.AidenKnowledgePack||(typeof module!=="undefined"?require("./knowledge_pack.js"):null);
 const DAY=86400000,MIN=60000,API="https://en.wikipedia.org/w/api.php";
 const stamp=ms=>new Date(ms).toISOString(),norm=s=>String(s||"").replace(/_/g," ").normalize("NFKC").trim().toLowerCase();
 function curriculum(raw){
  if(raw?.schema!=="aiden-curriculum-v1"||!Array.isArray(raw.targets)||raw.targets.length>11000||!Array.isArray(raw.tracks)||raw.tracks.length!==8)throw Error("Invalid curriculum.");
  const ids=new Set(),targets=raw.targets.map(t=>{const a=P.target(t);if(!a||ids.has(a.id))throw Error("Invalid or duplicate curriculum target "+t.id);ids.add(a.id);return a});
  return {tracks:raw.tracks.map((t,i)=>{if(t.id!==P.TRACKS[i]||typeof t.name!=="string"||t.name.length>60)throw Error("Invalid track.");return {id:t.id,name:t.name}}),targets};
 }
 function totals(c,data){
  const rows=[...c.targets,...data.custom],records=new Map(data.records.map(r=>[r.target.id,r]));
  return c.tracks.map(t=>{const ts=rows.filter(x=>x.track===t.id),rs=ts.map(x=>records.get(x.id)).filter(Boolean);return {...t,total:ts.length,retrieved:rs.filter(x=>x.source?.kind==="wiki").length,starter:rs.filter(x=>x.source?.kind==="starter").length,notes:rs.filter(x=>x.source?.kind==="note").length,attempted:rs.filter(x=>x.attempts>0).length,missing:rs.filter(x=>x.state==="missing").length,retry:rs.filter(x=>x.state==="retry").length,reviewed:rs.filter(x=>x.review?.state==="reviewed").length}})
 }
 function choose(c,data,perTrack=1,now=Date.now(),tracks=P.TRACKS){
  const old=new Map(data.records.map(x=>[x.target.id,x])),all=[...c.targets,...data.custom],out=[];
  const eligible=t=>{const r=old.get(t.id);return !r||r.state!=="note"&&(r.nextDue<=now)};
  for(const track of P.TRACKS.filter(t=>tracks.includes(t))){
   const eligibleRows=all.filter(t=>t.track===track&&eligible(t)).sort((a,b)=>{
    const ra=old.get(a.id),rb=old.get(b.id),priority=t=>t.id.includes(":custom-")?0:1;
    const phase=r=>!r||r.attempts===0?0:r.source?.kind==="wiki"?2:1;
    return Number(rb?.detail==="Prioritized by user.")-Number(ra?.detail==="Prioritized by user.")||phase(ra)-phase(rb)||priority(a)-priority(b)||a.priority-b.priority||(ra?.nextDue||0)-(rb?.nextDue||0)||a.id.localeCompare(b.id)
   });out.push(...eligibleRows.slice(0,Math.max(1,Math.min(2,perTrack))))
  }return out;
 }
 function url(rows){
  if(!rows.length||rows.length>16||rows.some(t=>!P.target(t)))throw Error("Invalid learning batch.");
  const p=new URLSearchParams({action:"query",prop:"extracts|revisions|pageprops",rvprop:"ids|timestamp",ppprop:"disambiguation",exintro:"1",explaintext:"1",exchars:"1200",exlimit:String(rows.length),redirects:"1",titles:rows.map(x=>x.title).join("|"),format:"json",formatversion:"2",origin:"*",maxlag:"5"});
  return API+"?"+p;
 }
 function parseResponse(input,rows,now=Date.now()){
  if(!input||input.error||!Array.isArray(input.query?.pages))throw Error("Public reference response was invalid.");
  const redirects=new Map();
  for(const r of [...(input.query.normalized||[]),...(input.query.redirects||[])])if(typeof r.from==="string"&&typeof r.to==="string")redirects.set(norm(r.from),norm(r.to));
  const pages=new Map(input.query.pages.map(p=>[norm(p.title),p]));
  return rows.map(t=>{
   let key=norm(t.title);const seen=new Set();
   while(redirects.has(key)&&!seen.has(key)&&seen.size<10){seen.add(key);key=redirects.get(key)}
   const p=pages.get(key),rev=p?.revisions?.[0];
   if(!p||p.missing||p.invalid||p.ns!==0||p.pageprops?.disambiguation!==undefined||/\(disambiguation\)$/i.test(p.title)||typeof p.extract!=="string"||/may refer to\s*:/i.test(p.extract.slice(0,200))||p.extract.trim().length<70||!Number.isSafeInteger(p.pageid)||!Number.isSafeInteger(rev?.revid)||!Number.isFinite(Date.parse(rev?.timestamp)))return {target:t,source:null,detail:"No unambiguous matching public reference returned."};
   // Explicit title redirects are preserved; a broad redirect is not a verified match.
   const source=P.source({kind:"wiki",title:p.title,publisher:"Wikipedia contributors",license:"CC BY-SA; see linked article for attribution and terms",text:p.extract.trim().slice(0,1800),fetchedAt:stamp(now),pageId:p.pageid,revision:rev.revid,revisionAt:rev.timestamp,url:"https://en.wikipedia.org/w/index.php?oldid="+rev.revid});
   return {target:t,source,detail:source?(norm(t.title)===key?"Title matched; source retrieved.":"Source retrieved through a title redirect; review relevance."):"No valid revision metadata."}
  });
 }
 function apply(data,results,now=Date.now()){
  const map=new Map(data.records.map(r=>[r.target.id,r]));
  for(const a of results){
   const prev=map.get(a.target.id),attempts=(prev?.attempts||0)+1;
   const row={target:a.target,state:a.source?"retrieved":"missing",attempts,nextDue:now+(a.source?7:30)*DAY,updated:stamp(now),detail:a.detail};
   if(a.source){row.source=a.source;if(prev?.source?.revision===a.source.revision&&prev.review)row.review=prev.review}
   else if(prev?.source?.kind==="wiki"){row.source=prev.source;if(prev.review)row.review=prev.review;row.detail+=" Previous reference retained."}
   else if(prev?.source){row.state=prev.state;row.source=prev.source;if(prev.review)row.review=prev.review;row.detail+=" Starter reference retained."}
   map.set(row.target.id,row)
  }
  return P.cleanData({...data,records:[...map.values()],rounds:data.rounds+1,cooldownUntil:now+MIN});
 }
 function retry(data,rows,message,delay,now=Date.now()){
  const map=new Map(data.records.map(r=>[r.target.id,r]));
  for(const t of rows){
   const prev=map.get(t.id),attempts=(prev?.attempts||0)+1,nextDue=now+Math.max(delay,Math.min(DAY,5*MIN*2**Math.min(attempts-1,8)));
   const row={target:t,state:prev?.source&&prev.source.kind!=="wiki"?prev.state:"retry",attempts,nextDue,updated:stamp(now),detail:String(message).slice(0,350)};
   if(prev?.source)row.source=prev.source;if(prev?.review)row.review=prev.review;map.set(t.id,row)
  }return P.cleanData({...data,records:[...map.values()],cooldownUntil:now+Math.max(MIN,delay),rounds:data.rounds+1});
 }
 function retryAfter(value,now=Date.now()){let ms=Number(value)*1000;if(value&&!Number.isFinite(ms))ms=Date.parse(value)-now;return Math.min(DAY,Math.max(5*MIN,Number.isFinite(ms)?ms:0))}
 class SourceError extends Error{constructor(message,delay=5*MIN){super(message);this.delay=delay}}
 async function fetchBatch(rows,{signal,fetcher=root.fetch,now=Date.now()}={}){
  const response=await fetcher(url(rows),{credentials:"omit",redirect:"error",cache:"no-store",signal,headers:{"Api-User-Agent":"AidenKnowledgeHub/1.0 (https://github.com/jumbie9/aiden-knowledge-hub)"}});
  if(response.status===429||response.status===503)throw new SourceError("Public source is rate limited or busy. Learning paused before retry.",retryAfter(response.headers.get("Retry-After"),now));
  if(!response.ok)throw new SourceError("Public source returned HTTP "+response.status+".");
  const text=await response.text();if(text.length>1500000)throw new SourceError("Reference response exceeded the allowed size.");
  let value;try{value=JSON.parse(text)}catch{throw new SourceError("Public source returned invalid JSON.")}
  if(["maxlag","ratelimited","readonly"].includes(value.error?.code))throw new SourceError("Public source requested a pause.");
  if(value.error)throw new SourceError("Public reference API returned "+String(value.error.code||"an error").slice(0,80)+".");
  try{return parseResponse(value,rows,now)}catch(e){throw new SourceError("Public reference data was incomplete or malformed.")}
 }
 root.AidenKnowledgeCore={curriculum,totals,choose,url,parseResponse,apply,retry,retryAfter,fetchBatch,SourceError,DAY,MIN};
 if(typeof module!=="undefined")module.exports=root.AidenKnowledgeCore;
})(globalThis);
