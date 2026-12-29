import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apiAsk, apiHealth, formatInr, historyFrom } from '../src/lib/janaVaani.ts';
import { ERROR, GREETING } from '../lib/constants.js';
import * as web from '../src/lib/janaVaani.ts';

test('the page uses the same fixed sentences as the backend', () => {
  assert.deepEqual(web.FIXED_GREETING, GREETING);
  assert.deepEqual(web.FIXED_ERROR, ERROR);
});

test('rupees use Indian grouping, including a negative balance', () => {
  assert.equal(formatInr(500000), '₹5,00,000');
  assert.equal(formatInr(1153000), '₹11,53,000');
  assert.equal(formatInr(-60159), '-₹60,159');
});

test('history is the last 6 messages without the greeting', () => {
  const messages = [{ id: 1, role: 'assistant', text: 'hello', greeting: true }];
  for (let i = 2; i <= 10; i++) messages.push({ id: i, role: 'user', text: `m${i}` });
  assert.deepEqual(historyFrom(messages).map((h) => h.text), ['m5', 'm6', 'm7', 'm8', 'm9', 'm10']);
  assert.deepEqual(Object.keys(historyFrom(messages)[0]), ['role', 'text']);
});

test('the page calls /api on its own site and never makes up an answer', async () => {
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(url);
    return new Response('down', { status: 500 });
  };
  const r = await apiAsk('road?', 'te', []);
  assert.deepEqual([r.status, r.reply, r.amounts], ['error', ERROR.te, null]);
  await assert.rejects(apiHealth());
  assert.deepEqual(urls, ['/api/ask', '/api/health']);
});
