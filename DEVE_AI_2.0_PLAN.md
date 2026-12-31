# Deve AI 2.0 — Technical Implementation Plan

## Project goal

Upgrade the existing Deve AI application with intelligence as the first priority, followed by advanced coding assistance and reliability/security improvements. Preserve the current UI, logo, existing chat history behavior, image flow, coding-mode toggle, and working deployment wherever possible.

## Existing baseline (inspected before changes)

- Runtime: Node.js (ES modules) + Express 4.
- Frontend: static HTML/CSS/vanilla JavaScript under `public/`.
- AI provider: Gemini API called from `server.js`.
- Main endpoint: `POST /api/chat`; supports streaming SSE, recent chat history, image input, and coding mode.
- Image endpoint: `POST /api/generate-image`.
- Secret configuration: `GEMINI_API_KEY` from environment variables.
- Deployment: Render web service; GitHub repository: `deveai2026x/deve-ai`.
- Current package version: `0.3.0`.
- Existing code uses a hard-coded model fallback list and sets `thinkingLevel: "MINIMAL"` for normal chat. This configuration must be checked against the selected model's supported API settings before changing production behavior.
- The repository currently has only a start script; no automated test script is defined.

## Non-negotiable safety rules

1. Do not commit directly to `main` during development.
2. Work only on the `deve-ai-2.0` branch until the owner approves release.
3. Keep the existing UI and brand assets unchanged unless separately requested.
4. Keep API keys server-side; never put secrets in frontend code, commits, logs, or responses.
5. Make small, reviewable commits. Do not combine unrelated changes.
6. Run tests and inspect the diff before each milestone is considered complete.
7. Keep the current Render deployment on the stable branch until a release is explicitly approved.
8. Provide a rollback path for every production-facing change.

## Milestone 0 — Baseline and compatibility

- Record current branch, commit, package versions, environment variable names, endpoints, and request/response formats.
- Add lightweight tests for current chat request validation, provider error handling, and SSE output parsing where feasible.
- Verify the current Gemini model IDs and generation configuration against the provider's current API documentation.
- Specifically investigate the unsupported `thinkingLevel: "MINIMAL"` configuration previously encountered. Do not silently retry with an arbitrary value.
- Confirm the existing frontend can continue using the same `/api/chat` endpoint and streaming event format.

Acceptance: current behavior is documented and repeatable; no production code has been changed.

## Milestone 1 — Intelligence engine (first priority)

- Extract provider calls and model selection from the route handler into a small server-side AI service module.
- Keep Gemini as the initial provider and preserve its existing environment variable.
- Make model IDs and supported generation settings configurable server-side, with safe defaults.
- Add a request-planning layer that distinguishes ordinary chat, reasoning/analysis, image understanding, and coding mode without exposing secrets or internal prompts.
- Improve conversation-history normalization: validate roles, cap message count and total characters, remove malformed entries, and preserve user/assistant order.
- Use task-appropriate output limits and thinking settings only when supported by the selected model.
- Add a small repeatable evaluation set covering Turkish instructions, multi-step reasoning, ambiguity handling, factual uncertainty, and short casual replies.
- Compare candidate configurations on answer quality, latency, and provider errors before selecting defaults.

Acceptance: the new engine produces measurably better answers on the evaluation set, while the existing frontend contract remains compatible.

## Milestone 2 — Advanced coding

- Separate coding-mode orchestration from general chat prompting.
- Support clear code explanations, complete multi-file outputs, debugging, refactoring, and test generation.
- Preserve existing project structure and working features when modifying user-provided code.
- Never claim code was executed or tested unless it actually was.
- Add coding evaluations for syntax correctness, edge cases, secure input handling, and regression risk.
- Keep code execution disabled unless a separately designed, isolated sandbox is added and reviewed.

Acceptance: coding-mode evaluations pass and the normal chat mode remains unaffected.

## Milestone 3 — Security and reliability

- Validate request body shape, message roles, text lengths, image MIME types, and encoded image size.
- Add configurable request timeouts and safe handling for client disconnects during streaming.
- Add rate limiting and sensible request-size limits to public API endpoints.
- Review CORS, security headers, and static-file exposure; allow only required origins if cross-origin access is needed.
- Ensure provider keys are only read from server environment variables.
- Redact secrets and sensitive request content from logs.
- Return stable, user-safe error messages while retaining useful server-side diagnostic codes.
- Add health/readiness checks and tests for provider timeout, quota exhaustion, malformed requests, and interrupted streams.

Acceptance: malformed or abusive requests are rejected safely; expected provider failures do not crash the server; secrets do not appear in client responses or logs.

## Milestone 4 — Release validation

- Run automated tests and a manual browser smoke test.
- Test ordinary chat, long conversations, coding mode, image understanding, image generation, and streaming.
- Verify mobile layout and existing local chat history.
- Deploy a preview/staging instance if available; do not point the stable service at the new branch prematurely.
- Review the final diff and confirm rollback instructions.
- Merge to `main` and deploy only after explicit owner approval.

Acceptance: all release checks pass and the owner approves deployment.

## First implementation tasks

1. Inspect the current frontend/backend contract and record a baseline.
2. Verify supported Gemini model IDs and thinking configuration.
3. Add tests before refactoring.
4. Extract a provider/service layer without changing the public endpoint contract.
5. Improve intelligence settings and evaluate them before moving to coding and hardening.

## Current status

- [x] Repository inspected.
- [x] Dedicated `deve-ai-2.0` development branch created from `main`.
- [x] This implementation plan committed to the development branch.
- [x] Baseline request-path inspection and first AI service extraction.
- [x] Add automated unit tests for model routing, thinking levels, history limits, image-size guard, and malformed image payloads.
- [x] Validate image MIME types, Base64 structure, data-URL MIME consistency, and encoded size before provider calls.
- [x] Run the expanded unit suite locally against the branch's exact AI-service and test-file contents (Node.js 22.16.0): 9/9 passed.
- [ ] Confirm the same suite on the repository's Node.js 20 GitHub Actions runner; no workflow run has been reported yet.
- [x] Configure supported Gemini 3.8 reasoning levels (MEDIUM chat / HIGH coding); remove invalid MINIMAL setting.
- [ ] Execute CI tests and verify Gemini API access with the owner's configured key.
- [ ] Intelligence engine evaluation and tuning.
- [ ] Coding improvements.
- [ ] Security and reliability hardening.
- [ ] Release approval.
