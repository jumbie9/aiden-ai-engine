/* In-memory index of saved public/starter references. Edges mean lexical overlap,
   not causal relationships or independently verified facts. No network or model. */
(function(root){
 "use strict";
 const P=root.AidenKnowledgePack||(typeof module!=="undefined"?require("./knowledge_pack.js"):null);
 const stop=new Set("about above according across actual also among another article available based been both called common content could current different during each example first form found from general group have having into known language languages later many most name other part people public reference references related report research same several should since some source sources study such than that their them then there these they thing this those through under used using very were what when where which while will with within without world would years your fixture synthetic test text encyclopedia contributors wikipedia".split(" "));
 const norm=s=>String(s||"").normalize("NFKC").toLowerCase().trim().replace(/\s+/g," ");
 function tokens(s){return [...new Set((norm(s).match(/[\p{L}][\p{L}\p{N}-]*/gu)||[]).filter(w=>w.length>=4&&w.length<=40&&!stop.has(w)))];}
 const identity=r=>r.source.kind==="wiki"?"wiki:"+r.source.pageId:"starter:"+norm(r.source.title);
 function build(records){
  const candidates=records.filter(r=>r?.source&&r.source.kind!=="note"&&P.record(r)).sort((a,b)=>Math.max(Date.parse(b.source.fetchedAt),Date.parse(b.updated))-Math.max(Date.parse(a.source.fetchedAt),Date.parse(a.updated))||a.target.id.localeCompare(b.target.id));
  const nodes=new Map(),titles=new Map(),body=new Map();
  const insert=(map,term,id)=>{if(!map.has(term))map.set(term,new Set());map.get(term).add(id)};
  for(const r of candidates){
   const id=identity(r);if(nodes.has(id))continue;
   const title=tokens(r.target.name+" "+r.target.title+" "+r.source.title).slice(0,24),excerpt=tokens(r.source.text).slice(0,100);
   const n={id,row:r,title:new Set(title),body:new Set(excerpt)};nodes.set(id,n);
   for(const t of title)insert(titles,t,id);for(const t of excerpt)insert(body,t,id);
  }
  const cutoff=Math.max(6,Math.min(60,Math.ceil(nodes.size*.15)));
  const useful=t=>(titles.get(t)?.size||0)+(body.get(t)?.size||0)<=cutoff;
  function neighbors(id,limit=6){
   const n=nodes.get(id);if(!n)return [];
   const ids=new Set();
   for(const t of n.title)if(useful(t)){for(const i of titles.get(t)||[])ids.add(i);for(const i of body.get(t)||[])ids.add(i)}
   for(const t of n.body)if(useful(t))for(const i of titles.get(t)||[])ids.add(i);
   ids.delete(id);
   const edges=[];
   for(const i of ids){
    const b=nodes.get(i),same=[...n.title].filter(t=>useful(t)&&b.title.has(t)),mentions=[...new Set([...n.title].filter(t=>useful(t)&&b.body.has(t)&&!b.title.has(t)).concat([...b.title].filter(t=>useful(t)&&n.body.has(t)&&!n.title.has(t))))];
    if(!same.length&&!mentions.length)continue;
    // Prefer title-title overlap. Two shared title terms carry more weight than one.
    edges.push({from:id,to:i,score:4*same.length+2*mentions.length,terms:[...new Set([...same,...mentions])].slice(0,6),kind:same.length?"shared title term":"title term in excerpt"});
   }
   return edges.sort((a,b)=>b.score-a.score||a.to.localeCompare(b.to)).slice(0,Math.max(1,Math.min(12,limit)));
  }
  function find(q){
   const phrase=norm(q),w=tokens(q);
   if(!phrase)return null;
   const ranked=[...nodes.values()].map(n=>{
    const fields=[n.row.target.name,n.row.target.title,n.row.source.title].map(norm),exact=fields.includes(phrase),matches=w.filter(t=>n.title.has(t)).length;
    if(!exact&&(!matches||matches<Math.min(2,w.length)))return null;
    return {id:n.id,score:exact?100+matches:10*matches+matches/w.length};
   }).filter(Boolean).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
   return nodes.get(ranked[0]?.id)||null;
  }
  function path(a,b){
   if(!nodes.has(a)||!nodes.has(b))return null;
   if(a===b)return {ids:[a],edges:[]};
   const queue=[{ids:[a],edges:[]}],seen=new Set([a]);
   while(queue.length&&seen.size<=100){
    const p=queue.shift();if(p.edges.length>=3)continue;
    for(const e of neighbors(p.ids.at(-1),12)){
     if(seen.has(e.to))continue;const next={ids:[...p.ids,e.to],edges:[...p.edges,e]};
     if(e.to===b)return next;
     if(seen.size>=100)break;seen.add(e.to);queue.push(next);
    }
   }return null;
  }
  const tracks={};for(const n of nodes.values())tracks[n.row.target.track]=(tracks[n.row.target.track]||0)+1;
  return {nodes,tracks,neighbors,find,path};
 }
 const core={tokens,build};root.AidenGraphCore=core;if(typeof module!=="undefined")module.exports=core;
 if(!root.AidenKnowledge)return;
 const ans=(answer,sources=[],topic=null)=>({answer,tool:"knowledge",sources,...(topic?{topic,context:{kind:"knowledge",topic,sources}}:{})});
 const title=n=>n.row.source.title+" ("+n.row.target.track+")";
 const why=e=>e.kind+": "+e.terms.join(", ");
 const warning="These are lexical links between saved titles and excerpts, not proof of a factual, causal or semantic relationship. No internet request was made.";
 async function graph(){await root.AidenKnowledge.stats();return build(root.AidenKnowledge.read().records)}
 async function route(q){const t=String(q).trim().replace(/[.!?]+$/,"");let m;
  if(/^(?:show(?: me)? (?:your |the )?knowledge graph|map (?:your )?knowledge|show(?: me)? (?:your )?knowledge connections)$/i.test(t)){
   const g=await graph();return ans("My local knowledge graph contains "+g.nodes.size+" distinct public/starter reference nodes.\n"+P.TRACKS.map(k=>k+": "+(g.tracks[k]||0)+" nodes").join("\n")+"\nConnections are calculated from saved text on request, excluding common terms and private notes. Ask “Connect knowledge about Guyanese Creole” or “Connect quantum computing and mathematics”. "+warning);
  }
  if((m=t.match(/^(?:connect knowledge about|map knowledge about|show (?:me )?(?:knowledge )?connections (?:for|about)|find related knowledge (?:about|to))\s+(.+)$/i))){
   const g=await graph(),a=g.find(m[1]);if(!a)return ans("No saved public or starter reference matches “"+m[1]+"”. Ask me to research a public topic first.");
   const edges=g.neighbors(a.id,3);return ans("Knowledge connections for "+title(a)+":\n"+(edges.length?edges.map((e,i)=>(i+1)+". "+title(g.nodes.get(e.to))+" — "+why(e)).join("\n"):"No qualifying lexical neighbor found among the current distinct references.")+"\n"+warning,[a.row,...edges.map(e=>g.nodes.get(e.to).row)],a.row.target.name);
  }
  if((m=t.match(/^(?:connect|find (?:a )?(?:knowledge )?(?:path|connection) between)\s+(.+?)\s+(?:and|to)\s+(.+)$/i))){
   const g=await graph(),a=g.find(m[1]),b=g.find(m[2]);if(!a||!b)return ans("I cannot build a path: no clear saved reference for "+[!a?m[1]:null,!b?m[2]:null].filter(Boolean).join(" and ")+". Research those public topics first.");
   const p=g.path(a.id,b.id);if(!p)return ans("No qualifying path found within three links and the bounded neighbor search between "+title(a)+" and "+title(b)+". This does not prove the subjects are unrelated. "+warning,[a.row,b.row],m[1]);
   const lines=p.edges.map((e,i)=>title(g.nodes.get(p.ids[i]))+" → "+title(g.nodes.get(e.to))+" ("+why(e)+")");
   return ans("Saved-knowledge path: "+p.edges.length+" link"+(p.edges.length===1?"":"s")+".\n"+(lines.join("\n")||"Both topics matched the same saved reference.")+"\n"+warning,p.ids.map(id=>g.nodes.get(id).row),m[1]+" and "+m[2]);
  }
  return null;
 }
 root.AidenGraph={route,graph};
})(globalThis);
