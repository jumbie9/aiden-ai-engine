# Cognitive chat update 5.6.1

The standalone browser worker and Python server chat prompts now distinguish Aiden's operational awareness from human consciousness. Existing self-model, learning, memory, feedback and developer tools remain unchanged. This is prompt-level guidance, not a new neural training or independent answer-verification engine.

Browser chat streams safe formatted Markdown and uses a larger generation/context budget. Compact output increases from 320 to 640 tokens and balanced from 640 to 960 for ordinary chat; grounded output limits are unchanged. Existing length and cancellation notices remain. Larger context may require more GPU memory. Actual WebGPU inference has not been tested for this update.

## Install
Back up the existing repository and data. Extract this archive and copy its contents into the matching aiden-ai-engine repository root. Review changes, commit and push to your existing branch. For GitHub Pages, wait for the deployment and reload the page. For the Python server, redeploy/restart using your existing configuration. Do not delete browser site data or server databases.

## Test
Ask: How can you develop your own operational awareness? What are your limitations? How do you learn from corrections? Explain a complex topic in detail. Check that the reply is about Aiden, that formatting works while streaming, and that any truncated output is labeled. Verify memory and learning controls still work.

Automated checks passed: test_worker_stream.js (mock SDK), test_unified_ui.js (simulated browser), test_self_model.js, page.js syntax and Python engine compilation. Live model behavior and deployment remain unverified.
