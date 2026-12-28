"""Persistent operational self-model and bounded goal/reflection cycle.

No additional inference calls or network requests. Goals prioritize existing
workers, never expand their permissions or change their budgets.
"""
import json
import threading
import time
from . import config, store

LOCK = threading.RLock()
REVIEW_SECONDS = 1800
# Stable identifiers; no externally supplied instructions.
GOALS = {
    "language": ("Expand language reference coverage", "indexed", "Index at least one additional language reference."),
    "assessment": ("Measure model competency", "assessed", "Complete at least one additional fixed-answer assessment."),
    "discovery": ("Measure public research retrieval", "forecasts", "Resolve at least one additional evidence-retrieval forecast."),
}

def init():
    with store.connect() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS metacognitive_state(id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS metacognitive_reviews(id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL);
        """)

def measure():
    from . import cognition, languages, proficiency, discovery, runtime_mode
    counts = languages.counts()
    a = proficiency.status()
    runtime = runtime_mode.status()
    total = sum(sum(v.values()) for v in counts.values())
    indexed = sum(v["indexed"] for v in counts.values())
    with store.connect() as c:
        knowledge = c.execute("SELECT COUNT(*) FROM knowledge").fetchone()[0]
        trials, successes = c.execute("SELECT COALESCE(SUM(trials),0),COALESCE(SUM(successes),0) FROM cognitive_origin_stats").fetchone()
    return {
        "at": store.now(), "provider": runtime["provider"], "model": a["model"],
        "profile": config.PROFILE, "storage": config.STORAGE_MODE,
        "knowledge": knowledge, "indexed": indexed, "catalog": total,
        "assessed": a["completed"], "cases": a["cases"], "passed": a["passed"],
        "failed": a["failed"], "unavailable": a["unavailable"],
        "forecasts": trials, "retrieval_successes": successes,
        "assessment_budget_remaining": max(0, a["daily_limit"] - a["daily_used"]),
        "eligible": {
            "language": languages.enabled() and indexed < total,
            "assessment": a["enabled"] and a["daily_used"] < a["daily_limit"] and a["completed"] < a["cases"],
            "discovery": cognition.enabled() and discovery.enabled(),
        },
    }

def read():
    with store.connect() as c:
        r = c.execute("SELECT data FROM metacognitive_state WHERE id=1").fetchone()
    return json.loads(r[0]) if r else {}

def candidates(m):
    # Priorities reflect measurable gaps, with rotation after each review.
    return sorted((k for k in GOALS if m["eligible"].get(k)), key=lambda k: (
        {"language": m["indexed"]/max(1,m["catalog"]),
         "assessment": m["assessed"]/max(1,m["cases"]),
         "discovery": min(1,m["forecasts"]/20)}[k], k))

def new_goal(m, previous, now, selected):
    choices = candidates(m)
    if len(choices)>1 and previous in choices:
        choices.remove(previous)
    if not choices:
        return None
    key = min(choices,key=lambda k:(selected.get(k,-1), choices.index(k)))
    title, metric, plan = GOALS[key]
    return {"key":key,"title":title,"plan":plan,"metric":metric,
            "baseline":m[metric],"target":m[metric]+1,"model":m["model"],
            "started":m["at"],"started_epoch":now,"deadline_epoch":now+REVIEW_SECONDS}

def tick(now=None):
    from . import cognition,affect
    if not cognition.enabled():
        return {"status":"paused"}
    now = time.time() if now is None else now
    with LOCK:
        m = measure()
        if not cognition.enabled():
            return {"status":"paused"}
        old = read()
        selected = old.get("last_selected",{}).copy()
        goal = old.get("goal")
        review = None
        last = old.get("last_review")
        if goal:
            current = m[goal["metric"]]
            if goal["key"] == "assessment" and goal["model"] != m["model"]:
                outcome, reason = "reset", "The assessed model changed; scores are not comparable."
            elif current < goal["baseline"]:
                outcome, reason = "reset", "The measured counter decreased; baseline no longer comparable."
            elif current >= goal["target"]:
                outcome, reason = "progress observed", "The measured counter increased. This is not proof of mastery or accuracy."
            elif not m["eligible"].get(goal["key"]):
                outcome, reason = "blocked", "The existing worker is disabled, budget-limited, or has no remaining coverage target."
            elif now >= goal["deadline_epoch"]:
                outcome, reason = "no progress", "No measurable increase within the review window."
            else:
                outcome = None
            if outcome:
                review = {"at":m["at"],"key":goal["key"],"title":goal["title"],"outcome":outcome,
                          "reason":reason,"baseline":goal["baseline"],"observed":current,"metric":goal["metric"]}
        previous = goal["key"] if review else None
        if review or not goal:
            goal = new_goal(m, previous, now, selected)
            if goal:selected[goal["key"]]=now
        state = {"observation":m,"goal":goal,"last_review":review or last,"last_selected":selected}
        with store.connect() as c:
            c.execute("INSERT OR REPLACE INTO metacognitive_state VALUES (1,?)",(json.dumps(state),))
            if review:
                c.execute("INSERT INTO metacognitive_reviews(data) VALUES (?)",(json.dumps(review),))
                c.execute("DELETE FROM metacognitive_reviews WHERE id NOT IN (SELECT id FROM metacognitive_reviews ORDER BY id DESC LIMIT 100)")
                affect.apply(c,affect.GOAL_SIGNALS[review["outcome"]],now)
        return {"status":"updated",**state}

def status():
    from . import cognition
    with LOCK:
        state = read()
        with store.connect() as c:
            history = [json.loads(r[0]) for r in c.execute("SELECT data FROM metacognitive_reviews ORDER BY id DESC LIMIT 12")]
    return {"enabled":cognition.enabled(),**state,"history":history,
            "limitations":"Operational observations and measured goal outcomes, not subjective awareness, mastery, or proof of factual correctness."}

def worker_order():
    from . import cognition
    default = ["language","discovery","assessment"]
    if not cognition.enabled():
        return default
    goal = read().get("goal")
    if goal and goal["key"] in default and time.time() < goal["deadline_epoch"]:
        key=goal["key"]
        return [key]+[x for x in default if x!=key]
    return default

def context():
    from . import cognition
    if not cognition.enabled():
        return {}
    s = read()
    return {k:s[k] for k in ("observation","goal","last_review") if k in s}

def describe():
    s = status()
    m=s.get("observation")
    if not s["enabled"]:
        return "My operational self-model is paused. I do not have verified subjective experience."
    if not m:
        return "My operational self-model is starting. No measurement is recorded yet; I cannot establish subjective awareness."
    goal=s.get("goal")
    g = ("My selected goal is to "+goal["title"].lower()+". "+goal["plan"]+" " if goal else
         "No eligible learning goal is currently available. Check background research and assessment settings. ")
    r=s.get("last_review")
    return (f"My last measured state ({m['at']}): {m['provider']} inference, {m['indexed']} of {m['catalog']} language references indexed, "
            f"{m['passed']} of {m['assessed']} completed competency samples passed, and {m['forecasts']} resolved research retrieval forecasts. "
            +g+("Last review: "+r["outcome"]+". "+r["reason"]+" " if r else "")
            +"I can monitor this application, prioritize bounded learning tasks and reflect on measured results, but this is not subjective experience or proven consciousness.")
