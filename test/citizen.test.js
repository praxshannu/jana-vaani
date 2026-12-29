// "Required answer and routing behavior" (big_complex.md): the 15 worked conversations and the
// questions a citizen asks about reports. Code answers these, so no AI call is made and none is faked.
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import ask from '../api/ask.js';
import { fakeSarvam, post } from './helpers.js';

// A conversation: each question is sent with the history and memory a real page would send.
async function talk(language, ...questions) {
  const calls = fakeSarvam();
  let history = [];
  let memory;
  let r;
  for (const question of questions) {
    r = await (await post(ask, { question, language, history, memory })).json();
    assert.notEqual(r.status, 'error', question);
    history = [...history, { role: 'user', text: question }, { role: 'assistant', text: r.reply }].slice(-6);
    memory = r.decision.memory;
  }
  assert.equal(calls.length, 0, `code answers: ${questions.at(-1)}`);
  return { r, d: r.decision, text: r.reply };
}
const questionsIn = (text) => (text.match(/\?/g) ?? []).length;
const FALLBACK = /District Panchayat Officer|జిల్లా పంచాయతీ అధికారి|जिला पंचायत अधिकारी/;

// "This year" and "last year" must mean the same on every day the tests run.
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-30T06:00:00Z') });

test('1. how much did my village get: asks which village and which work, once', async () => {
  for (const [language, q] of [['en', 'How much did my village get?'], ['te', 'మా ఊరికి ఎంత డబ్బు వచ్చింది?'], ['hi', 'मेरे गाँव को कितना पैसा मिला?'], ['tenglish', 'Maa ooriki entha dabbu vachindi?']]) {
    const { d, text, r } = await talk(language, q);
    assert.equal(d.mode, 'clarify', q);
    assert.equal(questionsIn(text), 1, text);
    assert.deepEqual([r.office, r.amounts], [null, null]);
    assert.deepEqual(d.missing, ['village', 'scheme or work']);
  }
  const ours = await talk('en', 'How much did my village get?', 'Thotlapalem');
  assert.match(ours.text, /Thotlapalem/);
  assert.ok(ours.r.sources.length, 'then it answers from the village plan');
  const other = await talk('en', 'How much did my village get?', 'Vadlamudi');
  assert.equal(other.r.amounts, null);
  assert.equal(other.d.mode, 'route');
  assert.doesNotMatch(other.text, /₹/, 'never a village figure made from state figures');
});

test('2. sanctioned, where did it go: approval is not payment, and no blame', async () => {
  for (const [language, q, means] of [['en', 'They said ten lakh was sanctioned. Where did it go?', /approved/], ['te', 'పది లక్షలు మంజూరు అన్నారు. ఆ డబ్బు ఎక్కడికి పోయింది?', /ఆమోద/], ['hi', 'दस लाख मंज़ूर हुए थे। पैसा कहाँ गया?', /मंज़ूरी/]]) {
    const { d, text } = await talk(language, q);
    assert.match(text, means);
    assert.equal(d.mode, 'answer_and_route');
    assert.ok(d.missing.includes('release record') && d.missing.includes('spending record'));
    assert.doesNotMatch(text, /stolen|misused|corrupt/i);
    assert.doesNotMatch(text, FALLBACK);
  }
  const { text } = await talk('en', 'They said ten lakh was sanctioned. Where did it go?');
  assert.match(text, /expenditure statement/);
});

test('3. why is my pension stopped: asks which pension, never guesses the reason', async () => {
  for (const [language, q] of [['en', 'Why is my pension stopped?'], ['te', 'నా పెన్షన్ ఎందుకు ఆగిపోయింది?'], ['hi', 'मेरी पेंशन क्यों बंद हो गई?']]) {
    const { d, text } = await talk(language, q);
    assert.equal(d.mode, 'clarify', q);
    assert.equal(questionsIn(text), 1);
  }
  const welfare = await talk('en', 'Why is my pension stopped?', 'The old age pension');
  assert.equal(welfare.d.departmentCode, 'PRR');
  const retired = await talk('en', 'Why is my pension stopped?', 'I retired from a government job');
  assert.equal(retired.d.departmentCode, 'FIN');
  for (const { text } of [welfare, retired]) assert.match(text, /cannot see|own record/i, 'says it cannot see one person\'s record');
  const known = await talk('en', 'Why is my widow pension stopped?');
  assert.equal(known.d.departmentCode, 'PRR', 'the type is said, so nothing is asked');
});

test('4 and 5. a broken road, then "actually it is inside the town"', async () => {
  const first = await talk('en', 'Our road is broken.');
  assert.equal(first.d.mode, 'clarify');
  const { d, text } = await talk('en', 'Our road is broken.', 'Actually it is inside the town.');
  assert.deepEqual([d.mode, d.departmentCode], ['route', 'MAU']);
  assert.match(text, /municipality/);
});

test('6. "did they steal it?": an observation is not proof', async () => {
  for (const [language, q, not] of [['en', 'Audit says money missing. Did they steal it?', /not proof/], ['te', 'ఆడిట్‌లో డబ్బు లేదని ఉంది. దొంగిలించారా?', /రుజువు కాదు/], ['hi', 'ऑडिट कहता है पैसा गायब है। क्या चोरी हुई?', /सबूत नहीं/]]) {
    const { d, text } = await talk(language, q);
    assert.match(text, not);
    assert.equal(questionsIn(text), 1, 'asks which report');
    assert.ok(d.missing.includes('audit report'));
    assert.ok(d.evidence.length, 'shows an official source');
  }
});

test('an audit report that is named: what it covers, the day, the link, and what is not held', async () => {
  const { r, d, text } = await talk('en', 'What does the audit say about Polavaram?');
  assert.match(text, /Report 4 of 2025/);
  assert.match(text, /2026-03-06/);
  assert.match(text, /not proof/);
  assert.match(r.sources[0].url, /cag\.gov\.in/);
  assert.ok(d.uncertainty.some((u) => /findings|full report/i.test(u)));
});

test('7. college scholarship: possible kinds first, no caste assumed', async () => {
  const { d, text } = await talk('en', 'Can my daughter get a college scholarship?');
  assert.ok(['clarify', 'answer_and_route'].includes(d.mode));
  assert.match(text, /BC, SC, ST/);
  assert.equal(questionsIn(text), 1);
  assert.doesNotMatch(text, /you are (?:eligible|not eligible)|she (?:is|will be) eligible/i);
});

test('8. output rose but farmers got less: two different things', async () => {
  for (const [language, q, words] of [['en', 'The report says output rose but my farmers got less.', /price/], ['te', 'ఉత్పత్తి పెరిగిందని రిపోర్ట్ చెబుతోంది, కానీ మా రైతులకు తక్కువ వచ్చింది', /ధర/], ['hi', 'रिपोर्ट कहती है उत्पादन बढ़ा, पर हमारे किसानों को कम मिला', /दाम|कीमत/]]) {
    const { d, text } = await talk(language, q);
    assert.match(text, words);
    assert.equal(d.departmentCode, 'AGC');
    assert.ok(d.evidence.length);
  }
});

test('9 and 10. the meaning of a word: explained, with no office', async () => {
  for (const [language, q, means] of [
    ['en', 'What does sanctioned mean?', /approved/], ['te', 'మంజూరు అంటే ఏమిటి?', /ఆమోద/], ['hi', 'स्वीकृत का मतलब क्या है?', /मंज़ूरी/], ['tenglish', 'Sanctioned ante enti?', /ఆమోద/],
    ['en', 'What does raddle mean?', /weaving flexible sticks/], ['en', 'What does fiscal deficit mean', /loans/], ['en', 'what is utilisation certificate', /does not prove misuse/],
    ['en', 'waht is fiscal defict?', /loans/],
  ]) {
    const { r, d, text } = await talk(language, q);
    assert.match(text, means, q);
    assert.deepEqual([d.mode, r.office, d.departmentCode], ['answer', null, null], q);
  }
  const { d } = await talk('en', 'What is fiscal deficit?');
  assert.match(d.evidence[0].excerpt, /difference between government/, "the government's own definition is the source");
  const context = await talk('en', 'What does raddle mean in "raddle the branches between the posts"?');
  assert.doesNotMatch(context.text, /send me/, 'the sentence settles it, so nothing more is asked');
  const posts = await talk('en', 'What does sanctioned mean in sanctioned posts?');
  assert.match(posts.text, /number of jobs/);
});

test('a question that only starts like a definition is not taken for one', async () => {
  const { text } = await talk('en', 'What is the allocation for health in 2026-27?');
  assert.match(text, /₹19,306 crore/);
});

test('11. dirty water and a wrong bill: two matters, two routes, one question', async () => {
  for (const [language, q] of [['en', 'Water is dirty and my bill is wrong.'], ['te', 'నీళ్ళు మురికిగా వస్తున్నాయి, బిల్లు కూడా తప్పు వచ్చింది'], ['hi', 'पानी गंदा है और मेरा बिल गलत है']]) {
    const { d, text } = await talk(language, q);
    assert.equal(d.intents.length, 2, q);
    assert.deepEqual(d.intents.map((i) => i.subject), ['water quality', 'bill']);
    assert.equal(questionsIn(text), 1);
    assert.equal(d.mode, 'clarify');
  }
  const { text } = await talk('en', 'Water is dirty and my bill is wrong.');
  assert.match(text, /do not drink/i);
});

test('12. "show me the page and explain it in Telugu": the same source, in Telugu', async () => {
  const { r, text } = await talk('en', 'How much was allocated to health this year?', 'Show me the page and explain it in Telugu.');
  assert.match(text, /[\u0c00-\u0c7f]{4}/);
  assert.match(text, /₹19,306/);
  assert.match(r.sources[0].url, /apfinance\.gov\.in.*#page=\d+/);
  const alone = await talk('en', 'Show me the page and explain it in Telugu.');
  assert.equal(alone.d.mode, 'clarify');
  assert.ok(alone.d.missing.includes('report'));
});

test('13. the old order says something different: compares dates, or asks which orders', async () => {
  const { d, text } = await talk('en', 'The old order says something different.');
  assert.equal(d.mode, 'clarify');
  assert.match(text, /later order/);
  assert.equal(questionsIn(text), 1);
  assert.ok(d.missing.includes('order numbers or dates'));
});

test('14. how much did they spend last year: gives the part it knows, then one question', async () => {
  const { d, text } = await talk('en', 'How much did they spend last year?');
  assert.equal(d.mode, 'clarify');
  assert.match(text, /2024-25/);
  assert.equal(questionsIn(text), 1);
  const known = await talk('en', 'How much was allocated to housing?', 'How much did they spend last year?');
  assert.equal(known.d.mode, 'answer');
  assert.match(known.text, /2025-26.*revised estimate/s, 'last year has no final accounts yet, and it says so');
  assert.match(known.text, /2024-25.*₹1,551 crore/s);
});

test('15. "please apply for me": nothing was submitted', async () => {
  for (const [language, q, words] of [['en', 'Please apply for me.', /no application has been submitted/i], ['te', 'నా తరఫున దరఖాస్తు చేయండి', /దరఖాస్తు పంపలేదు/], ['hi', 'मेरे लिए आवेदन कर दीजिए', /आवेदन नहीं भेजा/]]) {
    const { d, text } = await talk(language, q);
    assert.match(text, words);
    assert.equal(d.mode, 'clarify');
  }
});

test('allocated: the year, the whole state, and that it is not spending', async () => {
  for (const [language, q] of [['en', 'How much was allocated to health this year?'], ['te', 'ఆరోగ్యానికి ఈ సంవత్సరం ఎంత కేటాయించారు?'], ['hi', 'इस साल स्वास्थ्य के लिए कितना आवंटित हुआ?'], ['tenglish', 'Health ki ee year entha allocate chesaru?']]) {
    const { r, d, text } = await talk(language, q);
    assert.match(text, /2026-27/, q);
    assert.match(text, /₹19,306/, q);
    assert.deepEqual([d.mode, d.figures[0].stage, r.amounts], ['answer', 'budget', null], 'never put on the planned and spent card of one work');
    assert.match(r.sources[0].title, /page \d+/);
  }
  assert.match((await talk('en', 'How much was allocated to health this year?')).text, /not money already spent/);
});

test('actually spent: the final accounts, and never the budget in their place', async () => {
  const { d, text } = await talk('en', 'How much did Andhra Pradesh actually spend on health?');
  assert.match(text, /2024-25/);
  assert.match(text, /₹14,875 crore/);
  assert.equal(d.figures[0].stage, 'actual');
  const year = await talk('en', 'How much did Andhra Pradesh spend on education in 2024-25?');
  assert.match(year.text, /₹26,600 crore/);
  assert.doesNotMatch(year.text, /Thotlapalem/, 'a question about the state never gets village figures');
  const early = await talk('en', 'How much did the state spend on health in 2026-27?');
  assert.match(early.text, /no final accounts/i);
});

test('released is not allocated and not spent', async () => {
  const { d, text } = await talk('en', 'How much money was released to the housing department?');
  assert.ok(d.missing.includes('release record'));
  assert.match(text, /do not have.*release/i);
  assert.match(text, /₹/, 'and offers the nearest verified figure');
});

test('what changed since last year: budget against budget, for the subject being talked about', async () => {
  const { d, text } = await talk('en', 'How much was allocated to housing?', 'What changed since last year?');
  assert.deepEqual(d.figures.map((f) => [f.stage, f.year]), [['budget', '2025-26'], ['budget', '2026-27']]);
  assert.match(text, /₹6,318 crore.*₹6,357 crore/s);
  assert.match(text, /does not say why/);
  const alone = await talk('en', 'What changed since last year?');
  assert.equal(alone.d.mode, 'clarify');
  assert.match(alone.text, /₹3,22,359 crore.*₹3,32,205 crore/s, 'the whole state first, then one question');
});

test('my district: asks which, then released and paid are separate, and nothing is made up', async () => {
  const first = await talk('en', 'How much money was allocated to my district?');
  assert.equal(first.d.mode, 'clarify');
  assert.ok(first.d.missing.includes('district'));
  const { d, r, text } = await talk('en', 'How much money was allocated to my district?', 'Guntur');
  assert.match(text, /not split by district|no district/i);
  assert.match(text, /released.*₹972 crore/is);
  assert.match(text, /₹965 crore/);
  assert.match(text, /31\.12\.2024/);
  assert.deepEqual(d.figures.slice(0, 2).map((f) => f.stage), ['released', 'paid']);
  assert.ok(r.office, 'and who can give the district split');
  const te = await talk('te', 'గుంటూరు జిల్లాకు ఎంత డబ్బు కేటాయించారు?');
  assert.match(te.text, /₹972/);
  const health = await talk('en', 'How much was allocated for health in Guntur district?');
  assert.match(health.text, /₹19,306 crore/);
  assert.match(health.text, /whole state/);
  assert.match(health.text, /not split by district/i);
});

test('communities: money from all departments, named as such', async () => {
  const { text } = await talk('en', 'How much money for backward classes in the budget?');
  assert.match(text, /₹51,021 crore/);
  assert.match(text, /all departments/);
});

test('which schemes might apply to me: asks what is needed, not who they are', async () => {
  for (const [language, q] of [['en', 'Which schemes might apply to me?'], ['te', 'నాకు ఏ పథకాలు వర్తిస్తాయి?'], ['hi', 'मुझ पर कौन सी योजनाएँ लागू हो सकती हैं?'], ['tenglish', 'Naaku ye schemes vartistayi?']]) {
    const { d, text } = await talk(language, q);
    assert.equal(d.mode, 'clarify', q);
    assert.equal(questionsIn(text), 1);
    assert.doesNotMatch(text, /caste|కులం|जाति|income|ఆదాయం/i);
  }
  const pension = await talk('en', 'Which schemes might apply to me?', 'A pension');
  assert.match(pension.text, /NTR Bharosa/);
  assert.ok(pension.r.sources.length);
  assert.match(pension.text, /only the office can (?:decide|confirm)/i);
  const work = await talk('en', 'Which schemes might apply to me?', 'I am a potter and want to grow my work');
  assert.match(work.text, /PM Vishwakarma/);
});

test('what information is missing: from the report being talked about, or in general', async () => {
  const about = await talk('en', 'How much was allocated to health this year?', 'What information is missing?');
  assert.match(about.text, /final accounts/i);
  assert.match(about.text, /district|village/i);
  const general = await talk('en', 'What information is missing?');
  assert.match(general.text, /Thotlapalem/);
  assert.equal(general.d.mode, 'answer');
});

test('which department should I contact: asks about what, or uses what was said', async () => {
  const alone = await talk('en', 'Which department should I contact?');
  assert.equal(alone.d.mode, 'clarify');
  const { d, r } = await talk('en', 'How much was allocated to health this year?', 'Which department should I contact?');
  assert.equal(d.departmentCode, 'HMF');
  assert.ok(r.office);
});

test('a question asked from an open report is about that report', async () => {
  fakeSarvam();
  const r = await (await post(ask, { question: 'Which department should I contact?', language: 'en', history: [{ role: 'user', text: 'How much was allocated to housing?' }, { role: 'assistant', text: 'x' }], memory: { subject: 'HMF', departmentCode: 'HMF' } })).json();
  assert.equal(r.decision.departmentCode, 'HMF');
});

test('a new subject replaces the old one, and an old year or district is not carried over', async () => {
  const { text, d } = await talk('en', 'How much did the state spend on health in 2024-25?', 'And how much is allocated to irrigation?');
  assert.match(text, /irrigation/);
  assert.deepEqual([...new Set(d.figures.map((f) => f.year))], ['2026-27']);
  const fixed = await talk('en', 'How much was allocated to schools?', 'Sorry, I meant colleges');
  assert.match(fixed.text, /higher education/i);
  assert.match(fixed.text, /₹2,567 crore/);
});

test('every department has its own budget answer in every language', async () => {
  const { readFileSync } = await import('node:fs');
  const { departments } = JSON.parse(readFileSync(new URL('../data/departments.json', import.meta.url), 'utf8'));
  for (const { code, name, name_te } of departments) {
    for (const [language, q] of [['en', `How much was allocated to the ${name} department?`], ['te', `${name_te} కు ఎంత కేటాయించారు?`], ['hi', `${name} विभाग को कितना आवंटित हुआ?`], ['tenglish', `${name} department ki entha allocate chesaru?`]]) {
      const { r, d, text } = await talk(language, q);
      assert.equal(d.intent.department, code, `${q} -> ${text}`);
      assert.match(text, /₹[\d,.]+/, q);
      assert.match(r.sources[0]?.url ?? '', /apfinance\.gov\.in/, q);
    }
  }
});

test('a money question about our own village keeps its village answer', async () => {
  const { text, r } = await talk('en', 'How much was spent on our village road?');
  assert.match(text, /Thotlapalem/);
  assert.match(r.sources[0].url, /egramswaraj/);
  assert.doesNotMatch(text, /crore/);
});

test('the decision can be inspected: intent, evidence, uncertainty and next action', async () => {
  const { d } = await talk('en', 'How much was allocated to health this year?');
  assert.deepEqual([d.intent.goal, d.intent.subject, d.intent.period, d.intent.geography], ['allocation', 'HMF', '2026-27', 'Andhra Pradesh']);
  assert.ok(d.evidence.every((e) => e.id && e.page && e.url && e.excerpt));
  assert.ok(Array.isArray(d.uncertainty) && d.uncertainty.length);
  assert.equal(typeof d.nextAction, 'string');
});

test('no record: says what was looked at, and shows the nearest official papers without calling them an answer', async () => {
  const { pick } = await import('./helpers.js');
  fakeSarvam(pick({ recordIds: [], issueType: 'other', departmentCode: 'WDC', searchWords: 'wheel chair repair disability aids' }), JSON.stringify({ answered: false, quote: '', reply: '' }));
  const r = await (await post(ask, { question: 'Who repairs a wheel chair given by the government?', language: 'en' })).json();
  assert.equal(r.decision.mode, 'route');
  assert.match(r.reply, /none of them answers this/);
  const near = r.decision.nextSteps.filter((s) => /Nearest official paper/.test(s.text));
  assert.ok(near.length >= 1 && near.length <= 2);
  assert.ok(near.every((s) => /\.gov\.in\//.test(s.url)));
  assert.deepEqual(r.sources, [], 'they are not shown as the source of an answer');
});

test('"where is the information to report a power cut" is not a request for a page', async () => {
  const { pick } = await import('./helpers.js');
  fakeSarvam(pick({ recordIds: [], issueType: 'other', departmentCode: 'ENE', searchWords: '' }));
  const r = await (await post(ask, { question: 'Where is the information to report a power cut?', language: 'en' })).json();
  assert.equal(r.decision.departmentCode, 'ENE');
});

test('a district is named in the language of the reply', async () => {
  const { text } = await talk('te', 'గుంటూరు జిల్లాకు ఎంత డబ్బు కేటాయించారు?');
  assert.match(text, /గుంటూరు/);
  assert.doesNotMatch(text, /Guntur/);
});

test('a district or town that is named never gets our village figures', async () => {
  const { text, d } = await talk('en', 'total spent on MGNREGA in Guntur');
  assert.doesNotMatch(text, /Thotlapalem/);
  assert.equal(d.intent.geography, 'Guntur district');
});

test('spelling slips, short forms and Hindi district names', async () => {
  assert.match((await talk('en', 'how mch did govt spnd on helth last year')).text, /₹14,875 crore/);
  assert.match((await talk('en', 'budget for police 2026-27?')).text, /₹9,165 crore/);
  assert.match((await talk('en', 'money for tribal welfare')).text, /₹4,765 crore/);
  assert.match((await talk('hi', 'कुरनूल ज़िले में पेंशन का कितना पैसा जारी हुआ?')).text, /₹906/);
  assert.match((await talk('en', 'funds released for Polavaram this year')).text, /Polavaram.*₹6,106 crore/s);
  assert.match((await talk('te', 'బడ్జెట్ అంటే ఏమిటి?')).text, /ప్రణాళిక/);
  assert.match((await talk('en', 'What is a CAG report?')).text, /Comptroller and Auditor General/);
});

test('no place named: the village figure and the state figure, each with its own name', async () => {
  const { text, r } = await talk('en', 'How much was spent on irrigation?');
  assert.match(text, /Thotlapalem/);
  assert.match(text, /across the whole state/);
  assert.ok(r.sources.some((s) => /egramswaraj/.test(s.url)) && r.sources.some((s) => /apfinance/.test(s.url)));
});

test('a difference between two words is explained with both', async () => {
  const { text } = await talk('en', 'What is the difference between sanctioned and released?');
  assert.match(text, /approved/);
  assert.match(text, /treasury/);
});

test('used, bigger, and loans given in a district', async () => {
  assert.match((await talk('en', 'Was the money for towns fully used in 2024-25?')).text, /₹6,840 crore/);
  assert.match((await talk('en', 'is the skill training budget bigger this year')).text, /2025-26.*2026-27/s);
  assert.match((await talk('en', 'How much crop loan was given in Prakasam district?')).text, /₹8,413 crore.*loan/s);
  assert.match((await talk('en', 'how much was given to Nellore district')).text, /Nellore district/);
});

test('nothing fits: says so and asks what it is about, once, instead of naming any office', async () => {
  const { pick } = await import('./helpers.js');
  const none = pick({ recordIds: [], issueType: 'other', departmentCode: 'none', searchWords: '' });
  fakeSarvam(none, none);
  const first = await (await post(ask, { question: 'Who looks after the old lighthouse keeper?', language: 'en' })).json();
  assert.equal(first.decision.mode, 'clarify');
  assert.equal(first.office, null);
  assert.equal(questionsIn(first.reply), 1);
  const history = [{ role: 'user', text: 'Who looks after the old lighthouse keeper?' }, { role: 'assistant', text: first.reply }];
  const second = await (await post(ask, { question: 'the lighthouse keeper', language: 'en', history })).json();
  assert.equal(second.decision.mode, 'route', 'never the same question twice');
  assert.match(second.reply, /1100/);
});

test('"this audit finding" is explained, then asked about, as we cannot see which one', async () => {
  const { d, text } = await talk('en', 'What does this audit finding mean?');
  assert.equal(d.mode, 'clarify');
  assert.match(text, /not proof/);
  assert.equal((await talk('en', 'What is an audit finding?')).d.mode, 'answer');
});

test('the whole state is said once', async () => {
  const { text } = await talk('en', 'How much was actually spent?');
  assert.equal(text.match(/whole state/g).length, 1);
});
