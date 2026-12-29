// For work that has not started, code writes an RTI letter the citizen can give in themselves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ask from '../api/ask.js';
import * as C from '../lib/constants.js';
import { fakeSarvam, pick, post } from './helpers.js';

const send = async (question, language = 'en', ...replies) => {
  const calls = fakeSarvam(...replies);
  const r = await (await post(ask, { question, language })).json();
  return { r, calls };
};
const FIELDS = ['status', 'reply', 'amounts', 'sources', 'office', 'shareText', 'lastUpdated'];

test('a not-started work offers a letter in shareText, with no new field and no office', async () => {
  for (const [question, language, heading, title] of [
    ['How much was spent on roads?', 'en', /Public Information Officer, Thotlapalem Gram Panchayat/, /122284576: Construction of roads/],
    ['మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?', 'te', /ప్రజా సమాచార అధికారి, తోట్లపాలెం గ్రామ పంచాయతీ/, /122284576: రోడ్ల నిర్మాణం/],
    ['हमारे गाँव की सड़क पर कितना खर्च हुआ?', 'hi', /लोक सूचना अधिकारी/, /122284576/],
    ['Maa ooru road ki entha kharchu chesaru?', 'tenglish', /ప్రజా సమాచార అధికారి/, /122284576/],
  ]) {
    const { r, calls } = await send(question, language);
    assert.equal(calls.length, 0, question);
    assert.deepEqual(Object.keys(r), FIELDS, question);
    assert.equal(r.office, null, question);
    assert.match(r.shareText, heading, question);
    assert.match(r.shareText, title, question);
    assert.ok(r.reply.includes(C.RTI_OFFER[language]), question);
    assert.ok(r.reply.endsWith(C.FOLLOW_UP[language]), question);
  }
});

test('the letter is a draft for the citizen: nothing says it was sent, and it holds no unchecked amount', async () => {
  const { r } = await send('How much was spent on roads?');
  assert.match(r.shareText, /Jana Vaani has not sent this letter/);
  assert.doesNotMatch(r.shareText.replace('has not sent', ''), /\b(sent|submitted|filed)\b/i);
  assert.doesNotMatch(r.reply, /\b(sent|submitted|filed)\b/i);
  assert.doesNotMatch(r.shareText, /11,53,000/);
  assert.match(r.shareText, /Source: DEMO DATA/);
  assert.match(r.shareText, /Signature:/);
});

test('a complaint about a road keeps the office lines and adds the letter', async () => {
  const { r } = await send('Road inka ayipoledu, ipudu em cheyali?', 'tenglish');
  assert.match(r.shareText, /\nContact: the Panchayat Secretary/);
  assert.match(r.shareText, /1100/);
  assert.match(r.shareText, /ప్రజా సమాచార అధికారి/);
});

test('at most 3 works go in one letter', async () => {
  const { r } = await send('How much was spent on drinking water in our village?');
  assert.equal(r.shareText.match(/^- activity \d+/gm).length, 3);
});

test('the AI path offers it for a not-started work only', async () => {
  const waiting = await send('item 46?', 'en', pick({ recordIds: ['work-road-122284576'] }), 'A road work is planned.');
  assert.match(waiting.r.shareText, /122284576/);
  const going = await send('item 22?', 'en', pick(), 'A street light work.');
  assert.equal(going.r.shareText, null);
  assert.ok(!going.r.reply.includes(C.RTI_OFFER.en));
});
