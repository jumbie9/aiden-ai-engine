const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const nodes=new Map(),storage=new Map([["aether-private-avatar","data:image/jpeg;base64,AAAA"]]),utterances=[];
let time=0,canceled=0,draws=0,fill=0;
const canvasContext={clearRect(){},drawImage(){draws++},fillRect(){fill++}};
function element(id){if(!nodes.has(id))nodes.set(id,{dataset:{},checked:false,hidden:false,disabled:false,setAttribute(){},getContext:()=>canvasContext});return nodes.get(id)}
const context={console,document:{getElementById:element,createElement:()=>element("offscreen"),documentElement:{lang:"en",dataset:{aidenStandalone:"false"}}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},setTimeout:()=>1,clearTimeout(){},performance:{now:()=>time},Image:class {get naturalWidth(){return 512}get naturalHeight(){return 512}set src(x){this.onload?.()}},SpeechSynthesisUtterance:class {constructor(text){this.text=text}},speechSynthesis:{getVoices:()=>[{lang:"en-US",localService:true}],speak(u){utterances.push(u)},cancel(){canceled++}}};
vm.createContext(context);vm.runInContext(fs.readFileSync(require("node:path").join(__dirname,"../avatar_voice.js"),"utf8"),context);
const {AidenVoice:v,AidenAvatar:a}=context;
v.init();assert.equal(element("speak").checked,true);assert.equal(element("avatarCanvas").hidden,false);assert.equal(element("avatarFallback").hidden,true);assert(draws>0);
let progress=[],done=0;
v.speak("Hello Aiden. How are you?",{onProgress:x=>progress.push(x),onComplete:()=>done++,localOnly:true});
const u=utterances.at(-1);assert.equal(a.state.speaking,false);u.onstart();assert.equal(a.state.speaking,true);
time=110;u.onboundary({charIndex:6});assert.equal(progress.at(-1),"Hello ");a.draw(time);assert(fill>0,"speaking moves the mouth pixels");
u.onend();assert.equal(a.state.speaking,false);assert.equal(progress.at(-1),"Hello Aiden. How are you?");assert.equal(done,1);
const long=("A longer response with several words. ").repeat(40);const start=utterances.length;v.speak(long,{onComplete:()=>done++});
while(a.state.speaking||!element("avatarStop").disabled){const x=utterances.at(-1);x.onstart();x.onend()}
assert.equal(utterances.slice(start).map(x=>x.text).join(""),long);assert.equal(done,2);
v.speak("first",{onComplete:()=>done++});const first=utterances.at(-1);v.speak("second",{onComplete:()=>done++});first.onstart();v.stop();first.onend();assert.equal(done,4);assert.equal(a.state.speaking,false);assert(canceled>0);
v.speak("error",{onComplete:()=>done++});utterances.at(-1).onerror({error:"not-allowed"});assert.equal(done,5);assert.equal(a.state.speaking,false);
context.speechSynthesis.getVoices=()=>[];v.speak("local only",{localOnly:true,onComplete:()=>done++});assert.equal(done,6);assert.match(element("avatarVoiceStatus").textContent,/No local/);
element("avatarRemove").onclick();assert(!storage.has("aether-private-avatar"));assert.equal(element("avatarCanvas").hidden,true);
console.log("PASS: private portrait migration, real start/boundary/end event handling, actual canvas mouth deformation, untruncated speech chunks, stop/queue cancellation, speech failure and local voice privacy.");
