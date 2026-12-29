# Jana Vaani (జనవాణి)

<p align="center"><img src="docs/img/hero.svg" alt="A citizen asks about village road spending and gets an answer with its source" width="100%"></p>

**A voice and text helper that answers Andhra Pradesh citizens' questions about government works, money, schemes and rights, from official records only, with the source shown on every fact.**

An independent student prototype for AGENTRON 2K26 (Track 02, Panchayat Raj and Rural Development). **It is not a government service.**

- **Live website:** https://jana-vaani-chi.vercel.app (deploys from `main`)
- **Phone line:** +91 79658 65447 (phone agent, version 2, not yet tested by a call)
- **Interactive walkthrough:** [docs/how-it-works.html](docs/how-it-works.html) (download it and open it in a browser)
- **Full design rules:** [JANA_VAANI_PRD.md](JANA_VAANI_PRD.md)

---

## 1. The problem

A citizen in a village wants to know something simple: *how much was spent on our road, what fee do I pay, who do I go to?* The answers exist, but they are hard to reach.

<p align="center"><img src="docs/img/problems.svg" alt="Eight citizen problems and how Jana Vaani handles each" width="100%"></p>

| # | Problem | What it looks like for a citizen |
|---|---|---|
| P1 | **Information is scattered** across many official sites, in PDFs, notices and budget volumes. | The answer is on some department's page, in a 200-page PDF, in English. |
| P2 | **Official documents are hard to read.** Tables, scans, Telugu and Hindi text, and old PDFs with no date. | A citizen cannot tell which figure is current. |
| P3 | **Language is a barrier.** Citizens speak Telugu, Hindi, English and mixed "Tenglish", often by voice, often with no smartphone skills. | A typed English search is no use to them. |
| P4 | **Nobody knows which office to approach.** A road question might belong to the Panchayat Secretary, the Engineer or the District Officer. | People go to the wrong office and lose days. |
| P5 | **Answers are guessed or invented.** A chatbot that is not tied to records can state a fee or a rule that is wrong. | A wrong fee or a wrong deadline costs real money. |
| P6 | **Sources go stale.** Notices are updated, pages move, and nobody checks them every day. | An answer that was right last year is wrong now, and nothing says so. |
| P7 | **Danger and private data.** Callers may report a fire or a snake bite, or read out an OTP or Aadhaar number. | A system that answers "how do I apply for a ration card" must not also keep an OTP. |
| P8 | **Phone users have no screen.** Links, tables and share buttons are useless on a phone call. | A caller hears a long list of numbers and cannot act on it. |

---

## 2. How we solve each problem

| Problem | Our solution | Where in the code |
|---|---|---|
| P1 Scattered | A fixed **watch list** of official sites (`data/watchlist.json`). An updater reads each page and each PDF and saves the text, with title, date, link and check date. | `scripts/collect/fetcher.mts`, `updater/agent.py`, `data/documents.json` |
| P2 Hard to read | Code reads tables and budget volumes directly (no AI guessing), checks every total adds up before using it, and says when a date is missing. Scans wait for a person to approve them. | `lib/reports/`, `lib/answer/officialDocuments.js`, `scripts/review.mjs` |
| P3 Language | Four languages (te, en, hi, tenglish). Speech in and out through Sarvam. Fixed sentences are shared by the website and the backend so they always match. | `shared/sentences.json`, `lib/constants.js`, `api/transcribe.js`, `api/speak.js` |
| P4 Which office | Code picks the office from the **kind of question**, not from the AI's opinion: a road work that is incomplete goes to the Engineer, other complaints to the Panchayat Secretary, the rest to the District Officer. | `lib/answer/office.js`, `lib/departments.js`, `data/departments.json` |
| P5 Invented answers | The AI may only **choose** records and **write** from them. Code then checks every number in the reply against the evidence. If a number is not there, it retries once, then uses a fixed sentence. | `lib/answer/ai.js`, `lib/answer/write.js` |
| P6 Stale sources | Every 6 hours the updater rechecks each page. Old text is never deleted when a site fails. Each answer shows "last checked" and warns when a document is old. | `.github/workflows/`, `updater/state/`, `lib/answer/officialDocuments.js` |
| P7 Danger and private data | A safety gate runs **first**, before any AI. It sends danger to 112, stops at OTP or Aadhaar (typed or spoken), and removes those numbers before the AI sees them. | `lib/answer/safety.js`, `lib/text.js` (`redact()`), `api/ask.js` |
| P8 Phone | The phone agent sends `"channel": "phone"`. The backend then gives a short spoken reply, with the total and one next step, and never mentions links, screens or WhatsApp. | `api/ask.js`, `lib/answer/turn.js` |

---

## 3. How an answer is made

<p align="center"><img src="docs/img/pipeline.svg" alt="Each question passes seven gates in order" width="100%"></p>

Every question goes through these steps **in this order**. The first step that can answer stops the chain. Steps 1 to 6 use **no AI**. Only step 7 calls the AI.

```
question
  │
  ├─1 Safety ─────────── danger? OTP / Aadhaar? sick animal? politics? ──► fixed reply
  ├─2 Connect ────────── "connect me to the officer" ──► office + share text
  ├─3 Citizen words ──── greeting, simple questions ──► fixed reply
  ├─4 Explain ────────── "what is an official report?" ──► fixed reply
  ├─5 Settled ────────── missing place or issue? ask ONE question; words settle the office ──► route
  ├─6 Village money ──── works, planned / spent / balance, other villages ──► code figures
  └─7 AI ─────────────── AI picks records → code loads them → AI writes → code checks numbers
```

Steps 1 to 6 are in [lib/ask.js](lib/ask.js), which calls each one in order.

### Step 6 in detail: money from code, not AI

<p align="center"><img src="docs/img/money.svg" alt="Code computes the balance and checks every number the AI writes" width="100%"></p>

For a village question, code reads the plan records for that village, adds up the planned and spent figures, and computes **balance = planned − spent**. The AI never does arithmetic. If no spending is recorded, the answer says "spending not recorded" and never "nothing was spent".

### Step 7 in detail: the AI path

1. **Select.** The AI returns JSON: is it in scope, is it a greeting, which records (max 3) answer it, does the person want a contact, and what kind of issue it is.
2. **Load.** Code loads only the chosen records. Nothing else reaches the AI.
3. **Write.** The AI writes at most three short sentences, in the citizen's language, using only that evidence. It asks no question.
4. **Check.** Code takes every number in the reply and confirms it exists in the evidence (commas ignored). If one is missing, retry once. If it fails again, the fixed fallback sentence is used.
5. **Respond.** The response carries status, reply, amounts, sources, office and share text. Share text is built by code, never by the AI.

### Possible outcomes

Every answer ends as one of these statuses (see [lib/answer/decision.js](lib/answer/decision.js)):

| Status | Meaning |
|---|---|
| `answered` | Found in a record or document, with the source |
| `no_evidence` | Nothing in the records. Routed to the right office, with a fixed sentence |
| `out_of_scope` | Politics, voting advice, sport or anything outside government services |
| `error` | Something failed. A fixed "please try again" sentence |

---

## 4. Safety rules (not optional)

- **Danger** (fire, snake bite, emergency): tell the caller to dial **112** first.
- **OTP or Aadhaar** typed or spoken: stop. Say do not share it. Numbers are removed before any AI sees them.
- **Politics and voting advice:** declined.
- **No invented facts:** an amount, phone number, office, date or source that is not in the data is `null` and never guessed.
- **No personal records:** pension status, ration card status and similar cases are routed to an office, not answered.
- **Sample data is labelled:** unverified figures carry `isDemo: true` and the website shows **DEMO DATA**.

---

## 5. Data

| File | What it holds |
|---|---|
| `data/records.json` | Village plan records (planned, spent, status, source). Thotlapalem only, 67 activities, all still DEMO DATA |
| `data/documents.json` | Official document text, with title, issuer, publish date, link and check date |
| `data/watchlist.json` | The official sites to read, with the reason each is in or out |
| `data/departments.json` | Departments and offices, with routing hints |
| `data/place.json` | Which village, which plan year, which spending was checked |
| `data/updates.json` | Newest releases from the watch list |
| `data/reviews.json` | Scanned papers waiting for a person to approve them |

Rule: a figure that has not been checked against its source stays `isDemo: true`. Nothing is confirmed by the code.

---

## 6. Architecture

<p align="center"><img src="docs/img/architecture.svg" alt="Website, Android and phone share one backend and one set of records" width="100%"></p>

```
  Website (src/)   Android (android/)   Phone agent (Sarvam Voice Agents)
          \                 |                  /
           \                |                 /     all three call the same backend
            ▼               ▼                ▼
                 Backend  /api/ask  /api/transcribe  /api/speak  /api/health
                                   │
           ┌───────────────────────┼────────────────────────┐
           ▼                       ▼                        ▼
   records and documents       Sarvam AI                 update agent
   (data/*.json)               (select, write,           (GitHub Actions, every 6 h
                                speech to text,           + manual run; reads the
                                text to speech)           watch list, saves text)
```

- **One backend, three front ends.** Facts match everywhere because they come from one place.
- **Vercel** hosts the backend and website. **GitHub Actions** runs the checks and the update agent.
- **Plain JavaScript** in `api/` and `lib/`, so tests and Vercel need no build step.

The API contract is in `JANA_VAANI_PRD.md` section 6. Routes: `GET /api/health`, `GET /api/sources`, `GET /api/reports`, `POST /api/ask`, `POST /api/transcribe`, `POST /api/speak`.

---

## 7. Proof so far

| What | Result | How to check |
|---|---|---|
| Automated tests (fake Sarvam, no credits) | 335 of 335 pass | `npm test` |
| Types, data files, build | pass | `npm run check` |
| Python updater tests | 78 pass (per `STATUS.md`) | `npm run test:py` |
| Live health | `ok: true`, 74 records | `curl https://jana-vaani-chi.vercel.app/api/health` |
| Live questions | 25 of 25 passed on the last live run (earlier round; see `STATUS.md`) | `node scripts/liveCheck.mjs https://jana-vaani-chi.vercel.app` (spends credits) |
| Routing by code alone | 98% and 86% on two unseen sets after tuning | `node scripts/evalRouting.mjs` |

These are the numbers we have. They are not a promise of accuracy on every question. The 25-question mixed test (easy, hard, complex) has **not yet been run with the real AI**.

---

## 8. Run it

Needs Node 24 (`.nvmrc`).

```bash
npm install
```

```bash
cp .env.example .env.local
```

Put your Sarvam key in `.env.local`. Never commit it. Without a key, village money, safety and fixed replies still work.

```bash
npm run dev
```

Serves the website and `/api` on http://localhost:3000, on this computer only.

Check everything:

```bash
npm run check
```

Tests use a fake Sarvam, so they spend no credits. The Python updater:

```bash
python3 -m venv .venv && .venv/bin/pip install -r scripts/requirements.txt
```

```bash
npm run test:py
```

---

## 9. Project layout

| Folder | What is in it |
|---|---|
| `api/`, `lib/` | Backend (Vercel Functions, plain JavaScript) |
| `shared/` | Languages and sentences shared by backend and website |
| `data/` | Records, documents, departments, watch list |
| `scripts/`, `updater/` | Read official sites, check data, upload to the Sarvam knowledge base |
| `src/` | Website |
| `android/` | Android app (not yet tested on a phone) |
| `docs/` | Knowledge base notes and the animated explainer |
| `test/` | Automated tests |

Decisions are in `DECISIONS.md`. What was checked and how is in `STATUS.md`. Steps only the owner can do are in `NEEDS_ME.md`.

---

## 10. Honest status (30 December 2026)

**Working and tested**
- Answers from village records, with planned, spent and balance computed by code
- Official answers with source, page and check date
- Safety gate for danger, OTP and Aadhaar
- Office routing and draft RTI letter where it applies
- Four languages on the website, with fixed sentences shared by the website and backend

**Not done yet**
- **Real road figures:** all 67 Thotlapalem activities are still DEMO DATA until someone checks them against eGramSwaraj.
- **Other villages:** only Thotlapalem has figures. Any other village gets "no evidence" and is routed.
- **Knowledge base upload:** needs a Voice Agents key (`NEEDS_ME.md`).
- **6-hour timer:** every run so far was started by hand.
- **Three sources** (registration.ap.gov.in, rti.dopt.gov.in, doe.gov.in) open from India only.
- **Seven departments** have no official text yet (Energy, EWS, Infrastructure, IT, Legislature, Public Enterprises, Tribal Welfare). They are routed, not answered.
- **Real AI on new questions:** the 25-question mixed test is not yet run with the real AI.
- **Phone line:** the phone agent's test call has not been made, and the agent setup for `"channel": "phone"` still needs checking.
- **Some answers need improvement:** a political question asks "village or town?" when it should decline, and a personal pension case asks a question when it should route.
- **Office phone numbers:** none yet, because the offices have not been called.
- **Telugu and Hindi wording:** some is a draft that needs a native reader.
- **Microphone:** tested with a fake microphone only, not on a real phone.
- **Android app:** built, never run on a phone or emulator.
- **Word-list safety:** danger and village matching use word lists, so unusual wording can slip past.
- **Open voice endpoint:** `/api/speak` can be called by anyone and spends credits, limited to 30 requests a minute per server.

---

## 11. Team and roles

| Part | Owner | Delivers |
|---|---|---|
| Backend and phone | Praveen | API, records, update agent, phone agent |
| Website | Friend A | One page that calls the backend |
| Android | Friend B | App that calls the backend |

Each part lives in this repo or in its own folder. Only the backend thinks. The website, app and phone agent never call an AI to answer a question themselves.
