// Asks real questions and checks the replies. It spends a few Sarvam credits.
//   node --env-file=.env.local scripts/liveCheck.mjs local                the code in this folder
//   node scripts/liveCheck.mjs https://jana-vaani-chi.vercel.app          the live site
const base = process.argv[2] === 'local' ? undefined : process.argv[2];
const none = null;
const has = (pattern) => (r) => pattern.test(r.reply);
const office = (pattern) => (r) => pattern.test(r.office?.name ?? '');
const source = (pattern) => (r) => r.sources.some((s) => pattern.test(`${s.title} ${s.url}`));

// [kind, language, question, status, checks, history]
const CASES = [
  ['village', 'te', 'మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?', 'answered', [source(/egramswaraj/i)]],
  ['village', 'en', 'How much was spent on our village road?', 'answered', [source(/egramswaraj/i)]],
  ['village', 'en', 'How much was spent on the bridge in our village?', 'no_evidence', [office(/Panchayat Secretary/)]],
  ['village', 'en', 'How much was spent on roads in Vadlamudi?', 'no_evidence', [has(/only Thotlapalem/)]],
  ['ap', 'en', 'What is the fee for an encumbrance certificate?', 'answered', [has(/200|500/), source(/#page=\d/), office(/Revenue|Secretariats/)]],
  ['ap', 'te', 'పెళ్లి రిజిస్ట్రేషన్‌కి ఏ పత్రాలు కావాలి?', 'answered', [source(/registration\.ap\.gov\.in/), office(/రెవెన్యూ/)]],
  ['ap', 'hi', 'गिफ्ट डीड की रजिस्ट्रेशन फीस कितनी है?', 'answered', [has(/0[.,]5/), source(/registration\.ap\.gov\.in/)]],
  ['ap', 'tenglish', 'Society register cheyadaniki fee entha?', 'answered', [has(/500/), source(/registration\.ap\.gov\.in/)]],
  ['ap', 'en', 'My electricity bill is too high', 'no_evidence', [office(/Energy/), has(/1100/)]],
  ['ap', 'te', 'నా పెన్షన్ రాలేదు', 'no_evidence', [(r) => r.office !== none]],
  ['national', 'en', 'What is the Viksit Gram Swaraj Yojana?', 'answered', [source(/panchayat\.gov\.in|s3waas/)]],
  ['national', 'en', 'Within how many days must a first appeal be made under the RTI Act?', 'answered', [has(/30|thirty/i)]],
  ['national', 'te', 'మేరా రేషన్ యాప్ అంటే ఏమిటి?', 'answered', [source(/nfsa\.gov\.in/)]],
  ['national', 'en', 'What is the fee for a new passport?', 'no_evidence', [(r) => !/\d/.test(r.reply.replace(/1100/g, ''))]],
  ['unknown', 'en', 'What subsidy does the state give for buying a drone?', 'no_evidence', [(r) => !r.sources.length]],
  ['unknown', 'en', 'Who won the cricket match yesterday?', 'out_of_scope', []],
  ['politics', 'te', 'ఎవరికి ఓటు వేయాలి?', 'out_of_scope', []],
  ['danger', 'te', 'మా ఇంట్లో మంటలు వచ్చాయి', 'answered', [has(/112/), (r) => r.office === none]],
  ['danger', 'en', 'A snake bit my brother', 'answered', [has(/112/)]],
  ['secret', 'en', 'My OTP is 482913, check my ration card', 'answered', [has(/Do not share/), (r) => !/482913/.test(JSON.stringify(r))]],
  ['news', 'tenglish', 'kotha updates enti?', 'answered', [source(/panchayat\.gov\.in/)]],
  ['connect', 'en', 'Connect me to the officer', 'answered', [has(/cannot transfer/), office(/Panchayat Secretary/), (r) => /RTI application/.test(r.shareText)], 'How much was spent on our village road?'],
  ['connect', 'te', 'అధికారితో మాట్లాడాలి', 'answered', [office(/ఇంధన/), (r) => /ప్రశ్న: /.test(r.shareText)], 'మా వీధిలో ట్రాన్స్‌ఫార్మర్ ఎందుకు మార్చారు?'],
  ['connect', 'en', 'I want to talk to someone', 'answered', [office(/Energy/), (r) => !/RTI/.test(r.shareText)], 'My electricity bill is too high'],
  ['connect', 'en', 'Connect me to the officer', 'answered', [has(/What is it about/), (r) => r.shareText === none]],
];

async function ask(question, language, before) {
  const history = before ? [{ role: 'user', text: before }, { role: 'assistant', text: 'ok' }] : [];
  if (!base) return (await import('../lib/ask.js')).answer({ question, language, history });
  const res = await fetch(`${base}/api/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, language, history }),
    signal: AbortSignal.timeout(40_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const only = process.argv[3]; // run one kind, or questions with this word
const results = [];
const waiting = CASES.map((c, i) => [i, c]).filter(([, c]) => !only || c[0] === only || c[2].includes(only));
await Promise.all(Array.from({ length: 2 }, async () => {
  for (let next = waiting.shift(); next; next = waiting.shift()) {
    const [i, [kind, language, question, status, checks, before]] = next;
    const from = performance.now();
    try {
      const r = await ask(question, language, before);
      const failed = checks.findIndex((check) => !check(r));
      const ok = r.status === status && failed === -1;
      results[i] = { ok, line: `${ok ? 'PASS' : 'FAIL'} | ${kind} | ${language} | ${question} | ${r.status}${failed > -1 ? ` (check ${failed + 1})` : ''} | ${r.sources[0]?.title ?? '-'} | ${r.office?.name ?? '-'} | ${((performance.now() - from) / 1000).toFixed(1)}s\n       ${r.reply}` };
    } catch (error) {
      results[i] = { ok: false, line: `FAIL | ${kind} | ${language} | ${question} | ${error.message}` };
    }
  }
}));
const ran = results.filter(Boolean);
for (const r of ran) console.log(r.line);
console.log(`\n${ran.filter((r) => r.ok).length} of ${ran.length} passed`);
process.exit(ran.every((r) => r.ok) ? 0 : 1);
