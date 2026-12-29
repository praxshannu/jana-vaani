import { test } from 'node:test';
import assert from 'node:assert/strict';
import health from '../api/health.js';

const get = (ip, method = 'GET') =>
  health.fetch(new Request('http://x/api/health', { method, headers: { 'x-real-ip': ip } }));

test('an IP gets 30 requests a minute, then 429 until the next minute', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 60_000 });
  for (let i = 0; i < 30; i++) assert.equal((await get('1.1.1.1')).status, 200);
  const blocked = await get('1.1.1.1');
  assert.equal(blocked.status, 429);
  assert.deepEqual(await blocked.json(), { error: 'tooManyRequests' });
  assert.equal(blocked.headers.get('access-control-allow-origin'), '*');
  assert.equal((await get('2.2.2.2')).status, 200);
  assert.equal((await get('1.1.1.1', 'OPTIONS')).status, 204);
  t.mock.timers.tick(60_000);
  assert.equal((await get('1.1.1.1')).status, 200);
});
