import json,time,unittest,tempfile
from pathlib import Path
from unittest.mock import patch
from test_nexora import app,TestClient,AUTH,HEAD
from nexora import store,knowledge_gaps as gaps,answer_audit as audit,engine,response_review,discovery,config,crawler

BACKEND=("ollama","fixture")
class Cognitive58Tests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.p=patch.object(store,"DB",Path(self.tmp.name)/"test.sqlite3");self.p.start();self.addCleanup(self.p.stop)
        store.init();crawler.init();discovery.init();store.set_setting("paused",False)
        self.backend=patch.object(gaps.runtime_mode,"resolve",return_value=BACKEND);self.backend.start();self.addCleanup(self.backend.stop)
    def test_curated_failures_and_retest(self):
        self.assertEqual(gaps.status()["total"],24)
        self.assertEqual(gaps.status()["tested"],0)
        with patch.object(engine,"infer",return_value="9") as inference:
            self.assertEqual(gaps.cycle()["status"],"paused");inference.assert_not_called()
            r=gaps.cycle(manual=True)
            self.assertEqual(r["status"],"failed")
            self.assertEqual(r["topic"],"Prime number")
            self.assertEqual(inference.call_args.kwargs["backend"],BACKEND)
            self.assertNotIn("private chat",str(inference.call_args.args))
        self.assertEqual(gaps.status()["failed"],1)
        self.assertEqual(gaps.next_research_topic(),"Prime number")
        self.assertTrue(gaps.context("Explain prime numbers"))
        with patch.object(engine,"infer",return_value="299792458"):
            self.assertEqual(gaps.cycle(manual=True)["status"],"passed")
        data={i:{"result":"passed","attempted":0} for i,*_ in gaps.CASES}
        data["math-1"]={"result":"failed","attempted":time.time()-gaps.RETEST_SECONDS-5}
        self.assertEqual(gaps.choose(data,time.time())[0],"math-1")
    def test_budget_pause_and_public_priority(self):
        with patch.object(engine,"infer",return_value="9"):
            gaps.cycle(manual=True)
        with patch.object(discovery.config,"ONLINE",True),patch.object(discovery,"discover_public",return_value=["Geology"]),patch.object(discovery,"from_library",return_value=[]),patch.object(discovery.research,"research",return_value=([],[])) as search,patch.object(discovery,"article",return_value=None):
            result=discovery.cycle()
            self.assertEqual(result["topic"],"Prime number")
            self.assertEqual(result["origin"],"knowledge gap")
            self.assertEqual(search.call_args.args[0],"Prime number")
        day,_=gaps.day_usage();store.set_setting("gap_probe_usage",{"day":day,"count":gaps.DAILY_LIMIT})
        with patch.object(engine,"infer") as model:
            self.assertEqual(gaps.cycle(manual=True)["status"],"daily budget reached")
            store.set_setting("paused",True)
            self.assertEqual(gaps.cycle(manual=True)["status"],"paused")
            model.assert_not_called()
    def test_arithmetic_and_optional_audit(self):
        self.assertEqual(audit.deterministic("2 + 2 = 5")["arithmetic_discrepancies"][0]["expected"],"4")
        self.assertFalse(audit.deterministic("1 / 3 = 0.333")["arithmetic_discrepancies"])
        self.assertFalse(audit.deterministic("```python\n2+2=5\n```")["arithmetic_discrepancies"])
        self.assertIn("arithmetic_discrepancy",response_review.assess("2 + 2 = 5")["flags"])
        with patch.object(engine,"infer",return_value="2 + 2 = 5") as model:
            result=engine.chat("Explain this calculation")
            self.assertIn("calculated 4",result["answer"])
            self.assertEqual(model.call_count,1)
        audit.configure(True)
        with patch.object(engine,"infer",side_effect=["2 + 2 = 5",json.dumps({"status":"revise","answer":"2 + 2 = 4."})]) as model:
            result=engine.chat("Explain the calculation again")
            self.assertEqual(result["answer"],"2 + 2 = 4.")
            self.assertEqual(result["audit"]["status"],"revised")
            self.assertEqual(model.call_count,2)
            self.assertTrue(all(c.kwargs["backend"]==BACKEND for c in model.call_args_list))
        with patch.object(engine,"infer",side_effect=["Initial answer.",'{"status":"revise","answer":"2+2=5"}']):
            result=engine.chat("Explain the concept")
            self.assertEqual(result["answer"],"Initial answer.")
            self.assertEqual(result["audit"]["status"],"revision_rejected")
        day,_=audit.usage();store.set_setting("answer_audit_usage",{"day":day,"count":audit.DAILY_LIMIT})
        with patch.object(engine,"infer",return_value="Answer.") as model:
            result=engine.chat("Explain the next concept")
            self.assertEqual(result["audit"]["status"],"daily_budget_reached")
            self.assertEqual(model.call_count,1)
    def test_automatic_gap_lookup_is_opt_in_and_canonical(self):
        with patch.object(engine,"infer",return_value="9"):gaps.cycle(manual=True)
        prefs={"search_policy":"auto"}
        with patch.object(config,"ONLINE",True):
            self.assertIsNone(gaps.reserve_lookup("What is a prime number?",prefs))
            gaps.configure_lookup(True)
            self.assertIsNone(gaps.reserve_lookup("What is a prime number?",{"search_policy":"offline"}))
            self.assertIsNone(gaps.reserve_lookup("What is a prime number?",{"search_policy":"on_request"}))
            self.assertIsNone(gaps.reserve_lookup("What is my prime number?",prefs))
            with patch.object(engine.research,"research",return_value=([],[])) as search,patch.object(engine.live_tools,"web_search_configured",return_value=False),patch.object(engine,"infer",return_value="A prime number has exactly two positive divisors."):
                out=engine.chat("What is a prime number? Explain using examples.")
                search.assert_called_once_with("Prime number")
                self.assertIn("Automatic knowledge-gap research",out["evidence_status"])
            self.assertIsNone(gaps.reserve_lookup("What is a prime number?",prefs))
    def test_authenticated_controls_and_natural_gap_answer(self):
        with TestClient(app) as c:
            self.assertEqual(c.get("/api/knowledge-gaps").status_code,401)
            self.assertEqual(c.post("/api/answer-audit/configure",auth=AUTH,json={"enabled":True}).status_code,403)
            r=c.get("/api/knowledge-gaps",auth=AUTH)
            self.assertEqual(r.status_code,200)
            self.assertEqual(len(r.json()["domains"]),8)
            with patch.object(engine,"infer") as model:
                out=c.post("/api/chat",auth=AUTH,headers=HEAD,json={"question":"How do you identify gaps in your knowledge?"})
                self.assertIn("24 fixed-answer probes",out.json()["answer"])
                model.assert_not_called()
            self.assertEqual(c.post("/api/answer-audit/configure",auth=AUTH,headers=HEAD,json={"enabled":True}).status_code,200)
            self.assertTrue(c.get("/api/answer-audit",auth=AUTH).json()["configured"])
