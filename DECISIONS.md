# Decisions

## Data (29 December 2026)

- The sample road record is gone. `data/records.json` holds all 67 activities of the Thotlapalem 2025-26 plan from eGramSwaraj, with `sector` set to the focus area, plus the three RTI documents.
- All activities stay `isDemo: true` until Praveen confirms the figures were checked, so the page shows DEMO DATA on them and the AI may call them sample data.
- `spent` is `null` when the site shows no voucher. The reply must say no spending is recorded, never that nothing was spent.
- A work with `spent: null` gets no amounts card: the Android app cannot read a `null` inside `amounts`. The planned figure is in the reply text.
- Two activities (122298067 and 122297274) show more spent than planned, so their balance is negative. The figures are shown as the plan file gives them.
- Approval and progress status are written in each record's `text`. `title.te` and `agency` are `null` because the site does not give them.
- `data/roads.json` and `scripts/fetch_village.py` are the raw road download. The backend reads `records.json` only.

## Backend

- Plain JavaScript in `api/` and `lib/`, so Vercel and the tests need no compile step.
- The office `carry` list says "a photo of the work" (changed from "a photo of the road" at Praveen's request), and is English in every language.
- The reply prompt's DEMO sentence is sent only when a record is marked DEMO, and the `spent: null` sentence (Praveen's request) only when a work has no spending.
- RTI seed text checked on 29 December 2026 against the two linked PDFs.
- The number check also rejects "5 lakh" style words unless the evidence has them.
- Sarvam voice APIs take `language_code` (checked in the Sarvam docs).
- The update script remembers pages it has read (`seen`), so they are not paid for again. It leaves `publishedOn` null.
- `lastUpdated` is `null` until the update agent has read a page.
- The watch list is empty: the District Court pages were removed at Praveen's request, and `guntur.ap.gov.in` has a certificate that expired on 8 December 2026 (TLS checks are not switched off). Until a page is added, no releases are read and `lastUpdated` stays `null`.
- `updater/agent.py` (not in the PRD) mirrors `data/inbox/` into the Sarvam knowledge base. Nothing in the backend depends on it.

- `/api` allows 30 requests a minute per IP (HTTP 429 after that). It is counted in each server instance, because the Vercel connection had no permission to add a Firewall rule.

- The update workflow commits as the repository owner (GitHub no-reply address): Vercel Hobby blocked the deploy of a bot's commit on this private repository.

## Sector and money answers

- `lib/sectors.js` answers sector and money questions with a template and no AI call. A question about complaints, rules, contacts, politics, news or something with no record goes to the AI.
- Roads and street lights are matched by activity name, the other topics by `sector`. A total answer needs a word like "total" or "మొత్తం".
- The template gives one source for the whole report. `amounts` adds up the topic and is `null` when no spending is recorded; when only some works have spending, the reply says how many.

- A complaint that names a known topic (PRD test 5) gets that topic's figures, the Panchayat Secretary and share text, also with no AI. Any other complaint always offers the office.
- A bridge, culvert, bus stop, library or park question, with no such word in any record title, gets `no_evidence` in code: the AI picked unrelated works for these.
- Documents and releases go to the AI without empty money fields, so an RTI answer no longer talks about missing spending.

## Website

- One page in `src/`, replacing the Android preview shell. It calls `/api/...` on its own site and has no mock mode.
- Footer shows `lastUpdated` as the API gives it, or "not yet" while it is `null`.
- The language buttons sit in one row, and the mic sits beside the text box, so the chat has room on a phone.
- When the microphone is refused it says "Microphone is not available. Please type your question." (the PRD gives no wording). Voice failures show the fixed error sentence.
- The greeting is not sent in `history`.
