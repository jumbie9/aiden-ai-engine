/* Transparent, bounded intent and follow-up routing; no model-generated execution plans. */
(function(root){
 "use strict";
 const fix={genrate:"generate",genreate:"generate",generte:"generate",genarate:"generate",gernerate:"generate",creat:"create",crete:"create",iamge:"image",imge:"image",imgae:"image",picutre:"picture",ilustration:"illustration",leran:"learn",leanr:"learn",lrean:"learn",reserch:"research",reasearch:"research",serach:"search",seach:"search",knolwedge:"knowledge",knowlege:"knowledge",progam:"program",progarm:"program",webiste:"website",webstie:"website",whats:"what's",whta:"what"};
 function normalize(input){
  const q=String(input||"").trim().replace(/^aiden\s*[,!:]\s*/i,"");
  const prefix=q.replace(/^(?:please\s+)?(?:(?:can|could|would|will) you\s+|i (?:want|would like|need) you to\s+)(?:please\s+)?/i,"").replace(/^please\s+/i,"");
  // Correct only common command/header typos, not arbitrary topic or code content.
  let i=0;const corrected=prefix.replace(/\b[a-z]+\b/gi,(word)=>{i++;return i<=4&&Object.hasOwn(fix,word.toLowerCase())?fix[word.toLowerCase()]:word});
  return corrected.trim();
 }
 function split(input){
  const original=String(input||"").trim();
  if(!original||original.length>800)return [original];
  let q=normalize(original);
  // Only split a narrow, explicitly requested follow-up suffix, never code text or arbitrary prose.
  const multi=q.match(/^(.+?)\s+(?:and then|then|and)\s+(save (?:it|this image|the image)|show (?:me )?(?:the )?(?:sources|version history|saved images)|run (?:the )?(?:code )?tests|show (?:your )?learning status|what have you learned independently)[.!?]*$/i);
  if(multi&&/^(?:generate|create|draw|make|paint|render|learn|study|research|search|look up|find|improve|fix|handle|write|build|add)\b/i.test(multi[1])&&!/[\n`]/.test(multi[1]))return [multi[1],multi[2]];
  return [q];
 }
 function imagePrompt(spec){const labels={tree:"tree",forest:"pine forest",mountains:"mountains",sunset:"sunset",lake:"lake",desert:"desert",ocean:"ocean coast",city:"city skyline"};if(!spec||!Object.hasOwn(labels,spec.subject)||!["day","dusk","night"].includes(spec.time)||!["clear","cloudy"].includes(spec.weather))return null;return "Generate a neural image of a "+labels[spec.subject]+" at "+spec.time+" under "+spec.weather+" skies"}
 function followup(input,last){
  const q=normalize(input).replace(/[.!?]+$/,"").trim().toLowerCase();
  const c=last||{},kind=c.kind;
  if(/^(?:do (?:it|that) again|try again|another one|make another(?: one)?|generate another(?: one)?|same again)$/.test(q)){
   if(kind==="image"&&c.prompt)return {text:c.prompt};
   if(kind==="website"&&c.spec)return {action:"website",spec:{...c.spec}};
   return {action:"message",answer:"Which task should I repeat? Tell me the image, website or research topic you want to work on."};
  }
  if(/^(?:save|keep) (?:it|that|this|the last one)$/.test(q))return kind==="image"?{text:"Save this image"}:{action:"message",answer:"What should I save? For code and websites, use Save to programming draft. For an image, ask me to save the image."};
  if(kind==="image"&&c.spec){
   const time=q.match(/^(?:make (?:it|that)|change (?:it|that)(?: to)?|same (?:image|scene) but(?: at)?|try(?: it)?(?: at)?)\s+(?:at |in |during |the )?(day|daylight|dusk|sunset|evening|night|nighttime|morning)$/);
   const weather=q.match(/^(?:make (?:it|that)|change (?:it|that)(?: to)?|same (?:image|scene) but(?: with)?)\s+(?:under |with )?(?:a |the )?(clear|cloudy|overcast)(?: (?:sky|skies|weather))?$/);
   const subject=q.match(/^(?:make (?:it|that)|change (?:it|that)(?: to)?|instead(?: make)?|try)\s+(?:a |an |the )?(tree|forest|pine forest|mountains|mountain range|sunset|lake|desert|ocean|ocean coast|city|city skyline)(?: instead)?$/);
   const next={...c.spec};if(time)next.time={nighttime:"night",sunset:"dusk",evening:"dusk",morning:"day",daylight:"day"}[time[1]]||time[1];
   if(weather)next.weather=weather[1]==="overcast"?"cloudy":weather[1];
   if(subject)next.subject={"pine forest":"forest","mountain range":"mountains","ocean coast":"ocean","city skyline":"city"}[subject[1]]||subject[1];
   if(time||weather||subject){const text=imagePrompt(next);if(text)return {text}}
  }
  if(kind==="website"&&c.spec){
   const m=q.match(/^(?:make (?:it|that|the website)|change (?:it|the website)(?: to)?|use(?: a)?)\s+(?:a |the )?(dark|light|blue|purple|green)(?: theme| colors?)?$/);
   if(m)return {action:"website",spec:{...c.spec,theme:m[1]}};
  }
  if(/^(?:show(?: me)? (?:the )?sources|where did you get (?:that|this)|show references|list sources)$/.test(q))return kind==="knowledge"&&c.sources?.length?{action:"sources",rows:c.sources}:{action:"message",answer:"There are no public-source references attached to the last task. Ask me to research a public topic first."};
  const source=q.match(/^(?:(?:show(?: me)?|open|read|explain)\s+)?(?:the )?(?:source|reference|result)\s*(?:number\s*)?([1-4])$/)||q.match(/^(?:show(?: me)?|open|read) (?:the )?(first|second|third|fourth) (?:source|reference|result)$/);
  if(source){const n=Number(source[1])||["first","second","third","fourth"].indexOf(source[1])+1;const row=kind==="knowledge"?c.sources?.[n-1]:null;return row?{action:"sources",rows:[row],heading:"Source "+n+": "+row.source.title}:{action:"message",answer:"That source number is not available in the last research result."}}
  if(/^(?:summarize|summarise) (?:it|that|this|the sources|the results)$/.test(q)&&kind==="knowledge"&&c.sources?.length)return {action:"digest",rows:c.sources};
  if(/^(?:tell me more about (?:it|that)|what (?:else )?(?:have you learned|do you know) about (?:it|that)|what else did you learn)$/.test(q)&&kind==="knowledge"&&c.topic)return {text:"Search knowledge for "+c.topic};
  if(/^(?:research|look up|search for) (?:it|that|this|that topic)$/.test(q)&&kind==="knowledge"&&c.topic)return {text:"Research "+c.topic};
  if(/^(?:test (?:it|that|the code)|run tests on it)$/.test(q)&&kind==="developer")return {text:"Run code tests"};
  if(/^(?:approve (?:it|that)|accept the changes)$/.test(q)&&kind==="developer")return {text:"Approve tested checkpoint"};
  if(/^(?:undo (?:that|the change)|roll it back)$/.test(q)&&kind==="developer")return {text:"Restore previous version"};
  return {text:normalize(input)};
 }
 function digest(rows){
  // Extractive digest only. Do not let a language model invent a synthesis or citations.
  const items=(rows||[]).slice(0,4).map((r,i)=>{const text=String(r.source.text||"").replace(/\s+/g," ").trim();const match=text.match(/^(.{45,320}?[.!?])(?:\s|$)/);return "["+(i+1)+"] "+r.source.title+": "+(match?match[1]:text.slice(0,320)+(text.length>320?"…":""))});
  return "Extractive summary of the last saved sources (not independently verified):\n"+items.join("\n\n");
 }
 root.AidenRequestRouter={normalize,split,followup,digest,imagePrompt};
 if(typeof module!=="undefined")module.exports=root.AidenRequestRouter;
})(globalThis);
