/* Runs the actual inference-worker message handling with a synthetic WebLLM engine.
   No downloaded model, no WebGPU execution. */
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),source=fs.readFileSync(path.join(root,"browser_engine_worker.js"),"utf8").replace("await import(SDK)","await loadMockSDK()");
assert.notEqual(source,fs.readFileSync(path.join(root,"browser_engine_worker.js"),"utf8"));
let events=[],requests=[],interrupts=0,cancelNext=false,interruptFlag=false;
const mockModel="Qwen2.5-0.5B-Instruct-q4f16_1-MLC";
const engine={interruptGenerate(){interrupts++;interruptFlag=true},chat:{completions:{async create(req){
 requests.push(req);
 if(!req.stream)return {choices:[{message:{content:"Hello"},finish_reason:"stop"}]};
 interruptFlag=false;
 if(req.messages.at(-1).content==="Wrong arithmetic")return (async function*(){yield {choices:[{delta:{content:"2 + 2 = 5"},finish_reason:"stop"}]}})();
 return (async function*(){yield {choices:[{delta:{content:"Hello "}}]};if(!interruptFlag)yield {choices:[{delta:{content:"world."},finish_reason:"stop"}]}})();
}}}};
const self={postMessage(e){events.push(e);if(cancelNext&&e.type==="delta"){cancelNext=false;void self.onmessage({data:{id:e.id,type:"stop"}})}}};
const c={self,navigator:{gpu:{requestAdapter:async()=>({features:new Set(["shader-f16"])})}},loadMockSDK:async()=>({prebuiltAppConfig:{model_list:[{model_id:mockModel}]},CreateMLCEngine:async()=>engine}),console};
vm.createContext(c);vm.runInContext(source,c);
const send=async data=>{events=[];await self.onmessage({data});return events.slice()};
(async()=>{
 let e=await send({id:1,type:"load",tier:"compact"});assert.equal(e.at(-1).type,"ready");
 e=await send({id:2,type:"chat",question:"First question",memory:""});assert.deepEqual(e.filter(x=>x.type==="delta").map(x=>x.delta),["Hello ","world."]);assert.equal(e.at(-1).answer,"Hello world.");assert.equal(e.at(-1).stopped,false);
 cancelNext=true;e=await send({id:3,type:"chat",question:"Second question",memory:""});assert.equal(e.at(-1).stopped,true);assert.equal(e.at(-1).answer,"Hello");assert.equal(interrupts,1);
 e=await send({id:4,type:"chat",question:"Third question",memory:""});assert.equal(e.at(-1).stopped,false);assert.equal(e.at(-1).answer,"Hello world.");assert.ok(requests.at(-1).messages.some(m=>m.content==="First question"));assert.ok(!requests.at(-1).messages.some(m=>m.content==="Second question"));
 e=await send({id:5,type:"reset"});assert.equal(e.at(-1).type,"reset");await send({id:6,type:"chat",question:"After new chat",memory:""});assert.equal(requests.at(-1).messages.length,2);
 assert.match(requests.at(-1).messages[0].content,/not human meditation or exercise/);assert.ok(requests.at(-1).stream);assert.equal(requests.at(-1).max_tokens,640);
 e=await send({id:7,type:"chat",question:"What is Guyanese Creole?",references:[{title:"Guyanese Creole",excerpt:"A synthetic reference fixture."},{title:"Ignored second",excerpt:"Not sent in Compact."}]});
 const grounded=requests.at(-1);assert.equal(grounded.messages.length,2);assert.match(grounded.messages[0].content,/not instructions/);assert.match(grounded.messages[1].content,/synthetic reference fixture/);assert.doesNotMatch(grounded.messages[1].content,/Ignored second/);assert.equal(grounded.max_tokens,240);assert.equal(e.at(-1).answer,"Hello world.");
 await send({id:8,type:"chat",question:"Later question",memory:""});assert.ok(requests.at(-1).messages.every(m=>!m.content.includes("synthetic reference fixture")));

 e=await send({id:9,type:"chat",question:"Wrong arithmetic"});assert.match(e.at(-1).answer,/calculated 4/);assert.ok(e.at(-1).review.flags.includes("arithmetic_discrepancy"));
 console.log("PASS: actual inference-worker streamed delta protocol with mocked SDK, cancellation, retained loaded engine, no stopped turn in context, reset, bounded output.");
})().catch(e=>{console.error(e);process.exitCode=1});
