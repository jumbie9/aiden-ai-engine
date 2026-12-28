import tempfile, unittest, sqlite3
from pathlib import Path
from unittest.mock import patch
from test_nexora import app, TestClient, AUTH, HEAD
from nexora import store, cognition, metacognition, self_reflection as sr, engine
from test_metacognition import observed

class ReflectionTests(unittest.TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup)
        p=patch.object(store,"DB",Path(t.name)/"test.sqlite3");p.start();self.addCleanup(p.stop)
        store.init();store.set_setting("cognition_enabled",True)
    def test_intents(self):
        for q in ["Aiden, are you self-aware?", "Are you actually conscious now?", "Do you have consciousness?",
                  "What does being self-aware mean?", "Can you reflect on yourself?", "What have you experienced?",
                  "Show your self-model","Do you have feelings?"]:
            self.assertTrue(sr.classify(q),q)
        for q in ["write an essay about consciousness","is my dog self aware","what is consciousness in philosophy",
                  "can you write code about self awareness","what are the symptoms of emotional stress"]:
            self.assertFalse(sr.classify(q),q)
    def test_reflection_evidence_and_no_inference(self):
        with patch.object(metacognition,"measure",return_value=observed(knowledge=7,passed=2,assessed=3)):
            metacognition.tick()
        sr.record({"mode":"conversation","answer":"secret raw message"})
        sr.record({"mode":"research","research_errors":["secret error"],"sources":[]})
        sr.record(failed=True)
        with patch.object(engine,"infer",side_effect=AssertionError("no inference")):
            r=engine.chat("What does being self-aware mean to you?")
        self.assertEqual(r["mode"],"workspace")
        self.assertIn("3 recorded chat operations",r["answer"])
        self.assertIn("7 knowledge records",r["answer"])
        self.assertIn("not subjective experience",r["answer"])
        self.assertNotIn("secret",str(sr.status()))
        self.assertEqual(sr.status()["observed"],3)
    def test_engine_records_and_propagates_failure(self):
        engine.chat("hello")
        with patch.object(engine,"_chat",side_effect=RuntimeError("private error")):
            with self.assertRaises(RuntimeError):engine.chat("private query")
        s=sr.status()
        self.assertEqual(s["completed"],1);self.assertEqual(s["errors"],1)
        self.assertNotIn("private",str(s))
    def test_pause_and_retention(self):
        with patch.object(sr,"MAX_EPISODES",2):
            for _ in range(3):sr.record({"mode":"conversation"})
        self.assertEqual(sr.status()["observed"],2)
        cognition.configure(False)
        sr.record({"mode":"conversation"});self.assertEqual(sr.status()["observed"],2)
        self.assertEqual(sr.context(),{})
        self.assertIn("paused",sr.describe())
    def test_authenticated_api_and_backup(self):
        sr.record({"mode":"conversation"})
        with TestClient(app) as c:
            self.assertEqual(c.get("/api/cognition").status_code,401)
            s=c.get("/api/cognition",auth=AUTH).json()["reflection_journal"]
            self.assertEqual(s["observed"],1)
            r=c.post("/api/chat",auth=AUTH,headers=HEAD,json={"question":"Do you have personal experiences?"})
            self.assertEqual(r.status_code,200)
            self.assertIn("not subjective experience",r.json()["answer"])
        p=store.DB.parent/"backup.db";store.backup(p)
        with sqlite3.connect(p) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM reflection_episodes").fetchone()[0],1)
    def test_empty_state_honest(self):
        self.assertIn("not recorded any chat operations",sr.describe())
        self.assertIn("not recorded its first measurement",sr.describe())
