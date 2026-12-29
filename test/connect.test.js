import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer } from '../lib/ask.js';
import * as C from '../lib/constants.js';
import { wantsConnection } from '../lib/safety.js';
import { buildWhatsAppUrl } from '../src/lib/janaVaani.ts';
import { fakeSarvam, pick } from './helpers.js';

const after = (text, question, language = 'en', channel) =>
  answer({ question, language, channel, history: text ? [{ role: 'user', text }, { role: 'assistant', text: 'ok' }] : [] });
const none = { recordIds: [], issueType: 'other' };

test('asking to be connected is spotted in each language, and ordinary questions are not', () => {
  for (const q of ['Connect me to the officer', 'I want to talk to someone', 'connect cheyandi', 'అధికారితో మాట్లాడాలి', 'నన్ను కనెక్ట్ చేయండి', 'अधिकारी से बात करनी है', 'मुझे कनेक्ट करें']) {
    assert.ok(wantsConnection(q), q);
  }
  for (const q of ['How much was spent on our village road?', 'new electricity connection fee', 'How do I transfer my land?', 'కొత్త కరెంట్ కనెక్షన్ కావాలి', 'What is the RTI fee?', 'నీటి కనెక్షన్ ఎలా?']) {
    assert.ok(!wantsConnection(q), q);
  }
});

test('after a village works question: the secretary, a message to send, the RTI draft, and no AI', async () => {
  const calls = fakeSarvam();
  const r = await after('How much was spent on our village road?', 'Connect me to the officer');
  assert.equal(calls.length, 0);
  assert.equal(r.status, 'answered');
  assert.match(r.reply, /I cannot transfer a call or send a message for you/);
  assert.match(r.office.name, /Panchayat Secretary/);
  assert.match(r.shareText, /Question: How much was spent on our village road\?/);
  assert.match(r.shareText, /RTI application/);
  assert.match(r.shareText, /Jana Vaani has not sent this letter/);
  const url = new URL(buildWhatsAppUrl(r.shareText));
  assert.equal(url.host, 'wa.me');
  assert.equal(url.searchParams.get('text'), r.shareText);
});

test('after any other question: its department, with a letter asking for the records', async () => {
  fakeSarvam(pick({ ...none, departmentCode: 'ENE', wantsContact: true }));
  const r = await after('Why was the transformer in our street changed?', 'I want to talk to someone');
  assert.match(r.office.name, /Energy/);
  assert.match(r.shareText, /To: The Public Information Officer, the Energy department/);
  assert.match(r.shareText, /- Why was the transformer in our street changed\?/);
});

test("a person's own bill gets the message but no RTI letter", async () => {
  fakeSarvam(pick({ ...none, departmentCode: 'ENE' }));
  const r = await after('My electricity bill is too high', 'Connect me');
  assert.match(r.shareText, /Question: My electricity bill is too high/);
  assert.doesNotMatch(r.shareText, /RTI/);
});

test('with nothing to go on it asks what it is about', async () => {
  for (const departmentCode of ['none', 'RTG']) {
    fakeSarvam(pick({ ...none, departmentCode }));
    const r = await after('', 'Connect me to an officer');
    assert.equal(r.reply, C.CONNECT_ABOUT.en);
    assert.equal(r.shareText, null);
  }
  fakeSarvam(pick({ ...none, departmentCode: 'ENE' }));
  const named = await after('', 'I want to talk to the electricity office');
  assert.match(named.office.name, /Energy/);
  assert.doesNotMatch(named.shareText, /RTI/);
});

test('no reply claims that a message was sent or a call transferred', () => {
  for (const sentences of [C.CONNECT, C.CONNECT_PHONE]) {
    for (const s of Object.values(sentences)) assert.doesNotMatch(s, /connecting you|I have sent|కలుపుతున్నాను|పంపాను|भेज दिया/);
  }
  for (const s of Object.values(C.CONNECT_PHONE)) assert.doesNotMatch(s, /WhatsApp|button|బటన్|बटन/);
});

test('danger still comes first', async () => {
  fakeSarvam();
  const r = await after('My electricity bill is too high', 'Connect me, there is a fire');
  assert.equal(r.reply, C.DANGER.en);
});
