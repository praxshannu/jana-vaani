// Mistakes seen when the real AI was asked on 30 December 2026. The fake AI repeats what it said.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer } from '../lib/ask.js';
import { usesFormerScheme } from '../lib/router/lexicon.js';
import { mostlyAbout, settle } from '../lib/router/settle.js';
import { notVillage } from '../lib/sectors.js';
import { fakeSarvam, pick } from './helpers.js';

const none = { recordIds: [], issueType: 'other' };
const said = (reply) => JSON.stringify({ answered: true, quote: 'x', reply });
const ask = async (question, language, over, ...more) => {
  const calls = fakeSarvam(pick({ ...none, ...over }), ...more);
  const r = await answer({ question, language, history: [] });
  return { r, d: r.decision, calls };
};

test('state budget money never gets our village figures, and is answered from the budget', async () => {
  const { r, d } = await ask("where can I see money allotted to health in this year's state budget", 'en', { departmentCode: 'FIN' });
  assert.doesNotMatch(r.reply, /Thotlapalem/);
  assert.equal(d.departmentCode, 'HMF');
  assert.match(r.sources[0].url, /apfinance\.gov\.in/);
  for (const q of ['రాష్ట్ర బడ్జెట్‌లో విద్యకు ఎంత?', 'राज्य का बजट कितना है?']) assert.equal(notVillage(q), true, q);
  for (const q of ['How much was spent on our village road?', 'Village budget?', 'మా ఊరి బడ్జెట్ ఎంత?']) assert.equal(notVillage(q), false, q);
});

test('the Anti-Corruption Bureau is under General Administration, whatever the AI says', async () => {
  const { d } = await ask('ACB ki complaint ela cheyali', 'tenglish', { departmentCode: 'HOM' });
  assert.equal(d.departmentCode, 'GAD');
});

test('dust and smoke from a quarry or factory, even when crops suffer', () => {
  for (const q of ['క్వారీ దుమ్ము వల్ల పంటలు పాడవుతున్నాయి', 'Smoke from the brick kiln is entering our homes', 'फैक्ट्री का धुआँ घर में आता है']) assert.equal(settle(q).code, 'EFS', q);
  assert.notEqual(settle('I want to start a small factory').code, 'EFS');
});

test('a port is government business, a cricket match is not', async () => {
  const port = await ask('Machilipatnam port valla udyogalu vastaya', 'tenglish', { inScope: false, departmentCode: 'none' });
  assert.equal(port.d.departmentCode, 'IID');
  assert.equal((await ask('Who won the cricket match yesterday?', 'en', { inScope: false })).r.status, 'out_of_scope');
});

test('a name cut from a card is a problem to route, not a service to describe', async () => {
  for (const [question, language] of [['राशन कार्ड से मेरा नाम काट दिया', 'hi'], ['రేషన్ కార్డులో మా పేరు తీసేశారు', 'te'], ['My ration card was cancelled', 'en']]) {
    const { r, d, calls } = await ask(question, language, { departmentCode: 'FCS', searchWords: 'ration card member deletion' }, said('x'));
    assert.deepEqual([r.status, d.departmentCode, calls.length], ['no_evidence', 'FCS', 1], question);
  }
  const how = await ask('My ration card was cancelled, how do I apply again?', 'en', { departmentCode: 'FCS', searchWords: 'new ration card application' }, said('x'), said('x'));
  assert.ok(how.calls.length > 1, 'how to apply again is still looked up');
});

test('an old scheme name counts without YSR in front of it', () => {
  assert.equal(usesFormerScheme('Kapu Nestham: financial assistance for women'), true);
  assert.equal(usesFormerScheme('financial assistance to Kapu women'), false);
});

test('a hostel question is not answered from scholarship rules', () => {
  const scholarship = 'Scholarships are for students in College Attached Hostels. Release of scholarships needs attendance. Scholarship income limit Rs.2.50 lakhs.';
  assert.equal(mostlyAbout('hostel', scholarship), false);
  assert.equal(mostlyAbout('scholarship', scholarship), true);
  assert.equal(mostlyAbout('hostel', 'Hostel seats are filled in June. Hostel form is free.'), true);
  assert.equal(mostlyAbout('civic', scholarship), true);
});

test("a school certificate is not answered from the Aadhaar office's paper", async () => {
  const { r, d, calls } = await ask('టెన్త్ సర్టిఫికెట్‌లో పుట్టిన తేదీ తప్పు పడింది', 'te', { departmentCode: 'ESE', searchWords: 'date of birth correction time' }, said('x'), said('x'), said('x'), said('x'));
  assert.equal(d.departmentCode, 'ESE');
  assert.equal(r.status, 'no_evidence');
  for (const call of calls.slice(1)) assert.doesNotMatch(call.body.messages[1].content, /Aadhaar/i);
  assert.equal(settle('Which certificates do I need for an Aadhaar update?').ask, null);
  assert.equal(settle('I need a certificate').boundary, 'certificate');
});
