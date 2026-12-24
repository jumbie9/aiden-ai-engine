const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),crypto=require("node:crypto").webcrypto;
const root=path.resolve(__dirname,".."),html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const files=[...html.matchAll(/<script src="\.\/([^"?]+)[^"]*"/g)].map(x=>x[1]);
const requests=[],downloads=[],canvasCalls=[];
let clock=Date.now();
class D extends Date {constructor(...args){super(...(args.length?args:[clock]))}static now(){return clock}}
function E(tag=""){return {tagName:tag.toUpperCase(),children:[],value:"",hidden:false,disabled:false,textContent:"",checked:false,dataset:{},classList:{toggle(){}},append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=[...xs]},setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},querySelector(){return null},focus(){},click(){},remove(){},getContext(){return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(p){canvasCalls.push(p.data.length)},drawImage(){}}},toDataURL(){return "data:image/png;base64,iVBORw0KGgo="}}}
function fakeDB(){const map=new Map();return {open(name){const q={};if(!map.has(name))map.set(name,new Map());const db=map.get(name);queueMicrotask(()=>{q.result={createObjectStore(){},transaction(store){if(!db.has(store))db.set(store,new Map());const data=db.get(store);let aborted=false;const tx={abort(){aborted=true;tx.onabort?.()},objectStore:()=>({get(key){const r={};queueMicrotask(()=>{r.result=structuredClone(data.get(key));r.onsuccess?.();if(!aborted)queueMicrotask(()=>tx.oncomplete?.())});return r},put(value,key){data.set(key,structuredClone(value))}})};return tx}};q.onsuccess?.()});return q}}}
const db=fakeDB(),storage=new Map();
class U extends URL{static createObjectURL(b){downloads.push(b);return "blob:test"}static revokeObjectURL(){}}
class W{constructor(){}terminate(){}postMessage(x){queueMicrotask(()=>{const model="Qwen2.5-0.5B-Instruct-q4f16_1-MLC";if(x.type==="load")this.onmessage({data:{id:x.id,type:"ready",model}});if(x.type==="reset")this.onmessage({data:{id:x.id,type:"reset",model}});if(x.type==="chat")this.onmessage({data:{id:x.id,type:"answer",model,answer:"Mock local model response"}});if(x.type==="code")this.onmessage({data:{id:x.id,type:"code",model,answer:"```javascript\nfunction triple(n){return n*3;}\n```",finish:"stop"}})})}}
function build(){
 const els=new Map();for(const m of html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"[^>]*>/g)){assert(!els.has(m[2]));const e=E(m[1]);e.id=m[2];els.set(m[2],e)}els.get("browserModelChoice").value="compact";
 const doc={hidden:false,documentElement:{dataset:{aidenStandalone:"true"}},currentScript:null,getElementById:i=>els.get(i),querySelectorAll:()=>[],querySelector:()=>null,createElement:E,createTextNode:t=>({textContent:t}),body:E()};
 const intervals=[];
 const c={console,Date:D,URL:U,URLSearchParams,TextEncoder,TextDecoder,Uint8Array,Uint8ClampedArray,Int8Array,Int16Array,Float32Array,Uint32Array,ArrayBuffer,DataView,crypto,Blob,AbortController,indexedDB:db,location:{pathname:"/aiden-ai-engine/"},document:doc,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},fetch:async(url)=>{
  const s=String(url);
  if(s.startsWith("https://en.wikipedia.org/")){const params=new URL(s).searchParams,q=params.get("gsrsearch"),titles=q?["Elephant","African elephant","Asian elephant"]:params.get("titles").split("|");requests.push(q?{query:q,titles}:titles);return {ok:true,status:200,headers:{get:()=>null},text:async()=>JSON.stringify({query:{pages:titles.map((t,i)=>({title:t,index:i+1,ns:0,pageid:100+i,revisions:[{revid:1000+i,timestamp:"2026-12-20T00:00:00Z"}],extract:"Synthetic fixture reference for "+t+". This content is a test fixture, not real source research."}))}})}}
  const f=path.join(root,s.startsWith("http")?new URL(s).pathname.split("/").at(-1):s.replace(/^\.\//,""));const b=fs.readFileSync(f);return {ok:true,json:async()=>JSON.parse(b),text:async()=>b.toString("utf8"),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
 },setTimeout:()=>1,clearTimeout(){},setInterval:fn=>{intervals.push(fn);return 1},confirm:()=>true,Worker:W,isSecureContext:true,addEventListener(){}};
 c.window=c;vm.createContext(c);for(const f of files){doc.currentScript={src:"https://jumbie9.github.io/aiden-ai-engine/"+f};vm.runInContext(fs.readFileSync(path.join(root,f),"utf8"),c,{filename:f})}doc.currentScript=null;
 return {els,intervals,c,run:s=>vm.runInContext(s,c)};
}
const tick=()=>new Promise(r=>setImmediate(r));
const flatten=e=>[e?.textContent,...(e?.children||[]).map(flatten)].filter(Boolean).join(" ");
async function ask(h,q,expect){h.els.get("question").value=q;await h.run("send()");const txt=flatten(h.els.get("messages").children.at(-1));assert.match(txt,expect,q+": "+txt);return h.els.get("messages").children.at(-1)}
(async()=>{
 const h=build();await tick();assert.equal(h.c.AidenKnowledge.ready(),true);assert.equal(h.c.AidenDeveloper.ready(),true);
 await ask(h,"Index starter knowledge",/8 starter references/);
 await ask(h,"i want you to learn the patwa of British Guyana",/Requested topic: Guyanese Creole.*8 tracks/s);assert.equal(requests[0].length,8);assert.ok(requests[0].includes("Guyanese Creole"));
 await ask(h,"What have you learned about Guyanese Patwa?",/Synthetic fixture reference for Guyanese Creole/);await ask(h,"What does Guyanese Patwa mean?",/saved knowledge/);
 await ask(h,"What have you learned independently?",/8 retrieved public references/);
 await ask(h,"Learn across all subjects",/cooldown/);assert.equal(requests.length,1);
 await ask(h,"Start learning",/Continuous learning enabled/);clock+=121000;for(const fn of h.intervals)fn();await tick();await tick();assert.equal(requests.length,2);assert.equal(requests[1].length,8);
 await ask(h,"Stop learning",/paused/);
 clock+=121000;await ask(h,"Can you find information about elephants in Africa?",/3 public encyclopedia references/);assert.equal(requests.at(-1).query,"elephants in Africa");
 await ask(h,"Show me the second source",/Source 2: African elephant/);
 await ask(h,"Summarize it",/Extractive summary/);
 await ask(h,"Research that",/cooldown/);
 await h.els.get("historyToggle").onchange({target:{checked:true}});
 const n=requests.length;await ask(h,"What is a quantum computer?",/exact saved reference/);assert.equal(requests.length,n);
 const w=await ask(h,"Write a simple HTML Hello World website and display it here",/local Hello World website/);assert.ok(w.children.some(x=>x.className==="web-preview"));await ask(h,"Make it dark",/dark theme/);assert.equal(h.run("lastContext.spec.theme"),"dark");
 await ask(h,"Write a Python program that adds two numbers",/Python addition program/);
 const img=await ask(h,"Genreate a neural image of a tree at sunset",/locally generated neural landscape/);assert.ok(canvasCalls.includes(256*256*4));assert.match(flatten(img),/Vision 2/);
 await ask(h,"Make it at night",/locally generated neural landscape/);assert.equal(h.run("lastContext.spec.time"),"night");
 await ask(h,"Make it cloudy",/locally generated neural landscape/);assert.equal(h.run("lastContext.spec.weather"),"cloudy");
 await ask(h,"Save it",/Saved on this device/);await ask(h,"Show saved images",/1\. Vision 2/);
 await ask(h,"Generate a neural image of a lake at dusk and save it",/Saved on this device/);assert.equal(h.run("lastContext.spec.subject"),"lake");
 await ask(h,"Generate an image of a dragon",/cannot create|supported|Vision 2/);await ask(h,"Generate an image of a dragon and save it",/won.t save an older image/);
 h.els.get("browserDeviceMemory").checked=true;h.els.get("browserDeviceMemory").onchange();await ask(h,"Remember my name is Rohan",/Saved to memory/);await ask(h,"What is my name?",/Rohan/);
 await ask(h,"Improve the calculator division by zero",/Baseline tests: 4\/4\. Candidate tests: 5\/5/);
 await ask(h,"Approve it",/Checkpoint approved/);
 await ask(h,"Show version history",/Approved via Aiden chat/);
 await ask(h,"Restore previous version",/Restored Starter calculator/);
 await ask(h,"Run code tests",/Candidate tests: 4\/4/);
 await h.els.get("knowledgeExport").onclick();const kb=downloads.at(-1);assert.equal(JSON.parse(await kb.text()).schema,"aiden-knowledge-v1");
 await h.els.get("developerExport").onclick();const dev=downloads.at(-1);assert.equal(JSON.parse(await dev.text()).schema,"aiden-developer-v1");
 const r=build();await tick();assert.ok(r.els.get("messages").children.length>2);assert.match(flatten(r.els.get("messages")),/Make it at night/);await ask(r,"What have you learned about Guyanese Patwa?",/Synthetic fixture/);await ask(r,"Show saved images",/Vision 2/);await ask(r,"Show version history",/Restored Starter calculator/);
 await r.els.get("developerImport").onchange({target:{files:[{size:dev.size,text:()=>dev.text()}],value:""}});await r.els.get("knowledgeImport").onchange({target:{files:[{size:kb.size,text:()=>kb.text()}],value:""}});
 await r.els.get("browserModelLoad").onclick();assert.equal(r.c.AidenBrowserChat.ready(),true);await ask(r,"Tell me a joke",/Mock local model response/);
 await ask(r,"Write a JavaScript function that triples a number",/drafted JAVASCRIPT source/);
 await ask(r,"Improve your own code",/cannot silently rewrite/);await r.els.get("newChat").onclick();assert.equal(r.els.get("messages").children.length,0);assert.equal(r.c.AidenBrowserChat.ready(),true);const fresh=build();await tick();assert.equal(fresh.els.get("messages").children.length,0);
 console.log("PASS: natural request routing, contextual follow-ups, full-text search fixture, recent-chat persistence and new-chat reset; 8-track directed and continuous learning (mock public API), cooldown, saved source retrieval, local HTML and Python source, actual Vision 2 inference with simulated canvas, image gallery, memory, real code test gate and rollback, portable knowledge/developer backup, persisted reload, and mocked browser model routing.");
})().catch(e=>{console.error(e.message);console.error(e.stack?.slice(-1800));process.exitCode=1});
