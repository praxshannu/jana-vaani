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

## All departments (29 December 2026, Praveen's instruction, overrides the PRD)

Jana Vaani is not a roads bot. It informs, clears doubts and routes to any AP department. It routes to every department and answers only where it has a record.

- **Departments:** `data/departments.json` has 35 codes from the AP Finance list. Telugu names and `handles` are hand-written routing hints: someone still has to read them.
- **One AI call to route:** the select call also returns `departmentCode` (a code or `none`). No extra call.
- **No record:** code writes the reply: the department, what to carry and 1100 (from `departments.json`, not yet called by us). The carry line is generic on purpose, so no rule, fee, date or eligibility is guessed. `office.phone` stays `null`. API fields are unchanged.
- **Village figures** are only for village works or village money. A person's bill, tax, cylinder, loan or paper, and town or highway matters, never get them, even if the AI picks a village record.
- **Changed wording:** greeting, out of scope, the select prompt (all departments, personal bills and cards are in scope) and the reply prompt (never state a rule, fee, date or eligibility that is not in the evidence).
- The Telugu and Hindi sentences added here are drafts: have someone read them.

### Adding a new order (for Explain)

Add one entry like this to `releases` in `data/updates.json`, then run `npm test`. Use only what the official page says.

```json
{
  "id": "release-short-name",
  "type": "release",
  "title": { "te": null, "en": "Title from the order" },
  "text": "What changed: ... Who it affects: ... What to do: ...",
  "place": null, "year": null, "planned": null, "spent": null, "status": null, "agency": null,
  "publishedOn": "YYYY-MM-DD",
  "source": { "title": "Order title or number", "issuer": "Department name", "url": "https://....ap.gov.in/...", "checkedOn": "2026-12-29", "isDemo": false }
}
```

### For the phone agent and Android

- Phone first message: the new Telugu greeting in `lib/constants.js`.
- Phone prompt: replace "For every question about government works, money, schemes, rules, rights, offices or complaints" with "For every question about any Andhra Pradesh government matter, including bills, taxes, cards, certificates, loans, works, schemes, rules, rights, offices or complaints".
- Android: `FixedSentences.kt` still has the old greeting and out of scope text (friend B's part, not changed here).
- **Other villages:** a village name is spotted by common Andhra endings (-palem, -pudi, -mudi, -puram and so on) or a capitalised word before "village". Such a question never gets Thotlapalem figures. A name with another ending, typed without the word "village", can still slip through. Sector replies now start with "Thotlapalem".
