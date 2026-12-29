# Needs Praveen

Nothing here stops the website from working. Never paste a key into chat or commit it.

## 0. The `upgrade` branch

It is not live. To try it first: `git checkout upgrade`, then `npm run dev`. To put it live, merge it into `main` and push.

Have someone read the new Telugu and Hindi labels in `src/lib/copy.ts` (from `card:` to `reload:` in each language).

## 1. Voice Agents key, so GitHub can fill the Sarvam knowledge bases (about 3 minutes)

The key in `.env.local` works for answers and voice. The knowledge base API refuses it ("Invalid API key format"): it needs a different key.

1. Open the Sarvam **Voice Agents** dashboard (where the agent is), then **Settings → API Key**, and create a key.
2. GitHub → `praxshannu/jana-vaani` → **Settings → Secrets and variables → Actions → New repository secret**.
3. Name: `SARVAM_AGENTS_API_KEY`. Paste the key as the value.
4. Run it and check that the step "Upload new text" has no error:

```bash
gh workflow run update.yml
```

The org, workspace and knowledge base IDs are already set as repository variables.

## 2. Three sites that GitHub cannot reach

`registration.ap.gov.in`, `rti.dopt.gov.in` and `doe.gov.in` open from India but not from GitHub's servers. Their 29 documents are already saved. To refresh them, run this on a laptop in India (once a week is enough):

```bash
npm run update && npm test && git add data && git commit -m "Update documents from India" && git push
```

## 3. Phone agent: one test call

Version 2 is committed and deployed to +91 79658 65447 (30 December). Call it for under a minute from a phone other than +91 62814 76340, and check that the transfer reaches that number. No phone call has been placed by Claude.


## 4. Knowledge base: things to decide or check

- **Allow CAG's file server?** Its audit PDFs are on `d1jmc0u14z2tmp.cloudfront.net`, linked from cag.gov.in. The PRD allows only `.gov.in` and `.nic.in`. Without them we cannot explain single audit findings.
- **Have someone read** the new Telugu and Hindi: `lib/answer/citizenWords.js`, `lib/reports/viewWords.js`, `data/terms.json`, `data/needs.json`, `data/explanations.json`, `data/budget_lines.json`, and `reportsTitle` to `whichOffice` in `src/lib/copy.ts`.
- **Write explanations for more reports** (spends credit, 1 or 2 AI calls each): `npm run explain -- --count` shows how many wait, `npm run explain -- 10` does ten.
- **Approve or reject the 8 scanned papers**: `npm run review`, read each against its PDF. Until then they are not used.
- **Allow official sites outside `.gov.in`?** The two power companies, Transport, APIIC and Social Welfare publish useful papers, but the PRD rules them out.
- **Turn on search by meaning** (about ₹1 of credit, once): `npm run embed`. Not run yet.
- **Try new questions with the real AI**, mainly ones a document should answer (fees, papers, eligibility): `node --env-file=.env.local scripts/liveCheck.mjs local` asks 25 of them.
- **Which department handles Kapu schemes?** EWS or BC Welfare.
- **Have someone read** the new Telugu and Hindi sentences: `lib/constants.js` from `BECAUSE` down, and the questions in `data/boundaries.json`.

## 5. Checks only a person can do

- Read the new Telugu and Hindi sentences: `lib/constants.js` (from `CHECK_FIRST` down), `lib/national.js`, `lib/rti.js`, `carryIn` in `lib/departments.js`.
- Confirm the planned village figures against eGramSwaraj. Until then they stay marked DEMO DATA.
- Call the offices before adding any phone number.
- Try the microphone on a real phone.
- The Android app now points at the live site and its build is fixed, and GitHub builds it, but nobody has run it. Download the APK from GitHub (Actions → Android app → latest run → Artifacts) and try it on a phone.

## 6. The file I could not find

`~/Downloads/jana-vaani-national.patch` is not on this laptop, so I wrote `lib/national.js` myself. If you have the patch, compare it before applying: both change the same files.
