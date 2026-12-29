import { test } from 'node:test';
import assert from 'node:assert/strict';
import ask from '../api/ask.js';
import { otherVillage } from '../lib/sectors.js';
import { fakeSarvam, pick, post } from './helpers.js';

const send = async (question, language, history = [], ...replies) => {
  const calls = fakeSarvam(...replies);
  const r = await (await post(ask, { question, language, history })).json();
  return { r, calls };
};

test('another village never gets Thotlapalem figures, and no AI is asked', async () => {
  for (const [question, language] of [
    ['roads in Vadlamudi village', 'en'],
    ['How much was spent on roads in Vadlamudi?', 'en'],
    ['roads in the village of Vadlamudi', 'en'],
    ['Vadlamudi village road ki entha kharchu?', 'tenglish'],
    ['Vadlamudi lo roads ki entha kharchu?', 'tenglish'],
    ['వడ్లమూడి గ్రామంలో రోడ్లకి ఎంత ఖర్చు చేశారు?', 'te'],
    ['వడ్లమూడిలో రోడ్లకి ఎంత ఖర్చు చేశారు?', 'te'],
    ['वडलामुडी गाँव की सड़क पर कितना खर्च हुआ?', 'hi'],
    ['What is the total money spent in Vadlamudi?', 'en'],
  ]) {
    const { r, calls } = await send(question, language);
    assert.equal(r.status, 'no_evidence', question);
    assert.equal(r.amounts, null, question);
    assert.deepEqual(r.sources, [], question);
    assert.equal(calls.length, 0, question);
  }
});

test('a follow-up about another village stays with that village', async () => {
  const { r } = await send('how much was spent?', 'en', [{ role: 'user', text: 'roads in Vadlamudi village' }]);
  assert.equal(r.status, 'no_evidence');
  assert.equal(r.amounts, null);
});

test('our village and Thotlapalem still get figures, and the reply names Thotlapalem', async () => {
  for (const [question, language, name] of [
    ['How much was spent on roads in Thotlapalem village?', 'en', /Thotlapalem/],
    ['How much is planned for roads in 2025?', 'en', /Thotlapalem/],
    ['మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?', 'te', /తోట్లపాలెం/],
    ['మా గ్రామంలో రోడ్లకి ఎంత ఖర్చు చేశారు?', 'te', /తోట్లపాలెం/],
    ['Maa ooru lo road ki entha kharchu chesaru?', 'tenglish', /Thotlapalem/],
    ['हमारे गाँव की सड़क पर कितना खर्च हुआ?', 'hi', /थोटलापलेम/],
  ]) {
    const { r } = await send(question, language);
    assert.equal(r.status, 'answered', question);
    assert.match(r.reply, name, question);
    assert.match(r.reply, /11,53,000/, question);
  }
});

test('on the AI path too, work records are dropped for another village', async () => {
  const other = await send('tell me about Vadlamudi village', 'en', [], pick({ recordIds: ['work-122298769'] }));
  assert.equal(other.r.status, 'no_evidence');
  assert.equal(other.r.amounts, null);
  const ours = await send('roads in our village', 'en', [], pick({ recordIds: ['work-road-122284576'] }), 'A road work is planned.');
  assert.equal(ours.r.status, 'answered');
  assert.match(ours.calls[1].body.messages[0].content, /Thotlapalem village/);
});

test('a central scheme named Gram something is not taken as another village', () => {
  for (const q of ['What is the Viksit Gram Swaraj Yojana?', 'When is the next Gram Sabha?', 'Pradhan Mantri Gram Sadak Yojana']) assert.equal(otherVillage(q), false, q);
  assert.equal(otherVillage('roads in Kothuru Gram'), true);
});
