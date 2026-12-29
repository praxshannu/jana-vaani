// The whole reply: the four modes, evidence, gaps, conflicts, second departments and memory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ask from '../api/ask.js';
import * as C from '../lib/constants.js';
import { conflictWith } from '../lib/answer/conflict.js';
import { pagesToCheck } from '../lib/answer/live.js';
import { allDocuments, heldBack } from '../lib/documents.js';
import { fakeSarvam, pick, post } from './helpers.js';

const send = async (question, language = 'en', extra = {}, ...replies) => {
  const calls = fakeSarvam(...replies);
  const r = await (await post(ask, { question, language, ...extra })).json();
  return { r, d: r.decision, calls };
};
const none = { recordIds: [], issueType: 'other' };
const MODES = ['answer', 'route', 'clarify', 'answer_and_route'];

test('answer: village money from records, with the record as evidence', async () => {
  const { d, calls } = await send('How much was spent on our village road?');
  assert.equal(d.mode, 'answer');
  assert.equal(d.confidence, 'high');
  assert.equal(d.evidence.length, 1);
  assert.match(d.evidence[0].url, /egramswaraj/);
  assert.equal(calls.length, 0);
});

test('clarify: one question, no office and no invented fact', async () => {
  for (const [question, language] of [['The road near my house is broken', 'en'], ['మా వీధి దీపాలు వెలగడం లేదు', 'te'], ['कूड़ा कोई नहीं उठाता', 'hi'], ['Naaku loan kavali', 'tenglish']]) {
    const { r, d, calls } = await send(question, language);
    assert.equal(d.mode, 'clarify', question);
    assert.equal((r.reply.match(/\?/g) ?? []).length, 1, r.reply);
    assert.deepEqual([r.office, r.sources, r.amounts, d.departmentCode], [null, [], null, null]);
    assert.equal(d.missing.length, 1);
    assert.equal(calls.length, 0);
  }
});

test('the reply to that question routes, with the reason and the next step', async () => {
  const first = await send('The drain near my house is overflowing');
  const history = [{ role: 'user', text: 'The drain near my house is overflowing' }, { role: 'assistant', text: first.r.reply }];
  const town = await send('in a town', 'en', { history, memory: first.d.memory });
  assert.equal(town.d.mode, 'route');
  assert.equal(town.d.departmentCode, 'MAU');
  assert.match(town.r.reply, /In a town or city, the municipality handles this\. .*Municipal Administration/);
  assert.match(town.r.shareText, /Question: The drain near my house is overflowing/);
  assert.ok(town.d.nextSteps.some((s) => s.url === 'https://cdma.ap.gov.in/'));
  const village = await send('village', 'en', { history });
  assert.equal(village.d.departmentCode, 'PRR');
  assert.match(village.r.office.name, /Panchayat Secretary/);
});

test('new information changes the office, and the reply says so', async () => {
  const history = [{ role: 'user', text: 'Garbage is not collected in our village' }, { role: 'assistant', text: 'Please contact the Panchayat Secretary at your village secretariat.' }];
  const { r, d } = await send('Sorry, I live in the town, not the village', 'en', { history });
  assert.equal(d.departmentCode, 'MAU');
  assert.equal(d.changedFrom, 'PRR');
  assert.ok(r.reply.startsWith(C.CHANGED.en));
  assert.doesNotMatch(r.reply, /transferred|submitted|registered your/i);
});

test('asked once and still unclear: both offices, never the same question again', async () => {
  const history = [{ role: 'user', text: 'The road near my house is broken' }, { role: 'assistant', text: 'Is this in a village, or in a town or city?' }];
  const { r, d } = await send('The road is broken near my house I said', 'en', { history });
  assert.equal(d.mode, 'route');
  assert.equal(d.confidence, 'low');
  assert.deepEqual([d.departmentCode, ...d.secondary], ['PRR', 'MAU']);
  assert.match(r.reply, /Panchayat Raj.*Municipal/);
});

test('"current" as in "current rules" is not about electricity', async () => {
  const { r } = await send('Where can I verify the current official guidance to ask about a port project?', 'en', {}, pick({ ...none, departmentCode: 'IID' }));
  assert.doesNotMatch(r.reply, /Thotlapalem|electri/i);
});

test('a town never gets our village figures', async () => {
  const { r } = await send('Road in Guntur city is full of potholes, whom to contact?');
  assert.equal(r.amounts, null);
  assert.deepEqual(r.sources, []);
  assert.doesNotMatch(r.reply, /Thotlapalem/);
});

// These two use real saved pages. When an office changes the page they step aside, so a good update is not blocked.
test('answer and route: a document answer keeps its page, dates, version and excerpt', async (t) => {
  const doc = allDocuments.find((d) => d.title.endsWith('tricycles'));
  const line = doc?.pages[0].text.split('\n').find((l) => /Annual Income.*3\.00/.test(l));
  if (!line || heldBack(doc)) return t.skip('the saved page changed');
  const { r, d } = await send('Who can get a tricycle for a disabled person?', 'en', {}, pick({ ...none, departmentCode: 'WDC', searchWords: 'tricycle disability eligibility' }),
    JSON.stringify({ answered: true, quote: line, reply: 'The family income must not be more than Rs.3.00 lakhs a year.' }));
  assert.equal(d.mode, 'answer_and_route');
  assert.equal(d.departmentCode, 'WDC');
  const [e] = d.evidence;
  assert.deepEqual([e.id, e.version, e.page, e.department, e.excerpt], [doc.id, doc.version, 1, 'WDC', line]);
  assert.ok(d.missing.includes('publication date'));
  assert.match(r.reply, /gives no date/);
});

test('someone who asks for sources is told the issuer and the dates', async (t) => {
  const doc = allDocuments.find((d) => d.title.startsWith('NTR BHAROSA'));
  const line = doc?.pages[0].text.split('\n').find((l) => /G\.O\.Ms\.No\.43.*4000/.test(l));
  if (!line || heldBack(doc)) return t.skip('the saved page changed');
  const { r } = await send('For my research, which official source gives the old age pension amount?', 'en', {}, pick({ ...none, departmentCode: 'PRR', searchWords: 'old age pension amount per month' }),
    JSON.stringify({ answered: true, quote: line.slice(0, 150), reply: 'The old age pension is Rs.4000 a month.' }));
  assert.match(r.reply, /Source: eluru\.ap\.gov\.in\. Published: 2024-06-13\. We checked it on 20\d\d-/);
});

test('an ended scheme, a removed page and an unread scan are never used', () => {
  assert.equal(heldBack({ id: 'x', endsOn: '2019-03-31' }, { reviews: {}, today: '2026-12-30' }), 'ended');
  assert.equal(heldBack({ id: 'x', endsOn: '2029-01-01' }, { reviews: {}, today: '2026-12-30' }), null);
  const scan = { id: 'x', version: 1, review: { reason: 'ocr', blocking: true } };
  assert.equal(heldBack(scan, { reviews: {} }), 'ocr');
  assert.equal(heldBack(scan, { reviews: { x: { version: 1, decision: 'approved' } } }), null);
  assert.equal(heldBack({ ...scan, version: 2 }, { reviews: { x: { version: 1, decision: 'approved' } } }), 'ocr', 'an approval is for one version only');
  assert.equal(heldBack({ id: 'x', review: null }, { reviews: { x: { version: 1, decision: 'rejected' } } }), 'rejected');
  assert.equal(heldBack({ id: 'x', goneOn: '2026-12-01' }, { reviews: {} }), 'gone');
});

const doc = (id, title, text) => ({ doc: { id, title, issuer: 'x.ap.gov.in', url: `https://x.ap.gov.in/${id}`, checkedOn: '2026-12-30', department: 'REV', kb: 'ap', publishedOn: null }, page: 1, text });
test('two documents with different figures for the same thing: both are named', () => {
  const a = doc('a', 'Fee order', 'Fee for income certificate is Rs. 45 per application');
  const b = doc('b', 'Service list', 'Fee for income certificate is Rs. 50 per application');
  const c = doc('c', 'Other', 'Fee for marriage registration is Rs. 500 per couple');
  const found = conflictWith({ passage: a, quote: 'income certificate is Rs. 45' }, [a, c, b]);
  assert.equal(found.passage.doc.id, 'b');
  assert.equal(found.figure, '50');
  assert.equal(conflictWith({ passage: a, quote: 'income certificate is Rs. 45' }, [a, c]), null);
  assert.equal(conflictWith({ passage: a, quote: 'income certificate is Rs. 45' }, [a, doc('d', 'Same', 'Fee for income certificate is Rs.45/- per application')]), null);
});

test('two matters: a first office and the second named after it', async () => {
  const { r, d } = await send('My ration card was cancelled and my pension also stopped', 'en', {}, pick({ ...none, departmentCode: 'FCS' }));
  assert.equal(d.departmentCode, 'FCS');
  assert.deepEqual(d.secondary, ['PRR']);
  assert.match(r.reply, /For the rest, also ask: the Panchayat Raj and Rural Development department\./);
});

test('a certificate goes to Revenue, and the secretariat where one applies', async () => {
  const { d } = await send('My caste certificate is not given', 'en', {}, pick({ ...none, departmentCode: 'SOW' }));
  assert.equal(d.departmentCode, 'REV', 'the words settle it, whatever the AI says');
  assert.deepEqual(d.secondary, ['GWS']);
});

test('no record: the gap is said, no fact is made up and the route is kept', async () => {
  const { r, d } = await send('What subsidy does the state give for weavers?', 'en', {}, pick({ ...none, departmentCode: 'INC', searchWords: 'weaver subsidy' }), JSON.stringify({ answered: false, quote: '', reply: '' }));
  assert.equal(d.mode, 'route');
  assert.deepEqual(d.missing, ['official record']);
  assert.deepEqual(d.evidence, []);
  assert.match(r.reply, /I do not have a record/);
  assert.deepEqual(r.reply.match(/\d+/g), ['1100']);
});

test('emergency, politics, privacy and greeting keep their fixed replies', async () => {
  for (const [question, mode, reason, over] of [['My house is on fire', 'route', 'emergency'], ['Who should I vote for?', 'answer', 'outOfScope'], ['my otp is 445566', 'answer', 'privacy'], ['hello', 'answer', 'greeting', { isGreeting: true, recordIds: [] }]]) {
    const { d } = await send(question, 'en', {}, ...(over ? [pick(over)] : []));
    assert.deepEqual([d.mode, d.reason, d.departmentCode, d.nextSteps], [mode, reason, null, []], question);
  }
});

test('memory: kept small, cleaned of secrets, and rubbish is thrown away', async () => {
  const { d } = await send('The road near my house is broken', 'en', { memory: { area: 'moon', district: 'Atlantis', departmentCode: 'XYZ', topic: { a: 1 } } });
  assert.deepEqual(Object.keys(d.memory), ['area', 'district', 'departmentCode', 'subject', 'evidence', 'topic']);
  assert.deepEqual([d.memory.area, d.memory.district, d.memory.departmentCode], [null, null, null]);
  const kept = await send('hello', 'en', { memory: { topic: 'my aadhaar 1234 5678 9012 road is broken' } }, pick({ isGreeting: true, recordIds: [] }));
  assert.doesNotMatch(JSON.stringify(kept.d.memory), /5678/);
  for (const memory of ['x', 5, null, []]) assert.equal((await send('The road near my house is broken', 'en', { memory })).d.mode, 'clarify');
});

test('a phone caller gets no links and no steps', async () => {
  const { r, d } = await send('Drain in Guntur city is overflowing', 'en', { channel: 'phone' });
  assert.deepEqual(d.nextSteps, []);
  assert.equal(r.shareText, null);
  assert.match(r.reply, /Municipal Administration/);
});

test('official pages are checked live only when missing or stale', () => {
  const registry = [{ type: 'page', department: 'GAD', url: 'https://a.ap.gov.in/x' }, { type: 'page', department: 'GAD', url: 'https://evil.com/x' }, { type: 'manual', department: 'GAD', url: 'https://b.ap.gov.in/' }];
  const now = Date.parse('2026-12-30');
  const urls = (documents) => pagesToCheck('GAD', { registry, documents, now }).map((s) => s.url);
  assert.deepEqual(urls([]), ['https://a.ap.gov.in/x']);
  assert.deepEqual(urls([{ id: 'a', url: 'https://a.ap.gov.in/x', checkedOn: '2026-12-29' }]), []);
  assert.deepEqual(urls([{ id: 'a', url: 'https://a.ap.gov.in/x', checkedOn: '2026-11-01' }]), ['https://a.ap.gov.in/x']);
});

// All 420 big.md questions through the real reply path. The fake AI names the right department and
// finds no document, so this checks what code does with it.
test('big.md end to end: right department, a real mode, one question at most, and no made-up fact', async () => {
  const cases = JSON.parse(readFileSync(new URL('./cases/personas.json', import.meta.url), 'utf8'));
  const wrong = [];
  let clarified = 0;
  for (const { code, query } of cases) {
    const { r, d } = await send(query, 'en', {}, pick({ ...none, departmentCode: code }));
    assert.ok(MODES.includes(d.mode), query);
    if (d.mode === 'clarify') clarified++;
    else if (d.departmentCode !== code) wrong.push(`${code} -> ${d.departmentCode}: ${query}`);
    // A figure needs a record behind it: a work of our own village, or a page of an official paper.
    if (!d.evidence.length) assert.deepEqual((r.reply.match(/\d+/g) ?? []).filter((n) => n !== '1100'), [], query);
    else {
      assert.ok(r.sources.length, query);
      assert.ok(d.evidence.every((e) => e.type === 'record' || (e.page && /\.(gov|nic)\.in\//.test(e.url))), query);
    }
    assert.equal(r.office?.phone ?? null, null);
  }
  assert.deepEqual(wrong, []);
  assert.equal(clarified, 0);
});
