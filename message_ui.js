/* Text-only, safe Markdown-like rendering and message actions. No innerHTML. */
(function(root){
 "use strict";
 function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
 function inline(parent,text){
  const re=/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g;let p=0;
  for(const m of text.matchAll(re)){if(m.index>p)parent.append(document.createTextNode(text.slice(p,m.index)));const code=m[0][0]==="`";parent.append(node(code?"code":"b",m[0].slice(code?1:2,code?-1:-2)));p=m.index+m[0].length}
  if(p<text.length)parent.append(document.createTextNode(text.slice(p)))
 }
 function format(parent,text){
  parent.replaceChildren();const lines=String(text).split("\n");let block=null,list=null,listType=null;
  for(const line of lines){
   if(block!==null){if(/^\s*```\s*$/.test(line)){parent.append(node("pre",block.join("\n"),"message-code"));block=null}else block.push(line);continue}
   if(/^\s*```[a-z0-9+-]*\s*$/i.test(line)){block=[];list=null;continue}
   const h=line.match(/^\s{0,3}(#{1,4})\s+(.+)$/);
   if(h){list=null;const e=node(h[1].length<=2?"h3":"h4");inline(e,h[2]);parent.append(e);continue}
   const li=line.match(/^\s*(?:(- |\* )|(\d+\. ))(.+)$/);
   if(li){const type=li[2]?"ol":"ul";if(!list||listType!==type){list=node(type);listType=type;parent.append(list)}const e=node("li");inline(e,li[3]);list.append(e);continue}
   list=null;if(!line.trim())continue;const e=node("p");inline(e,line);parent.append(e);
  }
  if(block!==null)parent.append(node("pre",block.join("\n"),"message-code"));
 }
 function button(text,fn){const b=node("button",text,"message-action");b.type="button";b.onclick=fn;return b}
 function copy(text){return async()=>{try{await navigator.clipboard.writeText(text);notice("Copied message.")}catch{notice("Clipboard unavailable. Select and copy the text instead.")}}}
 function userActions(parent,text,onEdit){const bar=node("div",undefined,"message-actions");bar.append(button("Copy",copy(text)),button("Edit & resend",()=>onEdit(text)));parent.append(bar)}
 function assistantActions(parent,text,{retry,rate,correct}={}){
  const bar=node("div",undefined,"message-actions");bar.append(button("Copy",copy(text)));if(retry)bar.append(button("Ask again",retry));if(correct)bar.append(button("Correct",correct));
  if(rate){let locked=false;const up=button("Useful",()=>choose(true)),down=button("Needs work",()=>choose(false));async function choose(v){if(locked)return;locked=true;up.disabled=down.disabled=true;try{const ok=await rate(v);if(ok===false)throw Error("Feedback could not be saved.");(v?up:down).textContent=v?"Useful ✓":"Needs work ✓";notice("Feedback saved to local operational metrics. Model weights are unchanged.")}catch(e){locked=false;up.disabled=down.disabled=false;notice(e.message)}}bar.append(up,down)}
  parent.append(bar)
 }
 root.AidenMessageUI={format,userActions,assistantActions};
})(globalThis);
