# Jana Vaani (జనవాణి)

Ask about village works, money, schemes and the right to information, by voice or text. Independent student prototype, not a government service. Scope and API: `JANA_VAANI_PRD.md`.

- Backend: `api/`, `lib/`, `data/`. Routes `GET /api/health`, `POST /api/ask`, `/api/transcribe`, `/api/speak`.
- Website: `src/`, served from the same site as the API.
- Android app: `android/`.

## Run

- Set `SARVAM_API_KEY` in `.env.local` (local), in Vercel settings, and in GitHub Actions secrets.
- `npm install`, then `npm test` (fake Sarvam, no credits) and `npm run build`.
- `.github/workflows/update.yml` refreshes `data/updates.json` every 6 hours.
