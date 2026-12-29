// The collector: new pages, changed rules, broken links, duplicates, scans, languages and gaps.
// A fake web stands in for the official sites, so nothing is downloaded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readPage, savedByHand, update, withVersions } from '../scripts/updateReleases.mts';
import { ocrLanguages, ocrPdf } from '../scripts/collect/ocr.mts';
import { politely } from '../scripts/collect/fetcher.mts';
import { buildIndex, findPassages, heldBack } from '../lib/documents.js';
import { datesIn, kindOf, languageOf, pageText, readable } from '../lib/extract.js';
import { inEnglish } from '../lib/meaning.js';

const day = (n) => new Date(Date.UTC(2026, 11, n, 6));
const HOME = 'https://x.ap.gov.in/services/';
const PAGES = { url: HOME, type: 'pages', kb: 'ap', department: 'REV', name: 'Services', owner: 'X', jurisdiction: 'X district', follow: '/service/' };
const rules = (income, extra = '') =>
  `<html><body><nav>Menu Home</nav><main><h1>Old age pension</h1><p>Home</p><h2>Eligibility</h2><p>The yearly family income must be below Rs. ${income} for a person to get the pension.</p>
   <ul><li>Age of 60 years or more</li><li>A resident of the state of Andhra Pradesh</li></ul><p>Apply at the village secretariat with the ration card and a photo.</p>${extra}<p>Last Updated: Dec 30, 2026</p></main></body></html>`;
const list = (...names) => `<html><body><main><h1>Services</h1>${names.map((n) => `<a href="/service/${n}/">${n}</a>`).join('')}</main></body></html>`;
// A Response is used as is. A function is called each time. Anything missing is a 404.
const web = (pages, log = []) => async (url) => {
  log.push(url);
  const body = typeof pages[url] === 'function' ? pages[url]() : pages[url];
  if (body instanceof Error) throw body;
  if (body instanceof Response) return body;
  if (body === undefined) return new Response('', { status: 404 });
  return new Response(body, { headers: { 'content-type': url.endsWith('.pdf') ? 'application/pdf' : 'text/html' } });
};
const start = { lastUpdated: null, releases: [] };
const PENSION = 'https://x.ap.gov.in/service/pension/';

test('a new service page is saved with its department, place, dates, topics and text', async () => {
  const out = await update(start, [PAGES], { get: web({ [HOME]: list('pension'), [PENSION]: rules(10000) }), now: day(1) });
  const [d] = out.documents;
  assert.deepEqual([d.title, d.department, d.jurisdiction, d.version, d.checkedOn, d.firstSeenOn, d.language], ['Old age pension', 'REV', 'X district', 1, '2026-12-01', '2026-12-01', 'en']);
  assert.match(d.pages[0].text, /below Rs\. 10000/);
  assert.doesNotMatch(d.pages[0].text, /Menu|Last Updated|^Home$/m);
  assert.ok(d.topics.some((t) => /pension/.test(t)));
  assert.deepEqual(out.changes.map((c) => [c.kind, c.version]), [['new', 1]]);
  assert.deepEqual([out.runs[0].added, out.runs[0].failed], [1, 0]);
});

test('a changed eligibility rule: new version used, old one kept, figures flagged', async () => {
  const pages = { [HOME]: list('pension'), [PENSION]: rules(10000) };
  const first = await update(start, [PAGES], { get: web(pages), now: day(1) });
  const same = await update(first, [PAGES], { get: web(pages), now: day(2) });
  assert.deepEqual([same.documents[0].version, same.documents[0].checkedOn, same.superseded.length], [1, '2026-12-02', 0]);

  pages[PENSION] = rules(12000);
  const next = await update(same, [PAGES], { get: web(pages), now: day(3) });
  const [d] = next.documents;
  assert.deepEqual([d.id, d.version, d.changedOn], [first.documents[0].id, 2, '2026-12-03']);
  assert.match(d.pages[0].text, /12000/);
  assert.deepEqual([d.review.reason, d.review.blocking], ['figuresChanged', false]);
  assert.equal(heldBack(d, { reviews: {}, today: '2026-12-03' }), null, 'the current official text is still used');
  const [old] = next.superseded;
  assert.deepEqual([old.version, old.replacedOn, old.checkedOn], [1, '2026-12-03', '2026-12-02']);
  assert.match(old.pages[0].text, /10000/);
  assert.equal(next.changes[0].figuresChanged, true);
  // Only the current version can be found.
  const found = findPassages('pension income', { index: buildIndex(next.documents) });
  assert.ok(found.every((p) => !/10000/.test(p.text)) && found.length);

  pages[PENSION] = rules(12000, '<p>The office is open on all working days.</p>');
  const reworded = await update(next, [PAGES], { get: web(pages), now: day(4) });
  assert.deepEqual([reworded.documents[0].version, reworded.documents[0].review], [3, null]);
  const kept = withVersions(next.superseded, reworded.superseded);
  assert.deepEqual(kept.map((v) => v.version), [2, 1]);
});

test('a broken link: tried again, reported, then marked gone and no longer used', async () => {
  const pages = { [HOME]: list('pension'), [PENSION]: rules(10000) };
  let state = await update(start, [PAGES], { get: web(pages), now: day(1) });
  pages[HOME] = list('other');
  delete pages[PENSION];
  state = await update(state, [PAGES], { get: web(pages), now: day(10) });
  let failure = state.failures.find((f) => f.url === PENSION);
  assert.deepEqual([failure.attempts, failure.error, state.documents[0].goneOn], [1, 'HTTP 404', null]);
  assert.equal(heldBack(state.documents[0], { reviews: {} }), null, 'one failure is not proof');
  state = await update(state, [PAGES], { get: web(pages), now: day(11) });
  assert.equal(state.documents[0].goneOn, '2026-12-11');
  assert.equal(heldBack(state.documents[0], { reviews: {} }), 'gone');
  assert.equal(state.changes[0].kind, 'gone');
  assert.match(state.documents[0].pages[0].text, /10000/, 'the text itself is kept');
});

test('a busy server is tried again, and a page that is not there is not', async () => {
  let times = 0;
  const flaky = politely(async () => (++times < 3 ? new Response('', { status: 503 }) : new Response('ok')), 0);
  assert.equal(await (await flaky('https://x.ap.gov.in/a')).text(), 'ok');
  assert.equal(times, 3);
  times = 0;
  const missing = politely(async () => (times++, new Response('', { status: 404 })), 0);
  assert.equal((await missing('https://x.ap.gov.in/a')).status, 404);
  assert.equal(times, 1);
  times = 0;
  const cert = politely(async () => { times++; throw Object.assign(new Error('fetch failed'), { cause: { code: 'CERT_HAS_EXPIRED' } }); }, 0);
  await assert.rejects(cert('https://x.ap.gov.in/a'));
  assert.equal(times, 1, 'a bad certificate is never worked around');
});

test('one request at a time for each host, with a pause between them', async () => {
  let open = 0;
  let most = 0;
  const times = [];
  const get = politely(async () => {
    most = Math.max(most, ++open);
    times.push(performance.now());
    await new Promise((done) => setTimeout(done, 5));
    open--;
    return new Response('');
  }, 20);
  await Promise.all([1, 2, 3].map((n) => get(`https://x.ap.gov.in/${n}`)));
  assert.equal(most, 1);
  assert.ok(times[2] - times[0] >= 40);
});

test('the same words at two addresses are one document that lists both', async () => {
  const pages = { [HOME]: list('pension', 'pension-2'), [PENSION]: rules(10000), 'https://x.ap.gov.in/service/pension-2/': rules(10000) };
  const out = await update(start, [PAGES], { get: web(pages), now: day(1) });
  assert.equal(out.documents.length, 1);
  assert.deepEqual(out.documents[0].alsoAt, ['https://x.ap.gov.in/service/pension-2/']);
});

test('the same PDF under two links is saved once', async () => {
  const text = 'The fee for a copy of the record is Rs. 20 and it is to be paid at the office of the registrar on any day of the week. '.repeat(3);
  const site = { ...PAGES, type: 'documents', follow: undefined };
  const pages = { [HOME]: '<a href="/a.pdf">Fee order one</a><a href="/b.pdf">Fee order two</a>', 'https://x.ap.gov.in/a.pdf': '%PDF same', 'https://x.ap.gov.in/b.pdf': '%PDF same' };
  const out = await update(start, [site], { get: web(pages), now: day(1), read: async () => [text] });
  assert.equal(out.documents.length, 1);
  assert.match(out.skipped['https://x.ap.gov.in/b.pdf'] ?? out.skipped['https://x.ap.gov.in/a.pdf'], /Same file/);
});

test('a missing or empty source is reported and stops nothing', async () => {
  const other = { ...PAGES, url: 'https://y.ap.gov.in/services/' };
  const out = await update(start, [PAGES, other, { ...PAGES, url: 'https://z.ap.gov.in/', type: 'manual', reason: 'no text' }], { get: web({ [HOME]: list('pension'), [PENSION]: rules(10000) }), now: day(1) });
  assert.equal(out.documents.length, 1);
  assert.match(out.sites[other.url].error, /404/);
  assert.deepEqual([out.sites[other.url].failures, out.sites[HOME].failures], [1, 0]);
  assert.equal(out.sites['https://z.ap.gov.in/'], undefined, 'a manual source is never opened');
  assert.deepEqual([out.runs[0].sites, out.runs[0].failed], [2, 1]);
});

test('official sites named on a page are suggested, never added by themselves', async () => {
  const pages = { [HOME]: list('pension') + '<a href="https://new.ap.gov.in/">New office</a><a href="https://evil.com/">x</a>', [PENSION]: rules(10000) };
  const out = await update(start, [PAGES], { get: web(pages), now: day(1) });
  assert.deepEqual(Object.keys(out.candidates), ['new.ap.gov.in']);
  assert.ok(!out.documents.some((d) => /new\.ap/.test(d.url)));
});

test('robots.txt keeps us off a page, and one that is only the home page means no rules', async () => {
  const blocked = await update(start, [PAGES], { get: web({ 'https://x.ap.gov.in/robots.txt': 'User-agent: *\nDisallow: /service/', [HOME]: list('pension'), [PENSION]: rules(1) }), now: day(1) });
  assert.equal(blocked.documents.length, 0);
  assert.equal(blocked.skipped[PENSION], 'Blocked by robots.txt');
  const toHome = () => new Response('', { status: 302, headers: { location: 'http://x.ap.gov.in/' } });
  const open = await update(start, [PAGES], { get: web({ 'https://x.ap.gov.in/robots.txt': toHome, [HOME]: list('pension'), [PENSION]: rules(10000) }), now: day(1) });
  assert.equal(open.documents.length, 1);
});

test('text saved by hand is never replaced by a machine', async () => {
  assert.equal(savedByHand({ id: 'ap-income-certificate' }), true);
  const mine = { id: 'ap-pension', kb: 'ap', department: 'PRR', title: 'Pension', publishedOn: null, issuer: 'x', url: PENSION, checkedOn: '2026-01-01', hash: 'h', pages: [{ page: 1, text: 'my words' }] };
  const out = await update({ ...start, documents: [mine] }, [PAGES], { get: web({ [HOME]: list('pension'), [PENSION]: rules(10000) }), now: day(1) });
  assert.deepEqual(out.documents, [mine]);
});

test('a scan is read by a machine and waits for a person', async (t) => {
  const site = { ...PAGES, type: 'documents', follow: undefined };
  const pages = { [HOME]: '<a href="/scan.pdf">Fee for a certificate</a>', 'https://x.ap.gov.in/scan.pdf': '%PDF scan' };
  const text = 'The fee for a certificate of the land is Rs. 200 and it is to be paid at the office of the sub registrar in the district on any day. '.repeat(2);
  const out = await update(start, [site], { get: web(pages), now: day(1), read: async () => [''], ocr: async () => [text] });
  assert.deepEqual([out.documents[0].review.reason, out.documents[0].review.blocking], ['ocr', true]);
  assert.equal(heldBack(out.documents[0], { reviews: {} }), 'ocr');
  const without = await update(start, [site], { get: web(pages), now: day(1), read: async () => [''], ocr: async () => [] });
  assert.match(without.skipped['https://x.ap.gov.in/scan.pdf'], /scanned/);
  if (!ocrLanguages().includes('eng')) return t.skip('Tesseract is not installed here');
  const [page] = await ocrPdf(new Uint8Array(readFileSync(new URL('./fixtures/scanned-fee-order.pdf', import.meta.url))));
  assert.match(page, /certificate of the land is Rs\. 200/);
});

const TELUGU = 'వృద్ధాప్య పెన్షన్ పథకం కొరకు అర్హత వివరాలు. దరఖాస్తుదారు వయస్సు 60 సంవత్సరాలు ఉండాలి. కుటుంబ ఆదాయం నెలకు 10000 రూపాయల లోపు ఉండాలి. గ్రామ సచివాలయం ద్వారా దరఖాస్తు చేయాలి మరియు రేషన్ కార్డు ఉండాలి.';
const HINDI = 'वृद्धावस्था पेंशन योजना के लिए पात्रता की जानकारी। आवेदक की आयु 60 वर्ष या उससे अधिक होनी चाहिए। परिवार की आय 10000 रुपये से कम होनी चाहिए। आवेदन ग्राम सचिवालय में किया जाता है और राशन कार्ड ज़रूरी है।';
test('Telugu and Hindi text is kept, broken letters are not', () => {
  assert.deepEqual([languageOf(TELUGU), languageOf(HINDI), languageOf('plain English words')], ['te', 'hi', 'en']);
  assert.equal(readable(TELUGU), true);
  assert.equal(readable(HINDI), true);
  assert.equal(readable('రత శ పం య తమ న ం న మ వ వ పక దృక థం '.repeat(20)), false);
  assert.equal(readable('ా ి ీ ు ూ ృ ె '.repeat(10) + TELUGU), false);
});

test('a question in one language finds a document in another', () => {
  const doc = (id, text) => ({ id, title: id, jurisdiction: 'Andhra Pradesh', pages: [{ page: 1, text }] });
  const index = buildIndex([doc('te', TELUGU), doc('hi', HINDI), doc('en', 'The driving licence test is held at the transport office on Monday.')]);
  const ids = (q) => findPassages(q, { index }).map((p) => p.doc.id);
  assert.ok(ids('old age pension eligibility').includes('te'));
  assert.ok(ids('old age pension eligibility').includes('hi'));
  assert.ok(findPassages(inEnglish('డ్రైవింగ్ లైసెన్స్'), { index }).some((p) => p.doc.id === 'en'));
  assert.ok(ids('పెన్షన్ అర్హత').includes('te'));
});

test('a passage that uses the old name of a scheme is not used, the rest of the page is', async () => {
  const page = (text) => `<main><h1>Welfare</h1>${text}</main>`;
  const old = 'YSR Pension Kanuka gives a pension of Rs. 2750 every month to old persons of the district. '.repeat(12);
  const fine = 'The welfare hostel admission form is given at the hostel in June with the study certificate. '.repeat(12);
  const out = await update(start, [PAGES], { get: web({ [HOME]: list('welfare'), 'https://x.ap.gov.in/service/welfare/': page(`<p>${old}</p><p>${fine}</p>`) }), now: day(1) });
  assert.deepEqual([out.documents[0].review.reason, out.documents[0].review.blocking], ['formerScheme', false]);
  const index = buildIndex(out.documents);
  assert.deepEqual(findPassages('pension old persons amount month', { index }), []);
  assert.ok(findPassages('hostel admission form', { index }).length);
});

test('exact words: a G.O. number or a quoted phrase comes first', () => {
  const doc = (id, text) => ({ id, title: `Order ${id}`, jurisdiction: 'Andhra Pradesh', pages: [{ page: 1, text }] });
  const index = buildIndex([doc('a', 'Pension order G.O.Ms.No.43 dated 13.06.2024 raises the pension for old persons'), doc('b', 'Pension order G.O.Ms.No.12 on the pension for old persons, pension, pension order'), doc('c', 'Land rules')]);
  assert.equal(findPassages('pension order G.O.Ms.No.43', { index })[0].doc.id, 'a');
  assert.equal(findPassages('"raises the pension" order', { index })[0].doc.id, 'a');
});

test('a spelling slip still finds the page', () => {
  const doc = (id, text) => ({ id, title: id, jurisdiction: 'Andhra Pradesh', pages: [{ page: 1, text }] });
  const index = buildIndex([doc('a', 'residence certificate papers'), doc('b', 'residence certificate fee'), doc('c', 'canal water')]);
  assert.ok(findPassages('recidence certificate', { index }).length >= 1);
});

test('one district page of each service, from the asker\'s own district', () => {
  const doc = (id, place) => ({ id, title: 'Caste Certificate', jurisdiction: place, pages: [{ page: 1, text: 'Caste certificate documents: ration card and application form' }] });
  const index = buildIndex([doc('p', 'Palnadu district'), doc('k', 'Kakinada district'), { ...doc('z', 'Andhra Pradesh'), title: 'Canal', pages: [{ page: 1, text: 'water' }] }]);
  const found = findPassages('caste certificate documents', { index, district: 'Kakinada' });
  assert.deepEqual(found.map((p) => p.doc.id), ['k']);
});

test('dates are taken only when the document gives them', () => {
  assert.deepEqual(datesIn('G.O.Ms.No.43 Dated: 13.06.2024. It comes into force on 1st July, 2024'), { publishedOn: '2024-06-13', effectiveOn: '2024-07-01', endsOn: null });
  assert.deepEqual(datesIn('Pensions\nDate : 01/04/2014 - 31/03/2019 | Sector: X'), { publishedOn: null, effectiveOn: '2014-04-01', endsOn: '2019-03-31' });
  assert.deepEqual(datesIn('The Act of 1976 has 45/13/2024 sections'), { publishedOn: null, effectiveOn: null, endsOn: null });
});

test('kind of document, page text and pages about people', () => {
  assert.deepEqual([kindOf('G.O.Ms.No.43'), kindOf('Citizen Charter'), kindOf('Budget Speech'), kindOf('Application form'), kindOf('About us')], ['order', 'charter', 'budget', 'form', 'page']);
  assert.equal(pageText('<body><script>x</script><table><tr><td>Fee</td><td>Rs. 45</td></tr></table></body>'), 'Fee | Rs. 45');
  assert.equal(pageText('<body><p>Fee is 45</p><p>2 1 1 6 2 2 1</p></body>'), 'Fee is 45', 'a visitor counter is not a rule');
  assert.match(readPage(`<main>${[1, 2, 3, 4, 5, 6].map((n) => `<p>${n}. Sri A Rao, S/o B Rao, of the village of C is in the list of people here.</p>`).join('')}</main>`, 'List').skip, /people/);
  assert.match(readPage('<main>Loading</main>', 'x').skip, /Too little text/);
});

test('every department has a source, and every manual one says why', () => {
  const registry = JSON.parse(readFileSync(new URL('../data/watchlist.json', import.meta.url), 'utf8'));
  const { departments } = JSON.parse(readFileSync(new URL('../data/departments.json', import.meta.url), 'utf8'));
  for (const { code } of departments) assert.ok(registry.some((s) => s.department === code), code);
  for (const s of registry) {
    assert.ok(s.owner && s.jurisdiction && s.kinds.length, s.url);
    if (s.type === 'manual') assert.ok(s.reason.length > 20, s.url);
  }
});
