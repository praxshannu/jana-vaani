// Figure answers name the village, say which approvals are missing and what spending is not recorded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ask from '../api/ask.js';
import { allRecords } from '../lib/records.js';
import { fakeSarvam, pick, post } from './helpers.js';

const send = async (question, language = 'en', ...replies) => {
  const calls = fakeSarvam(...replies);
  const r = await (await post(ask, { question, language })).json();
  return { r, calls };
};
const times = (text, pattern) => text.match(pattern)?.length ?? 0;

test('the three road works have Telugu titles', () => {
  for (const code of ['122277206', '122284576', '122299059']) {
    assert.match(allRecords.find((r) => r.id === `work-road-${code}`).title.te, /రోడ్ల/, code);
  }
});

test('a road answer says spending is not recorded and which approvals are not done', async () => {
  for (const [question, language, spending, approval, title] of [
    ['How much was spent on roads?', 'en', /spending not recorded/, /Technical and administrative approval not done\./, /Construction of roads/],
    ['మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?', 'te', /ఖర్చు నమోదు కాలేదు/, /సాంకేతిక, పరిపాలనా ఆమోదం పూర్తి కాలేదు/, /రోడ్ల నిర్మాణం/],
    ['हमारे गाँव की सड़क पर कितना खर्च हुआ?', 'hi', /खर्च दर्ज नहीं/, /तकनीकी और प्रशासनिक मंजूरी नहीं हुई/, /Construction of roads/],
    ['Maa ooru road ki entha kharchu chesaru?', 'tenglish', /spending not recorded/, /Technical, administrative approval not done/, /Construction of roads/],
  ]) {
    const { r } = await send(question, language);
    for (const pattern of [spending, approval, title]) assert.match(r.reply, pattern, question);
  }
});

test('when only some approvals are missing, the reply says for how many works', async () => {
  const works = allRecords.filter((r) => r.sector === 'Drinking water');
  const missing = works.filter((r) => /Technical approval: not done/.test(r.text)).length;
  assert.ok(missing > 0 && missing < works.length);
  const { r } = await send('How much was spent on drinking water in our village?');
  assert.ok(r.reply.includes(`Technical approval not done for ${missing} of ${works.length} works`), r.reply);
});

test('an AI answer about a work names Thotlapalem and gets the same notes from code', async () => {
  const { r } = await send('item 46?', 'en', pick({ recordIds: ['work-road-122284576'] }), 'A road work of 11,53,000 rupees is planned.');
  assert.match(r.reply, /^Thotlapalem: A road work of 11,53,000 rupees is planned\. /);
  assert.match(r.reply, /Spending not recorded\. Technical and administrative approval not done\./);
});

test('the village is not named twice, and finished paperwork adds no note', async () => {
  const { r } = await send('item 22?', 'en', pick(), 'In Thotlapalem, 90,000 rupees were spent.');
  assert.equal(times(r.reply, /Thotlapalem/g), 1);
  assert.doesNotMatch(r.reply, /approval|not recorded/i);
});
