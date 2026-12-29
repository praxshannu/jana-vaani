# Jana Vaani (జనవాణి)

Ask about any Andhra Pradesh government department, by voice or text, in Telugu, English, Hindi or Tenglish. An independent student prototype, **not a government service**.

**Live:** https://jana-vaani-chi.vercel.app

## What it does

- Answers Andhra Pradesh and central government questions from saved official records only, and shows the source, the page and the date it was checked.
- Answers village money questions by code, with no AI: planned, spent and missing approvals.
- Routes a question it has no record for to the right department, and says it has no record.
- Names the right AP office and what to carry. Asked to connect, it prepares a WhatsApp message the citizen sends. It never transfers a call or sends anything.
- Adds a draft RTI letter for work that has not started, or when it holds no record. The citizen signs and gives it in.
- Gives a phone caller a short reply when `/api/ask` gets `"channel": "phone"`.
- Every 6 hours, reads new notices and PDFs from a watch list of official sites, tests the answers and updates the website.

## How to run

```bash
npm install
```

```bash
npm test
```

```bash
npm run build
```

Read the official sites now, from this computer:

```bash
npm run update
```

Ask 25 real questions on the live site (spends a few Sarvam credits):

```bash
node scripts/liveCheck.mjs https://jana-vaani-chi.vercel.app
```

- Tests use a fake Sarvam, so they spend no credits.
- AI answers and voice need `SARVAM_API_KEY` in `.env.local` (and in Vercel settings). Never commit it.
- `npm run dev` starts the website only. The `/api` routes need Vercel, for example `npx vercel dev`.

| Folder | What is in it |
|---|---|
| `api/`, `lib/` | Backend: `GET /api/health`, `POST /api/ask`, `/api/transcribe`, `/api/speak` |
| `data/` | Records, departments, releases, `documents.json` (text of official PDFs) and the watch list |
| `scripts/`, `updater/` | Reads the sites, and uploads new text to the Sarvam knowledge bases |
| `src/` | Website, served from the same site as the API |
| `android/` | Android app |

Scope and API: `JANA_VAANI_PRD.md`. Choices: `DECISIONS.md`. What works and how it was checked: `STATUS.md`. Demo script: `DEMO.md`. Steps only the owner can do: `NEEDS_ME.md`.

## What is sample data

- All 67 activities of the Thotlapalem 2025-26 plan are marked **DEMO DATA**. They come from eGramSwaraj.
- Recorded spending exists for 6 of them. The website says it is "spent so far, from eGramSwaraj, checked 29 Dec 2026".
- Planned figures are not yet double-checked.
- "Spending not recorded" means the source shows none. It does not mean nothing was spent.

## What is not working yet (29 December 2026)

- **Knowledge base upload:** GitHub needs a Voice Agents key (`NEEDS_ME.md`). Two test files are in; the other documents are not.
- **Three of seven sources** open from India only, so GitHub cannot refresh them. Run `npm run update` on a laptop.
- **Many AP department sites** could not be used: expired certificates, no reply, or pages with no readable documents. See `DECISIONS.md`.
- **Document text:** English PDFs with real text only. Scans, long files and Telugu or Hindi PDFs are skipped.
- **Old documents:** many state no date. The reply says so and asks the citizen to confirm.
- **Phone line:** answers from the same backend, but does not send `"channel": "phone"` yet, so callers get the longer website reply.
- **Android app:** `API_BASE_URL` is empty in the repository, so it shows mock answers.
- **Microphone:** the voice services work, but nobody has tested the microphone on a real phone.
- **Office phone numbers:** none, because nobody has called them yet.
- **Village records:** Thotlapalem only.
- **Telugu and Hindi wording:** some of it is a draft that needs a reader.
- **Safety checks:** danger words and other village names are matched by word lists, so unusual phrasing can slip past.
