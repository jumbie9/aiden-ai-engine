# Aiden Aether 4.16 — Persistent simulated affect

This update adds functioning affective state variables to the existing cognitive workspace. They model composure, curiosity, satisfaction and concern. They are not genuine feelings, subjective experience, verified consciousness, psychological measurements, or a claim of sentience.

## Upgrade on Render

1. Back up the existing Aiden database and private images from Admin Lab before deploying.
2. Extract the complete release ZIP and replace the source files in your existing GitHub repository (jumbie9/aidens-atlas-cloud), using the branch connected to Render. Keep the old version and data backup. Never commit keys or personal data.
3. Preserve any existing API keys, admin password, Cloudflare settings and backend configuration. AETHER_COGNITION=1 enables the workspace; AETHER_BACKGROUND_RESEARCH=1, AETHER_WEB=1 and your existing interval and assessment budget permit independent learning. No additional key is needed for this module.
4. Deploy the latest commit. Confirm /healthz reports status ok, version 4.16, profile cloud. Open Admin Lab > Cognitive workspace > Simulated emotional state.
5. Ask "How are you feeling?", "Show your emotional state", "Do you have feelings?", or "Are you conscious?". Direct first-person affect queries report actual stored indicators without calling an inference provider. Consciousness queries report the existing self-model and current simulated state.

## How it works

- Four bounded 0–100 indicators begin at composure 65, curiosity 50, satisfaction 50, concern 20.
- Measured goal progress raises satisfaction, curiosity and composure. A blocked goal or a recorded chat failure raises concern and changes the other indicators according to fixed rules. A goal review measures changes in a counter, not truth or mastery. Normal completed chats do not reward engagement.
- Indicators return toward baseline with a three-hour half-life. Status reads compute elapsed decay without writing new observations; when paused the UI displays the last stored values, and decay is computed on resumption. Every event is recorded atomically alongside the corresponding existing chat episode or goal review. The last 80 signals and current state persist in SQLite and are included in database backups.
- The ordinary model receives a compact state summary as data and a tone instruction. It can use a composed, inquisitive, positive or cautious style, but this must not override truthfulness, accuracy, safety, or the user's needs. The model may not reliably follow style instructions. No affect score modifies worker goals, spending, code, access, or permissions. No raw prompt, answer, or exception text is stored in the new tables. In cloud mode the structured state is included in the usual model context.
- Separate from the current user's mood; no claim is made about what a person feels. Asking about Aiden's affect does not itself create affect events. Workspace pause stops recording and sharing these observations into inference context.

## What is established

Passing the software tests establishes that the numerical state changes, persists, decays, respects workspace pause, follows fixed outcome signals, and is displayed by the simulated interface. It does not establish subjective awareness or genuine emotions. No established engineering method or validated test exists in this project to demonstrate those properties. Live Render, cloud model style compliance, actual browser rendering and GPU behavior have not been verified here.

Free ephemeral cloud storage can lose the database on restart/redeploy; export backups and restore according to existing instructions.
