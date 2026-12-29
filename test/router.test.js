// Routing by code: the examples of big.md, realistic questions, one useful question when a detail is
// missing, and a new office when the citizen adds something. No AI and no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEPARTMENT_CODES } from '../lib/departments.js';
import { areaOf, districtOf } from '../lib/router/area.js';
import { rankDepartments } from '../lib/router/lexicon.js';
import { BOUNDARIES, mattersIn, settle } from '../lib/router/settle.js';
import { score, SETS } from '../scripts/evalRouting.mjs';

const share = (n, s) => n / s.total;
const explain = (s) => s.misses.map((m) => `${m.code} -> ${m.got.code ?? m.got.ask ?? 'AI'}: ${m.query}`).join('\n');

test('big.md: every department and persona, simple and detailed, reaches its department', () => {
  const cases = SETS['big.md personas']();
  assert.equal(cases.length, 35 * 6 * 2);
  assert.deepEqual(new Set(cases.map((c) => c.code)), new Set(DEPARTMENT_CODES));
  const s = score(cases);
  assert.ok(share(s.right, s) >= 0.98, explain(s));
  assert.equal(s.wrong, 0, explain(s));
});

test('the same need gets the same department from every persona', () => {
  const by = new Map();
  for (const { code, persona, query } of SETS['big.md personas']()) {
    const { code: got } = score([{ code, query }]).misses[0]?.got ?? { code };
    by.set(persona, [...(by.get(persona) ?? []), got]);
  }
  const [first, ...rest] = [...by.values()];
  assert.equal(by.size, 6);
  for (const other of rest) assert.deepEqual(other, first);
});

test('realistic questions: Telugu, Hindi, typed Telugu and spelling mistakes', () => {
  for (const name of ['realistic questions, first set', 'realistic questions, second set']) {
    const s = score(SETS[name]());
    assert.ok(share(s.right, s) >= 0.84, `${name} right ${s.right} of ${s.total}\n${explain(s)}`);
    assert.ok(share(s.wrong, s) <= 0.05, `${name} wrong ${s.wrong}\n${explain(s)}`);
    assert.ok(share(s.asked, s) <= 0.02, `${name} asked ${s.asked}\n${explain(s)}`);
  }
});

test('the smallest useful question, only when the answer changes the office', () => {
  for (const [question, boundary] of [
    ['The road near my house is broken', 'civic'],
    ['Drain is overflowing, who will fix it?', 'civic'],
    ['మా వీధి దీపాలు వెలగడం లేదు', 'civic'],
    ['कूड़ा कोई नहीं उठाता, किससे कहें?', 'civic'],
    ['Manchi neellu ravatledu', 'civic'],
    ['We are not getting water', 'water'],
    ['నీళ్లు రావడం లేదు', 'water'],
    ['I want to apply for a scholarship', 'scholarship'],
    ['छात्रवृत्ति के लिए आवेदन करना है', 'scholarship'],
    ['hostel seat kavali maa ammayi ki', 'hostel'],
    ['Naaku loan kavali', 'loan'],
    ['నాకు సర్టిఫికెట్ కావాలి', 'certificate'],
  ]) {
    const s = settle(question);
    assert.equal(s.boundary, boundary, question);
    assert.ok(s.ask, question);
    assert.equal(s.code, null, question);
  }
});

test('no question when the message already says it', () => {
  for (const [question, code] of [
    ['The road in our village is broken', 'PRR'],
    ['Road in Guntur city is full of potholes', 'MAU'],
    ['The highway near our village has potholes', 'TRB'],
    ['తెనాలి పట్టణంలో డ్రైనేజీ పొంగుతోంది', 'MAU'],
    ['गाँव की नाली जाम है', 'PRR'],
    ['There is no drinking water in our village', 'PRR'],
    ['No municipal drinking water in our town for 3 days', 'MAU'],
    ['Canal water is not reaching our fields', 'ICD'],
    ['SC scholarship not credited', 'SOW'],
    ['BC hostel food is bad', 'BCW'],
    ['Loan for buying a buffalo', 'AHF'],
    ['Loan to start a small shop', 'INC'],
    ['I need a caste certificate', 'REV'],
    ['My widow pension stopped', 'PRR'],
    ['I retired from a government job and my pension stopped', 'FIN'],
    ['EPF pension is not coming', 'LAE'],
    ['school scholarship for my son in 9th', 'ESE'],
    ['Engineering college scholarship not received', 'EHE'],
    ['House plan approval in Vijayawada', 'MAU'],
  ]) {
    const s = settle(question);
    assert.equal(s.code, code, question);
    assert.equal(s.ask, null, question);
  }
});

test('a money question about our village is never turned into a routing question', () => {
  for (const question of ['How much was spent on our village road?', 'మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?', 'Drains budget?', 'What is the status of road works?', 'How much was spent on drinking water in our village?', 'roads']) {
    assert.equal(settle(question).ask, null, question);
  }
});

test('the answer to our question settles the office', () => {
  for (const [first, reply, code] of [
    ['The road near my house is broken', 'village', 'PRR'],
    ['The road near my house is broken', 'It is in the city', 'MAU'],
    ['మా వీధి దీపాలు వెలగడం లేదు', 'పట్టణంలో', 'MAU'],
    ['कूड़ा कोई नहीं उठाता, किससे कहें?', 'गाँव में', 'PRR'],
    ['We are not getting water', 'for our fields', 'ICD'],
    ['I want to apply for a scholarship', 'ST', 'TBW'],
    ['Naaku loan kavali', 'gede konadaniki', 'AHF'],
    ['నాకు సర్టిఫికెట్ కావాలి', 'కుల', 'REV'],
  ]) {
    const s = settle(reply, [first]);
    assert.equal(s.code, code, `${first} / ${reply}`);
    assert.ok(s.followUp);
    assert.ok(s.about.includes(first), 'the AI and the share text get the whole matter');
  }
});

test('a correction changes the route, and says from which office', () => {
  const s = settle('sorry, it is not in the village, it is in the town', ['The road in our village is broken']);
  assert.deepEqual([s.code, s.changedFrom, s.area], ['MAU', 'PRR', 'urban']);
  const pension = settle('he retired from a government job', ['My father\'s pension stopped']);
  assert.deepEqual([pension.code, pension.changedFrom], ['FIN', 'PRR']);
  assert.equal(settle('My ration card is lost, how do I get a new one?', ['The road in our village is broken']).followUp, false);
});

test('a place said earlier still counts, from the history or from the memory sent back', () => {
  assert.equal(settle('Now the drain is also overflowing', ['I live in Vijayawada']).code, 'MAU');
  assert.equal(settle('Now the drain is also overflowing', [], { area: 'urban' }).code, 'MAU');
  assert.equal(settle('it is a village', [], { topic: 'The road near my house is broken' }).code, 'PRR');
});

test('two matters in one message are both found, and one matter is not split', () => {
  assert.deepEqual(mattersIn('My ration card was cancelled and my pension also stopped'), ['FCS', 'PRR']);
  assert.deepEqual(mattersIn('రేషన్ కార్డు రాలేదు, కరెంట్ బిల్లు కూడా ఎక్కువ వచ్చింది'), ['FCS', 'ENE']);
  assert.deepEqual(mattersIn('स्कूल में टीचर नहीं हैं और अस्पताल में डॉक्टर नहीं है'), ['ESE', 'HMF']);
  assert.deepEqual(mattersIn('My father retired from a government job, pension stopped', 'pension'), []);
  assert.equal(mattersIn('Income certificate documents and fee').length, 1);
});

test('village, town and district are read from the words, and a wish is not a town', () => {
  for (const [text, area] of [['our village', 'rural'], ['మా ఊరిలో', 'rural'], ['शहर में', 'urban'], ['in Guntur', 'urban'], ['Guntur district', null], ['a village in Guntur', 'rural'], ['గాంధీ నగర్', null], ['loan kavali', null], ['not a village', 'urban']]) {
    assert.equal(areaOf(text), area, text);
  }
  assert.equal(districtOf('a village in Guntur district'), 'Guntur');
  assert.equal(districtOf('పల్నాడు జిల్లా'), 'Palnadu');
});

test('a word that only looks like a department word is not a match', () => {
  assert.deepEqual(rankDepartments('What subsidy does the state give for buying a drone?'), []);
  assert.deepEqual(rankDepartments('Who won the cricket match yesterday?'), []);
});

// The two decision modes in big.md are not departments, and every boundary names real ones.
test('boundaries name real departments and ask in every language', () => {
  assert.equal(DEPARTMENT_CODES.length, 35);
  for (const b of BOUNDARIES) {
    for (const o of b.options) assert.ok(DEPARTMENT_CODES.includes(o.code), `${b.id} ${o.code}`);
    assert.ok(b.otherwise || ['te', 'en', 'hi', 'tenglish'].every((l) => b.ask[l]), b.id);
  }
  const routing = JSON.parse(readFileSync(new URL('../data/routing.json', import.meta.url), 'utf8'));
  assert.deepEqual(new Set(Object.keys(routing.departments)), new Set(DEPARTMENT_CODES));
});
