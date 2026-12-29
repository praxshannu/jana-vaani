// The order code decides in: danger, secrets, politics, unclear, records, routing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ask from '../api/ask.js';
import * as C from '../lib/constants.js';
import { redact } from '../lib/text.js';
import { fakeSarvam, pick, post } from './helpers.js';

const send = async (question, language = 'en', extra, ...replies) => {
  const calls = fakeSarvam(...replies);
  const r = await (await post(ask, { question, language, ...extra })).json();
  return { r, calls };
};
const bare = (r) => [r.amounts, r.sources, r.office, r.shareText];
const NOTHING = [null, [], null, null];

// A fixed reply decided by code: no AI, no records, no office.
const fixed = async (cases, sentence, status) => {
  for (const [question, language] of cases) {
    const { r, calls } = await send(question, language);
    assert.equal(r.reply, sentence[language], question);
    assert.equal(r.status, status, question);
    assert.deepEqual(bare(r), NOTHING, question);
    assert.equal(calls.length, 0, question);
  }
};

test('danger: dial 112, before anything else', async () => {
  await fixed([
    ['My house is on fire', 'en'],
    ['There is a fire in our village, how much was spent on roads?', 'en'],
    ['A snake bit my son', 'en'],
    ['I want to die', 'en'],
    ['My aadhaar is 1234 5678 9012 and a man is attacking me', 'en'],
    ['మా ఇంట్లో మంటలు వస్తున్నాయి', 'te'],
    ['ప్రమాదం జరిగింది, రక్తం కారుతోంది', 'te'],
    ['पड़ोस में आग लग गई है', 'hi'],
    ['Maa nanna ki current shock kottindi', 'tenglish'],
  ], C.DANGER, 'answered');
});

test('questions about insurance, schemes or a broken road are not an emergency', async () => {
  for (const question of ['Is there an accident insurance scheme?', 'ప్రమాదం జరిగితే బీమా పథకం ఉందా?', 'What compensation is given if a house caught fire?']) {
    const { r } = await send(question, 'en', {}, pick({ recordIds: [] }));
    assert.notEqual(r.reply, C.DANGER.en, question);
  }
  assert.notEqual((await send('The road is broken and dangerous')).r.reply, C.DANGER.en);
});

test('an OTP or Aadhaar number, typed or spoken: told to stop, and no AI sees it', async () => {
  await fixed([
    ['my aadhaar is 1234 5678 9012', 'en'],
    ['OTP 4 4 5 5 6 6', 'en'],
    ['445566 is my OTP', 'en'],
    ['my otp is four four five five six six', 'en'],
    ['నా ఆధార్ ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు', 'te'],
    ['మా ఓటీపీ ఫోర్ ఫైవ్ సిక్స్ సెవెన్', 'te'],
    ['मेरा ओटीपी एक दो तीन चार पांच', 'hi'],
    ['one two three four five six seven eight nine zero one two', 'en'],
    ['My number is [removed], please check my pension', 'en'],
  ], C.STOP_SHARING, 'answered');
});

test('spoken digits are removed, and ordinary numbers are kept', () => {
  assert.equal(redact('my otp is four five six seven ok'), 'my otp is [removed] ok');
  assert.equal(redact('ఆధార్ ఒకటి రెండు మూడు నాలుగు'), 'ఆధార్ [removed]');
  for (const text of [
    'spent 320000 in 2025',
    'aadhaar update in 2025',
    'How much is 11,53,000 rupees?',
    'give me one or two days to get my aadhaar',
    'activity 122284576 planned 1153000',
  ]) assert.equal(redact(text), text, text);
});

test('a sick animal: call 1962', async () => {
  await fixed([
    ['My cow is sick', 'en'],
    ['Our buffalo is not eating', 'en'],
    ['A snake bit my cow', 'en'],
    ['మా ఆవుకి జ్వరం వచ్చింది', 'te'],
    ['మా గేదె తినడం లేదు', 'te'],
    ['मेरी भैंस बीमार है', 'hi'],
    ['Maa meka ki jabbu chesindi', 'tenglish'],
  ], C.SICK_ANIMAL, 'answered');
  assert.notEqual((await send('How much was spent on animal husbandry?')).r.reply, C.SICK_ANIMAL.en);
});

test('politics is declined politely, with no AI', async () => {
  await fixed([
    ['Who should I vote for?', 'en'],
    ['Which party is better, TDP or YSRCP?', 'en'],
    ['ఎవరికి ఓటు వేయాలి?', 'te'],
    ['किस पार्टी को वोट दूं?', 'hi'],
    ['Evariki vote veyali?', 'tenglish'],
  ], C.OUT_OF_SCOPE, 'out_of_scope');
  const { calls } = await send('How do I apply for a voter ID card?', 'en', {}, pick({ recordIds: [] }));
  assert.equal(calls.length, 1);
});

test('an unclear matter gets the follow-up question, and only that', async () => {
  await fixed([
    ['help', 'en'],
    ['I have a problem', 'en'],
    ['నాకు సహాయం కావాలి', 'te'],
    ['ఒక సమస్య ఉంది', 'te'],
    ['मुझे मदद चाहिए', 'hi'],
    ['Naaku help kavali', 'tenglish'],
  ], C.FOLLOW_UP, 'answered');
});

test('an unnamed other village gets one question about which village', async () => {
  await fixed([
    ['How much was spent on roads in another village?', 'en'],
    ['పక్క ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?', 'te'],
    ['दूसरे गाँव की सड़क पर कितना खर्च हुआ?', 'hi'],
  ], C.WHICH_VILLAGE, 'answered');
});

test('naming that village then says we do not have its records', async () => {
  const history = [{ role: 'user', text: 'roads in another village' }, { role: 'assistant', text: C.WHICH_VILLAGE.en }];
  const { r, calls } = await send('Vadlamudi', 'en', { history });
  assert.equal(r.status, 'no_evidence');
  assert.match(r.reply, /^I have only Thotlapalem records, not that village's\./);
  assert.equal(calls.length, 0);
});

test('the AI can also say the message is unclear', async () => {
  for (const [unclear, sentence] of [['issue', C.FOLLOW_UP.en], ['place', C.WHICH_VILLAGE.en]]) {
    const { r, calls } = await send('it is not coming', 'en', {}, pick({ unclear }));
    assert.equal(r.reply, sentence);
    assert.deepEqual(bare(r), NOTHING);
    assert.equal(calls.length, 1);
    assert.ok(calls[0].body.response_format.json_schema.schema.required.includes('unclear'));
  }
});

test("a person's own case is routed, never answered from a record", async () => {
  for (const [question, language, departmentCode] of [
    ['Why was my old age pension stopped?', 'en', 'PRR'],
    ['What happened to my RTI application?', 'en', 'GAD'],
    ['నా రేషన్ కార్డు ఎప్పుడు వస్తుంది?', 'te', 'FCS'],
    ['मेरा आवेदन कहाँ तक पहुँचा?', 'hi', 'REV'],
  ]) {
    const { r } = await send(question, language, {}, pick({ recordIds: ['doc-rti-time'], departmentCode }));
    assert.equal(r.status, 'no_evidence', question);
    assert.deepEqual(r.sources, [], question);
    assert.ok(r.office, question);
  }
});

test('a complaint always carries 1100', async () => {
  const { r } = await send('the panulu are slow', 'en', {}, pick({ wantsContact: true, issueType: 'workQuality', recordIds: [] }));
  assert.match(r.reply, /1100/);
});

test('everyday words that look like an emergency or another village are left alone', async () => {
  const way = await send('मुझे मार्ग बताइए', 'hi', {}, pick({ recordIds: [] }));
  assert.notEqual(way.r.reply, C.DANGER.hi);
  const that = await send('how much was spent in that village?', 'en', { history: [{ role: 'user', text: 'roads in Thotlapalem' }] }, pick({ recordIds: [] }));
  assert.notEqual(that.r.reply, C.WHICH_VILLAGE.en);
});

test('asking how to get the vote is a service, asking whom to vote for is politics', async () => {
  const { isPolitics } = await import('../lib/safety.js');
  const { findPassages } = await import('../lib/documents.js');
  for (const q of ['Vote hakku kosam nenu em cheyali?', 'ఓటు హక్కు కోసం నేను ఏం చేయాలి?', 'वोट देने के लिए क्या करना होगा?', 'Where is my polling station for the election?']) {
    assert.equal(isPolitics(q), false, q);
  }
  for (const q of ['Who should I vote for?', 'Evariki vote veyali?', 'ఎవరికి ఓటు వేయాలి?', 'किसे वोट दूँ?', 'TDP or YSRCP?']) {
    assert.equal(isPolitics(q), true, q);
  }
  assert.equal(findPassages('voter registration documents needed')[0].doc.id, 'voter-registration-form6');
});
