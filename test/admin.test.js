// The collection page: coverage, failures, reviews and what is out of date.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sources from '../api/sources.js';
import { collectionStatus, loadAll } from '../lib/admin.js';
import { decide } from '../scripts/review.mjs';
import { compare, hodsIn } from '../scripts/checkDepartments.mts';
import { tabFromHash } from '../src/lib/tabs.ts';

const NOW = new Date('2026-12-30T06:00:00Z');
const doc = (id, over = {}) => ({ id, title: id, department: 'REV', kb: 'ap', url: `https://x.ap.gov.in/${id}`, version: 1, publishedOn: null, checkedOn: '2026-12-29', pages: [{ page: 1, text: 'x' }], review: null, ...over });
const registry = [
  { name: 'A', url: 'https://x.ap.gov.in/', department: 'REV', owner: 'X', jurisdiction: 'Andhra Pradesh', kinds: ['faq'], type: 'pages', departments: { ration: 'FCS' } },
  { name: 'B', url: 'https://y.ap.gov.in/', department: 'ENE', owner: 'Y', jurisdiction: 'Andhra Pradesh', kinds: ['faq'], type: 'manual', reason: 'Needs approval' },
  { name: 'C', url: 'https://z.ap.gov.in/', department: 'LAW', owner: 'Z', jurisdiction: 'Andhra Pradesh', kinds: ['faq'], type: 'page' },
];
const departments = { departments: ['REV', 'FCS', 'ENE', 'LAW'].map((code) => ({ code, name: code })) };
const updates = {
  lastUpdated: '2026-12-29T00:00:00Z', skipped: { 'https://x.ap.gov.in/scan.pdf': 'No text in it (scanned)', 'https://x.ap.gov.in/list.pdf': 'Lists people' },
  sites: { 'https://x.ap.gov.in/': { lastSuccess: '2026-12-29T00:00:00Z', error: null, failures: 0 }, 'https://z.ap.gov.in/': { lastSuccess: null, error: 'HTTP 503', failures: 4 } },
  failures: [{ url: 'https://x.ap.gov.in/gone', department: 'REV', error: 'HTTP 404', attempts: 2, lastFailed: '2026-12-29T00:00:00Z' }],
  changes: [{ on: '2026-12-29T00:00:00Z', kind: 'new', id: 'a', title: 'a', department: 'REV', url: 'u', version: 1 }], runs: [], candidates: { 'n.ap.gov.in': { firstSeen: '2026-12-29', seenOn: 'https://x.ap.gov.in/' } },
};
const documents = [
  doc('a'), doc('ration', { department: 'FCS' }), doc('old', { endsOn: '2019-03-31' }), doc('late', { checkedOn: '2026-10-01' }),
  doc('scan', { review: { reason: 'ocr', since: '2026-12-29', blocking: true } }), doc('figures', { review: { reason: 'figuresChanged', since: '2026-12-29', blocking: false } }),
];
const status = (reviews = {}) => collectionStatus({ registry, updates, departments, documents, reviews }, NOW);

test('each department shows its sources, its documents and whether it is covered', () => {
  const by = Object.fromEntries(status().departments.map((d) => [d.code, d]));
  assert.deepEqual([by.REV.coverage, by.FCS.coverage, by.ENE.coverage, by.LAW.coverage], ['covered', 'covered', 'none', 'none']);
  assert.equal(by.REV.lastSuccess, '2026-12-29T00:00:00Z');
  assert.equal(by.ENE.sources[0].reason, 'Needs approval');
  assert.equal(by.LAW.sources[0].error, 'HTTP 503');
});

test('failures, reviews, outdated documents and suggested sites are listed', () => {
  const s = status();
  assert.deepEqual(s.failures.map((f) => [f.error, f.attempts]), [['HTTP 503', 4], ['HTTP 404', 2]]);
  assert.deepEqual(s.review.map((r) => r.reason), ['ocr', 'figuresChanged', 'No text in it (scanned)']);
  assert.deepEqual(s.outdated.map((o) => [o.id, o.why]), [['old', 'ended'], ['late', 'notCheckedLately']]);
  assert.equal(s.candidates[0].host, 'n.ap.gov.in');
  assert.deepEqual([s.summary.documents, s.summary.usable, s.summary.failing], [6, 4, 1]);
});

test('an approval takes a document off the list, for that version only', () => {
  const reviews = decide({}, documents, 'approve', 'scan', '2026-12-30');
  assert.deepEqual(reviews.scan, { version: 1, decision: 'approved', on: '2026-12-30' });
  assert.equal(status(reviews).summary.usable, 5);
  assert.ok(!status(reviews).review.some((r) => r.id === 'scan'));
  assert.throws(() => decide({}, documents, 'approve', 'nope', '2026-12-30'), /No document/);
  assert.throws(() => decide({}, documents, 'maybe', 'scan', '2026-12-30'), /approve or reject/);
});

test('/api/sources is read only and sends no document text', async () => {
  const res = await sources.fetch(new Request('http://x/api/sources'));
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.ok(body.length < 200_000);
  assert.doesNotMatch(body, /"pages"/);
  assert.equal((await sources.fetch(new Request('http://x/api/sources', { method: 'POST' }))).status, 405);
  assert.equal(tabFromHash('#admin'), 'admin');
});

test('our departments match the official list saved on disk', async () => {
  const { readFileSync } = await import('node:fs');
  const { hods } = JSON.parse(readFileSync(new URL('../data/hods.json', import.meta.url), 'utf8'));
  const { missing, unknown } = compare(loadAll().departments.departments, hods);
  assert.deepEqual([missing, unknown], [[], []]);
  const row = '<tr><td>1</td><td><span>ABC</span></td><td>New &amp; Co, Secretariat</td><td>ABC01</td></tr>';
  assert.deepEqual(hodsIn(row), [{ code: 'ABC', name: 'New & Co, Secretariat', hod: 'ABC01' }]);
  assert.deepEqual(compare([{ code: 'REV', name: 'Revenue' }], hodsIn(row)), { missing: ['ABC'], unknown: ['REV'], renamed: [] });
});
