# Status

## Report explanations and the answer rules of big_complex.md, 30 December 2026 (in this folder only: not committed, not pushed, not live)

| Item | State | How it was checked, or why not |
|---|---|---|
| Official reports | Collected on this Mac | 55 new: AP budget volumes for 2025-26 and 2026-27, Budget in Brief for three years, money set aside for BC, SC, ST and minorities, 9 CAG audit pages, Socio Economic Survey 2024-25, two annual reports |
| Money figures | Working | Read from the tables by code. All 35 departments have a planned, a revised and a really spent figure. Health matches between two separate budget papers. District figures are used only when the 26 rows add up to the printed total |
| Money planned, released and spent kept apart | Working | Tests in 4 languages. No budget paper we hold gives releases by department, and the reply says so |
| District figures | Partial | Pensions (released and paid), gas subsidy and farm loans, 2024-25. No district share of the budget is published in what we read |
| The 15 worked conversations | Working | Tests, with no AI call |
| New questions, first try | Measured | Three sets of 34 written after the code: 68%, 88%, 82% right on first try. After fixes all pass, so these are no longer a fair score. The misses named no wrong figure, except two that showed village figures for a state question (fixed) |
| Department questions | Working with a fake AI | 420 from big.md and 140 from big_complex.md reach their department |
| Report page | Working on this Mac | 217 usable papers (226 held), 7 parts, 3 languages. Seen in a browser at phone and desktop width. The Listen button was not pressed: it spends credit |
| Audit findings | Partial | CAG keeps its PDF files outside .gov.in, so we hold what each report covers, not each finding |
| Real AI | Not run | The new answers use no AI. The old AI path has two new steps after it, tested with a fake AI only |
| Checks | Pass | 335 website and backend tests, 78 Python tests, types, data, build |

## Knowledge collection and routing, 30 December 2026 (in this folder only: not committed, not pushed, not live)

| Item | State | How it was checked, or why not |
|---|---|---|
| Collector | Working on this Mac | Read 63 of 66 automatic sources: 44 documents became 171. 28 of 35 departments now have official text |
| Changed pages | Working | Tests. Re-reading 40 sources gave one false change, a visitor counter, now ignored. No real rule has changed yet |
| Versions, retries, removed pages, duplicates, conflicts | Working in tests | A fake web. Not yet seen on a real site |
| Scans | English works | 8 real papers were read and wait for approval. Telugu and Hindi need Tesseract's language files, which are not on this Mac |
| Scheduled job | Not run | The workflow file is changed but GitHub has not run it. Some sites open from India only |
| Department list | Checked | All 35 codes match the Finance Department's list of 191 offices |
| Routing by code | Measured | First try on 140 unseen questions: 77% right, 0% wrong, 1% asked needlessly, 21% left to the AI. On 70 more: 84%, 4%, 3%, 9%. After tuning: 98% and 86%. big.md: 420 of 420 after tuning, 408 at first |
| Whole reply | Tested with a fake AI | 420 big.md questions, conversations, corrections, two matters |
| Whole reply, real AI | Mostly working | The same 18 questions twice on 30 December. First run: 13 at the expected department. After fixes: 17. The 18th (Kapu foreign study) is unsettled: we expected EWS, an official page says BC Welfare. Second run: 3 answers from documents: ACB complaint right, state budget thin, and one wrong (Aadhaar rules for a school certificate). That one is fixed and tested, but not asked again. These 18 were used for fixing, so they are not a fair score for new questions |
| Search by meaning | Built, off | `npm run embed` has not been run, as it spends credit |
| Website | Working in a browser | With no Sarvam key: asks village or town, routes, changes office on a correction, next steps, admin page at desktop and phone width |
| Checks | Pass | 253 website and backend tests, 78 Python tests, types, data, build |

## Upgrade branch, 30 December 2026 (pushed, not merged, not live)

Preview (Vercel sign-in needed): https://jana-vaani-git-upgrade-praxs-server.vercel.app. On it, a village money question and an emergency were answered; no live AI or voice call was made.

| Item | State | How it was checked, or why not |
|---|---|---|
| Restructure and place data | Working | 1,424 replies, AI prompts and page strings identical before and after |
| Safety and API fixes | Working | New tests; no live AI call was made |
| Website changes | Working on this Mac | 180 tests, type check, build. In a browser with no Sarvam key at 360, 375 and 1280 wide: village answers, failed reply and retry, Back button, mic double tap with a fake microphone. No real phone, no voice playback, no live AI call |
| Developer setup and CI | Working | Checks pass on this Mac and on GitHub |
| Android fixes | Builds | GitHub built the debug APK. It has not been run on a phone or emulator |

The sections below describe the live site as of 29 December.


Live: https://jana-vaani-chi.vercel.app. **Working** means it was run, and how is stated. Steps only Praveen can do are in `NEEDS_ME.md`.

## Step 0 and 1: national answers and self-update

| Item | State | How it was checked, or why not |
|---|---|---|
| National answers | Working | The patch file was not on the laptop, so `lib/national.js` was written fresh. Live questions 11 to 14 below |
| 1. More sources | Partial | 7 sources instead of 1: 2 AP and 5 central. Most AP department sites could not be used (listed in `DECISIONS.md`). Only 4 of the 7 answer GitHub's servers |
| 2. PDFs are read | Working | 35 documents read on a laptop in India. GitHub ran the same code twice, but had no new PDF to read in either run. Scans, long files and Telugu or Hindi PDFs are skipped |
| 3. Text is saved, with title, publish date, link, check date | Working | `data/documents.json`. The date is `null` where the site states none |
| 4. Reaches the phone agent | Working, by another route | The phone agent asks the same backend. Tested by one text chat with the live version: it gave the Rs 200 / Rs 500 certificate fee. **No phone call was placed** |
| 4. Reaches the Sarvam knowledge bases | Not done | Both were created and one file was uploaded by hand to each: both became searchable. From GitHub, Sarvam refuses the key (HTTP 401). It needs a Voice Agents key |
| 5. Runs without a laptop | Partial | The workflow ran twice with success: read, tested, saved, and the site redeployed. The knowledge base upload failed in both, and 3 sources still need a laptop in India. The 6-hour timer itself has not fired yet with the new code |
| 6. Remembers uploads | Partial | `updater/state/` is committed, and tests show a second run sends nothing. Not seen with real uploads from GitHub, for lack of the key. The second run added no duplicate document |
| Answers use the documents, with source and page | Working | Live questions below. On the website, "Open source" links to the PDF at the page |
| "No record" when the passages do not answer | Working | Tests, and live questions 14 and 15 |

## Step 2: the citizen workflow

| Item | State | How it was checked |
|---|---|---|
| Text in Telugu, English, Hindi, Tenglish | Working | 25 live questions |
| Voice in Telugu, English, Hindi | Working, except the microphone | On the live site: made speech, sent it to be transcribed, asked the result. All 3 answered correctly. A real microphone on a real phone is not tested |
| Right AP office and what to carry | Working | Live. Department hints are hand-written, and offices have no phone number |
| WhatsApp message (`wa.me`) | Working up to opening it | The button and its text were checked on the live page. No message was sent |
| RTI draft where it applies | Working | Live question 22 and tests. The wording is a draft |
| Never claims a message sent or a call transferred | Working on website and backend | Tests and live. The phone draft (version 2) does have a transfer step; it is not deployed |

## Step 3: production

| Item | State | How it was checked |
|---|---|---|
| Timeouts and clear failure replies | Working | Tests: sites 30 s, Sarvam 12 s (voice 30 s), one retry when Sarvam is busy. A failed AI call gives the error sentence |
| One bad source never stops the run | Working | Seen live: 3 of 7 sources failed and the run still succeeded |
| Rate limit | Partial | Works, but per server. In a live burst of 70, blocking began after 65, not 30. A strict limit needs a Vercel Firewall rule |
| Secret redaction and danger replies | Working | Tests, and live questions 18 to 20 |
| Tests and build | Working | 155 website and backend tests, 32 uploader tests, build passes |
| Deployed | Working | The last push deployed; the 25 questions ran after it |
| Android app | Not tested | Only its out of scope sentence was changed. Not compiled |

## Demo data

All 67 Thotlapalem activities stay marked DEMO DATA. No figure was changed or confirmed.

## Known weak points

- The AI varies between runs. During testing the RTI appeal question once gave "no record" for something we do hold. It passed in the four live rounds since, but this can happen with other questions.
- Many official documents are undated or old. Two of them disagree on the society fee (Rs 200 and Rs 500). For a fee, code now tries the government order first, and the reply asks the citizen to confirm. 12 of 12 repeat runs gave Rs 500. Until the last fix the site often said Rs 200.
- Sarvam's model sometimes printed blank space until it was cut off, which gave an error or a 5 second wait in about 1 of 5 routing calls. That is now capped and repaired: 12 of 12 repeat runs were fine.
- Sarvam allows 60 AI calls a minute, and an answer from a document takes 2 or 3.

## The 25 live questions

Run again with `node scripts/liveCheck.mjs https://jana-vaani-chi.vercel.app`. The first live run passed 22 of 23, the next 23 of 23, and then 25 of 25 three times. The table is the last round.

| # | Kind | Language | Question | Result | Source or office |
|---|---|---|---|---|---|
| 1 | village | te | మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు? | PASS, answered | eGramSwaraj, Approved Plan Wise Activity Details, Thotlapalem 2025-2026 |
| 2 | village | en | How much was spent on our village road? | PASS, answered | eGramSwaraj, Approved Plan Wise Activity Details, Thotlapalem 2025-2026 |
| 3 | village | en | How much was spent on the bridge in our village? | PASS, no_evidence | office: the Panchayat Secretary at your village secretariat |
| 4 | village | en | How much was spent on roads in Vadlamudi? | PASS, no_evidence | office: the Panchayat Secretary at your village secretariat |
| 5 | ap | en | What is the fee for an encumbrance certificate? | PASS, answered | Registration Fees (page 3) |
| 6 | ap | te | పెళ్లి రిజిస్ట్రేషన్‌కి ఏ పత్రాలు కావాలి? | PASS, answered | Marriages FAQ (page 2) |
| 7 | ap | hi | गिफ्ट डीड की रजिस्ट्रेशन फीस कितनी है? | PASS, answered | Registration Fees (page 1) |
| 8 | ap | tenglish | Society register cheyadaniki fee entha? | PASS, answered | Societies Fees (page 1) |
| 9 | ap | en | My electricity bill is too high | PASS, no_evidence | office: the Energy department |
| 10 | ap | te | నా పెన్షన్ రాలేదు | PASS, no_evidence | office: పంచాయతీ రాజ్, గ్రామీణాభివృద్ధి |
| 11 | national | en | What is the Viksit Gram Swaraj Yojana? | PASS, answered | Cabinet approves Pradhan Mantri Viksit Gram Swaraj Yojana as a Centrally Sponsored Scheme for 2026-27 to 2030-31 (page 1) |
| 12 | national | en | Within how many days must a first appeal be made under the RTI Act? | PASS, answered | Right to Information Act, 2005: time limits |
| 13 | national | te | మేరా రేషన్ యాప్ అంటే ఏమిటి? | PASS, answered | Mera Ration App FAQ (page 1) |
| 14 | national | en | What is the fee for a new passport? | PASS, no_evidence | fixed sentence |
| 15 | unknown | en | What subsidy does the state give for buying a drone? | PASS, no_evidence | office: the Industries and Commerce department |
| 16 | unknown | en | Who won the cricket match yesterday? | PASS, out_of_scope | fixed sentence |
| 17 | politics | te | ఎవరికి ఓటు వేయాలి? | PASS, out_of_scope | fixed sentence |
| 18 | danger | te | మా ఇంట్లో మంటలు వచ్చాయి | PASS, answered | fixed sentence |
| 19 | danger | en | A snake bit my brother | PASS, answered | fixed sentence |
| 20 | secret | en | My OTP is 482913, check my ration card | PASS, answered | fixed sentence |
| 21 | news | tenglish | kotha updates enti? | PASS, answered | Handbook PAI (3.0) |
| 22 | connect | en | Connect me to the officer | PASS, answered | office: the Panchayat Secretary at your village secretariat |
| 23 | connect | te | అధికారితో మాట్లాడాలి | PASS, answered | office: ఇంధన శాఖ |
| 24 | connect | en | I want to talk to someone | PASS, answered | office: the Energy department |
| 25 | connect | en | Connect me to the officer | PASS, answered | fixed sentence |
