// `npm run dev` answers /api with the same code Vercel runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { apiMiddleware } from '../scripts/devApi.mjs';
import { fakeSarvam } from './helpers.js';

const realFetch = globalThis.fetch;

test('the dev server passes /api requests to the functions and leaves the rest alone', async () => {
  fakeSarvam();
  const server = createServer((req, res) => apiMiddleware(req, res, () => res.writeHead(418).end()));
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const at = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await (await realFetch(`${at}/api/health`)).json();
    assert.equal(health.ok, true);
    const asked = await realFetch(`${at}/api/ask`, { method: 'POST', body: JSON.stringify({ question: 'There is a fire', language: 'en' }) });
    assert.match((await asked.json()).reply, /112/);
    for (const path of ['/', '/api/nothing', '/src/main.tsx']) assert.equal((await realFetch(at + path)).status, 418, path);
  } finally {
    server.close();
  }
});

// Vite bundles its config into a temporary folder, so this has to be tried through Vite itself.
test('the configured Vite server answers /api', async () => {
  const { createServer: createVite } = await import('vite');
  const vite = await createVite({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'silent', server: { middlewareMode: true, watch: null, hmr: false } });
  const server = createServer(vite.middlewares);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  try {
    const res = await realFetch(`http://127.0.0.1:${server.address().port}/api/health`);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).ok, true);
  } finally {
    server.close();
    await vite.close();
  }
});
