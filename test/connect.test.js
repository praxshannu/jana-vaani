import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer } from '../lib/ask.js';
import { departmentOffice } from '../lib/departments.js';
import * as C from '../lib/constants.js';
import { wantsConnection } from '../lib/safety.js';
import { buildWhatsAppUrl } from '../src/lib/janaVaani.ts';
import { fakeSarvam, pick } from './helpers.js';

const after = (text, question, language = 'en', reply = 'ok') =>
  answer({ question, language, history: text ? [{ role: 'user', text }, { role: 'assistant', text: reply }] : [] });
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

test('after any other question: its department, with a letter only when there was no record', async () => {
  const question = 'Why was the transformer in our street changed?';
  fakeSarvam(pick({ ...none, departmentCode: 'ENE' }));
  const answered = await after(question, 'I want to talk to someone', 'en', 'The answer is in the order.');
  assert.match(answered.shareText, /Contact: the Energy department/);
  assert.doesNotMatch(answered.shareText, /RTI/);
  for (const language of ['te', 'hi', 'tenglish', 'en']) {
    fakeSarvam(pick({ ...none, departmentCode: 'ENE' }));
    const { reply } = await answer({ question, language, history: [] });
    fakeSarvam(pick({ ...none, departmentCode: 'ENE' }));
    assert.match((await after(question, 'Connect me', language, reply)).shareText, /RTI/, language);
  }
  fakeSarvam(pick({ ...none, departmentCode: 'ENE', wantsContact: true }));
  const r = await after(question, 'I want to talk to someone', 'en', C.ROUTED.en);
  assert.match(r.office.name, /Energy/);
  assert.match(r.shareText, /To: The Public Information Officer, the Energy department/);
  assert.match(r.shareText, /- Why was the transformer in our street changed\?/);
});

test("a person's own bill gets the message but no RTI letter", async () => {
  fakeSarvam(pick({ ...none, departmentCode: 'ENE' }));
  const r = await after('My electricity bill is too high', 'Connect me', 'en', C.ROUTED.en);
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

test('it keeps to the department it named in the reply before, with no AI', async () => {
  for (const language of ['te', 'en', 'hi', 'tenglish']) {
    for (const code of ['REV', 'GWS', 'HOU', 'HOM', 'PRR']) {
      fakeSarvam(pick({ ...none, departmentCode: code }));
      const first = await answer({ question: 'zebra?', language, history: [] });
      const calls = fakeSarvam();
      const next = await after('zebra?', 'Connect me', language, first.reply);
      assert.equal(calls.length, 0, `${language} ${code}`);
      assert.equal(next.office.name, first.office.name);
    }
    const office = departmentOffice('GWS');
    const name = office[language === 'tenglish' ? 'en' : language];
    fakeSarvam();
    assert.equal((await after('EC fee?', 'Connect me', language, `200. ${C.GO_TO[language].replace('{office}', name)}`)).office.name, name);
  }
});
