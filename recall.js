/* Search the device's existing opt-in memories. No new transcript index or network. */
(function(root){
 "use strict";
 const stop=new Set("a an the my your what who when where why how did do does we you i me is are was were and of for on in with about tell show recall search memory remember discussed said previous prior conversation chat have had".split(" "));
 const norm=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim();
 const terms=s=>[...new Set((norm(s).match(/[\p{L}\p{N}]+/gu)||[]).filter(w=>w.length>=2&&!stop.has(w)))];
 const searchCommand=/^(?:search (?:your |my |saved )?(?:memory|memories|chat history)|recall (?:what we discussed|our conversation|memories)|what did we (?:discuss|talk about|say)|find (?:my |saved )?memories)/i;
 function score(text,q){const w=terms(q),t=new Set(terms(text));if(!w.length)return 0;const match=w.filter(x=>t.has(x)).length,phrase=norm(q);if(match<Math.min(2,w.length))return 0;return match*10+match/w.length*3+(norm(text).includes(phrase)?15:0)}
 function snippet(text,q){const s=String(text).replace(/\s+/g," ").trim(),w=terms(q);if(s.length<=300)return s;const first=w.map(t=>norm(s).indexOf(t)).filter(i=>i>=0).sort((a,b)=>a-b)[0]||0,at=Math.max(0,first-75);return (at?"…":"")+s.slice(at,at+300)+(at+300<s.length?"…":"");}
 function search({notes,corrections,history,tasks},q,{chatOnly=false}={}){
  const items=[];
  if(!chatOnly&&notes?.enabled&&!notes.unavailable)for(const n of notes.notes||[])items.push({kind:"Saved device note",text:n.text,at:n.at,weight:5});
  if(!chatOnly)for(const x of corrections?.items||[])items.push({kind:"User correction #"+x.id,text:x.question+" → "+x.answer,at:Date.parse(x.at),weight:6});
  if(!chatOnly)for(const t of tasks?.tasks||[])items.push({kind:"Task #"+t.id,text:t.topic+" · "+t.status+" · "+t.logs.map(x=>x.text).join(" "),at:Date.parse(t.updated),weight:2});
  if(history?.enabled)for(const x of history.entries||[]){
   if(searchCommand.test(x.text)||/^Memory search results|^No matching saved memory/i.test(x.text))continue;
   items.push({kind:"Saved chat · "+x.who,text:x.text,at:Date.parse(x.at),weight:x.who==="You"?3:0});
  }
  const used=new Set();
  return items.map(x=>({...x,score:score(x.text,q)})).filter(x=>x.score>0).sort((a,b)=>b.score+b.weight-a.score-a.weight||b.at-a.at).filter(x=>{const key=x.kind+"\n"+norm(x.text);if(used.has(key))return false;used.add(key);return true}).slice(0,6).map(x=>({kind:x.kind,text:snippet(x.text,q),at:x.at}));
 }
 const core={terms,score,search,snippet};root.AidenRecallCore=core;if(typeof module!=="undefined")module.exports=core;
 if(!root.AidenHistory)return;
 async function route(q){
  const t=String(q).trim().replace(/[.!?]+$/,"");let m,chatOnly=false;
  if((m=t.match(/^(?:what did we (?:discuss|talk about|say)|recall (?:what we discussed|our conversation))(?: about)?\s+(.+)$/i)))chatOnly=true;
  else if((m=t.match(/^search (?:your |my |saved )?chat history(?: for| about)?\s*:\s*(.+)$/i))||(m=t.match(/^search (?:your |my |saved )?chat history (?:for|about)\s+(.+)$/i)))chatOnly=true;
  else m=t.match(/^(?:search (?:your |my |saved )?(?:memory|memories)|find (?:my |saved )?memories|recall memories)(?: for| about)?\s*:\s*(.+)$/i)||t.match(/^(?:search (?:your |my |saved )?(?:memory|memories)|find (?:my |saved )?memories|recall memories) (?:for|about)\s+(.+)$/i);
  if(!m)return null;
  const query=m[1].trim();if(!terms(query).length||query.length>150)return {answer:"Choose a short topic for a local memory search.",tool:"memory"};
  const safe=async fn=>{try{return await fn()}catch{return null}};
  const [history,notes,corrections,tasks]=await Promise.all([safe(()=>root.AidenHistory.snapshot()),safe(()=>root.AidenBrowserWorkspace.read()),safe(()=>root.AidenCorrections.read()),safe(()=>root.AidenTasks.read())]);
  const hits=search({history,notes,corrections,tasks},query,{chatOnly});
  const scope=chatOnly?"Opt-in saved recent chat only.":"Enabled device notes, saved corrections, task reports and opt-in recent chat.";
  return {answer:(hits.length?"Memory search results for “"+query+"”:\n"+hits.map((h,i)=>(i+1)+". "+h.kind+" · "+(Number.isFinite(h.at)&&h.at>0?new Date(h.at).toLocaleDateString():"date unavailable")+"\n"+h.text).join("\n\n"):"No matching saved memory for “"+query+"”.")+"\n"+scope+" "+(!history?.enabled?"Recent-chat storage is off or unavailable. ":"")+"Saved text may be incomplete, user-provided or unverified. No data was sent online.",tool:"memory"};
 }
 root.AidenRecall={route};
})(globalThis);
