# Jana Vaani — Implementation Decisions

- Used Next.js 15 App Router (TypeScript) for `/api/health`, `/api/ask`, `/api/transcribe`, and `/api/speak` with `serverExternalPackages: ["pg", "pdf-parse"]`.
- Used Node.js v24 `--experimental-strip-types` to run `.mts` scripts (`scripts/seedDb.mts`, `scripts/updateReleases.mts`) and tests (`tests/pipeline.test.mts`) without extra runner dependencies.
- Scoped 4–6 digit OTP redaction to OTP/PIN/code/passcode contexts (including Telugu `ఓటీపీ` and Hindi `ओटीपी`) so years (e.g. `2025`) and rupee amounts (e.g. `500000`, `320000`) are never corrupted; 12-digit Aadhaar patterns with optional spaces/dashes are always redacted.
- Added explicit opt-in `ENABLE_MOCK_MODE=true` for offline local testing when `SARVAM_API_KEY` is unset; defaults to `false` so production returns `status: "error"` on missing AI credentials.
- Supported optional OpenAI-compatible `EMBEDDING_API_URL`/`EMBEDDING_API_KEY` for `pgvector` cosine similarity alongside mandatory SQL filters + PostgreSQL `tsvector` FTS, since Sarvam does not publish an embedding model in Section 7.
- In `shareText`, used `DEMO DATA` on the `Source` line when the first cited source has `isDemo: true`, otherwise its URL, and omitted the line when there are no sources.
- Stored `doc-rti-request`, `doc-rti-time`, and `doc-rti-fee` as `doc_type: 'document'` with `is_demo: false` and `checked_on: '2026-12-29'`.
- Used `allowImportingTsExtensions` in `tsconfig.json` and relative `.ts` imports in shared modules executed directly by Node 24 `.mts` scripts (`scripts/` and `tests/`).
- Enforced strict `.gov.in` / `.nic.in` HTTPS hostname suffix check (exact domain or dot-prefixed subdomain) and redirect re-validation inside the ingestion worker.
- Capped `/api/transcribe` uploads at 4 MB (`4 * 1024 * 1024` bytes) and forwarded `audio` with `model: "saaras:v4"`, `mode: "codemix"`, and `language_code` (`te-IN` for `te`/`tenglish`, `en-IN`, `hi-IN`).
- Passed `reasoning_effort: null` explicitly on Sarvam `sarvam-105b` chat completion requests, with `response_format` JSON schema on Call 1 and one automatic retry on numeric verification failure for Call 2.
- Added isolated `website/` (Vite + React + TypeScript) for `PART = WEBSITE` on explicit user request, keeping zero AI SDKs/keys and connecting exclusively via the single `API_BASE_URL` constant (with `VITE_API_BASE_URL=http://localhost:3000` in gitignored `website/.env.local`).
- Added context-aware retrieval & multi-turn conversational memory: `askPipeline.ts` passes recent `history` context into PostgreSQL FTS (`loadRepositorySnapshot(question, contextText)`) and into Call 2 (`CONVERSATION_HISTORY`), while still validating all reply numbers strictly against retrieved `EVIDENCE`; `website/src/App.tsx` excludes the initial greeting from the 6 history slots and persists session chat in `sessionStorage` with a New Chat button.
- Implemented `PART = PHONE` with two ready-to-use keypad-phone options: (A) Sarvam Voice Agent prompt + OpenAPI schema (`phone/SARVAM_VOICE_AGENT.md`, `phone/openapi-ask-tool.json`), and (B) direct PSTN/Twilio TwiML webhooks (`/api/phone/voice`, `/api/phone/respond`, `/api/phone/audio/[id]`) featuring a DTMF keypad menu (`1`=Telugu, `2`=English, `3`=Hindi), per-call `CallSid` conversational memory, Sarvam `saaras:v4` STT, `runAskPipeline()`, and `bulbul:v3` MP3 playback with follow-up loop.



