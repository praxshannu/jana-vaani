// When the saved text has no answer, the department's own listed page is read once, live.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromLiveSources, pagesToCheck } from '../lib/answer/live.js';

const TEXT = 'The board accepts a complaint from any person in writing. There is no fee for a complaint about dirty water. The officer replies within 15 days of the complaint and gives a number to the person.';
const turn = (over = {}) => ({ trace: { code: 'XYZ' }, settled: { about: 'fee for a complaint about dirty water' }, language: 'en', phone: false, ...over });
const site = { type: 'page', department: 'XYZ', kb: 'ap', url: 'https://x.ap.gov.in/page', title: 'Complaints', jurisdiction: 'Andhra Pradesh' };

function web({ robots = '', page = `<main><p>${TEXT}</p></main>` }) {
  const urls = [];
  process.env.SARVAM_API_KEY = 'test-key';
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    if (/robots\.txt$/.test(url)) return new Response(robots);
    if (/sarvam/.test(url)) {
      const said = { answered: true, quote: 'There is no fee for a complaint about dirty water', reply: 'A complaint about dirty water has no fee.' };
      return Response.json({ choices: [{ message: { content: JSON.stringify(said) } }] });
    }
    if (page instanceof Error) throw page;
    return new Response(page, { headers: { 'content-type': 'text/html' } });
  };
  return urls;
}
const run = (over, options) => {
  process.env.LIVE_SOURCES = 'on';
  return fromLiveSources(turn(over), {}, 'complaint fee dirty water', { registry: [site], documents: [], ...options }).finally(() => delete process.env.LIVE_SOURCES);
};

test('a missing page is read, quoted and checked like any other document', async () => {
  web({});
  const found = await run();
  assert.equal(found.reply, 'A complaint about dirty water has no fee.');
  assert.equal(found.passage.doc.url, site.url);
  assert.match(found.passage.doc.checkedOn, /^\d{4}-\d{2}-\d{2}$/);
});

test('robots.txt, a broken page, a phone call and the off switch all mean no answer', async () => {
  let urls = web({ robots: 'User-agent: *\nDisallow: /' });
  assert.equal(await run(), null);
  assert.deepEqual(urls, ['https://x.ap.gov.in/robots.txt']);
  web({ page: new Error('down') });
  assert.equal(await run(), null);
  urls = web({});
  assert.equal(await run({ phone: true }), null);
  assert.equal(await fromLiveSources(turn(), {}, 'x', { registry: [site], documents: [] }), null, 'off in tests unless asked for');
  assert.deepEqual(urls, []);
  assert.deepEqual(pagesToCheck('ABC', { registry: [site], documents: [] }), []);
});
