// The collector on long official reports: which pages it keeps, tables, dates, families and gaps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { update } from '../scripts/updateReleases.mts';
import { usablePages } from '../scripts/readDocument.mts';
import { datesIn } from '../lib/extract.js';
import { familyOf, periodInAddress, periodOf } from '../lib/reports/family.js';

const NOW = new Date('2026-12-30T06:00:00Z');
const HOME = 'https://x.ap.gov.in/budget.html';
const PDF = 'https://x.ap.gov.in/docs/Volume-III-14.pdf';
const start = { lastUpdated: null, releases: [] };
const web = (pages) => async (url) => {
  const body = pages[url];
  if (body === undefined) return new Response('', { status: 404 });
  return new Response(body, { headers: { 'content-type': url.endsWith('.pdf') ? 'application/pdf' : 'text/html' } });
};
const SUMMARY = 'XXXII DEMAND\nRURAL DEVELOPMENT\nSUMMARY (\u0c30\u01a7 Rupees in Lakhs)\nHEAD OF ACCOUNT\nAccounts\n2024-25\nBudget\nEstimate\n2025-26\nRevised\nEstimate\n2025-26\nBudget\nEstimate\n2026-27\n\u012a\u0111\u0ea7 Net Total DEMAND XXXII 3629,61.10 8033,03.16 5073,00.12 11217,51.51\n61';
const DETAIL = 'Detailed heads of account for the salaries of the department and the other charges that are paid by the office in the year. '.repeat(3);
const PEOPLE = `Officers and staff of the department for the year. ${'Sri A. Kumar and Smt. B. Devi are in the list of the officers. '.repeat(8)}`;
const SITE = { url: HOME, type: 'documents', kb: 'ap', department: 'FIN', name: 'Budget volumes', owner: 'Finance', jurisdiction: 'Andhra Pradesh', kinds: ['budget'], match: 'Volume-III', keep: 'SUMMARY[\\s\\S]*HEAD OF ACCOUNT', tables: true, maxPages: 250, maxMb: 12, departments: { 'Volume-III-14': 'PRR' } };
const budget = { [HOME]: `<a href="${PDF}">Panchayat Raj and Rural Development Department 2026-27</a>`, [PDF]: '%PDF' };
const read = async () => [DETAIL, SUMMARY, PEOPLE, DETAIL];

test('a long report keeps only the pages asked for, with their real page numbers', async () => {
  const out = await update(start, [SITE], { get: web(budget), now: NOW, read });
  const [d] = out.documents;
  assert.deepEqual(d.pages.map((p) => p.page), [2]);
  assert.deepEqual(d.kept, { pages: 1, of: 4 }, 'says that it holds a part');
  assert.equal(d.department, 'PRR');
  assert.deepEqual([d.family, d.period], ['budget', '2026-27']);
  assert.match(d.pages[0].text, /Net Total DEMAND XXXII 3629,61\.10 8033,03\.16 5073,00\.12 11217,51\.51/);
  assert.doesNotMatch(d.pages[0].text, /[\u0100-\u02ff\u0c00-\u0c7f\u0e80-\u0eff]/, 'letters broken in the file are left out');
});

test('the page and size limits of the source reach the reader', async () => {
  let asked;
  await update(start, [SITE], { get: web(budget), now: NOW, read: async (_, limits) => ((asked = limits), [SUMMARY]) });
  assert.equal(asked.maxPages, 250);
  const small = await update(start, [{ ...SITE, maxMb: 0.000001 }], { get: web(budget), now: NOW, read });
  assert.equal(small.documents.length, 0);
  assert.match(small.skipped[PDF], /too big/i);
});

test('a page that lists people is dropped from a report and the rest is kept', () => {
  const { pages } = usablePages('Annual report 2025-26', [DETAIL, PEOPLE, DETAIL], { byPage: true });
  assert.deepEqual(pages.map((p) => p.page), [1, 3]);
  assert.ok('skip' in usablePages('Annual report 2025-26', [DETAIL, PEOPLE, DETAIL]), 'other documents are still dropped whole');
});

test('a page of figures is readable only for a source marked as tables', () => {
  const table = Array.from({ length: 12 }, (_, i) => `${i} Irrigation Flood Control 828.64 10,368.55 11,197.19 949.67 17,069.99 18,019.66`).join('\n');
  assert.ok('skip' in usablePages('Volume III', [table]));
  assert.equal(usablePages('Volume III', [table], { tables: true }).pages.length, 1);
});

test('an audit report page gives its own title and the day it was tabled', async () => {
  const list = 'https://cag.gov.in/ag/andhra-pradesh/en/audit-report';
  const one = `${list}/details/120912`;
  const title = 'Report 4 of 2024 – Report of the Comptroller and Auditor General of India on Local Bodies for the year ended March 2022';
  const shell = (body) => `<html><body><h1>Principal Accountant General (Audit) Andhra Pradesh</h1>${body}</body></html>`;
  const page = shell(`<h3>${title}</h3><p>Date on which Report Tabled:</p><p>Fri 22 Nov, 2024</p><h3>Overview</h3><p>Panchayat Raj Institutions and Urban Local Bodies fall under two departments. Chapter-II contains significant audit observations made during the audit on Solid Waste Management in the towns.</p>`);
  const site = { url: list, type: 'pages', kb: 'ap', department: 'FIN', name: 'CAG audit reports', owner: 'CAG', jurisdiction: 'Andhra Pradesh', kinds: ['audit'], follow: '/audit-report/details/\\d+$', heading: 'Report (?:No\\.? ?)?\\d+ of \\d{4}[^\\n]*', departments: { 'local bodies': 'PRR' } };
  const out = await update(start, [site], { get: web({ [list]: shell(`<a href="${one}">Local bodies</a>`), [one]: page }), now: NOW });
  const [d] = out.documents;
  assert.equal(d.title, title);
  assert.equal(d.publishedOn, '2024-11-22');
  assert.deepEqual([d.family, d.department], ['audit', 'PRR']);
});

test('dates with a short month name', () => {
  assert.equal(datesIn('Date on which Report Tabled:\nFri 06 Mar, 2026').publishedOn, '2026-03-06');
  assert.equal(datesIn('The marketing of 22 Nov, 2024 crops').publishedOn, null, 'only after a word that says so');
});

test('report families and periods, from what the title says', () => {
  const cases = [
    ['Andhra Pradesh Budget in Brief 2026-27', 'budget', '2026-27'],
    ['Statement of Demands for Grants 2025-26', 'budget', '2025-26'],
    ['Report 2 of 2024 – State Finances Audit Report for the year ended 31 March 2023', 'audit', '2022-23'],
    ['Socio Economic Survey · 2024–25 (PDF)', 'survey', '2024-25'],
    ['Annual Administrative Report 2025-26', 'annual', '2025-26'],
    ['Monthly Economic Report - NOV 2026', 'statistics', 'November 2026'],
    ['Season and Crop Report 2024-25', 'statistics', '2024-25'],
    ['BE 2026 27 CBRO Guidelines', 'order', '2026-27'],
    ['NTR BHAROSA PENSION SCHEME', 'scheme', null],
    ['Municipal administration: citizen charter', 'charter', null],
    ['Public services: how to apply', 'service', null],
  ];
  for (const [title, family, period] of cases) assert.deepEqual([familyOf({ title, kind: null }), periodOf({ title })], [family, period], title);
});

test('a report read again keeps to the rules of its own source, not of another on the same site', async () => {
  const other = { ...SITE, url: 'https://x.ap.gov.in/functions.html', type: 'page', keep: undefined, tables: undefined, match: undefined, kinds: ['page'] };
  const first = await update(start, [other, SITE], { get: web(budget), now: NOW, read });
  const later = await update(first, [other, SITE], { get: web(budget), now: new Date('2027-01-15T06:00:00Z'), read });
  const [d] = later.documents.filter((x) => x.url === PDF);
  assert.deepEqual([d.pages.map((p) => p.page), d.version, d.checkedOn], [[2], 1, '2027-01-15']);
});

test('only the newest editions are taken, and a volume is named with its year', async () => {
  const at = (y) => `https://x.ap.gov.in/...Bud@et${y}/documents/Volume-III-14.pdf`;
  assert.deepEqual([periodInAddress(at('26-27')), periodInAddress('https://x.gov.in/2026-28/a.pdf')], ['2026-27', null]);
  const pages = { [HOME]: ['26-27', '25-26', '24-25'].map((y) => `<a href="${at(y)}">Panchayat Raj &amp; Rural Development Department</a>`).join(''), [at('26-27')]: '%PDF', [at('25-26')]: '%PDF1', [at('24-25')]: '%PDF2' };
  let n = 0;
  const out = await update(start, [{ ...SITE, newest: 2 }], { get: web(pages), now: NOW, read: async () => [SUMMARY.replace('3629', String(3600 + n++))] });
  assert.deepEqual(out.documents.map((d) => d.title).sort(), ['Panchayat Raj & Rural Development Department: budget volume, 2025-26', 'Panchayat Raj & Rural Development Department: budget volume, 2026-27']);
});

test('rupee totals by district are not taken for phone numbers', () => {
  const names = ['Srikakulam', 'Vizianagaram', 'Visakhapatnam', 'Kakinada', 'Eluru', 'Krishna', 'Guntur', 'Palnadu', 'Bapatla', 'Prakasam', 'Kurnool'];
  const table = `Annexure 8.16: Releases under the Pension Scheme\\nS.No District\n${names.map((n, i) => `${i + 1} ${n} 262807 9720283500 261253 9646992500`).join('\n')}\nTotal 1 2 3 4`;
  const { pages } = usablePages('Survey', [table], { byPage: true, tables: true });
  assert.match(pages[0].text, /Guntur 262807 9720283500/);
  const phones = usablePages('Survey', [`Contact list of the office for the public. ${'Call 9720283500 for the help of the office and the staff. '.repeat(5)}`], { byPage: true });
  assert.ok('skip' in phones, 'a list of phone numbers is still dropped');
});

test('a volume linked from a table row keeps the name of the link', async () => {
  const row = `<table><tr><td>14</td><td><a href="${PDF}">Panchayat Raj Department</a></td></tr></table>`;
  const out = await update(start, [SITE], { get: web({ [HOME]: row, [PDF]: '%PDF' }), now: NOW, read });
  assert.match(out.documents[0].title, /^Panchayat Raj Department/);
});

test('a page the source asked for by name is kept even when it holds one figure', () => {
  const total = 'S.No Department BE 2025-26\n(Rupees in Lakhs)\nGrand Total 47456,23.56';
  const { pages } = usablePages('Backward Classes', [DETAIL, total], { keep: 'Grand Total', tables: true });
  assert.deepEqual(pages.map((p) => p.page), [2]);
});
