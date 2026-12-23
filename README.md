# Aiden Aether 5.1 — Unified Intelligence
One browser-based chat for Aiden's local AI, Image, Knowledge and Developer engines, without requiring new websites or paid inference APIs.

## Upgrade your EXISTING GitHub Pages chat

1. Back up your existing repository if desired. Keep the Image Hub, Knowledge Hub, Developer Engine and Render projects; do not delete or recreate them.
2. Extract this ZIP. In **jumbie9/aiden-ai-engine** on GitHub, open **Add file → Upload files**. Upload the extracted contents to the root of `main`, including the new JS files, curriculum, model manifests, model weight files, HTML and CSS. Do not upload the ZIP itself or a wrapping directory. Each model weight file is under 7 MB.
3. Commit the update. Leave existing GitHub Pages settings unchanged (main, / root).
4. Wait for Pages to deploy, then open https://jumbie9.github.io/aiden-ai-engine/ and hard refresh. The browser title and header must show **Aiden Aether 5.1 — Unified Intelligence**.
5. The new app retains the old 4.25 device memory and chat knowledge storage at the same Pages path. Previous hub workspaces are separate databases; export their backups once and use **Engines, memory & backups** on the main page to import them. Developer backup import replaces the main chat's developer workspace only; export its current backup before replacing it. Knowledge import merges records.

This is the standalone GitHub Pages version, not an update to the Python server running on Render. There are no changes to any live repositories in this package. GitHub Pages hosts source and weights; your browser performs the computation. No paid inference API key is needed to use the built-in tools.

## What is new in 5.1

- Natural requests: common command misspellings and polite prefixes are recognized without requiring a text model.
- Contextual follow-ups: after a Vision 2 image, ask "make it at night", "make it cloudy", "make it a forest", "another one", or "save it"; after a local website, ask "make it dark". Follow-ups refer to the last compatible successful task in the current tab.
- Public full-text encyclopedia search: "Find information about the history of Guyanese Creole", "Research biology", or "Search the web for photosynthesis" now search for up to four relevant Wikipedia articles rather than requiring an exact title. Article title lookup remains available as "Look up article photosynthesis". Search results include recorded revision links; they are not independently verified, exhaustive web search, or current-news coverage.
- Source follow-ups: "Show sources", "Show me the second source", "Summarize it" (an extractive digest, not invented synthesis), and "Research that". Public requests are never sent silently and still share the existing source cooldown. The search query is shown for confirmation.
- Limited compound requests: "Generate a neural image of a lake at dusk and save it" generates and asks before saving the new image. "Learn Guyanese Patwa then show sources" runs a directed learning round and displays its references. "Improve the calculator division by zero then run tests" uses the local programming workflow. Unsuccessful image requests do not save an earlier image accidentally.
- Optional recent conversation: under **Engines, memory & backups**, enable **Keep recent chat text on this device** to retain up to 60 messages and recorded public links. It is off by default and unencrypted; turning it off deletes saved chat text. Refreshing restores text, not images, source artifacts or model internals. Use the gallery, knowledge library and programming workspace to reopen saved artifacts. Follow-up context is per tab, not restored from archived text. **New chat** clears the current conversation and recent saved text after confirmation, resetting the model's short context without deleting learned references, device notes, images or project checkpoints.

The search implementation uses the documented MediaWiki Action API search generator and TextExtracts:
- https://www.mediawiki.org/wiki/API:Search
- https://www.mediawiki.org/wiki/Extension:TextExtracts#API
- https://www.mediawiki.org/wiki/API:Etiquette

## Acceptance test: all from the main chat

| Enter in chat | Expected result |
|---|---|
| Write a simple HTML Hello World website and display it here | Script-free HTML preview, download, option to save source to developer draft |
| Generate a neural image of a tree at sunset | Vision 2 image, 256 × 256 native, upscaled to 768 × 768 PNG |
| Generate an image of a city skyline at night | Vision 2 neural image |
| Save this image | Confirmation, then local gallery storage |
| Show saved images | Images previously saved on this device |
| Index starter knowledge | Eight offline educational reference examples, if not already indexed |
| Learn Guyanese Patwa | Explicit public research confirmation; requested Guyanese Creole target in a grouped public request across up to eight tracks |
| What have you learned independently? | Actual saved counts and available reference excerpts, not invented learning |
| What have you learned about Guyanese Patwa? | Saved matching reference excerpt and source link, if retrieved |
| Learn across all subjects | One fair due-target batch, subject to source cooldown |
| Start learning | Continuous rounds while this tab is visible; one due target per eligible track, up to eight, no faster than every two minutes |
| Stop learning | Stop auto rounds and cancel pending request |
| Research photosynthesis | Explicit full-text Wikipedia search, up to four relevant matches, stored with revision links; subject to cooldown |
| Show me the second source | Display source number two from the last retrieved set |
| Summarize it | Extractive digest of the last source set |
| Make it at night | Regenerate the last compatible Vision 2 scene with night lighting |
| Write a Python program that adds two numbers | Offline source starter, not executed |
| Improve the calculator division by zero | Actual restricted JS baseline 4/4, candidate 5/5, source diff |
| Approve tested checkpoint | Explicit approval of exact tested local draft |
| Show version history | Recent approved checkpoints |
| Restore previous version | Confirm rollback, earlier code restored, later versions retained |
| Export approved code zip | Download approved source, test cases, manifest |
| Remember my name is Rohan | Save explicit note if Use device memory is enabled |
| What is my name? | Recall the saved name |
| Introduce yourself | Local capabilities description |

If the public source fails, the engine records the attempt and backs off. A directed topic during the cooldown is queued; wait for the cooldown or enable learning for the next round. A successful HTTP response is not an independent accuracy check. A reference target count is not the number of learned languages. None of this changes model weights or proves language proficiency or subjective experience.

## General conversation and custom code

Load the optional compact Qwen 0.5B (or balanced 1.5B) browser model. This requires WebGPU, a compatible driver, HTTPS, a working model/runtime download, and permission for large downloads on the device. The existing pinned WebLLM SDK and model distribution sources are external downloads, not paid inference services. Prompts are generated on your device. The text model is not an autonomous web tool; deterministic chat intents select the built-in engines, and saved exact-title references are used when available. It may produce incorrect or incomplete text. There is no cloud-inference fallback.

Ask for source code in a supported language. Custom source is shown as unreviewed, not executed. Use the Save to programming draft button to stage it. The local templates cover some common tasks without a model. Import existing source files and JSON tests from the engines and backups panel to work on other projects.

## Programming and version management

Developer workspace retains 20 checkpoints, up to 40 supported text files (64 KiB per file, 512 KiB total), and up to 80 test cases. Test execution is limited to a bounded pure-JavaScript function interpreter, not arbitrary code or browser/host APIs. Example test array:

```json
[{"id":"divide-zero","file":"calculator.js","fn":"divide","args":[9,0],"expected":null}]
```

Approved test expectations are protected; add new IDs. Test results apply only to exercised paths, and untested files are identified. Unsupported source may be stored but is not thereby validated. Run code tests again after changes. Use "record manual code review" for an eligible no-test draft, or "create a blank programming project" to start a new workspace with old checkpoints retained. "Show project files" displays source and diffs. Local Python syntax verification and bounded AST interpretation are available with the included local_verify.py on your own computer, not in GitHub Pages.

Aiden can propose, test, checkpoint and export source. It does not silently rewrite the running app, push GitHub commits, install packages or run unrestricted code. The calculator change is a real improvement to the local example, not a self-update of the live assistant.

## Images, knowledge and privacy

Vision 2 has eight independently trained scene-specific models (tree, forest, mountains, sunset, lake, desert, ocean, city skyline) and time/weather controls. The small model downloads are stored with this repo. It is a constrained illustration generator, not general text-to-image or photorealistic AI. Vision Mini and the procedural illustration fallback are retained. Generated images can be downloaded or explicitly saved to IndexedDB (up to 20, maximum 3 MiB data URL each); this is device storage, not a public image server. Avoid private prompts and source imports. No content is published automatically.

Knowledge runs are based on 8,109 study targets across eight tracks. One public title per due track is requested together, without flooding the source. Learning stops starting new rounds while the tab is hidden; it cannot continue when the browser is closed. Explicit user requests to research or learn trigger a confirmation before sending public titles to Wikipedia. The live research capability is limited to Wikipedia title lookup and full-text encyclopedia search, not broad web crawling, current news, or arbitrary account access. No automatic Internet request is made for routine conversation. The built-in research and learning engines use the same device reference library.

Device notes, references, developer checkpoints, and saved PNGs persist in the browser profile; they are unencrypted and can be cleared by browser storage settings. Export private knowledge and developer backups separately. A backup hash detects corruption, not authenticity. Do not upload backups, credentials, workplace code, or private images to a public repository. Review workplace policies before downloading models or using browser AI. Speak replies is optional and off by default; browser speech availability may vary.

## Reproducible verification

Run these with Node.js 18+ (only bundled source and weights, no dependencies):
```sh
node tests/test_search_router.js
node tests/test_knowledge.js
node tests/test_developer.js
node tests/test_vision_mini.js
node tests/test_vision2.js
node tests/test_unified_ui.js
```
The integrated test uses a simulated DOM/IndexedDB, synthetic Wikipedia responses and a mock Qwen worker, with real core logic and real Vision 2 pixel inference. It does not contact real Wikipedia or run the text model. A separate real-browser test is provided in `tests/test_browser.py` for a computer with Python Playwright and installed Chromium (set AIDEN_CHROMIUM_PATH if using a system executable). The Chromium executable was unavailable in the current development environment (also missing during the 5.0 browser test). The browser acceptance test is supplied but not run successfully. The live GitHub deployment, real public-source fetches, optional WebGPU text inference, and browser visual rendering remain to be tested. See TEST_RESULTS.md.
