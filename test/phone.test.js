// channel "phone": a short spoken reply. The caller has no screen, so nothing may point at one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ask from '../api/ask.js';
import * as C from '../lib/constants.js';
import { fakeSarvam, pick, post } from './helpers.js';

const SECRETARY = 'the Panchayat Secretary at your village secretariat';
const NEXT_STEP = `Please contact ${SECRETARY}.`;
const SCREEN = /whatsapp|వాట్సాప్|व्हाट्सऐप|screen|website|link|shown|RTI letter|RTI లేఖ|RTI पत्र/i;
const run = async (body) => (await post(ask, body)).json();
const phone = (question, language = 'en') => ({ question, language, channel: 'phone' });

test('a money question gets the total and one next step, with no AI call', async () => {
  const calls = fakeSarvam();
  const r = await run(phone('total spending in Thotlapalem'));
  assert.equal(
    r.reply,
    `Thotlapalem, All works (sample data): 67 works, planned 53,36,560 rupees, spent 4,43,274 rupees (recorded for 6). ${NEXT_STEP}`,
  );
  assert.equal(r.status, 'answered');
  assert.equal(r.office.name, SECRETARY);
  assert.equal(r.shareText, null);
  assert.equal(calls.length, 0);
});

test('every language keeps the next step and never mentions WhatsApp', async () => {
  const questions = {
    te: 'తోట్లపాలెం రోడ్డుకి ఎంత ఖర్చు చేశారు?',
    hi: 'हमारे गाँव की सड़क पर कितना खर्च हुआ?',
    tenglish: 'Maa ooru road ki entha kharchu chesaru?',
  };
  for (const [language, question] of Object.entries(questions)) {
    fakeSarvam();
    const r = await run(phone(question, language));
    const office = C.OFFICES.panchayatSecretary[language === 'tenglish' ? 'en' : language];
    assert.ok(r.reply.endsWith(C.CONTACT[language].replace('{office}', office)), r.reply);
    assert.doesNotMatch(r.reply, SCREEN);
    assert.ok(!r.reply.includes(C.FOLLOW_UP[language]), r.reply);
    assert.equal(r.shareText, null);
  }
});

test('the website reply is the same with or without channel web', async () => {
  fakeSarvam();
  const plain = await run({ question: 'total spending in Thotlapalem', language: 'en' });
  const web = await run({ question: 'total spending in Thotlapalem', language: 'en', channel: 'web' });
  assert.deepEqual(web, plain);
  assert.match(plain.reply, /WhatsApp message/);
  assert.ok(plain.shareText);
});

test('an AI answer about a work has no letter offer, and asks the AI for a spoken reply', async () => {
  const calls = fakeSarvam(pick({ recordIds: ['work-122286945'] }), 'This sample work is in Thotlapalem and has not started.');
  const r = await run(phone('tell me about item 45'));
  assert.equal(r.reply, `This sample work is in Thotlapalem and has not started. Spending not recorded. ${NEXT_STEP}`);
  assert.equal(r.shareText, null);
  assert.equal(r.office.name, SECRETARY);
  assert.ok(calls[1].body.messages[0].content.includes(C.PHONE_RULE));
});

test('an AI answer with no work ends by asking what else to help with', async () => {
  const calls = fakeSarvam(pick({ recordIds: ['doc-rti-fee'] }), 'The fee at mandal level is Rs 5.');
  const r = await run(phone('RTI fee at mandal level'));
  assert.equal(r.reply, `The fee at mandal level is Rs 5. ${C.FOLLOW_UP.en}`);
  assert.equal(r.shareText, null);
  assert.ok(calls[1].body.messages[0].content.includes(C.PHONE_RULE));
});

test('a release is not described as having a link under it', async () => {
  const calls = fakeSarvam(pick({ recordIds: ['release-450d1b98bf'] }), 'A release was published on 2026-12-11.');
  await run(phone('latest news'));
  assert.doesNotMatch(calls[1].body.messages[0].content, /shown under your reply/);
  assert.match(calls[1].body.messages[0].content, /only its title and publishedOn date/);
});

test('no record gives the office and no share text', async () => {
  fakeSarvam();
  const r = await run(phone('Bridge ki entha kharchu in our village?', 'en'));
  assert.equal(r.status, 'no_evidence');
  assert.ok(r.office);
  assert.equal(r.shareText, null);
});
