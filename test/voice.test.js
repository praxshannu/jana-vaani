import { test } from 'node:test';
import assert from 'node:assert/strict';
import transcribe from '../api/transcribe.js';
import speak from '../api/speak.js';
import health from '../api/health.js';
import { fakeSarvam, post } from './helpers.js';

const upload = (bytes, language = 'tenglish', type = 'audio/webm;codecs=opus') => {
  const form = new FormData();
  if (bytes !== null) form.append('audio', new Blob([new Uint8Array(bytes)], { type }), 'r.webm');
  form.append('language', language);
  return transcribe.fetch(new Request('http://x/api/transcribe', { method: 'POST', body: form }));
};

test('health reports record count and date', async () => {
  const r = await (await health.fetch(new Request('http://x/api/health'))).json();
  assert.equal(r.ok, true);
  assert.ok(r.records >= 12);
  // null until the update agent has run once.
  assert.ok(r.lastUpdated === null || /^\d{4}-\d\d-\d\dT/.test(r.lastUpdated));
});

test('transcribe sends saaras codemix and returns redacted text', async () => {
  const calls = fakeSarvam({ transcript: 'road 123456789012' });
  const res = await upload(10);
  assert.deepEqual(await res.json(), { text: 'road [removed]' });
  assert.equal(calls[0].url, 'https://api.sarvam.ai/speech-to-text');
  const form = calls[0].body;
  assert.equal(form.get('model'), 'saaras:v4');
  assert.equal(form.get('mode'), 'codemix');
  assert.equal(form.get('language_code'), 'te-IN');
  assert.equal(form.get('file').type, 'audio/webm');
});

test('transcribe rejects missing, empty, huge or wrong-language audio', async () => {
  fakeSarvam();
  for (const res of [await upload(null), await upload(0), await upload(4 * 1024 * 1024 + 1), await upload(10, 'fr')]) {
    assert.equal(res.status, 400);
  }
});

test('transcribe failure is HTTP 502', async () => {
  fakeSarvam(new Response('no', { status: 429 }));
  const res = await upload(10);
  assert.equal(res.status, 502);
  assert.equal(typeof (await res.json()).error, 'string');
});

test('speak returns MP3 base64 from bulbul priya', async () => {
  const calls = fakeSarvam({ audios: ['QUJD'] });
  const res = await post(speak, { text: 'hello', language: 'en' });
  assert.deepEqual(await res.json(), { audioBase64: 'QUJD', mimeType: 'audio/mpeg' });
  assert.deepEqual(calls[0].body, { text: 'hello', language_code: 'en-IN', model: 'bulbul:v3', speaker: 'priya', output_audio_codec: 'mp3' });
});

test('speak rejects bad input and reports failure as 502', async () => {
  fakeSarvam(new Response('no', { status: 500 }));
  assert.equal((await post(speak, { text: '', language: 'en' })).status, 400);
  assert.equal((await post(speak, { text: 'x'.repeat(2501), language: 'en' })).status, 400);
  assert.equal((await post(speak, { text: 'hi', language: 'en' })).status, 502);
});
