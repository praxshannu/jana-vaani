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
    ['మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?', 'te', /ఖర్చు నమోదు లేదు/],
    ['How much was spent on our village road?', 'en', /no spending recorded/],
    ['Maa ooru road ki entha kharchu chesaru?', 'tenglish', /no spending recorded/],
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
  assert.match(r.reply, /^Drinking water \(sample data\): 10 works, planned 14,44,709 rupees, spent 1,95,014 rupees \(recorded for 1\)\./);
  assert.match(r.reply, /in progress|not started/);
});

test('a total money question covers every activity', async () => {
  const r = await run('What is the total money spent in our village?', 'en');
  assert.match(r.reply, /67 works/);
});

test('a sector with no planned amount says so', async () => {
  const r = await run('gas works', 'en');
  assert.match(r.reply, /1 work, no planned amount recorded, no spending recorded/);
  assert.equal(r.amounts, null);
});

test('complaints, rules, other subjects and politics are left to the AI', () => {
  for (const question of [
    'Road inka ayipoledu, ipudu em cheyali?',
    'రోడ్ ఇంకా అవ్వలేదు',
    'सड़क खराब है, किससे शिकायत करें?',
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
  const r = await (await post(ask, { question: 'Who is the officer for bridges?', language: 'en' })).json();
  assert.equal(r.status, 'no_evidence');
  assert.equal(calls.length, 1);
});
