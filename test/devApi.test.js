// `npm run dev` answers /api with the same code Vercel runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { apiMiddleware } from '../scripts/devApi.mjs';
import { fakeSarvam } from './helpers.js';

test('the dev server passes /api requests to the functions and leaves the rest alone', async () => {
  const real = globalThis.fetch;
  fakeSarvam();
  const server = createServer((req, res) => apiMiddleware(req, res, () => res.writeHead(418).end()));
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const at = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await (await real(`${at}/api/health`)).json();
    assert.equal(health.ok, true);
    const asked = await real(`${at}/api/ask`, { method: 'POST', body: JSON.stringify({ question: 'There is a fire', language: 'en' }) });
    assert.match((await asked.json()).reply, /112/);
    for (const path of ['/', '/api/nothing', '/src/main.tsx']) assert.equal((await real(at + path)).status, 418, path);
  } finally {
    server.close();
  }
});
