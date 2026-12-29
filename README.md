# Jana Vaani (జనవాణి)

Ask about any Andhra Pradesh government department, by voice or text, in Telugu, English, Hindi or Tenglish. An independent student prototype, **not a government service**.

**Live:** https://jana-vaani-chi.vercel.app (deploys from `main`)

## What it does

- Answers Andhra Pradesh and central government questions from saved official records only, and shows the source, the page and the date it was checked.
- Answers village money questions by code, with no AI: planned, spent and missing approvals.
- Routes a question it has no record for to the right department, and says it has no record.
- Names the right office and what to carry. Asked to connect, it prepares a WhatsApp message the citizen sends. It never transfers a call or sends anything.
- Adds a draft RTI letter for work that has not started, or when it holds no record. The citizen signs and gives it in.
- Gives a phone caller a short reply when `/api/ask` gets `"channel": "phone"`.
- Is set to read new notices and PDFs from a watch list of official sites every 6 hours, test the answers and update the website.

## Run it

Needs Node 24 (`.nvmrc`).

```bash
npm install
```

```bash
cp .env.example .env.local
```

Put your Sarvam key in `.env.local`. Without it, village money, safety and fixed replies still work.

```bash
npm run dev
```

This serves the website and `/api` on http://localhost:3000, on this computer only. To try it from a phone on the same Wi-Fi use `npm run dev -- --host`; anyone on that network can then spend your credits. Restart it after editing `api/` or `lib/`.

## Check it

Types, tests, data files and build, in one go. Tests use a fake Sarvam, so they spend no credits.

```bash
npm run check
```

The updater and scripts are Python:

```bash
python3 -m venv .venv && .venv/bin/pip install -r scripts/requirements.txt
```

```bash
npm run test:py
```

Ask 25 real questions on the live site (spends a few Sarvam credits):

```bash
node scripts/liveCheck.mjs https://jana-vaani-chi.vercel.app
```

GitHub runs the same checks on every push (`.github/workflows/ci.yml`) and builds the Android app when `android/` changes.

## How an answer is made

`lib/ask.js` tries these in order; the first that can answer does:

| Step | File | AI |
|---|---|---|
| Emergency, secret numbers, sick animal, politics, unclear | `lib/answer/safety.js` | no |
| "Connect me", about the question before | `lib/answer/connect.js` | no |
| Ask one missing detail, or route when the words settle the office | `lib/answer/settled.js`, `lib/router/` | no |
| Village money, works, another village | `lib/answer/village.js` | no |
| Pick records or a department, read official documents, write a reply, check every number | `lib/answer/ai.js` | yes |

Each reply also says whether it answered, routed or asked, with its evidence and what is missing (`lib/answer/decision.js`). How collection, search and routing work: [docs/KNOWLEDGE_BASE.md](docs/KNOWLEDGE_BASE.md).

The API is `GET /api/health`, `GET /api/sources`, `GET /api/reports` and `POST /api/ask`, `/api/transcribe`, `/api/speak` (`JANA_VAANI_PRD.md` section 6).

| Folder | What is in it |
|---|---|
| `api/`, `lib/` | Backend (Vercel Functions, plain JavaScript) |
| `shared/` | Languages and the sentences the backend and website both say |
| `data/` | The place, records, departments, releases, official document text and the watch list |
| `scripts/`, `updater/` | Read the official sites, check the data, upload text to the Sarvam knowledge bases |
| `src/` | Website |
| `android/` | Android app |

## Add to it

Run `npm run check` after any of these. It names mistakes in data files.

- **A website to read, a department or a routing hint:** see [docs/KNOWLEDGE_BASE.md](docs/KNOWLEDGE_BASE.md). No code changes.
- **Records:** `data/records.json`. Never invent a figure; unverified ones stay `"isDemo": true`.
- **Another village:** `data/place.json` (names, plan year, which spending was checked) and its records in `data/records.json`. Still tied to Andhra Pradesh and to one village at a time: the village-name endings in `lib/village/places.js`, the department list and the fixed sentences. `scripts/fetch_village.py` downloads road works only.
- **A language:** `shared/languages.json` and `shared/sentences.json`, then the sentences in `lib/constants.js`, the page wording in `src/lib/copy.ts` and the word lists in `lib/`. `test/data.test.js` lists sentences that are still missing.

More: choices in `DECISIONS.md`, what was checked and how in `STATUS.md`, demo script in `DEMO.md`, steps only the owner can do in `NEEDS_ME.md`.

## What is sample data

- All 67 activities of the Thotlapalem 2025-26 plan are marked **DEMO DATA**. They come from eGramSwaraj.
- Recorded spending exists for 6 of them. The website says it is "spent so far, from eGramSwaraj, checked 29 Dec 2026".
- Planned figures are not yet double-checked.
- "Spending not recorded" means the source shows none. It does not mean nothing was spent.

## What is not working yet (30 December 2026)

- **Knowledge base upload:** GitHub needs a Voice Agents key (`NEEDS_ME.md`). Two test files are in; the other documents are not.
- **The 6-hour timer:** every run so far was started by hand.
- **Three sources** (registration.ap.gov.in, rti.dopt.gov.in, doe.gov.in) open from India only. Run `npm run update` on a laptop.
- **Seven departments have no official text yet:** Energy, EWS, Infrastructure, IT, Legislature, Public Enterprises and Tribal Welfare. They are routed, not answered.
- **41 of 107 sources are manual:** expired certificates, no reply, pages drawn by a script, or an address outside `.gov.in` and `.nic.in`. Each has its reason in `data/watchlist.json`.
- **Scans** need Tesseract with Telugu and Hindi, and then a person's approval. Long files and PDFs with broken letters are skipped.
- **The real AI has been asked only 18 questions** with the new routing (`STATUS.md`). Few of them needed an answer from a document.
- **Old documents:** many state no date. The reply says so and asks the citizen to confirm.
- **Phone line:** answers from the same backend, but does not send `"channel": "phone"` yet, so callers get the longer website reply.
- **Android app:** not tested on a phone or emulator.
- **Microphone:** the voice services work, but nobody has tested the microphone on a real phone.
- **Office phone numbers:** none, because nobody has called them yet.
- **Village records:** Thotlapalem only.
- **Telugu and Hindi wording:** some of it is a draft that needs a reader.
- **Safety checks:** danger words and other village names are matched by word lists, so unusual phrasing can slip past.
- **Open voice endpoint:** anyone who finds `/api/speak` can spend credits, within 30 requests a minute per server.
