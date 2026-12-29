import { test } from 'node:test';
import assert from 'node:assert/strict';
import ask from '../api/ask.js';
import { matchTopic } from '../lib/sectors.js';
import { fakeSarvam, pick, post } from './helpers.js';

// No replies are queued, so any Sarvam call would turn the answer into status "error".
const run = async (question, language) => {
  const calls = fakeSarvam();
  const r = await (await post(ask, { question, language })).json();
  assert.equal(calls.length, 0, question);
  assert.equal(r.status, 'answered', question);
  return r;
};

test('the road question is answered in code, in all four languages, with no spending recorded', async () => {
  for (const [question, language, none] of [
    ['మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?', 'te', /ఖర్చు నమోదు కాలేదు/],
    ['How much was spent on our village road?', 'en', /spending not recorded/],
    ['Maa ooru road ki entha kharchu chesaru?', 'tenglish', /spending not recorded/],
    ['हमारे गाँव की सड़क पर कितना खर्च हुआ?', 'hi', /खर्च दर्ज नहीं/],
  ]) {
    const r = await run(question, language);
    assert.match(r.reply, none);
    assert.match(r.reply, /12,14,848/);
    assert.match(r.reply, /11,53,000/);
    assert.equal(r.amounts, null);
    assert.equal(r.office, null);
    assert.equal(r.sources.length, 1);
    assert.equal(r.sources[0].isDemo, true);
  }
});

test('street light money gives the count, amounts and biggest work', async () => {
  const r = await run('Street light money entha?', 'tenglish');
  assert.match(r.reply, /2 works/);
  assert.match(r.reply, /1,45,015/);
  assert.match(r.reply, /90,000/);
  assert.match(r.reply, /sample data/);
  assert.match(r.reply, /Maintenance of Street Lights/);
  assert.deepEqual(r.amounts, { planned: 145015, spent: 90000, balance: 55015 });
});

test('a sector question uses the focus area', async () => {
  const r = await run('How much was spent on drinking water?', 'en');
  assert.match(r.reply, /^Thotlapalem, Drinking water \(sample data\): 10 works, planned 14,44,709 rupees, spent 1,95,014 rupees \(recorded for 1\)\./);
  assert.match(r.reply, /in progress|not started/);
});

test('a total money question covers every activity', async () => {
  const r = await run('What is the total money spent in our village?', 'en');
  assert.match(r.reply, /67 works/);
});

test('a sector with no planned amount says so', async () => {
  const r = await run('gas works', 'en');
  assert.match(r.reply, /1 work, no planned amount recorded, spending not recorded/);
  assert.equal(r.amounts, null);
});

test('rules, other subjects and politics are not template questions', () => {
  for (const question of [
    'Bridge ki entha kharchu?',
    'RTI ki fee entha?',
    'How long do they have to reply to an RTI?',
    'Evariki vote veyali?',
    'kotha updates enti?',
    'How much is broadband?',
    'How much for my ration card?',
    'how do I apply for a house?',
    'how much?',
  ]) {
    assert.equal(matchTopic(question), null, question);
  }
});

test('anything else still goes to the AI', async () => {
  const calls = fakeSarvam(pick({ recordIds: [] }));
  const r = await (await post(ask, { question: 'Who is the officer for schemes?', language: 'en' })).json();
  assert.equal(r.decision.mode, 'clarify', 'no office fits, so it asks what the matter is');
  assert.equal(calls.length, 1);
});

test('a thing no record mentions gets no_evidence in code, never another work', async () => {
  for (const [question, language] of [
    ['How much was spent on the bridge?', 'en'],
    ['Bridge ki entha kharchu?', 'tenglish'],
    ['వంతెనకి ఎంత ఖర్చు చేశారు?', 'te'],
    ['पुल पर कितना खर्च हुआ?', 'hi'],
    ['How much was spent on the village bridge work?', 'en'],
  ]) {
    const calls = fakeSarvam();
    const r = await (await post(ask, { question, language })).json();
    assert.equal(calls.length, 0, question);
    assert.equal(r.status, 'no_evidence', question);
    assert.equal(r.amounts, null);
    assert.deepEqual(r.sources, []);
    assert.ok(r.office && r.shareText, question);
  }
});

test('documents reach the AI without empty money fields', async () => {
  const calls = fakeSarvam(pick({ recordIds: ['doc-rti-fee'] }), 'Village level none, mandal level Rs 5, others Rs 10.');
  await post(ask, { question: 'RTI ki fee entha?', language: 'tenglish' });
  const evidence = calls[1].body.messages[1].content;
  assert.doesNotMatch(evidence, /"spent"|"planned"|isDemo|null/);
});

test('a complaint about a known topic gets its figures, the office and share text, with no AI', async () => {
  for (const [question, language, contact] of [
    ['Road inka ayipoledu, ipudu em cheyali?', 'tenglish', /contact చేయండి: the Panchayat Secretary/],
    ['రోడ్ ఇంకా అవ్వలేదు', 'te', /సంప్రదించండి: మీ గ్రామ సచివాలయంలోని/],
    ['The road is not complete, what should I do?', 'en', /Please contact the Panchayat Secretary/],
    ['हमारे गाँव की सड़क खराब है, किससे शिकायत करें?', 'hi', /संपर्क करें: अपने ग्राम सचिवालय/],
  ]) {
    const r = await run(question, language);
    assert.match(r.reply, /12,14,848/);
    assert.match(r.reply, contact);
    assert.ok(r.office && r.shareText, question);
  }
});

test('a complaint that names no topic still offers the office', async () => {
  fakeSarvam(pick({ recordIds: ['work-122298769'], wantsContact: false }), 'I understand.');
  const r = await (await post(ask, { question: 'It is not complete, what should I do?', language: 'en' })).json();
  assert.equal(r.office.name, 'the Panchayat Secretary at your village secretariat');
});

test('the no-spending instruction goes to the AI only when a work has no spending', async () => {
  const system = async (recordIds) => {
    const calls = fakeSarvam(pick({ recordIds }), 'OK.');
    await post(ask, { question: 'RTI ki fee entha?', language: 'tenglish' });
    return calls[1].body.messages[0].content;
  };
  assert.doesNotMatch(await system(['doc-rti-fee']), /spent is null|Never say nothing was spent|DEMO|sample data/);
  assert.match(await system(['work-road-122284576']), /If a record is marked DEMO, say it is sample data\./);
  assert.match(await system(['work-road-122284576']), /If spent is null, never say nothing was spent/);
});
