/* User-confirmed exact-question correction memory; not model training or a source of tool instructions. */
(function(root){
 "use strict";
 const MAX=60,QL=400,AL=600;
 const normalize=q=>String(q||"").normalize("NFKC").trim().replace(/\s+/g," ").replace(/[.!?]+$/,"").toLowerCase();
 function eligible(q){return typeof q==="string"&&q.trim().length>=5&&q.trim().length<=QL&&/^(?:(?:what|who|when|where|why|how|which|is|are|was|were|does|do|did|can|could)\s+|tell me about\s+|explain\s+)/i.test(q.trim())&&!/\b(?:password|passcode|api[ -]?key|private key|access token|social security number|credit card number)\b/i.test(q);}
 const blank=()=>({nextId:1,items:[]});
 function validate(s){
  if(!s||!Number.isSafeInteger(s.nextId)||s.nextId<1||s.nextId>1e9||!Array.isArray(s.items)||s.items.length>MAX)throw Error("Invalid correction memory.");
  const ids=new Set(),keys=new Set(),items=s.items.map(x=>{
   if(!x||!Number.isSafeInteger(x.id)||x.id<1||x.id>=s.nextId||ids.has(x.id)||!eligible(x.question)||typeof x.answer!=="string"||!x.answer.trim()||x.answer.length>AL||typeof x.at!=="string"||x.at.length>40||!Number.isFinite(Date.parse(x.at))||keys.has(normalize(x.question)))throw Error("Invalid saved correction.");
   ids.add(x.id);keys.add(normalize(x.question));return {id:x.id,question:x.question,answer:x.answer,at:x.at};
  });return {nextId:s.nextId,items};
 }
 function save(s,question,answer,at=new Date().toISOString()){
  s=validate(s);question=String(question||"").trim();answer=String(answer||"").trim();
  if(!eligible(question)||!answer||answer.length>AL)throw Error("Use a factual question of up to 400 characters and a corrected answer of up to 600 characters.");
  if(/\b(?:password|passcode|api[ -]?key|private key|access token|social security number|credit card number)\b/i.test(answer))throw Error("Do not store sensitive credentials in correction memory.");
  const old=s.items.find(x=>normalize(x.question)===normalize(question));
  if(!old&&s.items.length>=MAX)throw Error("Correction memory is full. Forget a correction first.");
  const item={id:old?.id||s.nextId,question,answer,at};
  return validate({nextId:s.nextId+(old?0:1),items:[item,...s.items.filter(x=>x.id!==item.id)]});
 }
 function match(s,q){return validate(s).items.find(x=>normalize(x.question)===normalize(q))||null}
 const core={normalize,eligible,blank,validate,save,match};root.AidenCorrectionCore=core;if(typeof module!=="undefined")module.exports=core;
 if(!root.AidenDeviceStore||typeof document==="undefined")return;
 const db=root.AidenDeviceStore.open("aiden-corrections-v1","corrections","state",validate,blank),$=id=>document.getElementById(id);
 let ready=false,error="";
 function status(s){if($("correctionStatus"))$("correctionStatus").textContent=error||(!ready?"Opening correction memory…":s.items.length+" user-confirmed corrections");if($("correctionClear"))$("correctionClear").disabled=!ready}
 async function read(){const s=await db.read();ready=true;error="";status(s);return s}
 async function update(fn){const s=await db.update(fn);ready=true;error="";status(s);return s}
 const ans=(answer,extra={})=>({answer,tool:"memory",...extra});
 async function teach(question,answer){
  if(!eligible(question)||!answer.trim()||answer.trim().length>AL)return ans("Supply a factual question and a brief correction. Example: “Teach me: What is my project name? => Aiden Aether”. Maximum 400 characters for the question and 600 for the answer.");
  if(!confirm("Save this user-provided correction in unencrypted storage on this device? It will be recalled only for a matching question. Do not store confidential material.\n\nQuestion: "+question+"\nCorrection: "+answer))return ans("Correction not saved.");
  const s=await update(v=>save(v,question,answer));return ans("Correction #"+s.items[0].id+" saved. If you ask the matching question again, I can recall your correction and identify it as user-provided, not independently verified. My model weights and original public references are unchanged.");
 }
 async function route(q,lastQuestion){const text=String(q).trim();let m;
  if((m=text.match(/^teach me\s*:\s*(.+?)\s*=>\s*([\s\S]+)$/i)))return teach(m[1],m[2]);
  if((m=text.match(/^(?:correction|correct (?:your |the )?last answer)\s*:\s*([\s\S]+)$/i)))return lastQuestion?teach(lastQuestion,m[1]):ans("I need a prior factual question in this tab. Use “Teach me: [question] => [corrected answer]”.");
  if(/^(?:show(?: me)? (?:your |saved |my )?corrections|what have you learned from corrections)[.!?]*$/i.test(text)){const s=await read();return ans(s.items.length?"Saved user-confirmed corrections (not independently verified):\n"+s.items.map(x=>"#"+x.id+" · "+x.question+"\n"+x.answer).join("\n\n"):"No user-confirmed corrections saved. Use Correction: after a factual answer.");}
  if((m=text.match(/^forget correction\s+#?(\d+)[.!?]*$/i))){const id=Number(m[1]);let existed=false;await update(s=>{existed=s.items.some(x=>x.id===id);return {...s,items:s.items.filter(x=>x.id!==id)}});return ans(existed?"Correction #"+id+" removed.":"No correction with that ID.");}
  return null;
 }
 async function recall(q){if(!eligible(q))return null;let s;try{s=await read()}catch{return null}const x=match(s,q);return x?ans(x.answer+"\n\nRecalled from your saved correction #"+x.id+". This is user-provided information, not independently verified.",{correctionRecall:true}):null}
 if($("correctionClear"))$("correctionClear").onclick=async()=>{try{if(confirm("Erase saved corrections? Other notes, chat and knowledge remain.")){await update(()=>blank());notice("Correction memory cleared.")}}catch(e){notice(e.message)}};
 read().catch(e=>{error=e.message;status(blank())});
 root.AidenCorrections={route,recall,read,eligible,count:async()=>(await read()).items.length};
})(globalThis);
