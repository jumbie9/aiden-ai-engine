"""Bounded, deterministic response checks. No extra model call or factual certification."""
import re
from . import store

def assess(answer, sources=(), freshness="", finish=""):
    answer=str(answer or "").strip()
    flags=[]
    if not answer: flags.append("empty_response")
    if finish=="length" or "[Response reached the model generation limit." in answer: flags.append("generation_limit")
    elif answer and (answer.endswith(("-", ":", ",", "**")) or answer.count("```")%2):
        flags.append("possible_incompletion")
    if freshness=="unavailable": flags.append("information_unavailable")
    ids={str(x.get("id")) for x in sources if isinstance(x,dict) and x.get("id") is not None}
    if ids and any(i not in ids for i in re.findall(r"\[(\d+)\]",answer)):
        flags.append("unmatched_citation")
    from . import answer_audit
    checks=answer_audit.deterministic(answer,sources)
    if checks["arithmetic_discrepancies"]:flags.append("arithmetic_discrepancy")
    return {"flags":flags,"status":"needs_attention" if flags else "checked","checks":checks,
            "scope":"Structural and bounded arithmetic checks only; general facts and reasoning are not independently verified."}

def init():
    with store.connect() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS response_reviews(
            id INTEGER PRIMARY KEY, at TEXT NOT NULL, provider TEXT NOT NULL,
            status TEXT NOT NULL, flags TEXT NOT NULL)""")

def record(review,provider):
    from . import cognition
    if not cognition.enabled():return
    import json
    init()
    with store.connect() as c:
        c.execute("INSERT INTO response_reviews(at,provider,status,flags) VALUES(?,?,?,?)",
                  (store.now(),provider,review["status"],json.dumps(review["flags"])))
        c.execute("DELETE FROM response_reviews WHERE id NOT IN (SELECT id FROM response_reviews ORDER BY id DESC LIMIT 500)")

def status():
    init()
    with store.connect() as c:
        rows=c.execute("SELECT status,COUNT(*) FROM response_reviews GROUP BY status").fetchall()
    counts=dict(rows)
    return {"reviewed":sum(counts.values()),"needs_attention":counts.get("needs_attention",0),
            "scope":"Structural checks only, not an accuracy score."}
