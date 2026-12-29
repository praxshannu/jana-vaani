// The API keeps answering cleanly when things go wrong.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ask from '../api/ask.js';
import speak from '../api/speak.js';
import { route } from '../lib/http.js';
import { chat } from '../lib/sarvam.js';
import { fakeSarvam, post } from './helpers.js';

test('a route that throws still answers with JSON and CORS', async () => {
  const broken = route('GET', () => {
    throw new Error('boom');
  });
  const res = await broken.fetch(new Request('http://x/api'));
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: 'serverError' });
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
});

test('an oversized JSON body is refused before any work', async () => {
  fakeSarvam();
  const huge = 'a'.repeat(300_000);
  for (const [api, body] of [[ask, { question: huge, language: 'en' }], [speak, { text: huge, language: 'en' }]]) {
    assert.equal((await post(api, body)).status, 400);
  }
});

test('too many requests says when to try again', async () => {
  const open = route('GET', () => new Response('ok'));
  const from = () => new Request('http://x/api', { headers: { 'x-real-ip': '203.0.113.9' } });
  let res;
  for (let i = 0; i < 31; i++) res = await open.fetch(from());
  assert.equal(res.status, 429);
  const wait = Number(res.headers.get('retry-after'));
  assert.ok(wait >= 1 && wait <= 60, String(wait));
});

test('a passing gateway error from Sarvam is tried once more', async () => {
  for (const status of [502, 503, 504]) {
    const calls = fakeSarvam(new Response('busy', { status }), 'hello');
    assert.equal(await chat('system', 'user'), 'hello');
    assert.equal(calls.length, 2);
  }
});

test('a refused key is not tried again', async () => {
  const calls = fakeSarvam(new Response('no', { status: 401 }));
  await assert.rejects(chat('system', 'user'), /HTTP 401/);
  assert.equal(calls.length, 1);
});
