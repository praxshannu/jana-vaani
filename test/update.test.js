import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowed, inboxFile, robotsRules, toMarkdown, update } from '../scripts/updateReleases.mts';
import { listsPeople, readable, readBytes, usablePages, withoutContacts } from '../scripts/readDocument.mts';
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

test('a page that states no publish date, or a PDF with no text, is not saved', async () => {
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

const TEXT = 'The fee for a certificate of the land is Rs. 200 and it is to be paid at the office of the sub registrar in the district on any working day. '.repeat(3);
const read = async () => [TEXT];
const AP = { url: SITE, kb: 'ap', department: 'REV' };
const list = (rows) => `<table>${rows}</table>`;
const row = (title, date, href) => `<tr><td>${title}</td><td>${date}</td><td><a href="${href}">View (2 MB)</a></td></tr>`;

test('a PDF in a list is saved with its row title, date, page, link and check date', async () => {
  const pages = { [SITE]: list(row('Fee order &amp; rules', '28/12/2026', '/a.pdf')), 'https://x.gov.in/a.pdf': '%PDF one' };
  const out = await update(empty(), [AP], { get: web(pages), now: NOW, read });
  const [d] = out.documents;
  assert.deepEqual(
    [d.title, d.publishedOn, d.url, d.checkedOn, d.kb, d.department, d.pages.length, d.pages[0].page],
    ['Fee order & rules', '2026-12-28', 'https://x.gov.in/a.pdf', '2026-12-29', 'ap', 'REV', 1, 1],
  );
  const again = await update(out, [AP], { get: web(pages), now: NOW, read: () => assert.fail('read twice') });
  assert.equal(again.documents.length, 1);
});

test('the PDF behind a notice page is read, and an undated PDF says so', async () => {
  const pages = {
    [SITE]: '<a href="https://x.gov.in/document/n1/">Notice</a><a href="/files/LandFees.pdf">Fees</a>',
    'https://x.gov.in/document/n1/': page() + '<a href="https://cdn.s3waas.gov.in/n1.pdf">PDF</a>',
    'https://cdn.s3waas.gov.in/n1.pdf': '%PDF n1', 'https://x.gov.in/files/LandFees.pdf': '%PDF fees',
  };
  // Two files with the same words would be one document, so each has its own.
  const own = async (bytes) => [TEXT + Buffer.from(bytes)];
  const out = await update(empty(), [AP], { get: web(pages), now: NOW, read: own });
  const notice = out.documents.find((d) => d.publishedOn);
  assert.deepEqual([notice.title, notice.publishedOn, notice.issuer], ['Road grant & rules', '2026-10-29', 'x.gov.in']);
  const fees = out.documents.find((d) => !d.publishedOn);
  assert.equal(fees.title, 'Land Fees');
  assert.match(toMarkdown(fees), /Published on: not stated/);
  assert.match(toMarkdown(fees), /## Land Fees, page 1/);
  assert.equal(out.releases.length, 1);
});

test('scans, lists of people and unreadable text are skipped with a reason', () => {
  const skip = (title, text) => usablePages(title, [text]).skip;
  assert.match(skip('Order', '  '), /scanned/);
  assert.match(skip('Final Seniority List', TEXT), /people/);
  assert.match(skip('Order', `${TEXT} Aadhaar 1234 5678 9012`), /people/);
  assert.match(skip('Order', TEXT + ' Smt. A Devi'.repeat(6)), /people/);
  assert.match(skip('Order', TEXT + ' 9876543210 9876543211 9876543212'), /people/);
  assert.match(skip('Order', 'రత శ పం య తమ న ం న మ వ వ పక దృక థం '.repeat(20)), /readable/);
  assert.equal(listsPeople('Order', TEXT + ' G.O.Ms.No. 463'.repeat(9)), false);
  assert.equal(readable(TEXT), true);
});

test('one mobile number or email is removed from the text', () => {
  assert.equal(withoutContacts('Call 98765 43210 or a.b@x.gov.in, fee Rs. 1000000'), 'Call [removed] or [removed], fee Rs. 1000000');
});

test('a file that is too big is dropped, whether or not the server says so', async () => {
  await assert.rejects(readBytes(new Response('x', { headers: { 'content-length': '99999999' } })), /too big/);
  await assert.rejects(readBytes(new Response(new Uint8Array(9 * 1024 * 1024))), /too big/);
});

test('a document that fails is tried again next time and does not stop the site', async () => {
  const pages = { [SITE]: list(row('One', '01/12/2026', '/gone.pdf') + row('Two', '02/12/2026', '/b.pdf')), 'https://x.gov.in/b.pdf': '%PDF b' };
  const out = await update(empty(), [AP], { get: web(pages), now: NOW, read });
  assert.deepEqual(out.documents.map((d) => d.title), ['Two']);
  assert.equal(out.sites[SITE].error, null);
  assert.match(out.skipped['https://x.gov.in/gone.pdf'], /404.*try again/);
  assert.ok(!out.seen.includes('https://x.gov.in/gone.pdf'));
});

test('one site that is down never stops the others', async () => {
  const good = web({ [SITE]: list(row('Two', '02/12/2026', '/b.pdf')), 'https://x.gov.in/b.pdf': '%PDF b' });
  const get = async (url, init) => {
    assert.ok(init.signal instanceof AbortSignal); // every call has a timeout
    if (url.startsWith('https://down.gov.in')) throw new Error('timed out');
    return good(url);
  };
  const out = await update(empty(), [{ url: 'https://down.gov.in/', kb: 'national' }, AP], { get, now: NOW, read });
  assert.match(out.sites['https://down.gov.in/'].error, /robots.txt could not be read/);
  assert.equal(out.documents.length, 1);
});

test('a file replaced at the same address is read again after a week', async () => {
  const pages = { [SITE]: list(row('Two', '02/12/2026', '/b.pdf')), 'https://x.gov.in/b.pdf': '%PDF old' };
  const first = await update(empty(), [AP], { get: web(pages), now: NOW, read });
  pages['https://x.gov.in/b.pdf'] = '%PDF new';
  const later = new Date('2027-01-08T00:00:00Z');
  const next = await update(first, [AP], { get: web(pages), now: later, read: async () => [TEXT.replaceAll('200', '300')] });
  assert.match(next.documents[0].pages[0].text, /Rs\. 300/);
  assert.equal(next.documents[0].checkedOn, '2027-01-08');
  assert.equal(inboxFile(next.documents[0]), inboxFile(first.documents[0])); // same name, so the old upload is replaced
  const broken = await update(first, [AP], { get: web(pages), now: later, read: async () => [''] });
  assert.match(broken.documents[0].pages[0].text, /Rs\. 200/);
});

test('robots.txt wildcards, end marks and allow lines are obeyed', () => {
  const ok = robotsRules('User-agent: *\nDisallow: /*.pdf$\nDisallow: /private/\nAllow: /private/open/\nUser-agent: bad\nDisallow: /');
  assert.deepEqual(['/', '/a.pdf', '/a.pdf?x', '/private/a', '/private/open/a'].map(ok), [true, false, true, false, true]);
});
