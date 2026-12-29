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

## 3. Phone agent: your decision

The live agent (version 1) already answers from the new documents, because it asks the same backend. The draft (version 2) is **not** committed or deployed. Before you do that:

1. The transfer number in the draft is `+91 628147634`: that is 9 digits, so a transfer will fail. Enter the full 10 digits.
2. In the tool `ask_jana_vaani`, add a body field `channel` with the fixed value `phone`. Callers then get the short reply.
3. In the prompt, change "The records cover Thotlapalem Gram Panchayat and the right to information" to also name Andhra Pradesh registration fees and services, and central schemes.
4. Commit, deploy, and make one call under a minute from your own phone. I placed no call.

## 4. Checks only a person can do

- Read the new Telugu and Hindi sentences: `lib/constants.js` (from `CHECK_FIRST` down), `lib/national.js`, `lib/rti.js`, `carryIn` in `lib/departments.js`.
- Confirm the planned village figures against eGramSwaraj. Until then they stay marked DEMO DATA.
- Call the offices before adding any phone number.
- Try the microphone on a real phone.
- The Android app now points at the live site and its build is fixed, but nobody has run it. Build it on GitHub (Actions → Android app) and try the APK on a phone.

## 5. The file I could not find

`~/Downloads/jana-vaani-national.patch` is not on this laptop, so I wrote `lib/national.js` myself. If you have the patch, compare it before applying: both change the same files.
