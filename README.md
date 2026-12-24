# Aiden Aether 5.6 — Unified Workspace

Use **one Aiden Aether chat**: https://jumbie9.github.io/aiden-ai-engine/

The repository name is a hosting name, not another assistant. No new pages or services are required for this upgrade. The Render app is a separate older server deployment; this ZIP updates the existing GitHub Pages test workspace only.

## Upgrade your existing GitHub Pages chat

1. Keep the current repository and all previous hubs as backups. Do not rename the Pages repository or change its URL; browser storage is tied to this origin and path.
2. Extract this ZIP. Open **jumbie9/aiden-ai-engine** on GitHub, then **Add file → Upload files**. Upload the extracted files to the root of the existing `main` branch (not a surrounding folder or the ZIP itself).
3. Commit the changes and keep the existing GitHub Pages deployment settings unchanged.
4. After Pages deploys, open the address above and press Ctrl+F5. The browser tab title should read **Aiden Aether 5.6 — Unified Workspace**.
5. The sidebar and the top model selector provide navigation and settings. The **same composer** handles normal chat, learning, research, images, websites, code and tasks.

## What's new in 5.6

- Aiden's own compact left conversation sidebar: new chat, search across title/text, saved and archived conversations, pin, rename, unarchive and delete.
- New chat creates a new thread without deleting the previous thread. Each thread retains up to 60 text messages (and up to four validated public revision links per message), for at most 30 conversations. At the limit, delete a thread before starting another. Saved gallery images, code projects, knowledge and tasks remain in their individual stores and are available through the chat.
- Session history is enabled by default **only in memory**. To retain chat text after closing/reloading the page, go to Settings → Data controls → Save conversations on this device. Consent specifically covers current session text and future chats. Turning it off erases persisted chat history while leaving the current tab's session conversations until reload. Previously opted-in single-thread text migrates into a conversation named from its first prompt. This browser storage is not encrypted or synchronized across devices. Archived chats remain searchable when viewing Archived.
- Reopening a thread restores text and stored public links, not old interactive image/website/code previews or tool-specific follow-up context. The local model, if loaded, resumes up to four recent completed ordinary model-response pairs within its context limit. New chats start with a cleared local model conversation; shared, explicitly enabled device memory remains independent. Saved gallery and developer drafts can be requested again. Earlier error and stopped turns are not treated as completed model turns.
- A single settings dialog: General (dark/light/system appearance and optional spoken replies), Conversation & model, Personalization, Learning & tasks, Data controls, Development, and Image creation. Existing engine controls and backups have moved here; they are not separate applications.
- Attach a local text/code file (64 KB max; plain text, Markdown, CSV, JSON, JS, Python, HTML, CSS, XML, YAML or log). With it attached, ask "Inspect the file" for an extract or "Find [text]" to search lines. Attachment processing stays local; it does not execute or upload the file. If saved history is enabled, the filename and returned extract/search results become part of saved conversation text. Inputs are not retained as a reusable uploaded-file library. Semantic document analysis, PDF/image uploads and arbitrary binary files are not supported.
- Ask "Open settings" or "Load browser AI" in chat to open the corresponding settings dialog. Browser-model download still requires explicit user confirmation.

### Start here

Ask **Write a simple HTML Hello World website and display it here**, **Generate a neural image of a tree at sunset**, **Learn languages: Guyanese Creole, Spanish, Japanese**, or **Show your self-model** directly in the same chat. For flexible conversations, use the top model selector and load Browser AI once the device allows it. Local tools are available without the model.

GitHub Pages hosts the application and weights, while the browser performs computation. General Qwen conversation requires compatible WebGPU and an external initial model/runtime download; the existing research tool uses public Wikipedia references. No paid inference API is required, but this is not a full replacement for ChatGPT's models, broad tools or server-side services. Aiden's self-model is measurable operational state, not demonstrated subjective consciousness. Nothing in this update publishes to GitHub automatically.

The following sections describe earlier releases and retained engine capabilities; references to prior layouts are historical.

## What's new in 5.5 — Connected Intelligence

One main conversation, no suggestions sidebar, no new paid service or repository. The existing browser databases remain intact at the same GitHub Pages path. Device-local workflow plans and diagnostic summaries are stored in new separate databases.

| Ask Aiden | Expected behavior |
|---|---|
| Plan task: research Guyanese Creole | Save a three-step public research/review/report plan without contacting a source |
| Run task 1 | Execute the saved workflow; show real stages and ask before public retrieval |
| Resume task 1 | Continue from the next stored checkpoint after a cooldown, cancellation, or failure |
| Show tasks / Show task 1 | Show persistent workflow progress and reports |
| Plan task: learn across all subjects | Create a preview, grouped retrieval, assessment and goal-review workflow |
| Start task: review code | Run an actual protected test report and record findings without approved changes |
| Plan task: improve file calculator.js: simplify addition | Inspect a small tested draft, generate and test a candidate using Browser AI, ask before staging, re-test and report; no automatic checkpoint approval |
| Cancel task 1 / Restart task 1 | Cancel or reset the task's own records, leaving learned references and project files intact |
| Show knowledge graph | Count distinct public and starter reference nodes, by subject |
| Connect knowledge about Guyanese Creole | Show relevant lexical neighbors from current saved references |
| Connect quantum computing and mathematics | Look for a bounded multi-link path between saved references; say when no qualifying path is found |
| Search memory: Rohan | Search permitted device notes, saved corrections, task reports and opted-in saved chat text locally |
| What did we discuss about elephants? | Search opted-in recent chat only |
| Learn languages: Guyanese Creole, Spanish, Japanese | Request multiple named language articles together with one due target per other eligible subject track |
| Learn topics: Python, photosynthesis, Guyanese Creole | Request two to four public curriculum topics together with due targets from other tracks |
| Show language coverage | Report actual indexed human-language reference counts, not fluency |
| Run reasoning assessment | Execute twelve fixed functional checks and save results |
| Show reasoning assessment history | See the retained diagnostic summaries |

### Checkpointed workflows
Aiden uses four allow-listed plans (public research, all-subject learning, code review, and tested small-file improvement), not unrestricted model-generated commands. Planning itself never contacts public sources. Run/Start/Resume executes remaining steps in the open tab and saves each successful result as a checkpoint. Public research and grouped learning retain their normal consent, rate limits and cooldowns. A cooldown, cancelled consent, failed model/source request, or missing draft/test pauses a task rather than marking the pending step complete. A successful research report contains stored exact article revision IDs; if a revision is missing on resume, restart the task explicitly to obtain new evidence. Completed reports are historical snapshots, not proof that a later draft or source is unchanged. Restart resets only the task's own logs. A stopped or timed-out task may need its two-minute ownership lease to expire if the old tab was closed. The lease prevents stale-owner checkpoint writes; a browser interruption between a side effect and its saved checkpoint can require repeating that step. The application does not continue workflow execution after the tab is closed. Task reports may include user-supplied requests and local test details; keep sensitive material out of them. Clear plans and reports in settings when needed. Existing knowledge and developer backups do not include the new task ledger.

The tested-file improvement workflow uses the existing 5.4 small JavaScript candidate workflow (800-character model request budget, bounded interpreter, protected tests, explicit staging confirmation). It pauses when no acceptable candidate is available. It never approves or publishes code automatically. A separate **Approve tested checkpoint** remains necessary, and source must still be reviewed before real deployment.

### Knowledge graph
Nodes are validated, distinct public/starter reference records; private notes are excluded. Edges show shared informative title terms or a title term in a saved excerpt, with the actual overlapping term displayed. The graph is calculated locally from the current library, with common terms and frequent references filtered. Neighbor lists are bounded; path search examines at most three links, 12 neighbors per node and 100 visited nodes. These are lexical associations, not semantic or causal claims, and the absence of a path does not prove topics are unrelated. No extra graph database, model call or public search is required.

### Local memory retrieval and named-topic batches
Explicit memory search ranks matching opt-in saved notes and recent chat, user-confirmed corrections, and task reports. It labels each source and date where available, excludes recursive memory-search commands/results, returns at most six short excerpts and sends no data online. It is not a complete transcript archive or semantic embedding model. It respects disabled memory/chat storage; corrections/tasks have their separate clear controls. Chat history still contains only up to 60 opted-in messages. Data remains unencrypted.

The existing one-per-eligible-track scheduler and tested adaptive policy remain unchanged for ordinary rounds. A directed named-topic batch explicitly requests two to four titles; it replaces the base slot in each requested track with all requested titles, while keeping one due target in each other eligible track (at most 11 total in one request). It uses the prior source restriction, cooldown and backoff. Titles are indexed, not trained into model weights. Unknown titles may return no usable reference. Showing language coverage does not establish ability to understand or speak any language.

The fixed problem-solving diagnostic exercises real local arithmetic, bounded code, URL safety, task planning, graph path lookup on synthetic records, private-memory exclusion, image routing and adaptive scheduling. Results are saved separately (up to twelve), not evidence of general intelligence or consciousness. Optional Browser AI is still the same small pretrained model; grounded generation remains limited and unverified on actual WebGPU hardware.

## What's new in 5.4 — Reflective Intelligence

Everything still operates in the main chat. There are no new repositories, hosted APIs, paid inference requirements or suggestions sidebar. Existing browser databases for knowledge, policy, notes, history, developer checkpoints and images are unchanged. The new goal ledger and correction memory use separate device-local databases.

| Ask Aiden | What actually happens |
|---|---|
| Set goal: learn 5 more science references | Record current science coverage as the baseline and a measurable additional-reference target |
| Set goal: learn 10 more references across all subjects | Create an all-track coverage goal |
| Show goal progress | Evaluate saved targets against the current library |
| Run next goal step | Confirm one grouped all-subject learning round and evaluate actual progress afterward |
| Cancel goal 1 | Cancel a saved goal without deleting knowledge |
| Run knowledge assessment | Sample up to one most recently retrieved public reference per track; check metadata and actual title lookup |
| Show assessment history | Retrieve saved assessment counts |
| Correction: [corrected answer] | After a factual reply, ask permission to save your correction on this device |
| Teach me: What is my project name? => Aiden Aether | Save an explicit question/answer correction |
| Show corrections | Show saved, user-provided corrections with IDs |
| Forget correction 1 | Delete a correction |
| Reason using saved knowledge: What is Guyanese Creole? | Retrieve relevant local excerpts; if Browser AI is loaded, supply bounded excerpts to the local model; otherwise give an extractive response |
| Explain it in simpler terms | After a source-backed answer, reuse the available source context |
| Calculate 2 + 3 * 4 | Run a local numeric expression through the restricted interpreter |
| What is 15% of 80? | Calculate a percentage without a text model |
| Add test: calculator.js \| add \| [2,3] \| 5 | Add a behavior test to the draft, with JSON arguments and expected value |
| Propose improvement to calculator.js: simplify the implementation | With Browser AI loaded and a small tested JavaScript file, generate a candidate source file, check protected/current tests, and offer to stage a passing candidate |
| Approve tested checkpoint | Confirm approval of the exact checked draft, not live deployment |

### Goals, assessment and corrections

Goals track net counts of indexed public target records, not mastery and not unique independent sources. A goal is evaluated against current counts; if references are later removed or replaced, progress can change. Goal creation does not start research. Running a goal step uses the same all-subject scheduler, consent and cooldown as 5.3. It does not promise a particular track's target will be due or retrieved. Continuous learning still follows the active tested budget rather than a separate unbounded process. Assessment results describe metadata and retrieval only, not correctness of claims or language fluency. A zero-sample run is explicitly not a passing result.

Explicit user corrections are stored only after a confirmation and matched to the same normalized question (case, repeated whitespace, terminal punctuation). No automatic generalization, retraining, public-source edits, executing instructions, or uploading correction data occurs. The host's deterministic tools and explicit device notes take precedence. Corrections are labelled as user-provided and unverified. Use the **Correct** message action on an eligible factual response to prefill a Teach me command. The single-message input limit remains 800 characters. Other conversation history, if enabled, can separately contain your correction command or recalled text. Clear those separately if needed. Corrections and goal summaries are unencrypted and are not included in the existing knowledge/developer backups. Settings contains separate clear controls; New Chat retains saved goals, assessments and corrections.

### Evidence-grounded conversation and local reasoning

Clear exact-title questions retain the prior offline knowledge route. Otherwise strong title-token matches can provide saved public/starter references for natural factual questions. The explicit “Reason using saved knowledge:” route is available even without a model. With Browser AI loaded, Compact supplies at most one short excerpt, Balanced at most two. Private notes are excluded from this reference selection; the sourced call does not include the optional general device-note prompt. The source snippets are quoted as untrusted data in the user message and never executed or treated as tool commands. The worker uses a restricted input/output budget. The host attaches only the references actually supplied; a local model can still misstate them. If it fails, the host can show a clearly marked extractive fallback. The grounded generation does not send earlier chat pairs for that particular call, preserving its small context budget; ordinary model chat still keeps bounded complete recent pairs. No network retrieval is triggered by grounding.

The arithmetic tool evaluates only a short numeric expression using parentheses, addition, subtraction, multiplication and division, plus an explicit “percent of” pattern. It uses decimal floating-point arithmetic; it rejects nonfinite results and arbitrary source execution.

### Model-assisted developer improvements

The new file-change command accepts an existing small JavaScript draft with at least one behavior test, the requested change and the full source (800-character total generation prompt budget). The selected browser model must return one normally finished fenced source file. Aiden checks the candidate against its restricted JavaScript parser and the protected baseline/current test suite, rejects failing candidates without changing the existing draft, and asks before staging a passing candidate. You still review the diff and explicitly approve the checkpoint. Tests can be added directly in chat with JSON array arguments and a JSON scalar expected result; pipe delimiters must not appear inside the values. This is not an unrestricted self-rewriting runtime, integration testing, or automatic GitHub deployment. Tests verify only the cases and grammar covered; model-generated code can still be wrong.

## What's new in 5.3 — Adaptive Intelligence

The main conversation remains the only interface needed. Existing knowledge, memory, gallery, project drafts, self-model, optional chat history, streamed replies and stop control still use the same storage and tools. No new hosted service or repository is needed.

| Ask Aiden | What actually happens |
|---|---|
| Plan your next learning round | Preview the next eligible titles, cooldown, active batch limit and stages; no retrieval |
| Show your learning priorities | Rank all eight tracks by retrieved coverage; tie order rotates between rounds |
| Audit your knowledge | Inspect duplicate article identities, source type, age, retained failed refreshes and user review labels; exclude private notes |
| Compare sources for Guyanese Creole | Inspect saved matches and quote short extracts with provenance and uncertainty; no network request |
| Answer using your knowledge about Guyanese Creole | Give extractive evidence-based information from matching saved references |
| Research elephants and review sources | Confirm a public search, retrieve references, then assess their provenance and limitations |
| How confident are you? | After an evidence review, explain measured evidence limitations instead of inventing a confidence percentage |
| Improve yourself / Improve your own code | Generate a bounded learning-budget source program based on actual retrieval records, execute baseline and candidate tests, and prepare a proposal |
| Approve learning upgrade | Confirm and activate the exact tested learning policy for future undirected rounds |
| Show learning policy | Show active policy source, revision, budget and retained history |
| Rollback learning upgrade | Confirm restoration of the previous tested policy |

### Adaptive learning policy
The default scheduler still selects one target per due track, up to eight. Aiden can generate a restricted JavaScript policy function that gives two slots to the two or four lowest-coverage eligible tracks, for a maximum of ten or twelve references in a single grouped request. The policy keeps one slot per eligible track before adding any extras; no track receives more than two. Ties rotate by round. It respects existing due dates, cooldown and failure backoff; the directed single-topic grouped round is unchanged.

Aiden recommends a small pilot when fewer than eight targets have been attempted, a larger batch when the current missing/retry record share is below 35%, or a smaller baseline when that share is 35% or higher. These are heuristics over current retrieval records, not a statistical proof of learning quality or network health. The tests cover policy bounds, fairness and due-date behavior on synthetic targets. Source generation is rule-based and execution uses the existing restricted interpreter, not eval or arbitrary host execution. Only an explicitly approved, exactly tested policy revision can change the real scheduler. Approval rechecks the recommendation and version; the previous policy is retained locally. Rollback creates a new revision. An unapproved candidate is held in the current tab only and cleared by New Chat. The policy store is separate, local and unencrypted; the pre-existing knowledge/developer backups do not include it. It can be restored to its default via rollback if the baseline is retained, or recreated by proposing again.

The evidence checks use saved metadata and short extracts only. Wikipedia articles, even different ones, do not independently corroborate each other. A source marked as user-reviewed is not certified true. The seven-day age flag concerns retrieval age, not factual accuracy or publication age. No source text is executed or used to trigger tools. These features demonstrate operational planning, review and controlled self-improvement, not subjective consciousness or general autonomous application rewriting. The optional Qwen model is still small and its weights are unchanged.

## What's new in 5.2

Aiden keeps its own distinct interface while adding familiar conversational behavior. The old left suggestions sidebar is removed from the HTML; all engines remain available from the single main chat.

### Conversation
- Browser text replies use WebLLM's streamed completion protocol. When the optional model is loaded, the assistant bubble receives actual generated deltas. Output limits are 320 tokens for Compact and 640 for Balanced; recent complete conversation pairs are retained within a conservative size budget. Token counts and quality depend on the model and hardware. These models are not equivalent to a much larger hosted assistant.
- **Stop** interrupts an active streamed chat response. It also attempts to stop a pending public research request. If the worker does not acknowledge interruption, the browser model is stopped and must be reloaded. Code drafting uses non-streamed generation; stopping it unloads the worker. Finished synchronous local image generation cannot be undone with Stop.
- Model output supports basic safe text formatting (headings, lists, bold, inline and fenced code). No generated HTML is injected into the chat. Copy appears on messages; Edit & resend puts the old prompt in the composer; Ask again reruns a text-model question as a new turn rather than overwriting history. Clipboard access depends on browser policy.
- **Useful / Needs work** records an explicit rating once per displayed new response. This is aggregate operational feedback only; it does not perform model training.
- The status line identifies the actual active task. It is not a hidden reasoning trace, simulated thoughts, or a claim of subjective awareness.

### Operational self-model
The engine reads existing device knowledge, study target coverage, background learning state, developer checkpoint/test state, gallery count, enabled memory notes, and model readiness. A small separate IndexedDB store records only operation types, response/error/stopped counts, feedback counts, timestamps and a reflection baseline; it does not record prompt or answer text. Responses count delivered replies, including explanatory or unsuccessful tool messages, not correctness. Explicitly reported errors and stops are tracked separately. Other background operations have their own knowledge counts; the self-model's response counters are for chat outcomes.

Try:
- **Are you conscious?** — an honest distinction between measurable self-monitoring and subjective experience.
- **Show your self-model** — measured current state.
- **What are your goals?** — practical next goals derived from the lowest reference coverage and draft changes.
- **Reflect on your progress** — saves a measured baseline; a later reflection compares counts, including reference and checkpoint deltas.
- **Run a self-check** — actual bounded calculator execution, image prompt parsing and public search request construction, plus measured workspace status.
- **How are you feeling?** — reports operational status without claiming genuine feelings.

Operational metrics are local and unencrypted. In **Engines, memory & backups**, use **Reset operational metrics** to clear counts and the reflection baseline, leaving other saved data alone. New Chat resets the text model's conversation context; it does not delete the knowledge library, operational metrics, project history or image gallery. Nothing in this release demonstrates consciousness, retrains model weights, or autonomously deploys self-written code.

The implementation uses WebLLM's documented streaming completion API:
- https://webllm.mlc.ai/docs/user/basic_usage.html
- https://webllm.mlc.ai/docs/user/api_reference.html

## What was added in 5.1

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
| Start learning | Continuous rounds while this tab is visible; up to eight by default, up to twelve after policy approval, no faster than every two minutes |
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
node tests/test_self_model.js
node tests/test_worker_stream.js
node tests/test_search_router.js
node tests/test_knowledge.js
node tests/test_developer.js
node tests/test_vision_mini.js
node tests/test_vision2.js
node tests/test_unified_ui.js
```
The integrated test uses a simulated DOM/IndexedDB, synthetic Wikipedia responses and a mock Qwen worker, with real core logic and real Vision 2 pixel inference. The worker-protocol test uses the actual worker code and a synthetic WebLLM engine to exercise streamed deltas, interruption, resumed replies and context reset. It does not contact real Wikipedia or run the text model. A separate real-browser test is provided in `tests/test_browser.py` for a computer with Python Playwright and installed Chromium (set AIDEN_CHROMIUM_PATH if using a system executable). The Chromium executable was unavailable in the current development environment (also missing during the 5.0 browser test). The browser acceptance test is supplied but not run successfully. The live GitHub deployment, real public-source fetches, optional WebGPU text inference, and browser visual rendering remain to be tested. See TEST_RESULTS.md.
