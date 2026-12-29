// Website behaviour that can be checked without a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import speak from '../api/speak.js';
import { apiAsk, apiHealth, historyFrom, withoutExchange } from '../src/lib/janaVaani.ts';
import { detailFromHash, hashFor, tabFromHash } from '../src/lib/tabs.ts';
import { byDepartment, spokenReport } from '../src/lib/reports.ts';
import { siteCount } from '../src/lib/sites.ts';
import { COPY } from '../src/lib/copy.ts';
import { fakeSarvam, post } from './helpers.js';

test('every request to the backend gives up after a while', async () => {
  const signals = [];
  globalThis.fetch = async (url, init) => {
    signals.push(init?.signal);
    throw new DOMException('timed out', 'TimeoutError');
  };
  assert.equal((await apiAsk('road?', 'en', [])).status, 'error');
  await assert.rejects(apiHealth());
  assert.ok(signals.every((s) => s instanceof AbortSignal), String(signals));
});

test('a browser without AbortSignal.timeout can still ask', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // or the real 60 second timer keeps the test run open
  const { timeout } = AbortSignal;
  AbortSignal.timeout = undefined;
  globalThis.fetch = async (url, init) => {
    assert.ok(init.signal instanceof AbortSignal);
    return Response.json({ status: 'answered', reply: 'ok' });
  };
  try {
    assert.equal((await apiAsk('road?', 'en', [])).reply, 'ok');
  } finally {
    AbortSignal.timeout = timeout;
  }
});

const turns = [
  { id: 0, role: 'assistant', text: 'hello', greeting: true },
  { id: 1, role: 'user', text: 'first' },
  { id: 2, role: 'assistant', text: 'answer' },
  { id: 3, role: 'user', text: 'second' },
  { id: 4, role: 'assistant', text: 'Something went wrong.', retry: 'second' },
];

test('the error sentence is not sent back to the backend as something we said', () => {
  assert.deepEqual(historyFrom(turns).map((h) => h.text), ['first', 'answer', 'second']);
});

test('trying again removes the failed reply and the question before it', () => {
  assert.deepEqual(withoutExchange(turns, 4).map((m) => m.id), [0, 1, 2]);
  assert.deepEqual(withoutExchange(turns, 99), turns);
});

test('the address names the page, and anything else is the chat', () => {
  assert.equal(tabFromHash('#explore'), 'explore');
  assert.equal(tabFromHash('#how'), 'how');
  for (const hash of ['', '#', '#ask', '#nonsense']) assert.equal(tabFromHash(hash), 'ask', hash);
});

test('a report has its own address, so it can be shared and Back works', () => {
  assert.equal(tabFromHash('#reports'), 'reports');
  assert.equal(tabFromHash('#reports/file-1a2b'), 'reports');
  assert.equal(detailFromHash('#reports/file-1a2b'), 'file-1a2b');
  assert.equal(detailFromHash('#reports'), null);
  assert.equal(detailFromHash('#reports/<script>'), null);
  assert.equal(hashFor('reports', 'file-1a2b'), 'reports/file-1a2b');
});

test('the spoken report fits what the voice takes, and is cut at a sentence', () => {
  const report = { says: ['What it says.'], matters: ['Why it matters.'], changes: ['x '.repeat(1300) + 'end.'], uncertain: ['Unsure.'] };
  const text = spokenReport(report);
  assert.ok(text.length <= 2400);
  assert.match(text, /^What it says\. Why it matters\./);
  assert.match(text, /[.।]$/);
});

test('reports are found by words in the title, by department and by sort', () => {
  const list = { departments: [{ code: 'HMF', reports: ['a', 'b'] }], reports: [{ id: 'a', title: 'Health budget', family: 'budget', issuer: 'x' }, { id: 'b', title: 'Hospital charter', family: 'charter', issuer: 'x' }, { id: 'c', title: 'Roads budget', family: 'budget', issuer: 'x' }] };
  const ids = (filter) => byDepartment(list, filter).map((r) => r.id);
  assert.deepEqual(ids({ department: 'HMF', family: '', query: '' }), ['a', 'b']);
  assert.deepEqual(ids({ department: '', family: 'budget', query: '' }), ['a', 'c']);
  assert.deepEqual(ids({ department: 'HMF', family: 'budget', query: 'health' }), ['a']);
});

test('two pages of one website count as one website', () => {
  assert.equal(siteCount(['https://a.gov.in/x', { url: 'https://a.gov.in/y' }, { url: 'https://b.nic.in/' }]), 2);
});

test('every language has the same page wording', () => {
  const shape = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v);
  for (const language of ['te', 'hi']) assert.deepEqual(shape(COPY[language]), shape(COPY.en), language);
});

test('the same sentence is spoken once and then reused', async () => {
  const calls = fakeSarvam({ audios: ['QUJD'] });
  for (let i = 0; i < 2; i++) {
    const res = await post(speak, { text: 'Cache me once.', language: 'en' });
    assert.equal((await res.json()).audioBase64, 'QUJD');
  }
  assert.equal(calls.length, 1);
});
