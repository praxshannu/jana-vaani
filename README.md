# Jana Vaani (జనవాణి)

Ask about any Andhra Pradesh government department, by voice or text. It routes to every department and gives facts only where it has a record. Independent student prototype, not a government service. Scope and API: `JANA_VAANI_PRD.md`.

- Backend: `api/`, `lib/`, `data/`. Routes `GET /api/health`, `POST /api/ask`, `/api/transcribe`, `/api/speak`.
- Website: `src/`, served from the same site as the API.
- Android app: `android/`.

## Run

- Set `SARVAM_API_KEY` in `.env.local` (local), and in Vercel settings.
- `npm install`, then `npm test` (fake Sarvam, no credits) and `npm run build`.
- `.github/workflows/update.yml` refreshes `data/updates.json` every 6 hours. It uses no AI and needs no key.
