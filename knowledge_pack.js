/* Portable Aiden knowledge format. Plain text records, no executable imports.
   Shared unchanged between Knowledge Hub and Aiden's browser reader. */
(function(root){
 "use strict";
 const MAX_RECORDS=12000,MAX_BACKUP=32*1024*1024,SCHEMA="aiden-knowledge-v1",TRACKS=["human","programming","math","science","technology","world","society","arts"];
 const ID=/^[a-z]+:[a-z0-9-]{1,48}$/;
 const str=(v,n)=>typeof v==="string"&&v.length<=n?v:null;
 function safeURL(v){
  if(!str(v,2048))return null;
  try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password?u.href:null}catch{return null}
 }
 function iso(v){return typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v))}
 function target(t){
  if(!t||!ID.test(t.id)||!TRACKS.includes(t.track)||!t.id.startsWith(t.track+":")||!str(t.name,150)||!t.name.trim()||!str(t.title,200)||!t.title.trim()||/[\u0000-\u001f\u007f|#]/.test(t.title)||!Number.isInteger(t.priority)||t.priority<0||t.priority>10000)return null;
  return {id:t.id,track:t.track,name:t.name,title:t.title,priority:t.priority};
 }
 function source(s){
  if(!s||!str(s.title,220)||!s.title.trim()||!str(s.publisher,120)||!str(s.license,160)||!str(s.text,1800)||!s.text.trim()||!iso(s.fetchedAt))return null;
  const out={title:s.title,publisher:s.publisher,license:s.license,text:s.text,fetchedAt:s.fetchedAt};
  if(s.kind==="wiki"){
   const url=safeURL(s.url);if(!url||!Number.isSafeInteger(s.pageId)||s.pageId<1||!Number.isSafeInteger(s.revision)||s.revision<1||!iso(s.revisionAt))return null;
   const u=new URL(url);if(u.hostname!=="en.wikipedia.org"||u.port||u.pathname!=="/w/index.php"||u.searchParams.get("oldid")!==String(s.revision)||[...u.searchParams.keys()].join(",")!=="oldid"||u.hash)return null;
   return {...out,kind:"wiki",url,pageId:s.pageId,revision:s.revision,revisionAt:s.revisionAt};
  }
  if(s.kind==="starter")return {...out,kind:"starter"};
  if(s.kind==="note"){const url=s.url?safeURL(s.url):null;if(s.url&&!url)return null;return {...out,kind:"note",...(url?{url}:{})}}
  return null;
 }
 function record(r){
  const t=target(r?.target);if(!t||!["retrieved","starter","note","missing","retry"].includes(r.state)||!Number.isInteger(r.attempts)||r.attempts<0||r.attempts>1e6||!Number.isFinite(r.nextDue)||r.nextDue<0||!iso(r.updated)||!str(r.detail,400))return null;
  let s=r.source?source(r.source):null;if(r.source&&!s)return null;
  if((r.state==="retrieved"&&s?.kind!=="wiki")||(r.state==="starter"&&s?.kind!=="starter")||(r.state==="note"&&s?.kind!=="note")||(["missing","retry"].includes(r.state)&&s&&s.kind!=="wiki"))return null;
  let review=null;if(r.review){
   if(!["reviewed","needs-check"].includes(r.review.state)||!str(r.review.note,1000)||!iso(r.review.at))return null;
   const url=r.review.url?safeURL(r.review.url):null;if(r.review.url&&!url)return null;
   review={state:r.review.state,note:r.review.note,at:r.review.at,...(url?{url}:{})};
  }
  return {target:t,state:r.state,attempts:r.attempts,nextDue:r.nextDue,updated:r.updated,detail:r.detail,...(s?{source:s}:{}),...(review?{review}:{})};
 }
 function cleanData(d){
  if(!d||!Array.isArray(d.custom)||!Array.isArray(d.records)||d.custom.length>1000||d.records.length>MAX_RECORDS||!Number.isFinite(d.cooldownUntil)||d.cooldownUntil<0||!Number.isSafeInteger(d.rounds)||d.rounds<0||d.rounds>1e9)throw Error("Invalid knowledge backup format or size.");
  const custom=[],records=[],ids=new Set(),recordIds=new Set();
  for(const t of d.custom){const a=target(t);if(!a||!/^\w+:custom-[a-z0-9-]+$/.test(a.id)||ids.has(a.id))throw Error("Invalid or duplicate custom target.");ids.add(a.id);custom.push(a)}
  for(const r of d.records){const a=record(r);if(!a||recordIds.has(a.target.id))throw Error("Invalid or duplicate knowledge record.");recordIds.add(a.target.id);records.push(a)}
  return {custom,records,cooldownUntil:d.cooldownUntil,rounds:d.rounds};
 }
 // Canonical JSON is key-sorted and compact, so Python and JS can interchange it.
 function canonical(v){
  if(v===null||typeof v!=="object")return JSON.stringify(v);
  if(Array.isArray(v))return "["+v.map(canonical).join(",")+"]";
  return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}";
 }
 async function sha(value){if(!root.crypto?.subtle)throw Error("Secure browser context required for backup checks.");const b=new TextEncoder().encode(canonical(value));return [...new Uint8Array(await root.crypto.subtle.digest("SHA-256",b))].map(x=>x.toString(16).padStart(2,"0")).join("")}
 async function make(data){const payload=cleanData(data);return {schema:SCHEMA,created:new Date().toISOString(),payload,sha256:await sha(payload)}}
 async function read(value){
  if(!value||value.schema!==SCHEMA||!iso(value.created)||!/^\w{64}$/.test(value.sha256||""))throw Error("Not an Aiden Knowledge Hub backup.");
  const payload=cleanData(value.payload);
  if(await sha(payload)!==value.sha256)throw Error("Backup digest mismatch. File is damaged or modified.");
  return payload;
 }
 const empty=()=>({custom:[],records:[],cooldownUntil:0,rounds:0});
 function merge(current,incoming){
  const a=cleanData(current),b=cleanData(incoming),custom=new Map(a.custom.map(x=>[x.id,x])),records=new Map(a.records.map(x=>[x.target.id,x]));
  for(const x of b.custom)if(!custom.has(x.id))custom.set(x.id,x);
  for(const x of b.records){
   const old=records.get(x.target.id);
   if(!old){records.set(x.target.id,x);continue}
   // Prefer retained evidence over a new failed attempt; never lose an existing
   // source merely because a later imported research attempt did not find one.
   if((x.source&&!old.source)||(!!x.source===!!old.source&&Date.parse(x.updated)>Date.parse(old.updated))){
    const same=x.source&&old.source&&x.source.kind===old.source.kind&&x.source.text===old.source.text&&x.source.revision===old.source.revision;
    records.set(x.target.id,same&&old.review&&(!x.review||Date.parse(old.review.at)>Date.parse(x.review.at))?{...x,review:old.review}:x);
   }else if(x.review&&x.source&&old.source&&x.source.kind===old.source.kind&&x.source.text===old.source.text&&x.source.revision===old.source.revision&&(!old.review||Date.parse(x.review.at)>Date.parse(old.review.at)))records.set(x.target.id,{...old,review:x.review});
  }
  return cleanData({custom:[...custom.values()],records:[...records.values()],cooldownUntil:Math.max(a.cooldownUntil,b.cooldownUntil),rounds:Math.max(a.rounds,b.rounds)});
 }
 const STOP=new Set("what where when which how who why can could would should please tell show about does did is are was were the and for with you your my me have has from that this learn learned independently knowledge study reference search facts".split(" "));
 function tokens(s){return [...new Set((String(s).toLowerCase().normalize("NFKC").match(/[\p{L}\p{N}]+/gu)||[]).filter(w=>w.length>=2&&!STOP.has(w)))]}
 function search(records,q,limit=20){
  const phrase=String(q).trim().toLowerCase(),w=tokens(phrase);
  if(!phrase)return [];
  return records.filter(r=>r.source).map(r=>{
   const heading=(r.target.name+" "+r.target.title+" "+r.source.title).toLowerCase();
   const ht=new Set(tokens(heading)),bt=new Set(tokens(r.source.text));
   let score=w.reduce((sum,t)=>sum+(ht.has(t)?6:0)+(bt.has(t)?1:0),0);
   if([r.target.name,r.target.title,r.source.title].some(x=>x.toLowerCase()===phrase))score+=30;else if(w.length&&heading.includes(phrase)&&phrase.length>1)score+=15;
   return {record:r,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||Date.parse(b.record.updated)-Date.parse(a.record.updated)).slice(0,limit).map(x=>x.record);
 }
 root.AidenKnowledgePack={MAX_RECORDS,MAX_BACKUP,TRACKS,target,source,record,cleanData,canonical,sha,make,read,merge,empty,search,safeURL};
 if(typeof module!=="undefined")module.exports=root.AidenKnowledgePack;
})(globalThis);
