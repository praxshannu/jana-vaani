# Jana Vaani (జనవాణి) — Backend & Ingestion

Implementation of `PART = BACKEND` and `PART = INGESTION` strictly following the **Jana Vaani Master AI-Agent Build Specification v2.0** (AGENTRON 2K26 — Track 02: Panchayat Raj & Rural Development).

## Stack

- **API:** Next.js 15 App Router (TypeScript) deployed on Vercel
- **Database:** PostgreSQL + `pgvector` (Supabase or Neon) with automatic `data/records.json` (+ `data/updates.json`) fallback when `DATABASE_URL` is unset
- **AI Services:** Sarvam AI (`saaras:v4` STT, `sarvam-105b` LLM, `bulbul:v3` TTS)
- **Ingestion:** Node.js 24 TypeScript worker (`scripts/updateReleases.mts`) triggered every 6 hours + manual dispatch via GitHub Actions

## Environment Variables

Copy `.env.example` to `.env.local` and fill in values (never commit `.env*`):

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | For Postgres | Supabase/Neon PostgreSQL connection string (`pgvector` enabled). If unset, falls back to `data/records.json` + `data/updates.json`. |
| `SARVAM_API_KEY` | For live AI | Sarvam API key for `/api/ask`, `/api/transcribe`, and `/api/speak`. |
| `SARVAM_BASE_URL` | No | Defaults to `https://api.sarvam.ai`. |
| `ENABLE_MOCK_MODE` | No | Set to `true` **only** for local offline demos when `SARVAM_API_KEY` is unset. Defaults to `false`. |
| `EMBEDDING_API_URL` / `EMBEDDING_API_KEY` / `EMBEDDING_MODEL` | No | Optional OpenAI-compatible embeddings endpoint for `pgvector` cosine similarity alongside SQL + FTS (`tsv`). |

## Commands

```bash
npm install
npm run typecheck
npm test
npm run dev
npm run db:seed   # Applies sql/001_init.sql and sql/002_seed.sql to DATABASE_URL
npm run ingest    # Runs scripts/updateReleases.mts against data/watchlist.json
```

## REST API Contract

All endpoints include `Access-Control-Allow-Origin: *` and handle `OPTIONS`.

- `GET /api/health` → `{ "ok": true, "lastUpdated": string | null, "records": number }`
- `POST /api/ask` → `{ "question": string, "language": "te"|"en"|"hi"|"tenglish", "history"?: [...] }`
- `POST /api/transcribe` → `multipart/form-data`: `audio` (webm/mp4, max 4 MB), `language`
- `POST /api/speak` → `{ "text": string, "language": "te"|"en"|"hi"|"tenglish" }`

## Repository Links (Connected Apps)

- `WEBSITE`: *(link to Friend A's React repository)*
- `ANDROID`: *(link to Friend B's Kotlin/Jetpack Compose repository)*
- `PHONE`: Sarvam Voice Agent calling `POST {BACKEND}/api/ask`

## Security & Grounding Guarantees

- Aadhaar (12-digit patterns) and OTP/PIN patterns are redacted and questions trimmed to 500 characters before any LLM call.
- Every number returned by LLM Call 2 is verified against the evidence payload (1 retry, then deterministic fallback sentence or `no_evidence`).
- Ingestion worker strictly allows HTTPS URLs under `.gov.in` / `.nic.in` (including redirect hops) and drops any LLM release summary with unsupported numbers.
- No API keys are stored in source control.
