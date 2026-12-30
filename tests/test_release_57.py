import json, os, sys, subprocess, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from test_nexora import app, TestClient, AUTH, HEAD
from nexora import config, engine, response_review, store

class ReleaseTests(unittest.TestCase):
    def test_version_and_workspace_auth(self):
        with TestClient(app) as c:
            self.assertEqual(c.get("/workspace/").status_code,401)
            r=c.get("/",auth=AUTH)
            self.assertEqual(r.status_code,200)
            self.assertIn('data-aiden-standalone="false"',r.text)
            self.assertIn(config.VERSION,r.text)
            self.assertEqual(c.get("/healthz").json()["version"],config.VERSION)
            self.assertIn(config.VERSION,c.get("/classic",auth=AUTH).text)
            for name in ("page.js","avatar_voice.js","browser_engine_worker.js","curriculum.json","vision2-lake-v1.i8"):
                self.assertEqual(c.get("/workspace/"+name,auth=AUTH).status_code,200,name)
            for name in ("main.py","release.json","requirements.txt"):
                self.assertEqual(c.get("/workspace/"+name,auth=AUTH).status_code,404)
            self.assertEqual(c.get("/workspace/page.js").status_code,401)
            self.assertEqual(c.get("/workspace/avatar_voice.js").status_code,401)
            self.assertIn('id="avatarCanvas"',r.text)
    def test_reviews_are_structural_and_browser_record_is_opt_in(self):
        with TestClient(app) as c:
            self.assertIn("generation_limit",response_review.assess("unfinished",finish="length")["flags"])
            self.assertIn("possible_incompletion",response_review.assess("Here are the steps:")["flags"])
            self.assertIn("unmatched_citation",response_review.assess("Claim [7]",[{"id":1}])["flags"])
            with patch.object(engine,"infer",return_value="Here are the steps:"):
                r=c.post("/api/chat",auth=AUTH,headers=HEAD,json={"question":"Explain telescopes"})
                self.assertEqual(r.status_code,200,r.text)
                self.assertIn("possible_incompletion",r.json()["review"]["flags"])
            body={"question":"A device response","answer":"A complete reply.","model":"Qwen2.5-0.5B-Instruct-q4f16_1-MLC"}
            self.assertEqual(c.post("/api/browser-chat/record",auth=AUTH,json=body).status_code,403)
            self.assertEqual(c.post("/api/browser-chat/record",auth=AUTH,headers=HEAD,json=body).status_code,200)
            self.assertTrue(any(x["question"]==body["question"] for x in store.history()))
            self.assertGreaterEqual(c.get("/api/cognition",auth=AUTH).json()["response_reviews"]["reviewed"],1)
    def test_browser_cloud_profile_does_not_require_openrouter(self):
        with tempfile.TemporaryDirectory() as d:
            env={k:v for k,v in os.environ.items() if not k.startswith(("AETHER_","NEXORA_","OPENROUTER_"))}
            env.update(AETHER_PROFILE="cloud",AETHER_DATA=d,AETHER_PASSWORD="cloud-test-password",AETHER_PROVIDER="browser")
            subprocess.run([sys.executable,"-c","from nexora import config; assert config.PROVIDER=='browser'"],env=env,check=True)
    def test_release_manifest_matches_static_titles(self):
        root=Path(__file__).resolve().parents[1]
        version=json.loads((root/"release.json").read_text())["version"]
        for path in ("index.html","static/index.html"):
            self.assertIn("Aiden Aether "+version,(root/path).read_text())
