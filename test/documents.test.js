import { test } from 'node:test';
import assert from 'node:assert/strict';
import askRoute from '../api/ask.js';
import { answer } from '../lib/ask.js';
import { allDocuments, buildIndex, feeOrders, findPassages, passageWith, sourceOf, terms } from '../lib/documents.js';
import * as C from '../lib/constants.js';
import { NO_NATIONAL_RECORD } from '../lib/national.js';
import { districtsIn } from '../lib/router/area.js';
import { fakeSarvam, pick, post } from './helpers.js';
import { parseJson, wordNumbers } from '../lib/text.js';

const FEES = allDocuments.find((d) => d.title === 'Registration Fees');
const CABINET = allDocuments.find((d) => d.title.startsWith('Cabinet approves Pradhan Mantri Viksit'));
const none = { recordIds: [], issueType: 'other' };
const fee = pick({ ...none, departmentCode: 'REV', searchWords: 'encumbrance certificate fee' });
const said = (over) => JSON.stringify({ answered: true, quote: 'upto 30 years - Rs.200/- per certificate', reply: 'An encumbrance certificate up to 30 years costs Rs 200.', ...over });
const ask = (question, language = 'en', over = {}) => answer({ question, language, history: [], ...over });

test('the saved documents name a source, a check date and real pages, and list no people', () => {
  assert.ok(allDocuments.length >= 10);
  assert.equal(new Set(allDocuments.map((d) => d.id)).size, allDocuments.length);
  for (const d of allDocuments) {
    assert.match(d.url, /^https:\/\/[^/]+\.(gov|nic)\.in\//, d.title);
    assert.match(d.checkedOn, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(d.publishedOn === null || /^\d{4}-\d{2}-\d{2}$/.test(d.publishedOn));
    assert.ok(['ap', 'national'].includes(d.kb));
    assert.ok(d.pages.length && d.pages.every((p) => p.page > 0 && p.text));
    // A total in rupees has ten digits too, so tables of districts are left out of this check.
    assert.doesNotMatch(d.pages.filter((p) => districtsIn(p.text) < 10).map((p) => p.text).join('\n'), /(?<!\d)[6-9]\d{9}(?!\d)/, `mobile number in ${d.title}`);
  }
});

test('search finds the page that holds the answer, and nothing for an unknown subject', () => {
  assert.ok(findPassages('encumbrance certificate fee').some((p) => p.doc === FEES && p.page === 3));
  assert.ok(findPassages('registration fee gift').some((p) => p.doc === FEES && p.page === 1));
  assert.deepEqual(findPassages('zebra crossing helicopter'), []);
  assert.deepEqual(findPassages(''), []);
});

test('a long page is cut into passages that lose no line', () => {
  const lines = Array.from({ length: 80 }, (_, i) => `line${i} about widgets and gadgets`);
  const { passages } = buildIndex([{ title: 'T', pages: [{ page: 4, text: lines.join('\n') }] }]);
  assert.ok(passages.length > 1);
  for (const line of lines) assert.ok(passages.some((p) => p.text.includes(line)), line);
  assert.ok(passages.every((p) => p.page === 4));
});

test('a quote must really be in a passage', () => {
  const passages = findPassages('encumbrance certificate fee');
  assert.equal(passageWith('UPTO 30 years – Rs. 200/- per certificate', passages).page, 3);
  assert.equal(passageWith('upto 30 years - Rs.900/- per certificate', passages), undefined);
  assert.equal(passageWith('200', passages), undefined);
  const page = (id, text) => ({ doc: { id }, page: 1, text });
  assert.equal(passageWith('Ans:- Rs.200/-', [page('a', 'Ans:- Rs.200/-'), page('b', 'other')]).doc.id, 'a');
  assert.equal(passageWith('Ans:- Rs.200/-', [page('a', 'Ans:- Rs.200/-'), page('b', 'Ans:- Rs.200/-')]), undefined);
  assert.equal(passageWith('Form A in duplicate, Wedding card', [page('a', 'o Form A in duplicate\no Wedding card')]).doc.id, 'a');
});

test('a document answer names the page, the office and what to carry, and warns when undated', async () => {
  const calls = fakeSarvam(fee, said());
  const r = await ask('What is the fee for an encumbrance certificate?');
  assert.equal(calls.length, 2);
  assert.equal(r.status, 'answered');
  assert.equal(r.reply, `An encumbrance certificate up to 30 years costs Rs 200. ${C.CHECK_FIRST.en} The office for this is the Revenue department.`);
  assert.deepEqual(r.sources, [sourceOf({ doc: FEES, page: 3 })]);
  assert.match(r.sources[0].title, /\(page 3\)$/);
  assert.match(r.sources[0].url, /RegistrationFees\.pdf#page=3$/);
  assert.equal(r.office.carry.length, 1);
  assert.match(r.shareText, /Source: https:\/\/registration\.ap\.gov\.in\//);
  assert.deepEqual(Object.keys(r), ['status', 'reply', 'amounts', 'sources', 'office', 'shareText', 'lastUpdated', 'decision']);
});

test('a number or quote that is not in the document is refused, then there is no record', async () => {
  const wrong = [said({ reply: 'It costs Rs 250.' }), said({ quote: 'the fee is two hundred and fifty rupees' })];
  const calls = fakeSarvam(fee, ...wrong, ...wrong); // the fee order twice, then every passage twice
  const r = await ask('What is the fee for an encumbrance certificate?');
  assert.equal(calls.length, 5);
  assert.equal(r.status, 'no_evidence');
  assert.deepEqual(r.sources, []);
  assert.doesNotMatch(r.reply, /250/);
  assert.match(r.reply, /I do not have a record/);
});

test('when the passages do not answer it says there is no record', async () => {
  for (const replies of [[said({ answered: false, quote: '', reply: '' })], ['not json', 'not json']]) {
    fakeSarvam(fee, ...replies, ...replies);
    const r = await ask('What is the fee for an encumbrance certificate?');
    assert.equal(r.status, 'no_evidence');
    assert.match(r.reply, /Revenue/);
  }
});

test('a failed AI call is an error, never "no record"', async () => {
  fakeSarvam(fee, new Response('', { status: 503 }));
  const r = await (await post(askRoute, { question: 'What is the fee for an encumbrance certificate?', language: 'en' })).json();
  assert.deepEqual([r.status, r.reply, r.sources], ['error', C.ERROR.en, []]);
});

test('when Sarvam is busy it tries one more time', async () => {
  const calls = fakeSarvam(new Response('', { status: 429 }), fee, said());
  assert.equal((await ask('What is the fee for an encumbrance certificate?')).status, 'answered');
  assert.equal(calls.length, 3);
});

test('a dated document gets no date warning, and beats the release that only holds its title', async () => {
  const release = 'release-855ae56b5d';
  fakeSarvam(
    pick({ ...none, level: 'national', departmentCode: 'PRR', recordIds: [release], searchWords: 'Viksit Gram Swaraj Yojana approved cabinet' }),
    JSON.stringify({ answered: true, quote: 'has approved a Centrally Sponsored Scheme', reply: 'The Union Cabinet has approved it as a centrally sponsored scheme.' }),
  );
  const r = await ask('What is Viksit Gram Swaraj Yojana?');
  assert.equal(r.status, 'answered');
  assert.equal(r.sources[0].issuer, 'panchayat.gov.in');
  assert.ok(r.sources[0].title.startsWith(CABINET.title));
  assert.ok(!r.reply.includes(C.CHECK_FIRST.en));
});

test('a national matter with no record is not guessed, and only an AP department is named', async () => {
  fakeSarvam(pick({ ...none, level: 'national', searchWords: 'zebra helicopter' }));
  const alone = await ask('Zebra scheme?', 'te');
  assert.deepEqual([alone.status, alone.reply, alone.office, alone.shareText], ['no_evidence', NO_NATIONAL_RECORD.te, null, null]);
  fakeSarvam(pick({ ...none, level: 'national', departmentCode: 'AGC', searchWords: '' }));
  const routed = await ask('PM Kisan money not received');
  assert.equal(routed.status, 'no_evidence');
  assert.match(routed.reply, /central government matter.*In Andhra Pradesh, the department for this is Agriculture/);
  assert.match(routed.office.name, /Agriculture/);
});

test('the phone gets the document answer with no share text', async () => {
  fakeSarvam(fee, said());
  const r = await ask('EC fee?', 'en', { channel: 'phone' });
  assert.equal(r.status, 'answered');
  assert.equal(r.shareText, null);
  assert.doesNotMatch(r.reply, /WhatsApp|link/i);
});

test('a missing comma from the model is repaired, and a broken selection is asked again', async () => {
  assert.deepEqual(parseJson('{"a": true\n "b": "x" "c": [1] "d": "he said \\"hi\\""}'), { a: true, b: 'x', c: [1], d: 'he said "hi"' });
  assert.deepEqual(parseJson('{"a": "x",\n "b": false\n \n   \n'), { a: 'x', b: false });
  assert.throws(() => parseJson('{"a": "cut in the mid'));
  assert.throws(() => parseJson('sorry'));
  const calls = fakeSarvam('sorry', pick({ ...none, departmentCode: 'ENE' }));
  assert.equal((await ask('transformer?')).status, 'no_evidence');
  assert.equal(calls.length, 2);
});

test("a person's own trouble is routed, never answered from a document that shares a word", async () => {
  const calls = fakeSarvam(pick({ ...none, departmentCode: 'PRR', searchWords: 'stamp duty pension' }));
  const r = await ask('నా వృద్ధాప్య పెన్షన్ రాలేదు', 'te');
  assert.equal(calls.length, 0, 'code settles it');
  assert.equal(r.status, 'no_evidence');
});

test('latest news stays with the releases', async () => {
  const ids = ['release-450d1b98bf', 'release-a3c76890c2'];
  const calls = fakeSarvam(pick({ recordIds: ids, searchWords: 'latest guidelines RTI' }), 'Handbook PAI (3.0).');
  const r = await ask('kotha updates enti?', 'tenglish');
  assert.equal(calls.length, 2);
  assert.equal(r.sources.length, 2);
});

test('an answer from an old document names its year', async () => {
  fakeSarvam(
    pick({ ...none, departmentCode: 'GWS', searchWords: 'meeseva encumbrance certificate below 30 years' }),
    JSON.stringify({ answered: true, quote: allDocuments.find((d) => d.title === 'Meeseva Citizen Charter').pages[7].text.split('\n')[1], reply: 'See the MeeSeva charter.' }),
  );
  const r = await ask('EC in MeeSeva?');
  assert.match(r.reply, /This document is from 2018/);
});

test('numbers an Act writes as words count as given', () => {
  assert.deepEqual(wordNumbers('within thirty days, or forty-five days, or twenty one years; not everyone'), ['30', '45', '21']);
});

test('for a fee the government order is tried first and alone, then the other documents', async () => {
  const query = 'society registration fee';
  const orders = feeOrders(query);
  assert.deepEqual([...new Set(orders.map((p) => p.doc.title))], ['Societies Fees']);
  assert.deepEqual(feeOrders('society members needed'), []);

  const society = pick({ ...none, departmentCode: 'REV', searchWords: query });
  let calls = fakeSarvam(society, said({ quote: 'a) For Registration of a Society Rs. 500-00', reply: 'The fee is Rs. 500.' }));
  assert.match((await ask('Society fee?')).reply, /Rs\. 500/);
  assert.doesNotMatch(calls[1].body.messages[1].content, /Rs\.200/);

  calls = fakeSarvam(society, said({ answered: false, quote: '', reply: '' }), said({ quote: 'Q8. What is the fee for registration of Society? Ans:- Rs.200/-', reply: 'The fee is Rs.200.' }));
  assert.equal((await ask('Society fee?')).status, 'answered');
  assert.equal(calls.length, 3);
});

test('singular and plural words match in the search', () => {
  for (const [one, many] of [['fee', 'fees'], ['society', 'societies'], ['certificate', 'certificates'], ['registration', 'registrations'], ['charge', 'charges']]) {
    assert.deepEqual(terms(one), terms(many), one);
  }
});
