/* Evidence-based responses over the device library. Source provenance, not truth certification. */
(function(root){
 "use strict";
 const DAY=86400000;
 const tidy=s=>String(s||"").trim().replace(/\s+/g," ");
 const key=s=>tidy(s).normalize("NFKC").toLowerCase();
 function identity(r){const s=r.source;return s.kind==="wiki"?"wiki:"+s.pageId:s.kind+":"+key(s.title)}
 function unique(rows){const seen=new Set();return rows.filter(r=>r?.source&&r.source.kind!=="note").filter(r=>{const id=identity(r);if(seen.has(id))return false;seen.add(id);return true})}
 function assess(rows,topic,now=Date.now()){
  const found=rows.filter(r=>r?.source&&r.source.kind!=="note"),distinct=unique(found),wiki=distinct.filter(r=>r.source.kind==="wiki"),starter=distinct.filter(r=>r.source.kind==="starter");
  const stale=wiki.filter(r=>now-Date.parse(r.source.fetchedAt)>7*DAY),failed=wiki.filter(r=>["missing","retry"].includes(r.state)),reviewed=distinct.filter(r=>r.review?.state==="reviewed"),needs=distinct.filter(r=>r.review?.state==="needs-check");
  const exact=distinct.filter(r=>[r.target.name,r.target.title,r.source.title].some(v=>key(v)===key(topic)));
  return {rows:distinct,matched:found.length,wiki:wiki.length,starter:starter.length,duplicates:found.length-distinct.length,stale:stale.length,failed:failed.length,reviewed:reviewed.length,needs:needs.length,exact:exact.length,publishers:[...new Set(wiki.map(r=>r.source.publisher))]};
 }
 function excerpt(r){
  const text=tidy(r.source.text),first=text.match(/^(.{35,280}?[.!?])(?:\s|$)/);
  return first?first[1]:text.slice(0,280)+(text.length>280?"…":"");
 }
 function description(a){return a.wiki+" distinct public articles, "+a.starter+" offline starter references; "+a.duplicates+" duplicate article entries collapsed. "+a.stale+" public excerpts retrieved more than seven days ago; "+a.failed+" retained after unsuccessful refresh. "+a.reviewed+" user-reviewed and "+a.needs+" marked for checking."}
 function compare(rows,topic,now=Date.now(),mode="review"){
  const a=assess(rows,topic,now);
  if(!a.rows.length)return {answer:"I don't have a matching public or starter reference for “"+topic+"”. I cannot verify an answer from that evidence. Ask me to research this public topic if you want to retrieve references.",sources:[],tool:"knowledge",topic};
  const excerpts=a.rows.slice(0,4).map((r,i)=>"["+ (i+1)+"] "+r.source.title+": "+excerpt(r));
  const limitations=(a.exact?"At least one title matches the requested topic.":"These are keyword matches; topic relevance still needs checking.")+" "+(a.wiki===0?"Only offline starter material is available.":a.publishers.length<2?"The public articles come from one publisher (Wikipedia contributors); different articles are not independent corroboration.":"Publisher labels alone do not establish source independence.")+" I have not checked the underlying claims against independent primary sources.";
  const title=mode==="answer"?"Here is what my saved references say about “"+topic+"” (extractive, not a model-generated conclusion):":"My evidence review for “"+topic+"”:";
  return {answer:title+"\n"+excerpts.join("\n\n")+"\n\nEvidence: "+description(a)+"\nAssessment: "+limitations+"\nNext step: "+(a.stale||a.failed?"Refresh the outdated or failed references after the public-source cooldown.":"Review original linked articles and independent authoritative evidence if accuracy matters."),sources:a.rows.slice(0,4),tool:"knowledge",topic,context:{kind:"knowledge",topic,sources:a.rows.slice(0,4),assessment:description(a)+" "+limitations}};
 }
 function audit(rows,now=Date.now()){
  const a=assess(rows,"",now);
  return {answer:"Saved-reference quality audit (local metadata only):\n"+description(a)+"\n"+(a.wiki?"Public provenance: Wikipedia revision links are stored.":"No public revision links available.")+"\nExcluded private notes. Retrieval does not prove accuracy, fluency or understanding. Different articles from the same encyclopedia do not constitute independent corroboration. No network request was made.",tool:"knowledge"};
 }
 const core={unique,assess,compare,audit,excerpt};root.AidenEvidenceCore=core;if(typeof module!=="undefined")module.exports=core;
 if(!root.AidenKnowledge)return;
 async function route(q,previous){
  const t=String(q).trim().replace(/[.!?]+$/,"");let m;
  if(/^(?:audit (?:your )?(?:knowledge|references|sources)|check (?:your )?(?:knowledge|reference) quality|how reliable is your knowledge)$/i.test(t)){
   await root.AidenKnowledge.stats();return audit(root.AidenKnowledge.read().records);
  }
  if(/^(?:review|compare|assess|check|verify) (?:the |your )?(?:sources|evidence|references)(?: from (?:that|the last) (?:search|response))?$/i.test(t)){
   if(previous?.kind!=="knowledge"||!previous.sources?.length)return {answer:"There are no source references in the last research response. Ask me to compare sources for a topic, or research it first.",tool:"status"};
   return compare(previous.sources,previous.topic||"the last topic");
  }
  if((m=t.match(/^(?:compare|review|assess|verify|check) (?:the |your )?(?:sources|evidence|references)(?: for| about| on)\s+(.+)$/i))||
     (m=t.match(/^verify what you know about\s+(.+)$/i))){
   return compare(await root.AidenKnowledge.lookup(m[1],true),m[1]);
  }
  if((m=t.match(/^(?:answer (?:using|from) (?:your |saved )?knowledge(?: about| on)?|explain (?:using|from) (?:your |saved )?knowledge(?: about| on)?)[ :]+(.+)$/i))){
   return compare(await root.AidenKnowledge.lookup(m[1],true),m[1],Date.now(),"answer");
  }
  if(/^(?:what are your uncertainties|how reliable is (?:this|that)|what is your confidence|how confident are you)$/i.test(t)&&previous?.kind==="knowledge"){
   return {answer:previous.assessment||"The last response used saved references, but I have not independently verified the claims. Ask me to review the sources.",tool:"knowledge",sources:previous.sources||[],context:previous};
  }
  return null;
 }
 root.AidenEvidence={route};
})(globalThis);
