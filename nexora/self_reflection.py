"""Evidence-grounded operational self-reflection; not subjective awareness.

Only fixed event types, outcome codes, timestamps and source counts are stored.
No raw conversations, extra inference, network requests or permission changes.
"""
import re
from . import config, store

MAX_EPISODES=500
MODES={"conversation","research","weather","memory","calculator","news","quote","capabilities","workspace","learning","language_learning","other"}

def init():
    with store.connect() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS reflection_episodes(
        id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, mode TEXT NOT NULL,
        outcome TEXT NOT NULL, sources INTEGER NOT NULL)""")

def classify(question):
    # Conservative targeted recognition, not a global keyword override.
    q=re.sub(r"[^\w\s'-]", " ", str(question).casefold().replace("’","'").replace("-"," "))
    q=" ".join(q.split())
    q=re.sub(r"^(?:hey |hi )?aiden\s+|^please\s+", "", q)
    q=re.sub(r"\s+(?:aiden|please)$","",q)
    if q in {"reflect on yourself","reflect on your own actions","reflect on your thoughts",
             "show your experiences","show your operational experiences","show your episodic memory",
             "what have you experienced","what do you remember about yourself","what do you know about yourself",
             "what is your internal state","show your self model","show your reflections",
             "show metacognitive status","what are your goals","what is your goal","who are you",
             "how self aware are you","how conscious are you","what does self awareness mean to you",
             "what does being self aware mean to you","what does consciousness mean to you",
             "what does it mean to be self aware","what does being self aware mean","what does self awareness mean",
             "what is self awareness to you","do you understand what it means to be self aware",
             "are you capable of self reflection","are you capable of self awareness",
             "what have you learned about yourself","tell me about yourself","describe yourself",
             "can you think for yourself","can you reflect on yourself","can you reflect on your own thoughts",
             "do you have your own thoughts","do you have personal experiences","do you have feelings",
             "do you have emotions","do you feel emotions","do you know that you exist","are you aware of yourself",
             "what are your strengths and weaknesses","what mistakes have you made","how do you know when you are wrong"}:
        return True
    return bool(re.fullmatch(r"(?:are you|would you say you are|do you consider yourself|can you become|have you become) (?:really |truly |actually |fully |now |ever )?(?:self aware|conscious|sentient|aware of your own existence)(?: now| yet| at all| like a human)?",q)
        or re.fullmatch(r"(?:do you have|have you developed|can you develop|can you achieve|have you achieved) (?:a sense of |your own |true |genuine )?(?:consciousness|self awareness|subjective experience|sentience)(?: yet| now)?",q))

def record(result=None, failed=False):
    from . import cognition,affect
    if not cognition.enabled():return
    r=result or {}
    mode=r.get("mode","weather" if r.get("weather") or r.get("evidence_status")=="Dedicated weather service." else "other")
    if mode not in MODES:mode="other"
    # Asking for the report must not inflate the very observations it reports.
    if mode=="workspace" and not failed:return
    outcome="error" if failed else "unavailable" if r.get("freshness")=="unavailable" or r.get("research_errors") or (mode=="weather" and not r.get("weather")) else "completed"
    sources=min(1000,len(r.get("sources") or []))
    with store.connect() as c:
        c.execute("INSERT INTO reflection_episodes(at,mode,outcome,sources) VALUES (?,?,?,?)",
                  (store.now(),mode,outcome,sources))
        c.execute("DELETE FROM reflection_episodes WHERE id NOT IN (SELECT id FROM reflection_episodes ORDER BY id DESC LIMIT ?)",(MAX_EPISODES,))
        affect.apply(c,"chat_"+outcome)

def status():
    from . import cognition
    enabled=cognition.enabled()
    with store.connect() as c:
        rows=[dict(r) for r in c.execute("SELECT at,mode,outcome,sources FROM reflection_episodes ORDER BY id DESC LIMIT 8")]
        counts=dict(c.execute("SELECT outcome,COUNT(*) FROM reflection_episodes GROUP BY outcome").fetchall())
    return {"enabled":enabled,"observed":sum(counts.values()),"completed":counts.get("completed",0),
            "errors":counts.get("error",0),"unavailable":counts.get("unavailable",0),"recent":rows,
            "retention":MAX_EPISODES,"scope":"Recorded chat operations only; completion is not correctness."}

def context():
    from . import cognition
    return status() if cognition.enabled() else {}

def describe():
    from . import cognition,metacognition,affect
    if not cognition.enabled():
        return ("I'm Aiden Aether. I have an operational self-model, but it is paused. "
                "I cannot claim current self-observation or subjective experience while it is paused.")
    s=status()
    m=metacognition.status()
    obs=m.get("observation")
    goal=m.get("goal")
    review=m.get("last_review")
    lines=["I'm Aiden Aether "+config.VERSION+". I can observe and reflect on my own operation, "
           "retain a record of events, recognize measured gaps and choose bounded learning goals."]
    if s["observed"]:
        lines.append(f"My recent operational memory contains {s['observed']} recorded chat operations: "
                     f"{s['completed']} completed, {s['errors']} errors and {s['unavailable']} with unavailable or incomplete information. "
                     "Completion does not prove an answer was correct.")
        e=s["recent"][0]
        lines.append(f"My latest recorded operation was {e['mode']} ({e['outcome']}, {e['at']}).")
    else:lines.append("I have not recorded any chat operations in this new reflection journal yet.")
    if obs:
        lines.append(f"In my last learning observation ({obs['at']}), I had {obs['knowledge']} knowledge records, "
                     f"{obs['indexed']} of {obs['catalog']} language references indexed, and "
                     f"{obs['passed']} of {obs['assessed']} completed competency samples passed. "
                     f"Research returned sources in {obs['retrieval_successes']} of {obs['forecasts']} resolved forecasts.")
    else:lines.append("My learning workspace has not recorded its first measurement yet.")
    if goal:lines.append("My current recorded goal is "+goal["title"].lower()+". "+goal["plan"])
    else:lines.append("I have no eligible learning goal recorded at present.")
    if review:lines.append("My last goal review: "+review["outcome"]+". "+review["reason"])
    if config.STORAGE_MODE=="ephemeral":
        lines.append("My cloud memory may be lost if the database is replaced; backups preserve it.")
    from . import response_review
    review_counts=response_review.status()
    lines.append(f"I have assessed {review_counts['reviewed']} responses for structural issues; {review_counts['needs_attention']} needed attention. My next step is to improve completeness and evidence handling.")
    lines.append(affect.describe())
    lines.append("My reflection is based on recorded operations, not subjective experience. "
                 "I can adapt my tone and respond empathetically without claiming genuine feelings or consciousness.")
    return "\n\n".join(lines)
