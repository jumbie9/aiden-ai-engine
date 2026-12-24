"""Offline browser acceptance; Wikipedia responses are synthetic fixtures."""
from pathlib import Path
import http.server, threading, json, urllib.parse, os
from functools import partial
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}/"
requests=[]
errors=[]
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("AIDEN_CHROMIUM_PATH"),headless=True,args=["--no-sandbox","--disable-dev-shm-usage"])
        context=browser.new_context(accept_downloads=True,viewport={"width":1280,"height":900})
        page=context.new_page()
        page.on("dialog",lambda dialog:dialog.accept())
        page.on("pageerror",lambda error:errors.append(str(error)))
        def wiki(route):
            params=urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query)
            titles=["Elephant","African elephant","Asian elephant"] if "gsrsearch" in params else params["titles"][0].split("|")
            requests.append(titles)
            payload={"query":{"pages":[{"title":title,"index":i+1,"ns":0,"pageid":100+i,"revisions":[{"revid":200+i,"timestamp":"2026-12-20T00:00:00Z"}],"extract":f"Synthetic browser test reference for {title}. This is a local test fixture, not retrieved evidence."} for i,title in enumerate(titles)]}}
            route.fulfill(status=200,headers={"access-control-allow-origin":"*","content-type":"application/json"},body=json.dumps(payload))
        page.route("https://en.wikipedia.org/**",wiki)
        page.goto(base)
        page.wait_for_function("window.AidenKnowledge?.ready() && window.AidenDeveloper?.ready()")
        def ask(q,expect):
            page.locator("#question").fill(q)
            page.locator("#send").click()
            last=page.locator(".bubble.assistant").last
            last.wait_for()
            page.wait_for_function("document.getElementById('presence').textContent === 'Ready'")
            assert expect.lower() in last.inner_text().lower(),(q,last.inner_text())
            return last
        a=ask("Write a simple HTML Hello World website and display it here","local Hello World website")
        assert a.locator("iframe").count()==1
        assert "Hello World" in a.frame_locator("iframe").locator("h1").inner_text()
        ask("Learn Guyanese Patwa","8 tracks")
        assert len(requests)==1 and len(requests[0])==8 and "Guyanese Creole" in requests[0]
        ask("What have you learned about Guyanese Patwa?","Synthetic browser test reference")
        a=ask("Generate a neural image of a tree at sunset","locally generated neural landscape")
        img=a.locator("img")
        img.wait_for()
        assert img.evaluate("(e) => e.complete && e.naturalWidth===768 && e.naturalHeight===768")
        ask("Make it at night","locally generated neural landscape")
        ask("Save it","Saved on this device")
        ask("Show saved images","Vision 2")
        ask("Improve the calculator division by zero","Candidate tests: 5/5")
        ask("Approve tested checkpoint","Checkpoint approved")
        ask("Restore previous version","Restored Starter calculator")
        page.locator("#settingsOpen").click()
        page.locator("#tabPersonal").click()
        page.locator("#browserDeviceMemory").check()
        page.locator("#tabData").click()
        page.locator("#historyToggle").check()
        page.locator("#settingsClose").click()
        ask("Remember my name is Rohan","Saved to memory")
        page.reload()
        page.wait_for_function("window.AidenKnowledge?.ready() && window.AidenDeveloper?.ready()")
        assert page.locator(".bubble").count()>=2
        ask("What is my name?","Rohan")
        ask("Show saved images","Vision 2")
        ask("Show version history","Restored Starter calculator")
        ask("What have you learned about Guyanese Patwa?","Synthetic browser test reference")
        with page.expect_download() as result:
            ask("Export approved code zip","Source ZIP exported")
        assert result.value.suggested_filename.endswith(".zip")
        page.locator("#newChat").click()
        assert page.locator(".bubble").count()==0
        ask("Calculate 15+4","19")
        assert page.locator(".chat-select").count()>=2
        page.locator(".chat-select").last.click()
        page.wait_for_function("document.querySelectorAll('.bubble').length > 2")
        page.screenshot(path="/tmp/aiden-unified-browser.png")
        page.set_viewport_size({"width":390,"height":844})
        assert page.locator("body").evaluate("(el)=>el.scrollWidth <= innerWidth+1"),"Horizontal overflow on mobile"
        page.screenshot(path="/tmp/aiden-unified-mobile.png")
        assert not errors,errors
        browser.close()
        print("PASS: real Chromium browser, HTTPS-equivalent localhost secure context, real IndexedDB, generated HTML sandbox preview, real neural PNG/canvas, saved gallery and memory, revision-linked synthetic knowledge retrieval, developer tests/approval/rollback, reload persistence, source ZIP download and mobile width.")
finally:
    server.shutdown()
