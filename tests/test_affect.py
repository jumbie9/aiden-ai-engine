import tempfile, unittest, time, sqlite3
from pathlib import Path
from unittest.mock import patch
from test_nexora import app, TestClient, AUTH, HEAD
from nexora import store, cognition, metacognition, affect, engine, self_reflection
from test_metacognition import observed

class AffectTests(unittest.TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup)
        p=patch.object(store,"DB",Path(t.name)/"test.sqlite3");p.start();self.addCleanup(p.stop)
        store.init();store.set_setting("cognition_enabled",True)
        self.now=time.time()
    def test_initial_and_direct_intent(self):
        self.assertFalse(affect.status()["initialized"])
        self.assertIn("baseline",affect.describe())
        for q in ["How are you feeling?","Aiden, do you have genuine feelings?","Show your emotional state"]:
            self.assertTrue(affect.classify(q))
        self.assertFalse(affect.classify("how do humans feel emotions"))
        with patch.object(engine,"infer",side_effect=AssertionError("no inference")):
            r=engine.chat("Do you have feelings?")
        self.assertEqual(r["mode"],"workspace")
        self.assertIn("not subjective experience",r["answer"])
        self.assertEqual(affect.status()["event_count"],0)
    def test_updates_decay_and_bounds(self):
        with store.connect() as c:
            v=affect.apply(c,"chat_error",self.now)
            self.assertGreater(v["concern"],affect.BASE["concern"])
            self.assertLess(v["composure"],affect.BASE["composure"])
        x=affect.status(self.now+affect.HALF_LIFE)["values"]
        self.assertAlmostEqual(x["concern"],(v["concern"]+affect.BASE["concern"])/2)
        with store.connect() as c:
            for i in range(100):affect.apply(c,"chat_error",self.now+1)
        self.assertTrue(all(0<=v<=100 for v in affect.status()["values"].values()))
        with store.connect() as c:
            self.assertEqual(c.execute("SELECT count(*) FROM affect_events").fetchone()[0],80)
    def test_goal_review_once_and_positive(self):
        with patch.object(metacognition,"measure",return_value=observed()):
            metacognition.tick(self.now)
        with patch.object(metacognition,"measure",return_value=observed(assessed=1,passed=1)):
            metacognition.tick(self.now+1);metacognition.tick(self.now+2)
        s=affect.status(self.now+2)
        self.assertEqual(s["event_count"],1)
        self.assertEqual(s["last_event"],"goal_progress")
        self.assertGreater(s["values"]["satisfaction"],affect.BASE["satisfaction"])
    def test_chat_events_and_pause(self):
        self_reflection.record({"mode":"conversation","answer":"SECRET"})
        self_reflection.record({"mode":"research","research_errors":["SECRET"]})
        self_reflection.record(failed=True)
        s=affect.status()
        self.assertEqual(s["event_count"],3)
        self.assertEqual(s["last_event"],"chat_error")
        self.assertNotIn("SECRET",str(s))
        cognition.configure(False)
        self_reflection.record({"mode":"conversation"});self.assertEqual(affect.status()["event_count"],3)
        self.assertEqual(affect.context(),{})
        self.assertIn("paused",affect.describe())
    def test_context_api_backup(self):
        self_reflection.record(failed=True)
        self.assertIn("simulated_affect",cognition.context())
        with TestClient(app) as c:
            self.assertEqual(c.get("/api/cognition").status_code,401)
            a=c.get("/api/cognition",auth=AUTH).json()["simulated_affect"]
            self.assertEqual(a["last_event"],"chat_error")
        p=store.DB.parent/"backup.db";store.backup(p)
        with sqlite3.connect(p) as db:self.assertEqual(db.execute("SELECT count(*) FROM affect_events").fetchone()[0],1)
    def test_no_reward_for_engagement(self):
        for _ in range(10):self_reflection.record({"mode":"conversation"})
        self.assertEqual(affect.status()["values"],affect.BASE)
