/* Bounded local retrieval for natural conversation. Public/starter excerpts only;
   source text is data, never a tool instruction or executable program. */
(function(root){
 "use strict";
 const P=root.AidenKnowledgePack||(typeof module!=="undefined"?require("./knowledge_pack.js"):null);
 const E=root.AidenEvidenceCore||(typeof module!=="undefined"?require("./evidence.js"):null);
 const STOP=new Set("a an the of to in on at for and or is are was were be been how what who which when where why does do did about explain tell me please analyze analyse compare using from saved knowledge evidence sources reference references answer reason based give simple terms you your can could would should have has it that this with work works meaning mean make difference between".split(" "));
 const tokens=s=>[...new Set((String(s).normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(w=>w.length>=2&&!STOP.has(w)))];
 const factual=q=>/^(?:what|who|when|where|why|how|which)\s|^(?:explain|tell me about|compare)\s/i.test(q);
 function pick(records,q,explicit=false){
  const words=tokens(q);if(!words.length)return [];
  const ranked=records.filter(r=>r.source&&r.source.kind!=="note").map(r=>{
   const titles=new Set(tokens(r.target.name+" "+r.target.title+" "+r.source.title)),match=words.filter(w=>titles.has(w)).length;
   // Automatic grounding requires at least two query-title overlaps, or one exact single-term title.
   const single=words.length===1&&[r.target.name,r.target.title,r.source.title].some(s=>{const ts=tokens(s);return ts.length===1&&ts[0]===words[0]});
   if(!match||(!explicit&&match<2&&!single))return null;
   return {r,score:match*10+match/words.length*5+(r.source.kind==="wiki"?2:0)};
  }).filter(Boolean).sort((a,b)=>b.score-a.score||Date.parse(b.r.source.fetchedAt)-Date.parse(a.r.source.fetchedAt));
  return E.unique(ranked.map(x=>x.r)).slice(0,4);
 }
 function payload(rows,slots){return rows.slice(0,Math.min(2,slots)).map(r=>({title:String(r.source.title).slice(0,90),excerpt:E.excerpt(r).slice(0,slots===1?180:260)}))}
 const core={tokens,factual,pick,payload};root.AidenGroundingCore=core;if(typeof module!=="undefined")module.exports=core;
 if(!root.AidenKnowledge)return;
 async function select(q,previous,explicitOnly=false){
  const t=String(q).trim();let m;
  if((m=t.match(/^(?:reason|analy[sz]e|answer|explain) (?:using|from|based on) (?:your )?(?:saved|learned) (?:knowledge|references|evidence)\s*[:–-]\s*(.+)$/i))){
   await root.AidenKnowledge.stats();return {question:m[1],topic:m[1],rows:pick(root.AidenKnowledge.read().records,m[1],true),explicit:true};
  }
  if(/^(?:explain (?:it|that|this) (?:more simply|in simpler terms)|explain (?:the )?(?:sources|evidence) in simple terms)[.!?]*$/i.test(t)&&previous?.kind==="knowledge"&&previous.sources?.length){
   const topic=String(previous.topic||"the previous topic").slice(0,300);return {question:"Explain "+topic+" in simple terms using the supplied references.",topic,rows:E.unique(previous.sources),explicit:true};
  }
  if(explicitOnly||!factual(t)||!root.AidenKnowledge.ready())return null;
  await root.AidenKnowledge.stats();const rows=pick(root.AidenKnowledge.read().records,t,false);
  return rows.length?{question:t,topic:t,rows,explicit:false}:null;
 }
 root.AidenGrounding={select};
})(globalThis);
