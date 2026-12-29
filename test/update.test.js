import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowed, update } from '../scripts/updateReleases.mts';
import { fakeSarvam } from './helpers.js';

const SITE = 'https://x.gov.in/list';
const NOW = new Date('2026-12-29T15:00:00Z');
const rss = (...links) => `<rss><channel>${links.map((l) => `<item><title>T</title><link>${l}</link></item>`).join('')}</channel></rss>`;
const web = (pages) => async (url) => {
  const body = pages[url];
  if (body === undefined) return new Response('', { status: 404 });
  return new Response(body, { headers: { 'content-type': url.endsWith('.pdf') ? 'application/pdf' : 'text/html' } });
};
// The shape of a panchayat.gov.in notice page.
const page = (title = 'Road grant &amp; rules', date = '29/10/2026') =>
  `<title>${title} | Ministry | India</title><p>Publish Date</p><table><tr><td>${title}</td><td>${date}</td></tr></table><p>Lots of other words.</p>`;
const empty = () => ({ lastUpdated: null, releases: [] });

test('only https gov.in and nic.in hosts are allowed', () => {
  assert.equal(allowed('https://pib.gov.in/a'), true);
  assert.equal(allowed('https://a.ap.nic.in/a'), true);
  assert.equal(allowed('http://pib.gov.in/a'), false);
  assert.equal(allowed('https://gov.in.evil.com/a'), false);
  assert.equal(allowed('https://evilgov.in/a'), false);
});

test('a release keeps only the title, date and link the page states, with no AI', async () => {
  const pages = { [SITE]: rss('https://x.gov.in/r1', 'https://evil.com/r2'), 'https://x.gov.in/r1': page() };
  const calls = fakeSarvam();
  const out = await update(empty(), [SITE], { get: web(pages), now: NOW });
  assert.equal(calls.length, 0);
  assert.equal(out.releases.length, 1);
  const [r] = out.releases;
  assert.equal(r.type, 'release');
  assert.equal(r.title.en, 'Road grant & rules');
  assert.equal(r.text, 'Road grant & rules. Published on 29/10/2026.');
  assert.equal(r.publishedOn, '2026-10-29');
  assert.equal(r.source.url, 'https://x.gov.in/r1');
  assert.equal(r.source.isDemo, false);
  assert.equal(out.lastUpdated, '2026-12-29T15:00:00Z');
  const again = await update(out, [SITE], { get: web(pages), now: NOW });
  assert.equal(again.releases.length, 1);
});

test('a date inside the title is not taken as the publish date', async () => {
  const pages = { [SITE]: rss('https://x.gov.in/r1'), 'https://x.gov.in/r1': page('Order dated 01/08/2025', '28/12/2026') };
  const out = await update(empty(), [SITE], { get: web(pages), now: NOW });
  assert.equal(out.releases[0].publishedOn, '2026-12-28');
});

test('a page that states no publish date, or a PDF, is not saved', async () => {
  const pages = { [SITE]: rss('https://x.gov.in/r1', 'https://x.gov.in/a.pdf'), 'https://x.gov.in/r1': '<title>About us</title>', 'https://x.gov.in/a.pdf': '%PDF' };
  const out = await update(empty(), [SITE], { get: web(pages), now: NOW });
  assert.equal(out.releases.length, 0);
});

test('at most 5 new pages per site and 60 releases kept', async () => {
  const links = Array.from({ length: 9 }, (_, i) => `https://x.gov.in/r${i}`);
  const pages = { [SITE]: rss(...links), ...Object.fromEntries(links.map((l) => [l, page()])) };
  const old = Array.from({ length: 60 }, (_, i) => ({ id: `o${i}`, publishedOn: null, source: { url: `u${i}`, checkedOn: '2026-01-01' } }));
  const out = await update({ lastUpdated: null, releases: old }, [SITE], { get: web(pages), now: NOW });
  assert.equal(out.releases.length, 60);
  assert.equal(out.releases.filter((r) => r.id.startsWith('release-')).length, 5);
});

test('a failing site keeps old data and records the error', async () => {
  fakeSarvam();
  const before = { lastUpdated: '2026-12-28T00:00:00Z', releases: [{ id: 'a', source: { url: 'u', checkedOn: '2026-12-28' } }] };
  const out = await update(before, [SITE], { get: web({}), now: NOW });
  assert.deepEqual(out.releases, before.releases);
  assert.equal(out.lastUpdated, before.lastUpdated);
  assert.match(out.sites[SITE].error, /404/);
});

test('robots.txt disallow is obeyed', async () => {
  fakeSarvam();
  const out = await update(empty(), [SITE], { get: web({ 'https://x.gov.in/robots.txt': 'User-agent: *\nDisallow: /list', [SITE]: rss() }), now: NOW });
  assert.match(out.sites[SITE].error, /robots/);
});

test('a page with no document links is reported, not called ok', async () => {
  fakeSarvam();
  const out = await update(empty(), [SITE], { get: web({ [SITE]: '<html>Untitled</html>' }), now: NOW });
  assert.match(out.sites[SITE].error, /No document links/);
});
