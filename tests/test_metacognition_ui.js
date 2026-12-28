const assert=require('assert'), vm=require('vm'),fs=require('fs');
const nodes={};
function node(){return {textContent:'',children:[],className:'',append(x){this.children.push(x)},replaceChildren(){this.children=[]}}}
const data={enabled:true,interval_seconds:60,focus:null,trials:0,recent_predictions:[],recent_events:[],
 simulated_affect:{enabled:true,initialized:true,event_count:2,state:'cautious',values:{composure:45,curiosity:55,satisfaction:40,concern:51},recent:[{at:'now',signal:'chat_error'}]},
 reflection_journal:{enabled:true,observed:3,completed:1,errors:1,unavailable:1,recent:[{at:"now",mode:"research",outcome:"unavailable",sources:0}]},
 self_model:{enabled:true,observation:{at:'now',provider:'openrouter',indexed:1,catalog:100,passed:2,assessed:3},
 goal:{title:'Measure competency',plan:'Complete one check.',baseline:3,target:4},
 history:[{at:'now',title:'Study',outcome:'progress observed',baseline:0,observed:1,reason:'Measured only'}]}};
let requests=[];
const sandbox={$:id=>nodes[id]||(nodes[id]=node()),document:{createElement:node},
 api:async(name,body)=>{requests.push([name,body]);return data},notice:e=>{throw Error(e)}};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('static/cognition.js','utf8'),sandbox);
(async()=>{
 await sandbox.cognitiveRefresh();
 assert(nodes.metaState.textContent.includes('2/3'));
 assert(nodes.affectSummary.textContent.includes('cautious'));
 assert(nodes.affectIndicators.children[0].textContent.includes('45 / 100'));
 assert(nodes.affectEvents.children[0].textContent.includes('chat error'));
 assert(nodes.reflectionSummary.textContent.includes('3 recent operations'));
 assert(nodes.reflectionEpisodes.children[0].textContent.includes('unavailable'));
 assert(nodes.metaGoal.textContent.includes('target 4'));
 assert(nodes.metaReviews.children[0].textContent.includes('progress observed'));
 await nodes.cognitiveToggle.onclick();
 assert.equal(requests.find(r=>r[0]==='cognition/configure')[1].enabled,false);
 data.enabled=false;data.self_model.enabled=false;data.reflection_journal.enabled=false;data.simulated_affect.enabled=false;
 await sandbox.cognitiveRefresh();
 assert(nodes.metaState.textContent.startsWith('Paused'));
 assert(nodes.metaGoal.textContent.startsWith('Paused'));
 assert(nodes.reflectionSummary.textContent.startsWith('Paused'));
 assert(nodes.affectSummary.textContent.startsWith('Paused'));
 console.log('PASS: self-model observations, goal target, reflection history, workspace pause control (simulated DOM).');
})().catch(e=>{console.error(e);process.exit(1)});
