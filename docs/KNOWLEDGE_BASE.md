# Knowledge base and routing

How Jana Vaani collects official text, keeps it current, and decides whether to answer, route or ask.

## 1. Sources: `data/watchlist.json`

One entry for each source, with its owner, department and area.

| Field | Meaning |
|---|---|
| `name`, `owner`, `jurisdiction` | What it is, who runs it, where it applies (`Andhra Pradesh`, `Kakinada district`, `India`) |
| `department` | A code from `data/departments.json` (state, or `central`) |
| `departments` | For a page that covers several: `{ "pattern in the title or address": "CODE" }` |
| `type` | `documents` (PDFs and notices), `page` (this page), `pages` (pages it links to), `manual` (not read by the job) |
| `match`, `follow`, `max` | Which documents or pages to take, and how many at a time |
| `kinds` | order, guideline, form, charter, faq, budget, statistics, service, notice, page |
| `reason` | Why a `manual` source is not read. Required |

Only `https` addresses ending in `.gov.in` or `.nic.in` are read (PRD section 7). `robots.txt` is followed, certificates are always checked, and each site gets one request at a time with a pause.

For long reports: `keep` (words a kept page must have), `tables` (pages of figures are readable), `byPage` (drop a page that lists people, not the whole report), `maxPages`, `maxMb`, `newest` (only the newest editions, so next year's budget is taken by itself), `heading` (finds the title on a web page).

## 2. Collection: `scripts/updateReleases.mts`

Runs every 6 hours in GitHub Actions, or by hand:

```bash
npm run update
```

Only some sources: `node scripts/updateReleases.mts "acb|cdma"`.

| Case | What happens |
|---|---|
| New page or PDF | Saved with department, area, kind, language, topics, scheme, and publish, effective, end and check dates |
| Changed text | New version is used. The old one is kept in `data/versions/<id>.json`. If a figure changed, it is flagged |
| Same words again | One document, with the other address in `alsoAt` |
| Download fails | Three tries, then listed under `failures` and tried again later, less and less often |
| Page removed | After two "not found" runs it is marked gone and no longer used. The text is kept |
| Scanned PDF | Read by Tesseract if installed, then **waits for a person** |
| Broken letters, too big, too long | Listed for a person |
| Lists of people | Never kept |
| Scheme period ended | Kept, marked outdated, not used |
| Scheme names from before June 2024 | Those passages are not used, and the page is flagged |

A date is saved only when the document gives it. `null` means it does not say.

## 3. Review

```bash
npm run review
```

`node scripts/review.mjs show <id>`, then `approve <id>` or `reject <id>`. A decision is for that version only.

The page `/#admin` shows coverage, last success, changes, failures, reviews, outdated text and official sites we could add. It is public and read only. Its data is `GET /api/sources`.

## 4. Search: `lib/documents.js`

- **Exact:** G.O. numbers and anything in quotes come first.
- **Words:** BM25, with one spelling slip allowed in a long word.
- **Meaning:** `data/concepts.json` links Telugu, Hindi, English and typed Telugu, and the AI turns a question into search words. 
- **Vectors:** `npm run embed` turns each passage into a vector with Sarvam's Embeddings API (₹2 for 1M tokens, about ₹1 for everything now) and saves `data/vectors.json`. Only new or changed text is sent again. With that file, each document question also gets the 3 passages closest in meaning. Without it, search works on words alone. In GitHub, set the variable `EMBED_DOCUMENTS` to `on`.
- **Place:** each district repeats the same service pages, so one is used, from the asker's district if known.

An answer needs a real quote from a passage, and every number must be in that passage. If another document gives a different figure for the same thing, the reply names both and sends the citizen to the office.

If nothing is found, the department's own listed pages that are missing or over 30 days old are read once, live (`lib/answer/live.js`). Set `LIVE_SOURCES=off` to stop that.

## 5. Routing

1. **Words settle it** (`data/boundaries.json`): village or town, drinking water or irrigation, which scholarship, hostel, loan, certificate or pension.
2. **One question** when a missing detail would change the office. Never the same question twice.
3. **The AI** picks the department for everything else.
4. **Department words** (`data/routing.json`) are used when the AI has no department.

Every reply carries `decision`:

```json
{
  "mode": "answer | route | clarify | answer_and_route",
  "departmentCode": "MAU",
  "secondary": ["REV"],
  "confidence": "high | medium | low",
  "reason": "civic",
  "changedFrom": "PRR",
  "evidence": [{ "id": "page-1a2b", "version": 2, "page": 1, "excerpt": "...", "publishedOn": null, "effectiveOn": null, "checkedOn": "2026-12-30" }],
  "missing": ["publication date"],
  "nextSteps": [{ "text": "Official website: ...", "url": "https://..." }],
  "memory": { "area": "urban", "district": "Guntur", "departmentCode": "MAU", "topic": "..." }
}
```

`memory` is optional in the next request. The website sends it back, so a place named long ago still counts. Nothing is stored on the server. Apps that ignore both fields keep working.

`intent`, `intents`, `figures`, `uncertainty` and `nextAction` say what was asked, the figures with their stage and year, what stays open and what to do.

## 5a. Reports

| File | What it does |
|---|---|
| `lib/reports/family.js` | The sort of paper and its period, from the title |
| `lib/reports/figures.js` | Reads money from official tables. A row that does not add up is left out |
| `data/budget_lines.json` | Which budget lines belong to each subject, with question words |
| `lib/reports/money.js` | Finds a figure by subject, stage and year |
| `lib/intent.js` | What the citizen wants, from their words |
| `lib/answer/citizen.js` | Answers about money, audits, schemes, words and pages, with no AI |
| `data/terms.json` | Words from reports, explained |
| `data/needs.json` | Schemes by need. Each has a quote that must be on an official page |
| `lib/reports/view.js` | The seven parts of a report, for every paper we hold |
| `data/explanations.json` | What single reports say. Dropped when the paper changes |

`GET /api/reports` lists every report and what cannot be collected. `GET /api/reports?id=...&language=te&district=Guntur` explains one. On the website: `/#reports` and `/#reports/<id>`.

A new sort of table needs a reader in `figures.js` and a test with its real text. Until then the report is still listed and explained, without figures.

## 6. Add a department

No code changes:

1. `data/departments.json`: `code`, `name`, `name_te`, `handles`. Check the code against the official list first: `node scripts/checkDepartments.mts`.
2. `data/routing.json`: its words in English, Telugu and Hindi, and its website.
3. `data/watchlist.json`: at least one source, or a `manual` one with a reason.
4. `data/budget_lines.json`: its lines in the budget, its name and question words.
5. `data/boundaries.json`, only if it shares a subject with another department.
6. `npm run check`. It names anything missing.

## 7. Measure

```bash
npm run eval
```

Code alone, no credits. Add `-- --misses` to see each miss. With the real AI (spends credits):

```bash
node --env-file=.env.local scripts/evalLive.mjs 35
```

`test/cases/personas.json` comes from `big.md` (`node scripts/casesFromSpec.mjs ../big.md`). `realistic.json` and `realistic2.json` were written by hand. Both have now been used for tuning, so write a new set before quoting a new score.
