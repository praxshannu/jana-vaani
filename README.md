# Jana Vaani (జనవాణి)

Ask about any Andhra Pradesh government department, by voice or text, in Telugu, English, Hindi or Tenglish. An independent student prototype, **not a government service**.

**Live:** https://jana-vaani-chi.vercel.app

## What it does

- Answers from a small set of records and shows the source and the date it was checked.
- Answers village money questions by code, with no AI: planned, spent and missing approvals.
- Routes a question it has no record for to the right department, and says it has no record.
- Offers a draft RTI letter for work that has not started. The citizen signs and gives it in.
- Gives a phone caller a short reply when `/api/ask` gets `"channel": "phone"`.
- Refreshes notice titles and dates from a watch list every 6 hours.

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

- Tests use a fake Sarvam, so they spend no credits.
- AI answers and voice need `SARVAM_API_KEY` in `.env.local` (and in Vercel settings). Never commit it.
- `npm run dev` starts the website only. The `/api` routes need Vercel, for example `npx vercel dev`.

| Folder | What is in it |
|---|---|
| `api/`, `lib/` | Backend: `GET /api/health`, `POST /api/ask`, `/api/transcribe`, `/api/speak` |
| `data/` | Records, departments, releases and the watch list |
| `src/` | Website, served from the same site as the API |
| `android/` | Android app |

Scope and API: `JANA_VAANI_PRD.md`. Choices made along the way: `DECISIONS.md`.

## What is sample data

- All 67 activities of the Thotlapalem 2025-26 plan are marked **DEMO DATA**. They come from eGramSwaraj.
- Recorded spending exists for 6 of them. The website says it is "spent so far, from eGramSwaraj, checked 29 Dec 2026".
- Planned figures are not yet double-checked.
- "Spending not recorded" means the source shows none. It does not mean nothing was spent.

## What is not working yet (29 December 2026)

- **Phone line:** the live agent does not send `"channel": "phone"` yet, so callers get the website reply.
- **Android app:** `API_BASE_URL` is empty in the repository, so it shows mock answers.
- **Voice and microphone:** not yet tested on a real phone.
- **Office phone numbers:** none, because nobody has called them yet.
- **Village records:** Thotlapalem only.
- **Releases:** only `panchayat.gov.in`, and only titles and dates. The district pages we tried have expired certificates or link to PDFs the updater cannot read.
- **RTI sources:** the fee link is a copy on a Telangana government website, and the RTI Act link is a copy on `iitg.ac.in`.
- **Telugu and Hindi wording:** some of it is a draft that needs a reader.
- **Safety checks:** danger words and other village names are matched by word lists, so unusual phrasing can slip past.
