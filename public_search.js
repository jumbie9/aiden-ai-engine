/* One bounded MediaWiki full-text search request with plain-text extracts and revision metadata. */
(function(root){
 "use strict";
 const P=root.AidenKnowledgePack,C=root.AidenKnowledgeCore;
 const BASE="https://en.wikipedia.org/w/api.php",LIMIT=4;
 function clean(q){const s=String(q||"").trim().replace(/\s+/g," ");if(!s||s.length>150||/[\x00-\x1f\x7f|#]/.test(s)||/@\S+|https?:\/\/|\b(?:password|passcode|secret|api[ -]?key|private key|access token|social security number|credit card number|my address)\b/i.test(s))throw Error("Enter a short public topic, not a URL, email, credential or private information.");return s}
 function url(term){const params=new URLSearchParams({action:"query",generator:"search",gsrsearch:clean(term),gsrnamespace:"0",gsrlimit:String(LIMIT),gsrsort:"relevance",prop:"extracts|revisions|pageprops",rvprop:"ids|timestamp",ppprop:"disambiguation",exintro:"1",explaintext:"1",exchars:"1200",exlimit:String(LIMIT),format:"json",formatversion:"2",origin:"*",maxlag:"5"});return BASE+"?"+params}
 function parse(raw,now=Date.now()){
  if(!raw||typeof raw!=="object"||raw.error)throw Error("Public search response was invalid.");
  const pages=raw.query?.pages;
  // MediaWiki may omit query entirely when there are no matching pages.
  if(pages===undefined&&!raw.query)return [];
  if(!Array.isArray(pages)||pages.length>LIMIT)throw Error("Public search response exceeded the requested page count.");
  const seen=new Set(),valid=[];
  const sorted=[...pages].sort((a,b)=>(Number.isInteger(a?.index)?a.index:999)-(Number.isInteger(b?.index)?b.index:999));
  for(const p of sorted){
   if(!p||p.ns!==0||p.missing||p.invalid||p.pageprops?.disambiguation!==undefined||typeof p.title!=="string"||!p.title.trim()||p.title.length>150||/[\x00-\x1f\x7f|#]/.test(p.title)||/\(disambiguation\)$/i.test(p.title)||typeof p.extract!=="string"||p.extract.trim().length<70||/may refer to\s*:/i.test(p.extract.slice(0,200))||!Number.isSafeInteger(p.pageid)||p.pageid<1||seen.has(p.pageid))continue;
   const rev=p.revisions?.[0];
   const source=P.source({kind:"wiki",title:p.title,publisher:"Wikipedia contributors",license:"CC BY-SA; see linked article for attribution and terms",text:p.extract.trim().slice(0,1800),fetchedAt:new Date(now).toISOString(),pageId:p.pageid,revision:rev?.revid,revisionAt:rev?.timestamp,url:"https://en.wikipedia.org/w/index.php?oldid="+rev?.revid});
   if(!source)continue;seen.add(p.pageid);valid.push({title:p.title,source});
  }return valid;
 }
 async function fetchSearch(term,{signal,fetcher=root.fetch,now=Date.now()}={}){
  const response=await fetcher(url(term),{credentials:"omit",redirect:"error",cache:"no-store",signal,headers:{"Api-User-Agent":"AidenAether/5.9.0 (https://github.com/jumbie9/aiden-ai-engine)"}});
  if(response.status===429||response.status===503)throw new C.SourceError("Public source is rate limited or busy. Search paused.",C.retryAfter(response.headers.get("Retry-After"),now));
  if(!response.ok)throw new C.SourceError("Public search returned HTTP "+response.status+".");
  const text=await response.text();if(text.length>1_500_000)throw new C.SourceError("Public search response too large.");
  let raw;try{raw=JSON.parse(text)}catch{throw new C.SourceError("Public search returned invalid JSON.")}
  if(raw.error)throw new C.SourceError(["maxlag","ratelimited","readonly"].includes(raw.error.code)?"Public source requested a pause.":"Public search API returned an error.");
  try{return parse(raw,now)}catch{throw new C.SourceError("Public search response was incomplete or malformed.")}
 }
 root.AidenPublicSearch={clean,url,parse,fetchSearch,LIMIT};
 if(typeof module!=="undefined")module.exports=root.AidenPublicSearch;
})(globalThis);
