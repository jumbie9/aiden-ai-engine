let cognitiveStateData={};
function cognitiveLine(container,text){const row=document.createElement('div');row.className='activity-row';row.textContent=text;container.append(row)}
async function cognitiveRefresh(){
  try{
    const s=await api('cognition');cognitiveStateData=s;
    $('cognitiveState').textContent=(s.enabled?'Active':'Paused')+' · self-monitoring every '+s.interval_seconds+' seconds while the server runs';
    $('cognitiveToggle').textContent=s.enabled?'Pause workspace':'Resume workspace';
    $('cognitiveFocus').textContent=s.focus?s.focus.module+' · '+s.focus.detail:'No recent operational focus';
    $('cognitiveMetrics').textContent=s.trials?s.trials+' resolved forecasts · '+s.successes+' retrieved evidence · mean squared prediction error '+s.brier_score:'No completed forecasts. Enable independent discovery to collect forecast outcomes.';
    const meta=s.self_model||{}, obs=meta.observation, goal=meta.goal;
    $('metaState').textContent=obs?(meta.enabled?'Last measured':'Paused · last measured')+' '+obs.at+' · '+obs.provider+' · '+obs.indexed+'/'+obs.catalog+' language references · '+obs.passed+'/'+obs.assessed+' completed samples passed':'No measurement yet';
    $('metaGoal').textContent=goal?(meta.enabled?'':'Paused · ')+goal.title+' — '+goal.plan+' Baseline '+goal.baseline+', target '+goal.target+'.':'No eligible goal recorded.';
    $('metaReviews').replaceChildren();
    for(const r of meta.history||[])cognitiveLine($('metaReviews'),r.at+' · '+r.title+' · '+r.outcome+' · '+r.baseline+' → '+r.observed+' · '+r.reason);
    if(!(meta.history||[]).length)cognitiveLine($('metaReviews'),'Waiting for the first goal review.');
    const affect=s.simulated_affect||{};
    $('affectSummary').textContent=affect.values?(affect.enabled?'':'Paused · ')+affect.state+' · '+(affect.initialized?affect.event_count+' observed signals':'initial baseline'):'No affect data available.';
    $('affectIndicators').replaceChildren();
    for(const [key,value] of Object.entries(affect.values||{}))cognitiveLine($('affectIndicators'),key+' · '+value+' / 100');
    $('affectEvents').replaceChildren();
    for(const r of affect.recent||[])cognitiveLine($('affectEvents'),r.at+' · '+r.signal.replace(/_/g,' '));
    const journal=s.reflection_journal||{};
    $('reflectionSummary').textContent=journal.observed?(journal.enabled?'':'Paused · ')+journal.observed+' recent operations · '+journal.completed+' completed · '+journal.errors+' errors · '+journal.unavailable+' incomplete/unavailable':'No operational episodes recorded yet.';
    $('reflectionEpisodes').replaceChildren();
    for(const r of journal.recent||[])cognitiveLine($('reflectionEpisodes'),r.at+' · '+r.mode+' · '+r.outcome+' · '+r.sources+' sources');
    $('cognitiveForecasts').replaceChildren();
    for(const r of s.recent_predictions)cognitiveLine($('cognitiveForecasts'),r.topic+' · '+Math.round(r.probability*100)+'% predicted · '+(r.status==='resolved'?(r.outcome?'evidence received':'no evidence received'):r.status));
    $('cognitiveEvents').replaceChildren();
    for(const r of s.recent_events)cognitiveLine($('cognitiveEvents'),r.at+' · '+r.module+' · '+r.detail);
  }catch(e){$('cognitiveState').textContent=e.message}
}
$('cognitiveToggle').onclick=async()=>{try{await api('cognition/configure',{enabled:!cognitiveStateData.enabled});await cognitiveRefresh()}catch(e){notice(e.message)}};
$('cognitiveSnapshot').onclick=async()=>{try{await api('cognition/refresh',{});await cognitiveRefresh()}catch(e){notice(e.message)}};
