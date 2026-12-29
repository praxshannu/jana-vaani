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
- The update script remembers pages it has read (`seen`) and does not read them again.
- `lastUpdated` is `null` until the update agent has read a page.
- The District Court pages were removed from the watch list at Praveen's request. The pages now on it are listed under "Safer answers" below.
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

Add one entry like this to `releases` in `data/updates.json`, then run `npm test`. Use only what the official page says. The update script is the normal way; do not add summaries or advice.

```json
{
  "id": "release-short-name",
  "type": "release",
  "title": { "te": null, "en": "Title from the order" },
  "text": "Only what the page states.",
  "place": null, "year": null, "planned": null, "spent": null, "status": null, "agency": null,
  "publishedOn": "YYYY-MM-DD",
  "source": { "title": "Order title or number", "issuer": "Department name", "url": "https://....ap.gov.in/...", "checkedOn": "2026-12-29", "isDemo": false }
}
```

### For the phone agent and Android

- Phone first message: the new Telugu greeting in `lib/constants.js`.
- Phone prompt: replace "For every question about government works, money, schemes, rules, rights, offices or complaints" with "For every question about any Andhra Pradesh government matter, including bills, taxes, cards, certificates, loans, works, schemes, rules, rights, offices or complaints".
- Android: `FixedSentences.kt` now has the same greeting and out of scope text as the backend (Praveen's request). It was not compiled.
- **Other villages:** a village name is spotted by common Andhra endings (-palem, -pudi, -mudi, -puram and so on) or a capitalised word before "village". Such a question never gets Thotlapalem figures. A name with another ending, typed without the word "village", can still slip through. Sector replies now start with "Thotlapalem".

## Safer answers (29 December 2026, Praveen's instruction)

No API field was added.

- **Greeting** changed everywhere. The English, Hindi and Tenglish versions are drafts. Out of scope now starts with an apology.
- **Follow-up question:** "నేను మీకు ఏ విషయంలో సహాయం చేయగలను?" ends every answer from records, and is asked alone when the message is unclear. The AI is told to ask no question of its own.
- **Order:** danger, OTP or Aadhaar, sick animal, politics, unclear, then records or routing (`lib/safety.js`). These use word lists, so an unusual phrasing can slip past to the AI.
- **Danger** also covers self-harm. A question about insurance, compensation or a scheme is not treated as danger.
- **Secrets:** spoken digits are removed too. A question containing `[removed]` gets the stop sentence, because the voice route removes the digits before `/api/ask`. The stop sentence replaces the answer, even if the message also asked something.
- **Unclear place:** "another village" with no name gets "which village?". A road question that names no village is about Thotlapalem.
- **Notes on works:** code adds missing approvals, "spending not recorded" and the village name, so they do not depend on the AI.
- **Telugu road titles** are our translation: eGramSwaraj gives English only. Someone should read them.
- **RTI letter:** `shareText` is now also set, with no office, for work that has not started. It lists at most 3 works, carries no rupee figure, and says it has not been sent. The wording is a draft.
- **Releases** (Praveen's request): only the title, publish date and link a page states. The updater uses no AI, so it needs no key or credits. A page without both, or a PDF, is not saved. It no longer filters for usefulness.
- **Watch list:** `panchayat.gov.in` only, tested with `robots.txt` obeyed. `depwd.gov.in` was removed at Praveen's request.
- **Not added:** `guntur`, `krishna` and `visakhapatnam` district sites (expired certificates), `bapatla` (old scanned files), Prakasam recruitment (lists applicants' names and addresses), PIB (redirects to general Hindi news).
- **Phone agent:** the draft has the new greeting, the danger rules, one question at a time, and "the letter is available on the website" in place of WhatsApp. It is not committed or deployed, and call transfer has no number yet.
- **Preview builds:** `vercel.json` turns off Vercel builds for the `safer-answers` branch, so pushing it deploys nothing.
- **Phone prompt review (30 December):** the draft now describes the waiting, 112 and connect lines in English instead of quoting Telugu (differs from PRD section 8), has call transfer on, and adds off-topic and wrap-up rules. Tested by text chat only (call transfer failed there, as there is no phone line). Committed as version 2 and deployed to +91 79658 65447 on 30 December. No phone call placed yet.

## Website redesign (29 December 2026, Praveen's instruction, overrides PRD section 9 where they differ)

- The chat screen keeps the PRD elements and order. Added: example questions under the greeting, and two pages, Explore and How it works. A wide screen shows the chat beside them.
- Explore reads `data/records.json`, `updates.json` and `departments.json` at build time. No API field or endpoint was added. It adds up planned and spent; `test/explore.test.js` checks these against the chat.
- The footer shows `lastUpdated` as a date in India time, not the raw ISO text.
- New Telugu and Hindi wording in `src/lib/copy.ts` is a draft: have someone read it.
- The footer and secondary text are 16px, below the PRD's 18, to leave room for the chat on a phone. Chat text, buttons and inputs stay 18px and 48px.

## Phone replies (29 December 2026, Praveen's instruction)

- `/api/ask` takes an optional `channel`. Only `"phone"` changes anything; the website reply is unchanged.
- **Money and sector questions:** the total, then "Please contact the Panchayat Secretary". No biggest work, approvals or RTI letter.
- **AI answers:** the AI is told it is a phone call. Code adds the village and "spending not recorded", then the office, or the follow-up question when there is no office.
- **Complaints:** the phone names the office as the one next step and leaves out 1100. A routed answer with no record still gives 1100.
- `shareText` is always `null` on the phone.

## Checked spending (29 December 2026, Praveen's instruction)

- The website says "spent so far, from eGramSwaraj, checked 29 Dec 2026" for activities 122298067, 122275277, 122297756, 122298769, 122394232 and 122297274 only (`src/lib/checked.ts`). These are all the activities with recorded spending; a test fails if that changes.
- The DEMO DATA label stays. The Explore sentence now says the planned figures are the unchecked ones.
- The Telugu and Hindi versions of the label are drafts: have someone read them.
- Nothing says why spending differs from the plan.

## National answers, self-updating documents and "connect me" (29 December 2026, Praveen's instruction)

- **The national patch was not on the laptop.** `lib/national.js` was written from the instructions instead. The select call also returns `level` (state or national) and `searchWords`.
- **Scope:** central government matters are answered from records only. With no record the reply says so. A person is only ever sent to an AP department, and to none when none fits (a passport, for example). The out of scope sentence changed to match, in the PRD and Android too.

### Sources (`data/watchlist.json`)

- Kept, each opened and returning real documents: registration.ap.gov.in, prakasam.ap.gov.in, panchayat.gov.in, rti.dopt.gov.in, nfsa.gov.in, doe.gov.in, swachhbharatmission.ddws.gov.in. About 100 addresses were tried.
- Each entry has `kb` (`ap` or `national`), `department`, and optionally `match` (which links to take) and `max` (new documents per run).
- Left out: 15 AP district sites (expired certificates); dea.gov.in and pmkisan.gov.in (incomplete certificate chain); hmfw, gsws, apsirdpr and apagrisnet (no reply); rural.gov.in, mohfw, education and socialjustice (pages built by script, no links to read); apfinance.gov.in (its PDFs are on a non-government host); Palnadu, Bapatla and Kakinada (election papers, FIR lists).
- `robots.txt`: wildcards and allow lines are now understood. No file (4xx) means no rules; a file that cannot be read means the site is left alone.
- The registration, RTI and expenditure sites do not answer GitHub's servers. We do not work around that: `npm run update` from India refreshes them.

### Documents

- `data/documents.json` keeps title, publish date (`null` when the site states none), link, check date and the text of each page. `data/inbox/` holds the same text for Sarvam: the top folder is AP, `national/` is national.
- Skipped, with the reason in `updates.json`: scans, files over 8 MB or 60 pages, text that is not readable English, and anything that looks like a list of people (Aadhaar or PAN numbers, several mobiles, many names, seniority lists). A single mobile number or email is removed.
- A document is read again after 7 days. If the office replaced the file, the new text replaces the old.
- The workflow runs the tests before it commits, so bad data cannot go live. The upload may fail without blocking the website.
- What was uploaded is remembered in `updater/state/`, which is committed. It holds file IDs, no key.
- Two knowledge bases were created in Sarvam: `ap-records` and `national-records`. They are **not** attached to the phone agent: it asks `/api/ask`, which checks quotes and numbers. An attached knowledge base would skip those checks.

### Answering from documents

- Order: village records, chosen documents, then passages. Word matching finds up to 8 passages; one AI call answers or says no.
- Code accepts the answer only if its quote is really in a passage and every number is in that same passage. The page number comes from where the quote was found. Refused twice means "no record".
- The page is in the source title and link (`#page=3`), so no API field was added.
- For a fee, code sends only the government fee orders first, and the other documents if those do not answer. Telling the AI to prefer the order did not work reliably. Example: society registration is Rs 200 in the FAQ and Rs 500 in G.O.Ms.No.475.
- An undated document, or one over a year old, adds "confirm with the office before you go".
- A person's own trouble ("my pension has not come") is routed, never answered from a document.
- AI replies have a length cap, and a reply that only lacks its closing bracket or a comma is repaired. Sarvam's model sometimes prints spaces until it is cut off.
- A failed AI call gives the error sentence, not "no record". A 429 from Sarvam is tried once more.

### Connect me

- The reply says it cannot transfer or send. `shareText` holds the question before it, the office it just named and what to carry.
- The RTI draft is added for work that has not started, or when we had no record. Not for a person's own bill, nor for a question already answered.
- The carry list is now in Telugu and Hindi too (this replaces "English in every language" above).

## Reports and answer rules (30 December 2026, Praveen's instruction, overrides the PRD where they differ)

- **Order of steps:** safety, "connect me", then `lib/answer/citizen.js` (money, words, audits, schemes, pages), then the earlier steps. These answers use no AI, so they cost nothing and cannot invent a figure.
- **API:** `decision` gains `intent`, `intents`, `subject`, `figures`, `uncertainty`, `nextAction` and `secondaryReasons`. `memory` gains `subject` and `evidence`. `GET /api/reports` is new. Nothing was renamed or removed.
- **`amounts` stays empty for state money.** Its card shows planned, spent and balance of one work in one year. State figures go in `decision.figures`, each with its stage and year.
- **"Last year" means the financial year**, and it is always named. For 2025-26 only a revised estimate exists, so that is said and the last final accounts are shown too.
- **Changes compare budget with budget**, never a budget with spending.
- **A budget volume is kept in part:** only its summary pages, with their real page numbers. The report says how many pages are held.
- **"Why is my pension stopped?" now asks which pension.** Before, it was taken as the welfare pension.
- **A question that fits no office is asked about once**, instead of being sent to the District Panchayat Officer. Village matters still go there, as in the PRD.
- **No place named** ("How much was spent on irrigation?"): the village figure and the state figure are both given, each with its name.
- **Village and Ward Secretariats** use the budget line "Director, Swarna Gramam and Swarna Wardu". We take this to be their new name: please confirm.
- **District tables are exempt from the phone number filter**, as a total in rupees has ten digits. The page must name at least 10 districts.
- **Two papers are said to disagree** only when nearly the same line has one other amount. A looser rule gave 16 warnings, nearly all false.

## Knowledge collection and routing (30 December 2026, Praveen's instruction, overrides the PRD where they differ)

Details: `docs/KNOWLEDGE_BASE.md`.

- **API:** `/api/ask` replies gain one field, `decision`, and accept an optional `memory`. `GET /api/sources` is new. Nothing else changed, so Android and the phone agent keep working.
- **AI prompts are unchanged.** Routing, clarifying, conflicts and next steps are code, so what was tested live before still holds.
- **After the first real AI test:** a removed name or cancelled card is routed and not answered from a list of services, state budget questions never get village figures, ACB goes to General Administration as in the official list, and a hostel, scholarship, loan or pension question uses only passages mostly about that subject. When the words settle the office, only that office's documents may answer.
- **Storage stays in files** in the repository. Versions, reviews and failures are data files too, and Git keeps every change. A database would need an account and a bill for a few megabytes.
- **`data/watchlist.json` is the registry** (the PRD's file name is kept).
- **Asks village or town** for a broken road, drain, light, garbage or tap with no place given. Before, these were taken as our own village. Money questions still mean our village.
- **Department list checked:** all 35 codes match the Finance Department's list of 191 offices (`data/hods.json`). None were missing.
- **Scanned text is never used** until a person approves it: a machine can misread a figure.
- **Old scheme names** (before June 2024) are kept out of answers, passage by passage.
- **Sites outside `.gov.in` and `.nic.in`** (APSPDCL, APCPDCL, Transport, APIIC, Social Welfare and others) are official but stay manual, as the PRD allows only those two. Praveen can approve a change.
- **The admin page is public and read only.** It shows facts about public websites. Approving is done in the repository, so no login was needed.

## Upgrade (30 December 2026, Praveen's instruction)

API fields, fixed sentences, AI prompts and the answer order are unchanged. Restructuring was checked by comparing 1,424 replies, AI prompts and page strings before and after: identical.

- **Place data:** village, mandal, plan year, the RTI fee record and the checked works are in `data/place.json`.
- **Emergencies:** a burning house or shop, smoke and flames, being hurt and "save me" now get 112. "Save water", "save me money" and scheme questions do not.
- **Village names:** "kaapadu", "anukunta", "Model Village" and the like are no longer read as other villages.
- **API:** unexpected errors return HTTP 500 `{"error":"serverError"}` with CORS; JSON bodies over 200 KB are bad requests; 429 carries `Retry-After`; Sarvam 502, 503 and 504 are tried once more.
- **Voice:** the last 30 spoken sentences are kept in memory, so repeats cost no credits.
- **Website:** added beyond PRD section 9: a Listen button on each reply, "New chat", "Try again" on a failed reply and a recording timer. Card labels and mic messages follow the chosen language (this replaces the English labels). The footer and DEMO DATA stay in English.
- **Android:** `API_BASE_URL` defaults to the live site. `-PapiBaseUrl=` (empty) gives mock mode.
- The new Telugu and Hindi wording is a draft: have someone read it.
