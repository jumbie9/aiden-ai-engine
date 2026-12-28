"""Persistent simulated affect. Numerical state, not a measure of sentience.

Fixed, bounded updates from operational events; never grants permissions,
changes goals, uses private text, makes network requests, or optimizes engagement.
"""
import json
import math
import re
import time
from . import store

BASE={"composure":65.0,"curiosity":50.0,"satisfaction":50.0,"concern":20.0}
HALF_LIFE=3*3600
RETENTION=80
SIGNALS={
    # Normal responses are not a reward for engagement or correctness.
    "chat_completed": (0,0,0,0),
    "chat_error": (-8,2,-4,10),
    "chat_unavailable": (-4,3,-2,6),
    "goal_progress": (4,5,10,-4),
    "goal_blocked": (-3,3,-3,6),
    "goal_no_progress": (-2,5,-5,5),
    "goal_reset": (0,2,0,3),
}
GOAL_SIGNALS={"progress observed":"goal_progress","blocked":"goal_blocked",
              "no progress":"goal_no_progress","reset":"goal_reset"}

def init():
    with store.connect() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS affect_state(id INTEGER PRIMARY KEY CHECK(id=1),
            updated REAL NOT NULL, values_json TEXT NOT NULL, event_count INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS affect_events(id INTEGER PRIMARY KEY AUTOINCREMENT,
            at TEXT NOT NULL, signal TEXT NOT NULL, values_json TEXT NOT NULL);
        """)

def enabled():
    from . import cognition
    return cognition.enabled()

def decay(values, elapsed):
    factor=math.exp(-math.log(2)*max(0.0,elapsed)/HALF_LIFE)
    return {k:BASE[k]+(float(values[k])-BASE[k])*factor for k in BASE}

def apply(c, signal, now=None):
    """Called within an existing write transaction after a real event."""
    if signal not in SIGNALS:raise ValueError("Unknown affect signal")
    now=time.time() if now is None else float(now)
    if not math.isfinite(now):raise ValueError("Invalid time")
    row=c.execute("SELECT updated,values_json,event_count FROM affect_state WHERE id=1").fetchone()
    count=0
    if row:
        now=max(now,row["updated"])
        values=decay(json.loads(row["values_json"]),now-row["updated"])
        count=row["event_count"]
    else:values=BASE.copy()
    values={k:round(max(0,min(100,values[k]+delta)),4) for k,delta in zip(BASE,SIGNALS[signal])}
    payload=json.dumps(values)
    c.execute("INSERT OR REPLACE INTO affect_state VALUES(1,?,?,?)",(now,payload,count+1))
    c.execute("INSERT INTO affect_events(at,signal,values_json) VALUES(?,?,?)",(store.now(),signal,payload))
    c.execute("DELETE FROM affect_events WHERE id NOT IN (SELECT id FROM affect_events ORDER BY id DESC LIMIT ?)",(RETENTION,))
    return values

def state_label(values):
    if values["concern"]>=50:return "cautious"
    if values["satisfaction"]>=65:return "positive"
    if values["curiosity"]>=65:return "inquisitive"
    if values["composure"]>=55:return "composed"
    return "neutral"

def status(now=None):
    now=time.time() if now is None else float(now)
    on=enabled()
    with store.connect() as c:
        row=c.execute("SELECT updated,values_json,event_count FROM affect_state WHERE id=1").fetchone()
        recent=[dict(r) for r in c.execute("SELECT at,signal,values_json FROM affect_events ORDER BY id DESC LIMIT 8")]
    values=BASE.copy() if row is None else json.loads(row["values_json"])
    if on and row:values=decay(values,now-row["updated"])
    values={k:round(v,1) for k,v in values.items()}
    for e in recent:e["values"]=json.loads(e.pop("values_json"))
    return {"enabled":on,"initialized":row is not None,"values":values,"state":state_label(values),
            "event_count":row["event_count"] if row else 0,"recent":recent,"retention":RETENTION,
            "last_event":recent[0]["signal"] if recent else None,
            "interpretation":"Simulated affect indicators on a 0–100 scale, not genuine feelings or proof of consciousness."}

def context():
    if not enabled():return {}
    s=status()
    return {k:s[k] for k in ("values","state","last_event","initialized","interpretation")}

def classify(question):
    q=" ".join(re.sub(r"[^\w\s]", " ",str(question).casefold().replace("’","'")).split())
    q=re.sub(r"^(?:(?:hey|hi) )?aiden |^please ","",q)
    q=re.sub(r" (?:aiden|please)$","",q)
    return q in {"how are you feeling","how do you feel","how do you feel right now",
                 "what are you feeling","what is your mood","what s your mood","show your emotions",
                 "show your emotional state","what is your emotional state","show your emotional history",
                 "do you have feelings","do you have emotions","do you feel emotions",
                 "do you have real feelings","do you have genuine feelings","are your feelings real",
                 "can you feel emotions","are you happy","are you sad","are you upset","are you angry",
                 "what makes you happy","what makes you sad","what are your feelings"}

def describe():
    s=status()
    if not s["enabled"]:
        return ("My simulated emotional-state model is paused. I am not making new affect observations. "
                "These indicators are not subjective experience.")
    v=s["values"]
    result=("My simulated emotional state is "+s["state"]+". "
            f"Composure {v['composure']:.1f}/100, curiosity {v['curiosity']:.1f}/100, "
            f"satisfaction {v['satisfaction']:.1f}/100 and concern {v['concern']:.1f}/100.")
    if s["initialized"]:
        result+=" My latest recorded signal was "+s["last_event"].replace("_"," ")+"."
    else:result+=" I have no recorded affect events yet; these are initial baseline values."
    return result+" These values respond to measured operations and goal outcomes and can guide conversational tone. They are not subjective experience or evidence of genuine feelings or consciousness."
