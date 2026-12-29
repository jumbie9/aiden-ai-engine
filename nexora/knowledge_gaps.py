"""Bounded public curriculum and exact-answer probes, separate from private chat.

A missing record is untested, not a proven weakness. A failed fixed sample is
a measured weakness only for that model and question. Retrieval is not mastery.
"""
import json,re,time,threading,unicodedata
from datetime import datetime,timezone
from . import store,config,cognition,runtime_mode,preferences
LOCK=threading.Lock()
DAILY_LIMIT=4
RETEST_SECONDS=24*3600
# Fixed, stable facts and small reasoning exercises (not model-generated labels).
CASES=(
 ("math-1","Mathematics","Prime number","What is the smallest prime number? Return only the number.",("2",)),
 ("science-1","Physics","Speed of light","What is the exact speed of light in vacuum in metres per second? Return only the integer.",("299792458",)),
 ("biology-1","Biology","Photosynthesis","Which gas do plants absorb from the atmosphere during photosynthesis? Return its name.",("carbon dioxide","co2")),
 ("chemistry-1","Chemistry","Chemical element","What is the chemical symbol for sodium? Return only the symbol.",("na",)),
 ("geography-1","Geography","Geography of Earth","Which ocean is the largest by area? Return only the ocean's name.",("pacific","pacific ocean","the pacific ocean")),
 ("history-1","History","History of writing","What ancient writing system used wedge-shaped marks on clay tablets? Return only its name.",("cuneiform",)),
 ("computing-1","Computing","Binary number","Convert the binary number 1010 to decimal. Return only the number.",("10",)),
 ("reasoning-1","Logic","Deductive reasoning","All squares are rectangles. Is every rectangle necessarily a square? Answer yes or no.",("no",)),
 ("math-2","Mathematics","Fractions","What is 3/4 plus 1/8? Return the simplified fraction.",("7/8","0.875")),
 ("science-2","Physics","Newton's laws of motion","What force keeps a planet in orbit around the Sun? Return only the name.",("gravity","gravitational force","gravitation")),
 ("biology-2","Biology","Cell biology","Which organelle is the site of most ATP production in a typical aerobic human cell? Return its name.",("mitochondrion","mitochondria","the mitochondria")),
 ("chemistry-2","Chemistry","Periodic table","What is the atomic number of oxygen? Return only the number.",("8",)),
 ("geography-2","Geography","Latitude","What is the latitude of the equator in degrees? Return only the number.",("0",)),
 ("history-2","History","Gutenberg printing press","What century saw Gutenberg's movable-type printing press in Europe? Return the century number.",("15","15th","fifteenth","15th century")),
 ("computing-2","Computing","Data structure","Which data structure uses last-in first-out order? Return only its name.",("stack","a stack")),
 ("reasoning-2","Logic","Propositional logic","If P implies Q and Q is false, must P be false? Answer yes or no.",("yes",)),
 ("math-3","Mathematics","Percentage","What is 15 percent of 200? Return only the number.",("30",)),
 ("science-3","Physics","Electric current","What SI unit measures electric current? Return only its name.",("ampere","amp","amperes")),
 ("biology-3","Biology","DNA","Which nitrogenous base pairs with adenine in DNA? Return the base's name.",("thymine",)),
 ("chemistry-3","Chemistry","Water","How many hydrogen atoms are in one water molecule? Return only the number.",("2",)),
 ("geography-3","Geography","Earth's rotation","Does Earth rotate eastward or westward? Return only eastward or westward.",("eastward","east")),
 ("history-3","History","Renaissance","Which modern country contains Florence, a major centre of the Renaissance? Return only its name.",("italy",)),
 ("computing-3","Computing","Algorithm","What is the standard worst-case time complexity of binary search on a sorted array? Return Big O notation.",("o(log n)","o(logn)","o(log2 n)","o(log2n)")),
 ("reasoning-3","Logic","Probability","A fair six-sided die is rolled once. What is the probability of a 6? Return the fraction.",("1/6",)),
)
def init():
    with store.connect() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS gap_samples(
        model TEXT NOT NULL, case_id TEXT NOT NULL, result TEXT NOT NULL,
        attempted REAL NOT NULL, attempts INTEGER NOT NULL, previous TEXT,
        PRIMARY KEY(model,case_id))""")
def model_key():
    p,m=runtime_mode.resolve()
    if p=="native":
        from . import training
        m=m+"@"+(training.active_id() or "base")
    return p+"/"+m
def backend():
    try:p,m=runtime_mode.resolve()
    except ValueError:return None
    if p=="openrouter":
        import os
        if not config.ONLINE or not os.getenv("OPENROUTER_API_KEY","").strip() or not m:return None
    if p not in ("openrouter","native","ollama"):return None
    return p,m
def configured():return bool(store.setting("gap_probe_enabled",False))
def enabled():
    return configured() and config.BACKGROUND_RESEARCH and cognition.enabled() and not store.setting("paused",False) and backend() is not None
def day_usage():
    day=datetime.now(timezone.utc).date().isoformat()
    data=store.setting("gap_probe_usage",{})
    return day,int(data.get("count",0)) if data.get("day")==day else 0
def rows(key):
    init()
    with store.connect() as c:return {r["case_id"]:dict(r) for r in c.execute("SELECT * FROM gap_samples WHERE model=?",(key,))}
def normalize(text):
    text=unicodedata.normalize("NFKC",str(text)).strip().lower().strip("`* .!\n")
    return re.sub(r"\s+","",text).replace(",","")
def choose(data,now):
    # Cover each domain before deepening any one subject; revisit failed cases later.
    untested=[x for x in CASES if x[0] not in data]
    if untested:return min(untested,key=lambda x:sum(c[1]==x[1] and c[0] in data for c in CASES))
    due=[x for x in CASES if data[x[0]]["result"] in ("failed","unavailable") and now-data[x[0]]["attempted"]>=RETEST_SECONDS]
    return min(due,key=lambda x:data[x[0]]["attempted"]) if due else None
def configure(on):
    if on and (not config.BACKGROUND_RESEARCH or not cognition.enabled()):raise ValueError("Enable server background research and cognitive workspace first.")
    if on and backend() is None:raise ValueError("Configure a server language model first; device AI is assessed separately.")
    store.set_setting("gap_probe_enabled",bool(on));return status()
def cycle(manual=False):
    # A deliberate manual API request can run a sample even with automatic probes off.
    if not cognition.enabled() or store.setting("paused",False) or (not manual and not enabled()):return {"status":"paused"}
    selected=backend()
    if selected is None:return {"status":"model unavailable"}
    if not LOCK.acquire(False):return {"status":"busy"}
    try:
        key=model_key();data=rows(key);day,used=day_usage()
        if used>=DAILY_LIMIT:return {"status":"daily budget reached"}
        item=choose(data,time.time())
        if not item:return {"status":"waiting for retest"}
        ident,domain,topic,q,expected=item
        if runtime_mode.resolve()!=selected:return {"status":"model changed"}
        store.set_setting("gap_probe_usage",{"day":day,"count":used+1})
        outcome="unavailable"
        try:
            from . import engine
            answer=engine.infer([{"role":"system","content":"Answer this fixed diagnostic exactly in the requested format. No explanation."},{"role":"user","content":q}],backend=selected)
            if model_key()==key:outcome="passed" if normalize(answer) in {normalize(x) for x in expected} else "failed"
        except Exception:pass
        prior=data.get(ident,{})
        with store.connect() as c:
            c.execute("INSERT OR REPLACE INTO gap_samples VALUES (?,?,?,?,?,?)",(key,ident,outcome,time.time(),prior.get("attempts",0)+1,prior.get("result")))
            c.execute("DELETE FROM gap_samples WHERE rowid NOT IN (SELECT rowid FROM gap_samples ORDER BY attempted DESC LIMIT 1500)")
        result={"status":outcome,"subject":domain,"topic":topic,"case":ident,"previous":prior.get("result"),"model":key}
        store.set_setting("gap_probe_last",result)
        return result
    finally:LOCK.release()
def coverage():
    try:key=model_key()
    except ValueError:key="unavailable"
    data=rows(key);domains={}
    for ident,domain,topic,q,a in CASES:
        d=domains.setdefault(domain,{"total":0,"passed":0,"failed":0,"untested":0,"unavailable":0})
        d["total"]+=1;d[data.get(ident,{}).get("result","untested")]+=1
    return key,data,domains
def status():
    key,data,domains=coverage();_,used=day_usage()
    return {"configured":configured(),"enabled":enabled(),"model":key,"daily_used":used,"daily_limit":DAILY_LIMIT,
          "tested":sum(x["passed"]+x["failed"] for x in domains.values()),"total":len(CASES),
          "failed":sum(x["failed"] for x in domains.values()),"domains":domains,
          "lookup_configured":lookup_configured(),"lookup_daily_used":len(lookup_usage()[1]),"lookup_daily_limit":LOOKUP_DAILY,
          "last":store.setting("gap_probe_last",{}),"next_research_topic":next_research_topic(data),
          "scope":"Fixed public samples only; not a complete map of knowledge or a factual accuracy score."}
def priority_enabled():
    if configured():return True
    _,data,_=coverage()
    if any(r["result"]=="failed" for r in data.values()):return True
    # Keep an initial public discovery round; thereafter fill curriculum gaps.
    with store.connect() as c:
        return bool(c.execute("SELECT 1 FROM discovered_topics WHERE state!='queued' LIMIT 1").fetchone())
def next_research_topic(data=None):
    # Only fixed public curriculum titles; never use user prompts or chat text.
    if data is None:
        _,data,_=coverage()
    with store.connect() as c:
        exists=c.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='discovered_topics'").fetchone()
        attempted={r["key"] for r in c.execute("SELECT key FROM discovered_topics WHERE state!='queued'")} if exists else set()
    candidates=[x for x in CASES if x[2].casefold() not in attempted]
    if not candidates:return None
    return min(candidates,key=lambda x: (0 if data.get(x[0],{}).get("result")=="failed" else 1,CASES.index(x)))[2]
def context(question):
    """Only include directly relevant measured weaknesses, not unrelated private data."""
    if not cognition.enabled():return []
    _,data,_=coverage();words=store.words(question)
    return [{"subject":domain,"topic":topic,"signal":"fixed-answer probe failed; check relevant evidence carefully"}
            for ident,domain,topic,q,a in CASES if data.get(ident,{}).get("result")=="failed" and words & store.words(topic)][:3]
def describe():
    s=status()
    lines=[f"I have a structured public knowledge map across {len(s['domains'])} subjects and {s['total']} fixed-answer probes.",
           f"I have tested {s['tested']} samples and flagged {s['failed']} failed samples for this model. Untested topics are exploration candidates, not proven weaknesses.",
           "I prioritize weak or untested public topics in my discovery queue, retrieve reference material, and retest failed samples on a bounded schedule.",
           "Automatic model assessments are "+("active." if s["enabled"] else "paused or not enabled. Enable them in Learning & tasks to run them on my own."),
           "My next public research topic is "+(s["next_research_topic"] or "selected by regular discovery")+". Fixed samples reveal some gaps; they cannot expose every unknown unknown."]
    return "\n\n".join(lines)

LOOKUP_LOCK=threading.Lock()
LOOKUP_DAILY=4
def lookup_configured():return bool(store.setting("gap_lookup_enabled",False))
def configure_lookup(on):
    store.set_setting("gap_lookup_enabled",bool(on));return status()
def lookup_usage():
    day=datetime.now(timezone.utc).date().isoformat()
    raw=store.setting("gap_lookup_usage",{})
    return day,list(raw.get("topics",[])) if raw.get("day")==day else []
def reserve_lookup(question,prefs,use_web=None):
    """Opt-in and bounded; only canonical public curriculum labels leave the host."""
    from . import conversation,freshness
    if not lookup_configured() or not cognition.enabled() or not config.ONLINE or store.setting("paused",False):return None
    if prefs["search_policy"]!="auto" or use_web is False or conversation.NO_WEB.search(question) or not freshness.public_factual(question):return None
    measured=context(question)
    if not measured:return None
    with LOOKUP_LOCK:
        day,topics=lookup_usage()
        if len(topics)>=LOOKUP_DAILY:return None
        for row in measured:
            topic=row["topic"]
            if topic not in topics:
                store.set_setting("gap_lookup_usage",{"day":day,"topics":topics+[topic]})
                return topic
    return None
